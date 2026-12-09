export function readConfig(env = process.env) {
  const port = Number(env.PORT ?? 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be an integer between 1 and 65535');
  }
  const nodeEnv = env.NODE_ENV ?? 'development';
  if (!['development', 'test', 'production'].includes(nodeEnv)) {
    throw new Error('NODE_ENV must be development, test, or production');
  }
  const cookieSecure = env.COOKIE_SECURE ?? String(nodeEnv === 'production');
  if (!['true', 'false'].includes(cookieSecure)) {
    throw new Error('COOKIE_SECURE must be true or false');
  }
  return {
    port,
    host: env.HOST ?? '127.0.0.1',
    nodeEnv,
    secureCookie: cookieSecure === 'true',
    databaseUrl: env.DATABASE_URL,
  };
}
