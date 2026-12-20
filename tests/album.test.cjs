'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const {EventEmitter} = require('node:events');
const P = require('../album-planner.js');
const {createApp} = require('../server/server.cjs');
const {createStore, safeName} = require('../server/album-store.cjs');
const {createEngines} = require('../server/engines.cjs');

const CONCEPT = '십 년 산 옥탑방을 떠나는 마지막 일주일';
const SCENES = [['이사 박스', '월요일 아침 편의점 뒤에서 빈 상자를 얻어 골목을 올라왔다', '상자'], ['옥상 빨래줄', '점심에 옥상 빨랫줄을 걷다가 이웃 할머니와 처음 인사했다', '빨랫줄'], ['고장 난 초인종', '저녁 무렵 친구가 벨을 세 번 눌렀지만 소리가 나지 않았다', '초인종'], ['벽의 연필 자국', '밤중 책장을 치우자 키를 재던 표시가 나왔다', '연필'], ['중고 선풍기', '땀을 흘리며 시장까지 걸어가 만 원을 받고 넘겼다', '선풍기'], ['계단 백 개', '비가 쏟아져 난간을 붙잡고 천천히 내려갔다', '난간'], ['마지막 라면', '불 꺼진 부엌 바닥에 앉아 냄비째 먹었다', '냄비'], ['열쇠 두 개', '부동산 사장에게 건네고 돌아서서 크게 웃었다', '열쇠']];
const track = (s, i) => ({no: i + 1, title: s[0], story: s[1], heart: s[2] + ' 고마웠어'});
const PLAN = {title: '옥탑의 일주일', speaker: '서른 살 회사원', narrative: '떠난다.', tracks: SCENES.map(track)};
const engine = replies => { const calls = []; return {calls, label: 'fake', chat: {completions: {create: async q => { calls.push(q); const r = replies[calls.length - 1]; if (r instanceof Error) throw r; assert.ok(r !== undefined, 'unexpected call ' + calls.length); return {choices: [{finish_reason: 'stop', message: {content: typeof r === 'string' ? r : JSON.stringify(r)}}]}; }}}}; };
const clone = v => JSON.parse(JSON.stringify(v));
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'album-'));

test('layout: opens with pulse, closes with band-lift, neighbours differ in concept, tempo and key', () => {
  for (const n of P.COUNTS) {
    const l = P.layout(n);
    assert.equal(l.length, n); assert.equal(l[0].conceptId, 'pulse'); assert.equal(l.at(-1).conceptId, 'band-lift');
    for (let i = 1; i < n; i++) for (const k of ['conceptId', 'bpm', 'keyScale']) assert.notEqual(l[i][k], l[i - 1][k], `${n}:${i}:${k}`);
    for (const t of l) assert.equal(P.briefOf({...t, story: 'x'}).bpm, t.bpm);
  }
  assert.throws(() => P.layout(7), e => e.kind === 'bad-count');
});

test('plan: a clean plan needs one plan call and one review call', async () => {
  const e = engine([PLAN, {events: [], bad: []}]);
  const p = await P.plan({concept: CONCEPT}, {engine: e});
  assert.equal(e.calls.length, 2); assert.equal(p.title, '옥탑의 일주일');
  assert.deepEqual(p.tracks.map(t => t.title), SCENES.map(s => s[0]));
  assert.deepEqual(p.generator.left, []);
});

test('plan: only overlapping tracks are rewritten, then the review may fix one more', async () => {
  const bad = clone(PLAN); bad.tracks[4] = {...bad.tracks[1], no: 5};
  const e = engine([bad, {tracks: [track(SCENES[4], 4), {no: 1, title: '건드리면 안 됨', story: '이 곡은 고치라고 하지 않았는데 바뀌었다 정말', heart: '돌'}]},
    {bad: [{no: 7, why: '모순', title: '식은 라면', story: '가스가 끊긴 부엌에서 컵라면에 찬물을 부었다', heart: '배고프다'}]}]);
  const p = await P.plan({concept: CONCEPT}, {engine: e});
  assert.deepEqual(JSON.parse(e.calls[1].messages[1].content).fix.map(f => f.no), [5]);
  assert.equal(p.tracks[0].title, '이사 박스'); assert.equal(p.tracks[4].title, '중고 선풍기'); assert.equal(p.tracks[6].title, '식은 라면');
  assert.deepEqual(p.generator.changes.map(c => [c.step, c.no]), [['fix', 5], ['review', 7]]);
});

test('plan: unreadable answers are retried, then fail clearly', async () => {
  assert.equal((await P.plan({concept: CONCEPT}, {engine: engine(['음', PLAN, {bad: []}])})).tracks.length, 8);
  await assert.rejects(P.plan({concept: CONCEPT}, {engine: engine(['a', 'b', 'c'])}), e => e.kind === 'invalid-plan');
});

test('problems: foreign words are allowed only when the user wrote them', () => {
  const t = clone(PLAN.tracks); t[0].story = 'KTX를 타고 새벽에 부산으로 내려가는 길이었다';
  assert.deepEqual(P.problems('KTX 안에서', t, 8), []);
  assert.deepEqual(P.problems(CONCEPT, t, 8).map(p => p.no), [1]);
});

test('store: folder names are safe, duplicates get a number, albums survive a restart', () => {
  assert.equal(safeName('../a/b: "c"'), 'a b c'); assert.equal(safeName('...'), '제목 없는 앨범');
  const root = tmp(), s = createStore(root);
  const dirs = [1, 2].map(() => { const a = s.create({title: '옥탑'}); return path.basename(s.place(a.id)); });
  assert.deepEqual(dirs, ['옥탑', '옥탑 (2)']);
  assert.equal(createStore(root).list().length, 2);
  fs.rmSync(root, {recursive: true});
});

const noEngines = {ensure: async () => {}, status: async () => [], stop() {}};
async function withApp(opts, fn) {
  const albumsDir = opts.albumsDir || tmp(), app = createApp({albumsDir, engines: noEngines, ...opts});
  await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${app.server.address().port}`;
  const post = (p, b, h = {}) => fetch(base + p, {method: 'POST', headers: {'Content-Type': 'application/json', ...h}, body: JSON.stringify(b)});
  try { await fn({app, base, post, albumsDir}); } finally { await app.idle(); app.server.closeAllConnections(); await new Promise(r => app.server.close(r)); fs.rmSync(albumsDir, {recursive: true, force: true}); }
}
const raw = (base, p, headers = {}) => new Promise((res, rej) => { const u = new URL(base); http.get({host: u.hostname, port: u.port, path: p, headers}, r => { r.resume(); res(r.statusCode); }).on('error', rej); });

test('server: plans an album and stores it in a folder named after the title', () => withApp({llm: engine([PLAN, {bad: []}])}, async ({app, base, post, albumsDir}) => {
  const r = await post('/api/albums', {concept: CONCEPT}); assert.equal(r.status, 201);
  const {id} = await r.json(); await app.idle();
  const a = await (await fetch(`${base}/api/albums/${id}`)).json();
  assert.equal(a.status, 'planned'); assert.equal(a.tracks.length, 8); assert.ok(a.tracks[0].durationSec > 60);
  assert.equal(JSON.parse(fs.readFileSync(path.join(albumsDir, '옥탑의 일주일', 'album.json'))).id, id);
}));

test('server: a failed plan keeps the concept and can be retried', () => withApp({llm: engine([Object.assign(new Error('x'), {kind: 'writer-off'}), PLAN, {bad: []}])}, async ({app, base, post}) => {
  const {id} = await (await post('/api/albums', {concept: CONCEPT})).json(); await app.idle();
  const a = await (await fetch(`${base}/api/albums/${id}`)).json();
  assert.equal(a.status, 'failed'); assert.match(a.error, /연결이 끊겼어요/); assert.equal(a.concept, CONCEPT);
  assert.equal((await post(`/api/albums/${id}/retry`, {})).status, 202); await app.idle();
  assert.equal(app.store.get(id).status, 'planned');
  assert.equal((await post(`/api/albums/${id}/retry`, {})).status, 409);
}));

test('server: a plan interrupted by a shutdown resumes on the next start', async () => {
  const albumsDir = tmp(), {id} = createStore(albumsDir).create({status: 'planning', concept: CONCEPT, trackCount: 8, voiceId: 'male', tracks: []});
  await withApp({albumsDir, llm: engine([PLAN, {bad: []}])}, async ({app}) => { await app.idle(); assert.equal(app.store.get(id).status, 'planned'); });
});

test('server: rejects bad input, other sites, and private files', () => withApp({llm: engine([])}, async ({base, post}) => {
  for (const b of [{concept: ' '}, {concept: 'x', trackCount: 7}, {concept: 'x', voiceId: 'toString'}]) assert.equal((await post('/api/albums', b)).status, 400);
  assert.equal((await post('/api/albums', {concept: 'x'}, {Origin: 'https://evil.example'})).status, 403);
  assert.equal((await post('/api/albums', {concept: 'x'}, {'Content-Type': 'text/plain'})).status, 415);
  assert.equal(await raw(base, '/api/albums', {Host: 'evil.example'}), 403);
  for (const p of ['/.claude/launch.json', '/server/server.cjs', '/..%2f..%2fetc/hosts', '/%2e%2e/x.js', '/albums/x/album.json', '/%E0%A4%A']) assert.ok([400, 404].includes(await raw(base, p)), p);
  assert.equal(await raw(base, '/album.html'), 200); assert.equal(await raw(base, '/'), 200);
  const part = await fetch(base + '/album.html', {headers: {Range: 'bytes=0-14'}});
  assert.equal(part.status, 206); assert.equal(await part.text(), '<!doctype html>');
}));

test('engines: adopts a running engine, starts a missing one once, and stops only its own', async () => {
  const up = new Set([1]), spawned = [], killed = [];
  const spawn = cmd => { const c = new EventEmitter(); c.kill = () => killed.push(cmd); spawned.push(cmd); setTimeout(() => up.add(2), 5); return c; };
  const e = createEngines({root: '/r', logDir: tmp(), pollMs: 2, spawn, defs: {a: {name: 'A', port: 1, command: 'a'}, b: {name: 'B', port: 2, command: 'b'}},
    fetch: async u => { if (!up.has(Number(new URL(u).port))) throw new Error('refused'); return {ok: true}; }});
  await Promise.all([e.ensure('a'), e.ensure('b'), e.ensure('b')]);
  assert.deepEqual(spawned, ['/r/b']);
  assert.deepEqual((await e.status()).map(s => s.status), ['ready', 'ready']);
  e.stop(); assert.deepEqual(killed, ['/r/b']);
});

test('engines: an engine that exits at once is reported, not waited for', async () => {
  const spawn = () => { const c = new EventEmitter(); c.kill = () => {}; setTimeout(() => c.emit('exit', 1, null), 2); return c; };
  const e = createEngines({root: '/r', logDir: tmp(), pollMs: 5, spawn, defs: {b: {name: 'B', port: 2, command: 'b'}}, fetch: async () => { throw new Error('refused'); }});
  await assert.rejects(e.ensure('b'), x => x.kind === 'engine-off');
  assert.match((await e.status())[0].error, /종료됨/);
});

test('album songs on the beat: two verses, a bridge, and no chorus-break-chorus', () => {
  const C = require('../genre-catalog.js');
  for (const s of C.subgenres.filter(x => C.isOpen(x.id) && x.genreId !== 'hiphop')) for (const t of P.layout(8, s.id).filter(x => x.conceptId === 'pulse')) {
    const b = P.briefOf({...t, story: 'x'}, {subgenreId: s.id});
    assert.deepEqual(b.sections.map(x => x.tag), ['Intro', 'Verse 1', 'Chorus', 'Verse 2', 'Chorus', 'Bridge', 'Final Chorus', 'Outro'], s.id);
    assert.ok(b.durationSec >= 95 && b.durationSec <= 240, `${s.id} ${b.durationSec}`);
    if (b.timeSignature === '4/4' && t.bpm <= 145) assert.ok((b.barScale || 1) === 1, `${s.id} ${t.bpm} stretched`);
    assert.doesNotMatch(JSON.stringify(b.text), /break/i);
    for (const x of b.sections.filter(y => Array.isArray(y.slots))) for (const n of x.slots) assert.ok(b.slotSyllables[n]);
  }
});

test('album rap: hook and verse alternate, short lines, no stretched bars at rap tempo', () => {
  const C = require('../genre-catalog.js');
  for (const s of C.subgenres.filter(x => C.isOpen(x.id) && x.genreId === 'hiphop')) for (const t of P.layout(8, s.id)) {
    const b = P.briefOf({...t, story: 'x'}, {subgenreId: s.id});
    assert.deepEqual(b.slotSyllables.v1, [7, 10]); assert.deepEqual(b.slotSyllables.v2, [7, 10]);
    assert.doesNotMatch(b.text.styles.arc.join(' '), /\{A\}/);
    if (t.conceptId !== 'pulse') continue;
    assert.deepEqual(b.sections.map(x => x.tag), ['Intro', 'Hook', 'Verse 1', 'Hook', 'Verse 2', 'Final Hook', 'Outro'], s.id);
    assert.ok(b.durationSec >= 95 && b.durationSec <= 200, `${s.id} ${b.durationSec}`);
    if (t.bpm <= 110) assert.ok(!b.barScale);
  }
});

// ---- 가사와 노래 ----
const FIX = id => require(`./fixtures/reference/indie-band--${id}.json`);
const CONCEPT_OF = P.layout(8).map(t => t.conceptId);
// 요청을 보고 알맞은 답을 주는 가짜 모델: 기획 → 그대로, 가사 → 그 컨셉의 기준 가사.
const songs = () => { let n = 0; const calls = []; return {calls, label: 'fake', chat: {completions: {create: async q => {
  const u = JSON.parse(q.messages.at(-1).content.startsWith('{') ? q.messages.at(-1).content : q.messages[1].content); calls.push(u);
  let r = {bad: []};
  if (u.slots && Array.isArray(u.slots) && u.concept) r = PLAN;
  else if (u.reply?.hooks) r = {facts: [], heart: 'h', hooks: [['우리 다시 만나', '네가 보고 싶어', '이제 너를 놓아', '아직 널 사랑해', '고마웠다 정말', '너에게로 간다', '괜찮다 이제는', '나를 믿어 볼래', '다시 웃어 볼래', '너를 안고 싶다'][n++]]};
  else if (u.reply?.slots?.v2 && u.reply.slots.b2) { const p = clone(FIX('pulse').raw), l = clone(FIX('band-lift').raw); r = {...p, slots: {...p.slots, c: '내일도 걸어갈게', v2: l.slots.v2, br: l.slots.br}}; }
  else if (u.reply?.slots) { const id = ['band-lift', 'intimate', 'pulse'].find(c => JSON.stringify(Object.keys(FIX(c).raw.slots).sort()) === JSON.stringify(Object.keys(u.reply.slots).sort())); r = clone(FIX(id).raw); }
  return {choices: [{finish_reason: 'stop', message: {content: JSON.stringify(r)}}]};
}}}}; };
const json = (b, status = 200) => ({ok: status < 400, status, json: async () => b});
function fakeMusic({failFirst = false, dropFirst = false} = {}) {
  const sent = []; let n = 0;
  const f = async (url, opts) => {
    if (dropFirst && url.endsWith('/query_result') && JSON.parse(opts.body).task_id_list[0] === 'k1') throw new Error('ECONNREFUSED'); // 엔진이 꺼짐
    if (url.endsWith('/release_task')) { sent.push(JSON.parse(opts.body)); return json({code: 200, data: {task_id: 'k' + ++n}}); }
    if (url.endsWith('/query_result')) { const id = JSON.parse(opts.body).task_id_list[0]; return json({code: 200, data: [failFirst && id === 'k1' ? {task_id: id, status: 2, result: JSON.stringify([{status: 2, error: 'boom'}])} : {task_id: id, status: 1, result: JSON.stringify([{file: '/v1/audio?path=' + id, seed_value: '7'}])}]}); }
    return {ok: true, status: 200, arrayBuffer: async () => new Uint8Array(2000).buffer};
  };
  return Object.assign(f, {sent});
}
async function planned(ctx, extra = {}) { const {id} = await (await ctx.post('/api/albums', {concept: CONCEPT, ...extra})).json(); await ctx.app.idle(); return id; }

test('album: lyrics for every track, then two takes each, saved as files', () => { const music = fakeMusic(), llm = songs(); return withApp({llm, musicFetch: music, pollMs: 1}, async ctx => {
  const {app, base, post, albumsDir} = ctx, id = await planned(ctx, {theme: 'ost'});
  assert.equal((await post(`/api/albums/${id}/takes`, {})).status, 400); // 가사부터
  assert.equal((await post(`/api/albums/${id}/lyrics`, {})).status, 200); await app.idle();
  let a = app.store.get(id);
  assert.deepEqual(a.tracks.map(t => t.lyrics), Array(8).fill({status: 'done'}));
  assert.equal(new Set(a.tracks.map(t => t.draft.generator.raw.slots.A)).size, 8);
  assert.ok(llm.calls.every(c => !c.direction || /드라마/.test(c.direction)));
  await post(`/api/albums/${id}/takes`, {}); await app.idle(); a = app.store.get(id);
  assert.equal(music.sent.length, 16); assert.deepEqual(music.sent.slice(0, 2).map(p => p.bpm), [100, 100]);
  assert.ok(a.tracks.every(t => t.takes.length === 2 && t.takes.every(k => k.status === 'done') && t.pick === t.takes[0].id));
  assert.ok(fs.existsSync(path.join(albumsDir, '옥탑의 일주일', '01 이사 박스 (1).wav')));
  const au = await fetch(`${base}/api/albums/${id}/audio/t1-2`, {headers: {Range: 'bytes=0-9'}});
  assert.equal(au.status, 206); assert.equal((await au.arrayBuffer()).byteLength, 10);
  assert.equal((await post(`/api/albums/${id}/tracks/t1/pick`, {takeId: 't1-2'})).status, 200); assert.equal(app.store.get(id).tracks[0].pick, 't1-2');
  assert.equal((await post(`/api/albums/${id}/tracks/t1/pick`, {takeId: 't2-1'})).status, 400);
}); });

test('album: edited lyrics keep the arrangement tags, make a new version and can be undone', () => withApp({llm: songs(), musicFetch: fakeMusic(), pollMs: 1}, async ctx => {
  const {app, post} = ctx, id = await planned(ctx);
  await post(`/api/albums/${id}/tracks/t2/lyrics`, {}); await app.idle();
  const t = () => app.store.get(id).tracks[1], before = t().draft.lyrics, first = t().draft.generator.raw.slots.v1[0];
  const shown = before.split('\n').map(l => l.replace(/^\[([^·\]]+?) ·.*\]$/, '[$1]')).join('\n');
  await post(`/api/albums/${id}/tracks/t2`, {lyrics: shown}); assert.equal(t().draft.version, 1); // 고친 것이 없으면 그대로
  await post(`/api/albums/${id}/tracks/t2`, {title: '새 제목', lyrics: shown.replace(first, '오늘도 너를 기다려')});
  assert.equal(t().title, '새 제목'); assert.equal(t().draft.lyrics, before.replace(first, '오늘도 너를 기다려')); assert.equal(t().draft.version, 2);
  assert.equal((await post(`/api/albums/${id}/tracks/t2`, {title: ' '})).status, 400);
  assert.equal((await post(`/api/albums/${id}/tracks/t2`, {lyrics: '[Verse 1]'})).status, 400); assert.equal(t().draft.version, 2);
  await post(`/api/albums/${id}/tracks/t2/undo`, {}); assert.equal(t().draft.lyrics, before);
}));

test('album: automatic mode goes from the concept to songs; a failed take can be filled again', () => withApp({llm: songs(), musicFetch: fakeMusic({failFirst: true}), pollMs: 1}, async ctx => {
  const {app, post} = ctx, id = await planned(ctx, {auto: true, trackCount: 8}), all = () => app.store.get(id).tracks.flatMap(t => t.takes);
  assert.equal(all().filter(k => k.status === 'done').length, 15); assert.equal(all().find(k => k.status === 'failed').error, 'boom');
  await post(`/api/albums/${id}/takes`, {}); await app.idle();
  assert.equal(all().filter(k => k.status === 'done').length, 16); assert.equal(all().length, 16);
}));

test('album: stop drops what is waiting; work under way at shutdown starts again', async () => {
  const albumsDir = tmp();
  let release; const gate = new Promise(r => { release = r; }), music = fakeMusic();
  const slow = async (u, o) => { if (u.endsWith('/query_result')) await gate; return music(u, o); };
  await withApp({albumsDir, llm: songs(), musicFetch: slow, pollMs: 1}, async ctx => {
    const {app, post} = ctx, id = await planned(ctx);
    await post(`/api/albums/${id}/lyrics`, {}); await app.idle();
    await post(`/api/albums/${id}/takes`, {}); while (!music.sent.length) await new Promise(r => setTimeout(r, 1));
    const copy = clone(app.store.get(id)); // 이 순간에 꺼졌다고 치고 나중에 다시 켠다
    await post(`/api/albums/${id}/stop`, {}); release(); await app.idle();
    assert.deepEqual(app.store.get(id).tracks.flatMap(t => t.takes).map(k => k.status), ['done']);
    const other = tmp(); fs.mkdirSync(path.join(other, 'x')); fs.writeFileSync(path.join(other, 'x', 'album.json'), JSON.stringify(copy));
    const again = fakeMusic();
    await withApp({albumsDir: other, llm: songs(), musicFetch: again, pollMs: 1}, async c2 => { await c2.app.idle(); assert.equal(again.sent.length, 16); assert.ok(c2.app.store.get(id).tracks.every(t => t.takes.every(k => k.status === 'done'))); });
  });
});

test('album: the chosen sound sets speed, key and arrangement of every track', () => withApp({llm: songs(), musicFetch: fakeMusic(), pollMs: 1}, async ctx => {
  assert.equal((await ctx.post('/api/albums', {concept: CONCEPT, subgenreId: 'nope'})).status, 400);
  const id = await planned(ctx, {subgenreId: 'piano-ballad'}), a = ctx.app.store.get(id);
  assert.equal(a.subgenreId, 'piano-ballad');
  assert.ok(a.tracks.every(t => t.bpm >= 60 && t.bpm <= 84));
  a.tracks.slice(1).forEach((t, i) => { assert.notEqual(t.bpm, a.tracks[i].bpm); assert.notEqual(t.keyScale, a.tracks[i].keyScale); });
  await ctx.post(`/api/albums/${id}/tracks/t1/lyrics`, {}); await ctx.app.idle();
  const b = ctx.app.store.get(id).tracks[0].draft;
  assert.match(b.styles, /piano ballad/); assert.equal(b.brief.genreId, 'ballad');
}));

// ---- 앨범 완성 ----
const {plainLyrics} = require('../server/album-finish.cjs');
test('finish: lyrics book keeps only the sung lines', () => {
  assert.equal(plainLyrics('[Verse 1 · 8 bars: piano]\n첫 줄\n둘째 줄\n\n\n[Chorus · 8 bars: full]\n후렴'), '첫 줄\n둘째 줄\n\n후렴');
});
test('finish: chosen takes are mastered, bundled with lyrics and cover, and served as a zip', () => {
  const mastered = [];
  const finish = {master: async (src, dst) => { mastered.push(path.basename(src)); fs.copyFileSync(src, dst); return 95; }, zip: async (dir, name) => fs.writeFileSync(path.join(dir, name), 'PK')};
  return withApp({llm: songs(), musicFetch: fakeMusic(), pollMs: 1, finish}, async ctx => {
    const {app, base, post, albumsDir} = ctx, id = await planned(ctx);
    assert.equal((await post(`/api/albums/${id}/finish`, {})).status, 400); // 노래가 없으면 못 함
    await post(`/api/albums/${id}/lyrics`, {}); await app.idle();
    await post(`/api/albums/${id}/takes`, {}); await app.idle();
    await post(`/api/albums/${id}/tracks/t2/pick`, {takeId: 't2-2'});
    assert.equal((await post(`/api/albums/${id}/finish`, {})).status, 202); await app.idle();
    const a = app.store.get(id), out = path.join(albumsDir, '옥탑의 일주일', '완성');
    assert.equal(a.finished.status, 'done'); assert.equal(a.finished.tracks.length, 8);
    assert.equal(mastered[1], '02 ' + a.tracks[1].title + ' (2).wav');
    assert.ok(a.finished.tracks.every(s => s.seconds === 95));
    for (const f of ['표지.svg', '가사집.html', '가사집.txt', '01 이사 박스.wav']) assert.ok(fs.existsSync(path.join(out, f)), f);
    assert.doesNotMatch(fs.readFileSync(path.join(out, '가사집.txt'), 'utf8'), /bars:/);
    const z = await fetch(`${base}/api/albums/${id}/zip`);
    assert.equal(z.status, 200); assert.match(z.headers.get('content-disposition'), /attachment/); assert.equal(await z.text(), 'PK');
    assert.equal((await fetch(`${base}/api/albums/${id}/final/1`)).status, 200);
    assert.equal((await fetch(`${base}/api/albums/${id}/final/99`)).status, 404);
  });
});

test('finish: a photo cover carries its picture inside the file', () => {
  const {coverFile} = require('../server/album-finish.cjs');
  const svg = coverFile({id: 'a-mxtzbzkghlsa', title: '우리의 사소한 기적'}), jpg = /href="data:image\/jpeg;base64,([^"]+)"/.exec(svg);
  assert.ok(Buffer.from(jpg[1], 'base64').equals(fs.readFileSync(path.join(__dirname, '../img/dance.jpg'))));
  assert.doesNotMatch(svg, /href="img\//);
  assert.doesNotMatch(coverFile({id: 'a-new', title: '새 앨범'}), /<image/); // 전용 사진이 없으면 그린 표지 그대로
});

test('finish: a song on hold is left out and the rest are renumbered', () => {
  const finish = {master: async (src, dst) => { fs.copyFileSync(src, dst); return 95; }, zip: async (dir, name) => fs.writeFileSync(path.join(dir, name), 'PK')};
  return withApp({llm: songs(), musicFetch: fakeMusic(), pollMs: 1, finish}, async ctx => {
    const {app, base, post, albumsDir} = ctx, id = await planned(ctx);
    await post(`/api/albums/${id}/lyrics`, {}); await app.idle();
    await post(`/api/albums/${id}/takes`, {}); await app.idle();
    assert.equal((await post(`/api/albums/${id}/tracks/t5/hold`, {})).status, 400);
    assert.equal((await post(`/api/albums/${id}/tracks/t5/hold`, {on: true})).status, 200);
    await post(`/api/albums/${id}/finish`, {}); await app.idle();
    const f = app.store.get(id).finished.tracks;
    assert.deepEqual(f.map(s => s.no), [1, 2, 3, 4, 6, 7, 8]); assert.deepEqual(f.map(s => s.file.slice(0, 2)), ['01', '02', '03', '04', '05', '06', '07']);
    assert.equal(fs.readdirSync(path.join(albumsDir, '옥탑의 일주일', '완성')).filter(x => x.endsWith('.wav')).length, 7);
    assert.equal((await fetch(`${base}/api/albums/${id}/final/5`)).status, 404); assert.equal((await fetch(`${base}/api/albums/${id}/final/6`)).status, 200);
    assert.equal((await (await fetch(`${base}/api/albums`)).json()).find(a => a.id === id).trackCount, 7);
    await post(`/api/albums/${id}/tracks/t5/hold`, {on: false});
    assert.equal(app.store.get(id).tracks[4].hold, undefined);
  });
});

test('album: a take whose engine died is made again, not failed', () => withApp({llm: songs(), musicFetch: fakeMusic({dropFirst: true}), pollMs: 1}, async ctx => {
  const {app} = ctx, id = await planned(ctx, {auto: true, trackCount: 8}), all = () => app.store.get(id).tracks.flatMap(t => t.takes);
  assert.equal(all().filter(k => k.status === 'done').length, 16);
  assert.equal(all().filter(k => k.retries === 1).length, 1);
}));
test('album: holding songs writes every lyric but makes no song until released', () => withApp({llm: songs(), musicFetch: fakeMusic({}), pollMs: 1}, async ctx => {
  const {app, base, post} = ctx;
  assert.equal((await (await post('/api/hold', {on: true})).json()).songsHeld, true);
  const id = await planned(ctx, {auto: true, trackCount: 8}), all = () => app.store.get(id).tracks.flatMap(t => t.takes);
  await app.idle();
  assert.ok(app.store.get(id).tracks.every(t => t.lyrics.status === 'done'));
  assert.equal(all().filter(k => k.status === 'done').length, 0);
  assert.equal(all().filter(k => k.status === 'queued').length, 16);
  assert.equal((await (await fetch(`${base}/api/status`)).json()).songsHeld, true);
  assert.equal((await (await post('/api/hold', {on: false})).json()).songsHeld, false);
  await app.idle();
  assert.equal(all().filter(k => k.status === 'done').length, 16);
}));
