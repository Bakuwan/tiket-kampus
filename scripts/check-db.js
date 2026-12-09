import { readConfig } from '../src/config/env.js';
import { createPool } from '../src/db/pool.js';

const pool = createPool(readConfig().databaseUrl);
try {
  await pool.query('SELECT 1');
  console.info('Database connection OK');
} catch (error) {
  console.error('Database connection failed', { code: error.code ?? error.name });
  process.exitCode = 1;
} finally {
  await pool.end();
}
