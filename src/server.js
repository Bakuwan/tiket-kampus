import { createApp } from './app.js';
import { createAuth } from './auth/index.js';
import { readConfig } from './config/env.js';
import { createPool } from './db/pool.js';
import { createPostgresTicketRepository } from './tickets/postgres-repository.js';
import { createTicketService } from './tickets/service.js';

const config = readConfig();
const pool = config.databaseUrl || process.env.PGHOST ? createPool(config.databaseUrl) : null;
pool?.on('error', (error) => console.error('Database connection failed', { code: error.code }));

const auth = pool && createAuth(pool, { secureCookie: config.secureCookie });
const app = createApp(pool ? {
  authRouter: auth.router,
  authenticate: auth.authenticate,
  csrfProtection: auth.csrfProtection,
  ticketService: createTicketService(createPostgresTicketRepository(pool)),
} : undefined);
const server = app.listen(config.port, config.host, () => {
  console.info(`TiketKampus listening on ${config.host}:${config.port}`);
});
server.on('error', (error) => {
  console.error('Server failed to start', { code: error.code });
  process.exitCode = 1;
});

function shutdown() {
  server.close(async (error) => {
    try {
      await pool?.end();
      process.exitCode = error ? 1 : 0;
    } catch {
      process.exitCode = 1;
    }
  });
  setTimeout(() => process.exit(1), 10000).unref();
}
process.once('SIGTERM', shutdown);
process.once('SIGINT', shutdown);
