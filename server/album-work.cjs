'use strict';
// 앨범 작업(기획 → 가사 → 노래). 할 일은 album.json에 상태로 적혀 있고 하나씩 처리한다.
// 따로 대기열이 없으므로 서버가 꺼졌다 켜져도 적힌 상태에서 그대로 이어진다.
const fs = require('node:fs');
const path = require('node:path');
const Planner = require('../album-planner.js');
const Writer = require('../lyric-writer.js');
const Gen = require('../song-generator.js');
const Ace = require('../ace-client.js');
const DT = require('../dit-tokens.js');
const {safeName} = require('./album-store.cjs');

const TAKES = 2;
const user = message => Object.assign(new Error(message), {kind: 'user'});
const WRITER = {
  'engine-off': '가사 작성기를 켜지 못했어요. 잠시 뒤 다시 시도해 주세요.', 'writer-off': '가사 작성기와 연결이 끊겼어요. 다시 시도해 주세요.',
  'writer-timeout': '가사 작성기가 10분 안에 답하지 않았어요. 다시 시도해 주세요.', 'too-long': '글이 너무 길어졌어요. 다시 시도해 주세요.',
};
const planError = e => ({...WRITER, 'invalid-plan': '기획을 완성하지 못했어요. 다시 시도하거나 컨셉을 조금 더 자세히 적어 주세요.'}[e.kind] || `기획하지 못했어요. (${e.message})`);
const lyricError = e => e.code === 'ENOSPC' ? '디스크 공간이 부족해요. 공간을 비운 뒤 다시 시도해 주세요.' : e.userMessage || WRITER[e.kind] || `가사를 쓰지 못했어요. (${e.message})`;
const RETRIES = 2;
const DISK = '디스크 공간이 부족해요. 공간을 비운 뒤 다시 만들어 주세요.';
const takeError = e => e.code === 'ENOSPC' ? DISK : e.kind === 'engine-off' ? '음악 엔진을 켜지 못했어요. 잠시 뒤 다시 시도해 주세요.' : e.kind === 'engine' || e.kind === 'engine-lost' ? e.message : `노래를 만들지 못했어요. (${e.message})`;

function createWork({store, engines, llm, musicFetch = fetch, pollMs = 3000, takeMs = 20 * 60000, holdFile = null}) {
  // 노래 멈춤: 이 파일이 있으면 가사·기획만 하고 노래는 만들지 않는다(서버를 다시 켜도 유지)
  const fs = require('fs');
  const held = () => !!holdFile && fs.existsSync(holdFile);
  function hold(on) {
    if (!holdFile) return false;
    if (on) fs.writeFileSync(holdFile, new Date().toISOString()); else fs.rmSync(holdFile, {force: true});
    if (!on) kick();
    return held();
  }
  const save = a => store.update(a.id, {});
  const count = (t, o) => DT.count(t, o);
  const versionOf = t => t.draft?.version || 0;

  // 켤 때: 하던 중이던 일은 처음부터 다시 한다.
  for (const a of store.list()) {
    let dirty = false;
    for (const t of a.tracks || []) {
      t.lyrics ||= {status: 'none'}; t.takes ||= []; // 가사 단계가 생기기 전에 만든 앨범
      if (t.lyrics?.status === 'writing') { t.lyrics = {status: 'queued'}; dirty = true; }
      for (const k of t.takes || []) if (k.status === 'running') { k.status = 'queued'; k.taskId = null; dirty = true; }
    }
    if (dirty) save(a);
  }

  function next() {
    const list = store.list().reverse(); // 먼저 만든 앨범부터
    for (const a of list) if (a.status === 'planning') return () => plan(a);
    for (const a of list) for (const t of a.tracks || []) if (t.lyrics?.status === 'queued') return () => write(a, t);
    if (held()) return null;
    for (const a of list) for (const t of a.tracks || []) for (const k of t.takes || []) if (k.status === 'queued') return () => take(a, t, k);
    return null;
  }
  let running = null;
  function kick() {
    return running ||= (async () => {
      await null;
      for (let job; (job = next());) await job();
    })().catch(e => console.error('[work]', e)).finally(() => { running = null; });
  }
  async function idle() { while (running) await running; }

  async function plan(a) {
    try {
      store.update(a.id, {progress: '가사 작성기를 준비하고 있어요…', error: null});
      await engines.ensure('writer');
      const p = await Planner.plan({concept: a.concept, count: a.trackCount, voiceId: a.voiceId, theme: a.theme, subgenreId: a.subgenreId}, {engine: llm, onStatus: (s, progress) => store.update(a.id, {progress})});
      const tracks = p.tracks.map(t => ({id: 't' + t.no, ...t, durationSec: Planner.briefOf(t, a).durationSec, lyrics: {status: a.auto ? 'queued' : 'none'}, draft: null, takes: [], pick: null}));
      store.update(a.id, {status: 'planned', progress: null, title: p.title, speaker: p.speaker, narrative: p.narrative, tracks, generator: p.generator});
      store.place(a.id);
    } catch (e) {
      console.error('[plan]', a.id, e.kind || '', e.message);
      store.update(a.id, {status: 'failed', progress: null, error: planError(e)});
    }
  }

  async function write(a, t) {
    t.lyrics = {status: 'writing', progress: '가사 작성기를 준비하고 있어요…'}; save(a);
    try {
      await engines.ensure('writer');
      const brief = Planner.briefOf(t, a), others = a.tracks.filter(x => x !== t && x.draft);
      const hooks = others.map(x => x.draft.generator?.raw?.slots?.A).concat(t.draft?.generator?.raw?.slots?.A).filter(Boolean); // 다시 쓸 때는 지난 후렴도 피한다
      const d = await Writer.draft(brief, {engine: llm, theme: a.theme, avoid: {titles: [], hooks}, onStatus: (s, text) => { if (text) { t.lyrics.progress = text; save(a); } }});
      if (t.draft) t.previous = t.draft;
      t.draft = {version: Math.max(versionOf(t), t.previous?.version || 0) + 1, by: 'ai', brief, lyrics: d.lyrics, styles: d.styles, human: d.human, generator: d.generator};
      t.durationSec = brief.durationSec; // 구조가 바뀌면 길이도 바뀐다
      t.lyrics = {status: 'done'};
      if (a.auto) fill(t);
    } catch (e) {
      console.error('[lyrics]', a.id, t.id, e.kind || '', e.message);
      t.lyrics = {status: 'failed', error: lyricError(e)};
    }
    save(a);
  }

  const current = t => (t.takes || []).filter(k => k.version === versionOf(t));
  const addTake = t => { const n = Math.max(0, ...t.takes.map(k => k.n)) + 1; t.takes.push({id: `${t.id}-${n}`, n, version: versionOf(t), status: 'queued', file: null, error: null}); };
  const fill = t => { t.takes = t.takes.filter(k => k.status !== 'failed'); while (current(t).length < TAKES) addTake(t); };

  async function ace(url, opts, ms) {
    const r = await musicFetch(url, {...opts, signal: AbortSignal.timeout(ms)});
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return r;
  }
  async function take(a, t, k) {
    k.status = 'running'; k.progress = null; k.error = null; save(a);
    const started = Date.now();
    try {
      // 만들기로 한 뒤에 가사를 고쳤으면 고친 가사로 만든다.
      k.version = versionOf(t);
      const payload = Ace.buildPayload(t.draft), title = t.title;
      await engines.ensure('music');
      const sent = await (await ace(Ace.BASE + '/release_task', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(payload)}, 30000)).json();
      k.taskId = sent?.data?.task_id;
      if (!k.taskId) throw new Error(sent?.error || '접수 번호가 없어요');
      let st = {taskId: k.taskId, status: 'queued'}, misses = 0;
      while (!['succeeded', 'failed', 'lost'].includes(st.status)) {
        if (Date.now() - started > takeMs) throw new Error('너무 오래 걸려 멈췄어요');
        await new Promise(r => setTimeout(r, pollMs));
        let response;
        try { const r = await musicFetch(Ace.BASE + '/query_result', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({task_id_list: [k.taskId]}), signal: AbortSignal.timeout(10000)}); response = {httpStatus: r.status, body: await r.json()}; }
        catch { response = {networkError: true}; }
        const q = Ace.interpretQuery(st, response, {now: Date.now()});
        if (q.net) { if (++misses >= 10) throw Object.assign(new Error('음악 엔진과 연결이 끊겼어요'), {kind: 'engine-lost'}); continue; }
        misses = 0; st = {...st, ...q.patch, status: q.status};
        if (st.lastProgress !== k.progress) { k.progress = st.lastProgress; save(a); }
      }
      if (st.status === 'lost') throw Object.assign(new Error('음악 엔진이 작업을 잃어버렸어요'), {kind: 'engine-lost'});
      if (st.status !== 'succeeded') throw Object.assign(new Error(st.error?.message || '음악 엔진이 작업을 잃어버렸어요'), {kind: 'engine'});
      const wav = Buffer.from(await (await ace(st.result.url, {}, 120000)).arrayBuffer());
      if (wav.length < 1000) throw new Error('노래 파일이 비어 있어요');
      const file = `${String(t.no).padStart(2, '0')} ${safeName(title)} (${k.n}).wav`, full = path.join(store.dirOf(a.id), file);
      fs.writeFileSync(full + '.tmp', wav); fs.renameSync(full + '.tmp', full);
      Object.assign(k, {status: 'done', progress: null, file, seed: st.result.seed, seconds: Math.round((Date.now() - started) / 1000), finishedAt: Date.now()});
      if (!t.pick) t.pick = k.id;
    } catch (e) {
      console.error('[take]', a.id, k.id, e.kind || '', e.message);
      // 엔진이 도중에 꺼지면(메모리 부족 등) 두 번까지 처음부터 다시 만든다. 다음 차례에 engines.ensure가 엔진을 다시 켠다.
      if (e.kind === 'engine-lost' && (k.retries || 0) < RETRIES) Object.assign(k, {status: 'queued', progress: null, taskId: null, retries: (k.retries || 0) + 1});
      else Object.assign(k, {status: 'failed', progress: null, error: takeError(e)});
    }
    save(a);
  }

  const busy = t => ['queued', 'writing'].includes(t.lyrics?.status);
  const done = a => { save(a); kick(); };
  function writeAll(a) {
    const left = a.tracks.filter(t => !t.draft && !busy(t));
    if (!left.length) throw user('가사를 쓸 곡이 남아 있지 않아요.');
    for (const t of left) t.lyrics = {status: 'queued'};
    done(a);
  }
  function rewrite(a, t) {
    if (busy(t)) throw user('이 곡은 이미 가사를 쓰는 중이에요.');
    t.lyrics = {status: 'queued'}; done(a);
  }
  function undo(a, t) {
    if (busy(t)) throw user('가사를 다 쓴 뒤에 되돌릴 수 있어요.');
    if (!t.previous) throw user('되돌릴 가사가 없어요.');
    [t.draft, t.previous] = [t.previous, t.draft]; t.lyrics = {status: 'done'}; save(a);
  }
  function generateAll(a) {
    const ready = a.tracks.filter(t => t.draft && !busy(t));
    if (!ready.length) throw user('먼저 가사를 써 주세요.');
    for (const t of ready) fill(t);
    if (!a.tracks.some(t => t.takes.some(k => k.status === 'queued'))) throw user('모든 곡에 두 버전이 이미 있어요.');
    done(a);
  }
  function another(a, t) {
    if (!t.draft || busy(t)) throw user('먼저 이 곡의 가사를 써 주세요.');
    addTake(t); done(a);
  }
  function pick(a, t, takeId) {
    const k = t.takes.find(x => x.id === takeId && x.status === 'done');
    if (!k) throw user('완성된 버전만 고를 수 있어요.');
    t.pick = k.id; save(a);
  }
  // 보류한 곡은 앨범에 남아 있지만 완성본과 턴테이블에서는 빠진다.
  function shelve(a, t, on) {
    if (typeof on !== 'boolean') throw user('보류 여부를 알 수 없어요.');
    if (on && a.tracks.filter(x => !x.hold).length < 2) throw user('앨범에는 한 곡 이상 있어야 해요.');
    if (on) t.hold = true; else delete t.hold;
    save(a);
  }
  // 기다리는 일만 지운다. 지금 만들고 있는 하나는 끝까지 한다.
  function stop(a) {
    a.auto = false;
    for (const t of a.tracks) {
      if (t.lyrics.status === 'queued') t.lyrics = {status: t.draft ? 'done' : 'none'};
      t.takes = t.takes.filter(k => k.status !== 'queued');
    }
    save(a);
  }
  // 화면에서는 [Verse 1]처럼 구간 이름만 보여 준다. 저장할 때 연주 지시가 붙은 원래 태그 줄로 되돌린다.
  async function edit(a, t, b) {
    if (busy(t)) throw user('가사를 다 쓴 뒤에 고칠 수 있어요.');
    const str = (v, max, name) => { if (typeof v !== 'string' || !v.trim()) throw user(`${name} 비어 있어요.`); if (v.length > max) throw user(`${name} 너무 길어요.`); return v.trim(); };
    const patch = {};
    if (b.title !== undefined) patch.title = str(b.title, 60, '제목이');
    if (b.story !== undefined) patch.story = str(b.story, 1000, '이야기가');
    if (b.heart !== undefined) patch.heart = str(b.heart, 300, '하고 싶은 말이');
    let draft = null;
    if (b.lyrics !== undefined) {
      if (!t.draft) throw user('먼저 가사를 써 주세요.');
      const heads = new Map(t.draft.brief.sections.map(s => [s.tag, `[${s.tag} · ${s.bars} bars: ${s.cue}]`]));
      const lyrics = str(b.lyrics, 5000, '가사가').split(/\r?\n/).map(l => { const m = /^\s*\[\s*([^\]·]+?)\s*(?:·[^\]]*)?\]\s*$/.exec(l); return m && heads.has(m[1]) ? heads.get(m[1]) : l.trimEnd(); }).join('\n');
      if (lyrics !== t.draft.lyrics) {
        await DT.load();
        const c = Gen.checkDraft(t.draft.brief, {lyrics, styles: t.draft.styles, human: t.draft.human}, count);
        if (!c.ok) throw user(c.blocks[0].message);
        draft = {...t.draft, version: Math.max(versionOf(t), t.previous?.version || 0) + 1, by: 'user', lyrics};
      }
    }
    Object.assign(t, patch);
    if (draft) { t.previous = t.draft; t.draft = draft; }
    save(a);
  }
  return {kick, idle, hold, held, writeAll, rewrite, undo, generateAll, another, pick, shelve, stop, edit};
}
module.exports = {createWork, TAKES};
