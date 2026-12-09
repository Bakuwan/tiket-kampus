import { randomBytes } from 'node:crypto';
import { hashPassword } from '../../src/auth/password.js';

const units = [
  { name: 'Lab Komputer', emailPrefix: 'lab' },
  { name: 'Perpustakaan', emailPrefix: 'perpustakaan' },
];

export async function seedDemo(pool) {
  const client = await pool.connect();
  const created = [];
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(810202601)');
    for (const unit of units) {
      await client.query('INSERT INTO units (name) VALUES ($1) ON CONFLICT (name) DO NOTHING', [unit.name]);
      for (const role of ['member', 'admin']) {
        const email = `${role}.${unit.emailPrefix}@tiketkampus.example`;
        if ((await client.query('SELECT 1 FROM users WHERE email = $1', [email])).rowCount) continue;
        const password = randomBytes(18).toString('base64url');
        const name = `${role === 'admin' ? 'Admin' : 'Anggota'} ${unit.name}`;
        const result = await client.query(
          `INSERT INTO users (unit_id, name, email, password_hash, role)
           SELECT id, $2, $3, $4, $5 FROM units WHERE name = $1
           ON CONFLICT (email) DO NOTHING`,
          [unit.name, name, email, await hashPassword(password), role],
        );
        if (result.rowCount) created.push({ unit: unit.name, role, email, password });
      }
    }
    await client.query('COMMIT');
    return created;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
