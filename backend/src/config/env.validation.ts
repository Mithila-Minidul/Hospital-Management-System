type Env = Record<string, unknown>;

const REQUIRED = [
  'DATABASE_URL',
  'DIRECT_URL',
  'JWT_ACCESS_SECRET',
  'JWT_REFRESH_SECRET',
  'CORS_ORIGINS',
] as const;

function read(config: Env, key: string): string {
  const value = config[key];
  return typeof value === 'string' ? value.trim() : '';
}

export function validateEnv(config: Env): Env {
  const missing = REQUIRED.filter((key) => !read(config, key));

  if (missing.length) {
    throw new Error(
      `Missing required environment variables: ${missing.join(', ')}. Check backend/.env.`,
    );
  }

  const port = Number(config.PORT ?? 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be an integer between 1 and 65535.');
  }

  const access = read(config, 'JWT_ACCESS_SECRET');
  const refresh = read(config, 'JWT_REFRESH_SECRET');

  if (access.length < 32 || refresh.length < 32) {
    throw new Error('JWT secrets must each be at least 32 characters long.');
  }

  if (access === refresh) {
    throw new Error('JWT access and refresh secrets must be different.');
  }

  const corsOrigins = read(config, 'CORS_ORIGINS')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  if (!corsOrigins.length) {
    throw new Error('CORS_ORIGINS must contain at least one origin.');
  }

  return { ...config, PORT: port, CORS_ORIGINS: corsOrigins.join(',') };
}