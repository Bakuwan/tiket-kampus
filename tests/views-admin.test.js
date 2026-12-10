import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { createApp } from '../src/app.js';
import { createTicketService } from '../src/tickets/service.js';
import { adminA, memberA, memoryRepository } from './helpers/ticket-fixture.js';

async function serve(t, actor) {
  const repository = memoryRepository();
  const app = createApp({
    ticketService: createTicketService(repository),
    authenticate: (req, res, next) => { req.user = actor; res.locals.csrfToken = 'token'; next(); },
    csrfProtection: (_req, _res, next) => next(),
  });
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => { server.close(); server.closeAllConnections(); });
  const request = (path, body) => fetch(`http://127.0.0.1:${server.address().port}${path}`, {
    redirect: 'manual', ...(body && { method: 'POST', body: new URLSearchParams(body) }),
  });
  return { request, repository };
}

test('admin melihat dan memfilter hanya tiket unitnya', async (t) => {
  const { request } = await serve(t, adminA);
  const all = await (await request('/tickets')).text();
  assert.match(all, /href="\/tickets\/1"/);
  assert.doesNotMatch(all, /href="\/tickets\/3"/);
  assert.match(await (await request('/tickets?status=resolved')).text(), /Belum ada laporan berstatus Selesai/);
  assert.equal((await request('/tickets?status=salah')).status, 422);
});

test('admin mengubah status berurutan sampai selesai', async (t) => {
  const { request, repository } = await serve(t, adminA);
  assert.match(await (await request('/tickets/1')).text(), /value="in_progress"/);
  assert.equal((await request('/tickets/1/status', { status: 'resolved' })).status, 409);
  for (const status of ['in_progress', 'resolved']) {
    assert.equal((await request('/tickets/1/status', { status })).status, 303);
  }
  assert.equal(repository.rows.get('1').status, 'resolved');
  assert.match(await (await request('/tickets/1')).text(), /sudah selesai/);
});

test('akses lintas unit lewat URL ditolak tanpa mengubah data', async (t) => {
  const { request, repository } = await serve(t, adminA);
  assert.equal((await request('/tickets/3')).status, 404);
  assert.equal((await request('/tickets/3/status', { status: 'in_progress' })).status, 404);
  assert.equal(repository.rows.get('3').status, 'open');
});

test('member tidak bisa membaca tiket member lain atau mengubah status', async (t) => {
  const { request } = await serve(t, memberA);
  assert.equal((await request('/tickets/2')).status, 404);
  assert.equal((await request('/tickets/1/status', { status: 'in_progress' })).status, 403);
});
