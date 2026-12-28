import path from 'node:path';

const BACKEND_ROOT = path.resolve(import.meta.dirname, '..');

const DEVELOPMENT_DEFAULTS = {
  JWT_SECRET: 'dev-only-secret-change-me-before-deploying',
  MANAGER_PASSWORD: 'demo-password',
};

export interface AppConfig {
  port: number;
  databasePath: string;
  factoryTimeZone: string;
  managerUsername: string;
  managerPassword: string;
  jwtSecret: string;
  tokenLifetimeSeconds: number;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  return {
    port: Number(env.PORT ?? 4000),
    databasePath: path.resolve(BACKEND_ROOT, env.DATABASE_PATH ?? './data/orders.db'),
    factoryTimeZone: env.FACTORY_TIME_ZONE ?? 'Asia/Kuala_Lumpur',
    managerUsername: env.MANAGER_USERNAME ?? 'manager',
    managerPassword: readSecret(env, 'MANAGER_PASSWORD'),
    jwtSecret: readSecret(env, 'JWT_SECRET'),
    tokenLifetimeSeconds: 8 * 60 * 60, // one shift
  };
}

/** Secrets have a convenient default in development and none in production. */
function readSecret(env: NodeJS.ProcessEnv, name: keyof typeof DEVELOPMENT_DEFAULTS): string {
  const value = env[name];
  if (env.NODE_ENV === 'production' && (!value || value === DEVELOPMENT_DEFAULTS[name])) {
    throw new Error(`${name} must be set to a private value when NODE_ENV=production`);
  }
  return value || DEVELOPMENT_DEFAULTS[name];
}

/** Loads backend/.env when present. Real environment variables take precedence. */
export function loadEnvFile(): void {
  try {
    process.loadEnvFile(path.join(BACKEND_ROOT, '.env'));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
}
