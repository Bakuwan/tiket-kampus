import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { test } from 'node:test';
import pg from 'pg';
import { seedDemo } from '../db/seeds/demo.js';
import { createApp } from '../src/app.js';
import { createAuth } from '../src/auth/index.js';
import { migrate } from '../src/db/migrate.js';
import { createPostgresTicketRepository } from '../src/tickets/postgres-repository.js';
import { createTicketService } from '../src/tickets/service.js';

const connectionString = process.env.TEST_DATABASE_URL;

test('PostgreSQL supports real login, logout, constraints and member ticket isolation', {
  skip: !connectionString && 'Set TEST_DATABASE_URL to a dedicated test database',
}, async (t) => {
  const schema = `tk_test_${randomUUID().replaceAll('-', '')}`;
  const control = new pg.Pool({ connectionString });
  await control.query(`CREATE SCHEMA ${schema}`);
  let server;
  const pool = new pg.Pool({ connectionString, options: `-c search_path=${schema}` });
  t.after(async () => {
    if (server?.listening) await new Promise((resolve) => server.close(resolve));
    await pool.end();
    await control.query(`DROP SCHEMA ${schema} CASCADE`);
    await control.end();
  });

  await Promise.all([migrate(pool), migrate(pool)]);
  const accounts = await seedDemo(pool);
  assert.equal(accounts.length, 4);
  assert.deepEqual(await seedDemo(pool), []);
  await assert.rejects(pool.query('UPDATE users SET role = $1', ['owner']), { code: '23514' });
  await assert.rejects(pool.query('UPDATE users SET unit_id = -1'), { code: '23503' });
  await assert.rejects(pool.query('UPDATE users SET email = lower($1)', [accounts[0].email]), { code: '23505' });

  const auth = createAuth(pool, { secureCookie: false });
  server = createApp({
    authRouter: auth.router,
    authenticate: auth.authenticate,
    csrfProtection: auth.csrfProtection,
    ticketService: createTicketService(createPostgresTicketRepository(pool)),
  }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}`;
  const get = (path, cookie = '') => fetch(base + path, { redirect: 'manual', headers: { cookie } });
  const post = (path, cookie, form) => fetch(base + path, {
    method: 'POST', redirect: 'manual', headers: { cookie }, body: new URLSearchParams(form),
  });
  const tokenOf = async (response) => (await response.text()).match(/name="_csrf" value="([^"]+)"/)?.[1];
  const cookieOf = (response) => response.headers.get('set-cookie')?.split(';')[0];

  assert.equal((await get('/tickets')).headers.get('location'), '/login');
  const sessions = new Map();
  for (const account of accounts) {
    const page = await get('/login');
    const anonymousCookie = cookieOf(page);
    const csrf = await tokenOf(page);
    assert.match(page.headers.get('set-cookie'), /HttpOnly; SameSite=Lax/);
    const form = { email: account.email.toUpperCase(), password: account.password, _csrf: csrf };
    assert.equal((await post('/login', anonymousCookie, { ...form, _csrf: '' })).status, 403);
    assert.equal((await post('/login', anonymousCookie, { ...form, password: 'incorrect' })).status, 422);
    const login = await post('/login', anonymousCookie, form);
    assert.equal(login.status, 303);
    assert.equal(login.headers.get('location'), '/tickets');
    const cookie = cookieOf(login);
    assert.ok(cookie && cookie !== anonymousCookie);
    assert.equal((await get('/tickets', anonymousCookie)).headers.get('location'), '/login');
    assert.equal((await get('/tickets/new', cookie)).status, account.role === 'member' ? 200 : 403);
    sessions.set(account.email, cookie);
  }

  const member = sessions.get('member.lab@tiketkampus.example');
  const memberForm = await get('/tickets/new', member);
  const csrf = await tokenOf(memberForm);
  const values = { title: 'Komputer uji', category: 'Komputer', location: 'Lab', description: 'Tidak menyala' };
  assert.equal((await post('/tickets', member, values)).status, 403);
  const created = await post('/tickets', member, { ...values, _csrf: csrf, status: 'resolved' });
  assert.equal(created.status, 303);
  const ticketUrl = created.headers.get('location');
  assert.match(await (await get(ticketUrl, member)).text(), /Komputer uji/);
  assert.equal((await pool.query('SELECT status FROM tickets')).rows[0].status, 'open');
  const otherAdmin = sessions.get('admin.perpustakaan@tiketkampus.example');
  assert.equal((await get(ticketUrl, otherAdmin)).status, 404);

  assert.equal((await post('/logout', member, {})).status, 403);
  const logout = await post('/logout', member, { _csrf: csrf });
  assert.equal(logout.headers.get('location'), '/login');
  assert.equal((await get(ticketUrl, member)).headers.get('location'), '/login');
});
