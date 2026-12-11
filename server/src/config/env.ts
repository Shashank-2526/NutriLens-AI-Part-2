import dotenv from 'dotenv'

dotenv.config()

function parseCorsOrigins(raw: string | undefined): string[] {
  if (!raw) return ['http://localhost:5173']
  return raw
    .split(',')
    .map((o) => o.trim())
    .filter((o) => o.length > 0 && o !== '*')
}

export const env = {
  port: Number(process.env.PORT ?? 5000),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  mongoUri: process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/nutrilens_ai',
  jwtSecret:
    process.env.JWT_SECRET ??
    (process.env.NODE_ENV === 'production'
      ? ''
      : 'dev_only_secret_change_before_production_32chars'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '7d',
  corsOrigins: parseCorsOrigins(process.env.CORS_ORIGINS),
  aiServiceUrl: process.env.AI_SERVICE_URL ?? 'http://127.0.0.1:8000',
  aiServiceTimeoutMs: Number(process.env.AI_SERVICE_TIMEOUT_MS ?? 20000),
  clientUrl:
    process.env.CLIENT_URL ??
    parseCorsOrigins(process.env.CORS_ORIGINS)[0] ??
    'http://localhost:5173',
  googleClientId: process.env.GOOGLE_CLIENT_ID ?? '',
  googleClientSecret: process.env.GOOGLE_CLIENT_SECRET ?? '',
  googleRedirectUri:
    process.env.GOOGLE_REDIRECT_URI ??
    'http://localhost:5000/api/auth/google/callback',
}

export function assertValidProductionEnv(): void {
  if (env.nodeEnv === 'production') {
    if (!env.jwtSecret || env.jwtSecret.length < 32) {
      throw new Error(
        'JWT_SECRET must be set to at least 32 characters in production.',
      )
    }
    if (env.corsOrigins.length === 0) {
      throw new Error('CORS_ORIGINS must specify explicit allowed origins.')
    }
  }
}
