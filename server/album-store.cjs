'use strict';
// 앨범 하나 = 폴더 하나(album.json + 나중에 곡 파일). 기획 중에는 제목이 없으므로 .planning/<id>에 두었다가 제목이 나오면 옮긴다.
const fs = require('node:fs');
const path = require('node:path');

const safeName = s => String(s).normalize('NFC').replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').replace(/^[. ]+|[. ]+$/g, '').slice(0, 60).trim() || '제목 없는 앨범';

function createStore(root) {
  const drafts = path.join(root, '.planning');
  const albums = new Map(); // id → {dir, data}
  fs.mkdirSync(drafts, {recursive: true});

  function write(entry) {
    entry.data.updatedAt = Date.now();
    const file = path.join(entry.dir, 'album.json'), tmp = file + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(entry.data, null, 2));
    fs.renameSync(tmp, file); // 쓰다가 꺼져도 이전 파일은 온전하다
  }
  for (const base of [root, drafts]) for (const e of fs.readdirSync(base, {withFileTypes: true})) {
    if (!e.isDirectory() || e.name.startsWith('.')) continue;
    const dir = path.join(base, e.name);
    try {
      const data = JSON.parse(fs.readFileSync(path.join(dir, 'album.json'), 'utf8'));
      if (data.id) albums.set(data.id, {dir, data});
    } catch (err) { if (err.code !== 'ENOENT') console.warn(`[albums] ${e.name}: ${err.message}`); }
  }

  const get = id => albums.get(id)?.data || null;
  function create(data) {
    const id = 'a-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const entry = {dir: path.join(drafts, id), data: {schemaVersion: 1, id, createdAt: Date.now(), ...data}};
    fs.mkdirSync(entry.dir, {recursive: true});
    write(entry); albums.set(id, entry);
    return entry.data;
  }
  function update(id, patch) {
    const entry = albums.get(id);
    if (!entry) throw Object.assign(new Error('no album'), {kind: 'not-found'});
    Object.assign(entry.data, patch); write(entry);
    return entry.data;
  }
  // 제목이 정해지면 albums/<제목>/으로 옮긴다. 같은 이름이 있으면 번호를 붙인다.
  function place(id) {
    const entry = albums.get(id), name = safeName(entry.data.title);
    if (path.dirname(entry.dir) !== drafts) return entry.dir;
    let dir = path.join(root, name);
    for (let n = 2; fs.existsSync(dir); n++) dir = path.join(root, `${name} (${n})`);
    fs.renameSync(entry.dir, dir); entry.dir = dir;
    return dir;
  }
  return {get, create, update, place, dirOf: id => albums.get(id)?.dir, list: () => [...albums.values()].map(e => e.data).sort((a, b) => b.createdAt - a.createdAt)};
}
module.exports = {createStore, safeName};
