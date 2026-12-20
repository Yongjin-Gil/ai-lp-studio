'use strict';
// 화성 A/B: 후보↔버전↔테이크 매핑, 허용된 payload 차이, 서로 다른 시작점, 전환·정지·반복, 새로고침 복원 (가짜 fetch·오디오)
const {test, before} = require('node:test');
const assert = require('node:assert/strict');
const H = require('../harmony-ab.js');
const Ace = require('../ace-client.js');
const DT = require('../dit-tokens.js');
const G = require('../song-generator.js');
const SongStore = require('../song-store.js');
const {FakeLockManager, FakeStorage} = require('./helpers/fakes.cjs');
const band = require('./fixtures/reference/indie-band--band-lift.json');
const count = (t, o) => DT.count(t, o);
before(() => DT.load());

async function pair(opts = {}) {
  const storage = new FakeStorage(), locks = new FakeLockManager();
  const store = await SongStore.open({storage, locks: locks.client('a'), tabId: 'tab-a'});
  const d = G.assemble(band.brief, band.raw, count);
  const base = await store.addRevision({kind: 'ai', brief: band.brief, title: d.title, lyrics: d.lyrics, styles: d.styles, human: d.human, generator: {raw: band.raw}});
  const args = {id: 'ab', baseRevisionId: base, aId: 'g-descend', bId: 'em-yearn', seed: 77, buildPayload: Ace.buildPayload, measure: DT.measure, ...opts};
  const cmp = await H.createPair(store, args);
  return {store, storage, locks, base, cmp, args};
}

test('두 후보는 같은 조·박자이고 네 마디 모두 코드와 베이스가 다름', () => {
  const {'g-descend': a, 'em-yearn': b} = H.CANDIDATES;
  assert.deepEqual(H.differingBars(a, b), [0, 1, 2, 3]);
  assert.deepEqual(H.differingBars(a, a), []);
  assert.deepEqual([a.keyScale, a.timeSignature], [b.keyScale, b.timeSignature]);
});

test('비교쌍: 두 payload는 화성 문장만 다르고 248 이하, 가사 동일, 같은 시드, 기준 버전은 그대로 현재 버전', async () => {
  const {store, base, cmp, args} = await pair();
  const doc = store.read(), [pa, pb] = ['A', 'B'].map(s => Ace.buildPayload(doc.revisions[cmp.sides[s].revisionId]));
  assert.deepEqual(H.comparePayloads(pa, pb, cmp.sides.A.candidate, cmp.sides.B.candidate), {ok: true, problems: []});
  assert.equal(pa.lyrics, pb.lyrics);
  assert.match(pa.prompt, /Chorus chords: G–D\/F#–Em–C\./); assert.match(pb.prompt, /Chorus chords: Em–C–Am–D\./);
  assert.deepEqual([pa.seed, pa.use_random_seed, pb.seed, pb.use_random_seed], [77, false, 77, false]);
  for (const p of [pa, pb]) assert.ok(DT.measure(p).ditTokens <= 248);
  assert.equal('seed' in Ace.buildPayload(doc.revisions[base]), false, '일반 버전에는 시드를 넣지 않음');
  assert.equal(doc.songs[doc.revisions[base].songId].currentRevisionId, base);
  assert.deepEqual(await H.createPair(store, args), cmp, '다시 불러도 새 버전을 만들지 않음');
  assert.equal(Object.keys(store.read().revisions).length, 3);
});

test('comparePayloads: 가사·시드·질감·편성 등 다른 차이는 모두 잡음', async () => {
  const {store, cmp} = await pair(), doc = store.read();
  const [pa, pb] = ['A', 'B'].map(s => Ace.buildPayload(doc.revisions[cmp.sides[s].revisionId]));
  const bad = x => H.comparePayloads(pa, {...pb, ...x}, cmp.sides.A.candidate, cmp.sides.B.candidate).ok;
  assert.equal(bad({lyrics: pb.lyrics + '!'}), false);
  assert.equal(bad({seed: 78}), false);
  assert.equal(bad({prompt: pb.prompt.replace(', light room ambience', '')}), false);
  assert.equal(bad({prompt: pb.prompt.replace(/ Chorus chords: [^.]+\./, '')}), false);
});

test('조가 다르거나 화성이 같거나 248을 넘으면 버전을 만들기 전에 멈춤', async () => {
  for (const [opts, kind] of [[{bId: 'g-descend'}, 'same-harmony'], [{limit: 100}, 'dit-too-long']]) await assert.rejects(pair(opts), e => e.kind === kind);
  assert.throws(() => H.withHarmony({id: 'r', brief: {...band.brief, keyScale: 'A minor'}, styles: 's'}, H.CANDIDATES['g-descend']), e => e.kind === 'harmony-mismatch');
});

test('제출: A 완성 전 B는 막고, 실제 POST가 A·B 버전과 맞고, 테이크가 비교쌍에 연결됨; 같은 쪽 재제출 없음', async () => {
  const {store, cmp, locks} = await pair();
  const posts = [];
  const fetch = async (url, o = {}) => { const p = new URL(url).pathname;
    const json = body => ({ok: true, status: 200, json: async () => body});
    if (p === '/health') return json({code: 200, data: {status: 'ok'}});
    if (p === '/release_task') { posts.push(JSON.parse(o.body)); return json({code: 200, data: {task_id: 'task-' + posts.length}}); }
    return json({code: 200, data: [{task_id: JSON.parse(o.body).task_id_list[0], status: 1, result: JSON.stringify([{file: '/v1/audio?path=a.wav', seed_value: '77', status: 1}])}]}); };
  const runner = Ace.createRunner({store, fetch, locks: locks.client('a'), delays: {poll: 2}});
  for (const s of H.SIDES) {
    if (s === 'A') assert.equal(H.canGenerate(cmp, {}, 'B'), false);
    assert.equal(H.canGenerate(store.read().comparisons.ab, store.read().takes, s), true);
    const out = await runner.startTake({revisionId: cmp.sides[s].revisionId});
    await H.patch(store, 'ab', c => { c.sides[s].takeId = out.takeId; });
    assert.equal(H.canGenerate(store.read().comparisons.ab, store.read().takes, s), false);
    for (let i = 0; i < 50 && store.read().takes[out.takeId].status !== 'succeeded'; i++) await new Promise(r => setTimeout(r, 5));
  }
  runner.stopAll();
  const doc = store.read(), c = doc.comparisons.ab;
  H.SIDES.forEach((s, i) => { const t = doc.takes[c.sides[s].takeId];
    assert.deepEqual([t.revisionId, t.status, t.taskId, t.result.seed], [c.sides[s].revisionId, 'succeeded', 'task-' + (i + 1), '77']);
    assert.deepEqual(t.payload, posts[i]); assert.ok(posts[i].prompt.includes(H.sentence(c.sides[s].candidate))); assert.equal(H.forTake(doc, t.id).id, 'ab'); });
  assert.equal(posts.length, 2);
});

test('새로고침 복원: A·B 시작점을 따로 저장하고 확인 여부·판정도 남음; WAV 데이터는 저장하지 않음', async () => {
  const {store, storage, locks, cmp} = await pair();
  assert.deepEqual(['A', 'B'].map(s => [cmp.sides[s].start, cmp.sides[s].confirmed]), [[32.7, false], [32.7, false]]);
  await H.patch(store, 'ab', c => { c.sides.A.start = 33.15; c.sides.A.confirmed = true; c.sides.B.start = 35.4; c.judge.B[1] = '판정 어려움'; });
  const again = await SongStore.open({storage, locks: locks.client('b'), tabId: 'tab-b'});
  const c = again.read().comparisons.ab;
  assert.deepEqual([c.sides.A.start, c.sides.A.confirmed, c.sides.B.start, c.sides.B.confirmed, c.judge.B[1]], [33.15, true, 35.4, false, '판정 어려움']);
  assert.equal(c.section.hook, '손이 먼저 기억해');
  assert.ok(JSON.stringify(c).length < 4000);
});

// ---- player ----
function fakeCtx() {
  const ctx = {currentTime: 0, state: 'running', destination: {}, live: new Set(), log: [], closed: false,
    createGain: () => ({gain: {value: 1}, connect() {}, disconnect() {}}),
    createBufferSource: () => { const s = {connect() {}, disconnect() {}, start: (...a) => { ctx.live.add(s); ctx.log.push(a); }, stop: () => { ctx.live.delete(s); }}; return s; },
    close: () => { ctx.closed = true; }};
  return ctx;
}
function player() {
  const ctx = fakeCtx(), p = H.createPlayer(ctx);
  p.setBuffer('A', {duration: 117}); p.setBuffer('B', {duration: 117}); p.setLength(10); p.setStart('A', 33); p.setStart('B', 36);
  return {ctx, p};
}
test('재생: 서로 다른 시작점, A/B 전환은 같은 상대 위치, 처음부터는 각자의 시작점, 소리는 항상 하나', () => {
  const {ctx, p} = player();
  p.listen('A'); assert.deepEqual(ctx.log.at(-1), [0, 33]);
  ctx.currentTime = 4; p.listen('B'); assert.deepEqual(ctx.log.at(-1), [0, 40]); assert.equal(ctx.live.size, 1);
  ctx.currentTime = 12; assert.equal(p.state().position, 2, '반복해도 상대 위치');
  p.listen('A'); assert.deepEqual(ctx.log.at(-1), [0, 35]);
  p.restart(); assert.deepEqual(ctx.log.at(-1), [0, 33]);
  for (let i = 0; i < 20; i++) p.listen(i % 2 ? 'A' : 'B');
  assert.equal(ctx.live.size, 1, '빠른 연타에도 한 소리');
  const s = [...ctx.live][0]; assert.deepEqual([s.loop, s.loopStart, s.loopEnd], [true, 33, 43]);
});
test('재생: 정지·반복 끄기·전체곡·화면 이탈이 소리를 정리함', () => {
  const {ctx, p} = player();
  p.listen('B'); ctx.currentTime = 3; p.setLoop(false);
  assert.deepEqual(ctx.log.at(-1), [0, 39, 7]); assert.equal(ctx.live.size, 1);
  [...ctx.live][0].onended(); assert.equal(p.state().playing, false);
  p.full('A', 20); assert.deepEqual(ctx.log.at(-1), [0, 20]); ctx.currentTime = 5; assert.equal(p.state().position, 22);
  p.listen('B'); assert.deepEqual(ctx.log.at(-1).slice(0, 2), [0, 36], '전체곡을 듣다가 누르면 시작점부터'); assert.equal(ctx.live.size, 1);
  p.stop(); assert.equal(ctx.live.size, 0); assert.equal(p.state().playing, false);
  p.listen('A'); p.destroy(); assert.equal(ctx.live.size, 0); assert.equal(ctx.closed, true); assert.equal(p.listen('A'), false);
});
test('음량 맞추기: 큰 쪽만 낮춤', () => {
  assert.deepEqual(H.matchLevels(0.2, 0.1), {A: 0.5, B: 1}); assert.deepEqual(H.matchLevels(0, 0.1), {A: 1, B: 1});
});
