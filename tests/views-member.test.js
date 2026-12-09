import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import ejs from 'ejs';
import { createApp } from '../src/app.js';
import { createTicketService } from '../src/tickets/service.js';
import { FIELD_LIMITS } from '../src/tickets/validation.js';
import { memberA, memoryRepository, validInput } from './helpers/ticket-fixture.js';

const viewsRoot = fileURLToPath(new URL('../src/views/', import.meta.url));

async function serveRealViews(t, actor, { csrfToken = 'csrf-sample-token', empty = false } = {}) {
  const repository = memoryRepository();
  if (empty) repository.rows.clear();
  const app = createApp({
    ticketService: createTicketService(repository),
    authenticate: (_req, res, next) => {
      _req.user = actor;
      if (csrfToken) res.locals.csrfToken = csrfToken;
      next();
    },
    csrfProtection: (req, res, next) => (
      req.body?._csrf === csrfToken ? next() : res.status(403).json({ error: 'csrf_rejected' })
    ),
  });

  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
    server.closeAllConnections();
  }));

  const base = `http://127.0.0.1:${server.address().port}`;
  const request = (path, body) => fetch(`${base}${path}`, {
    redirect: 'manual',
    ...(body !== undefined ? {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ ...(csrfToken ? { _csrf: csrfToken } : {}), ...body }),
    } : {}),
  });

  return { request, repository };
}

test('GET /tickets renders member ledger list and empty state with real EJS', async (t) => {
  const { request } = await serveRealViews(t, memberA);
  const populated = await request('/tickets');
  assert.equal(populated.status, 200);
  const html = await populated.text();
  assert.match(html, /Laporan Saya/);
  assert.match(html, /#1/);
  assert.match(html, /Proyektor rusak/);
  assert.match(html, /Terbuka/);
  assert.match(html, /action="\/logout"/);
  assert.match(html, /name="_csrf" value="csrf-sample-token"/);

  const emptyApp = await serveRealViews(t, memberA, { empty: true });
  const emptyRes = await emptyApp.request('/tickets');
  assert.equal(emptyRes.status, 200);
  const emptyHtml = await emptyRes.text();
  assert.match(emptyHtml, /Belum ada laporan fasilitas yang Anda kirim/);
  assert.match(emptyHtml, /href="\/tickets\/new"/);
});

test('GET /tickets/new renders accessible form fields, limits, and CSRF input', async (t) => {
  const { request } = await serveRealViews(t, memberA);
  const response = await request('/tickets/new');
  assert.equal(response.status, 200);
  const html = await response.text();
  for (const [field, limit] of Object.entries(FIELD_LIMITS)) {
    assert.match(html, new RegExp(`for="${field}"`));
    assert.match(html, new RegExp(`id="${field}"`));
    assert.match(html, new RegExp(`maxlength="${limit}"`));
  }
  assert.match(html, /name="_csrf" value="csrf-sample-token"/);
});

test('POST /tickets with invalid input renders 422 Indonesian validation errors without leaking extra fields', async (t) => {
  const { request } = await serveRealViews(t, memberA);
  const response = await request('/tickets', {
    ...validInput,
    title: ' ',
    password: 'do-not-leak-secret',
  });
  assert.equal(response.status, 422);
  const html = await response.text();
  assert.match(html, /Laporan belum dapat disimpan/);
  assert.match(html, /Judul laporan wajib diisi\./);
  assert.match(html, /aria-invalid="true"/);
  assert.match(html, /aria-describedby="title-error"/);
  assert.match(html, /Ruang 101/);
  assert.ok(!html.includes('do-not-leak-secret'));
});

test('POST /tickets redirects to detail and detail page renders all workflow statuses', async (t) => {
  const { request, repository } = await serveRealViews(t, memberA);
  const created = await request('/tickets', validInput);
  assert.equal(created.status, 303);
  const location = created.headers.get('location');
  assert.match(location, /^\/tickets\/\d+$/);

  const detailRes = await request(location);
  assert.equal(detailRes.status, 200);
  const openHtml = await detailRes.text();
  assert.match(openHtml, /Terbuka/);
  assert.match(openHtml, /aria-current="step"/);
  assert.match(openHtml, /Proyektor tidak menyala\./);

  const id = location.split('/').pop();
  repository.rows.get(id).status = 'in_progress';
  const progressHtml = await (await request(location)).text();
  assert.match(progressHtml, /Diproses/);

  repository.rows.get(id).status = 'resolved';
  const resolvedHtml = await (await request(location)).text();
  assert.match(resolvedHtml, /Selesai/);
});

test('EJS views escape HTML and attribute payloads to prevent XSS', async (t) => {
  const { request } = await serveRealViews(t, memberA);
  const payload = '<script>alert("xss")</script>" onmouseover="x';
  const created = await request('/tickets', {
    title: payload,
    category: payload,
    location: payload,
    description: payload,
  });
  assert.equal(created.status, 303);

  const listHtml = await (await request('/tickets')).text();
  const detailHtml = await (await request(created.headers.get('location'))).text();
  const loginHtml = await ejs.renderFile(`${viewsRoot}auth/login.ejs`, {
    values: { email: payload },
    errors: { form: 'Kredensial salah' },
  });

  for (const html of [listHtml, detailHtml, loginHtml]) {
    assert.ok(!html.includes('<script>alert("xss")</script>'));
    assert.ok(!html.includes('" onmouseover="x'));
  }
  assert.match(detailHtml, /&lt;script&gt;alert/);
  assert.match(loginHtml, /&lt;script&gt;alert/);
});

test('auth/login.ejs renders login form safely without echoing password', async () => {
  const html = await ejs.renderFile(`${viewsRoot}auth/login.ejs`, {
    values: { email: 'anggota.a@kampus.ac.id', password: 'never-show-password' },
    errors: { form: 'Email atau kata sandi salah.' },
    csrfToken: 'login-csrf-token',
  });
  assert.match(html, /action="\/login"/);
  assert.match(html, /anggota\.a@kampus\.ac\.id/);
  assert.match(html, /Email atau kata sandi salah\./);
  assert.match(html, /name="_csrf" value="login-csrf-token"/);
  assert.ok(!html.includes('never-show-password'));
});

test('static assets serve cleanly and rendered pages obey strict self CSP rules', async (t) => {
  const { request } = await serveRealViews(t, memberA);
  const cssRes = await request('/assets/styles.css');
  assert.equal(cssRes.status, 200);
  assert.match(cssRes.headers.get('content-type') || '', /text\/css/);
  const cssText = await cssRes.text();
  assert.ok(!/https?:\/\//i.test(cssText));

  const jsRes = await request('/assets/app.js');
  assert.equal(jsRes.status, 200);
  assert.match(jsRes.headers.get('content-type') || '', /javascript/);

  for (const path of ['/tickets', '/tickets/new', '/tickets/1']) {
    const html = await (await request(path)).text();
    assert.ok(!/<script(?![^>]*src="\/assets\/app\.js")/i.test(html));
    assert.ok(!/https?:\/\//i.test(html));
  }
});
