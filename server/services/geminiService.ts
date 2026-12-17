import { GoogleGenAI, ThinkingLevel, type Schema } from '@google/genai';
import type { ZodType } from 'zod';
import type { AISettings } from '../../src/types/index.js';
import { redactSensitiveText } from '../middleware/security.js';
import type { PromptPayload } from '../prompts/index.js';

export const DEFAULT_GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-4-hydrogen';

export const SUPPORTED_GEMINI_MODELS = [
  'gemini-4-hydrogen',
  'gemini-4-carbon',
  'gemini-4-neon',
  'gemini-2.5-flash',
  'gemini-2.5-pro',
  'gemini-2.5-flash-lite',
];

const MAX_CONCURRENT_REQUESTS = Math.max(
  1,
  Number(process.env.MAX_CONCURRENT_AI_REQUESTS || 4)
);

const DEFAULT_TIMEOUT_MS = Math.max(
  1000,
  Number(process.env.GEMINI_TIMEOUT_MS || 120_000)
);

let activeRequests = 0;

export function getActiveConcurrencyCount(): number {
  return activeRequests;
}

export type GeminiErrorCode =
  | 'MISSING_API_KEY'
  | 'CONCURRENCY_LIMIT_EXCEEDED'
  | 'CLIENT_DISCONNECTED'
  | 'USER_CANCELLED'
  | 'AI_TIMEOUT'
  | 'PROVIDER_TIMEOUT'
  | 'NETWORK_ERROR'
  | 'EMPTY_AI_RESPONSE'
  | 'MALFORMED_AI_JSON'
  | 'INVALID_AI_SCHEMA'
  | 'GEMINI_API_FAILURE'
  | 'GEMINI_ERROR';

export class GeminiServiceError extends Error {
  public readonly statusCode: number;
  public readonly code: GeminiErrorCode;

  constructor(
    message: string,
    statusCode = 500,
    code: GeminiErrorCode = 'GEMINI_ERROR'
  ) {
    super(redactSensitiveText(message));
    this.name = 'GeminiServiceError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

function resolveApiKey(customApiKey?: string): string {
  const envKey = process.env.GEMINI_API_KEY?.trim();
  const userKey = customApiKey?.trim();
  const apiKey =
    envKey && envKey !== 'your_gemini_api_key_here' ? envKey : userKey;
  if (!apiKey || apiKey === 'your_gemini_api_key_here') {
    throw new GeminiServiceError(
      'Gemini API key is not configured on the server. Set GEMINI_API_KEY in .env or enter a session key in AI Settings.',
      401,
      'MISSING_API_KEY'
    );
  }
  return apiKey;
}

function isAbortError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const anyErr = err as Record<string, unknown>;
  return (
    anyErr.name === 'AbortError' ||
    String(anyErr.message ?? '')
      .toLowerCase()
      .includes('aborted')
  );
}

function isTransientError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  if (err instanceof GeminiServiceError) {
    // Never retry cancellations, timeouts, config, auth, or 4xx client errors
    if (
      [
        'MISSING_API_KEY',
        'CONCURRENCY_LIMIT_EXCEEDED',
        'CLIENT_DISCONNECTED',
        'USER_CANCELLED',
        'AI_TIMEOUT',
      ].includes(err.code) ||
      (err.statusCode >= 400 && err.statusCode < 500)
    ) {
      return false;
    }
    return [
      'MALFORMED_AI_JSON',
      'EMPTY_AI_RESPONSE',
      'INVALID_AI_SCHEMA',
      'PROVIDER_TIMEOUT',
      'NETWORK_ERROR',
    ].includes(err.code);
  }

  if (isAbortError(err)) return false;

  const anyErr = err as Record<string, unknown>;
  const status = Number(anyErr.status ?? anyErr.statusCode ?? 0);
  if ([400, 401, 403, 404, 499].includes(status)) return false;
  if ([429, 500, 502, 503, 504].includes(status)) return true;

  const msg = String(anyErr.message ?? '').toLowerCase();
  return (
    msg.includes('429') ||
    msg.includes('rate limit') ||
    msg.includes('resource exhausted') ||
    msg.includes('unavailable') ||
    msg.includes('econnreset') ||
    msg.includes('fetch failed')
  );
}

function classifyProviderError(err: unknown): GeminiServiceError {
  if (err instanceof GeminiServiceError) {
    return err;
  }

  const anyErr = err as Record<string, unknown> | undefined;
  const status = Number(anyErr?.status ?? anyErr?.statusCode ?? 0);
  const msg =
    typeof anyErr?.message === 'string'
      ? anyErr.message
      : 'Unexpected error communicating with Gemini API.';
  const lower = msg.toLowerCase();

  if (status === 504 || lower.includes('deadline exceeded') || lower.includes('gateway timeout')) {
    return new GeminiServiceError(msg, 504, 'PROVIDER_TIMEOUT');
  }
  if (
    lower.includes('fetch failed') ||
    lower.includes('econnreset') ||
    lower.includes('enotfound') ||
    lower.includes('network')
  ) {
    return new GeminiServiceError(msg, 502, 'NETWORK_ERROR');
  }

  return new GeminiServiceError(
    msg,
    status >= 400 && status < 600 ? status : 500,
    'GEMINI_API_FAILURE'
  );
}

function extractJsonText(rawText: string): string {
  const trimmed = rawText.trim();
  if (trimmed.startsWith('```')) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
  }
  return trimmed;
}

async function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) {
    throw new GeminiServiceError(
      'Client disconnected before retry.',
      499,
      'CLIENT_DISCONNECTED'
    );
  }
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(
        new GeminiServiceError(
          'Client disconnected during retry backoff.',
          499,
          'CLIENT_DISCONNECTED'
        )
      );
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

export async function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  options?: {
    attemptController?: AbortController;
    externalSignal?: AbortSignal;
  }
): Promise<T> {
  const { attemptController, externalSignal } = options ?? {};

  if (externalSignal?.aborted) {
    const reason = externalSignal.reason;
    const err =
      reason instanceof GeminiServiceError
        ? reason
        : new GeminiServiceError(
            'Request aborted due to client disconnect (client-side transport cancelled; server-side Gemini processing is not guaranteed to stop).',
            499,
            'CLIENT_DISCONNECTED'
          );
    attemptController?.abort(err);
    throw err;
  }

  let timer: ReturnType<typeof setTimeout> | undefined;
  let onExternalAbort: (() => void) | undefined;

  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        onExternalAbort = () => {
          const reason = externalSignal?.reason;
          const err =
            reason instanceof GeminiServiceError
              ? reason
              : new GeminiServiceError(
                  'Request aborted due to client disconnect (client-side transport cancelled; server-side Gemini processing is not guaranteed to stop).',
                  499,
                  'CLIENT_DISCONNECTED'
                );
          attemptController?.abort(err);
          reject(err);
        };
        externalSignal?.addEventListener('abort', onExternalAbort, { once: true });

        timer = setTimeout(() => {
          const timeoutErr = new GeminiServiceError(
            `Gemini API request timed out after ${Math.round(timeoutMs / 1000)}s (client-side wait aborted; server-side processing may still complete).`,
            504,
            'AI_TIMEOUT'
          );
          attemptController?.abort(timeoutErr);
          reject(timeoutErr);
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
    if (onExternalAbort && externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }
}

export async function generateStructured<T>(params: {
  prompt: PromptPayload;
  responseSchema: Schema;
  zodSchema: ZodType<T>;
  settings?: Partial<AISettings>;
  maxRetries?: number;
  timeoutMs?: number;
  /** Gemini 4 reasoning depth. Lower levels respond faster. */
  thinkingLevel?: ThinkingLevel;
  abortSignal?: AbortSignal;
  /** Optional injectable runner for deterministic unit testing */
  customRunner?: (ctx: { abortSignal: AbortSignal }) => Promise<{ text?: string }>;
}): Promise<T> {
  // Never occupy a concurrency slot if already aborted before starting
  if (params.abortSignal?.aborted) {
    throw new GeminiServiceError(
      'Request was cancelled before starting.',
      499,
      'CLIENT_DISCONNECTED'
    );
  }

  // Validate API key before acquiring a concurrency slot
  const apiKey = params.customRunner
    ? 'test-runner'
    : resolveApiKey(params.settings?.customApiKey);

  if (activeRequests >= MAX_CONCURRENT_REQUESTS) {
    throw new GeminiServiceError(
      'Too many concurrent AI requests in progress. Please wait a moment and try again.',
      503,
      'CONCURRENCY_LIMIT_EXCEEDED'
    );
  }

  const model = params.settings?.model?.trim() || DEFAULT_GEMINI_MODEL;
  const temperature =
    typeof params.settings?.temperature === 'number'
      ? Math.min(2, Math.max(0, params.settings.temperature))
      : 0.4;
  const maxOutputTokens =
    typeof params.settings?.maxOutputTokens === 'number'
      ? Math.min(65536, Math.max(512, params.settings.maxOutputTokens))
      : 16384;
  const timeoutMs = params.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  const ai = params.customRunner ? null : new GoogleGenAI({ apiKey });
  const maxRetries = params.maxRetries ?? 2;

  activeRequests++;
  let slotReleased = false;
  const releaseSlot = () => {
    if (!slotReleased) {
      slotReleased = true;
      activeRequests = Math.max(0, activeRequests - 1);
    }
  };

  let activeProviderPromises = 0;
  let finishedOuter = false;

  try {
    let lastError: unknown;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      if (params.abortSignal?.aborted) {
        throw new GeminiServiceError(
          'Request aborted due to client disconnect (client-side transport cancelled; server-side Gemini processing is not guaranteed to stop).',
          499,
          'CLIENT_DISCONNECTED'
        );
      }

      const attemptController = new AbortController();
      const onOuterAbort = () => {
        attemptController.abort(
          new GeminiServiceError(
            'Request aborted due to client disconnect (client-side transport cancelled; server-side Gemini processing is not guaranteed to stop).',
            499,
            'CLIENT_DISCONNECTED'
          )
        );
      };
      params.abortSignal?.addEventListener('abort', onOuterAbort, { once: true });

      const startedAt = Date.now();
      try {
        activeProviderPromises++;
        const rawProviderPromise = params.customRunner
          ? params.customRunner({ abortSignal: attemptController.signal })
          : ai!.models.generateContent({
              model,
              contents: params.prompt.userPrompt,
              config: {
                systemInstruction: params.prompt.systemInstruction,
                temperature,
                maxOutputTokens,
                responseMimeType: 'application/json',
                responseSchema: params.responseSchema,
                ...(model.startsWith('gemini-4')
                  ? { thinkingConfig: { thinkingLevel: params.thinkingLevel ?? ThinkingLevel.MEDIUM } }
                  : {}),
                abortSignal: attemptController.signal,
              },
            });

        // Track genuine provider settlement so a timeout never prematurely frees
        // a concurrency slot while underlying provider work is still running.
        const trackedProviderPromise = rawProviderPromise.finally(() => {
          activeProviderPromises = Math.max(0, activeProviderPromises - 1);
          if (finishedOuter && activeProviderPromises === 0) {
            releaseSlot();
          }
        });
        // Prevent unhandled rejection if timeout fires first and provider rejects later
        trackedProviderPromise.catch(() => undefined);

        const response = await withTimeout(trackedProviderPromise, timeoutMs, {
          attemptController,
          externalSignal: params.abortSignal,
        });

        const rawText = response.text;
        if (!rawText) {
          throw new GeminiServiceError(
            'Gemini returned an empty response. Please try again.',
            502,
            'EMPTY_AI_RESPONSE'
          );
        }

        const jsonString = extractJsonText(rawText);
        let parsed: unknown;
        try {
          parsed = JSON.parse(jsonString);
        } catch {
          throw new GeminiServiceError(
            'AI returned malformed JSON that could not be parsed.',
            502,
            'MALFORMED_AI_JSON'
          );
        }

        const validated = params.zodSchema.safeParse(parsed);
        if (!validated.success) {
          throw new GeminiServiceError(
            `AI output failed schema validation: ${validated.error.issues
              .slice(0, 3)
              .map((i) => `${i.path.join('.')}: ${i.message}`)
              .join('; ')}`,
            502,
            'INVALID_AI_SCHEMA'
          );
        }

        console.log(`[gemini] ${model} succeeded in ${Date.now() - startedAt}ms`);
        return validated.data;
      } catch (err) {
        const code = err instanceof GeminiServiceError ? err.code : 'PROVIDER_ERROR';
        console.warn(`[gemini] ${model} ${code} after ${Date.now() - startedAt}ms (attempt ${attempt + 1})`);
        if (params.abortSignal?.aborted) {
          lastError = new GeminiServiceError(
            'Request aborted due to client disconnect (client-side transport cancelled; server-side Gemini processing is not guaranteed to stop).',
            499,
            'CLIENT_DISCONNECTED'
          );
          break;
        }
        lastError = err;
        if (attempt < maxRetries && isTransientError(err)) {
          const delayMs = 600 * Math.pow(2, attempt);
          await sleep(delayMs, params.abortSignal);
          continue;
        }
        break;
      } finally {
        params.abortSignal?.removeEventListener('abort', onOuterAbort);
      }
    }

    throw classifyProviderError(lastError);
  } finally {
    finishedOuter = true;
    if (activeProviderPromises === 0) {
      releaseSlot();
    }
  }
}
