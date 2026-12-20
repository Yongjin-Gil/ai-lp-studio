'use strict';
// A-04 messages · A-05 assemble/validateRaw · A-06 draft() with a fake engine · A-23 checkDraft · token boundaries
const {test, before} = require('node:test');
const assert = require('node:assert/strict');
const G = require('../song-generator.js');
const DT = require('../dit-tokens.js');
const SB = require('../song-brief.js');
const Catalog = require('../genre-catalog.js');
const SongStore = require('../song-store.js');
const {FakeLockManager, FakeStorage} = require('./helpers/fakes.cjs');
const ref = id => require(`./fixtures/reference/indie-band--${id}.json`);
const briefFor = (id, input = {}) => { const f = ref(id); return SB.buildBrief(f.selection, {...f.storyInput, ...input}, Catalog.resolve('indie-band', id)); };
const count = (t, o) => DT.count(t, o);
const clone = v => JSON.parse(JSON.stringify(v));

before(() => DT.load());

// ---------- A-04 ----------
test('A-04 slots follow section order, once each, with lines, syllables, variation and avoid', () => {
  const user = id => JSON.parse(G.messages(briefFor(id), {titles: ['옛 제목'], hooks: ['옛 훅']})[1].content);
  const band = user('band-lift');
  assert.deepEqual(band.slots.map(s => [s.name, s.lines, s.syllables]), [['v1', 8, [7, 10]], ['A', 1, [5, 7]], ['x', 1, [7, 10]], ['y', 1, [7, 10]], ['v2', 8, [7, 10]], ['br', 2, [6, 10]], ['y2', 1, [7, 10]]]);
  assert.equal(band.finalVariation, 'y2 must differ from y');
  assert.deepEqual(band.avoid, {titles: ['옛 제목'], hooks: ['옛 훅']});
  assert.equal(band.scene, ref('band-lift').storyInput.story);
  assert.equal(band.language, 'ko');
  assert.equal(band.delivery, 'low, plain, conversational');
  const intimate = user('intimate'), pulse = user('pulse');
  assert.deepEqual(intimate.slots.map(s => s.name), ['v1', 'A', 'y', 'v2', 'y2']);
  assert.equal(intimate.finalVariation, 'y2 must differ from y only in its last word');
  assert.deepEqual(pulse.slots.map(s => s.name), ['A', 'b', 'v1', 'b2']);
  assert.equal(pulse.finalVariation, 'b2 must differ from b');
  for (const n of ['y', 'br']) assert.ok(!pulse.slots.some(s => s.name === n));
  for (const n of ['x', 'br']) assert.ok(!intimate.slots.some(s => s.name === n));
  assert.ok(!band.slots.some(s => s.name === 'b'));
});

test('A-04 system prompt: no “one small expressive change”, has “at most one entry”; no country or reference songs', () => {
  const b = briefFor('band-lift');
  b.country = '한국';
  const [sys, usr] = G.messages(b, {});
  assert.doesNotMatch(sys.content, /one small expressive change/);
  assert.match(sys.content, /at\s+most\s+one\s+entry/);
  assert.doesNotMatch(usr.content, /한국|country|collection/i);
  const en = JSON.parse(G.messages(briefFor('band-lift', {lyricsLanguage: 'en'}))[1].content);
  assert.equal(en.slots[0].syllables, undefined, 'syllable ranges are Korean-only');
});

// ---------- A-05 ----------
test('A-05 ① band-lift: 05 §3 raw → 05 §4 three fields, trimmed [wordNote], 231 tokens, no warnings', () => {
  const f = ref('band-lift');
  const v = G.validateRaw(f.brief, f.raw, count);
  assert.deepEqual(v.errors, []);
  assert.deepEqual(v.warnings, []);
  const d = G.assemble(f.brief, f.raw, count);
  assert.equal(d.title, f.expected.title);
  assert.equal(d.lyrics, f.expected.lyrics);
  assert.equal(d.styles, f.expected.styles);
  assert.equal(d.human, f.expected.human);
  // 3차: 첫 후렴·브리지 필수 문장이 늘어 05의 낱말 지시(선택 1)가 먼저 빠진다. 질감(선택 2)은 남는다.
  assert.deepEqual(d.trimmed, ['wordNote']);
  assert.doesNotMatch(d.human, /On “반 바퀴에서”/);
  assert.match(d.styles, /light room ambience/);
  assert.equal(d.ditTokens, 231);
  assert.equal(d.ditTokens, f.expected.ditTokens);
  assert.deepEqual(G.checkDraft(f.brief, d, count).warnings, []);
});

// independent of assemble(): section → expected lines from the raw
const SLOT_LINES = {
  intimate: raw => ({verse1: raw.slots.v1, hook: [raw.slots.A, raw.slots.y], verse2: raw.slots.v2, finalHook: [raw.slots.A, raw.slots.y2]}),
  pulse: raw => ({hookOpen: [raw.slots.A, raw.slots.b], verse1: raw.slots.v1, chorus: [raw.slots.A, raw.slots.b, raw.slots.A, raw.slots.b], finalChorus: [raw.slots.A, raw.slots.b, raw.slots.A, raw.slots.b2]}),
};
function parseLyrics(lyrics) {
  return lyrics.split('\n\n').map(block => { const [tag, ...lines] = block.split('\n'); return {tag, lines}; });
}

for (const id of ['intimate', 'pulse']) {
  test(`A-05 ① ${id}: fixed parts of 05 match exactly; test-only verse lines sit in their slots in order`, () => {
    const f = ref(id), brief = briefFor(id);
    assert.equal(f.fixtureOnly, true);
    const v = G.validateRaw(brief, f.raw, count);
    assert.deepEqual(v.errors, []);
    assert.deepEqual(v.warnings, []);
    const d = G.assemble(brief, f.raw, count);
    assert.equal(d.styles, f.expected.styles);
    assert.equal(d.human, f.expected.human);
    assert.deepEqual(d.trimmed, []);
    assert.equal(d.ditTokens, f.expected.ditTokens);
    const blocks = parseLyrics(d.lyrics);
    assert.deepEqual(blocks.map(b => b.tag), f.expected.sections.map(s => s.tagLine));
    const expectLines = SLOT_LINES[id](f.raw);
    brief.sections.forEach((s, i) => assert.deepEqual(blocks[i].lines, expectLines[s.id] || [], s.id));
    for (const [k, h] of Object.entries(f.expected.hooks)) assert.equal(f.raw.slots[k], h);
    assert.deepEqual(G.checkDraft(brief, d, count).warnings, []);
    assert.ok(G.checkDraft(brief, d, count).ok);
  });
}

test('A-05 ② no instructions for sections a concept does not have', () => {
  for (const id of ['band-lift', 'intimate', 'pulse']) {
    const f = ref(id), brief = id === 'band-lift' ? f.brief : briefFor(id);
    const d = G.assemble(brief, f.raw, count);
    const all = [d.lyrics, d.styles, d.human, DT.engineCaption(d)].join('\n');
    for (const bad of f.mustNotContain) assert.ok(!all.includes(bad), `${id} contains ${bad}`);
  }
});

test('A-05 ③ reproduction from the stored brief and raw, after reload and catalog changes', async () => {
  const f = ref('band-lift'), storage = new FakeStorage(), locks = new FakeLockManager();
  const S = await SongStore.open({storage, locks: locks.client('a'), tabId: 'tab-a'});
  const d = G.assemble(f.brief, f.raw, count);
  const id = await S.addRevision({kind: 'ai', brief: f.brief, title: d.title, lyrics: d.lyrics, styles: d.styles, human: d.human, trimmed: d.trimmed, generator: {raw: f.raw}});
  const ib = Catalog.subgenre('indie-band'), keep = ib.palette;
  ib.palette = 'CHANGED';
  try {
    const S2 = await SongStore.open({storage, locks: locks.client('b'), tabId: 'tab-b'});
    const rev = S2.read().revisions[id];
    const again = G.assemble(rev.brief, rev.generator.raw, count);
    for (const k of ['title', 'lyrics', 'styles', 'human']) assert.equal(again[k], rev[k], k);
    assert.deepEqual(again.trimmed, rev.trimmed);
  } finally { ib.palette = keep; }
});

const BAND_LIFT_REQUIRED_STYLES = [
  'Verses: picked guitar notes, long bass notes, rim clicks.',
  'First chorus: short strummed guitar chords, steady bass, light snare.',
  'Bridge: vocal over one clean guitar picking single notes, nothing else; last beat rests.',
  'Final chorus: ringing open guitar chords, walking bass, full kit with crash.',
  'Only the band grows.',
  'Ending: one band hit, ring-out, silence.',
];
test('A-05 ④ length fit: optional parts drop in order wordNote → texture; required sentences stay', () => {
  const f = ref('band-lift');
  const raw = clone(f.raw);
  raw.wordNotes = [{word: '반 바퀴에서', note: 'imperceptibly, wistfully, unhurriedly, conspiratorially, breathlessly, tremulously, reluctantly, apologetically'}];
  assert.deepEqual(G.validateRaw(f.brief, raw, count).errors, []);
  const d = G.assemble(f.brief, raw, count);
  assert.deepEqual(d.trimmed, ['wordNote']);
  assert.ok(d.ditTokens <= 240);
  assert.match(d.styles, /light room ambience/);
  for (const s of ['Every chorus: same melody, low register and level; hold the vowels of “손이 먼저 기억해”.', 'No belting, ad-libs or harmonies.', 'Release the last word early.'])
    assert.ok(d.human.includes(s), s);
  for (const s of BAND_LIFT_REQUIRED_STYLES) assert.ok(d.styles.includes(s), s);
});

function longestPulse() {
  // worst voice/delivery/language for pulse with a 12-token hook (the 02 budget case)
  let worst = null;
  for (const voiceId of ['male', 'female', 'light']) for (const deliveryId of ['plain-talk', 'soft-breath', 'on-beat']) for (const lyricsLanguage of ['ko', 'en', 'ja']) {
    const b = briefFor('pulse', {voiceId, deliveryId, lyricsLanguage, deliveryTouched: true});
    const n = DT.count(DT.ditText(SB.composeStyles(b.text.styles, {texture: false}) + '\n\n' + SB.composeHuman(b.text.human, '열쇠를 쥐고 한참 서 있었어', null), SB.briefMetas(b)));
    if (!worst || n > worst.n) worst = {b, n};
  }
  return worst;
}

test('A-05 ④ trimmed branches: ["texture"], ["wordNote","texture"] and catalog-too-long', () => {
  const {b, n} = longestPulse();
  assert.equal(n, 240);
  const raw = clone(ref('pulse').raw);
  raw.slots.A = '열쇠를 쥐고 한참 서 있었어';
  const noNote = G.assemble(b, raw, count);
  assert.deepEqual(noNote.trimmed, ['texture']);
  assert.equal(noNote.ditTokens, 240);
  assert.doesNotMatch(noNote.styles, /ambience|close-miked|tape/);
  raw.wordNotes = [{word: '골목길을', note: 'a short breath first'}];
  assert.deepEqual(G.assemble(b, raw, count).trimmed, ['wordNote', 'texture']);
  const tooLong = clone(b);
  tooLong.text.styles.arc.push('Every bar keeps the same small room sound, the same pick attack and the same dry drums.');
  assert.throws(() => G.assemble(tooLong, raw, count), e => e.kind === 'catalog-too-long');
});

test('A-05 ⑤ errors', () => {
  const f = ref('band-lift'), b = f.brief;
  const codes = mutate => { const r = clone(f.raw); mutate(r); return G.validateRaw(b, r, count).errors.map(e => e.code); };
  assert.ok(codes(r => { delete r.slots.x; }).includes('slot-missing'));
  assert.ok(codes(r => { r.slots.v1.pop(); }).includes('line-count'));
  assert.ok(codes(r => { r.slots.y2 = r.slots.y; }).includes('final-variation'));
  assert.ok(codes(r => { r.slots.v2[0] = '열쇠를 (꽂아) 돌려 봐도'; }).includes('brackets'));
  assert.ok(codes(r => { r.slots.v2[0] = '열쇠를 꽂아 STOP'; }).includes('shouting'));
  assert.ok(codes(r => { r.wordNotes = [{word: '없는 낱말', note: 'stop short'}]; }).includes('word-note-word'));
  assert.ok(codes(r => { r.wordNotes.push({word: '소리', note: 'soft'}); }).includes('word-notes-count'));
  assert.ok(codes(r => { r.wordNotes = [{word: '반 바퀴에서', note: 'stop short as if the old key just jammed'}]; }).includes('word-note-long'));
  assert.ok(codes(r => { r.wordNotes = [{word: '반 바퀴에서', note: 'belting it out'}]; }).includes('word-note-banned'));
  assert.ok(codes(r => { r.slots.A = '문을 닫고 혼자 걸어가는 밤'; }).includes('hook-tokens'), '13-token hook');
  assert.ok(!codes(r => { r.slots.A = '열쇠를 쥐고 한참 서 있었어'; }).includes('hook-tokens'), '12-token hook passes');
  assert.deepEqual(G.validateRaw(b, '{not json', count).errors.map(e => e.code), ['json']);
  const pulse = briefFor('pulse'), pr = clone(ref('pulse').raw);
  pr.slots.b2 = pr.slots.b;
  assert.ok(G.validateRaw(pulse, pr, count).errors.some(e => e.code === 'final-variation'));
});

test('A-05 ⑥ warnings only: syllables out of range; intimate y2 changing more than the last word', () => {
  const f = ref('band-lift'), r = clone(f.raw);
  r.slots.v1[0] = '빈 트럭';
  const v = G.validateRaw(f.brief, r, count);
  assert.deepEqual(v.errors, []);
  assert.deepEqual(v.warnings.map(w => w.code), ['syllables']);
  const ib = briefFor('intimate'), ir = clone(ref('intimate').raw);
  ir.slots.y2 = '열쇠는 이제 손안에';
  const iv = G.validateRaw(ib, ir, count);
  assert.deepEqual(iv.errors, []);
  assert.deepEqual(iv.warnings.map(w => w.code), ['final-variation-words']);
});

test('skeleton(): tags only, “the hook”, no word note, title 제목 없는 곡', () => {
  const b = ref('band-lift').brief;
  const s = G.skeleton(b, count);
  assert.equal(s.title, '제목 없는 곡');
  assert.deepEqual(s.lyrics.split('\n').filter(l => l.trim()), b.sections.map(x => `[${x.tag} · ${x.bars} bars: ${x.cue}]`));
  assert.match(s.human, /Every chorus: same melody, low register and level; hold the vowels of the hook\./);
  assert.doesNotMatch(s.human, /“|On “/);
  assert.equal(s.styles, ref('band-lift').expected.styles);
  const c = G.checkDraft(b, s, count);
  assert.equal(c.ok, false);
  assert.ok(c.blocks.some(x => x.message === '‘Verse 1’에 노래할 줄이 없어요.'));
});

// ---------- A-06 (fake engine; Node never loads WebLLM) ----------
function fakeEngine(outputs) {
  const calls = [];
  return {calls, chat: {completions: {create: async req => { calls.push(req); const o = outputs[Math.min(calls.length - 1, outputs.length - 1)]; return {choices: [{finish_reason: o.finish || 'stop', message: {content: typeof o.content === 'string' ? o.content : JSON.stringify(o.content)}}]}; }}}};
}
const noNet = () => { const f = globalThis.fetch; globalThis.fetch = () => { throw new Error('network used'); }; return () => { globalThis.fetch = f; }; };

test('A-06 one bad output then a good one → 2 calls, success, same result as assemble()', async () => {
  const restore = noNet();
  try {
    const f = ref('band-lift'), bad = clone(f.raw); delete bad.slots.y2;
    const eng = fakeEngine([{content: bad}, {content: f.raw}]);
    const states = [];
    const d = await G.draft(f.brief, {engine: eng, gpu: {}, onStatus: s => states.push(s)});
    assert.equal(eng.calls.length, 2);
    assert.equal(d.styles, f.expected.styles);
    assert.equal(d.lyrics, f.expected.lyrics);
    assert.equal(d.generator.attempts, 2);
    assert.deepEqual(d.raw, f.raw);
    assert.ok(states.includes('repairing') && states.at(-1) === 'done');
    assert.equal(eng.calls[0].temperature, .91);
    assert.equal(eng.calls[0].response_format.type, 'json_object');
    assert.match(eng.calls[1].messages.at(-1).content, /slots\.y2 \(Final Chorus line 4\) is missing\. Add it as one string\. Keep the other slots unchanged\./);
  } finally { restore(); }
});

test('A-06 two bad outputs → invalid-output after 2 calls; length → too-long after 1; no GPU → no-webgpu, 0 calls', async () => {
  const f = ref('band-lift'), bad = clone(f.raw); bad.slots.y2 = bad.slots.y;
  const e1 = fakeEngine([{content: bad}]);
  await assert.rejects(G.draft(f.brief, {engine: e1, gpu: {}}), e => e.kind === 'invalid-output');
  assert.equal(e1.calls.length, 2);
  const e2 = fakeEngine([{content: f.raw, finish: 'length'}]);
  await assert.rejects(G.draft(f.brief, {engine: e2, gpu: {}}), e => e.kind === 'too-long');
  assert.equal(e2.calls.length, 1);
  const e3 = fakeEngine([{content: f.raw}]);
  await assert.rejects(G.draft(f.brief, {engine: e3, gpu: undefined}), e => e.kind === 'no-webgpu');
  assert.equal(e3.calls.length, 0);
});

test('A-06 tokenizer load failure stops draft() before any model call; a retry works', async () => {
  const f = ref('band-lift'), eng = fakeEngine([{content: f.raw}]);
  await assert.rejects(G.draft(f.brief, {engine: eng, gpu: {}, loadTokens: () => Promise.reject(new Error('offline'))}), e => e.kind === 'tokenizer');
  assert.equal(eng.calls.length, 0);
  const d = await G.draft(f.brief, {engine: eng, gpu: {}});
  assert.equal(d.title, f.expected.title);
});

// ---------- A-23 and checkDraft gates ----------
const bandContent = () => { const e = ref('band-lift').expected; return {title: e.title, lyrics: e.lyrics, styles: e.styles, human: e.human}; };
function dropLines(lyrics, tag, {keepTag = true, keepLines = false} = {}) {
  const out = [], lines = lyrics.split('\n');
  let inside = false;
  for (const l of lines) {
    if (l.startsWith('[')) inside = l.startsWith(`[${tag} ·`);
    if (inside && l.startsWith('[') && !keepTag) continue;
    if (inside && !l.startsWith('[') && l.trim() && !keepLines) continue;
    out.push(l);
  }
  return out.join('\n');
}

test('A-23 Verse 2 emptied → block; Verse 2 tag removed → warning only; all lines removed → block; empty meta → block', () => {
  const b = ref('band-lift').brief;
  const c1 = {...bandContent(), lyrics: dropLines(bandContent().lyrics, 'Verse 2')};
  const r1 = G.checkDraft(b, c1, count);
  assert.equal(r1.ok, false);
  assert.deepEqual(r1.blocks.map(x => x.message), ['‘Verse 2’에 노래할 줄이 없어요.']);
  const c2 = {...bandContent(), lyrics: dropLines(bandContent().lyrics, 'Verse 2', {keepTag: false, keepLines: true})};
  const r2 = G.checkDraft(b, c2, count);
  assert.equal(r2.ok, true);
  assert.ok(r2.warnings.some(w => w.code === 'tag-missing' && w.section === 'verse2'));
  const c3 = {...bandContent(), lyrics: bandContent().lyrics.split('\n').filter(l => !l.trim() || l.startsWith('[')).join('\n')};
  const r3 = G.checkDraft(b, c3, count);
  assert.ok(r3.blocks.some(x => x.code === 'no-sung-lines'));
  const r4 = G.checkDraft({...b, keyScale: null}, bandContent(), count);
  assert.deepEqual(r4.blocks.map(x => x.code), ['meta-missing']);
});

test('checkDraft ⑥ 248 passes, 249 blocks; ⑦ lyrics 2000 passes, 2001 blocks; ⑧ no tokenizer blocks', () => {
  const b = ref('band-lift').brief, fx = require('./fixtures/dit-token-counts.json');
  const at = name => fx.cases.find(c => c.name.startsWith(name)).payload.prompt;
  const r248 = G.checkDraft(b, {...bandContent(), styles: at('exactly at limit 248'), human: ''}, count);
  assert.equal(r248.ditTokens, 248); assert.equal(r248.ok, true);
  const r249 = G.checkDraft(b, {...bandContent(), styles: at('one over limit 249'), human: ''}, count);
  assert.equal(r249.ditTokens, 249); assert.deepEqual(r249.blocks.map(x => x.code), ['dit-too-long']);
  assert.equal(r249.cutIndex, null);
  const base = bandContent().lyrics + '\n';
  const lyricsAt = n => { let k = 0; while (DT.count(DT.lyricsText(DT.engineLyrics(base + '1'.repeat(k), b), 'ko')) < n) k++; return base + '1'.repeat(k); }; // 전송용 가사로 셈
  const l2000 = lyricsAt(2000), l2001 = l2000 + '1';
  const a = G.checkDraft(b, {...bandContent(), lyrics: l2000}, count), z = G.checkDraft(b, {...bandContent(), lyrics: l2001}, count);
  assert.equal(a.lyricsTokens, 2000); assert.ok(!a.blocks.some(x => x.code === 'lyrics-too-long'));
  assert.equal(z.lyricsTokens, 2001); assert.ok(z.blocks.some(x => x.code === 'lyrics-too-long'));
  const n = G.checkDraft(b, bandContent(), null);
  assert.deepEqual(n.blocks.map(x => x.code), ['tokenizer']);
});

test('checkDraft on the 05 §9 edit: blocked at 259, server cut right after the duration line, the text is left as typed', () => {
  const f = ref('band-lift');
  const content = {...bandContent(), human: f.expected.human + ' ' + f.overflowHumanSuffix};
  const before = JSON.stringify(content);
  const r = G.checkDraft(f.brief, content, count);
  assert.equal(r.ditTokens, 259);
  assert.equal(r.ditTokens, f.overflowDitTokens);
  assert.deepEqual(r.blocks.map(x => x.code), ['dit-too-long']);
  assert.equal(r.ditText.slice(r.cutIndex), '\n<|endoftext|>\n');
  assert.equal(JSON.stringify(content), before);
});

test('checkWords: negated clauses are ignored, positive mentions warn; the BPM gate blocks a mismatch', () => {
  const b = ref('band-lift').brief;
  assert.deepEqual(G.checkWordHits('No distortion, power chords or synths. Avoid any key change.', b.checkWords), []);
  assert.deepEqual(G.checkWordHits('Add distorted power chords; a modulation at the end.', b.checkWords).sort(), ['distort', 'modulat', 'power chord']);
  const r = G.checkDraft(b, {...bandContent(), styles: bandContent().styles + ' Belt at 96 BPM.'}, count);
  assert.ok(r.warnings.some(w => w.code === 'check-words' && w.words.includes('belt')));
  assert.deepEqual(r.blocks.map(x => x.code), ['bpm-conflict']);
  assert.deepEqual(r.blocks[0].candidates, [96, 88]);
});

test('3차 최악 조건 + 선택 문장: 낱말 지시 → 질감 순서로만 덜고, trimmed가 실제로 빠진 것과 같고, 필수 편곡은 항상 남음', () => {
  const hook = '열쇠를 쥐고 한참 서 있었어', seen = new Set();
  for (const voiceId of ['male', 'female', 'light']) for (const deliveryId of ['plain-talk', 'soft-breath', 'on-beat']) for (const lyricsLanguage of ['ko', 'en', 'ja']) {
    const b = briefFor('band-lift', {voiceId, deliveryId, lyricsLanguage, deliveryTouched: true});
    const raw = clone(ref('band-lift').raw); raw.slots.A = hook;
    raw.wordNotes = [{word: '반 바퀴에서', note: 'stop short, as if the key just jammed'}];
    const d = G.assemble(b, raw, count), tag = `${voiceId}/${deliveryId}/${lyricsLanguage}`;
    assert.ok([[], ['wordNote'], ['wordNote', 'texture']].some(t => JSON.stringify(t) === JSON.stringify(d.trimmed)), tag + ' ' + d.trimmed);
    assert.equal(d.human.includes('On “반 바퀴에서”'), !d.trimmed.includes('wordNote'), tag);
    assert.equal(d.styles.includes(b.text.styles.texture), !d.trimmed.includes('texture'), tag);
    for (const s of BAND_LIFT_REQUIRED_STYLES) assert.ok(d.styles.includes(s), `${tag}: ${s}`);
    assert.match(d.human, /Every chorus: same melody, low register and level; hold the vowels of “열쇠를 쥐고 한참 서 있었어”\./);
    assert.ok(d.ditTokens <= DT.LIMITS.ASSEMBLY_TARGET, tag);
    assert.equal(d.ditTokens, DT.count(DT.ditText(DT.engineCaption(d), SB.briefMetas(b))), tag);
    seen.add(JSON.stringify(d.trimmed));
  }
  assert.ok(seen.has(JSON.stringify(['wordNote', 'texture'])), '최악 조합에서는 질감까지 빠짐');
});

test('3차 240은 조립 목표, 248은 제출 상한: 241–248의 편집본은 통과하고 249는 차단, 편집 글자는 그대로', () => {
  const b = ref('band-lift').brief, fx = require('./fixtures/dit-token-counts.json');
  const at = name => fx.cases.find(c => c.name.startsWith(name)).payload.prompt;
  for (const [name, n, ok] of [['exactly at limit 248', 248, true], ['one over limit 249', 249, false]]) {
    const content = {...bandContent(), styles: at(name), human: ''}, before = JSON.stringify(content);
    const r = G.checkDraft(b, content, count);
    assert.deepEqual([r.ditTokens, r.ok], [n, ok], name);
    assert.ok(r.ditTokens > DT.LIMITS.ASSEMBLY_TARGET);
    assert.equal(JSON.stringify(content), before, '앱이 편집본을 고치지 않음');
  }
  assert.deepEqual([DT.LIMITS.ASSEMBLY_TARGET, DT.LIMITS.DIT_TEXT_LIMIT, DT.LIMITS.DIT_TEXT_MAX, DT.LIMITS.HOOK_TOKEN_MAX], [240, 248, 256, 12]);
});

test('3차 intimate 223·pulse 233, 길이 117·79·101초 그대로', () => {
  const got = ['band-lift', 'intimate', 'pulse'].map(id => { const f = ref(id), b = f.brief || briefFor(id); return [b.durationSec, G.assemble(b, f.raw, count).ditTokens]; });
  assert.deepEqual(got, [[117, 231], [79, 223], [101, 233]]);
});
