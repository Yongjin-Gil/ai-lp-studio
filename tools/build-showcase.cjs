#!/usr/bin/env node
'use strict';
// 듣기 전용 사이트(site/)를 만든다: 음악실 + 턴테이블 + 완성한 앨범만.
// 앱 서버(127.0.0.1:8123)가 켜져 있어야 한다. 엔진은 필요 없다.
//   node tools/build-showcase.cjs [--repo https://github.com/…] [앨범 id …]
// 앨범 id를 주지 않으면 "완성"을 마친 앨범을 모두 넣는다.
//   node tools/build-showcase.cjs --pages   노래와 앨범 정보는 두고 화면·글만 바꾼다(앨범 원본과 서버가 없어도 된다)
// site/는 따로 관리하는 저장소라 .git은 지우지 않는다. --repo를 주지 않으면 전에 넣은 주소를 그대로 쓴다.
const fs = require('node:fs');
const path = require('node:path');
const {plainLyrics} = require('../server/album-finish.cjs');
const {execFile, execFileSync} = require('node:child_process');
const run = require('node:util').promisify(execFile);

const ROOT = path.join(__dirname, '..'), OUT = path.join(ROOT, 'site'), API = 'http://127.0.0.1:8123';
const args = process.argv.slice(2);
const before = () => { try { return JSON.parse(/AILP_STATIC = (\{.*?\});/.exec(fs.readFileSync(path.join(OUT, 'room.html'), 'utf8'))[1]).repo || ''; } catch { return ''; } };
const repoAt = args.indexOf('--repo'), repo = repoAt >= 0 ? args.splice(repoAt, 2)[1] : before();
const pagesAt = args.indexOf('--pages'), pagesOnly = pagesAt >= 0 && !!args.splice(pagesAt, 1);
const only = args;
const HOME = 'https://yongjin-gil.github.io/ai-lp/'; // 듣는 사이트를 연 주소
const PAGES = ['room.html', 'turntable.html'];
const FILES = ['img/deck.jpg', 'img/tonearm.png', 'room.css', 'cafe.css', 'img/record-cafe.jpg', 'img/cafe-night.jpg', 'img/dance.jpg', 'img/rain.jpg', 'img/summer.jpg', 'img/diary.jpg', 'img/band.jpg', 'img/amp.jpg', 'img/listening-room.jpg', 'room.js', 'turntable.css', 'turntable.js', 'lp.css', 'lp-cover.js', 'genre-catalog.js', 'api.js', 'favicon.svg', 'og.png'];

const get = async p => { const r = await fetch(API + p); if (!r.ok) throw new Error(`${p}: HTTP ${r.status}`); return r.json(); };

// 화면에 필요한 것만 남긴다(가사 작성 과정, 엔진 설정, 파일 경로는 빼고).
function publicAlbum(a) {
  const tracks = a.tracks.filter(t => !t.hold).map(t => ({
    no: t.no, title: t.title, heart: t.heart, lyricsText: plainLyrics(t.draft?.lyrics || ''), durationSec: t.durationSec, pick: t.pick,
    takes: (t.takes || []).filter(k => k.status === 'done').map(k => ({id: k.id, n: k.n, status: 'done', seconds: k.seconds})),
  }));
  const finished = {status: 'done', tracks: a.finished.tracks.map(({no, title, takeId, seconds}) => ({no, title, takeId, seconds}))};
  return {id: a.id, title: a.title, concept: a.concept, narrative: a.narrative, status: a.status, subgenreId: a.subgenreId, voiceId: a.voiceId, theme: a.theme, trackCount: tracks.length, createdAt: a.createdAt, tracks, finished,
    versionSeconds: a.tracks.flatMap(t => t.takes || []).filter(k => k.status === 'done').map(k => k.seconds)}; // 앨범에서 뺀 곡도 센다
}

(async () => {
  if (pagesOnly && !fs.existsSync(path.join(OUT, 'data', 'albums.json'))) throw new Error('site/에 듣는 사이트가 없어요. 먼저 그 저장소를 site/로 받아 주세요.');
  const list = pagesOnly ? [] : await get('/api/albums');
  const full = [];
  for (const s of list) {
    if (only.length && !only.includes(s.id)) continue;
    const a = await get('/api/albums/' + encodeURIComponent(s.id));
    if (a.finished?.status !== 'done') { if (only.length) console.warn(`건너뜀: ${a.title || a.id} (아직 완성 전)`); continue; }
    full.push(a);
  }
  if (!full.length && !pagesOnly) throw new Error('넣을 앨범이 없어요. 앨범 화면에서 "앨범 완성하기"를 먼저 해 주세요.');

  const featured = 'a-mxtzbzkghlsa';
  full.sort((a, b) => Number(b.id === featured) - Number(a.id === featured));
  const keep = new Set(pagesOnly ? ['.git', 'data', 'audio'] : ['.git']);
  fs.mkdirSync(OUT, {recursive: true});
  for (const name of fs.readdirSync(OUT)) if (!keep.has(name)) fs.rmSync(path.join(OUT, name), {recursive: true, force: true});
  fs.mkdirSync(path.join(OUT, 'data'), {recursive: true});
  for (const f of FILES) { fs.mkdirSync(path.dirname(path.join(OUT, f)), {recursive: true}); fs.copyFileSync(path.join(ROOT, f), path.join(OUT, f)); }
  require('./discussion-html.cjs').write();
  fs.cpSync(path.join(ROOT, 'showcase'), path.join(OUT, 'showcase'), {recursive: true}); // 장르 샘플 18개, 제작 과정, 메이킹 필름, Discussion
  const flag = `<script>window.AILP_STATIC = ${JSON.stringify({repo})};</script>`;
  for (const p of PAGES) {
    const html = fs.readFileSync(path.join(ROOT, p), 'utf8').replace('<script src="api.js">', flag + '<script src="api.js">')
      .replace('property="og:image" content="og.png"', `property="og:image" content="${HOME}og.png"`); // 링크 미리보기는 전체 주소여야 보인다
    fs.writeFileSync(path.join(OUT, p), html);
  }
  fs.copyFileSync(path.join(OUT, 'room.html'), path.join(OUT, 'index.html'));
  fs.writeFileSync(path.join(OUT, '.nojekyll'), '');
  fs.writeFileSync(path.join(OUT, '.gitignore'), '.DS_Store\n');
  fs.writeFileSync(path.join(OUT, 'README.md'), fs.readFileSync(path.join(__dirname, 'site-readme.md'), 'utf8').replace(/\{\{REPO\}\}/g, repo || '(준비 중)'));
  if (pagesOnly) { console.log('site/의 화면과 글을 바꿨어요. 노래와 앨범 정보는 그대로예요.'); return; }

  fs.writeFileSync(path.join(OUT, 'data', 'albums.json'), JSON.stringify(full.map(a => ({id: a.id, title: a.title, concept: a.concept, status: a.status, trackCount: a.finished.tracks.length, createdAt: a.createdAt}))));
  for (const a of full) {
    fs.writeFileSync(path.join(OUT, 'data', a.id + '.json'), JSON.stringify(publicAlbum(a)));
    const dir = path.join(OUT, 'audio', a.id);
    fs.mkdirSync(dir, {recursive: true});
    // 마스터링한 WAV → AAC 192k (한 곡 3~5MB). 한 앨범의 곡을 함께 바꾼다.
    await Promise.all(a.finished.tracks.map(t => run('ffmpeg', ['-y', '-v', 'error', '-i', `${API}/api/albums/${encodeURIComponent(a.id)}/final/${t.no}`, '-threads', '1', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', path.join(dir, `${t.no}.m4a`)])));
    console.log(`${a.title}: ${a.finished.tracks.length}곡`);
  }
  const size = execFileSync('du', ['-sh', OUT]).toString().split('\t')[0];
  console.log(`site/ 완성 · 앨범 ${full.length}장 · ${size}`);
})().catch(e => { console.error(e.message); process.exit(1); });
