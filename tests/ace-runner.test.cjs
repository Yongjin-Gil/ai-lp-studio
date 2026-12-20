'use strict';
// T-09/T-10 network part with a fake server (synthetic responses, not T-02 captures): Q3 order, A-10/A-11-style cases.
const {test, before} = require('node:test');
const assert = require('node:assert/strict');
const Ace = require('../ace-client.js');
const DT = require('../dit-tokens.js');
const G = require('../song-generator.js');
const SongStore = require('../song-store.js');
const {FakeLockManager, FakeStorage, tick} = require('./helpers/fakes.cjs');
const band = require('./fixtures/reference/indie-band--band-lift.json');
const count = (t, o) => DT.count(t, o);
const wait = ms => new Promise(r => setTimeout(r, ms));
const FAST = {poll: 5, backoff: [5, 5, 5], save: [5, 5, 5, 5], saveEvery: 5, watch: 1000, healthTimeout: 200, submitTimeout: 200, queryTimeout: 200, writeEvery: 0};

before(() => DT.load());

function fakeServer(script = {}) {
  const calls = [];
  const json = (status, body) => ({ok: status >= 200 && status < 300, status, json: async () => body});
  const f = async (url, opts = {}) => {
    const path = new URL(url).pathname;
    calls.push({path, body: opts.body ? JSON.parse(opts.body) : null, headers: opts.headers || {}});
    const h = script[path];
    if (typeof h === 'function') return h(calls.filter(c => c.path === path).length, opts);
    if (path === '/health') return json(200, {code: 200, data: {status: 'ok'}});
    throw new Error('offline');
  };
  f.calls = calls;
  f.count = p => calls.filter(c => c.path === p).length;
  return f;
}
const ok = (data) => ({ok: true, status: 200, json: async () => ({code: 200, data})});
const query = (status, result) => ok([{task_id: 'task-1', status, result: JSON.stringify(result)}]);

async function setup({fetch, storage = new FakeStorage(), locks = new FakeLockManager()} = {}) {
  const store = await SongStore.open({storage, locks: locks.client('a'), tabId: 'tab-a'});
  const d = G.assemble(band.brief, band.raw, count);
  const v1 = await store.addRevision({kind: 'ai', brief: band.brief, title: d.title, lyrics: d.lyrics, styles: d.styles, human: d.human, generator: {raw: band.raw}});
  await store.holdEdit(); await store.openBuffer(v1);
  const events = [];
  const runner = Ace.createRunner({store, fetch, locks: locks.client('a'), delays: FAST, onChange: e => events.push(e)});
  return {store, runner, v1, storage, locks, events};
}

test('Q3 happy path: health → commit+reserve (before POST) → POST once → queued → polling → succeeded', async () => {
  let reservedSeen = null;
  const server = fakeServer({
    '/release_task': (n, opts) => { reservedSeen = JSON.parse(storageRef.getItem('songdesk.2')).takes; return ok({task_id: 'task-1', status: 'queued', queue_position: 2}); },
    '/query_result': n => n === 1 ? query(0, [{stage: 'inference', progress: 0.3}]) : query(1, [{file: '/v1/audio?path=/x/a.wav', status: 1, metas: {bpm: 88}}]),
  });
  const storageRef = new FakeStorage();
  const {store, runner, v1} = await setup({fetch: server, storage: storageRef});
  store.typeBuffer({lyrics: band.expected.lyrics.replace(band.edit.from, band.edit.to)});
  let reserved;
  const out = await runner.startTake({fromBuffer: true, onReserved: r => { reserved = r; }});
  assert.notEqual(out.revisionId, v1, 'buffer committed as a new version');
  assert.deepEqual(reserved, {revisionId: out.revisionId, takeId: out.takeId});
  assert.equal(Object.values(reservedSeen)[0].status, 'submitting', 'reservation stored before the POST');
  assert.deepEqual(server.calls.map(c => c.path).slice(0, 2), ['/health', '/release_task']);
  assert.deepEqual(server.calls[1].body, band.payloadV2);
  for (let i = 0; i < 40 && store.read().takes[out.takeId].status !== 'succeeded'; i++) await wait(10);
  const t = store.read().takes[out.takeId];
  assert.equal(t.status, 'succeeded');
  assert.equal(t.queuePositionAtSubmit, 2);
  assert.equal(t.result.url, 'http://127.0.0.1:8019/v1/audio?path=/x/a.wav');
  assert.equal(server.count('/release_task'), 1);
  const q = server.calls.find(c => c.path === '/query_result');
  assert.deepEqual([q.body, q.headers['Content-Type']], [{task_id_list: ['task-1']}, 'application/json']);
  assert.equal(store.read().editBuffer.baseRevisionId, out.revisionId, 'buffer stays open on the committed version');
  assert.equal(runner.isPolling(out.takeId), false);
});

test('Q3 engine off: no reservation, no POST, buffer untouched', async () => {
  const server = fakeServer({'/health': () => { throw new Error('down'); }});
  const {store, runner, v1} = await setup({fetch: server});
  store.typeBuffer({title: 'x'});
  await assert.rejects(runner.startTake({fromBuffer: true}), e => e.kind === 'engine-off');
  assert.equal(server.count('/release_task'), 0);
  assert.deepEqual(store.read().takes, {});
  assert.equal(Object.keys(store.read().revisions).length, 1);
  assert.equal(store.read().editBuffer.baseRevisionId, v1);
});

test('Q3 5: reservation save fails → zero POSTs, no take, submit lock released', async () => {
  const server = fakeServer({'/release_task': () => ok({task_id: 'task-1'})});
  const {store, runner, storage, locks} = await setup({fetch: server});
  storage.failWrites = 1;
  await assert.rejects(runner.startTake({fromBuffer: true}), e => e.kind === 'reserve-unsaved');
  assert.equal(server.count('/release_task'), 0);
  assert.deepEqual(store.read().takes, {});
  assert.deepEqual([...locks.held.keys()].filter(n => n.startsWith('submit:')), []);
});

test('Q3 double click / existing in-progress take: the second start goes to the same take, one POST', async () => {
  let release;
  const server = fakeServer({'/release_task': () => new Promise(r => { release = () => r(ok({task_id: 'task-1'})); }), '/query_result': () => query(0, [{stage: 'queued', progress: 0}])});
  const {store, runner} = await setup({fetch: server});
  const first = runner.startTake({fromBuffer: true});
  for (let i = 0; i < 20 && !release; i++) await wait(5);
  const second = await runner.startTake({fromBuffer: true});
  assert.equal(second.existing, true);
  release();
  const a = await first;
  assert.equal(second.takeId, a.takeId);
  assert.equal(server.count('/release_task'), 1);
  runner.stopAll();
});

test('submit outcomes: 429 → failed(busy), 422 → failed(rejected), network/no task_id → unknown; never re-posted', async () => {
  const cases = [
    [() => ({ok: false, status: 429, json: async () => ({detail: 'Server busy: queue is full'})}), 'failed', 'busy'],
    [() => ({ok: false, status: 422, json: async () => ({detail: 'bad'})}), 'failed', 'rejected'],
    [() => ({ok: true, status: 200, json: async () => ({code: 500, error: 'x'})}), 'failed', 'rejected'],
    [() => { throw new Error('reset'); }, 'unknown', undefined],
    [() => ok({}), 'unknown', undefined],
    [() => ({ok: true, status: 200, json: async () => { throw new Error('not json'); }}), 'unknown', undefined],
  ];
  for (const [h, status, kind] of cases) {
    const server = fakeServer({'/release_task': h});
    const {store, runner} = await setup({fetch: server});
    const {takeId} = await runner.startTake({fromBuffer: true});
    const t = store.read().takes[takeId];
    assert.equal(t.status, status);
    assert.equal(t.error?.kind, kind);
    assert.equal(server.count('/release_task'), 1);
  }
});

test('Q3 8: save fails after taskId → keeps submit lock and retries until saved; zero extra POSTs', async () => {
  const server = fakeServer({'/release_task': () => { storage.failWrites = 2; return ok({task_id: 'task-1'}); }, '/query_result': () => query(0, [{stage: 'queued', progress: 0}])});
  const storage = new FakeStorage();
  const {store, runner, locks} = await setup({fetch: server, storage});
  const p = runner.startTake({fromBuffer: true});
  await wait(1);
  const {takeId} = await p;
  assert.equal(JSON.parse(storage.getItem('songdesk.2')).takes[takeId].taskId, 'task-1');
  assert.equal(server.count('/release_task'), 1);
  assert.equal(locks.isHeld('submit:' + takeId), false);
  runner.stopAll();
});

test('polling: 4 network errors in a row → paused; [상태 다시 확인] resumes with one query', async () => {
  let down = true;
  const server = fakeServer({'/release_task': () => ok({task_id: 'task-1'}), '/query_result': () => { if (down) throw new Error('down'); return query(0, [{stage: 'inference', progress: 0.5}]); }});
  const {store, runner} = await setup({fetch: server});
  const {takeId} = await runner.startTake({fromBuffer: true});
  for (let i = 0; i < 60 && store.read().takes[takeId].status !== 'paused'; i++) await wait(10);
  assert.equal(store.read().takes[takeId].status, 'paused');
  assert.equal(server.count('/query_result'), 4);
  down = false;
  await runner.checkAgain(takeId);
  for (let i = 0; i < 30 && store.read().takes[takeId].status === 'paused'; i++) await wait(5);
  assert.equal(store.read().takes[takeId].status, 'running');
  await wait(30);
  assert.equal(server.count('/query_result'), 5, 'one query only');
});

test('resumeAll: a submitting take whose tab is gone becomes unknown; a live submitter is left alone', async () => {
  const storage = new FakeStorage(), locks = new FakeLockManager();
  const A = await SongStore.open({storage, locks: locks.client('A'), tabId: 'tab-A'});
  const v = await A.addRevision({kind: 'manual', brief: band.brief, title: 't', lyrics: band.expected.lyrics, styles: band.expected.styles, human: ''});
  const held = locks.client('A').request('submit:t-live', {}, () => new Promise(() => {}));
  await tick();
  await A.transact(doc => { A.reserveInto(doc, {revisionId: v, payload: band.payloadV2, ditTokens: 1, takeId: 't-live'}); return {}; });
  await A.transact(doc => { doc.takes['t-live'].status = 'succeeded'; A.reserveInto(doc, {revisionId: v, payload: band.payloadV2, ditTokens: 1, takeId: 't-dead'}); doc.takes['t-live'].status = 'submitting'; return {}; });
  const B = await SongStore.open({storage, locks: locks.client('B'), tabId: 'tab-B'});
  const runner = Ace.createRunner({store: B, fetch: fakeServer(), locks: locks.client('B'), delays: FAST});
  await runner.resumeAll({first: true});
  assert.equal(B.read().takes['t-live'].status, 'submitting');
  assert.equal(B.read().takes['t-dead'].status, 'unknown');
  void held;
});

test('only one tab polls a take (poll lock)', async () => {
  const storage = new FakeStorage(), locks = new FakeLockManager();
  const server = fakeServer({'/query_result': () => query(0, [{stage: 'inference', progress: 0.1}])});
  const A = await SongStore.open({storage, locks: locks.client('A'), tabId: 'tab-A'});
  const v = await A.addRevision({kind: 'manual', brief: band.brief, title: 't', lyrics: 'l', styles: 's', human: ''});
  await A.transact(doc => { A.reserveInto(doc, {revisionId: v, payload: band.payloadV2, ditTokens: 1, takeId: 't-1'}); Object.assign(doc.takes['t-1'], {status: 'queued', taskId: 'task-1'}); return {}; });
  const ra = Ace.createRunner({store: A, fetch: server, locks: locks.client('A'), delays: FAST});
  const B = await SongStore.open({storage, locks: locks.client('B'), tabId: 'tab-B'});
  const rb = Ace.createRunner({store: B, fetch: server, locks: locks.client('B'), delays: FAST});
  assert.equal(await ra.startPolling('t-1'), true);
  assert.equal(await rb.startPolling('t-1'), false);
  ra.stopAll();
  await tick();
  assert.equal(await rb.startPolling('t-1'), true, 'takes over once the first tab stops');
  rb.stopAll();
});

test('no Web Locks → generation is refused before any request', async () => {
  const server = fakeServer();
  const store = await SongStore.open({storage: new FakeStorage(), locks: undefined, tabId: 'x'});
  const runner = Ace.createRunner({store, fetch: server, locks: undefined, delays: FAST});
  await assert.rejects(runner.startTake({revisionId: 'r'}), e => e.kind === 'no-locks');
  assert.equal(server.calls.length, 0);
});

test('takeLine wording for the review-screen status line', () => {
  assert.equal(Ace.takeLine({n: 1, status: 'submitting'}), '테이크 1 · 요청을 보내는 중');
  assert.equal(Ace.takeLine({n: 2, status: 'queued', queuePositionAtSubmit: 1}), '테이크 2 · 만드는 중 · 접수할 때 대기 1번째');
  assert.equal(Ace.takeLine({n: 1, status: 'running', lastProgress: 0.42}), '테이크 1 · 만드는 중 42%');
});

// ---------- T-10 ----------
test('다시 요청: unknown take → abandoned + new submitting take in one save, exactly one more POST', async () => {
  let n = 0;
  const server = fakeServer({'/release_task': () => (++n === 1 ? (() => { throw new Error('lost'); })() : ok({task_id: 'task-2'})), '/query_result': () => query(0, [{stage: 'queued', progress: 0}])});
  const {store, runner} = await setup({fetch: server});
  const first = await runner.startTake({fromBuffer: true});
  assert.equal(store.read().takes[first.takeId].status, 'unknown');
  await assert.rejects(runner.startTake({fromBuffer: true}).then(r => { if (r.existing) throw Object.assign(new Error(), {kind: 'blocked'}); }), e => e.kind === 'blocked', 'normal generate cannot skip the confirmation');
  const second = await runner.startTake({revisionId: first.revisionId, replaceTakeId: first.takeId});
  const d = store.read();
  assert.equal(d.takes[first.takeId].status, 'abandoned');
  assert.equal(d.takes[second.takeId].status, 'queued');
  assert.equal(server.count('/release_task'), 2);
  runner.stopAll();
});

test('B-14 (store part): re-generating a stored version does not touch the open edit buffer; two tabs at once → one POST', async () => {
  const storage = new FakeStorage(), locks = new FakeLockManager();
  let release;
  const server = fakeServer({'/release_task': () => new Promise(r => { release = () => r(ok({task_id: 'task-1'})); }), '/query_result': () => query(0, [{stage: 'queued', progress: 0}])});
  const {store: A, v1} = await setup({fetch: server, storage, locks});
  A.typeBuffer({title: '고치는 중'}); await A.setBuffer();
  const bufBefore = JSON.stringify(A.read().editBuffer);
  const B = await SongStore.open({storage, locks: locks.client('b'), tabId: 'tab-b'});
  const ra = Ace.createRunner({store: A, fetch: server, locks: locks.client('a'), delays: FAST});
  const rb = Ace.createRunner({store: B, fetch: server, locks: locks.client('b'), delays: FAST});
  const pa = ra.startTake({revisionId: v1});
  for (let i = 0; i < 20 && !release; i++) await wait(5);
  const b = await rb.startTake({revisionId: v1});
  assert.equal(b.existing, true);
  release();
  const a = await pa;
  assert.equal(b.takeId, a.takeId);
  assert.equal(server.count('/release_task'), 1);
  assert.equal(JSON.stringify(A.read().editBuffer), bufBefore);
  ra.stopAll(); rb.stopAll();
});

test('WAV 저장: fetch → blob → a.download named {제목}-테이크{n}-{takeId}.wav', async () => {
  const clicks = [];
  const fakeDoc = {createElement: () => ({click() { clicks.push(this.download); }})};
  const f = async url => ({ok: true, status: 200, blob: async () => new Blob(['RIFF'])});
  const runner = Ace.createRunner({store: {}, fetch: f, locks: new FakeLockManager().client('a'), delays: FAST});
  const name = await runner.downloadWav({n: 2, id: 't-abc', result: {url: 'http://127.0.0.1:8019/v1/audio?path=x'}}, '손에 익은 문?', {doc: fakeDoc});
  assert.equal(name, '손에 익은 문--테이크2-t-abc.wav');
  assert.deepEqual(clicks, [name]);
  const bad = Ace.createRunner({store: {}, fetch: async () => ({ok: false, status: 404}), locks: new FakeLockManager().client('a'), delays: FAST});
  await assert.rejects(bad.downloadWav({n: 1, id: 't', result: {url: 'x'}}, 't', {doc: fakeDoc}), e => e.kind === 'audio');
});

test('/v1/stats is read for the average only and never changes a take', async () => {
  const server = fakeServer({'/v1/stats': () => ok({jobs: {queued: 5}, avg_job_seconds: 170})});
  const {store, runner} = await setup({fetch: server});
  const before = JSON.stringify(store.read().takes);
  assert.equal((await runner.stats()).avg_job_seconds, 170);
  assert.equal(JSON.stringify(store.read().takes), before);
});

test('결함1 미저장 편집이 있을 때 예약 저장 실패 → 테이크 0개, POST 0회, 편집 내용은 유지', async () => {
  const server = fakeServer({'/release_task': () => ok({task_id: 'task-1'})});
  const {store, runner, storage} = await setup({fetch: server});
  const edited = band.expected.lyrics.replace(band.edit.from, band.edit.to);
  storage.failAll = true;
  await store.setBuffer({lyrics: edited});
  await assert.rejects(runner.startTake({fromBuffer: true}), e => e.kind === 'reserve-unsaved');
  assert.equal(server.count('/release_task'), 0);
  assert.deepEqual(store.read().takes, {});
  assert.equal(Object.keys(store.read().revisions).length, 1, '실패한 커밋 버전도 남지 않음');
  assert.equal(store.read().editBuffer.lyrics, edited);
  storage.failAll = false;
});

// ---- 결함 3: /release_task 15초 제한은 요청 시작부터 본문 읽기까지 ----
function fakeClock() {
  let t = 0, seq = 0; const q = new Map();
  const timers = {
    setTimeout: (f, ms) => { const id = ++seq; q.set(id, {at: t + Math.max(0, ms || 0), f}); return id; },
    clearTimeout: id => q.delete(id),
    setInterval: (f, ms) => { const id = ++seq; const tickFn = () => { q.set(id, {at: t + ms, f: tickFn}); f(); }; q.set(id, {at: t + ms, f: tickFn}); return id; },
    clearInterval: id => q.delete(id),
  };
  async function advance(ms) {
    const end = t + ms;
    for (;;) {
      const due = [...q.entries()].filter(([, e]) => e.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
      if (!due) break;
      q.delete(due[0]); t = due[1].at; due[1].f(); await tick();
    }
    t = end; await tick();
  }
  return {timers, now: () => 1e12 + t, advance, pending: () => q.size};
}
// Headers arrive at once; the body only ends when `deliver` is called, or rejects when the request is aborted.
function slowBodyServer() {
  const s = {deliver: null, aborted: false};
  s.fetch = fakeServer({'/release_task': (n, opts) => ({ok: true, status: 200, json: () => new Promise((res, rej) => {
    s.deliver = () => res({code: 200, data: {task_id: 'task-slow', status: 'queued', queue_position: 1}});
    opts.signal.addEventListener('abort', () => { s.aborted = true; const e = new Error('aborted'); e.name = 'AbortError'; rej(e); });
  })}), '/query_result': () => query(0, [{stage: 'queued', progress: 0}])});
  return s;
}
async function setupClock(fetch) {
  const storage = new FakeStorage(), locks = new FakeLockManager(), clock = fakeClock();
  const store = await SongStore.open({storage, locks: locks.client('a'), tabId: 'tab-a'});
  const d = G.assemble(band.brief, band.raw, count);
  const v1 = await store.addRevision({kind: 'ai', brief: band.brief, title: d.title, lyrics: d.lyrics, styles: d.styles, human: d.human, generator: {raw: band.raw}});
  await store.holdEdit(); await store.openBuffer(v1);
  const runner = Ace.createRunner({store, fetch, locks: locks.client('a'), timers: clock.timers, now: clock.now});
  return {store, runner, locks, clock};
}
const submitLocks = locks => [...locks.held.keys()].filter(n => n.startsWith('submit:'));

test('결함3 헤더만 오고 본문이 멎으면 15초에 읽기를 끊고 unknown, POST 1회, 제출 잠금 해제, 이후에도 재제출 없음', async () => {
  const s = slowBodyServer();
  const {store, runner, locks, clock} = await setupClock(s.fetch);
  let settled = false;
  const start = runner.startTake({fromBuffer: true}).then(r => { settled = true; return r; });
  for (let i = 0; i < 50 && !s.deliver; i++) await tick();
  assert.equal(s.fetch.count('/release_task'), 1);
  await clock.advance(14999);
  assert.equal(settled, false, '15초 전에는 기다림');
  assert.equal(Object.values(store.read().takes)[0].status, 'submitting');
  await clock.advance(1);
  for (let i = 0; i < 20 && !settled; i++) await tick();
  assert.equal(settled, true, '15초에 끝남 (헤더 시점부터 새 15초를 시작하지 않음)');
  const {takeId} = await start;
  assert.equal(s.aborted, true, '본문 읽기를 중단');
  assert.equal(store.read().takes[takeId].status, 'unknown');
  assert.deepEqual(submitLocks(locks), []);
  await clock.advance(10 * 60 * 1000);
  await runner.resumeAll({first: true});
  await clock.advance(60 * 1000);
  assert.equal(store.read().takes[takeId].status, 'unknown');
  assert.equal(s.fetch.count('/release_task'), 1, '자동 재제출 없음');
  assert.equal(clock.pending(), 0, '남은 타이머 없음');
  runner.stopAll();
});

test('결함3 대조: 제한 직전(14.999초)에 본문이 오면 기존대로 taskId 저장 → 조회', async () => {
  const s = slowBodyServer();
  const {store, runner, locks, clock} = await setupClock(s.fetch);
  const start = runner.startTake({fromBuffer: true});
  for (let i = 0; i < 50 && !s.deliver; i++) await tick();
  await clock.advance(14999);
  s.deliver();
  const {takeId} = await start;
  const t = store.read().takes[takeId];
  assert.deepEqual([t.status, t.taskId, s.aborted], ['queued', 'task-slow', false]);
  assert.deepEqual(submitLocks(locks), []);
  assert.equal(runner.isPolling(takeId), true);
  await clock.advance(3000);
  assert.equal(s.fetch.count('/query_result'), 1);
  assert.equal(s.fetch.count('/release_task'), 1);
  runner.stopAll();
});

test('결함3 /health와 /query_result도 본문 읽기까지 제한 시간 안: 멎은 본문은 엔진 꺼짐·연결 실패로 끝남', async () => {
  const hang = (n, opts) => ({ok: true, status: 200, json: () => new Promise((res, rej) => opts.signal.addEventListener('abort', () => rej(new Error('aborted'))))});
  const server = fakeServer({'/health': hang});
  const {runner, clock} = await setupClock(server);
  let h = null; runner.health().then(r => { h = r; });
  await tick(); await clock.advance(2999); assert.equal(h, null);
  await clock.advance(1); for (let i = 0; i < 10 && !h; i++) await tick();
  assert.deepEqual(h, {ok: false});
  assert.equal(clock.pending(), 0);
});

test('결함3 /query_result 본문이 멎으면 10초에 끊고 연결 실패 1회로 셈 (재제출 없음)', async () => {
  let queries = 0;
  const server = fakeServer({
    '/release_task': () => ok({task_id: 'task-1', status: 'queued'}),
    '/query_result': (n, opts) => { queries++; return {ok: true, status: 200, json: () => new Promise((res, rej) => opts.signal.addEventListener('abort', () => rej(new Error('aborted'))))}; },
  });
  const {store, runner, clock} = await setupClock(server);
  const {takeId} = await runner.startTake({fromBuffer: true});
  await clock.advance(3000);
  assert.equal(queries, 1);
  await clock.advance(9999);
  assert.equal(store.read().takes[takeId].netFailures || 0, 0);
  await clock.advance(1);
  assert.equal(store.read().takes[takeId].netFailures, 1);
  assert.equal(server.count('/release_task'), 1);
  runner.stopAll();
});

// ---------- 3차: band-lift 편곡이 실제 /release_task 본문에 실림 (resolve → SongBrief → assemble → buildPayload → POST) ----------
const SB3 = require('../song-brief.js');
const Catalog3 = require('../genre-catalog.js');
const BAND_LIFT_PROMPT = [
  /First chorus: short strummed guitar chords, steady bass, light snare\./,
  /Bridge: vocal over one clean guitar picking single notes, nothing else; last beat rests\./,
  /Final chorus: ringing open guitar chords, walking bass, full kit with crash\./,
  /Only the band grows\./,
  /Every chorus: same melody, low register and level; hold the vowels of “손이 먼저 기억해”\./,
];
async function postedBandLift() {
  const brief = SB3.buildBrief(band.selection, band.storyInput, Catalog3.resolve('indie-band', 'band-lift'));
  const d = G.assemble(brief, band.raw, count);
  const server = fakeServer({'/release_task': () => ok({task_id: 'task-1', status: 'queued', queue_position: 0}), '/query_result': () => query(0, [])});
  const locks = new FakeLockManager();
  const store = await SongStore.open({storage: new FakeStorage(), locks: locks.client('a'), tabId: 'tab-a'});
  const v1 = await store.addRevision({kind: 'ai', brief, title: d.title, lyrics: d.lyrics, styles: d.styles, human: d.human, generator: {raw: band.raw}});
  const runner = Ace.createRunner({store, fetch: server, locks: locks.client('a'), delays: FAST});
  const out = await runner.startTake({revisionId: v1});
  runner.stopAll?.();
  const posted = server.calls.find(c => c.path === '/release_task');
  return {brief, d, posted, take: store.read().takes[out.takeId], server};
}

test('3차 실제 POST 본문: prompt에 첫 후렴 편성·브리지 마지막 한 박 쉼·마지막 후렴 대비, lyrics는 구간 이름만, take.payload = 전송값', async () => {
  const {brief, d, posted, take, server} = await postedBandLift();
  assert.equal(server.count('/release_task'), 1);
  const {prompt, lyrics} = posted.body;
  for (const re of BAND_LIFT_PROMPT) assert.match(prompt, re);
  // 순서: 벌스 → 첫 후렴 → 브리지 → 마지막 후렴
  const at = s => prompt.indexOf(s);
  assert.ok(at('Verses:') < at('First chorus:') && at('First chorus:') < at('Bridge:') && at('Bridge:') < at('Final chorus:'));
  assert.ok(/Same low|low register and level/.test(prompt), '보컬은 같은 낮은 음역·세기');
  assert.doesNotMatch(prompt, /two muted guitar strums|stops for one beat/, 'pulse 장치는 band-lift에 없음');
  // 전송 lyrics: 세 태그는 이름만, 편성·쉼 지시 없음, 노래 줄은 그대로
  for (const t of ['[Chorus]', '[Bridge]', '[Final Chorus]']) assert.ok(lyrics.split('\n').includes(t), t);
  assert.doesNotMatch(lyrics, /strummed|last beat|ringing|picking|single notes|bars:/);
  assert.equal(lyrics, DT.engineLyrics(d.lyrics, brief));
  for (const l of band.raw.slots.br) assert.ok(lyrics.includes(l));
  // 검수용 Lyrics는 상세 헤더 유지
  assert.match(d.lyrics, /\[Bridge · 4 bars: single picked guitar notes, last beat empty\]/);
  assert.match(d.lyrics, /\[Chorus · 8 bars: short strummed chords, steady bass, light snare\]/);
  assert.deepEqual(take.payload, posted.body, '보관한 take.payload = 실제 전송값');
});
