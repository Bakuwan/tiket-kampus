import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createPostgresTicketRepository } from '../src/tickets/postgres-repository.js';
import { adminA, memberA, validInput } from './helpers/ticket-fixture.js';

test('SQL scopes reads by owner/unit and keeps untrusted values in parameters', async () => {
  const calls = [];
  const repo = createPostgresTicketRepository({ query: async (text, values) => { calls.push({ text, values }); return { rows: [] }; } });
  await repo.list({ actor: memberA });
  assert.match(calls[0].text, /t\.reporter_id = \$1 AND u\.unit_id = \$2/);
  assert.deepEqual(calls[0].values, ['1', '10']);
  await repo.list({ actor: adminA, status: "open' OR TRUE--" });
  assert.match(calls[1].text, /u\.unit_id = \$1 AND t\.status = \$2/);
  assert.ok(!calls[1].text.includes("open'"));
  assert.deepEqual(calls[1].values, ['10', "open' OR TRUE--"]);
  await repo.findById({ actor: memberA, id: '7' });
  assert.match(calls[2].text, /t\.id = \$3/);
  assert.deepEqual(calls[2].values, ['1', '10', '7']);
  for (const { text } of calls) assert.match(text, /u\.name AS reporter_name/);
});

test('SQL creation uses authenticated reporter and database time; update includes unit and expected status', async () => {
  const calls = [];
  const repo = createPostgresTicketRepository({ query: async (text, values) => { calls.push({ text, values }); return { rows: [{ id: '9' }] }; } });
  await repo.create({ actor: memberA, values: validInput });
  assert.match(calls[0].text, /'open', CURRENT_TIMESTAMP/);
  assert.match(calls[0].text, /u\.id = \$1 AND u\.unit_id = \$2/);
  assert.deepEqual(calls[0].values.slice(0, 2), ['1', '10']);
  await repo.updateStatus({ actor: adminA, id: '9', from: 'open', to: 'in_progress' });
  assert.match(calls[1].text, /u\.unit_id = \$1 AND t\.id = \$2 AND t\.status = \$3/);
  assert.deepEqual(calls[1].values, ['10', '9', 'open', 'in_progress']);
});

test('typed ID errors map to unavailable resource but operational errors propagate', async () => {
  for (const code of ['22P02', '22003']) {
    const repo = createPostgresTicketRepository({ query: async () => { throw Object.assign(new Error(), { code }); } });
    assert.equal(await repo.findById({ actor: memberA, id: 'not-a-number' }), null);
  }
  const repo = createPostgresTicketRepository({ query: async () => { throw Object.assign(new Error(), { code: 'ECONNREFUSED' }); } });
  await assert.rejects(repo.findById({ actor: memberA, id: '1' }), { code: 'ECONNREFUSED' });
});
