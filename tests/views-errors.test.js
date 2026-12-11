import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { Router } from 'express';
import { createApp } from '../src/app.js';
import { sendError } from '../src/http-errors.js';
import { createTicketService } from '../src/tickets/service.js';
import { adminA, memberA, memoryRepository } from './helpers/ticket-fixture.js';

const browser = { accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8' };
const profile = { name: 'Rina Admin', unit_name: 'Lab Komputer' };

async function serve(t, actor, options = {}) {
  const app = createApp({
    ticketService: createTicketService(memoryRepository()),
    authenticate: (req, res, next) => {
      req.user = actor;
      res.locals.csrfToken = 'token';
      res.locals.profile = profile;
      next();
    },
    csrfProtection: (_req, _res, next) => next(),
    ...options,
  });
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => { server.close(); server.closeAllConnections(); });
  return (path, { body, headers = browser } = {}) => fetch(`http://127.0.0.1:${server.address().port}${path}`, {
    redirect: 'manual', headers, ...(body && { method: 'POST', body: new URLSearchParams(body) }),
  });
}

test('browser gets an HTML 404 page for a ticket outside the admin unit', async (t) => {
  const request = await serve(t, adminA);
  const response = await request('/tickets/3');
  const html = await response.text();
  assert.equal(response.status, 404);
  assert.match(response.headers.get('content-type'), /text\/html/);
  assert.match(html, /Laporan tidak ditemukan/);
  assert.match(html, /href="\/tickets"[^>]*>Kembali ke Daftar Unit/);
  assert.doesNotMatch(html, /Proyektor rusak|Dewi Anggota|"error"/);
});

test('missing and out-of-scope tickets render the same page', async (t) => {
  const request = await serve(t, adminA);
  const outside = await (await request('/tickets/3')).text();
  const missing = await (await request('/tickets/999')).text();
  assert.equal(outside, missing);
});

test('browser gets an HTML 403 page when a member tries an admin action', async (t) => {
  const request = await serve(t, memberA);
  const response = await request('/tickets/1/status', { body: { status: 'in_progress' } });
  assert.equal(response.status, 403);
  assert.match(await response.text(), /Akses ditolak/);
});

test('unknown route gets an HTML 404 page in the browser and JSON elsewhere', async (t) => {
  const request = await serve(t, adminA);
  const page = await request('/laporan-saya');
  assert.equal(page.status, 404);
  assert.match(await page.text(), /Halaman tidak ditemukan/);
  const api = await request('/laporan-saya', { headers: { accept: 'application/json' } });
  assert.equal(api.status, 404);
  assert.deepEqual(await api.json(), { error: 'Not found' });
});

test('ticket errors keep their JSON body for non-browser clients', async (t) => {
  const request = await serve(t, adminA);
  const response = await request('/tickets/3', { headers: { accept: 'application/json' } });
  assert.equal(response.status, 404);
  assert.deepEqual(await response.json(), { error: 'not_found' });
});

test('rejected CSRF token renders a page that asks for a reload', async (t) => {
  const authRouter = Router().post('/csrf-check', (req, res) => sendError(req, res, 403, {
    json: { error: 'invalid_csrf_token' }, code: 'invalid_csrf_token',
  }));
  const request = await serve(t, adminA, { authRouter });
  const response = await request('/csrf-check', { body: { _csrf: 'x' } });
  assert.equal(response.status, 403);
  assert.match(await response.text(), /Sesi formulir kedaluwarsa/);
});

test('admin pages show reporter and unit names instead of IDs', async (t) => {
  const request = await serve(t, adminA);
  const list = await (await request('/tickets')).text();
  assert.match(list, /Sari Anggota/);
  assert.match(list, /class="unit-chip">Lab Komputer</);
  assert.doesNotMatch(list, /Anggota #1|Unit 10/);
  assert.match(await (await request('/tickets/1')).text(), /<dd>Sari Anggota<\/dd>/);
});

test('member detail shows the unit name', async (t) => {
  const request = await serve(t, memberA);
  const html = await (await request('/tickets/1')).text();
  assert.match(html, /Unit Layanan<\/dt>\s*<dd>Lab Komputer<\/dd>/);
  assert.doesNotMatch(html, /Unit 10/);
});
