import { Request, Response, NextFunction } from 'express';
import { env } from '../config/env.js';

export function requestLogger(req: Request, res: Response, next: NextFunction) {
  const startTime = Date.now();

  res.on('finish', () => {
    const duration = Date.now() - startTime;
    const statusCode = res.statusCode;
    const logData = {
      timestamp: new Date().toISOString(),
      correlationId: req.correlationId,
      method: req.method,
      path: req.originalUrl || req.url,
      status: statusCode,
      durationMs: duration,
      ip: req.ip,
    };

    if (statusCode >= 500) {
      console.error(`[HTTP] ${logData.method} ${logData.path} ${logData.status} (${logData.durationMs}ms) [${logData.correlationId}]`);
    } else if (statusCode >= 400) {
      console.warn(`[HTTP] ${logData.method} ${logData.path} ${logData.status} (${logData.durationMs}ms) [${logData.correlationId}]`);
    } else if (env.LOG_LEVEL === 'debug' || env.NODE_ENV === 'development') {
      console.log(`[HTTP] ${logData.method} ${logData.path} ${logData.status} (${logData.durationMs}ms) [${logData.correlationId}]`);
    }
  });

  next();
}

