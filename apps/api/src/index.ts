import { createServer } from './server.js';
import { env } from './config/env.js';
import { prisma } from './prisma.js';
import { jobsService } from './modules/jobs/jobs.service.js';

const app = createServer();
jobsService.startWorker(60_000);

const server = app.listen(env.PORT, () => {
  console.log(`====================================================`);
  console.log(`🚀 TaskFlow Backend API running on port ${env.PORT}`);
  console.log(`🌐 Base URL: ${env.API_BASE_URL}`);
  console.log(`🩺 Health check: ${env.API_BASE_URL}/api/v1/health`);
  console.log(`🩺 Readiness check: ${env.API_BASE_URL}/api/v1/ready`);
  console.log(`Environment: ${env.NODE_ENV}`);
  console.log(`====================================================`);
});

// Graceful shutdown handling
const handleGracefulShutdown = async (signal: string) => {
  console.log(`\nReceived ${signal}. Shutting down gracefully...`);
  server.close(async () => {
    console.log('HTTP server closed.');
    await prisma.$disconnect();
    console.log('Database connections closed.');
    process.exit(0);
  });

  // Force close after 10s if dangling connections
  setTimeout(() => {
    console.error('Forced shutdown after timeout.');
    process.exit(1);
  }, 10000);
};

process.on('SIGTERM', () => handleGracefulShutdown('SIGTERM'));
process.on('SIGINT', () => handleGracefulShutdown('SIGINT'));

