import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { env } from './config/env.js';
import { requestIdMiddleware } from './middleware/requestId.js';
import { requestLogger } from './middleware/logger.js';
import { errorHandler } from './middleware/errorHandler.js';
import { healthRouter } from './modules/health/health.router.js';
import { accountRouter, sessionsRouter } from './modules/auth/auth.router.js';
import { tasksRouter } from './modules/tasks/tasks.router.js';
import { assignmentsRouter } from './modules/tasks/assignments.router.js';
import { submissionsRouter } from './modules/submissions/submissions.router.js';
import { contactsRouter, contactRequestsRouter } from './modules/contacts/contacts.router.js';
import { conversationsRouter } from './modules/messaging/messaging.router.js';
import { notificationsRouter, notificationPrefsRouter } from './modules/notifications/notifications.router.js';
import { activityRouter } from './modules/activity/activity.router.js';
import { dashboardRouter } from './modules/dashboard/dashboard.router.js';
import { AppError } from './errors/AppError.js';

export function createServer() {
  const app = express();

  // Trust first reverse proxy (Koyeb, Render, Cloudflare) for accurate req.ip & HTTPS cookies
  app.set('trust proxy', 1);

  // 1. Security & request processing middleware
  app.use(
    helmet({
      contentSecurityPolicy:
        env.NODE_ENV === 'production'
          ? {
              directives: {
                defaultSrc: ["'self'"],
                scriptSrc: ["'self'"],
                styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
                fontSrc: ["'self'", 'https://fonts.gstatic.com'],
                imgSrc: ["'self'", 'data:'],
                connectSrc: ["'self'"],
              },
            }
          : false,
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
      allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token', 'X-Correlation-Id', 'X-Request-Id'],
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
  apiV1Router.use('/account', accountRouter);
  apiV1Router.use('/sessions', sessionsRouter);
  apiV1Router.use('/tasks', tasksRouter);
  apiV1Router.use('/assignments', assignmentsRouter);
  apiV1Router.use('/submissions', submissionsRouter);
  apiV1Router.use('/contacts', contactsRouter);
  apiV1Router.use('/contact-requests', contactRequestsRouter);
  apiV1Router.use('/conversations', conversationsRouter);
  apiV1Router.use('/notifications', notificationsRouter);
  apiV1Router.use('/notification-preferences', notificationPrefsRouter);
  apiV1Router.use('/activity', activityRouter);
  apiV1Router.use('/dashboard', dashboardRouter);

  // Mount versioned API
  app.use('/api/v1', apiV1Router);

  // Also mount health directly on root /health for simple docker/cloud healthchecks
  app.get('/health', (req, res) => res.redirect('/api/v1/health'));

  // 4. Serve built React SPA in production (single-origin deployment)
  const __filename = fileURLToPath(import.meta.url);
  const __dirname = path.dirname(__filename);
  const webDistPath = path.resolve(__dirname, '../../web/dist');
  const webIndexPath = path.join(webDistPath, 'index.html');

  if (env.NODE_ENV === 'production' && env.SERVE_WEB_STATIC && fs.existsSync(webIndexPath)) {
    app.use(express.static(webDistPath));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        return next();
      }
      return res.sendFile(webIndexPath);
    });
  }

  // 5. Catch-all 404 handler for unknown API routes
  app.use((req, res, next) => {
    next(AppError.notFound(`Cannot ${req.method} ${req.originalUrl}`));
  });

  // 6. Centralized Error Handler
  app.use(errorHandler);

  return app;
}

