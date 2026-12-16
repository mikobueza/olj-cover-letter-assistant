import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import {
  createCorsMiddleware,
  redactSensitiveText,
  securityHeadersMiddleware,
} from './middleware/security.js';
import { aiRouter } from './routes/ai.js';

dotenv.config();

export function checkNodeRuntimeVersion(
  versionString = process.versions.node
): { major: number; supported: boolean; message?: string } {
  const major = Number(versionString.split('.')[0] || 0);
  if (major < 22) {
    return {
      major,
      supported: false,
      message: `Node.js ${versionString} detected. Node.js >= 22.0.0 is required by @google/genai 3.10.0 and recommended for full Web Crypto & Fetch support.`,
    };
  }
  return { major, supported: true };
}

export function createApp() {
  const app = express();

  if (process.env.TRUST_PROXY === 'true') {
    app.set('trust proxy', 1);
  }

  app.use(securityHeadersMiddleware);
  app.use(createCorsMiddleware());
  app.use(express.json({ limit: '1mb' }));

  app.use('/api', aiRouter);

  if (process.env.NODE_ENV === 'production') {
    const __dirname = path.dirname(fileURLToPath(import.meta.url));
    const clientDist = path.resolve(__dirname, '../../dist');
    app.use(express.static(clientDist));
    app.use((_req, res) => {
      res.sendFile(path.join(clientDist, 'index.html'));
    });
  }

  // Final centralized Express error handler — never leaks stack traces or API keys
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const errObj = err as Record<string, unknown> | undefined;
    const rawMsg =
      typeof errObj?.message === 'string'
        ? redactSensitiveText(errObj.message)
        : 'Internal server error.';

    if (rawMsg.startsWith('Origin not allowed by CORS policy')) {
      res.status(403).json({ error: rawMsg, code: 'CORS_FORBIDDEN' });
      return;
    }
    if (err instanceof SyntaxError && 'body' in err) {
      res
        .status(400)
        .json({ error: 'Malformed JSON request body.', code: 'BAD_JSON' });
      return;
    }

    const status =
      typeof errObj?.status === 'number' &&
      errObj.status >= 400 &&
      errObj.status < 600
        ? errObj.status
        : 500;

    res.status(status).json({
      error: status >= 500 ? 'An unexpected server error occurred.' : rawMsg,
      code: status >= 500 ? 'INTERNAL_SERVER_ERROR' : 'REQUEST_ERROR',
    });
  });

  return app;
}

const isDirectRun =
  process.argv[1] &&
  (process.argv[1].endsWith('server/index.ts') ||
    process.argv[1].endsWith('server/index.js'));

if (isDirectRun) {
  const nodeCheck = checkNodeRuntimeVersion();
  if (!nodeCheck.supported && nodeCheck.message) {
    console.warn(`[WARNING] ${nodeCheck.message}`);
  }
  const port = Number(process.env.PORT || 3001);
  const app = createApp();
  app.listen(port, () => {
    console.log(
      `OLJ Cover Letter Assistant API server listening on http://localhost:${port}`
    );
  });
}
