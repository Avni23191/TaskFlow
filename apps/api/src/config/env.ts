import dotenv from 'dotenv';
import { z } from 'zod';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootEnvPath = path.resolve(__dirname, '../../../../.env');
const apiEnvPath = path.resolve(__dirname, '../../.env');

// Load monorepo root .env first, then fallback to apps/api/.env (never overwriting CLI env vars)
dotenv.config({ path: rootEnvPath });
dotenv.config({ path: apiEnvPath });

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().default(4000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  SESSION_SECRET: z.string().min(16, 'SESSION_SECRET must be at least 16 characters for security'),
  SESSION_COOKIE_NAME: z.string().default('taskflow_session'),
  COOKIE_SECURE: z.coerce.boolean().default(false),
  API_BASE_URL: z.string().default(process.env.RENDER_EXTERNAL_URL || 'http://localhost:4000'),
  APP_BASE_URL: z.string().default(process.env.RENDER_EXTERNAL_URL || 'http://localhost:5173'),
  ALLOWED_ORIGINS: z.string().default(process.env.RENDER_EXTERNAL_URL || 'http://localhost:5173'),
  LOG_LEVEL: z.enum(['error', 'warn', 'info', 'debug']).default('info'),
  EMAIL_TRANSPORT: z.enum(['gmail', 'apps_script', 'brevo', 'memory']).default('gmail'),
  GMAIL_USER: z.string().trim().optional().default(''),
  GMAIL_APP_PASSWORD: z.string().trim().optional().default(''),
  GMAIL_SMTP_PORT: z.coerce.number().default(587),
  GMAIL_FROM_NAME: z.string().trim().default('TaskFlow'),
  APPS_SCRIPT_WEBHOOK_URL: z.string().trim().optional().default(''),
  APPS_SCRIPT_SECRET: z.string().trim().optional().default(''),
  BREVO_API_KEY: z.string().trim().optional().default(''),
  SERVE_WEB_STATIC: z.coerce.boolean().default(true),
  ARGON_MEMORY_COST: z.coerce.number().default(65536),
  ARGON_TIME_COST: z.coerce.number().default(3),
  ARGON_PARALLELISM: z.coerce.number().default(4),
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

