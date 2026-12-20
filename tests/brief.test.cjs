'use strict';
// A-02 buildBrief / computeDuration / applyBriefPatch · A-03 nextSelection
const {test} = require('node:test');
const assert = require('node:assert/strict');
const Catalog = require('../genre-catalog.js');
const SB = require('../song-brief.js');
const ref = id => require(`./fixtures/reference/indie-band--${id}.json`);
const briefFor = id => { const f = ref(id); return SB.buildBrief(f.selection, f.storyInput, Catalog.resolve('indie-band', id)); };

test('A-02 05 §1 → exactly the 05 §2 SongBrief', () => {
  assert.equal(ref('band-lift').fixtureOnly, true);
  assert.deepEqual(briefFor('band-lift'), ref('band-lift').brief);
});

test('A-02 lengths 117·79·101 s and section start times from 05', () => {
  assert.equal(briefFor('band-lift').durationSec, 117);
  assert.deepEqual(briefFor('band-lift').sections.map(s => s.startSec), [0, 10.9, 32.7, 54.5, 76.4, 87.3, 109.1]);
  for (const [id, sec] of [['intimate', 79], ['pulse', 101]]) {
    const b = briefFor(id), f = ref(id);
    assert.equal(b.durationSec, sec, id);
    assert.equal(b.durationSec, f.expected.durationSec);
    // 05 §12·§13 tables give M:SS; startSec (0.1 s) must round to the same second
    assert.deepEqual(b.sections.map(s => Math.round(s.startSec)), f.expected.sections.map(s => s.startSecRounded), id);
  }
  assert.deepEqual(briefFor('intimate').sections.map(s => s.startSec), [0, 5.5, 27.3, 38.2, 60, 70.9]);
  assert.deepEqual(briefFor('pulse').sections.map(s => s.startSec), [0, 5.5, 16.4, 38.2, 60, 70.9, 92.7]);
});

test('A-02 computeDuration: 42 bars at 96 BPM → 107 s; 6/8 counts 2 beats per bar', () => {
  assert.equal(SB.computeDuration(42, 88, '4/4'), 117);
  assert.equal(SB.computeDuration(42, 96, '4/4'), 107);
  assert.equal(SB.computeDuration(36, 88, '4/4'), 101);
  assert.equal(SB.computeDuration(28, 88, '4/4'), 79);
  assert.equal(SB.computeDuration(42, 96, '6/8'), Math.ceil(42 * 2 * 60 / 96) + 2);
  assert.equal(SB.computeDuration(42, 96, '3/4'), Math.ceil(42 * 3 * 60 / 96) + 2);
  assert.deepEqual(['4/4', '3/4', '6/8'].map(SB.timeSignatureCode), ['4', '3', '6']);
});

test('A-02 applyBriefPatch(bpm 96): all startSec recomputed, auto length follows, manual length stays', () => {
  const b = briefFor('band-lift');
  const p = SB.applyBriefPatch(b, {bpm: 96});
  assert.equal(p.sections.find(s => s.id === 'finalChorus').startSec, 80.0);
  assert.equal(p.durationSec, 107);
  assert.equal(b.bpm, 88, 'input brief untouched');
  const manual = SB.applyBriefPatch(SB.applyBriefPatch(b, {durationMode: 'manual', durationSec: 150}), {bpm: 96});
  assert.equal(manual.durationSec, 150);
  assert.equal(manual.sections.find(s => s.id === 'finalChorus').startSec, 80.0);
  const back = SB.applyBriefPatch(manual, {durationMode: 'auto'});
  assert.equal(back.durationSec, 107);
  assert.throws(() => SB.applyBriefPatch(b, {bpm: 301}), e => e.kind === 'bad-bpm');
});

test('A-02 the brief does not change when the catalog changes later', () => {
  const b = briefFor('band-lift');
  const ib = Catalog.subgenre('indie-band');
  const keep = [ib.palette, ib.textures[1], ib.levels[3].styles];
  ib.palette = 'CHANGED'; ib.textures[1] = 'CHANGED'; ib.levels[3].styles = 'CHANGED';
  try {
    assert.deepEqual(b, ref('band-lift').brief);
    const next = SB.withNextTexture(b);
    assert.equal(next.textureIndex, 1);
    assert.equal(next.text.styles.texture, 'a close-miked dry amp', 'texture comes from the stored textureOptions');
    assert.equal(SB.withNextTexture(SB.withNextTexture(next)).textureIndex, 0);
  } finally { [ib.palette, ib.textures[1], ib.levels[3].styles] = keep; }
});

test('A-02 buildBrief settles language, voice, delivery and texture; resolve() does not', () => {
  const r = Catalog.resolve('indie-band', 'band-lift');
  assert.equal('voice' in r.human, false);
  assert.equal('texture' in r.styles, false);
  const f = ref('band-lift');
  const en = SB.buildBrief(f.selection, {...f.storyInput, lyricsLanguage: 'en', voiceId: 'light', deliveryId: 'on-beat'}, r, {prevTextureIndex: 0});
  assert.equal(en.text.styles.head, 'melodic indie band rock.');
  assert.equal(en.text.human.voice, 'Androgynous midrange voice, light and clear, singing English short clipped phrases, crisp consonants.');
  assert.equal(en.textureIndex, 1);
  assert.equal(en.text.styles.texture, 'a close-miked dry amp');
  const ja = SB.buildBrief(f.selection, {...f.storyInput, lyricsLanguage: 'ja', voiceId: 'female'}, r);
  assert.equal(ja.text.styles.head, 'Japanese melodic indie band rock.');
  assert.equal(ja.text.human.voice, 'Adult female low alto voice, singing Japanese almost spoken, plain and steady.');
  const adv = SB.buildBrief(f.selection, {...f.storyInput, advanced: {bpm: 96, keyScale: 'A major'}}, r);
  assert.deepEqual([adv.bpm, adv.keyScale, adv.durationSec, adv.durationMode], [96, 'A major', 107, 'auto']);
  const man = SB.buildBrief(f.selection, {...f.storyInput, advanced: {durationMode: 'manual', durationSec: 180}}, r);
  assert.deepEqual([man.durationMode, man.durationSec], ['manual', 180]);
});

const blank = () => ({
  selection: {genreId: null, subgenreId: null, conceptId: null, country: null},
  storyInput: {story: '', lyricsLanguage: 'ko', voiceId: 'male', deliveryId: null, deliveryTouched: false, advanced: null},
});

test('A-03 genre change clears only the subgenre; concept, story, language, voice, delivery stay', () => {
  let s = blank();
  for (const e of [{type: 'genre', genreId: 'indie'}, {type: 'subgenre', subgenreId: 'indie-band'}, {type: 'concept', conceptId: 'pulse'}]) s = SB.nextSelection(s, e).state;
  s.storyInput = {...s.storyInput, story: '막차', lyricsLanguage: 'en', voiceId: 'female'};
  const same = SB.nextSelection(s, {type: 'genre', genreId: 'indie'}).state;
  assert.deepEqual(same, s, 'same genre keeps everything');
  const other = SB.nextSelection(s, {type: 'genre', genreId: 'rock'}).state;
  assert.deepEqual(other.selection, {genreId: 'rock', subgenreId: null, conceptId: 'pulse', country: null});
  assert.deepEqual(other.storyInput, s.storyInput);
});

test('A-03 subgenre change resets advanced settings (with a notice) and keeps the concept', () => {
  let s = blank();
  s = SB.nextSelection(s, {type: 'genre', genreId: 'indie'}).state;
  s = SB.nextSelection(s, {type: 'subgenre', subgenreId: 'indie-band'}).state;
  s = SB.nextSelection(s, {type: 'concept', conceptId: 'band-lift'}).state;
  s.storyInput.advanced = {bpm: 96};
  const r = SB.nextSelection(s, {type: 'subgenre', subgenreId: 'dream-pop'});
  assert.equal(r.state.storyInput.advanced, null);
  assert.equal(r.state.selection.conceptId, 'band-lift');
  assert.deepEqual(r.notices, [{kind: 'advanced-reset', subgenreName: '드림 팝'}]);
  assert.deepEqual(SB.nextSelection(r.state, {type: 'subgenre', subgenreId: 'indie-band'}).notices, [], 'no notice when nothing was reset');
});

test('A-03 delivery follows the concept default only until the user picks one', () => {
  let s = blank();
  s = SB.nextSelection(s, {type: 'concept', conceptId: 'band-lift'}).state;
  assert.equal(s.storyInput.deliveryId, 'plain-talk');
  s = SB.nextSelection(s, {type: 'concept', conceptId: 'intimate'}).state;
  assert.equal(s.storyInput.deliveryId, 'soft-breath');
  s = SB.nextSelection(s, {type: 'delivery', deliveryId: 'on-beat'}).state;
  assert.equal(s.storyInput.deliveryTouched, true);
  s = SB.nextSelection(s, {type: 'concept', conceptId: 'band-lift'}).state;
  assert.equal(s.storyInput.deliveryId, 'on-beat');
});

test('길이 늘리기(stretch): 모든 장르·곡 흐름이 1분 50초 이상, 마디는 정수배로만', () => {
  for (const s of Catalog.subgenres) for (const c of ['intimate', 'pulse', 'band-lift']) {
    const r = Catalog.resolve(s.id, c);
    const b = SB.buildBrief({genreId: s.genreId, subgenreId: s.id, conceptId: c}, {story: 'x'}, r, {stretch: true});
    assert.ok(b.durationSec >= 110 && b.durationSec <= 240, `${s.id}/${c} ${b.durationSec}s`);
    assert.deepEqual(b.sections.map(x => x.bars), r.sections.map(x => x.bars * b.barScale), `${s.id}/${c}`);
  }
  // 늘리지 않을 때는 그대로(기준 문서의 길이)
  assert.equal(SB.buildBrief({genreId: 'indie', subgenreId: 'indie-band', conceptId: 'intimate'}, {story: 'x'}, Catalog.resolve('indie-band', 'intimate')).durationSec, 79);
});
