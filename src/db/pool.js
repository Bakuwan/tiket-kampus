import pg from 'pg';

export function createPool(databaseUrl, env = process.env) {
  if (!databaseUrl && !env.PGHOST) {
    throw new Error('DATABASE_URL or PGHOST is required for database operations');
  }
  return new pg.Pool({
    ...(databaseUrl ? { connectionString: databaseUrl } : {
      host: env.PGHOST,
      port: Number(env.PGPORT ?? 5432),
      user: env.PGUSER,
      password: env.PGPASSWORD,
      database: env.PGDATABASE,
    }),
    connectionTimeoutMillis: 5000,
    idleTimeoutMillis: 10000,
    max: 10,
  });
}
