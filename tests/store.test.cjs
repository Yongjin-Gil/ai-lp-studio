'use strict';
// A-07, A-15, A-16, A-24 (store / edit-ownership part) · two stores share one storage and one lock manager.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const SongStore = require('../song-store.js');
const {FakeLockManager, FakeStorage, tick} = require('./helpers/fakes.cjs');
const band = require('./fixtures/reference/indie-band--band-lift.json');
const intimate = require('./fixtures/reference/indie-band--intimate.json');
const Catalog = require('../genre-catalog.js');
const SB = require('../song-brief.js');
const v1 = name => JSON.stringify(require(`./fixtures/${name}`));

function world(init = {}) {
  const storage = new FakeStorage(init), locks = new FakeLockManager();
  let t = 1000, r = 0;
  const now = () => (t += 7);
  const random = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
  const tab = id => SongStore.open({storage, locks: locks.client(id), tabId: `tab-${id}`, now, random});
  return {storage, locks, tab};
}
const v1Fields = {kind: 'ai', brief: band.brief, title: band.expected.title, lyrics: band.expected.lyrics, styles: band.expected.styles, human: band.expected.human, generator: {model: 'test', raw: band.raw}};
const editLine = lyrics => lyrics.replace(band.edit.from, band.edit.to);

test('fake lock manager: ifAvailable really fails while held, exclusive requests queue, steal aborts the holder', async () => {
  const m = new FakeLockManager(), a = m.client('a'), b = m.client('b');
  let releaseA;
  const held = a.request('x', {}, () => new Promise(r => { releaseA = r; }));
  await tick();
  assert.equal(await b.request('x', {ifAvailable: true}, l => l), null);
  const order = [];
  const queued = b.request('x', {}, () => { order.push('b'); return 'b-done'; });
  await tick(); assert.deepEqual(order, []);
  releaseA('a-done');
  assert.equal(await held, 'a-done');
  assert.equal(await queued, 'b-done');
  const long = a.request('y', {}, () => new Promise(() => {}));
  await tick();
  const stolen = b.request('y', {steal: true}, () => 'mine');
  await assert.rejects(long, e => e.name === 'AbortError');
  assert.equal(await stolen, 'mine');
});

test('A-07 one-line edit → v2 (edit, parent v1); unchanged commit makes no version', async () => {
  const w = world(), A = await w.tab('A');
  const v1id = await A.addRevision(v1Fields);
  assert.equal(await A.holdEdit(), true);
  await A.openBuffer(v1id);
  await A.setBuffer({lyrics: editLine(band.expected.lyrics)});
  const v2id = await A.commitBuffer();
  const doc = A.read(), v2 = doc.revisions[v2id];
  assert.notEqual(v2id, v1id);
  assert.deepEqual([v2.kind, v2.parentId, v2.n], ['edit', v1id, 2]);
  assert.deepEqual(v2.brief, band.brief);
  assert.equal(v2.lyrics.split('\n')[8], band.edit.to);
  assert.equal(doc.songs[doc.currentSongId].currentRevisionId, v2id);
  assert.equal(doc.editBuffer, null);
  assert.equal(doc.revisions[v1id].lyrics, band.expected.lyrics, 'v1 is immutable');
  await A.openBuffer(v2id);
  assert.equal(await A.commitBuffer(), v2id);
  assert.equal(Object.keys(A.read().revisions).length, 2);
  assert.equal(A.read().editBuffer, null);
});

test('A-07 Q1: concept change then a new AI draft → v3; v2 keeps its own brief', async () => {
  const w = world(), A = await w.tab('A');
  const v1id = await A.addRevision(v1Fields);
  await A.holdEdit(); await A.openBuffer(v1id);
  await A.setBuffer({lyrics: editLine(band.expected.lyrics)});
  const v2id = await A.commitBuffer();
  await A.transact(doc => { doc.selection.conceptId = 'intimate'; return {}; });
  const ib = SB.buildBrief(intimate.selection, intimate.storyInput, Catalog.resolve('indie-band', 'intimate'));
  const v3id = await A.addRevision({kind: 'ai', brief: ib, title: 'x', lyrics: 'y', styles: 'z', human: 'h'});
  const doc = A.read();
  assert.equal(doc.revisions[v3id].n, 3);
  assert.equal(doc.songs[doc.currentSongId].currentRevisionId, v3id);
  assert.equal(doc.revisions[v2id].brief.conceptId, 'band-lift');
  assert.equal(doc.revisions[v3id].brief.conceptId, 'intimate');
  assert.equal(Object.keys(doc.songs).length, 1);
});

test('A-07 reload restores the stored buffer and moves ownership to the new tab', async () => {
  const w = world(), A = await w.tab('A');
  const v1id = await A.addRevision(v1Fields);
  await A.holdEdit(); await A.openBuffer(v1id);
  await A.setBuffer({title: '손에 익은 문 (2)', lyrics: editLine(band.expected.lyrics)});
  w.locks.kill('A'); // reload: the old page and its locks are gone
  const A2 = await w.tab('A2');
  assert.equal(await A2.holdEdit(), true);
  const buf = await A2.openBuffer(v1id);
  assert.equal(buf.title, '손에 익은 문 (2)');
  assert.equal(buf.lyrics, editLine(band.expected.lyrics));
  assert.equal(A2.read().editBuffer.ownerTabId, 'tab-A2');
});

test('A-07 a briefPatch commit stores applyBriefPatch(base brief, patch)', async () => {
  const w = world(), A = await w.tab('A');
  const v1id = await A.addRevision(v1Fields);
  await A.holdEdit(); await A.openBuffer(v1id);
  await A.setBuffer({briefPatch: {bpm: 96}});
  const id = await A.commitBuffer();
  const b = A.read().revisions[id].brief;
  assert.equal(b.bpm, 96);
  assert.equal(b.durationSec, 107);
  assert.equal(b.sections.find(s => s.id === 'finalChorus').startSec, 80.0);
  assert.deepEqual(b, SB.applyBriefPatch(band.brief, {bpm: 96}));
});

test('A-24 (store) steal: stored buffer → committed version, owner B; A keeps its unsaved input as a separate version', async () => {
  const w = world(), A = await w.tab('A'), B = await w.tab('B');
  const v1id = await A.addRevision(v1Fields);
  assert.equal(await A.holdEdit(), true);
  assert.equal(await B.holdEdit(), false, 'second tab is read-only');
  assert.equal(B.status.readOnly, true);
  await A.openBuffer(v1id);
  await A.setBuffer({lyrics: editLine(band.expected.lyrics)});        // saved (400 ms flush happened)
  A.typeBuffer({styles: band.expected.styles + ' Keep it dry.'});    // typed, not yet saved
  const lost = new Promise(r => A.subscribe(e => { if (e.type === 'edit-lost') r(e); }));
  assert.equal(await B.holdEdit({steal: true}), true);
  const ev = await lost;
  await tick();
  const doc = B.read();
  const song = doc.songs[doc.currentSongId];
  const committed = doc.revisions[song.currentRevisionId];
  assert.deepEqual([committed.kind, committed.parentId], ['edit', v1id]);
  assert.equal(committed.lyrics, editLine(band.expected.lyrics));
  assert.equal(committed.styles, band.expected.styles, 'stored buffer only');
  assert.equal(doc.editBuffer.ownerTabId, 'tab-B');
  assert.equal(doc.editBuffer.baseRevisionId, committed.id);
  const aSaved = ev.savedRevision;
  assert.ok(aSaved, 'A unsaved input became a version');
  assert.deepEqual([aSaved.kind, aSaved.parentId], ['edit', v1id]);
  assert.deepEqual([committed.n, aSaved.n].sort(), [2, 3], 'either may be written first; both are kept');
  assert.equal(aSaved.styles, band.expected.styles + ' Keep it dry.');
  assert.equal(song.currentRevisionId, committed.id, 'current version unchanged by A');
  assert.equal(A.status.readOnly, true);
  await assert.rejects(A.setBuffer({title: 'late'}), e => e.kind === 'not-edit-owner');
  assert.equal(Object.keys(doc.revisions).length, 3, 'nothing lost, nothing extra');
});

test('A-24 (store) read-only tab gets editing back once the owner leaves', async () => {
  const w = world(), A = await w.tab('A'), B = await w.tab('B');
  await A.addRevision(v1Fields);
  assert.equal(await A.holdEdit(), true);
  assert.equal(await B.holdEdit(), false);
  A.releaseEdit();
  await tick();
  assert.equal(await B.holdEdit(), true);
  assert.equal(B.status.readOnly, false);
  w.locks.kill('B');
  await tick();
  assert.equal(await A.holdEdit(), true, 'a closed tab frees the lock');
});

test('A-24 (store) steal with nothing unsaved and an unchanged buffer creates no version', async () => {
  const w = world(), A = await w.tab('A'), B = await w.tab('B');
  const v1id = await A.addRevision(v1Fields);
  await A.holdEdit(); await A.openBuffer(v1id);
  const lost = new Promise(r => A.subscribe(e => { if (e.type === 'edit-lost') r(e); }));
  await B.holdEdit({steal: true});
  assert.equal((await lost).savedRevision, null);
  assert.equal(Object.keys(B.read().revisions).length, 1);
  assert.equal(B.read().editBuffer.ownerTabId, 'tab-B');
});

// ---- A-15 migration ----
async function migrate(file) {
  const w = world({'songdesk.1': v1(file)});
  const S = await w.tab('A');
  const res = await S.migrateV1();
  return {w, S, res, doc: S.read()};
}
const onlyRev = doc => Object.values(doc.revisions);

test('A-15 numeric topic without language → example sentence; with language "1" stays "1"', async () => {
  const n = await migrate('songdesk1-numeric.json');
  assert.equal(n.doc.storyInput.story, '막차를 놓친 두 사람이 가까워지는 순간');
  assert.equal(n.doc.storyInput.lyricsLanguage, 'en');
  const s = await migrate('songdesk1-sample.json');
  assert.equal(s.doc.storyInput.story, '1');
  assert.equal(s.doc.storyInput.lyricsLanguage, 'ko');
});

test('A-15 imported revision keeps the text verbatim; brief metas follow the rules', async () => {
  const s = await migrate('songdesk1-sample.json');
  const [r] = onlyRev(s.doc);
  const src = require('./fixtures/songdesk1-sample.json');
  assert.deepEqual([r.kind, r.n, r.parentId, r.title, r.lyrics, r.styles, r.human], ['imported', 1, null, src.title, src.lyrics, src.styles, src.human]);
  assert.deepEqual([r.brief.bpm, r.brief.timeSignature, r.brief.keyScale, r.brief.durationMode, r.brief.durationSec], [92, null, null, 'manual', 180]);
  assert.deepEqual([r.brief.genreId, r.brief.subgenreId, r.brief.conceptId, r.brief.sections, r.brief.text, r.brief.strip], [null, null, null, null, null, null]);
  assert.deepEqual(r.brief.checkWords, []);
  assert.deepEqual(r.brief.legacy, {country: '한국', concept: 'original', resultlink: 'https://suno.com/song/abc'});
  assert.equal(s.doc.migratedFromV1, true);
  const n = await migrate('songdesk1-numeric.json');
  assert.equal(onlyRev(n.doc)[0].brief.bpm, null, 'two different BPM numbers → null');
  assert.equal(onlyRev(n.doc)[0].brief.lyricsLanguage, 'en');
});

test('A-15 empty human stays an empty string; Japanese maps to ja', async () => {
  const e = await migrate('songdesk1-empty-human.json');
  const [r] = onlyRev(e.doc);
  assert.equal(r.human, '');
  assert.equal(r.brief.lyricsLanguage, 'ja');
  assert.equal(r.brief.bpm, 104);
});

test('A-15 all four fields empty → no version, storyInput only', async () => {
  const b = await migrate('songdesk1-blank.json');
  assert.equal(onlyRev(b.doc).length, 0);
  assert.equal(b.doc.currentSongId, null);
  assert.deepEqual([b.doc.storyInput.story, b.doc.storyInput.lyricsLanguage, b.doc.storyInput.voiceId], ['막차를 놓친 밤', 'ko', 'male']);
});

test('A-15 real saved shape (title “곡 초안”, empty bodies, a story) → story step, no version', async () => {
  const d = await migrate('songdesk1-default-title.json');
  assert.equal(onlyRev(d.doc).length, 0);
  assert.equal(d.doc.storyInput.story, '문을 닫는 단골 세탁소에서 마지막 셔츠를 찾는 저녁');
  const withLyrics = SongStore.convertV1({title: '곡 초안', lyrics: 'la', styles: '', human: '', language: 'Korean'}, p => p + '-x', 0);
  assert.equal(withLyrics.revision.title, '', 'the old default title counts as empty');
});

test('A-15 second run imports nothing more and songdesk.1 is kept', async () => {
  const m = await migrate('songdesk1-sample.json');
  const again = await m.w.tab('B');
  assert.deepEqual(await again.migrateV1(), {migrated: false, reason: 'v2-exists'});
  assert.equal(onlyRev(again.read()).length, 1);
  assert.equal(m.w.storage.getItem('songdesk.1'), v1('songdesk1-sample.json'));
});

test('A-15 failed save does not record migratedFromV1; the next open retries', async () => {
  const w = world({'songdesk.1': v1('songdesk1-sample.json')});
  w.storage.failWrites = 1;
  const S = await w.tab('A');
  const res = await S.migrateV1();
  assert.equal(res.migrated, false);
  assert.equal(res.reason, 'unsaved');
  assert.equal(w.storage.getItem('songdesk.2'), null);
  assert.equal(S.read().migratedFromV1, false);
  const S2 = await w.tab('B');
  assert.equal((await S2.migrateV1()).migrated, true);
  assert.equal(JSON.parse(w.storage.getItem('songdesk.2')).migratedFromV1, true);
});

test('A-15 imported: choosing time signature and key makes an edit version with full metas', async () => {
  const s = await migrate('songdesk1-sample.json');
  const [r] = onlyRev(s.doc);
  await s.S.holdEdit(); await s.S.openBuffer(r.id);
  await s.S.setBuffer({briefPatch: {timeSignature: '4/4', keyScale: 'G major'}});
  const id = await s.S.commitBuffer();
  const e = s.S.read().revisions[id];
  assert.deepEqual([e.kind, e.parentId, e.brief.bpm, e.brief.timeSignature, e.brief.keyScale, e.brief.durationSec], ['edit', r.id, 92, '4/4', 'G major', 180]);
  assert.equal(e.lyrics, r.lyrics);
});

// ---- A-16 ----
test('A-16 setItem failure never throws and marks the state unsaved', async () => {
  const w = world(), A = await w.tab('A');
  w.storage.failAll = true;
  const res = await A.transact(doc => { doc.storyInput.story = '저장 안 됨'; return {}; });
  assert.equal(res.saved, false);
  assert.equal(A.status.unsaved, true);
  assert.equal(A.read().storyInput.story, '저장 안 됨', 'keeps working in memory');
  w.storage.failAll = false;
  await A.transact(doc => ({}));
  assert.equal(A.status.unsaved, false);
});

test('A-16 more than 4 MB after a save sets the space warning', async () => {
  const w = world(), A = await w.tab('A');
  await A.transact(doc => { doc.storyInput.story = 'x'.repeat(4 * 1024 * 1024 + 10); return {}; });
  assert.equal(A.status.spaceWarning, true);
  await A.transact(doc => { doc.storyInput.story = ''; return {}; });
  assert.equal(A.status.spaceWarning, false);
});

test('store: a failed take reservation leaves no take in memory or storage', async () => {
  const w = world(), A = await w.tab('A');
  const v1id = await A.addRevision(v1Fields);
  w.storage.failWrites = 1;
  const res = await A.reserveTake({revisionId: v1id, payload: band.payloadV2, ditTokens: 239});
  assert.equal(res.saved, false);
  assert.deepEqual(A.read().takes, {});
  assert.deepEqual(JSON.parse(w.storage.getItem('songdesk.2')).takes, {});
});

// ---- 결함 1: 저장 실패 후 편집본 보존 ----
test('결함1 v1 저장됨 → 편집 → quota 실패 → read 두 번에도 편집 유지 → 복구 후 한 번만 반영, 새 스토어로 열어도 같음', async () => {
  const w = world(), A = await w.tab('A');
  const v1id = await A.addRevision(v1Fields);
  await A.holdEdit(); await A.openBuffer(v1id);
  const edited = editLine(band.expected.lyrics);
  w.storage.failAll = true;
  assert.equal(await A.setBuffer({lyrics: edited}), false);
  assert.equal(A.status.unsaved, true);
  assert.equal(A.read().editBuffer.lyrics, edited, '첫 read');
  assert.equal(A.read().editBuffer.lyrics, edited, '두 번째 read');
  assert.equal(JSON.parse(w.storage.getItem('songdesk.2')).editBuffer.lyrics, band.expected.lyrics, '영속본은 아직 옛 내용');
  // 화면을 다시 그릴 때(openBuffer) 미저장 편집을 버리지 않는다
  assert.equal((await A.openBuffer(v1id)).lyrics, edited);
  assert.equal(A.read().editBuffer.lyrics, edited);
  // 저장 복구 사이에 다른 탭이 버전을 더한다 → 오래된 문서로 덮지 않음
  w.storage.failAll = false;
  const B = await w.tab('B');
  const otherId = await B.addRevision({...v1Fields, title: '다른 탭'});
  assert.equal(await A.setBuffer(), true);
  assert.equal(A.status.unsaved, false);
  assert.equal(A.pending(), null);
  const C = await w.tab('C'), doc = C.read();
  assert.equal(doc.editBuffer.lyrics, edited);
  assert.ok(doc.revisions[otherId], '다른 탭의 버전 보존');
  assert.equal(Object.keys(doc.revisions).length, 2, '편집은 버퍼에 한 번만 (버전 중복 없음)');
  const v2 = await A.commitBuffer();
  assert.equal(C.read().revisions[v2].lyrics, edited);
});

test('결함1 저장 대기 중 추가 타이핑 보존: 앞선 저장 완료가 새 pending을 지우지 않음', async () => {
  const w = world(), A = await w.tab('A'), B = await w.tab('B');
  const v1id = await A.addRevision(v1Fields);
  await A.holdEdit(); await A.openBuffer(v1id);
  let open;
  const gate = new Promise(r => { open = r; });
  const blocker = B.transact(async () => { await gate; return {abort: true}; });
  await tick();
  A.typeBuffer({title: '첫 입력'});
  const saving = A.setBuffer();
  await tick();
  A.typeBuffer({title: '그 사이 입력'});
  open(); await blocker;
  assert.equal(await saving, true);
  assert.equal(A.pending()?.title, '그 사이 입력', '새 입력은 pending에 남음');
  assert.equal(A.read().editBuffer.title, '그 사이 입력');
  await A.setBuffer();
  assert.equal(A.pending(), null);
  assert.equal(JSON.parse(w.storage.getItem('songdesk.2')).editBuffer.title, '그 사이 입력');
});

test('결함1 커밋(keepOpen) 중 들어온 입력은 새 버전 위의 버퍼로 옮겨 감', async () => {
  const w = world(), A = await w.tab('A'), B = await w.tab('B');
  const v1id = await A.addRevision(v1Fields);
  await A.holdEdit(); await A.openBuffer(v1id);
  A.typeBuffer({title: '커밋할 제목'});
  let open; const gate = new Promise(r => { open = r; });
  const blocker = B.transact(async () => { await gate; return {abort: true}; });
  await tick();
  const committing = A.commitBuffer({keepOpen: true});
  await tick();
  A.typeBuffer({title: '커밋 뒤 입력'});
  open(); await blocker;
  const v2 = await committing;
  assert.notEqual(v2, v1id);
  assert.equal(A.read().revisions[v2].title, '커밋할 제목');
  assert.deepEqual([A.read().editBuffer.baseRevisionId, A.read().editBuffer.title], [v2, '커밋 뒤 입력']);
  await A.setBuffer();
  assert.equal(JSON.parse(w.storage.getItem('songdesk.2')).editBuffer.title, '커밋 뒤 입력');
});
