import dotenv from 'dotenv';
import { z } from 'zod';
import path from 'path';
import { fileURLToPath } from 'url';

// Load .env from workspace root or current directory
dotenv.config();

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().default(4000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  SESSION_SECRET: z.string().min(16, 'SESSION_SECRET must be at least 16 characters for security'),
  SESSION_COOKIE_NAME: z.string().default('taskflow_session'),
  COOKIE_SECURE: z.coerce.boolean().default(false),
  API_BASE_URL: z.string().default('http://localhost:4000'),
  APP_BASE_URL: z.string().default('http://localhost:5173'),
  ALLOWED_ORIGINS: z.string().default('http://localhost:5173'),
  LOG_LEVEL: z.enum(['error', 'warn', 'info', 'debug']).default('info'),
  MAX_FILE_SIZE_BYTES: z.coerce.number().default(26214400), // 25 MB
  USER_STORAGE_QUOTA_BYTES: z.coerce.number().default(1073741824), // 1 GB
});

export type Env = z.infer<typeof EnvSchema>;

let parsedEnv: Env;

try {
  parsedEnv = EnvSchema.parse(process.env);
} catch (error) {
  if (error instanceof z.ZodError) {
    console.error('❌ FATAL: Invalid or missing environment variables:');
    error.errors.forEach((err) => {
      console.error(`   - ${err.path.join('.')}: ${err.message}`);
    });
    process.exit(1);
  }
  throw error;
}

export const env = parsedEnv;
