'use strict';
const {test, before} = require('node:test');
const assert = require('node:assert/strict');
const W = require('../lyric-writer.js');
const DT = require('../dit-tokens.js');
const SB = require('../song-brief.js');
const Catalog = require('../genre-catalog.js');
const ref = id => require(`./fixtures/reference/indie-band--${id}.json`);
const clone = v => JSON.parse(JSON.stringify(v));
const count = (t, o) => DT.count(t, o);
const brief = (id = 'band-lift') => { const f = ref(id); return SB.buildBrief(f.selection, f.storyInput, Catalog.resolve('indie-band', id)); };
const PLAN = {object: '열쇠', verse1: 'a', verse2: 'b', turn: 'c', hooks: ['너무 길어서 후렴이 될 수 없는 줄', '손이 먼저 기억해', '아직 내 집 같아']};
// replies: 문자열이면 본문 그대로, 객체면 JSON으로 보낸다
const engine = replies => { const calls = []; return {calls, model: 'fake', chat: {completions: {create: async req => { calls.push(req); const r = replies[calls.length - 1]; assert.ok(r !== undefined, 'unexpected call ' + calls.length); return {choices: [{finish_reason: 'stop', message: {content: typeof r === 'string' ? r : JSON.stringify(r)}}]}; }}}}; };

before(() => DT.load());

test('extractJson: fences, thinking text and braces inside strings', () => {
  assert.deepEqual(W.extractJson('<think>{"no":1}</think>\n```json\n{"a":"x } y","b":{"c":1}}\n```'), {a: 'x } y', b: {c: 1}});
  assert.deepEqual(W.extractJson('예: {깨짐} 그리고 {"a":1}'), {a: 1});
  assert.equal(W.extractJson('없음'), null);
});

test('lint: the three reference lyrics are judged only by syllables, repeats, clichés and script', () => {
  const b = brief(), raw = clone(ref('band-lift').raw);
  assert.deepEqual(W.lint(b, raw), []);
  raw.slots.v1[4] = '별빛 아래 걸어가'; raw.slots.v1[6] = '달빛이 나를 깨우면'; raw.slots.v2[2] = '영원히 너를 기억해';
  raw.slots.v1[1] = 'bus를 타고 떠났어';
  raw.slots.v2[0] = raw.slots.v1[3];
  raw.slots.br[0] = '불';
  const got = Object.fromEntries(W.lint(b, raw).map(i => [i.slot + i.line, i.reasons.map(r => r.code)]));
  assert.equal(got.v14, undefined); assert.equal(got.v16, undefined); // 두 줄까지는 둔다
  assert.deepEqual(got.v22, ['cliche']);
  assert.ok(got.v11.includes('foreign'));
  assert.ok(got.v20.includes('repeat'));
  assert.deepEqual(got.br0, ['syllables']);
});

test('a phrase the user wrote in the story is not a cliché', () => {
  const b = {...brief(), story: '별빛 아래에서 열쇠를 찾았다'}, raw = clone(ref('band-lift').raw);
  raw.slots.v1[0] = '별빛 아래 걸어가';
  assert.deepEqual(W.lint(b, raw), []);
});

test('draft: picks the first usable hook, forces it into the lyrics, no polish when clean', async () => {
  const raw = clone(ref('band-lift').raw); raw.slots.A = '모델이 바꾼 훅';
  const e = engine([PLAN, '```json\n' + JSON.stringify(raw) + '\n```']);
  const d = await W.draft(brief(), {engine: e, countTokens: count, review: false});
  assert.equal(d.raw.slots.A, '손이 먼저 기억해');
  assert.ok(d.lyrics.includes('손이 먼저 기억해') && d.styles && d.human);
  assert.equal(e.calls.length, 2);
  assert.equal(d.generator.method, 'staged');
  assert.equal(d.generator.lint.after, 0);
});

test('draft: avoids earlier hooks', async () => {
  const d = await W.draft(brief(), {engine: engine([PLAN, ref('band-lift').raw]), countTokens: count, review: false, avoid: {hooks: ['손이 먼저 기억해']}});
  assert.equal(d.raw.slots.A, '아직 내 집 같아');
});

test('draft: rewrites only the weak line and rejects a fix that is no better', async () => {
  const raw = clone(ref('band-lift').raw); raw.slots.v1[0] = 'bus를 타고 떠났어'; raw.slots.v1[1] = '난';
  const e = engine([PLAN, raw,
    {fixes: [{slot: 'v1', line: 0, text: '빈 트럭이 먼저 떠나고'}, {slot: 'v1', line: 1, text: '너'}, {slot: 'v2', line: 0, text: '건드리면 안 되는 줄'}]},
    {fixes: [{slot: 'v1', line: 1, text: '나는 버스를 탔어'}]}]);
  const d = await W.draft(brief(), {engine: e, countTokens: count, review: false});
  assert.equal(d.raw.slots.v1[0], '빈 트럭이 먼저 떠나고');
  assert.equal(d.raw.slots.v1[1], '나는 버스를 탔어');
  assert.equal(d.raw.slots.v2[0], ref('band-lift').raw.slots.v2[0]);
  assert.deepEqual([d.generator.lint.before, d.generator.lint.after], [2, 0]);
});

test('draft: repairs a structural error, then gives up with a user message', async () => {
  const bad = clone(ref('band-lift').raw); bad.slots.v1.pop();
  const ok = await W.draft(brief(), {engine: engine([PLAN, bad, ref('band-lift').raw]), countTokens: count, review: false});
  assert.equal(ok.generator.calls, 3);
  await assert.rejects(W.draft(brief(), {engine: engine([PLAN, bad, bad, bad]), countTokens: count, review: false}), e => e.kind === 'invalid-output' && /1절/.test(e.userMessage));
});

test('draft: a bad optional word note is dropped instead of failing; an unreadable plan still writes', async () => {
  const raw = clone(ref('band-lift').raw); raw.wordNotes = [{word: '없는낱말', note: 'x'}];
  const d = await W.draft(brief(), {engine: engine(['계획 없음', raw]), countTokens: count, review: false});
  assert.deepEqual(d.raw.wordNotes, []);
});

test('draft works for all three concepts', async () => {
  for (const id of ['intimate', 'pulse']) {
    const raw = ref(id).raw;
    const d = await W.draft(brief(id), {engine: engine([{...PLAN, hooks: [raw.slots.A]}, raw]), countTokens: count, review: false});
    assert.equal(d.raw.slots.A, raw.slots.A);
  }
});

test('createEngine: turns thinking off, reports an unreachable server', async () => {
  let sent;
  const e = W.createEngine({model: 'm', fetch: async (u, o) => { sent = JSON.parse(o.body); return {ok: true, json: async () => ({choices: []})}; }});
  await e.chat.completions.create({messages: [], temperature: .5});
  assert.equal(sent.model, 'm'); assert.equal(sent.chat_template_kwargs.enable_thinking, false);
  const off = W.createEngine({model: 'm', fetch: async () => { throw new TypeError('fetch failed'); }});
  await assert.rejects(off.chat.completions.create({messages: []}), x => x.kind === 'writer-off');
});

test('draft: "..." left over from the reply template is an empty line, not a lyric', async () => {
  const raw = clone(ref('band-lift').raw); raw.slots.v1[2] = '...';
  const e = engine([PLAN, raw, ref('band-lift').raw]);
  const d = await W.draft(brief(), {engine: e, countTokens: count, review: false});
  assert.equal(d.generator.calls, 3);
  assert.match(e.calls[2].messages.at(-1).content, /Line 3 of slots\.v1 .* is empty/);
  const req = JSON.parse(e.calls[1].messages[1].content);
  assert.equal(req.reply.slots.v1.length, 8);
  assert.equal(req.reply.slots.A, '손이 먼저 기억해');
});

test('review: fixes meaning without adding lint problems, never touches the hook', async () => {
  const e = engine([PLAN, ref('band-lift').raw, {events: ['떠난다'], bad: [null, {slot: 'v1', line: 1, why: '이유', text: '혼자 버스에 올랐어'}, {slot: 'A', line: 0, text: '다른 훅으로 바꿔'}, {slot: 'v1', line: 2, text: '난'}]}]);
  const d = await W.draft(brief(), {engine: e, countTokens: count});
  assert.equal(d.raw.slots.v1[1], '혼자 버스에 올랐어');
  assert.equal(d.raw.slots.A, '손이 먼저 기억해');
  assert.equal(d.raw.slots.v1[2], ref('band-lift').raw.slots.v1[2]);
  assert.equal(d.raw.slots.v1[0], ref('band-lift').raw.slots.v1[0]);
  assert.equal(d.generator.reviewed, 1);
  assert.deepEqual(d.generator.changes.map(c => [c.step, c.slot, c.line, c.why]), [['review', 'v1', 1, '이유']]);
  assert.deepEqual(e.calls.map(c => c.think), [false, false, false]);
});

test('createEngine: the app asks for the loaded model and records its name', async () => {
  let sent;
  const e = W.createEngine({label: 'qwen3.8-27b', fetch: async (u, o) => { sent = JSON.parse(o.body); return {ok: true, json: async () => ({choices: []})}; }});
  await e.chat.completions.create({messages: []});
  assert.equal(sent.model, 'default_model'); assert.equal(e.label, 'qwen3.8-27b');
});

test('draft: warns when the title was already used', async () => {
  const raw = clone(ref('band-lift').raw);
  const d = await W.draft(brief(), {engine: engine([PLAN, raw]), countTokens: count, review: false, avoid: {titles: [raw.title]}});
  assert.ok(d.warnings.some(w => w.code === 'avoid-title'));
});

test('toneOf: polite endings, plain endings, and words that only look polite', () => {
  for (const l of ['조금 더 걸어요', '혼자 길을 걸어가요', '그저 걷는 게 좋아요', '이제 알겠죠', '여기 있습니다', '아직 거기 있습니까?']) assert.equal(W.toneOf(l), 'polite', l);
  for (const l of ['다시 걷는다', '문 앞에 섰어', '소리가 들리더라', '이제 내 집이 아냐']) assert.equal(W.toneOf(l), 'plain', l);
  for (const l of ['방 안은 고요', '내게 필요', '매장에 맡기고 돌아서니', '네가 오니까', '낡은 현관문 앞에 서서', '파란 바다']) assert.equal(W.toneOf(l), null, l);
});

test('lint: a line in the wrong speech level is flagged against the hook', () => {
  const b = brief(), raw = clone(ref('band-lift').raw);
  raw.slots.A = '다시 걷는다'; raw.slots.br[1] = '이제 걷는 게 좋아요';
  assert.deepEqual(W.lint(b, raw).filter(i => i.reasons.some(r => r.code === 'tone')).map(i => i.slot + i.line), ['br1']);
});

test('draft: a mixed speech level is rewritten before the review reads the song', async () => {
  const raw = clone(ref('band-lift').raw); raw.slots.v1[0] = '혼자 길을 걸어가요';
  const e = engine([PLAN, raw, {fixes: [{slot: 'v1', line: 0, text: '혼자 길을 걸어갔어'}]}, {events: [], bad: []}]);
  const d = await W.draft(brief(), {engine: e, countTokens: count});
  assert.equal(d.raw.slots.v1[0], '혼자 길을 걸어갔어');
  assert.match(e.calls[2].messages[1].content, /말투가 다르다/);
  assert.match(e.calls[3].messages[1].content, /혼자 길을 걸어갔어/);
});

test('lint: a sentence cut mid-line and an echoed word are flagged; normal lines are not', () => {
  const b = brief(), codes = (slot, line, text, prev) => {
    const raw = clone(ref('band-lift').raw); raw.slots[slot][line] = text; if (prev) raw.slots[slot][line - 1] = prev;
    return W.lint(b, raw).filter(i => i.slot === slot && i.line === line).flatMap(i => i.reasons.map(r => r.code));
  };
  assert.deepEqual(codes('v1', 3, '속이 쓰리다 종점까지'), ['break']);
  assert.deepEqual(codes('v1', 3, '진흙이 튀어 더럽혀진'), ['break']);
  assert.deepEqual(codes('v1', 4, '진흙 묻은 채 걸었어', '바지에 진흙이 튀었어'), ['echo']);
  assert.deepEqual(codes('v1', 4, '떡볶이를 입에 넣었어', '떡볶이 하나 집어'), ['echo']);
  for (const t of ['숨을 마셨다 놓았다', '손이 떨리다 멈추었지', '같이 타던 자전거를', '아직 그대로 서 있어']) assert.deepEqual(codes('v1', 3, t), [], t);
});

test('theme reaches the plan and the lyrics; an unknown theme falls back to auto', async () => {
  for (const [theme, want] of [['ost', /드라마/], ['toString', /잘 맞는/]]) {
    const e = engine([{...PLAN, heart: '고마웠어'}, ref('band-lift').raw]);
    await W.draft(brief(), {engine: e, countTokens: count, review: false, theme});
    for (const c of e.calls) assert.match(JSON.parse(c.messages[1].content).direction, want);
    assert.equal(JSON.parse(e.calls[1].messages[1].content).plan.heart, '고마웠어');
  }
});
