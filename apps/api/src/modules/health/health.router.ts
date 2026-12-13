import { Router, Request, Response } from 'express';
import { prisma } from '../../prisma.js';

export const healthRouter = Router();

healthRouter.get('/health', (req: Request, res: Response) => {
  res.status(200).json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
    service: 'taskflow-api',
    environment: process.env.NODE_ENV || 'development',
  });
});

healthRouter.get('/ready', async (req: Request, res: Response) => {
  let dbStatus = 'disconnected';
  let dbLatencyMs = -1;

  try {
    const start = Date.now();
    await prisma.$queryRaw`SELECT 1`;
    dbLatencyMs = Date.now() - start;
    dbStatus = 'connected';

    return res.status(200).json({
      status: 'ready',
      timestamp: new Date().toISOString(),
      database: {
        status: dbStatus,
        latencyMs: dbLatencyMs,
      },
    });
  } catch (error) {
    return res.status(503).json({
      status: 'not_ready',
      timestamp: new Date().toISOString(),
      database: {
        status: 'error',
        message: (error as Error).message,
      },
    });
  }
});

