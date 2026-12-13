import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawnSync } from 'child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootEnvPath = path.resolve(__dirname, '../../../.env');

dotenv.config({ path: rootEnvPath });

const args = process.argv.slice(2);
const prismaBin = path.resolve(__dirname, '../node_modules/.bin', process.platform === 'win32' ? 'prisma.cmd' : 'prisma');

const result = spawnSync(prismaBin, args, {
  stdio: 'inherit',
  env: process.env,
  shell: process.platform === 'win32',
});

process.exit(result.status ?? 1);
