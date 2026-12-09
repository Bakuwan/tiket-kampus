import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTicketService } from '../src/tickets/service.js';
import { FIELD_LIMITS } from '../src/tickets/validation.js';
import { adminA, adminB, memberA, memberA2, memberB, memoryRepository, validInput } from './helpers/ticket-fixture.js';

const fails = (status, code) => (error) => error.status === status && (!code || error.code === code);
const fixture = () => { const repo = memoryRepository(); return { repo, service: createTicketService(repo) }; };

test('member creation whitelists fields and uses authenticated reporter and initial status', async () => {
  const { service } = fixture();
  const ticket = await service.create(memberA, {
    ...validInput, title: '  Proyektor rusak  ', reporter_id: memberB.id, unit_id: '20', status: 'resolved', role: 'admin',
  });
  assert.equal(ticket.reporter_id, memberA.id);
  assert.equal(ticket.status, 'open');
  assert.equal(ticket.title, 'Proyektor rusak');
  assert.equal(ticket.unit_id, undefined);
});

test('member list and detail exclude other reporters and units', async () => {
  const { service } = fixture();
  assert.deepEqual((await service.list(memberA)).map((t) => t.id), ['1']);
  for (const id of ['2', '3', '999']) await assert.rejects(service.get(memberA, id), fails(404));
  assert.equal((await service.get(memberA2, '2')).reporter_id, '2');
});

test('admin list and status filter stay within their own unit', async () => {
  const { service } = fixture();
  await service.changeStatus(adminA, '1', 'in_progress');
  assert.deepEqual((await service.list(adminA)).map((t) => t.id), ['1', '2']);
  assert.deepEqual((await service.list(adminA, 'in_progress')).map((t) => t.id), ['1']);
  assert.deepEqual((await service.list(adminB)).map((t) => t.id), ['3']);
  await assert.rejects(service.list(adminA, ['open', 'resolved']), fails(422));
  await assert.rejects(service.list(adminA, 'constructor'), fails(422));
});

test('cross-unit reads and updates fail without mutation', async () => {
  const { service, repo } = fixture();
  await assert.rejects(service.get(adminB, '1'), fails(404));
  await assert.rejects(service.changeStatus(adminB, '1', 'in_progress'), fails(404));
  assert.equal(repo.rows.get('1').status, 'open');
});

test('member cannot update status, admin cannot create', async () => {
  const { service } = fixture();
  await assert.rejects(service.changeStatus(memberA, '1', 'in_progress'), fails(403));
  await assert.rejects(service.create(adminA, validInput), fails(403));
});

test('authentication and malformed identities fail closed', async () => {
  const { service } = fixture();
  await assert.rejects(service.list(), fails(401));
  for (const actor of [{}, { ...memberA, unit_id: null }, { ...memberA, role: 'owner' }]) {
    await assert.rejects(service.list(actor), fails(403));
  }
});

test('all report fields reject blank, non-string, and oversized values without insertion', async () => {
  const { service, repo } = fixture();
  for (const [field, limit] of Object.entries(FIELD_LIMITS)) {
    for (const value of [' ', [], {}, 'x'.repeat(limit + 1)]) {
      await assert.rejects(service.create(memberA, { ...validInput, [field]: value }), fails(422));
    }
  }
  await assert.rejects(service.create(memberA, undefined), fails(422));
  assert.equal(repo.rows.size, 3);
});

test('transition matrix permits only forward steps and rejects same/reverse/skip/unknown status', async () => {
  for (const from of ['open', 'in_progress', 'resolved']) {
    for (const to of ['open', 'in_progress', 'resolved', 'closed', 'toString', undefined]) {
      const { service, repo } = fixture();
      repo.rows.get('1').status = from;
      if ((from === 'open' && to === 'in_progress') || (from === 'in_progress' && to === 'resolved')) {
        assert.equal((await service.changeStatus(adminA, '1', to)).status, to);
      } else {
        await assert.rejects(service.changeStatus(adminA, '1', to), fails(['open', 'in_progress', 'resolved'].includes(to) ? 409 : 422));
        assert.equal(repo.rows.get('1').status, from);
      }
    }
  }
});

test('concurrent duplicate transitions produce one winner and one conflict', async () => {
  const { service, repo } = fixture();
  const results = await Promise.allSettled([
    service.changeStatus(adminA, '1', 'in_progress'), service.changeStatus(adminA, '1', 'in_progress'),
  ]);
  assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1);
  assert.equal(results.find((r) => r.status === 'rejected').reason.status, 409);
  assert.equal(repo.rows.get('1').status, 'in_progress');
});

test('malformed ticket identifiers do not reach the repository', async () => {
  const { service } = fixture();
  for (const id of ['', '../1', "1' OR true", ['1']]) await assert.rejects(service.get(memberA, id), fails(404));
});
