import express from 'express';
import helmet from 'helmet';
import { fileURLToPath } from 'node:url';

export function createApp({ logger = console } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.set('view engine', 'ejs');
  app.set('views', fileURLToPath(new URL('./views/', import.meta.url)));
  app.use(helmet());
  app.use(express.urlencoded({ extended: false, limit: '16kb' }));
  app.use(express.json({ limit: '16kb' }));
  app.use('/assets', express.static(fileURLToPath(new URL('./public/', import.meta.url))));

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'tiketkampus', scope: 'liveness' });
  });

  app.use((_req, res) => res.status(404).json({ error: 'Not found' }));
  app.use((error, _req, res, _next) => {
    const status = [400, 413, 415].includes(error.status) ? error.status : 500;
    if (status === 500) logger.error('Request failed', { name: error.name });
    res.status(status).json({ error: status === 500 ? 'Internal server error' : 'Invalid request' });
  });
  return app;
}
