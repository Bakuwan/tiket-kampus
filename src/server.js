import { createApp } from './app.js';
import { readConfig } from './config/env.js';

const config = readConfig();
const server = createApp().listen(config.port, config.host, () => {
  console.info(`TiketKampus listening on ${config.host}:${config.port}`);
});
server.on('error', (error) => {
  console.error('Server failed to start', { code: error.code });
  process.exitCode = 1;
});

function shutdown() {
  server.close((error) => {
    process.exitCode = error ? 1 : 0;
  });
  setTimeout(() => process.exit(1), 10000).unref();
}
process.once('SIGTERM', shutdown);
process.once('SIGINT', shutdown);
