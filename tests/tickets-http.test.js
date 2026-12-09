import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { createApp } from '../src/app.js';
import { createTicketService } from '../src/tickets/service.js';
import { adminA, adminB, memberA, memoryRepository, validInput } from './helpers/ticket-fixture.js';

async function serve(t, actor, { csrf = true, service: enabled = true } = {}) {
  const repository = memoryRepository();
  const app = createApp({
    ticketService: enabled ? createTicketService(repository) : undefined,
    authenticate: (_req, _res, next) => { _req.user = actor; next(); },
    csrfProtection: csrf ? (req, res, next) => req.get('x-test-csrf') === 'fixture-token'
      ? next() : res.status(403).json({ error: 'csrf_rejected' }) : undefined,
  });
  app.response.render = function(view, data) { return this.json({ view, data }); };
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
    server.closeAllConnections();
  }));
  const base = `http://127.0.0.1:${server.address().port}`;
  const request = (path, body, extraHeaders = {}) => fetch(`${base}${path}`, {
    redirect: 'manual',
    ...(body !== undefined ? {
      method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', 'x-test-csrf': 'fixture-token', ...extraHeaders },
      body: new URLSearchParams(body),
    } : {}),
  });
  return { request, repository };
}

test('all ticket endpoints redirect unauthenticated requests without trusting client identity', async (t) => {
  const { request, repository } = await serve(t);
  for (const [path, body] of [
    ['/tickets'], ['/tickets/new'], ['/tickets/1'],
    ['/tickets', { ...validInput, reporter_id: '1', role: 'member' }],
    ['/tickets/1/status', { status: 'in_progress', role: 'admin' }],
  ]) {
    const response = await request(path, body);
    assert.equal(response.status, 302);
    assert.equal(response.headers.get('location'), '/login');
  }
  assert.equal(repository.rows.size, 3);
  assert.equal(repository.rows.get('1').status, 'open');
});

test('new form wins over detail route and returns the shared view contract', async (t) => {
  const { request } = await serve(t, memberA);
  const response = await request('/tickets/new');
  assert.equal(response.status, 200);
  const { view, data } = await response.json();
  assert.equal(view, 'member/new');
  assert.deepEqual(data.values, {});
  assert.equal(data.user.id, memberA.id);
});

test('creation redirects and validation re-renders only safe form fields', async (t) => {
  const { request } = await serve(t, memberA);
  const response = await request('/tickets', { ...validInput, status: 'resolved', reporter_id: '3' });
  assert.equal(response.status, 303);
  const detail = await (await request(response.headers.get('location'))).json();
  assert.equal(detail.data.ticket.status, 'open');
  assert.equal(detail.data.ticket.reporter_id, '1');
  const invalid = await request('/tickets', { ...validInput, title: ' ', password: 'secret' });
  assert.equal(invalid.status, 422);
  const { view, data } = await invalid.json();
  assert.equal(view, 'member/new');
  assert.equal(data.errors.title, 'required');
  assert.equal(data.values.password, undefined);
});

test('member list, cross-owner detail and admin operations enforce access', async (t) => {
  const { request, repository } = await serve(t, memberA);
  const list = await (await request('/tickets?status=resolved')).json();
  assert.deepEqual(list.data.tickets.map((row) => row.id), ['1']);
  assert.equal((await request('/tickets/2')).status, 404);
  assert.equal((await request('/tickets/3')).status, 404);
  assert.equal((await request('/tickets/1/status', { status: 'in_progress' })).status, 403);
  assert.equal(repository.rows.get('1').status, 'open');
});

test('admin filter, forward transition and invalid transition follow form contract', async (t) => {
  const { request } = await serve(t, adminA);
  assert.equal((await request('/tickets/new')).status, 403);
  assert.equal((await request('/tickets', validInput)).status, 403);
  const changed = await request('/tickets/1/status', { status: 'in_progress' });
  assert.equal(changed.status, 303);
  const list = await (await request('/tickets?status=in_progress')).json();
  assert.deepEqual(list.data.tickets.map((row) => row.id), ['1']);
  const invalid = await request('/tickets/1/status', { status: 'open' });
  assert.equal(invalid.status, 409);
  const failure = await invalid.json();
  assert.equal(failure.view, 'admin/detail');
  assert.equal(failure.data.ticket.status, 'in_progress');
  assert.equal((await request('/tickets?status=unknown')).status, 422);
});

test('admin cannot read or mutate another unit even via direct requests', async (t) => {
  const { request, repository } = await serve(t, adminB);
  assert.equal((await request('/tickets/1')).status, 404);
  assert.equal((await request('/tickets/1/status', { status: 'in_progress' })).status, 404);
  assert.equal(repository.rows.get('1').status, 'open');
});

test('writes fail closed when CSRF integration is missing or rejects a request', async (t) => {
  const noCsrf = await serve(t, memberA, { csrf: false });
  assert.equal((await noCsrf.request('/tickets', validInput)).status, 503);
  assert.equal(noCsrf.repository.rows.size, 3);
  const csrf = await serve(t, memberA);
  assert.equal((await csrf.request('/tickets', validInput, { 'x-test-csrf': 'wrong' })).status, 403);
  assert.equal(csrf.repository.rows.size, 3);
});

test('authenticated requests without repository integration return service unavailable', async (t) => {
  const { request } = await serve(t, memberA, { service: false });
  assert.equal((await request('/tickets')).status, 503);
});
