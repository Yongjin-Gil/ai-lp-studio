'use strict';
// 결함 4: 앱이 만든 긴 연주 지시가 실제 ACE `lyrics`에 들어가 노래로 불림.
// 검수용 Lyrics(버전·편집창·TXT)는 그대로 두고, 전송용 lyrics에서만 앱의 구간 헤더를 구간 이름으로 줄인다.
const {test, before} = require('node:test');
const assert = require('node:assert/strict');
const Ace = require('../ace-client.js');
const DT = require('../dit-tokens.js');
const G = require('../song-generator.js');
const SB = require('../song-brief.js');
const Catalog = require('../genre-catalog.js');
const SongStore = require('../song-store.js');
const {FakeLockManager, FakeStorage, tick} = require('./helpers/fakes.cjs');
const count = (t, o) => DT.count(t, o);

before(() => DT.load());

const fx = id => require(`./fixtures/reference/indie-band--${id}.json`);
function draftOf(id) {
  const f = fx(id);
  const brief = f.brief || SB.buildBrief(f.selection, f.storyInput, Catalog.resolve('indie-band', id));
  const d = G.assemble(brief, f.raw, count);
  return {kind: 'ai', brief, title: d.title, lyrics: d.lyrics, styles: d.styles, human: d.human};
}
const PULSE_HEADER = '[Chorus · 8 bars: short strummed chords, steady bass, light snare, two muted guitar strums answer each line]';
const isHeader = l => /^\s*\[[^\]]*\]\s*$/.test(l);
const sung = text => text.split('\n').filter(l => l.trim() && !isHeader(l));
const headers = text => text.split('\n').filter(isHeader).map(l => l.trim());

test('결함4 ① pulse 후렴 헤더는 정확히 [Chorus]로 가고, 실제 가사는 남고, 연주 지시는 lyrics에서 빠지고 prompt에 남음', () => {
  const rev = draftOf('pulse');
  assert.ok(rev.lyrics.includes(PULSE_HEADER), '검수용 초안에는 상세 헤더가 있음');
  const p = Ace.buildPayload(rev);
  const lines = p.lyrics.split('\n'), at = lines.indexOf('[Chorus]');
  assert.ok(at >= 0, '[Chorus] 헤더');
  const chorusSung = rev.lyrics.split('\n').slice(rev.lyrics.split('\n').indexOf(PULSE_HEADER) + 1).filter(l => l.trim()).slice(0, 4);
  assert.deepEqual(lines.slice(at + 1, at + 5), chorusSung, '헤더 아래 실제 가사');
  assert.ok(!p.lyrics.includes('short strummed chords'));
  assert.ok(!p.lyrics.includes('two muted guitar strums answer each line'));
  assert.ok(!/bars/.test(p.lyrics), '마디 수 없음');
  assert.match(p.prompt, /two muted guitar strums answer each sung line/, '기타 응답 지시는 prompt에');
  assert.equal(DT.engineLyrics(PULSE_HEADER, rev.brief), '[Chorus]');
});

for (const id of ['band-lift', 'intimate', 'pulse']) {
  test(`결함4 ② ${id}: 전송 전후 구간 순서와 모든 노래 줄이 같고, prompt는 그대로(긴 큐를 다시 붙이지 않음)`, () => {
    const rev = draftOf(id), before = JSON.parse(JSON.stringify(rev));
    const p = Ace.buildPayload(rev);
    assert.deepEqual(headers(p.lyrics), rev.brief.sections.map(s => `[${s.tag}]`), '구간 이름과 순서');
    assert.deepEqual(sung(p.lyrics), sung(rev.lyrics), '노래 줄 전부, 같은 순서');
    assert.equal(p.lyrics.split('\n').length, rev.lyrics.trim().split('\n').length, '빈 줄 포함 줄 수 같음');
    for (const s of rev.brief.sections) assert.ok(!p.lyrics.includes(s.cue), `큐 없음: ${s.cue}`);
    assert.equal(p.prompt, DT.engineCaption(rev));
    for (const s of rev.brief.sections) assert.ok(!p.prompt.includes(`[${s.tag}`), 'prompt에 헤더를 덧붙이지 않음');
    assert.deepEqual(rev, before, '버전 객체는 바뀌지 않음');
    assert.equal(DT.engineLyrics(p.lyrics, rev.brief), p.lyrics, '다시 변환해도 같음');
  });
}

test('결함4 ② 중요한 편곡 방향은 prompt에 남음: band-lift 마지막 후렴은 반주만 커지고 보컬 유지', () => {
  const p = Ace.buildPayload(draftOf('band-lift'));
  assert.match(p.prompt, /Only the band grows\./);
  assert.match(p.prompt, /Every chorus: same melody, low register and level/);
  assert.match(p.prompt, /Final chorus: ringing open guitar chords, walking bass, full kit with crash/);
  // 3차: 첫 후렴 편성과 브리지 마지막 한 박 쉼도 prompt에 있다 (이전에는 검수용 Lyrics 큐에만 있었고 전송 때 빠짐)
  assert.match(p.prompt, /First chorus: short strummed guitar chords, steady bass, light snare\./);
  assert.match(p.prompt, /Bridge: vocal over one clean guitar picking single notes, nothing else; last beat rests\./);
});

test('결함4 ③ 사용자 본문의 대괄호, 모르는 대괄호 줄, 이미 단순한 태그, 빈 줄, 언어는 보존', () => {
  const brief = draftOf('pulse').brief;
  const text = [
    '[Intro · 2 bars: bass and drums only]',
    '',
    '[Chorus]',
    '문을 [두 번] 두드려',
    '[속삭이듯]',
    '[Chorus is mine]',
    '  [Break · 4 bars: bass and drums only, band stops for one beat]  ',
    'the key [won\'t] turn',
    '鍵が回らない',
    '',
    '',
    '[Final Chorus · 8 bars: x; voice stays low]',
    '열쇠가 안 돌아',
  ].join('\n');
  assert.equal(DT.engineLyrics(text, brief), [
    '[Intro]', '', '[Chorus]', '문을 [두 번] 두드려', '[속삭이듯]', '[Chorus is mine]', '[Break]',
    'the key [won\'t] turn', '鍵が回らない', '', '', '[Final Chorus]', '열쇠가 안 돌아',
  ].join('\n'));
});

test('결함4 ③ 구간 정보가 없는 imported 초안은 한 글자도 바꾸지 않음 (trim만)', () => {
  const brief = {bpm: 92, keyScale: 'G major', timeSignature: '4/4', durationSec: 180, lyricsLanguage: 'en', sections: null};
  const lyrics = '\n[Chorus · 8 bars: my own words here]\n[Verse]\nhello\n';
  assert.equal(DT.engineLyrics(lyrics, brief), lyrics.trim());
  assert.equal(Ace.buildPayload({brief, title: '', lyrics, styles: 's', human: ''}).lyrics, lyrics.trim());
});

// 같은 저장소·가짜 fetch로 실제 제출 경로를 탄다.
async function world(id) {
  const storage = new FakeStorage(), locks = new FakeLockManager();
  const store = await SongStore.open({storage, locks: locks.client('a'), tabId: 'tab-a'});
  const rev = draftOf(id);
  const v1 = await store.addRevision(rev);
  await store.holdEdit(); await store.openBuffer(v1);
  const posts = [];
  const fetch = async (url, opts = {}) => {
    const path = new URL(url).pathname;
    if (path === '/health') return {ok: true, status: 200, json: async () => ({code: 200, data: {status: 'ok'}})};
    if (path === '/release_task') { posts.push(JSON.parse(opts.body)); return {ok: true, status: 200, json: async () => ({code: 200, data: {task_id: 'task-' + posts.length}})}; }
    throw new Error('offline');
  };
  const runner = Ace.createRunner({store, fetch, locks: locks.client('a'), delays: {poll: 1e9}});
  return {store, runner, v1, rev, posts, storage};
}

test('결함4 ④ 전송 미리보기(lyrics·토큰 수) = 가짜 fetch가 받은 JSON = 새 테이크 payload, 버전·편집 버퍼는 상세 헤더 그대로', async () => {
  const {store, runner, v1, rev, posts} = await world('pulse');
  const preview = G.checkDraft(rev.brief, rev, count);
  assert.equal(preview.ok, true);
  assert.ok(preview.lyricsSent.includes('[Chorus]') && !preview.lyricsSent.includes('two muted'));
  const {takeId} = await runner.startTake({fromBuffer: true});
  runner.stopAll();
  assert.equal(posts.length, 1);
  const body = posts[0], take = store.read().takes[takeId];
  assert.equal(body.lyrics, preview.lyricsSent);
  assert.equal(DT.measure(body).lyricsTokens, preview.lyricsTokens);
  assert.equal(DT.measure(body).ditTokens, preview.ditTokens);
  assert.deepEqual(take.payload, body);
  assert.equal(take.ditTokens, preview.ditTokens);
  assert.equal(store.read().revisions[v1].lyrics, rev.lyrics, '버전은 상세 헤더 그대로');
  assert.equal(store.read().editBuffer.lyrics, rev.lyrics, '편집 버퍼도 그대로');
  assert.ok(preview.lyricsTokens < DT.count(DT.lyricsText(rev.lyrics.trim(), 'ko')), '줄어든 전송 가사로 셈');
});

test('결함4 ③ 상세 큐가 든 과거 테이크의 payload는 다시 변환하지 않음 (새 생성 뒤에도)', async () => {
  const {store, runner, v1, rev, storage} = await world('band-lift');
  const old = {...Ace.buildPayload(rev), lyrics: rev.lyrics.trim()}; // 수정 전 형식으로 보낸 테이크
  await store.transact(doc => { store.reserveInto(doc, {revisionId: v1, payload: old, ditTokens: 239, takeId: 't-old'}); Object.assign(doc.takes['t-old'], {status: 'succeeded'}); return {}; });
  const {takeId} = await runner.startTake({revisionId: v1});
  runner.stopAll();
  const reopened = await SongStore.open({storage, locks: new FakeLockManager().client('z'), tabId: 'tab-z'});
  const d = reopened.read();
  assert.deepEqual(d.takes['t-old'].payload, old, '과거 payload 그대로');
  assert.ok(d.takes['t-old'].payload.lyrics.includes('[Chorus · 8 bars:'));
  assert.ok(!d.takes[takeId].payload.lyrics.includes(' bars'), '새 테이크만 단순 헤더');
  await tick();
});

test('결함4 기준 예시: 05 §7의 요청 JSON = 픽스처 payloadV2 = buildPayload(v2), 전송 가사 297토큰·DiT 231토큰', () => {
  const fs = require('node:fs'), path = require('node:path');
  const doc = fs.readFileSync(path.join(__dirname, '..', 'docs/song-flow/05-reference-song.md'), 'utf8');
  const sec = doc.split(/^## /m).find(s => s.startsWith('7.'));
  const json = JSON.parse(/```json\n([\s\S]*?)\n```/.exec(sec)[1]);
  const band = fx('band-lift');
  assert.deepEqual(json, band.payloadV2);
  const rev = {...draftOf('band-lift')};
  rev.lyrics = rev.lyrics.replace(band.edit.from, band.edit.to);
  assert.deepEqual(Ace.buildPayload(rev), json);
  assert.deepEqual([DT.measure(json).ditTokens, DT.measure(json).lyricsTokens], [231, 297]);
});
