import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import { requestIdMiddleware } from './middleware/requestId.js';
import { requestLogger } from './middleware/logger.js';
import { errorHandler } from './middleware/errorHandler.js';
import { healthRouter } from './modules/health/health.router.js';
import { AppError } from './errors/AppError.js';

export function createServer() {
  const app = express();

  // 1. Security & request processing middleware
  app.use(
    helmet({
      contentSecurityPolicy: env.NODE_ENV === 'production' ? undefined : false,
    })
  );

  const allowedOrigins = env.ALLOWED_ORIGINS.split(',').map((o) => o.trim());
  app.use(
    cors({
      origin: (origin, callback) => {
        // Allow requests with no origin (e.g. mobile apps, curl, server-to-server)
        if (!origin || allowedOrigins.includes(origin) || allowedOrigins.includes('*')) {
          return callback(null, true);
        }
        return callback(new Error('Blocked by CORS policy'));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Correlation-Id', 'X-Request-Id'],
    })
  );

  app.use(cookieParser());
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));

  // 2. Correlation ID & structured request logging
  app.use(requestIdMiddleware);
  app.use(requestLogger);

  // 3. API Routes under /api/v1
  const apiV1Router = express.Router();
  apiV1Router.use('/', healthRouter);

  // Mount versioned API
  app.use('/api/v1', apiV1Router);

  // Also mount health directly on root /health for simple docker healthchecks
  app.get('/health', (req, res) => res.redirect('/api/v1/health'));

  // 4. Catch-all 404 handler
  app.use((req, res, next) => {
    next(AppError.notFound(`Cannot ${req.method} ${req.originalUrl}`));
  });

  // 5. Centralized Error Handler
  app.use(errorHandler);

  return app;
}
