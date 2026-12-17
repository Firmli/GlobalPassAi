import 'reflect-metadata';
import { Logger, ValidationPipe, VersioningType } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { SwaggerModule } from '@nestjs/swagger';
import type { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import cluster from 'node:cluster';
import { availableParallelism } from 'node:os';
import { env } from './config/env';

// Password hashing (argon2) runs on Node's worker threads. The default of four makes sign-ins queue on a larger machine.
// Set before anything uses the thread pool.
process.env.UV_THREADPOOL_SIZE ??= String(Math.max(4, Math.min(availableParallelism(), 16)));

const log = new Logger('Bootstrap');

/**
 * Uploads are held in memory while they are checked. Without a cap, a burst of large uploads would exhaust the memory of
 * the process. Above the cap the caller gets 503 and retries; requests that carry no file are never affected.
 */
function uploadLimit(max: number): (req: Request, res: Response, next: NextFunction) => void {
  let active = 0;
  return (req, res, next) => {
    if (!req.headers['content-type']?.startsWith('multipart/form-data')) return next();
    if (active >= max) {
      res.setHeader('Retry-After', '5');
      res.status(503).json({ statusCode: 503, error: 'Service Unavailable', message: 'Many files are being uploaded right now. Try again in a moment.' });
      return;
    }
    active += 1;
    let released = false;
    const release = (): void => { if (!released) { released = true; active -= 1; } };
    res.once('finish', release);
    res.once('close', release); // also when the client goes away mid-upload
    next();
  };
}

/**
 * Load shedding. A process that is given more work than it can finish answers the excess with 503 straight away.
 * Without this every request is accepted and all of them become slow, until callers time out and retry, which adds more load.
 */
function requestLimit(max: number): (req: Request, res: Response, next: NextFunction) => void {
  let active = 0;
  return (req, res, next) => {
    if (active >= max && !req.path.startsWith('/v1/health')) {
      res.setHeader('Retry-After', '2');
      res.status(503).json({ statusCode: 503, error: 'Service Unavailable', message: 'The service is busy. Try again in a moment.' });
      return;
    }
    active += 1;
    let released = false;
    const release = (): void => { if (!released) { released = true; active -= 1; } };
    res.once('finish', release);
    res.once('close', release);
    next();
  };
}

async function bootstrap(): Promise<void> {
  const cfg = env(); // fails fast on a bad configuration, before anything listens
  const { AppModule } = await import('./app.module'); // loaded here so the primary of a cluster opens no database connections
  const { buildOpenApi } = await import('./openapi');
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bufferLogs: true, rawBody: true }); // rawBody: payment webhooks are verified on the exact bytes that were signed

  app.set('trust proxy', 1); // one proxy hop (load balancer), so rate limits and audit logs see the real address
  app.disable('x-powered-by');
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'same-site' } }));
  app.use(requestLimit(cfg.MAX_CONCURRENT_REQUESTS));
  app.use(uploadLimit(cfg.MAX_CONCURRENT_UPLOADS));
  app.enableCors({
    origin: cfg.CORS_ORIGINS.split(',').map((o) => o.trim()).filter(Boolean),
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Authorization', 'Content-Type', 'X-API-Key', 'X-Request-Id'],
    exposedHeaders: ['X-Request-Id'],
    maxAge: 600,
  });
  app.useBodyParser('json', { limit: '256kb' });
  app.useBodyParser('urlencoded', { limit: '64kb', extended: false });
  app.enableVersioning({ type: VersioningType.URI });
  // Unknown properties are rejected, so a typo or an injected field never reaches a service.
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true, transformOptions: { enableImplicitConversion: false } }));
  app.enableShutdownHooks();

  if (cfg.SWAGGER_ENABLED === 'true') {
    SwaggerModule.setup('docs', app, buildOpenApi(app), { jsonDocumentUrl: 'docs/openapi.json', swaggerOptions: { persistAuthorization: true } });
  }

  const server = app.getHttpServer() as import('node:http').Server;
  // Longer than a load balancer's idle timeout (usually 60 s), so it never reuses a connection this side has just closed.
  server.keepAliveTimeout = 65_000;
  server.headersTimeout = 66_000;
  // A request (an upload on a slow line included) may take two minutes, not forever.
  server.requestTimeout = 120_000;

  await app.listen(cfg.API_PORT);
  log.log(`API on ${cfg.API_URL}${cfg.SWAGGER_ENABLED === 'true' ? `  docs on ${cfg.API_URL}/docs` : ''}  (process ${process.pid})`);
}

// A promise nobody awaited must not take the whole API down with it: log it and keep serving.
process.on('unhandledRejection', (reason) => {
  log.error('Unhandled promise rejection', reason instanceof Error ? reason.stack : String(reason));
});
// After an uncaught exception the process state cannot be trusted: log, then exit so the supervisor (or the cluster primary) starts a clean one.
process.on('uncaughtException', (err) => {
  log.error('Uncaught exception, exiting', err.stack);
  process.exit(1);
});

const workers = env().API_WORKERS;
if (workers > 1 && cluster.isPrimary) {
  cluster.schedulingPolicy = cluster.SCHED_RR; // spread connections evenly; the Windows default lets one process take most of them
  log.log(`Starting ${workers} API processes`);
  for (let i = 0; i < workers; i += 1) cluster.fork();
  let stopping = false;
  for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => { stopping = true; for (const w of Object.values(cluster.workers ?? {})) w?.kill(signal); });
  // A process that dies is replaced, with a pause so a fault at startup cannot spin.
  cluster.on('exit', (worker, code) => {
    if (stopping) return;
    log.error(`API process ${worker.process.pid} exited with code ${code}. Starting another.`);
    setTimeout(() => cluster.fork(), 1000);
  });
} else {
  void bootstrap().catch((err: unknown) => {
    log.error('The API could not start', err instanceof Error ? err.stack : String(err));
    process.exit(1);
  });
}
