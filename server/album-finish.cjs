'use strict';
// 앨범 완성: 곡마다 고른 버전을 같은 크기로 맞추고(마스터링), 가사집·표지와 함께 "완성" 폴더와 ZIP 하나로 묶는다.
const fs = require('node:fs');
const path = require('node:path');
const {execFile} = require('node:child_process');
const LpCover = require('../lp-cover.js');
const {safeName} = require('./album-store.cjs');

const OUT = '완성';
const LUFS = -14; // 음원 사이트가 맞추는 크기와 같게
const run = (cmd, args, opts = {}) => new Promise((ok, no) => execFile(cmd, args, {maxBuffer: 1 << 24, ...opts}, (e, so, se) => e ? no(Object.assign(e, {stderr: se})) : ok({so, se})));

// 한 곡 마스터링: 크기 맞춤(-14 LUFS, 최고점 -1 dB), 끝 2초를 부드럽게 줄이고 44.1kHz 16bit WAV로
async function ffmpegMaster(src, dst) {
  const {format: {duration}} = JSON.parse((await run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'json', src])).so);
  const fade = Math.max(0, Number(duration) - 2).toFixed(2);
  // 먼저 크기를 재고 곡 전체를 같은 양만큼 키우거나 줄인다. 순간마다 바꾸면 조용한 부분이 부풀고 곡끼리 크기도 어긋난다.
  const heard = (await run('ffmpeg', ['-hide_banner', '-nostats', '-i', src, '-af', 'ebur128', '-f', 'null', '-'])).se;
  const now = Number([...heard.matchAll(/I:\s+(-?[\d.]+) LUFS/g)].pop()?.[1]);
  const gain = Number.isFinite(now) && now > -60 ? (LUFS - now).toFixed(2) : 0;
  await run('ffmpeg', ['-y', '-v', 'error', '-i', src, '-af', `volume=${gain}dB,aresample=44100,alimiter=limit=0.84:level=false,afade=t=in:d=0.02,afade=t=out:st=${fade}:d=2`, '-ar', '44100', '-sample_fmt', 's16', dst]);
  return Number(duration);
}
// 파이썬 zipfile은 한글 파일 이름에 UTF-8 표시를 붙여서 윈도에서도 이름이 깨지지 않는다(맥 zip은 안 붙임)
const ZIP_PY = 'import os,sys,zipfile\nd,n,o=sys.argv[1:4]\nwith zipfile.ZipFile(os.path.join(d,n),"w",zipfile.ZIP_STORED) as z:\n for f in sorted(os.listdir(os.path.join(d,o))): z.write(os.path.join(d,o,f),o+"/"+f)';
async function ffmpegZip(dir, name) { await run('python3', ['-I', '-c', ZIP_PY, dir, name, OUT]); }

const two = n => String(n).padStart(2, '0');
const mmss = s => `${Math.floor(s / 60)}:${two(Math.round(s % 60))}`;
// 가사에서 편곡 지시([Verse 1 · 8 bars: …])를 빼고 읽기 좋은 가사만 남긴다
function plainLyrics(text) {
  return text.split('\n').map(l => /^\[[^\]]*\]$/.test(l.trim()) ? '' : l.trimEnd()).join('\n').replace(/\n{3,}/g, '\n\n').trim();
}
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));

// 표지 사진을 SVG 안에 담는다. ZIP만 받은 사람에게는 img/ 폴더가 없고, 가사집의 <img> 속 SVG는 바깥 파일을 불러오지 못한다.
function coverFile(a) {
  return LpCover.svg(a).replace(/href="(img\/[\w-]+\.jpg)"/g, (_, f) => `href="data:image/jpeg;base64,${fs.readFileSync(path.join(__dirname, '..', f)).toString('base64')}"`);
}

function booklet(a, songs) {
  const body = songs.map(s => `<section><h2><span>${two(s.pos)}</span> ${esc(s.title)}</h2><p class="meta">${mmss(s.seconds)}</p><pre>${esc(s.lyrics)}</pre></section>`).join('\n');
  return `<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(a.title)} · 가사집</title>
<style>body{margin:0;background:#f4ede2;color:#2d1f16;font:16px/1.75 -apple-system,"Apple SD Gothic Neo",sans-serif}main{max-width:640px;margin:0 auto;padding:40px 20px 80px}
.cover{width:min(360px,100%);border-radius:6px;box-shadow:0 14px 30px rgba(60,35,20,.25)}h1,h2{font-family:"AppleMyungjo","Noto Serif KR",Georgia,serif}h1{font-size:36px;margin:28px 0 4px}
.lead{color:#7a6452}section{border-top:1px solid #e4d6c4;margin-top:36px;padding-top:12px}h2 span{color:#b4532e;font-family:Georgia,serif}.meta{color:#7a6452;font-size:13px;margin:-10px 0 10px}
pre{white-space:pre-wrap;font:inherit;margin:0}ol{color:#7a6452;padding-left:20px}</style>
<main><img class="cover" src="표지.svg" alt="${esc(a.title)} 표지"><h1>${esc(a.title)}</h1><p class="lead">${esc(a.concept)}</p>
<ol>${songs.map(s => `<li>${esc(s.title)} · ${mmss(s.seconds)}</li>`).join('')}</ol>
${a.speaker ? `<p><b>노래하는 사람</b> ${esc(a.speaker)}</p>` : ''}${a.narrative ? `<p>${esc(a.narrative)}</p>` : ''}
${body}</main></html>`;
}

function createFinish({store, master = ffmpegMaster, zip = ffmpegZip}) {
  // 보류하지 않은 곡마다 고른 버전(없으면 첫 완성 버전). 하나라도 없으면 완성할 수 없다.
  function chosen(a) {
    return a.tracks.filter(t => !t.hold).map(t => {
      const done = (t.takes || []).filter(k => k.status === 'done' && k.file);
      const k = done.find(x => x.id === t.pick) || done[0];
      if (!k) throw Object.assign(new Error(`${t.no}번 〈${t.title}〉의 노래가 아직 없어요.`), {kind: 'user'});
      return {t, k};
    });
  }
  const busy = new Map(); // 앨범 id → 진행 중인 완성 작업
  // 바로 확인할 수 있는 문제는 곧바로 알리고, 실제 작업은 뒤에서 돌린다(8곡에 30초쯤).
  function finish(a) {
    if (busy.has(a.id)) throw Object.assign(new Error('이미 완성하는 중이에요.'), {kind: 'user'});
    if (a.tracks.some(t => (t.takes || []).some(k => ['queued', 'running'].includes(k.status)))) throw Object.assign(new Error('노래를 다 만든 뒤에 완성할 수 있어요.'), {kind: 'user'});
    const picks = chosen(a);
    store.update(a.id, {finished: {status: 'working', progress: '음량을 맞추고 있어요…'}});
    const job = make(a, picks).finally(() => busy.delete(a.id));
    busy.set(a.id, job);
    return job;
  }
  async function make(a, picks) {
    const dir = store.dirOf(a.id), out = path.join(dir, OUT);
    try {
      fs.rmSync(out, {recursive: true, force: true}); fs.mkdirSync(out);
      const songs = [];
      for (const [i, {t, k}] of picks.entries()) {
        const file = `${two(i + 1)} ${safeName(t.title)}.wav`;
        store.update(a.id, {finished: {status: 'working', progress: `${i + 1}/${picks.length} 〈${t.title}〉 음량 맞추는 중…`}});
        const sec = await master(path.join(dir, path.basename(k.file)), path.join(out, file));
        songs.push({no: t.no, pos: i + 1, title: t.title, file, takeId: k.id, seconds: Math.round(sec || t.durationSec), lyrics: plainLyrics(t.draft?.lyrics || '')});
      }
      fs.writeFileSync(path.join(out, '표지.svg'), coverFile(a));
      fs.writeFileSync(path.join(out, '가사집.html'), booklet(a, songs));
      fs.writeFileSync(path.join(out, '가사집.txt'), `${a.title}\n\n` + songs.map(s => `${two(s.pos)}. ${s.title}\n\n${s.lyrics}`).join('\n\n\n') + '\n');
      const zipName = `${safeName(a.title)}.zip`;
      fs.rmSync(path.join(dir, zipName), {force: true});
      await zip(dir, zipName);
      store.update(a.id, {finished: {status: 'done', at: Date.now(), zip: zipName, tracks: songs.map(({lyrics, ...s}) => s)}});
    } catch (e) {
      console.error('[finish]', e.stderr || e);
      store.update(a.id, {finished: {status: 'failed', error: /ENOSPC|No space/.test(String(e.stderr || e.message || e)) ? '디스크 공간이 부족해 완성하지 못했어요. 공간을 비운 뒤 다시 시도해 주세요.' : '완성하지 못했어요. 다시 시도해 주세요.'}});
    }
  }
  const fileOf = (a, no) => { const s = a.finished?.status === 'done' && a.finished.tracks.find(x => x.no === no); return s ? path.join(store.dirOf(a.id), OUT, s.file) : null; };
  const zipOf = a => a.finished?.status === 'done' ? path.join(store.dirOf(a.id), a.finished.zip) : null;
  return {finish, fileOf, zipOf, idle: () => Promise.all(busy.values())};
}
module.exports = {createFinish, plainLyrics, coverFile, zipAlbum: ffmpegZip, LUFS};
