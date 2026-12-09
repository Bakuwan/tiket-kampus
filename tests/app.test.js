import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { createApp } from '../src/app.js';
import { readConfig } from '../src/config/env.js';
import { createPool } from '../src/db/pool.js';

async function serve(t) {
  const server = createApp().listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
    server.closeAllConnections();
  }));
  return `http://127.0.0.1:${server.address().port}`;
}

test('health works without database and reports liveness only', async (t) => {
  const base = await serve(t);
  const response = await fetch(`${base}/health`);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    status: 'ok', service: 'tiketkampus', scope: 'liveness',
  });
  assert.equal(response.headers.get('x-powered-by'), null);
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
});

test('root redirects to the login page', async (t) => {
  const base = await serve(t);
  const response = await fetch(base, { redirect: 'manual' });
  assert.equal(response.status, 302);
  assert.equal(response.headers.get('location'), '/login');
});

test('unknown routes remain unavailable instead of pretending features exist', async (t) => {
  const base = await serve(t);
  const response = await fetch(`${base}/missing`);
  assert.equal(response.status, 404);
  assert.deepEqual(await response.json(), { error: 'Not found' });
});

test('oversized body is rejected without exposing internal details', async (t) => {
  const base = await serve(t);
  const response = await fetch(`${base}/tickets`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: `description=${'a'.repeat(17000)}`,
  });
  assert.equal(response.status, 413);
  assert.deepEqual(await response.json(), { error: 'Invalid request' });
});

test('malformed JSON gets a controlled client error', async (t) => {
  const base = await serve(t);
  const response = await fetch(`${base}/tickets`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: '{',
  });
  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), { error: 'Invalid request' });
});

test('invalid configuration fails before server starts', () => {
  for (const PORT of ['0', '-1', '65536', 'abc', '3.5', '']) {
    assert.throws(() => readConfig({ PORT }), /PORT/);
  }
  assert.throws(() => readConfig({ NODE_ENV: 'prod' }), /NODE_ENV/);
  assert.throws(() => createPool(undefined, {}), /DATABASE_URL/);
});
