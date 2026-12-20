'use strict';
// T-06 pure part: A-08, A-09, A-12 (interpretation only), A-14, A-21 (pure judgement only).
// Server responses here are SYNTHETIC, written from the server code shapes (query_result_service.py,
// local_cache_updates.py); they are not T-02 captures and are not stored under tests/fixtures/ace/.
const {test, before} = require('node:test');
const assert = require('node:assert/strict');
const Ace = require('../ace-client.js');
const DT = require('../dit-tokens.js');
const G = require('../song-generator.js');
const SB = require('../song-brief.js');
const Catalog = require('../genre-catalog.js');
const SongStore = require('../song-store.js');
const {FakeLockManager, FakeStorage} = require('./helpers/fakes.cjs');
const band = require('./fixtures/reference/indie-band--band-lift.json');
const count = (t, o) => DT.count(t, o);

before(() => DT.load());

async function v1v2() {
  const S = await SongStore.open({storage: new FakeStorage(), locks: new FakeLockManager().client('a'), tabId: 'tab-a'});
  const d = G.assemble(band.brief, band.raw, count);
  const v1 = await S.addRevision({kind: 'ai', brief: band.brief, title: d.title, lyrics: d.lyrics, styles: d.styles, human: d.human, generator: {raw: band.raw}});
  await S.holdEdit(); await S.openBuffer(v1);
  await S.setBuffer({lyrics: d.lyrics.replace(band.edit.from, band.edit.to)});
  const v2 = await S.commitBuffer();
  return {S, v1, v2, doc: S.read()};
}

// ---------- A-08 ----------
test('A-08 buildPayload(v2) equals 05 §7; prompt is engineCaption(v2); the edited line is the 6th Verse 1 line', async () => {
  const {doc, v2} = await v1v2();
  const rev = doc.revisions[v2];
  const p = Ace.buildPayload(rev);
  assert.deepEqual(p, band.payloadV2);
  assert.deepEqual(Object.keys(p), Object.keys(band.payloadV2));
  assert.equal(p.prompt, Ace.engineCaption(rev));
  const lines = p.lyrics.split('\n'), at = lines.indexOf('[Verse 1]');
  assert.equal(lines.slice(at + 1).filter(l => l.trim() && !l.startsWith('['))[5], '괜히 한 번 흔들어 봐');
  assert.ok(!p.lyrics.includes('손이 자꾸 세어 봐'));
  assert.equal('use_cot_metas' in p, false);
  assert.equal(DT.measure(p).ditTokens, 231); // 3차: 첫 후렴·브리지 문장 추가, 낱말 지시는 조립에서 빠짐 (이전 239)
  assert.equal(DT.measure(p).lyricsTokens, 297); // 전송용 헤더는 구간 이름만 (결함 4, 이전 398)
});

test('A-08 catalog and selection changes after the brief do not change the payload', async () => {
  const {doc, v2} = await v1v2();
  const before = Ace.buildPayload(doc.revisions[v2]);
  const ib = Catalog.subgenre('indie-band'), keep = [ib.bpm, ib.key, ib.palette];
  ib.bpm = 120; ib.key = 'E minor'; ib.palette = 'CHANGED';
  doc.selection = {genreId: 'rock', subgenreId: null, conceptId: 'pulse', country: '미국'};
  try { assert.deepEqual(Ace.buildPayload(doc.revisions[v2]), before); } finally { [ib.bpm, ib.key, ib.palette] = keep; }
});

test('A-08 empty Human → prompt is styles.trim(); lyrics are trimmed at the ends, app headers → section name only', () => {
  const rev = {brief: band.brief, title: 't', lyrics: '\n  [Intro · 4 bars: x]\n 줄  \n\n', styles: '  Styles here. ', human: '   '};
  const p = Ace.buildPayload(rev);
  assert.equal(p.prompt, 'Styles here.');
  assert.equal(p.lyrics, '[Intro]\n 줄');
  assert.throws(() => Ace.buildPayload({...rev, brief: {...band.brief, keyScale: null}}), e => e.kind === 'meta-missing');
});

test('A-15 tail: an imported version with chosen time signature and key gives a valid payload', async () => {
  const storage = new FakeStorage({'songdesk.1': JSON.stringify(require('./fixtures/songdesk1-sample.json'))});
  const S = await SongStore.open({storage, locks: new FakeLockManager().client('a'), tabId: 'tab-a'});
  await S.migrateV1();
  const imp = Object.values(S.read().revisions)[0];
  assert.deepEqual(G.checkDraft(imp.brief, imp, count).blocks.map(b => b.code), ['meta-missing']);
  assert.throws(() => Ace.buildPayload(imp), e => e.kind === 'meta-missing');
  await S.holdEdit(); await S.openBuffer(imp.id);
  await S.setBuffer({briefPatch: {timeSignature: '4/4', keyScale: 'G major'}});
  const eid = await S.commitBuffer();
  const e = S.read().revisions[eid];
  assert.equal(G.checkDraft(e.brief, e, count).ok, true);
  const p = Ace.buildPayload(e);
  assert.deepEqual([p.bpm, p.key_scale, p.time_signature, p.audio_duration, p.vocal_language], [92, 'G major', '4', 180, 'ko']);
});

// ---------- A-09 ----------
const content = () => ({title: band.expected.title, lyrics: band.expected.lyrics, styles: band.expected.styles, human: band.expected.human});

test('A-09 detectBpmConflict: none or equal → no conflict; one different → conflict; several → every candidate', () => {
  assert.equal(Ace.detectBpmConflict(content(), 88).conflict, false);
  assert.equal(Ace.detectBpmConflict({...content(), styles: 'Rock at 88 BPM.'}, 88).conflict, false);
  const one = Ace.detectBpmConflict({...content(), styles: 'Rock at 96 BPM.'}, 88);
  assert.deepEqual([one.conflict, one.candidates], [true, [96, 88]]);
  const many = Ace.detectBpmConflict({...content(), styles: 'Rock, 90 BPM.', human: 'Feel it like 96bpm.'}, 88);
  assert.deepEqual(many.candidates, [90, 96, 88]);
  assert.deepEqual(Ace.detectBpmConflict({...content(), styles: '999 BPM? no: 12 BPM'}, 88).choices.map(c => [c.bpm, c.enabled]), [[999, false], [12, false], [88, true]]);
});

test('A-09 choosing 96 rewrites every number, patches bpm, 107 s, finalChorus 80.0, recounts tokens', () => {
  const c = {...content(), styles: 'Rock, 90 BPM.', human: 'Feel it like 96 BPM.'};
  const r = Ace.applyBpmChoice(c, band.brief, 96, count);
  assert.equal(r.content.styles, 'Rock, 96 BPM.');
  assert.equal(r.content.human, 'Feel it like 96 BPM.');
  assert.deepEqual(r.briefPatch, {bpm: 96});
  assert.equal(r.brief.durationSec, 107);
  assert.equal(r.brief.sections.find(s => s.id === 'finalChorus').startSec, 80.0);
  assert.equal(r.ditTokens, DT.count(DT.ditText(DT.engineCaption(r.content), SB.briefMetas(r.brief))));
  assert.equal(Ace.detectBpmConflict(r.content, r.brief.bpm).conflict, false);
  const keep = Ace.applyBpmChoice(c, band.brief, 88, count);
  assert.equal(keep.content.styles, 'Rock, 88 BPM.');
  assert.deepEqual(keep.briefPatch, {});
  assert.deepEqual(keep.brief, band.brief);
  assert.throws(() => Ace.applyBpmChoice(c, band.brief, 999), e => e.kind === 'bad-bpm');
});

test('A-09 settings BPM change: text numbers that all equal the old value follow; otherwise a conflict', () => {
  const same = Ace.onSettingsBpm({...content(), styles: 'Rock, 88 BPM.'}, band.brief, 96, count);
  assert.equal(same.content.styles, 'Rock, 96 BPM.');
  assert.equal(same.notice, '글에 적힌 빠르기도 96 BPM으로 바꿨어요.');
  const other = Ace.onSettingsBpm({...content(), styles: 'Rock, 90 BPM.'}, band.brief, 96, count);
  assert.equal(other.content.styles, 'Rock, 90 BPM.');
  assert.deepEqual(other.conflict.candidates, [90, 96]);
});

// ---------- A-14 ----------
test('A-14 result URL: /v1/audio on the engine origin only', () => {
  assert.equal(Ace.resolveResultUrl('/v1/audio?path=/x/api_audio/a.wav'), 'http://127.0.0.1:8019/v1/audio?path=/x/api_audio/a.wav');
  for (const bad of ['http://evil.test/v1/audio?path=a', '/v1/other?path=a', '', undefined, 'http://127.0.0.1:9000/v1/audio'])
    assert.throws(() => Ace.resolveResultUrl(bad), e => e.kind === 'bad-result', String(bad));
});

// ---------- A-12 (interpretation only; synthetic responses) ----------
const take = (over = {}) => ({id: 't-1', taskId: 'task-1', status: 'queued', emptyResults: 0, netFailures: 0, lastProgress: null, progressChangedAt: 0, debug: {lastProgressText: ''}, ...over});
const ok = (items) => ({httpStatus: 200, body: {code: 200, data: items, error: null}});
const item = (status, result, extra = {}) => ({task_id: 'task-1', status, result: typeof result === 'string' ? result : JSON.stringify(result), ...extra});

test('A-12 the item is found by task_id, not by position; HTTP, wrapper and missing items count as network errors', () => {
  const r = Ace.interpretQuery(take(), ok([item(0, [{stage: 'running', progress: 0.2}], {task_id: 'other'}), item(0, [{stage: 'running', progress: 0.4}])]));
  assert.deepEqual([r.status, r.patch.lastProgress], ['running', 0.4]);
  assert.deepEqual(Ace.interpretQuery(take(), {networkError: true}), {net: true});
  assert.deepEqual(Ace.interpretQuery(take(), {httpStatus: 500, body: {}}), {net: true});
  assert.deepEqual(Ace.interpretQuery(take(), {httpStatus: 200, body: {code: 500, data: []}}), {net: true});
  assert.deepEqual(Ace.interpretQuery(take(), ok([item(0, '[]', {task_id: 'other'})])), {net: true});
  assert.deepEqual(Ace.interpretQuery(take(), ok([item(7, '[]')])), {net: true});
});

test('A-12 status 0: queued until a stage or progress signal; progress_text only goes to debug', () => {
  const q = Ace.interpretQuery(take(), ok([item(0, [{stage: 'queued', progress: 0}], {progress_text: 'other job 80%'})]));
  assert.equal(q.status, 'queued');
  assert.equal(q.patch.debug.lastProgressText, 'other job 80%');
  assert.equal(Ace.progressLabel({...take(), ...q.patch}), '0%');
  assert.equal(Ace.interpretQuery(take(), ok([item(0, [{stage: 'inference', progress: 0}])])).status, 'running');
  assert.equal(Ace.interpretQuery(take(), ok([item(0, [{stage: 'queued', progress: 0.01}])])).status, 'running');
});

test('A-12 empty answers: only status 0 + "[]" counts; 1st and 2nd keep the state, 3rd → lost; a real answer resets', () => {
  let t = take({status: 'running'});
  for (const expected of ['running', 'running', 'lost']) {
    const r = Ace.interpretQuery(t, ok([item(0, '[]')]));
    assert.equal(r.status, expected);
    t = {...t, ...r.patch, status: r.status};
  }
  let u = take({status: 'running'});
  for (let i = 0; i < 2; i++) { const r = Ace.interpretQuery(u, ok([item(0, '[]')])); u = {...u, ...r.patch}; }
  assert.equal(u.emptyResults, 2);
  const real = Ace.interpretQuery(u, ok([item(0, [{stage: 'inference', progress: 0.5}])]));
  assert.equal(real.patch.emptyResults, 0);
  assert.equal(Ace.interpretQuery(take(), {networkError: true}).patch, undefined, 'network errors leave emptyResults alone');
  const one = Ace.interpretQuery(take(), ok([item(1, '[]')]));
  assert.deepEqual([one.status, one.patch.error.kind], ['failed', 'bad-result']);
  const two = Ace.interpretQuery(take(), ok([item(2, '[]')]));
  assert.deepEqual([two.status, two.patch.error.kind, two.patch.error.message], ['failed', 'engine', Ace.DEFAULT_ERROR.engine]);
});

test('A-12 status 1 → succeeded with the resolved URL; status 2 → engine (own error or default) or timeout', () => {
  const s = Ace.interpretQuery(take({status: 'running'}), ok([item(1, [{file: '/v1/audio?path=/c/api_audio/x.wav', status: 1, metas: {bpm: 88, duration: 117, keyscale: 'G major', timesignature: '4'}, seed_value: '42'}])]), {now: 9});
  assert.equal(s.status, 'succeeded');
  assert.deepEqual(s.patch.result, {url: 'http://127.0.0.1:8019/v1/audio?path=/c/api_audio/x.wav', seed: '42', metas: {bpm: 88, duration: 117, keyscale: 'G major', timesignature: '4'}});
  assert.equal(s.patch.finishedAt, 9);
  const badUrl = Ace.interpretQuery(take(), ok([item(1, [{file: 'http://evil.test/v1/audio'}])]));
  assert.deepEqual([badUrl.status, badUrl.patch.error.kind], ['failed', 'bad-result']);
  assert.equal(Ace.interpretQuery(take(), ok([item(1, 'not json')])).patch.error.kind, 'bad-result');
  const store = Ace.interpretQuery(take(), ok([item(2, [{file: '', status: 2, error: 'CUDA out of memory'}])]));
  assert.deepEqual([store.patch.error.kind, store.patch.error.message], ['engine', 'CUDA out of memory']);
  // cache failure item: {file:"", status, create_time, env, progress:0, stage:"failed"} — no `error`
  const cache = Ace.interpretQuery(take(), ok([item(2, [{file: '', status: 2, create_time: 1, env: 'x', progress: 0, stage: 'failed'}])]));
  assert.deepEqual([cache.patch.error.kind, cache.patch.error.message], ['engine', Ace.DEFAULT_ERROR.engine]);
  // cache timeout: outer 2, inner 0
  const to = Ace.interpretQuery(take({status: 'running'}), ok([item(2, [{file: '', status: 0, progress: 0.3, stage: 'inference'}])]));
  assert.deepEqual([to.status, to.patch.error.kind, to.patch.error.message], ['failed', 'timeout', Ace.DEFAULT_ERROR.timeout]);
});

test('A-12 the store ignores updates outside the transition table (e.g. running → queued)', async () => {
  const S = await SongStore.open({storage: new FakeStorage(), locks: new FakeLockManager().client('a'), tabId: 'tab-a'});
  const v = await S.addRevision({kind: 'manual', brief: band.brief, title: 't', lyrics: 'l', styles: 's', human: ''});
  const {value} = await S.reserveTake({revisionId: v, payload: band.payloadV2, ditTokens: 239});
  await S.updateTake(value.takeId, {status: 'queued', taskId: 'task-1'});
  await S.updateTake(value.takeId, {status: 'running'});
  const r = await S.updateTake(value.takeId, {status: 'queued'});
  assert.equal(r.value.ignored, 'running→queued');
  assert.equal(S.read().takes[value.takeId].status, 'running');
  const again = await S.reserveTake({revisionId: v, payload: band.payloadV2, ditTokens: 239});
  assert.deepEqual(again.value, {existing: value.takeId}, 'one in-progress take per version');
});

// ---------- A-21 (pure judgement only) ----------
test('A-21 (pure) the 05 §9 edit is blocked at 259 and kept as typed; default sentences bring it back to 231', async () => {
  const {doc, v2} = await v1v2();
  const rev = doc.revisions[v2];
  const typed = {...rev, human: rev.human + ' ' + band.overflowHumanSuffix};
  const r = G.checkDraft(rev.brief, typed, count);
  assert.deepEqual([r.ok, r.ditTokens], [false, 259]);
  assert.equal(typed.human.endsWith(band.overflowHumanSuffix), true);
  const def = G.defaultTexts(doc.revisions, v2, count);
  assert.equal(def.fromRevisionId, rev.parentId, 'nearest ai ancestor of an edit');
  assert.equal(def.styles, band.expected.styles);
  assert.equal(def.human, band.expected.human);
  const restored = {...typed, styles: def.styles, human: def.human};
  const ok2 = G.checkDraft(rev.brief, restored, count);
  assert.deepEqual([ok2.ok, ok2.ditTokens], [true, 231]);
  assert.equal(restored.lyrics, rev.lyrics, 'lyrics untouched');
  assert.equal(G.defaultTexts({i: {id: 'i', kind: 'imported'}}, 'i', count), null);
});

// ---------- 3차: 검수용 Lyrics와 전송용 lyrics, 편집한 Styles, 이전 버전 ----------
test('3차 한 버전: 검수 헤더는 상세, 전송 태그는 이름만, 노래 줄 보존, prompt에 필수 편곡; 미리보기 = checkDraft 계수 대상 = buildPayload.lyrics', async () => {
  const {doc, v2} = await v1v2();
  const rev = doc.revisions[v2], p = Ace.buildPayload(rev), c = G.checkDraft(rev.brief, rev, count);
  assert.match(rev.lyrics, /^\[Chorus · 8 bars: short strummed chords, steady bass, light snare\]$/m);
  assert.match(rev.lyrics, /^\[Bridge · 4 bars: single picked guitar notes, last beat empty\]$/m);
  assert.match(rev.lyrics, /^\[Final Chorus · 8 bars: ringing open guitar chords, walking bass, full kit; voice stays low and level\]$/m);
  for (const t of ['[Chorus]', '[Bridge]', '[Final Chorus]']) assert.ok(p.lyrics.split('\n').includes(t), t);
  assert.doesNotMatch(p.lyrics, /bars:|strummed|last beat|ringing|voice stays/);
  const sungLines = t => t.split('\n').filter(l => l.trim() && !/^\[.*\]$/.test(l.trim()));
  assert.deepEqual(sungLines(p.lyrics), sungLines(rev.lyrics), '노래 줄·순서·반복 훅·마지막 변형·고친 줄 그대로');
  assert.ok(p.lyrics.includes(band.edit.to) && p.lyrics.includes(band.raw.slots.y2));
  assert.equal(c.lyricsSent, p.lyrics, '전송 미리보기·가사 토큰 계수 대상 = payload.lyrics');
  assert.equal(c.lyricsTokens, DT.measure(p).lyricsTokens);
  assert.match(p.prompt, /First chorus: short strummed guitar chords, steady bass, light snare\./);
  assert.match(p.prompt, /Bridge: vocal over one clean guitar picking single notes, nothing else; last beat rests\./);
  assert.match(p.prompt, /Final chorus: ringing open guitar chords, walking bass, full kit with crash\./);
});

test('3차 사용자가 Styles에서 브리지 문장을 지우면 지운 그대로 전송 (제출 직전에 되살리지 않음)', async () => {
  const {S, v2} = await v1v2();
  const rev = S.read().revisions[v2];
  const edited = rev.styles.replace(' Bridge: vocal over one clean guitar picking single notes, nothing else; last beat rests.', '');
  assert.notEqual(edited, rev.styles);
  await S.openBuffer(v2); await S.setBuffer({styles: edited});
  const v3 = await S.commitBuffer();
  const p = Ace.buildPayload(S.read().revisions[v3]);
  assert.equal(p.prompt.split('\n\n')[0], edited);
  assert.doesNotMatch(p.prompt, /Bridge:|last beat rests/);
  assert.match(p.prompt, /First chorus: short strummed/, '나머지 문장은 그대로');
});

test('3차 이전 버전(옛 brief·옛 Styles)은 그 버전 값으로 요청을 만들고, 카탈로그를 다시 읽어 새 문장을 넣지 않음', () => {
  const oldStyles = 'Korean melodic indie band rock. Clean electric guitar, fingerstyle bass, small live drum kit, light room ambience. Verses: picked guitar notes, long bass notes, rim clicks. Final chorus: ringing open guitar chords, walking bass, full kit with crash. Only the guitar, bass and drums grow; the vocal never rises. No distortion, power chords, synths, strings or key changes. Ending: one band hit, a short ring-out, then silence.';
  const oldHuman = 'Adult male mid-low chest voice, singing Korean almost spoken, plain and steady. Chorus: hold the vowels of “손이 먼저 기억해”, same melody every time. Final chorus: same low register and level as the first chorus. No belting, high notes, ad-libs or harmonies. Release the last word early.';
  const oldBrief = JSON.parse(JSON.stringify(band.brief));
  oldBrief.text.styles.arc = ['Verses: picked guitar notes, long bass notes, rim clicks.', 'Final chorus: ringing open guitar chords, walking bass, full kit with crash.'];
  const rev = {kind: 'ai', brief: oldBrief, title: 't', lyrics: band.expected.lyrics, styles: oldStyles, human: oldHuman};
  const p = Ace.buildPayload(rev);
  assert.equal(p.prompt, oldStyles + '\n\n' + oldHuman);
  assert.doesNotMatch(p.prompt, /First chorus|last beat rests/);
});
