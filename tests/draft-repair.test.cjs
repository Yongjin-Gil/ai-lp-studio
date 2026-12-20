'use strict';
// 초안 생성 실패(‘두 번 써 봤지만 형식이 맞지 않았어요’) 회귀: 첫 지시 = 검사 규칙, 복구는 고칠 수 있는 지시로 한 번,
// 최종 실패는 실제 원인을 한국어로, 진단에는 이야기·모델 원문을 남기지 않음. 가짜 모델 응답만 쓴다.
const {test, before} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const G = require('../song-generator.js');
const DT = require('../dit-tokens.js');
const SB = require('../song-brief.js');
const Catalog = require('../genre-catalog.js');
const count = (t, o) => DT.count(t, o);
const clone = v => JSON.parse(JSON.stringify(v));

before(() => DT.load());

// 사용자가 겪은 조건: 인디 → 기타 밴드 → 마지막에 활짝, 한국어, 남성, 낮고 담담한 대화체(plain-talk), 88 BPM, G major, 자동 길이.
const THEME = '남자가 여자를 짝사랑하는데, 점점 감정이 격해지는 상황';
const band = require('./fixtures/reference/indie-band--band-lift.json');
const brief = SB.buildBrief(band.selection, {...band.storyInput, story: THEME, voiceId: 'male', deliveryId: 'plain-talk'}, Catalog.resolve('indie-band', 'band-lift'));
const good = () => clone(band.raw); // 형식이 맞는 원출력 (내용은 테스트용)
const LONG_HOOK = '나는 오늘도 너에게 아무 말도 하지 못하고 돌아서서 걸어가';

function fakeEngine(outputs) {
  const calls = [];
  return {calls, chat: {completions: {create: async req => {
    calls.push(clone(req));
    const o = outputs[Math.min(calls.length - 1, outputs.length - 1)];
    return {choices: [{finish_reason: 'stop', message: {content: typeof o === 'string' ? o : JSON.stringify(o)}}]};
  }}}};
}
const run = outputs => { const eng = fakeEngine(outputs); return {eng, p: G.draft(brief, {engine: eng, gpu: {}})}; };
const caught = async p => { try { await p; } catch (e) { return e; } throw new Error('expected a failure'); };

test('조건 확인: 사용자 brief는 88 BPM · G major · 자동 길이 · 한국어 · plain-talk', () => {
  assert.deepEqual([brief.bpm, brief.keyScale, brief.durationMode, brief.lyricsLanguage, brief.deliveryId, brief.story], [88, 'G major', 'auto', 'ko', 'plain-talk', THEME]);
});

test('첫 요청이 검사 규칙을 그대로 말함: 필수 슬롯·정확한 줄 수·훅 12토큰·마지막 줄 변형·wordNotes는 [] 가능', () => {
  const [sys, usr] = G.messages(brief, {});
  const u = JSON.parse(usr.content);
  const rules = u.rules.join('\n');
  assert.match(rules, /slots must have exactly these keys: v1, A, x, y, v2, br, y2/);
  assert.match(rules, /slots\.v1 \(Verse 1\): an array of exactly 8 lines/);
  assert.match(rules, /slots\.br \(Bridge\): an array of exactly 2 lines/);
  assert.match(rules, /slots\.x \(Chorus line 2\): one string/);
  assert.match(rules, /slots\.A \(the hook\): one string of at most 12 tokens/);
  assert.match(rules, /slots\.y2 \(Final Chorus line 4\): must not be the same as slots\.y/);
  assert.match(rules, /wordNotes: an array with at most one entry\. If no word needs a note, return \[\]/);
  assert.match(sys.content, /return \[\] for wordNotes/i);
  assert.equal(u.scene, THEME, '주제는 그대로 전달 (특별 취급 없음)');
});

test('정상 응답은 한 번에 성공', async () => {
  const {eng, p} = run([good()]);
  const d = await p;
  assert.equal(eng.calls.length, 1);
  assert.equal(d.generator.attempts, 1);
});

test('줄 수 오류(1절 6줄) 뒤 복구 지시로 두 번째에 성공; 복구 지시는 코드 JSON이 아니라 고칠 일을 말함', async () => {
  const bad = good(); bad.slots.v1 = bad.slots.v1.slice(0, 6);
  const {eng, p} = run([bad, good()]);
  const d = await p;
  assert.equal(eng.calls.length, 2);
  assert.equal(d.generator.attempts, 2);
  const fix = eng.calls[1].messages.at(-1).content;
  assert.match(fix, /slots\.v1 \(Verse 1\) needs exactly 8 lines but has 6\. Keep the other slots unchanged and complete slots\.v1 to exactly 8 lines\./);
  assert.doesNotMatch(fix, /"code"|line-count/);
  assert.match(fix, /return the whole JSON again/i);
  assert.deepEqual(eng.calls[1].messages.slice(0, 2), eng.calls[0].messages, '첫 요청 그대로 + 이전 답 + 수정 지시');
});

test('훅 초과가 두 번 → invalid-output, 원인(토큰 수)이 진단과 UI 문구까지 전달', async () => {
  const bad = good(); bad.slots.A = LONG_HOOK;
  const tokens = count(LONG_HOOK, {eos: false});
  const {eng, p} = run([bad, bad]);
  const e = await caught(p);
  assert.equal(e.kind, 'invalid-output');
  assert.equal(eng.calls.length, 2, '자동 복구는 한 번만');
  assert.match(eng.calls[1].messages.at(-1).content, new RegExp(`The hook slots\\.A is ${tokens} tokens; the limit is 12\\. Rewrite it shorter, keeping its meaning\\.`));
  assert.deepEqual(e.errors, [{code: 'hook-tokens', slot: 'A', tokens, limit: 12}]);
  assert.deepEqual(e.diagnostics.map(a => a.attempt), [1, 2]);
  assert.equal(e.userMessage, `AI가 만든 후렴 훅 줄이 ${tokens}토큰으로 한도(12토큰)보다 길어서 초안을 완성하지 못했어요. 입력한 이야기는 그대로예요. 같은 입력으로 다시 작성하거나 ‘AI 없이 직접 쓰기’로 계속하세요.`);
});

test('첫 실패와 복구 실패가 다르면 둘을 구분해 진단하고, 화면 문구는 마지막 실패(1절 8줄 중 6줄)를 말함', async () => {
  const first = good(); delete first.slots.y2;
  const second = good(); second.slots.v1 = second.slots.v1.slice(0, 6);
  const e = await caught(run([first, second]).p);
  assert.deepEqual(e.diagnostics, [
    {attempt: 1, errors: [{code: 'slot-missing', slot: 'y2'}]},
    {attempt: 2, errors: [{code: 'line-count', slot: 'v1', expected: 8, got: 6}]},
  ]);
  assert.equal(e.userMessage, 'AI가 만든 1절이 8줄이어야 하는데 6줄이어서 초안을 완성하지 못했어요. 입력한 이야기는 그대로예요. 같은 입력으로 다시 작성하거나 ‘AI 없이 직접 쓰기’로 계속하세요.');
});

test('JSON을 읽을 수 없는 경우는 구조 오류와 다른 안내', async () => {
  const e = await caught(run(['죄송합니다. 가사는 다음과 같습니다 …', '{"title": "x", "slots": ']).p);
  assert.deepEqual(e.errors, [{code: 'json'}]);
  assert.match(e.userMessage, /^AI의 답을 읽을 수 없는 형식\(JSON 아님\)이어서 초안을 완성하지 못했어요\. 입력한 이야기는 그대로예요\./);
  const e2 = await caught(run([(() => { const r = good(); r.slots.v1 = r.slots.v1.slice(0, 6); return r; })()]).p);
  assert.doesNotMatch(e2.userMessage, /JSON/);
});

test('진단에는 사용자 이야기와 모델 원문이 없음 (wordNotes 낱말도 빼고 기록)', async () => {
  const bad = good(); bad.slots.v1 = bad.slots.v1.slice(0, 6); bad.wordNotes = [{word: '없는낱말', note: 'hold'}];
  const e = await caught(run([bad]).p);
  const dump = JSON.stringify(e.diagnostics) + JSON.stringify(e.errors);
  assert.ok(!dump.includes(THEME));
  for (const l of bad.slots.v1) assert.ok(!dump.includes(l), '가사 줄 없음');
  assert.ok(!dump.includes('없는낱말'));
  assert.ok(!dump.includes(bad.title));
});

test('복구 지시는 사용자 가사를 자르거나 고정 가사로 바꾸지 않음: 앱은 모델 답만 검사하고 그대로 조립', async () => {
  const bad = good(); bad.slots.v1 = [...bad.slots.v1, '하나 더 쓴 줄'];
  const fixed = good();
  const {p} = run([bad, fixed]);
  const d = await p;
  assert.deepEqual(d.raw, fixed, '두 번째 답 그대로 (앱이 줄을 자르지 않음)');
});

test('화면 연결: song-app.js의 invalid-output 안내는 e.userMessage를 쓰고 진단을 정리된 형태로만 콘솔에 남김', () => {
  const app = fs.readFileSync(path.join(__dirname, '..', 'song-app.js'), 'utf8');
  assert.match(app, /'invalid-output':e=>e\.userMessage\|\|/);
  assert.match(app, /console\.warn\('\[draft\] invalid-output',e\.diagnostics\)/);
  const gen = fs.readFileSync(path.join(__dirname, '..', 'song-generator.js'), 'utf8');
  assert.doesNotMatch(gen, /짝사랑/, '특정 입력 분기 없음');
});

test('줄 수가 틀린 답에서 올바른 wordNotes를 거짓 오류로 잡지 않음 (복구 지시가 엉뚱한 곳을 고치게 하지 않음)', () => {
  const r = good(); r.slots.v1 = r.slots.v1.slice(0, 6);
  assert.ok(r.wordNotes.length === 1);
  assert.deepEqual(G.validateRaw(brief, r, count).errors.map(e => e.code), ['line-count']);
});
