#!/usr/bin/env node
'use strict';
// 완성한 앨범의 곡마다 "고른 노래 파일 + 그 노래를 만들 때 보낸 요청"을 뽑는다 → tools/lyric-times.py의 입력
//   node tools/lyric-jobs.cjs > jobs.json
const fs = require('node:fs');
const path = require('node:path');
const Ace = require('../ace-client.js');
const ALBUMS = path.join(__dirname, '../albums'), jobs = [];
for (const dir of fs.readdirSync(ALBUMS)) {
  const f = path.join(ALBUMS, dir, 'album.json');
  if (!fs.existsSync(f)) continue;
  const a = JSON.parse(fs.readFileSync(f, 'utf8'));
  if (a.finished?.status !== 'done') continue;
  for (const s of a.finished.tracks) {
    const t = a.tracks.find(x => x.no === s.no), take = t.takes.find(k => k.id === s.takeId);
    if (take.version !== t.draft.version) { console.error(`건너뜀: ${a.title} ${t.title} (고른 노래의 가사가 지금 가사와 다름)`); continue; }
    jobs.push({album: a.id, no: t.no, takeId: take.id, title: t.title, file: path.join(ALBUMS, dir, '완성', s.file), payload: Ace.buildPayload(t.draft)});
  }
}
console.log(JSON.stringify(jobs));
