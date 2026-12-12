import path from 'node:path';

export interface Config {
  port: number;
  jwtSecret: string;
  databasePath: string;
  corsOrigin: string | undefined;
}

/** Reads settings from environment variables (optionally loaded from backend/.env). */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const isProduction = env.NODE_ENV === 'production';
  if (isProduction && !env.JWT_SECRET) {
    throw new Error('JWT_SECRET must be set in production');
  }
  return {
    port: Number(env.PORT ?? 4000),
    jwtSecret: env.JWT_SECRET ?? 'dev-only-secret-change-me',
    databasePath: env.DATABASE_PATH ?? path.join(process.cwd(), 'data', 'tickets.db'),
    corsOrigin: env.CORS_ORIGIN,
  };
}
