'use strict';
// Selection + story input + ResolvedPair → immutable SongBrief (03 §SongBrief, §길이 계산).
// After buildBrief() nothing downstream reads the catalog or the current screen selection.
const SongBrief = (() => {
  const cat = () => (typeof Catalog !== 'undefined' ? Catalog : require('./genre-catalog.js'));
  const BEATS = {'4/4': 4, '3/4': 3, '6/8': 2}; // 6/8: dotted-quarter beat (assumption until V-07)
  const TS_CODE = {'4/4': '4', '3/4': '3', '6/8': '6'};
  const clone = v => JSON.parse(JSON.stringify(v));
  const err = (kind, message) => Object.assign(new Error(message), {kind});

  function timeSignatureCode(ts) {
    if (!(ts in TS_CODE)) throw err('bad-time-signature', `unknown time signature ${ts}`);
    return TS_CODE[ts];
  }

  function computeDuration(totalBars, bpm, timeSignature) {
    return Math.ceil(totalBars * BEATS[timeSignature] * 60 / bpm) + 2;
  }

  // 빠른 곡·6/8 곡은 같은 마디 수로는 1분 안팎에 끝난다. 2분이 안 되면 모든 구간의 마디를 2배(필요하면 3~4배)로.
  const MIN_SEC = 120, TARGET_SEC = 160;
  function barScale(totalBars, bpm, timeSignature) {
    // 2분 이상이 되는 배수 중 목표(2분 40초)에 가장 가까운 것. 이미 2분 가까우면(1분 50초 이상) 그대로.
    if (computeDuration(totalBars, bpm, timeSignature) >= MIN_SEC - 10) return 1;
    const ok = [2, 3, 4].filter(k => computeDuration(totalBars * k, bpm, timeSignature) >= MIN_SEC);
    return ok.sort((a, b) => Math.abs(computeDuration(totalBars * a, bpm, timeSignature) - TARGET_SEC) - Math.abs(computeDuration(totalBars * b, bpm, timeSignature) - TARGET_SEC))[0] || 4;
  }

  function withStartTimes(sections, bpm, timeSignature) {
    let bars = 0;
    return sections.map(s => {
      const startSec = Math.round(bars * BEATS[timeSignature] * 600 / bpm) / 10;
      bars += s.bars;
      return {...s, startSec};
    });
  }

  function checkBpm(bpm) { if (!Number.isInteger(bpm) || bpm < 30 || bpm > 300) throw err('bad-bpm', `bpm ${bpm}`); }
  function checkDuration(sec) { if (!Number.isInteger(sec) || sec < 10 || sec > 600) throw err('bad-duration', `duration ${sec}`); }

  function textureIndexAfter(prev, count = 3) { return prev === undefined || prev === null ? 0 : (prev + 1) % count; }

  function buildBrief(selection, storyInput, resolved, {prevTextureIndex, stretch = false} = {}) {
    const C = cat();
    const lang = storyInput.lyricsLanguage || 'ko';
    const voiceId = storyInput.voiceId || 'male';
    const deliveryId = storyInput.deliveryId || resolved.defaultDelivery;
    if (!C.languages[lang]) throw err('bad-language', lang);
    if (!C.voices[voiceId]) throw err('bad-voice', voiceId);
    if (!C.deliveries[deliveryId]) throw err('bad-delivery', deliveryId);
    const story = storyInput.story || '';
    if (story.length > 1800) throw err('story-too-long', 'story over 1800 characters');
    const adv = storyInput.advanced || {};
    const bpm = adv.bpm ?? resolved.bpm;
    checkBpm(bpm);
    const timeSignature = resolved.timeSignature;
    const scale = stretch ? barScale(resolved.sections.reduce((n, s) => n + s.bars, 0), bpm, timeSignature) : 1;
    const scaled = resolved.sections.map(x => ({...x, bars: x.bars * scale}));
    const totalBars = scaled.reduce((n, s) => n + s.bars, 0);
    const durationMode = adv.durationMode === 'manual' ? 'manual' : 'auto';
    const durationSec = durationMode === 'manual' ? adv.durationSec : computeDuration(totalBars, bpm, timeSignature);
    checkDuration(durationSec);
    const textureIndex = textureIndexAfter(prevTextureIndex, resolved.styles.textureOptions.length);
    const L = C.languages[lang];
    return clone({
      schemaVersion: 1,
      genreId: selection.genreId ?? resolved.genreId,
      subgenreId: resolved.subgenreId,
      conceptId: resolved.conceptId,
      story,
      lyricsLanguage: lang,
      voiceId,
      deliveryId,
      bpm,
      timeSignature,
      keyScale: adv.keyScale ?? resolved.keyScale,
      durationMode,
      durationSec,
      totalBars,
      ...(stretch ? {barScale: scale} : {}),
      sections: withStartTimes(scaled, bpm, timeSignature),
      slotSyllables: resolved.slotSyllables,
      finalVariation: resolved.finalVariation,
      text: {
        styles: {
          head: `${L.adjective}${resolved.styles.styleLabel}.`,
          palette: resolved.styles.palette,
          texture: resolved.styles.textureOptions[textureIndex],
          textureOptions: resolved.styles.textureOptions,
          arc: resolved.styles.arc,
          safety: resolved.styles.safety,
          avoid: resolved.styles.avoid,
          outro: resolved.styles.outro,
        },
        human: {
          voice: `${C.voices[voiceId].sentence}, singing ${L.name} ${C.deliveries[deliveryId].sentence}.`,
          lines: resolved.human.lines,
          bans: resolved.human.bans,
          ending: resolved.human.ending,
        },
      },
      checkWords: resolved.checkWords,
      strip: resolved.strip,
      textureIndex,
      country: selection.country ?? null,
    });
  }

  // ‘다른 초안 쓰기’: same brief, next texture from the stored options. No catalog read.
  function withNextTexture(brief) {
    const b = clone(brief);
    const opts = b.text.styles.textureOptions;
    b.textureIndex = textureIndexAfter(b.textureIndex, opts.length);
    b.text.styles.texture = opts[b.textureIndex];
    return b;
  }

  function applyBriefPatch(brief, patch = {}) {
    const b = clone(brief);
    if (patch.bpm !== undefined) { checkBpm(patch.bpm); b.bpm = patch.bpm; }
    if (patch.keyScale !== undefined) b.keyScale = patch.keyScale;
    if (patch.timeSignature !== undefined) { timeSignatureCode(patch.timeSignature); b.timeSignature = patch.timeSignature; }
    if (patch.durationMode !== undefined) b.durationMode = patch.durationMode;
    if (patch.durationSec !== undefined) { checkDuration(patch.durationSec); b.durationSec = patch.durationSec; }
    if (Array.isArray(b.sections) && b.bpm && b.timeSignature) {
      b.sections = withStartTimes(b.sections, b.bpm, b.timeSignature);
      if (b.durationMode === 'auto') b.durationSec = computeDuration(b.totalBars, b.bpm, b.timeSignature);
    }
    return b;
  }

  // Metas sent to ACE-Step and used for the DiT text (always from the brief, never from the screen).
  function briefMetas(brief) {
    return {bpm: brief.bpm, timeSignature: brief.timeSignature ? timeSignatureCode(brief.timeSignature) : null, keyScale: brief.keyScale, durationSec: brief.durationSec};
  }

  // Styles paragraph (03 §조립). texture:false drops the optional texture phrase.
  function composeStyles(st, {texture = true} = {}) {
    return [st.head, texture && st.texture ? `${st.palette}, ${st.texture}.` : `${st.palette}.`, ...st.arc, st.safety, st.avoid, st.outro]
      .filter(Boolean).join(' ');
  }

  // Human paragraph. hook === null with skeleton:true writes “the hook” in place of the quoted hook.
  function composeHuman(h, hook, wordNote, {skeleton = false} = {}) {
    const out = [h.voice];
    let noted = false;
    for (const line of h.lines) {
      const hasHook = line.includes('{A}');
      out.push(skeleton ? line.replace(/“\{A\}”/g, 'the hook').replace(/\{A\}/g, 'the hook') : line.replace(/\{A\}/g, hook));
      if (hasHook && !noted && wordNote) { out.push(`On “${wordNote.word}”, ${wordNote.note}.`); noted = true; }
    }
    out.push(h.bans, h.ending);
    return out.filter(Boolean).join(' ');
  }

  // Screen selection rules (A-03, 01 §2단계·§3단계). Returns {state, notices}.
  function nextSelection(state, event, catalog = cat()) {
    const s = clone(state);
    s.selection = s.selection || {genreId: null, subgenreId: null, conceptId: null, country: null};
    s.storyInput = s.storyInput || {story: '', lyricsLanguage: 'ko', voiceId: 'male', deliveryId: null, deliveryTouched: false, advanced: null};
    const notices = [];
    const applyDefaultDelivery = () => {
      const c = catalog.concept(s.selection.conceptId);
      if (c && !s.storyInput.deliveryTouched) s.storyInput.deliveryId = catalog.defaultDelivery?.(s.selection.subgenreId, c.id) ?? c.defaultDelivery;
    };
    switch (event.type) {
      case 'genre':
        if (event.genreId !== s.selection.genreId) { s.selection.genreId = event.genreId; s.selection.subgenreId = null; }
        break;
      case 'subgenre':
        if (event.subgenreId !== s.selection.subgenreId) {
          s.selection.subgenreId = event.subgenreId;
          applyDefaultDelivery();
          if (s.storyInput.advanced) {
            s.storyInput.advanced = null;
            notices.push({kind: 'advanced-reset', subgenreName: catalog.subgenre(event.subgenreId)?.name});
          }
        }
        break;
      case 'concept':
        s.selection.conceptId = event.conceptId;
        applyDefaultDelivery();
        break;
      case 'delivery':
        s.storyInput.deliveryId = event.deliveryId;
        s.storyInput.deliveryTouched = true;
        break;
      default:
        throw err('bad-event', `unknown selection event ${event.type}`);
    }
    return {state: s, notices};
  }

  return {BEATS, MIN_SEC, barScale, timeSignatureCode, computeDuration, buildBrief, withNextTexture, applyBriefPatch, briefMetas, composeStyles, composeHuman, nextSelection};
})();
if (typeof module !== 'undefined') module.exports = SongBrief;
