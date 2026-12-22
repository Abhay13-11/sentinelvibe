import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config({ path: new URL('../../../.env', import.meta.url) });
dotenv.config();

const boolFromEnv = z
  .union([z.boolean(), z.string()])
  .transform((value) => {
    if (typeof value === 'boolean') return value;
    return value.toLowerCase() === 'true' || value === '1';
  });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  DATABASE_URL: z.string().optional().default(''),
  APP_BASE_URL: z.string().url().default('http://localhost:5173'),
  API_BASE_URL: z.string().url().default('http://localhost:4000'),
  SESSION_SECRET: z.string().min(16).default('dev-only-change-me-session-secret-32chars'),
  SESSION_TTL_HOURS: z.coerce.number().int().min(1).max(720).default(168),
  COOKIE_SECURE: boolFromEnv.default(false),
  GEMINI_API_KEY: z.string().optional().default(''),
  GEMINI_MODEL: z.string().min(1).default('gemini-3.8-flash'),
  GEMINI_TIMEOUT_MS: z.coerce.number().int().min(1000).max(120000).default(20000),
  GEMINI_MAX_RETRIES: z.coerce.number().int().min(0).max(5).default(2),
  SCAN_WORKER_ID: z.string().min(1).default('worker-1'),
  SCAN_TIMEOUT_MS: z.coerce.number().int().min(1000).max(300000).default(60000),
  SCAN_POLL_INTERVAL_MS: z.coerce.number().int().min(200).max(60000).default(2000),
  SCAN_LEASE_MS: z.coerce.number().int().min(5000).max(600000).default(120000),
  SCAN_MAX_RETRIES: z.coerce.number().int().min(0).max(5).default(2),
  MAX_SCAN_CONCURRENCY: z.coerce.number().int().min(1).max(10).default(1),
  FREE_SCAN_QUOTA: z.coerce.number().int().min(1).max(1000).default(2),
  ALLOWED_SCAN_PROFILE: z.enum(['passive_safe']).default('passive_safe'),
  ZAP_ENABLED: boolFromEnv.default(false),
  ZAP_API_URL: z.string().url().default('http://127.0.0.1:8080'),
  ZAP_API_KEY: z.string().optional().default(''),
  ZAP_TIMEOUT_MS: z.coerce.number().int().min(1000).max(180000).default(45000),
  ALLOW_LOCAL_TEST_TARGETS: boolFromEnv.default(false),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
});

export function loadEnv(overrides = {}) {
  const parsed = envSchema.safeParse({ ...process.env, ...overrides });
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Invalid environment configuration: ${issues}`);
  }
  const config = parsed.data;
  if (config.NODE_ENV === 'production') {
    if (config.SESSION_SECRET.includes('dev-only-change-me') || config.SESSION_SECRET.length < 32) {
      throw new Error('Production requires a strong SESSION_SECRET (at least 32 characters).');
    }
    if (config.ALLOW_LOCAL_TEST_TARGETS) {
      throw new Error('ALLOW_LOCAL_TEST_TARGETS must be false in production.');
    }
    if (!config.COOKIE_SECURE) {
      config.COOKIE_SECURE = true;
    }
  }
  return Object.freeze(config);
}

export const env = loadEnv();
