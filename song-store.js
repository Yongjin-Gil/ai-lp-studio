'use strict';
// songdesk.2 store: songs, immutable revisions, one edit buffer, takes, tab coordination (03 §상태, 이벤트, 저장 시점).
// Browser dependencies (storage, locks, clock, random) are injected so two stores can share them in tests.
const SongStore = (() => {
  const KEY = 'songdesk.2', V1_KEY = 'songdesk.1';
  const SPACE_WARN_CHARS = 4 * 1024 * 1024;
  const IN_PROGRESS = ['submitting', 'queued', 'running', 'paused', 'unknown'];
  const NEXT = { // 03 전이표 (same-state field updates are always allowed)
    submitting: ['queued', 'failed', 'unknown'],
    queued: ['running', 'succeeded', 'failed', 'lost', 'paused'],
    running: ['succeeded', 'failed', 'lost', 'paused'],
    paused: ['queued', 'running', 'succeeded', 'failed', 'lost', 'abandoned'],
    unknown: ['abandoned'],
    lost: ['queued', 'running', 'succeeded', 'failed'],
    succeeded: [], failed: [], abandoned: [],
  };
  const V1_STORIES = ['답장을 기다리다 마음을 거두는 밤', '막차를 놓친 두 사람이 가까워지는 순간', '떠난 집을 다시 찾아가는 오후'];
  const V1_DEFAULT_TITLE = '곡 초안';
  const FIELDS = ['title', 'lyrics', 'styles', 'human'];
  const clone = v => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
  const err = (kind, message) => Object.assign(new Error(message || kind), {kind});
  const SB = () => (typeof SongBrief !== 'undefined' ? SongBrief : require('./song-brief.js'));

  function emptyDoc() {
    return {
      schemaVersion: 2,
      selection: {genreId: null, subgenreId: null, conceptId: null, country: null},
      storyInput: {story: '', lyricsLanguage: 'ko', voiceId: 'male', deliveryId: null, deliveryTouched: false, advanced: null},
      currentSongId: null, songs: {}, revisions: {}, editBuffer: null, takes: {}, migratedFromV1: false, savedAt: 0,
    };
  }

  function bpmNumbers(text) { return [...new Set([...String(text || '').matchAll(/(\d{2,3})\s*BPM/gi)].map(m => Number(m[1])))]; }

  // songdesk.1 → {doc changes}. Pure: returns what to add, never touches storage.
  function convertV1(v1, ids, now) {
    const str = k => (typeof v1[k] === 'string' ? v1[k] : '');
    let story = str('story');
    if (!('language' in v1) && /^[012]$/.test(story)) story = V1_STORIES[Number(story)];
    const lang = {English: 'en', Korean: 'ko', Japanese: 'ja'}[v1.language] || 'en';
    const title = str('title').trim() === V1_DEFAULT_TITLE ? '' : str('title');
    const storyInput = {story, lyricsLanguage: lang, voiceId: str('voice') || 'male', deliveryId: null, deliveryTouched: false, advanced: null};
    const has = [title, str('lyrics'), str('styles'), str('human')].some(t => t.trim() !== '');
    if (!has) return {storyInput};
    const nums = bpmNumbers(str('styles') + '\n' + str('human'));
    const brief = {
      schemaVersion: 1, genreId: null, subgenreId: null, conceptId: null, story, lyricsLanguage: lang, voiceId: str('voice') || 'male', deliveryId: null,
      bpm: nums.length === 1 ? nums[0] : null, timeSignature: null, keyScale: null, durationMode: 'manual', durationSec: 180,
      totalBars: null, sections: null, slotSyllables: null, finalVariation: null, text: null, checkWords: [], strip: null, textureIndex: null, country: null,
      legacy: {country: str('country') || null, concept: str('concept') || null, resultlink: str('resultlink') || null},
    };
    const songId = ids('s'), revId = ids('r');
    return {
      storyInput,
      song: {id: songId, createdAt: now, updatedAt: now, currentRevisionId: revId, nextRevisionN: 2, nextTakeN: 1},
      revision: {id: revId, songId, n: 1, parentId: null, kind: 'imported', brief, title, lyrics: str('lyrics'), styles: str('styles'), human: str('human'), trimmed: [], warnings: [], generator: null, createdAt: now},
    };
  }

  async function open({storage, locks, tabId, now = () => Date.now(), random = Math.random, onChange} = {}) {
    const locksOk = !!(locks && typeof locks.request === 'function');
    const status = {locks: locksOk, unsaved: false, spaceWarning: false, readOnly: true};
    const ids = prefix => `${prefix}-${now().toString(36)}${Math.floor(random() * 36 ** 4).toString(36).padStart(4, '0')}`;
    tabId = tabId || ids('tab');
    let memory = null;           // last known doc (also the fallback when storage is unusable)
    let edit = null;             // {release, lost} while this tab holds the `edit` lock
    let pending = null;          // typed but not yet persisted buffer fields
    const listeners = new Set(onChange ? [onChange] : []);
    const emit = e => listeners.forEach(f => f(e));

    // Unsaved typing (`pending`) lives only in this tab. Lay it over the stored buffer on every read so a failed
    // save never falls back to the older stored text, and so the next successful write (any transact) carries it
    // once — on top of the freshly read document, never by writing an old whole document over other tabs' changes.
    function overlay(doc) {
      if (!pending || !doc.revisions[pending.baseRevisionId]) return doc;
      const b = doc.editBuffer;
      if (b && (b.ownerTabId !== tabId || b.baseRevisionId !== pending.baseRevisionId)) return doc;
      doc.editBuffer = {...(b || {}), ...clone(pending), ownerTabId: tabId};
      return doc;
    }

    function read() {
      let raw = null;
      try { raw = storage.getItem(KEY); } catch { /* storage unreadable */ }
      if (raw) { try { memory = JSON.parse(raw); } catch { /* keep memory */ } }
      if (!memory) memory = emptyDoc();
      return overlay(clone(memory));
    }
    // Drop `pending` only if nothing new was typed while the save was in flight.
    // newBase: the buffer was re-opened on a new version, so later typing (full buffer fields) moves onto it.
    const settle = (res, typed, newBase = null) => {
      if (!res.saved || !pending) return;
      if (pending === typed) pending = null;
      else if (newBase && pending.baseRevisionId !== newBase) pending = {...pending, baseRevisionId: newBase};
    };

    function write(doc) {
      doc.savedAt = now();
      const text = JSON.stringify(doc);
      try {
        storage.setItem(KEY, text);
      } catch (e) {
        status.unsaved = true;
        return false;
      }
      memory = doc;
      status.unsaved = false;
      status.spaceWarning = text.length > SPACE_WARN_CHARS;
      return true;
    }

    // One exclusive `songdesk.2` lock per change: re-read → fn → write. fn must not do network I/O.
    // fn may return {abort: true, value} to skip writing. Returns {saved, value}.
    async function transact(fn) {
      const body = async () => {
        const doc = read();
        const out = (await fn(doc)) || {};
        if (out.abort) return {saved: false, aborted: true, value: out.value};
        const saved = write(doc);
        if (!saved && out.memoryOnFail !== false) memory = doc; // keep working in memory (03 기능이 없을 때)
        return {saved, value: out.value};
      };
      const res = locksOk ? await locks.request(KEY, {}, body) : await body();
      emit({type: 'change', saved: res.saved});
      return res;
    }

    function revisionOf(doc, id) { const r = doc.revisions[id]; if (!r) throw err('no-revision', id); return r; }

    function newRevision(doc, {kind, parentId = null, brief, title = '', lyrics = '', styles = '', human = '', trimmed = [], warnings = [], generator = null, songId}, {setCurrent = true} = {}) {
      let sid = songId || doc.currentSongId;
      if (!sid || !doc.songs[sid]) {
        sid = ids('s');
        doc.songs[sid] = {id: sid, createdAt: now(), updatedAt: now(), currentRevisionId: null, nextRevisionN: 1, nextTakeN: 1};
        doc.currentSongId = sid;
      }
      const song = doc.songs[sid];
      const id = ids('r');
      doc.revisions[id] = {id, songId: sid, n: song.nextRevisionN++, parentId, kind, brief: clone(brief), title, lyrics, styles, human,
        trimmed: clone(trimmed), warnings: clone(warnings), generator: clone(generator), createdAt: now()};
      song.updatedAt = now();
      if (setCurrent) song.currentRevisionId = id;
      return doc.revisions[id];
    }

    function bufferDiffers(doc, buf) {
      const base = doc.revisions[buf.baseRevisionId];
      if (!base) return false;
      return FIELDS.some(k => (buf[k] ?? '') !== (base[k] ?? '')) || Object.keys(buf.briefPatch || {}).length > 0;
    }

    function commitInto(doc, buf, {setCurrent = true} = {}) {
      const base = revisionOf(doc, buf.baseRevisionId);
      if (!bufferDiffers(doc, buf)) return base.id;
      const brief = Object.keys(buf.briefPatch || {}).length ? SB().applyBriefPatch(base.brief, buf.briefPatch) : base.brief;
      const r = newRevision(doc, {kind: 'edit', parentId: base.id, brief, songId: base.songId,
        title: buf.title, lyrics: buf.lyrics, styles: buf.styles, human: buf.human, trimmed: [], warnings: []}, {setCurrent});
      return r.id;
    }

    async function migrateV1() {
      const has2 = (() => { try { return storage.getItem(KEY) !== null; } catch { return false; } })();
      if (has2) return {migrated: false, reason: 'v2-exists'};
      let v1;
      try { v1 = JSON.parse(storage.getItem(V1_KEY)); } catch { v1 = null; }
      if (!v1 || typeof v1 !== 'object') return {migrated: false, reason: 'no-v1'};
      const res = await transact(doc => {
        if (doc.migratedFromV1) return {abort: true};
        const c = convertV1(v1, ids, now());
        doc.storyInput = c.storyInput;
        if (c.song) {
          doc.songs[c.song.id] = c.song; doc.revisions[c.revision.id] = c.revision; doc.currentSongId = c.song.id;
        }
        doc.migratedFromV1 = true;
        return {value: c.revision?.id || null};
      });
      if (!res.saved) { memory.migratedFromV1 = false; return {migrated: false, reason: 'unsaved', revisionId: res.value}; }
      return {migrated: true, revisionId: res.value};
    }

    // ---- edit lock (one per app) ----
    function onEditLost() {
      edit = null; status.readOnly = true;
      const typed = pending; pending = null;
      if (!typed) { emit({type: 'edit-lost', savedRevision: null}); return Promise.resolve(null); }
      return transact(doc => {
        const base = doc.revisions[typed.baseRevisionId];
        if (!base || !bufferDiffers(doc, typed)) return {abort: true, value: null};
        const id = commitInto(doc, typed, {setCurrent: false});
        return {value: doc.revisions[id]};
      }).then(res => { emit({type: 'edit-lost', savedRevision: res.value}); return res.value; });
    }

    async function holdEdit({steal = false} = {}) {
      if (edit) return true;
      if (!locksOk) { status.readOnly = false; return true; } // no locks: editing works, generation is blocked elsewhere
      let release;
      const gotIt = await new Promise(resolveGot => {
        const req = locks.request('edit', steal ? {steal: true} : {ifAvailable: true}, lock => {
          if (!lock) { resolveGot(false); return null; }
          resolveGot(true);
          return new Promise(r => { release = r; });
        });
        req.catch(e => { if (e && e.name === 'AbortError') onEditLost(); });
      });
      if (!gotIt) { status.readOnly = true; return false; }
      edit = {release};
      status.readOnly = false;
      if (steal) {
        // ① commit the stored buffer if it differs from its base ② make this tab the buffer owner
        await transact(doc => {
          if (!doc.editBuffer) return {abort: true};
          const id = commitInto(doc, doc.editBuffer);
          const r = doc.revisions[id];
          doc.editBuffer = {ownerTabId: tabId, baseRevisionId: id, title: r.title, lyrics: r.lyrics, styles: r.styles, human: r.human, briefPatch: {}, updatedAt: now()};
          return {};
        });
      }
      return true;
    }

    function releaseEdit() { if (edit) { edit.release(); edit = null; } status.readOnly = true; }
    const ownsEdit = () => !!edit || !locksOk;

    // Open revisionId for editing: reuse a stored buffer for the same base (e.g. after reload), else start a fresh one.
    async function openBuffer(revisionId) {
      if (!ownsEdit()) throw err('not-edit-owner');
      const res = await transact(doc => {
        const rev = revisionOf(doc, revisionId);
        const buf = doc.editBuffer;
        if (buf && buf.baseRevisionId === revisionId) {
          buf.ownerTabId = tabId;
        } else {
          if (buf && doc.revisions[buf.baseRevisionId]) commitInto(doc, buf);
          doc.editBuffer = {ownerTabId: tabId, baseRevisionId: rev.id, title: rev.title, lyrics: rev.lyrics, styles: rev.styles, human: rev.human, briefPatch: {}, updatedAt: now()};
        }
        return {value: clone(doc.editBuffer)};
      });
      // Saved: the typed fields are in storage now. Not saved: keep them only for the same base (re-render).
      if (res.saved || !pending || pending.baseRevisionId !== revisionId) pending = null;
      return res.value;
    }

    // Typing: remember fields in memory (the UI persists after 400 ms with setBuffer()).
    // {replacePatch: true} sets briefPatch exactly (so a key can be removed); otherwise it is merged.
    function typeBuffer(fields, {replacePatch = false} = {}) {
      if (!ownsEdit()) throw err('not-edit-owner');
      const base = pending || clone(memory.editBuffer);
      if (!base) throw err('no-buffer');
      pending = {...base, ...fields, briefPatch: replacePatch ? {...(fields.briefPatch || {})} : {...(base.briefPatch || {}), ...(fields.briefPatch || {})}};
      return clone(pending);
    }

    async function setBuffer(fields = {}) {
      if (!ownsEdit()) throw err('not-edit-owner');
      if (Object.keys(fields).length) typeBuffer(fields);
      const typed = pending;
      const res = await transact(doc => {
        if (doc.editBuffer && doc.editBuffer.ownerTabId !== tabId) return {abort: true, value: 'not-owner'};
        doc.editBuffer = {...(doc.editBuffer || {}), ...(typed || {}), ownerTabId: tabId, updatedAt: now()};
        return {};
      });
      if (res.aborted) throw err('not-edit-owner');
      settle(res, typed);
      return res.saved;
    }

    // Commit the buffer: a new `edit` revision when anything differs, else drop the buffer. Returns the revision id.
    async function commitBuffer({keepOpen = false} = {}) {
      if (!ownsEdit()) throw err('not-edit-owner');
      const typed = pending;
      const res = await transact(doc => {
        const buf = typed ? {...(doc.editBuffer || {}), ...typed} : doc.editBuffer;
        if (!buf) return {abort: true, value: null};
        if (doc.editBuffer && doc.editBuffer.ownerTabId !== tabId) return {abort: true, value: 'not-owner'};
        const id = commitInto(doc, buf);
        const r = doc.revisions[id];
        doc.editBuffer = keepOpen ? {ownerTabId: tabId, baseRevisionId: id, title: r.title, lyrics: r.lyrics, styles: r.styles, human: r.human, briefPatch: {}, updatedAt: now()} : null;
        return {value: id};
      });
      if (res.value === 'not-owner') throw err('not-edit-owner');
      settle(res, typed, keepOpen ? res.value : null);
      return res.value;
    }

    async function addRevision(fields) {
      const res = await transact(doc => ({value: newRevision(doc, fields).id}));
      return res.value;
    }

    // ---- takes (data only; network and the submit lock live in ace-client.js) ----
    function inProgressTake(doc, revisionId) {
      return Object.values(doc.takes).find(t => t.revisionId === revisionId && IN_PROGRESS.includes(t.status)) || null;
    }

    // Inside one transact: (optionally abandon `replaceTakeId`) and reserve a submitting take for revisionId.
    function reserveInto(doc, {revisionId, payload, ditTokens, replaceTakeId = null, takeId = null}) {
      const rev = revisionOf(doc, revisionId);
      if (replaceTakeId) {
        const old = doc.takes[replaceTakeId];
        if (!old || !['unknown', 'paused'].includes(old.status)) throw err('bad-replace', replaceTakeId);
        old.status = 'abandoned'; old.abandonedAt = now();
      }
      const busy = inProgressTake(doc, revisionId);
      if (busy) return {existing: busy.id};
      const song = doc.songs[rev.songId];
      const id = takeId || ids('t');
      doc.takes[id] = {id, songId: rev.songId, revisionId, n: song.nextTakeN++, status: 'submitting', ownerTabId: tabId,
        payload: clone(payload), ditTokens, submittedAt: now(), taskId: null, queuePositionAtSubmit: null, lastCheckedAt: 0,
        netFailures: 0, emptyResults: 0, lastProgress: null, progressChangedAt: 0, result: null, error: null,
        debug: {lastProgressText: ''}, finishedAt: null, abandonedAt: null};
      return {takeId: id};
    }

    async function reserveTake(args) {
      return (await transact(doc => {
        const out = reserveInto(doc, args);
        return out.existing ? {abort: true, value: out} : {value: out, memoryOnFail: false};
      }));
    }

    // Q3 5-1–5-5 in one transact. fromBuffer: check edit ownership and commit the buffer (kept open on R);
    // otherwise use the stored immutable revisionId. build(rev) → {payload, ditTokens} (pure; may throw to abort).
    async function submitReserve({fromBuffer = false, revisionId = null, takeId, replaceTakeId = null, build}) {
      const typed = fromBuffer ? pending : null;
      const res = await transact(doc => {
        let rid = revisionId;
        if (fromBuffer) {
          if (!ownsEdit() || (doc.editBuffer && doc.editBuffer.ownerTabId !== tabId)) return {abort: true, value: {notOwner: true}};
          const buf = typed ? {...(doc.editBuffer || {}), ...typed} : doc.editBuffer;
          if (buf) {
            rid = commitInto(doc, buf);
            const r = doc.revisions[rid];
            doc.editBuffer = {ownerTabId: tabId, baseRevisionId: rid, title: r.title, lyrics: r.lyrics, styles: r.styles, human: r.human, briefPatch: {}, updatedAt: now()};
          }
        }
        const rev = revisionOf(doc, rid);
        const busy = inProgressTake(doc, rid);
        if (busy && !replaceTakeId) return {value: {revisionId: rid, existing: busy.id}, memoryOnFail: false};
        const {payload, ditTokens} = build(clone(rev));
        const out = reserveInto(doc, {revisionId: rid, payload, ditTokens, replaceTakeId, takeId});
        return {value: {revisionId: rid, ...out}, memoryOnFail: false};
      });
      if (fromBuffer) settle(res, typed, res.value && res.value.revisionId);
      return res;
    }

    function canMove(from, to) { return from === to || (NEXT[from] || []).includes(to); }

    async function updateTake(takeId, patch) {
      return (await transact(doc => {
        const t = doc.takes[takeId];
        if (!t) return {abort: true, value: {ignored: 'no-take'}};
        if (patch.status && !canMove(t.status, patch.status)) return {abort: true, value: {ignored: `${t.status}→${patch.status}`}};
        Object.assign(t, clone(patch));
        return {value: clone(t)};
      }));
    }

    function takesForRevision(revisionId) {
      return Object.values(read().takes).filter(t => t.revisionId === revisionId).sort((a, b) => a.n - b.n);
    }

    read();
    return {
      tabId, status, read, transact, migrateV1, holdEdit, releaseEdit, ownsEdit, openBuffer, typeBuffer, setBuffer, commitBuffer,
      addRevision, reserveTake, reserveInto, submitReserve, updateTake, takesForRevision, inProgressTake, canMove,
      subscribe: f => { listeners.add(f); return () => listeners.delete(f); },
      pending: () => clone(pending),
    };
  }

  return {KEY, V1_KEY, IN_PROGRESS, NEXT, V1_STORIES, open, convertV1, bpmNumbers, emptyDoc};
})();
if (typeof module !== 'undefined') module.exports = SongStore;
