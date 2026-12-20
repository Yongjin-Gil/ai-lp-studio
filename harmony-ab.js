// 화성 A/B 실험: 같은 초안에 후렴 코드 문장만 다른 두 버전을 만들고, 두 WAV의 같은 후렴을 번갈아 듣는다.
// Pure parts + a Web Audio player with an injected context, so Node tests can load this file.
const HarmonyAB = (() => {
  'use strict';
  const clone = v => JSON.parse(JSON.stringify(v));
  const fail = (kind, message) => Object.assign(new Error(message || kind), {kind});
  const SIDES = ['A', 'B'];
  // 후렴 4마디, 마디마다 코드 하나, 8마디 후렴에서 두 번 반복
  const CANDIDATES = {
    'g-descend': {id: 'g-descend', name: '내려오는 G', keyScale: 'G major', timeSignature: '4/4', chords: ['G', 'D/F#', 'Em', 'C'], bass: ['G', 'F#', 'E', 'C']},
    'em-yearn': {id: 'em-yearn', name: '애틋한 Em', keyScale: 'G major', timeSignature: '4/4', chords: ['Em', 'C', 'Am', 'D'], bass: ['E', 'C', 'A', 'D']},
  };
  const SENTENCE_RE = /Chorus chords: [^.]+\./;
  const sentence = c => `Chorus chords: ${c.chords.join('–')}.`;
  const differingBars = (a, b) => a.chords.map((x, i) => (x !== b.chords[i] || a.bass[i] !== b.bass[i] ? i : -1)).filter(i => i >= 0);

  // Same draft + one harmony sentence at the end of Styles. The chosen harmony and the seed are kept in the brief.
  function withHarmony(rev, candidate, {seed = null} = {}) {
    if (rev.brief.keyScale !== candidate.keyScale || rev.brief.timeSignature !== candidate.timeSignature) throw fail('harmony-mismatch', 'key or time signature differs from the draft');
    if (SENTENCE_RE.test(rev.styles)) throw fail('harmony-exists', 'the draft already has a chorus chord sentence');
    const brief = clone(rev.brief);
    brief.harmony = clone(candidate);
    if (seed !== null) brief.seed = seed;
    return {kind: 'edit', parentId: rev.id, songId: rev.songId, brief, title: rev.title, lyrics: rev.lyrics, styles: rev.styles.trimEnd() + ' ' + sentence(candidate), human: rev.human};
  }

  // The only allowed difference between the two requests is the harmony sentence in `prompt`.
  function comparePayloads(pa, pb, ca, cb) {
    const problems = [];
    for (const k of new Set([...Object.keys(pa), ...Object.keys(pb)])) {
      if (k !== 'prompt' && JSON.stringify(pa[k]) !== JSON.stringify(pb[k])) problems.push(k);
    }
    const strip = (p, c) => { const s = sentence(c), n = p.split(s).length - 1; if (n !== 1) problems.push(`harmony×${n}`); return p.replace(s, ''); };
    if (strip(pa.prompt, ca) !== strip(pb.prompt, cb)) problems.push('prompt');
    return {ok: problems.length === 0, problems};
  }

  function newComparison({id, base, seed, a, b, revA, revB}) {
    const chorus = base.brief.sections.find(s => s.id === 'chorus');
    const bars = 4, beats = {'4/4': 4, '3/4': 3, '6/8': 2}[base.brief.timeSignature];
    const names = base.lyrics.split('\n');
    const at = names.findIndex(l => l.startsWith(`[${chorus.tag}`));
    const side = (c, rid) => ({candidate: clone(c), revisionId: rid, takeId: null, start: chorus.startSec, confirmed: false});
    return {id, baseRevisionId: base.id, songId: base.songId, title: base.title, seed,
      section: {name: '첫 후렴', hook: names[at + 1], bars, seconds: Math.round(bars * beats * 60000 / base.brief.bpm) / 1000, expectedStart: chorus.startSec},
      sides: {A: side(a, revA), B: side(b, revB)}, loop: true, levelMatch: false, volume: 0.9,
      judge: {different: '', A: ['', '', '', ''], B: ['', '', '', '']}};
  }

  // Creates the two versions once. Calling it again with the same id returns the stored pair.
  async function createPair(store, {id, baseRevisionId, aId, bId, seed, buildPayload, measure, limit = 248}) {
    const doc = store.read();
    if (doc.comparisons && doc.comparisons[id]) return doc.comparisons[id];
    const base = doc.revisions[baseRevisionId], a = CANDIDATES[aId], b = CANDIDATES[bId];
    if (!base) throw fail('no-revision', baseRevisionId);
    if (!differingBars(a, b).length) throw fail('same-harmony', 'the two candidates are the same in this chorus');
    const da = withHarmony(base, a, {seed}), db = withHarmony(base, b, {seed});
    const pa = buildPayload(da), pb = buildPayload(db), cmp = comparePayloads(pa, pb, a, b);
    if (!cmp.ok) throw fail('payload-differs', cmp.problems.join(', '));
    for (const p of [pa, pb]) if (measure(p).ditTokens > limit) throw fail('dit-too-long', String(measure(p).ditTokens));
    const revA = await store.addRevision(da), revB = await store.addRevision(db);
    const res = await store.transact(d => {
      d.comparisons = d.comparisons || {};
      d.comparisons[id] = newComparison({id, base, seed, a, b, revA, revB});
      d.songs[base.songId].currentRevisionId = baseRevisionId; // the draft the user was on stays current
      return {value: clone(d.comparisons[id])};
    });
    return res.value;
  }

  const forTake = (doc, takeId) => Object.values(doc.comparisons || {}).find(c => SIDES.some(s => c.sides[s].takeId === takeId)) || null;
  const patch = (store, id, fn) => store.transact(d => { const c = d.comparisons && d.comparisons[id]; if (!c) return {abort: true}; fn(c); return {}; });

  // B waits for A; a side that already has a take is never sent again from the comparison screen.
  function canGenerate(cmp, takes, side) {
    if (cmp.sides[side].takeId) return false;
    if (side === 'A') return true;
    const a = takes[cmp.sides.A.takeId];
    return !!(a && a.status === 'succeeded');
  }

  // One sound at a time. 'clip' = the aligned chorus of that side, 'full' = the whole song.
  function createPlayer(ctx, {onChange = () => {}} = {}) {
    const master = ctx.createGain(); master.connect(ctx.destination);
    const sides = {A: {buffer: null, start: 0, level: 1}, B: {buffer: null, start: 0, level: 1}};
    let src = null, node = null, cur = null, mode = 'clip', t0 = 0, from = 0, length = 1, loop = true, dead = false;
    const clipLen = k => Math.max(0.05, Math.min(length, sides[k].buffer.duration - sides[k].start));
    function position() {
      if (!src) return from;
      const p = from + ctx.currentTime - t0;
      if (mode === 'full') return Math.min(p, sides[cur].buffer.duration);
      const n = clipLen(cur);
      return loop ? p % n : Math.min(p, n);
    }
    function halt() {
      if (!src) return;
      from = position();
      const s = src; src = null; s.onended = null;
      try { s.stop(); } catch { /* not started */ }
      s.disconnect(); node.disconnect();
    }
    function begin(k, m, at) {
      halt();
      const x = sides[k];
      if (dead || !x.buffer) return false;
      if (ctx.state === 'suspended' && ctx.resume) ctx.resume();
      cur = k; mode = m; from = at; t0 = ctx.currentTime;
      src = ctx.createBufferSource(); src.buffer = x.buffer;
      node = ctx.createGain(); node.gain.value = x.level; src.connect(node); node.connect(master);
      const me = src;
      src.onended = () => { if (src === me) { halt(); from = 0; onChange(); } };
      if (m === 'full') src.start(0, at);
      else {
        const n = clipLen(k);
        if (loop) { src.loop = true; src.loopStart = x.start; src.loopEnd = x.start + n; src.start(0, x.start + at); }
        else src.start(0, x.start + at, n - at);
      }
      onChange();
      return true;
    }
    return {
      setBuffer(k, b) { sides[k].buffer = b; }, setLevel(k, v) { sides[k].level = v; if (src && cur === k) node.gain.value = v; },
      setStart(k, v) { sides[k].start = v; if (src && cur === k && mode === 'clip') begin(k, 'clip', 0); },
      setLength(v) { length = v; }, setVolume(v) { master.gain.value = v; },
      setLoop(v) { const p = position(); loop = v; if (src && mode === 'clip') begin(cur, 'clip', p); },
      // While the other side's chorus plays: same relative place. Otherwise: from the start point.
      listen(k) { return begin(k, 'clip', src && mode === 'clip' && cur !== k ? Math.min(position(), clipLen(k) - 0.02) : 0); },
      restart(k) { return begin(k || cur || 'A', 'clip', 0); },
      full(k, at = 0) { return begin(k, 'full', at); },
      stop() { halt(); from = 0; onChange(); },
      destroy() { halt(); dead = true; if (ctx.close) ctx.close(); },
      state: () => ({playing: !!src, side: src ? cur : null, mode, position: position()}),
    };
  }

  // Attenuate only the louder side so both clips have the same RMS (files are never changed).
  function rms(buffer, start, seconds) {
    let sum = 0, n = 0;
    const i0 = Math.max(0, Math.floor(start * buffer.sampleRate)), i1 = Math.min(buffer.length, Math.floor((start + seconds) * buffer.sampleRate));
    for (let c = 0; c < buffer.numberOfChannels; c++) { const d = buffer.getChannelData(c); for (let i = i0; i < i1; i++) { sum += d[i] * d[i]; n++; } }
    return n ? Math.sqrt(sum / n) : 0;
  }
  function matchLevels(ra, rb) { if (!(ra > 0 && rb > 0)) return {A: 1, B: 1}; const low = Math.min(ra, rb); return {A: low / ra, B: low / rb}; }

  return {SIDES, CANDIDATES, SENTENCE_RE, sentence, differingBars, withHarmony, comparePayloads, newComparison, createPair, forTake, patch, canGenerate, createPlayer, rms, matchLevels};
})();
if (typeof module !== 'undefined') module.exports = HarmonyAB;
