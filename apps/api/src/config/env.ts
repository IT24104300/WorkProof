import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  /**
   * Which environment this is (spec §11 environment separation). Separate from
   * NODE_ENV: staging runs production builds but must never hold real customer data.
   */
  APP_ENV: z.enum(['local', 'development', 'staging', 'production']).default('local'),
  API_PORT: z.coerce.number().int().positive().default(4000),
  APP_URL: z.string().url().default('http://localhost:3000'),
  DATABASE_URL: z.string().url(),
  REDIS_URL: z.string().url().default('redis://localhost:6379'),
  SESSION_SECRET: z.string().min(32, 'SESSION_SECRET must be at least 32 characters'),
  S3_ENDPOINT: z.string().url().optional(),
  S3_BUCKET: z.string().default('workproof-evidence'),
  S3_ACCESS_KEY: z.string().optional(),
  S3_SECRET_KEY: z.string().optional(),
  SMTP_URL: z.string().optional(),
  /**
   * How emails go out: "smtp" (SMTP_URL, Mailpit locally), "log" (printed to the
   * API log, for running without a mail server) or "memory" (kept for tests).
   */
  EMAIL_TRANSPORT: z.enum(['smtp', 'log', 'memory']).default('log'),
  EMAIL_FROM: z.string().default('WorkProof <no-reply@workproof.local>'),
  /** Rate-limit counters: "memory" for one instance, "redis" when running several. */
  RATE_LIMIT_STORE: z.enum(['memory', 'redis']).default('memory'),
  /** Multiplies every rate limit. Tests raise it; production leaves it at 1. */
  RATE_LIMIT_SCALE: z.coerce.number().min(1).max(10_000).default(1),
  /** Check new passwords against known breaches (Have I Been Pwned, k-anonymity). */
  BREACHED_PASSWORD_CHECK: z.enum(['off', 'hibp']).default('off'),
  /** Current Terms of Service / Privacy Policy versions users accept at sign-up. */
  TERMS_VERSION: z.string().default('2026-11-01'),
  PRIVACY_VERSION: z.string().default('2026-11-01'),
  SESSION_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(14),
  OPENAI_API_KEY: z.string().optional(),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).optional(),
});

export type Env = z.infer<typeof envSchema>;

/** Parse once at startup and fail fast with a readable message. */
function loadEnv(): Env {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`);
    throw new Error(`Invalid environment variables:\n${issues.join('\n')}`);
  }
  const data = parsed.data;
  // spec §14 breached-password controls: on by default in staging and production.
  if (!process.env.BREACHED_PASSWORD_CHECK && ['staging', 'production'].includes(data.APP_ENV)) {
    data.BREACHED_PASSWORD_CHECK = 'hibp';
  }
  return data;
}

export const env = loadEnv();
