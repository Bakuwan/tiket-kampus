import { createPool } from '../src/db/pool.js';
import { migrate } from '../src/db/migrate.js';
import { seedDemo } from '../db/seeds/demo.js';

const action = process.argv[2];
if (!['migrate', 'seed'].includes(action)) throw new Error('Use migrate or seed');

const pool = createPool(process.env.DATABASE_URL);
try {
  if (action === 'migrate') {
    await migrate(pool);
    console.info('Migration selesai.');
  } else {
    const accounts = await seedDemo(pool);
    if (accounts.length) console.table(accounts);
    else console.info('Semua akun demo sudah ada.');
  }
} finally {
  await pool.end();
}
