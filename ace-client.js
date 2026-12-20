// AceClient (03 §로컬 ACE-Step 계약, §요청 필드, Q2, 조회 규칙). This batch: pure functions only.
// Loading this file in Node touches no DOM, network or timers.
const AceClient = (() => {
  'use strict';
  const BASE = 'http://127.0.0.1:8019';
  const DT = () => (typeof DitTokens !== 'undefined' ? DitTokens : require('./dit-tokens.js'));
  const SBr = () => (typeof SongBrief !== 'undefined' ? SongBrief : require('./song-brief.js'));
  const fail = (kind, message) => Object.assign(new Error(message || kind), {kind});
  const BPM_RE = /(\d{2,3})(\s*BPM)/gi;
  const DEFAULT_ERROR = {
    engine: '엔진이 이 곡을 만들지 못했어요. 엔진 창의 로그에서 원인을 볼 수 있어요.',
    timeout: '엔진 기록상 이 작업이 1시간 안에 끝나지 않았어요.',
    'bad-result': '결과 주소를 확인할 수 없어요.',
  };

  function engineCaption(content) { return DT().engineCaption(content); }

  // XL-sft 권장값(설명서: 50단계, CFG 7.0, shift 1.0). 엔진은 `ACE-Step 실행.command`가 XL-sft로 켠다.
  const QUALITY = {inference_steps: 50, guidance_scale: 7.0, shift: 1.0};

  // Values always come from the revision (its brief and four fields), never from the screen.
  function buildPayload(revision) {
    const b = revision.brief || {};
    const missing = ['bpm', 'keyScale', 'timeSignature', 'durationSec'].filter(k => b[k] === null || b[k] === undefined || b[k] === '');
    if (missing.length) throw fail('meta-missing', 'missing ' + missing.join(', '));
    return {
      prompt: engineCaption(revision),
      lyrics: DT().engineLyrics(revision.lyrics, b), // 앱의 구간 헤더는 구간 이름만 (결함 4)
      bpm: b.bpm,
      key_scale: b.keyScale,
      time_signature: SBr().timeSignatureCode(b.timeSignature),
      vocal_language: b.lyricsLanguage,
      audio_duration: b.durationSec,
      audio_format: 'wav',
      batch_size: 1,
      thinking: true, // 곡 설계용 LM 사용 (2026-12-17 청취 비교로 결정)
      ...QUALITY,
      use_cot_caption: false,
      use_cot_language: false,
      // 화성 A/B 실험 버전만 고정 시드를 가진다 (harmony-ab.js). 다른 버전은 서버 기본값(무작위).
      ...(Number.isInteger(b.seed) && b.seed >= 0 ? {use_random_seed: false, seed: b.seed} : {}),
    };
  }

  // Q2: every NN BPM / NNN BPM in Styles and Human.
  function detectBpmConflict(content, bpm) {
    const found = [];
    for (const t of [content.styles, content.human]) for (const m of String(t || '').matchAll(BPM_RE)) found.push(Number(m[1]));
    const distinct = [...new Set(found)];
    const conflict = distinct.some(n => n !== bpm);
    const candidates = conflict ? [...new Set([...distinct, bpm])] : [];
    return {conflict, found: distinct, candidates, choices: candidates.map(n => ({bpm: n, enabled: Number.isInteger(n) && n >= 30 && n <= 300}))};
  }

  const replaceBpm = (text, n) => String(text || '').replace(BPM_RE, (m, num, rest) => n + rest);

  // One choice settles text numbers, briefPatch.bpm, auto length and every startSec together. Sends nothing.
  function applyBpmChoice(content, brief, bpm, countTokens) {
    if (!Number.isInteger(bpm) || bpm < 30 || bpm > 300) throw fail('bad-bpm', String(bpm));
    const next = {...content, styles: replaceBpm(content.styles, bpm), human: replaceBpm(content.human, bpm)};
    const newBrief = SBr().applyBriefPatch(brief, {bpm});
    const out = {content: next, briefPatch: bpm === brief.bpm ? {} : {bpm}, brief: newBrief};
    if (countTokens) out.ditTokens = countTokens(DT().ditText(engineCaption(next), SBr().briefMetas(newBrief)));
    return out;
  }

  // Settings row BPM change: if every number in the text equals the old value, they follow the new one.
  function onSettingsBpm(content, brief, newBpm, countTokens) {
    const d = detectBpmConflict(content, brief.bpm);
    if (d.found.length && d.found.every(n => n === brief.bpm)) {
      return {...applyBpmChoice(content, brief, newBpm, countTokens), notice: `글에 적힌 빠르기도 ${newBpm} BPM으로 바꿨어요.`};
    }
    const newBrief = SBr().applyBriefPatch(brief, {bpm: newBpm});
    return {content, briefPatch: {bpm: newBpm}, brief: newBrief, conflict: detectBpmConflict(content, newBpm)};
  }

  function resolveResultUrl(file, base = BASE) {
    if (typeof file !== 'string' || !file) throw fail('bad-result', 'no file');
    let url;
    try { url = new URL(file, base); } catch { throw fail('bad-result', 'bad url'); }
    if (url.origin !== new URL(base).origin || url.pathname !== '/v1/audio') throw fail('bad-result', 'unexpected url');
    return url.href;
  }

  const parseList = s => { try { const v = JSON.parse(s); return Array.isArray(v) ? v : null; } catch { return null; } };

  // Pure reading of one /query_result exchange. response: {networkError} | {httpStatus, body}.
  // Returns {net: true} (count as a network error) or {status, patch} (a state the transition table may accept).
  function interpretQuery(take, response, {now = 0, base = BASE} = {}) {
    if (!response || response.networkError || response.httpStatus !== 200) return {net: true};
    const body = response.body;
    if (!body || body.code !== 200 || !Array.isArray(body.data)) return {net: true};
    const item = body.data.find(d => d && d.task_id === take.taskId);
    if (!item) return {net: true};
    const debug = {lastProgressText: typeof item.progress_text === 'string' ? item.progress_text : (take.debug?.lastProgressText || '')};
    const reset = {netFailures: 0, lastCheckedAt: now, debug};
    const list = typeof item.result === 'string' ? parseList(item.result) : (Array.isArray(item.result) ? item.result : null);
    const empty = item.result === '[]';
    const first = list && list[0];
    if (item.status === 0) {
      if (empty) {
        const n = (take.emptyResults || 0) + 1;
        return {status: n >= 3 ? 'lost' : take.status, patch: {...reset, emptyResults: n}, empty: true};
      }
      const stage = first?.stage, progress = typeof first?.progress === 'number' ? first.progress : null;
      const running = (stage && stage !== 'queued') || (progress !== null && progress > 0);
      const status = running ? 'running' : (take.status === 'running' ? 'running' : 'queued');
      const moved = progress !== take.lastProgress || (stage || null) !== (take.lastStage || null);
      return {status, patch: {...reset, emptyResults: 0, lastProgress: progress, lastStage: stage || null, progressChangedAt: moved ? now : take.progressChangedAt}};
    }
    if (item.status === 1) {
      try {
        const url = resolveResultUrl(first?.file, base);
        const seed = first.seed_value ?? item.seed_value ?? null;
        return {status: 'succeeded', patch: {...reset, emptyResults: 0, lastProgress: 1, result: {url, seed, metas: first.metas || null}, error: null, finishedAt: now}};
      } catch {
        return {status: 'failed', patch: {...reset, emptyResults: 0, error: {kind: 'bad-result', message: DEFAULT_ERROR['bad-result']}, finishedAt: now}};
      }
    }
    if (item.status === 2) {
      const kind = first && first.status === 0 ? 'timeout' : 'engine';
      const own = typeof first?.error === 'string' && first.error.trim() ? first.error : (typeof item.error === 'string' && item.error.trim() && kind === 'engine' ? item.error : null);
      return {status: 'failed', patch: {...reset, emptyResults: 0, error: {kind, message: own || DEFAULT_ERROR[kind]}, finishedAt: now}};
    }
    return {net: true};
  }

  // Progress text shown on screen: only the take's own progress value, never progress_text.
  function progressLabel(take) { return typeof take.lastProgress === 'number' ? `${Math.round(take.lastProgress * 100)}%` : ''; }


  // ---- network (03 Q3, 조회 규칙, 복구). Everything browser-ish is injected so Node tests can fake it. ----
  const DELAYS = {poll: 3000, backoff: [6000, 12000, 24000], save: [3000, 6000, 12000, 24000], saveEvery: 30000, watch: 5000, healthTimeout: 3000, submitTimeout: 15000, queryTimeout: 10000, writeEvery: 30000};
  const PROGRESSING = ['queued', 'running', 'paused'];

  function createRunner({store, fetch: fetchFn, locks, base = BASE, now = () => Date.now(), timers = {setTimeout: (f, ms) => setTimeout(f, ms), clearTimeout: id => clearTimeout(id), setInterval: (f, ms) => setInterval(f, ms), clearInterval: id => clearInterval(id)}, delays = {}, onChange = () => {}} = {}) {
    const D = {...DELAYS, ...delays};
    const polling = new Map();   // takeId → {release, timer}
    const live = new Map();      // takeId → latest take known in memory (written to storage on change or every 30 s)
    let watchTimer = null;

    // One request with a time limit over the WHOLE exchange: from the start until the JSON body is read.
    // (A limit that stopped at the headers let a stalled body hang a submit forever.) On expiry the request is
    // aborted and this rejects with a TimeoutError, even if the body reader ignores the signal.
    // Resolves {status, ok, body, parsed}; a body that is not JSON gives parsed:false (not an error).
    function fetchJson(url, opts, ms) {
      const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      let timer;
      const expired = new Promise((_, reject) => {
        timer = timers.setTimeout(() => {
          if (ctl) ctl.abort();
          reject(Object.assign(new Error(`no answer in ${ms} ms`), {name: 'TimeoutError'}));
        }, ms);
      });
      const work = (async () => {
        const r = await fetchFn(url, {...opts, ...(ctl ? {signal: ctl.signal} : {})});
        let body = null, parsed = true;
        try { body = await r.json(); } catch (e) { if (ctl && ctl.signal.aborted) throw e; parsed = false; }
        return {status: r.status, ok: r.ok, body, parsed};
      })();
      work.catch(() => {}); expired.catch(() => {});
      return Promise.race([work, expired]).finally(() => timers.clearTimeout(timer));
    }
    function holdLock(name, opts = {}) {
      return new Promise(resolve => {
        let done = false;
        const p = locks.request(name, opts, lock => {
          if (!lock) { done = true; resolve({got: false}); return null; }
          return new Promise(r => { done = true; resolve({got: true, release: () => r()}); });
        });
        p.catch(() => { if (!done) resolve({got: false}); });
      });
    }
    const takeOf = id => live.get(id) || store.read().takes[id];

    async function health() {
      try {
        const {ok, body} = await fetchJson(base + '/health', {}, D.healthTimeout);
        if (!ok) return {ok: false};
        return {ok: !!body && body.code === 200, data: body && body.data};
      } catch { return {ok: false}; }
    }

    async function saveWithRetry(takeId, patch) {
      for (let i = 0; ; i++) {
        const res = await store.updateTake(takeId, patch);
        if (res.saved || res.aborted) return res;
        onChange({type: 'save-retry', takeId});
        await new Promise(r => timers.setTimeout(r, D.save[i] ?? D.saveEvery));
      }
    }

    // One submit. fromBuffer → review button (5-1, 5-2); else revisionId (stored version re-generation).
    // Hooks: onReserved({revisionId, takeId}) right after the reservation is stored, before the POST.
    async function startTake({fromBuffer = false, revisionId = null, replaceTakeId = null, countTokens, onReserved = () => {}} = {}) {
      if (!locks || typeof locks.request !== 'function') throw fail('no-locks');
      try { await DT().load(); } catch { throw fail('tokenizer', '엔진에 보낼 길이를 확인할 수 없어요. 새로고침한 뒤 다시 시도해 주세요.'); }
      const h = await health();
      if (!h.ok) throw fail('engine-off');
      const takeId = 't-' + now().toString(36) + Math.floor(Math.random() * 36 ** 4).toString(36).padStart(4, '0');
      const lock = await holdLock('submit:' + takeId);
      if (!lock.got) throw fail('no-locks');
      let res;
      try {
        res = await store.submitReserve({fromBuffer, revisionId, takeId, replaceTakeId, build: rev => {
          const payload = buildPayload(rev);
          const ditTokens = DT().measure(payload).ditTokens;
          if (ditTokens > DT().LIMITS.DIT_TEXT_LIMIT) throw fail('dit-too-long');
          return {payload, ditTokens};
        }});
      } catch (e) { lock.release(); throw e; }
      const v = res.value || {};
      if (v.notOwner) { lock.release(); throw fail('not-owner', '다른 탭이 고치기 시작해서 생성을 멈췄어요.'); }
      if (!res.saved) { lock.release(); throw fail('reserve-unsaved', '브라우저에 저장하지 못해 생성을 멈췄어요. 저장 공간을 확인해 주세요.'); }
      if (v.existing) { lock.release(); return {revisionId: v.revisionId, takeId: v.existing, existing: true}; }
      onReserved({revisionId: v.revisionId, takeId});
      onChange({type: 'take', takeId});
      const payload = store.read().takes[takeId].payload;
      let patch;
      try {
        // 15 s from the start of the request until the answer is read; any timeout → unknown (never re-posted).
        const r = await fetchJson(base + '/release_task', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(payload)}, D.submitTimeout);
        const {body, parsed} = r;
        if (r.status === 429) patch = {status: 'failed', error: {kind: 'busy', message: '엔진의 대기열이 가득 찼어요. 잠시 뒤 다시 생성해 주세요.'}, finishedAt: now()};
        else if (!r.ok || (parsed && body && body.code !== undefined && body.code !== 200)) patch = {status: 'failed', error: {kind: 'rejected', message: String((body && (body.detail || body.error)) || `HTTP ${r.status}`)}, finishedAt: now()};
        else if (parsed && body && body.data && typeof body.data.task_id === 'string') patch = {status: 'queued', taskId: body.data.task_id, queuePositionAtSubmit: body.data.queue_position ?? null, lastCheckedAt: now()};
        else patch = {status: 'unknown'};
      } catch { patch = {status: 'unknown'}; }
      live.set(takeId, {...store.read().takes[takeId], ...patch});
      await saveWithRetry(takeId, patch);
      live.delete(takeId);
      lock.release();
      onChange({type: 'take', takeId});
      if (patch.status === 'queued') startPolling(takeId);
      return {revisionId: v.revisionId, takeId};
    }

    async function queryOnce(take) {
      try {
        const r = await fetchJson(base + '/query_result', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({task_id_list: [take.taskId]})}, D.queryTimeout);
        return {httpStatus: r.status, body: r.parsed ? r.body : null};
      } catch { return {networkError: true}; }
    }

    // One query for a take this tab polls. Returns 'continue' | 'stop'.
    async function step(takeId, {once = false} = {}) {
      const t = takeOf(takeId);
      if (!t || !PROGRESSING.includes(t.status) && t.status !== 'lost') return 'stop';
      const out = interpretQuery(t, await queryOnce(t), {now: now(), base});
      if (out.net) {
        if (once) return 'stop';
        const n = (t.netFailures || 0) + 1;
        if (n >= 4) { await store.updateTake(takeId, {status: 'paused', netFailures: n}); live.delete(takeId); onChange({type: 'take', takeId}); return 'stop'; }
        live.set(takeId, {...t, netFailures: n});
        await store.updateTake(takeId, {netFailures: n});
        return 'backoff';
      }
      const next = {...t, ...out.patch, status: out.status};
      const changed = out.status !== t.status;
      live.set(takeId, next);
      if (changed || now() - (t.lastWrittenAt || 0) >= D.writeEvery) {
        await store.updateTake(takeId, {...out.patch, status: out.status, lastWrittenAt: now()});
        live.set(takeId, {...next, lastWrittenAt: now()});
      }
      onChange({type: 'take', takeId});
      if (!PROGRESSING.includes(out.status) || out.status === 'paused') { live.delete(takeId); return 'stop'; }
      return once ? 'stop' : 'continue';
    }

    async function startPolling(takeId, {once = false} = {}) {
      if (polling.has(takeId)) return true;
      const lock = await holdLock('poll:' + takeId, {ifAvailable: true});
      if (!lock.got) return false;
      const entry = {release: lock.release, timer: null};
      polling.set(takeId, entry);
      const stop = () => { timers.clearTimeout(entry.timer); polling.delete(takeId); live.delete(takeId); lock.release(); };
      const loop = async (delay) => {
        entry.timer = timers.setTimeout(async () => {
          let r;
          try { r = await step(takeId, {once}); } catch { r = 'backoff'; }
          if (r === 'stop') return stop();
          const fails = takeOf(takeId)?.netFailures || 0;
          loop(r === 'backoff' ? D.backoff[Math.min(fails - 1, D.backoff.length - 1)] : D.poll);
        }, delay);
      };
      loop(once ? 0 : D.poll);
      return true;
    }

    // Page open and every 5 s: stale submits → unknown, take over polling, one query for paused takes.
    async function resumeAll({first = false} = {}) {
      if (!locks || typeof locks.request !== 'function') return;
      const takes = Object.values(store.read().takes);
      for (const t of takes) {
        if (t.status === 'submitting') {
          const l = await holdLock('submit:' + t.id, {ifAvailable: true});
          if (l.got) { await store.updateTake(t.id, {status: 'unknown'}); l.release(); onChange({type: 'take', takeId: t.id}); }
        } else if (t.status === 'queued' || t.status === 'running') {
          await startPolling(t.id);
        } else if (t.status === 'paused' && first) {
          await startPolling(t.id, {once: true});
        }
      }
    }
    // [상태 다시 확인] for paused and lost takes.
    function checkAgain(takeId) { return startPolling(takeId, {once: true}); }

    function watch() { if (!watchTimer) watchTimer = timers.setInterval(() => resumeAll(), D.watch); return resumeAll({first: true}); }
    function stopAll() { if (watchTimer) timers.clearInterval(watchTimer); watchTimer = null; for (const id of [...polling.keys()]) { const e = polling.get(id); timers.clearTimeout(e.timer); e.release(); polling.delete(id); } }

    // GET /v1/stats: only avg_job_seconds is used ("평균 n분쯤 걸려요"); never changes a take.
    async function stats() {
      try { const {body: b} = await fetchJson(base + '/v1/stats', {}, D.healthTimeout); return b && b.code === 200 ? b.data : null; } catch { return null; }
    }
    // WAV 저장: fetch → blob → object URL → a.download (cross-origin <a download> does not work).
    async function downloadWav(take, title, {doc: d = typeof document !== 'undefined' ? document : null} = {}) {
      const r = await fetchFn(take.result.url);
      if (!r.ok) throw fail('audio', `HTTP ${r.status}`);
      const blob = await r.blob();
      const url = URL.createObjectURL(blob), a = d.createElement('a');
      a.href = url; a.download = wavName(title, take.n, take.id); a.click();
      timers.setTimeout(() => URL.revokeObjectURL(url), 30000);
      return a.download;
    }
    return {health, stats, downloadWav, startTake, startPolling, checkAgain, resumeAll, watch, stopAll, live: id => live.get(id) || null, isPolling: id => polling.has(id)};
  }

  function wavName(title, n, takeId) { return `${String(title || '제목 없는 곡').replace(/[\\/:*?"<>|]/g, '-')}-테이크${n}-${takeId}.wav`; }

  // Status line on the review screen until the result screen exists (06 화면 전환 규칙).
  const TAKE_LINE = {submitting: '요청을 보내는 중', queued: '만드는 중', running: '만드는 중', paused: '연결 끊김', unknown: '접수 확인 필요',
    succeeded: '완성', failed: '실패', lost: '엔진이 작업 번호를 몰라요', abandoned: '그만둠'};
  function takeLine(t) {
    let s = `테이크 ${t.n} · ${TAKE_LINE[t.status] || t.status}`;
    if (t.status === 'running' && typeof t.lastProgress === 'number') s += ` ${Math.round(t.lastProgress * 100)}%`;
    if (t.status === 'queued' && t.queuePositionAtSubmit != null) s += ` · 접수할 때 대기 ${t.queuePositionAtSubmit}번째`;
    if (t.status === 'failed' && t.error) s += ` · ${t.error.message}`;
    return s;
  }

  return {BASE, DEFAULT_ERROR, DELAYS, engineCaption, buildPayload, detectBpmConflict, applyBpmChoice, onSettingsBpm, resolveResultUrl, interpretQuery, progressLabel, createRunner, takeLine, wavName};
})();
if (typeof module !== 'undefined') module.exports = AceClient;
