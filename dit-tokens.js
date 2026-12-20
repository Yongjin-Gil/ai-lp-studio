'use strict';
// Exact token counts for the ACE-Step DiT text input (03 §엔진 입력 길이 한도).
// Re-implements the Qwen3-Embedding-0.6B tokenizer.json pipeline:
// added tokens (raw text) → NFC → Split regex (Isolated) → ByteLevel → BPE → post-processor EOS.
const DitTokens = (() => {
  const LIMITS = {DIT_TEXT_MAX: 256, DIT_TEXT_LIMIT: 248, ASSEMBLY_TARGET: 240, LYRICS_MAX: 2048, LYRICS_LIMIT: 2000, HOOK_TOKEN_MAX: 12};
  const INSTRUCTION = 'Fill the audio semantic mask based on the given conditions:';
  const SHA256 = 'def76fb086971c7867b829c23a26261e38d9d74e02139253b38aeb9df8b4b50a';
  const SPLIT_PATTERN = "(?i:'s|'t|'re|'ve|'m|'ll|'d)|[^\\r\\n\\p{L}\\p{N}]?\\p{L}+|\\p{N}| ?[^\\s\\p{L}\\p{N}]+[\\r\\n]*|\\s*[\\r\\n]+|\\s+(?!\\S)|\\s+";
  // Same pattern in JS syntax: the scoped case-insensitive group is spelled out.
  const SPLIT_JS = /'(?:[sS]|[tT]|[rR][eE]|[vV][eE]|[mM]|[lL][lL]|[dD])|[^\r\n\p{L}\p{N}]?\p{L}+|\p{N}| ?[^\s\p{L}\p{N}]+[\r\n]*|\s*[\r\n]+|\s+(?!\S)|\s+/gu;

  let tok = null, loading = null;

  function tokenError(message) { const e = new Error(message); e.kind = 'tokenizer'; return e; }

  function byteMap() {
    const bs = [];
    for (let i = 33; i <= 126; i++) bs.push(i);
    for (let i = 161; i <= 172; i++) bs.push(i);
    for (let i = 174; i <= 255; i++) bs.push(i);
    const cs = bs.slice();
    let n = 0;
    for (let b = 0; b < 256; b++) if (!bs.includes(b)) { bs.push(b); cs.push(256 + n++); }
    const map = new Array(256);
    bs.forEach((b, i) => { map[b] = String.fromCodePoint(cs[i]); });
    return map;
  }

  function build(data) {
    if (!data || data.sha256 !== SHA256) throw tokenError('tokenizer data missing or SHA-256 mismatch');
    if (data.normalizer?.type !== 'NFC') throw tokenError('unexpected normalizer');
    const split = data.pre_tokenizer?.pretokenizers?.[0];
    if (split?.type !== 'Split' || split.pattern?.Regex !== SPLIT_PATTERN || split.behavior !== 'Isolated') throw tokenError('unexpected pre_tokenizer');
    const model = data.model;
    if (model?.type !== 'BPE') throw tokenError('unexpected model');
    const ranks = new Map();
    model.merges.forEach((m, i) => ranks.set(Array.isArray(m) ? m[0] + ' ' + m[1] : m, i));
    const added = data.added_tokens.map(a => a.content).sort((a, b) => b.length - a.length);
    const addedRe = new RegExp(added.map(s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'g');
    const eos = data.post_processor.processors.find(p => p.type === 'TemplateProcessing').single.filter(x => x.SpecialToken).length;
    return {ranks, addedRe, eos, bytes: byteMap(), cache: new Map()};
  }

  function bpe(t, word) {
    const hit = t.cache.get(word);
    if (hit) return hit;
    let parts = Array.from(word);
    while (parts.length > 1) {
      let best = -1, bestRank = Infinity;
      for (let i = 0; i < parts.length - 1; i++) {
        const r = t.ranks.get(parts[i] + ' ' + parts[i + 1]);
        if (r !== undefined && r < bestRank) { bestRank = r; best = i; }
      }
      if (best < 0) break;
      const a = parts[best], b = parts[best + 1], next = [];
      for (let i = 0; i < parts.length; i++) {
        if (i < parts.length - 1 && parts[i] === a && parts[i + 1] === b) { next.push(a + b); i++; } else next.push(parts[i]);
      }
      parts = next;
    }
    if (t.cache.size < 20000) t.cache.set(word, parts);
    return parts;
  }

  // Map a UTF-16 offset in NFC(segment) back to the segment (only needed when the segment was not NFC).
  function backToOriginal(seg, norm, k) {
    if (seg === norm) return k;
    let best = 0;
    for (let i = 0; i <= seg.length; i++) {
      if (i < seg.length && i > 0 && seg.charCodeAt(i) >= 0xDC00 && seg.charCodeAt(i) <= 0xDFFF) continue;
      const p = seg.slice(0, i).normalize('NFC');
      if (p.length <= k && norm.startsWith(p)) best = i;
    }
    return best;
  }

  // Content tokens (no post-processor EOS), each with the UTF-16 start offset in the original text.
  function encode(text) {
    if (!tok) throw tokenError('tokenizer not loaded');
    const t = tok, out = [], enc = new TextEncoder();
    const pushSegment = (seg, base) => {
      if (!seg) return;
      const norm = seg.normalize('NFC');
      for (const m of norm.matchAll(SPLIT_JS)) {
        const piece = m[0];
        const bytes = enc.encode(piece);
        // UTF-16 offset (within piece) of the character that owns each byte
        const owner = new Array(bytes.length);
        let bi = 0;
        for (let ci = 0; ci < piece.length;) {
          const cp = piece.codePointAt(ci), w = cp < 0x80 ? 1 : cp < 0x800 ? 2 : cp < 0x10000 ? 3 : 4;
          for (let j = 0; j < w; j++) owner[bi++] = ci;
          ci += cp > 0xFFFF ? 2 : 1;
        }
        let mapped = '';
        for (const b of bytes) mapped += t.bytes[b];
        let at = 0;
        for (const p of bpe(t, mapped)) {
          const n = Array.from(p).length;
          const start = m.index + owner[at];
          out.push({token: p, start: base + backToOriginal(seg, norm, start)});
          at += n;
        }
      }
    };
    let last = 0;
    for (const m of text.matchAll(t.addedRe)) {
      pushSegment(text.slice(last, m.index), last);
      out.push({token: m[0], start: m.index, special: true});
      last = m.index + m[0].length;
    }
    pushSegment(text.slice(last), last);
    return out;
  }

  function count(text, {eos = true} = {}) { return encode(text).length + (eos ? tok.eos : 0); }

  function metaString({bpm, timeSignature, keyScale, durationSec} = {}) {
    const bad = v => v === undefined || v === null || String(v).trim() === '';
    const duration = typeof durationSec === 'number' ? Math.trunc(durationSec) + ' seconds' : '30 seconds';
    return `- bpm: ${bad(bpm) || !bpm ? 'N/A' : bpm}\n- timesignature: ${bad(timeSignature) || timeSignature === 'N/A' ? 'N/A' : timeSignature}\n- keyscale: ${bad(keyScale) ? 'N/A' : keyScale}\n- duration: ${duration}\n`;
  }

  function ditText(prompt, metas) {
    return `# Instruction\n${INSTRUCTION}\n\n# Caption\n${prompt}\n\n# Metas\n${metaString(metas)}<|endoftext|>\n`;
  }

  // payload.prompt (03 §세 층): Styles, blank line, Human; Human omitted when empty. Nothing else is changed.
  function engineCaption(content) {
    const st = String(content.styles || '').trim(), hu = String(content.human || '').trim();
    return hu ? st + '\n\n' + hu : st;
  }

  // payload.lyrics (03 §세 층 ②): the review Lyrics with only the app's section headers cut to the section name.
  // A header is a whole line `[{tag} · …]` whose tag is a section of the version's brief (the same prefix
  // checkDraft looks for): `[Chorus · 8 bars: short strummed chords, …]` → `[Chorus]`. The bar count, the
  // playing cue after `:` and the vocal cue after `;` are not sung lyrics; Styles·Human (payload.prompt) carry
  // the arrangement. Every other line (sung lines, brackets inside a line, unknown `[…]` lines, `[Chorus]`,
  // blank lines) stays as typed. No sections (imported drafts) → only trimmed.
  function engineLyrics(lyrics, brief) {
    const text = String(lyrics || '').trim();
    const tags = brief && Array.isArray(brief.sections) ? [...new Set(brief.sections.map(s => s && s.tag).filter(Boolean))] : [];
    if (!tags.length) return text;
    const esc = t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const heads = tags.map(t => ({tag: t, re: new RegExp('^\\s*\\[\\s*' + esc(t) + '\\s*·[^\\[\\]]*\\]\\s*$')}));
    return text.split('\n').map(line => {
      const h = heads.find(x => x.re.test(line));
      return h ? `[${h.tag}]` : line;
    }).join('\n');
  }

  function lyricsText(lyrics, language) { return `# Languages\n${language}\n\n# Lyric\n${lyrics}<|endoftext|>`; }

  function payloadMetas(p) {
    return {bpm: p.bpm, timeSignature: p.time_signature, keyScale: p.key_scale, durationSec: p.audio_duration};
  }

  // First original UTF-16 offset dropped when the server truncates to `max` tokens incl. the post-processor EOS.
  function cutIndexOf(text, max = LIMITS.DIT_TEXT_MAX) {
    const toks = encode(text), keep = max - tok.eos;
    return toks.length > keep ? toks[keep].start : null;
  }

  function measure(payload) {
    const dit = ditText(payload.prompt, payloadMetas(payload));
    const ditTokens = count(dit);
    return {
      ditText: dit,
      ditTokens,
      lyricsTokens: count(lyricsText(payload.lyrics, payload.vocal_language)),
      cutIndex: ditTokens > LIMITS.DIT_TEXT_MAX ? cutIndexOf(dit) : null,
    };
  }

  // load({data}) uses given data; otherwise window.QWEN3_TOKENIZER, a <script> in the browser or require() in Node.
  function load(opts = {}) {
    if (tok) return Promise.resolve(true);
    if (loading) return loading;
    loading = (async () => {
      let data = opts.data;
      if (!data && opts.loader) data = await opts.loader();
      const g = typeof window !== 'undefined' ? window : globalThis;
      if (!data && g.QWEN3_TOKENIZER) data = g.QWEN3_TOKENIZER;
      if (!data && typeof document !== 'undefined') {
        await new Promise((resolve, reject) => {
          const s = document.createElement('script');
          s.src = opts.src || 'vendor/qwen3-tokenizer.js';
          s.onload = resolve; s.onerror = () => reject(tokenError('tokenizer script failed to load'));
          document.head.append(s);
        });
        data = g.QWEN3_TOKENIZER;
      }
      if (!data && typeof require === 'function') data = require('./vendor/qwen3-tokenizer.js');
      tok = build(data);
      return true;
    })().catch(e => { loading = null; throw e.kind ? e : tokenError(e.message); });
    return loading;
  }

  function isReady() { return !!tok; }
  function reset() { tok = null; loading = null; } // tests only

  return {LIMITS, INSTRUCTION, load, isReady, reset, encode, count, metaString, ditText, engineCaption, engineLyrics, lyricsText, payloadMetas, cutIndexOf, measure};
})();
if (typeof module !== 'undefined') module.exports = DitTokens;
