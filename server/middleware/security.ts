import type { NextFunction, Request, Response } from 'express';
import cors from 'cors';

export const DEFAULT_ALLOWED_ORIGINS = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:3001',
  'http://127.0.0.1:3001',
];

export function getAllowedOrigins(): string[] {
  const raw = process.env.ALLOWED_ORIGINS?.trim();
  if (!raw) return DEFAULT_ALLOWED_ORIGINS;
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export function createCorsMiddleware() {
  return (req: Request, res: Response, next: NextFunction) => {
    const allowedOrigins = getAllowedOrigins();
    const requestHost = req.headers.host;
    const isProd = process.env.NODE_ENV === 'production';

    const middleware = cors({
      origin: (origin, callback) => {
        // Allow same-origin / server-to-server requests with no Origin header
        if (!origin) {
          callback(null, true);
          return;
        }
        if (allowedOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        // In production same-origin deployments, allow Origin matching the request Host
        if (isProd && requestHost) {
          try {
            const parsed = new URL(origin);
            if (parsed.host === requestHost) {
              callback(null, true);
              return;
            }
          } catch {
            // Invalid Origin URL falls through to rejection
          }
        }
        callback(new Error(`Origin not allowed by CORS policy: ${origin}`));
      },
      methods: ['GET', 'POST', 'OPTIONS'],
      allowedHeaders: ['Content-Type'],
      maxAge: 600,
    });

    middleware(req, res, next);
  };
}

export function securityHeadersMiddleware(
  _req: Request,
  res: Response,
  next: NextFunction
): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  next();
}

export interface RateLimiterOptions {
  windowMs: number;
  maxRequests: number;
  maxTrackedIps?: number;
}

export interface RateLimiterMiddleware {
  (req: Request, res: Response, next: NextFunction): void;
  pruneExpired: (now?: number) => number;
  getTrackedIpCount: () => number;
}

export function createRateLimiter(
  options: RateLimiterOptions
): RateLimiterMiddleware {
  const hits = new Map<string, number[]>();
  const maxTrackedIps = options.maxTrackedIps ?? 2000;
  let requestCounter = 0;

  function pruneExpired(now = Date.now()): number {
    const windowStart = now - options.windowMs;
    let removed = 0;
    for (const [ip, timestamps] of hits.entries()) {
      const valid = timestamps.filter((ts) => ts > windowStart);
      if (valid.length === 0) {
        hits.delete(ip);
        removed++;
      } else {
        hits.set(ip, valid);
      }
    }
    return removed;
  }

  const middleware = function rateLimitMiddleware(
    req: Request,
    res: Response,
    next: NextFunction
  ): void {
    const now = Date.now();
    requestCounter++;

    // Periodic & bounded memory cleanup to prevent unbounded IP map growth
    if (requestCounter % 50 === 0 || hits.size >= maxTrackedIps) {
      pruneExpired(now);
      // If still over cap after pruning, evict oldest entries
      while (hits.size >= maxTrackedIps) {
        const oldestKey = hits.keys().next().value;
        if (!oldestKey) break;
        hits.delete(oldestKey);
      }
    }

    // Use req.ip (only respects X-Forwarded-For if Express 'trust proxy' is explicitly enabled)
    const key = req.ip || req.socket.remoteAddress || 'unknown';
    const windowStart = now - options.windowMs;
    const recent = (hits.get(key) ?? []).filter((ts) => ts > windowStart);

    if (recent.length >= options.maxRequests) {
      const oldest = recent[0] ?? now;
      const retryAfterSec = Math.max(
        1,
        Math.ceil((oldest + options.windowMs - now) / 1000)
      );
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({
        error: `Rate limit exceeded. Please wait ${retryAfterSec}s before making another AI request.`,
        code: 'RATE_LIMIT_EXCEEDED',
      });
      return;
    }

    recent.push(now);
    hits.set(key, recent);
    next();
  } as RateLimiterMiddleware;

  middleware.pruneExpired = pruneExpired;
  middleware.getTrackedIpCount = () => hits.size;

  return middleware;
}

export function redactSensitiveText(text: string): string {
  return text.replace(/AIza[0-9A-Za-z\-_]{20,}/g, '[REDACTED_API_KEY]');
}
