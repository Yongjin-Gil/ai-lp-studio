'use strict';
// A-01 (M1 scope) · Catalog integrity, resolve() and the engine-text length budget.
const {test, before} = require('node:test');
const assert = require('node:assert/strict');
const Catalog = require('../genre-catalog.js');
const DT = require('../dit-tokens.js');
const ref = id => require(`./fixtures/reference/indie-band--${id}.json`);

before(() => DT.load());

test('A-01 home cards and open state', () => {
  assert.deepEqual(Catalog.genres.map(g => [g.id, g.name, g.homeLine]), [
    ['ballad', '발라드', '목소리와 여백'], ['dance', '댄스', '몸을 움직이는 박자'], ['hiphop', '랩/힙합', '말의 리듬과 킥'],
    ['rnb', 'R&B', '베이스 위로 흐르는 목소리'], ['indie', '인디', '가까이서 듣는 밴드'], ['rock', '록', '리프와 드럼의 추진력'],
  ]);
  assert.deepEqual(Catalog.genres.filter(g => g.status === 'open').map(g => g.id), ['ballad', 'dance', 'hiphop', 'rnb', 'indie', 'rock']);
  assert.equal(Catalog.subgenres.length, 18);
  assert.deepEqual(Catalog.subgenres.filter(s => s.genreId === 'indie').map(s => [s.id, s.status]),
    [['indie-band', 'open'], ['dream-pop', 'open'], ['indie-folk', 'open']]);
  assert.deepEqual(Catalog.subgenres.filter(s => s.status !== 'open').map(s => s.id), []); // 2026-12-18: 18개 모두 열림
  assert.deepEqual(Catalog.concepts.map(c => c.id), ['intimate', 'pulse', 'band-lift']);
  const ib = Catalog.subgenre('indie-band');
  assert.deepEqual([ib.bpm, ib.timeSignature, ib.key, ib.progression], [88, '4/4', 'G major', 'I–V–vi–IV']);
});

test('A-01 check(): integrity and length budget pass with the real counter', () => {
  const r = Catalog.check(DT.count, {ditText: DT.ditText});
  assert.deepEqual(r.problems, []);
  assert.equal(r.ok, true);
  // 02 §엔진 문장 길이 예산: measured 2026-12-09 — band-lift 239 (3차: 첫 후렴·브리지 문장 추가, 이전 229), intimate 229, pulse 240 (≤ 240)
  assert.deepEqual(r.budget, {'piano-ballad--intimate': 168, 'piano-ballad--pulse': 173, 'piano-ballad--band-lift': 181,
    'folk-ballad--intimate': 157, 'folk-ballad--pulse': 166, 'folk-ballad--band-lift': 178,
    'soul-ballad--intimate': 169, 'soul-ballad--pulse': 172, 'soul-ballad--band-lift': 182,
    'disco-pop--intimate': 169, 'disco-pop--pulse': 174, 'disco-pop--band-lift': 187,
    'synth-pop--intimate': 167, 'synth-pop--pulse': 170, 'synth-pop--band-lift': 185,
    'uk-garage--intimate': 170, 'uk-garage--pulse': 179, 'uk-garage--band-lift': 186,
    'boom-bap--intimate': 176, 'boom-bap--pulse': 186, 'boom-bap--band-lift': 189,
    'trap--intimate': 178, 'trap--pulse': 187, 'trap--band-lift': 190,
    'guitar-rap--intimate': 170, 'guitar-rap--pulse': 180, 'guitar-rap--band-lift': 183,
    'neo-soul--intimate': 159, 'neo-soul--pulse': 170, 'neo-soul--band-lift': 176,
    'alt-rnb--intimate': 164, 'alt-rnb--pulse': 172, 'alt-rnb--band-lift': 178,
    'swing-rnb--intimate': 162, 'swing-rnb--pulse': 179, 'swing-rnb--band-lift': 184,
    'indie-band--intimate': 229, 'indie-band--pulse': 240, 'indie-band--band-lift': 239,
    'dream-pop--intimate': 167, 'dream-pop--pulse': 164, 'dream-pop--band-lift': 185,
    'indie-folk--intimate': 159, 'indie-folk--pulse': 161, 'indie-folk--band-lift': 176,
    'alt-rock--intimate': 158, 'alt-rock--pulse': 163, 'alt-rock--band-lift': 180,
    'pop-punk--intimate': 158, 'pop-punk--pulse': 169, 'pop-punk--band-lift': 182,
    'post-rock--intimate': 153, 'post-rock--pulse': 160, 'post-rock--band-lift': 176});
  assert.ok(Object.values(r.budget).every(n => n <= 240));
});

test('A-01 the budget hook is exactly 12 content tokens', () => {
  assert.equal(DT.count('열쇠를 쥐고 한참 서 있었어', {eos: false}), DT.LIMITS.HOOK_TOKEN_MAX);
});

test('A-01 check() catches a non-player named in a level and an unfilled placeholder', () => {
  const ib = Catalog.subgenre('indie-band');
  const keep = ib.levels.R.styles;
  ib.levels.R.styles = 'bass and drums only, guitar tacet';
  try {
    assert.ok(Catalog.check(null).problems.some(p => /level R styles: names guitar/.test(p)));
  } finally { ib.levels.R.styles = keep; }
  const c = Catalog.concept('pulse'), keepArc = c.stylesArc;
  c.stylesArc = [...keepArc, 'Also {missing}.'];
  try {
    assert.ok(Catalog.check(null).problems.some(p => /unfilled placeholder/.test(p)));
  } finally { c.stylesArc = keepArc; }
  assert.deepEqual(Catalog.check(null).problems, []);
});

test('A-01 every level sentence names its players; level 0 says "nothing else"', () => {
  const ib = Catalog.subgenre('indie-band');
  assert.deepEqual(Object.fromEntries(Object.entries(ib.levels).map(([k, v]) => [k, v.players])),
    {0: ['guitar'], 1: ['guitar', 'bass', 'drums'], 2: ['guitar', 'bass', 'drums'], 3: ['guitar', 'bass', 'drums'], R: ['bass', 'drums']});
  assert.match(ib.levels[0].styles, /nothing else/);
  assert.doesNotMatch(ib.levels.R.styles + ib.levels.R.cue, /guitar/);
});

// 02 구간표 + 멜로디 규칙, transcribed
const TABLE = {
  'band-lift': [['intro', 'Intro', 4, '0', 'none'], ['verse1', 'Verse 1', 8, '1', 'sung', 'v1[8]'], ['chorus', 'Chorus', 8, '2', 'sung', ['A', 'x', 'A', 'y']],
    ['verse2', 'Verse 2', 8, '1', 'sung', 'v2[8]'], ['bridge', 'Bridge', 4, '0', 'sung', 'br[2]'], ['finalChorus', 'Final Chorus', 8, '3', 'sung', ['A', 'x', 'A', 'y2']], ['outro', 'Outro', 2, null, 'none']],
  intimate: [['intro', 'Intro', 2, '0', 'none'], ['verse1', 'Verse 1', 8, '0', 'sung', 'v1[8]'], ['hook', 'Hook', 4, '1', 'sung', ['A', 'y']],
    ['verse2', 'Verse 2', 8, '0', 'sung', 'v2[8]'], ['finalHook', 'Final Hook', 4, '1', 'sung', ['A', 'y2']], ['outro', 'Outro', 2, null, 'none']],
  pulse: [['intro', 'Intro', 2, 'R', 'none'], ['hookOpen', 'Hook', 4, '2', 'sung', ['A', 'b']], ['verse1', 'Verse', 8, '2', 'sung', 'v1[8]'],
    ['chorus', 'Chorus', 8, '2', 'sung', ['A', 'b', 'A', 'b']], ['break', 'Break', 4, 'R', 'none'], ['finalChorus', 'Final Chorus', 8, '2', 'sung', ['A', 'b', 'A', 'b2']], ['outro', 'Outro', 2, null, 'none']],
};
const SYLLABLES = {
  'band-lift': {v1: [7, 10], v2: [7, 10], br: [6, 10], A: [5, 7], x: [7, 10], y: [7, 10], y2: [7, 10]},
  intimate: {v1: [6, 9], v2: [6, 9], A: [4, 6], y: [5, 8], y2: [5, 8]},
  pulse: {v1: [6, 8], A: [4, 6], b: [4, 6], b2: [4, 6]},
};

for (const id of ['band-lift', 'intimate', 'pulse']) {
  test(`A-01 resolve(indie-band, ${id}) matches the 02 section table, slots and syllable ranges`, () => {
    const r = Catalog.resolve('indie-band', id);
    assert.deepEqual(r.sections.map(s => [s.id, s.tag, s.bars, s.level, s.vocal, ...(s.slots ? [s.slots] : [])]), TABLE[id]);
    for (const s of r.sections) if (s.vocal === 'sung') assert.ok(s.slots, s.id);
    assert.deepEqual(r.slotSyllables, SYLLABLES[id]);
    assert.equal(r.pairKey, `indie-band--${id}`);
  });
}

test('A-01 resolve() completes cues (extras with commas, vocal cue with semicolon) as in 05', () => {
  const band = Catalog.resolve('indie-band', 'band-lift');
  assert.deepEqual(band.sections.map(s => s.cue), ref('band-lift').brief.sections.map(s => s.cue));
  for (const id of ['intimate', 'pulse']) {
    const r = Catalog.resolve('indie-band', id);
    const tags = r.sections.map(s => `[${s.tag} · ${s.bars} bars: ${s.cue}]`);
    assert.deepEqual(tags, ref(id).expected.sections.map(s => s.tagLine));
  }
  assert.equal(band.sections.find(s => s.id === 'finalChorus').level, '3');
});

test('A-01 sentences have every placeholder filled except {A}', () => {
  for (const c of Catalog.concepts) {
    const r = Catalog.resolve('indie-band', c.id);
    const text = JSON.stringify([r.styles, r.human, r.sections.map(s => s.cue)]);
    assert.doesNotMatch(text, /\{(?!A\})\w+\}/, c.id);
    assert.ok(r.human.lines.some(l => l.includes('{A}')), c.id);
  }
});

test('A-01 unknown pairs cannot be resolved', () => {
  assert.throws(() => Catalog.resolve('nope', 'pulse'), e => e.kind === 'unknown-pair');
});

// ---------- 3차: band-lift 편곡 필수 문장 ----------
const SB = require('../song-brief.js');
const BAND_ARC = [
  'Verses: picked guitar notes, long bass notes, rim clicks.',
  'First chorus: short strummed guitar chords, steady bass, light snare.',
  'Bridge: vocal over one clean guitar picking single notes, nothing else; last beat rests.',
  'Final chorus: ringing open guitar chords, walking bass, full kit with crash.',
];
test('3차 band-lift: 필수 Styles 문장이 구간 순서(벌스 → 첫 후렴 → 브리지 → 마지막 후렴)로, 기존 단계 문장으로 채워짐', () => {
  const r = Catalog.resolve('indie-band', 'band-lift'), L = Catalog.subgenre('indie-band').levels;
  assert.deepEqual(r.styles.arc, BAND_ARC);
  assert.ok(r.styles.arc[1].includes(L[2].styles) && r.styles.arc[2].includes(L[0].styles) && r.styles.arc[3].includes(L[3].styles));
  assert.equal(r.styles.safety, 'Only the band grows.');
  assert.deepEqual(r.human.lines, ['Every chorus: same melody, low register and level; hold the vowels of “{A}”.']);
  // ‘한 박 쉼’은 브리지 문장 안에 있고 곡 엔딩 문장과 섞이지 않음
  assert.doesNotMatch(r.styles.outro, /rest|beat/);
  assert.equal(r.sections.find(s => s.id === 'bridge').cue, 'single picked guitar notes, last beat empty', '검수용 큐는 그대로');
});

test('3차 최악 조건(훅 12토큰 × 목소리 3 × 말투 4 × 언어 3): band-lift 필수 문장만으로 모두 240 이하이고 세 구간 지시가 모두 남음', () => {
  const r = Catalog.resolve('indie-band', 'band-lift'), hook = '열쇠를 쥐고 한참 서 있었어';
  assert.equal(DT.count(hook, {eos: false}), 12);
  let worst = 0, n = 0;
  for (const voiceId of Object.keys(Catalog.voices)) for (const deliveryId of Object.keys(Catalog.deliveries)) for (const lyricsLanguage of Object.keys(Catalog.languages)) {
    const b = SB.buildBrief({genreId: 'indie', subgenreId: 'indie-band', conceptId: 'band-lift', country: null}, {story: '', lyricsLanguage, voiceId, deliveryId, deliveryTouched: true, advanced: null}, r);
    const styles = SB.composeStyles(b.text.styles, {texture: false}), human = SB.composeHuman(b.text.human, hook, null);
    for (const s of BAND_ARC) assert.ok(styles.includes(s), `${voiceId}/${deliveryId}/${lyricsLanguage}: ${s}`);
    assert.match(human, /same melody, low register and level/);
    const t = DT.count(DT.ditText(styles + '\n\n' + human, SB.briefMetas(b)));
    assert.ok(t <= DT.LIMITS.ASSEMBLY_TARGET, `${voiceId}/${deliveryId}/${lyricsLanguage}: ${t}`);
    worst = Math.max(worst, t); n++;
  }
  assert.deepEqual([n, worst], [36, 239]);
});

test('3차 intimate·pulse에는 band-lift 전용 첫 후렴·브리지 문장이 없음', () => {
  for (const id of ['intimate', 'pulse']) {
    const all = JSON.stringify(Catalog.resolve('indie-band', id).styles) + JSON.stringify(Catalog.resolve('indie-band', id).human);
    assert.doesNotMatch(all, /First chorus|Bridge:|last beat rests|Every chorus/, id);
  }
});

// ---------- 피아노 발라드 (2026-12-18) ----------
test('piano-ballad: 마지막 후렴은 목소리도 열리고, 기타 밴드의 같은 컨셉은 그대로 낮게 유지', () => {
  const b = Catalog.resolve('piano-ballad', 'band-lift'), g = Catalog.resolve('indie-band', 'band-lift');
  assert.match(b.sections.find(s => s.id === 'finalChorus').cue, /soaring strings.*full voice, emotional peak/);
  assert.doesNotMatch(JSON.stringify([b.styles, b.human, b.sections]), /guitar (?!or)|low register|No belting/);
  assert.match(b.styles.avoid, /key changes/);
  assert.deepEqual([b.defaultDelivery, g.defaultDelivery], ['heartfelt', 'plain-talk']);
  assert.match(g.human.lines[0], /low register and level/);
  assert.equal(b.bpm, 68); assert.equal(b.keyScale, 'Eb major');
});
test('piano-ballad: 화면 글에 기타가 나오지 않고, 덮어쓰지 않은 장르는 컨셉 글을 그대로 씀', () => {
  for (const c of Catalog.concepts) {
    const say = Catalog.copyOf('piano-ballad', c.id);
    assert.ok(Object.values(say).every(t => t && !/기타|밴드/.test(t)), c.id);
    assert.deepEqual(Catalog.copyOf('indie-band', c.id), {oneLine: c.oneLine, start: c.strip.start.text, chorus: c.strip.chorus.text, end: c.strip.end.text});
  }
});
test('세부 장르를 고르면 손대지 않은 말투가 그 장르의 기본값으로 바뀜', () => {
  let s = {selection: {genreId: 'indie', subgenreId: 'indie-band', conceptId: 'band-lift'}, storyInput: {deliveryId: 'plain-talk', deliveryTouched: false, advanced: null}};
  s = SB.nextSelection(s, {type: 'subgenre', subgenreId: 'piano-ballad'}).state;
  assert.equal(s.storyInput.deliveryId, 'heartfelt');
  s = SB.nextSelection(s, {type: 'delivery', deliveryId: 'soft-breath'}).state;
  assert.equal(SB.nextSelection(s, {type: 'subgenre', subgenreId: 'indie-band'}).state.storyInput.deliveryId, 'soft-breath');
});

// ---------- 장르 추가 (2026-12-18) ----------
test('새 장르: 세부 장르마다 컨셉 셋이 서로 다른 한 문장 흐름과 화면 글을 가짐', () => {
  for (const sid of ['synth-pop', 'neo-soul', 'alt-rock', 'dream-pop']) {
    const arcs = Catalog.concepts.map(c => Catalog.resolve(sid, c.id).styles.arc);
    assert.ok(arcs.every(a => a.length === 1), sid);
    assert.equal(new Set(arcs.map(a => a[0])).size, 3, sid);
    for (const c of Catalog.concepts) {
      const say = Catalog.copyOf(sid, c.id);
      assert.notEqual(say.oneLine, c.oneLine, `${sid}--${c.id}`);
    }
  }
});

test('랩 장르: 벌스는 길게 랩으로, 후렴은 노래로', () => {
  for (const sid of ['boom-bap', 'trap', 'guitar-rap']) for (const c of Catalog.concepts) {
    const r = Catalog.resolve(sid, c.id);
    assert.ok(r.slotSyllables.v1[0] >= 10, `${sid}--${c.id}`);
    assert.ok(r.sections.filter(s => /^verse/.test(s.id)).every(s => s.cue.endsWith('rapped verse')), `${sid}--${c.id}`);
    assert.ok(!r.checkWords.some(w => /rap/.test(w)), `${sid}--${c.id}`);
  }
  assert.equal(Catalog.subgenre('trap').halfTime, true);
});
