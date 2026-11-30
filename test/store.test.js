import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../src/store.js';
import { createApp } from '../src/server.js';
import { extract, scenarios, recurrenceSample } from '../public/domain.js';

function payload(language, transcript = scenarios[language]) {
  return { ...extract(transcript), transcript, language, source: 'sample', demo: true, confirmed: true, requestId: randomUUID() };
}

test('saves, matches, resolves and flags recurrence across database reopen', t => {
  const folder = mkdtempSync(join(tmpdir(), 'nk-store-'));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  let date = '2026-11-30T09:00:00Z';
  const dbfile = join(folder, 'civic.sqlite');
  let store = openStore(dbfile, { seed: false, now: () => date });
  const tamil = payload('ta-IN');
  const first = store.create(tamil).report;
  assert.equal(store.create(tamil).report.id, first.id);
  const hindi = store.create(payload('hi-IN')).report;
  assert.notEqual(hindi.id, first.id);
  assert.equal(hindi.issue_id, first.issue_id);
  assert.equal(store.track(first.id).report.transcript, tamil.transcript);
  assert.equal(store.track(hindi.id).timeline[0].detail, 'Related evidence was added.');
  assert.deepEqual(store.dashboard().totals, { reports: 2, active: 1, recurrence: 0, resolved: 0 });
  assert.throws(() => store.advance(first.issue_id, { status: 'Resolved', note: 'Premature' }), /no longer available/);
  store.advance(first.issue_id, { status: 'Assigned', department: 'Public Works' });
  assert.throws(() => store.advance(first.issue_id, { status: 'Resolved' }), /resolution note/);
  store.advance(first.issue_id, { status: 'Resolved', note: 'Repaired road surface.' });
  assert.equal(store.verifyResolved(first.id).citizenConfirmed, true);
  assert.equal(store.verifyResolved(first.id).timeline.filter(e => e.kind === 'Citizen confirmed resolution').length, 1);
  store.close();

  date = '2026-11-30T13:00:00Z';
  store = openStore(dbfile, { seed: false, now: () => date });
  t.after(() => store.close());
  assert.equal(store.track(hindi.id).status, 'Resolved');
  const recurrence = store.create(payload('en-IN', recurrenceSample)).report;
  const issue = store.issue(first.issue_id);
  assert.equal(recurrence.issue_id, first.issue_id);
  assert.equal(issue.status, 'Recurrence Reported');
  assert.equal(issue.reports.length, 3);
  assert.equal(issue.timeline.find(e => e.kind === 'Administrative resolution').detail, 'Repaired road surface.');
  assert.equal(store.dashboard().totals.recurrence, 1);
  store.advance(first.issue_id, { status: 'Resolved', note: 'Repaired again.' });
  assert.equal(store.verifyResolved(first.id).timeline.filter(e => e.kind === 'Citizen confirmed resolution').length, 2);
});

test('seed is idempotent and live and fictional records are isolated', t => {
  const folder = mkdtempSync(join(tmpdir(), 'nk-seed-'));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  const path = join(folder, 'store.sqlite');
  let store = openStore(path);
  assert.equal(store.dashboard().totals.reports, 3);
  store.close();
  store = openStore(path);
  t.after(() => store.close());
  assert.equal(store.dashboard().totals.reports, 3);
  const demo = store.create(payload('en-IN')).report;
  const live = store.create({ ...payload('en-IN'), source: 'voice', demo: false }).report;
  assert.notEqual(live.issue_id, demo.issue_id);
});

test('uncertain nearby reports remain separate and expose a review suggestion', t => {
  const store = openStore(':memory:', { seed: false });
  t.after(() => store.close());
  const first = store.create({ ...payload('en-IN'), lat: 13, lon: 80 }).report;
  const next = store.create({ ...payload('en-IN'), location: 'Fern Nagar Bus Stop', lat: 13.0001, lon: 80 }).report;
  assert.notEqual(next.issue_id, first.issue_id);
  assert.equal(store.issue(next.issue_id).suggested_issue, first.issue_id);
});

test('HTTP requires explicit confirmation and validates content, origin and user input', async t => {
  const store = openStore(':memory:', { seed: false });
  const server = createApp(store).listen(0, '127.0.0.1');
  t.after(async () => {
    await new Promise(resolve => server.close(resolve));
    store.close();
  });
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port;
  const post = (data, headers = { 'Content-Type': 'application/json' }) => fetch(base + '/api/reports', {
    method: 'POST', headers, body: JSON.stringify(data)
  });
  assert.equal((await fetch(base)).status, 200);
  assert.equal((await post({ ...payload('en-IN'), confirmed: false })).status, 400);
  assert.equal((await post({ ...payload('en-IN'), language: 'es-ES' })).status, 400);
  assert.equal((await post(payload('en-IN'), { 'Content-Type': 'text/plain' })).status, 415);
  assert.equal((await post(payload('en-IN'), { 'Content-Type': 'application/json', Origin: 'https://elsewhere.example' })).status, 403);
  assert.equal((await post({ ...payload('en-IN'), transcript: 'x'.repeat(24_000) })).status, 413);
  assert.equal(store.dashboard().totals.reports, 0);
  const result = await post(payload('en-IN'));
  assert.equal(result.status, 201);
  const { report } = await result.json();
  assert.match(report.id, /^NK-[0-9A-F]{16}$/);
  assert.equal((await fetch(base + '/api/reports/' + report.id)).status, 200);
  assert.equal((await fetch(base + '/.env')).status, 404);
});
