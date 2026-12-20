'use strict';
// 가사 모델 비교: 같은 이야기 5개를 모델마다 한 번씩 써서, 이름을 가린 비교 페이지를 만든다.
// 사용: node tools/compare-lyrics.cjs <출력 폴더> <표시 이름> <모델 경로 또는 ID> [staged|single] [--base http://127.0.0.1:8029]
// 모델마다 한 번 실행하면 results.json에 쌓이고 index.html이 다시 만들어진다. 서버는 mlx_lm.server 형식.
const fs = require('node:fs');
const path = require('node:path');
const G = require('../song-generator.js');
const W = require('../lyric-writer.js');
const DT = require('../dit-tokens.js');
const SB = require('../song-brief.js');
const Catalog = require('../genre-catalog.js');

const STORIES = [
  {id: 'key', concept: 'band-lift', story: '이사를 마치고 돌아오는 길, 이제 내 열쇠로 열리지 않는 문 앞에 섰다.'},
  {id: 'bus', concept: 'pulse', story: '막차를 놓친 두 사람이 한 정거장씩 걷다가, 일부러 먼 길로 돌아간다.'},
  {id: 'mom', concept: 'intimate', story: '엄마가 보낸 반찬통을 씻다가 뚜껑 안쪽에 붙은 내 이름 스티커를 봤다.'},
  {id: 'exam', concept: 'band-lift', story: '세 번째 시험에 떨어진 날, 친구가 아무 말 없이 떡볶이를 사 왔다.'},
  {id: 'work', concept: 'pulse', story: '퇴사하는 날 사원증을 반납했는데 손이 자꾸 목에 건 줄을 찾는다.'},
];
const briefOf = s => SB.buildBrief({genreId: 'indie', subgenreId: 'indie-band', conceptId: s.concept, country: null},
  {story: s.story, lyricsLanguage: 'ko', voiceId: 'male', deliveryId: null, advanced: null}, Catalog.resolve('indie-band', s.concept));

const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
const clean = lyrics => lyrics.split('\n').map(l => l.replace(/^\[([^·\]]+?) ·.*\]$/, '[$1]')).join('\n');
// order: 이야기마다 무작위로 정한 모델 순서(order.json). 같은 글자가 같은 모델이라는 보장이 없다.
function blindPage(results, order) {
  const body = STORIES.map((s, i) => {
    const cols = order[s.id].map((n, j) => {
      const r = results.find(x => x.name === n && x.story === s.id);
      const inner = !r ? '<p>없음</p>' : r.error ? `<p>작성 실패 (${esc(r.error)})</p>` : `<h3>${esc(r.title)}</h3><pre>${esc(clean(r.lyrics))}</pre>`;
      return `<article><b>${'ABCDEF'[j]}</b> <span class="key" hidden>${esc(n)}</span>${inner}</article>`;
    }).join('');
    return `<section><h2>${i + 1}. ${esc(s.story)}</h2><div class="cols">${cols}</div></section>`;
  }).join('\n');
  return `<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>가사 모델 비교</title>
<style>body{font:16px/1.6 system-ui;max-width:1200px;margin:32px auto;padding:0 20px}section{border-top:1px solid #ccc;padding:12px 0}.cols{display:flex;gap:24px;flex-wrap:wrap}article{flex:1 1 280px}pre{font:inherit;white-space:pre-wrap}button{font:inherit;padding:8px 16px}</style>
<h1>가사 모델 비교</h1><p>이야기마다 A·B·C의 순서가 다릅니다. 가장 부르고 싶은 가사를 고른 뒤 정답을 여세요.</p>
${body}
<p><button onclick="document.querySelectorAll('.key').forEach(e=>e.hidden=false)">정답 보기</button></p></html>`;
}

function writePage(out, results) {
  const file = path.join(out, 'order.json'), names = [...new Set(results.map(r => r.name))];
  const order = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file)) : {};
  for (const s of STORIES) {
    if (order[s.id]?.length === names.length && names.every(n => order[s.id].includes(n))) continue;
    order[s.id] = names.map(n => [Math.random(), n]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  }
  fs.writeFileSync(file, JSON.stringify(order, null, 2));
  fs.writeFileSync(path.join(out, 'index.html'), blindPage(results, order));
}

async function main() {
  const a = process.argv.slice(2), bi = a.indexOf('--base');
  const base = bi >= 0 ? a.splice(bi, 2)[1] : undefined;
  const [outArg, name, model, mode = 'staged'] = a;
  if (!outArg || !name || !model || !['staged', 'single'].includes(mode)) throw new Error('사용법은 파일 맨 위를 보세요');
  const out = path.resolve(outArg), file = path.join(out, 'results.json');
  fs.mkdirSync(out, {recursive: true});
  await DT.load();
  let results = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file)) : [];
  const engine = W.createEngine({model, ...(base ? {base} : {})});
  for (const s of STORIES) {
    const brief = briefOf(s), t = Date.now();
    let r;
    try {
      const d = mode === 'staged' ? await W.draft(brief, {engine}) : await G.draft(brief, {engine, gpu: true});
      r = {title: d.title, lyrics: d.lyrics, lint: W.lint(brief, d.raw), generator: d.generator};
    } catch (e) {
      if (['writer-off', 'writer-timeout'].includes(e.kind)) throw e;
      r = {error: e.kind || e.message};
    }
    r = {name, mode, story: s.id, seconds: Math.round((Date.now() - t) / 1000), ...r};
    results = [...results.filter(x => !(x.name === name && x.story === s.id)), r];
    fs.writeFileSync(file, JSON.stringify(results, null, 2));
    console.log(name, s.id, `${r.seconds}초`, r.error ? '실패: ' + r.error : `남은 문제 ${r.lint.length}줄`);
  }
  writePage(out, results);
}
if (require.main === module) main().catch(e => { console.error(e.kind || '', e.message); process.exit(1); });
module.exports = {STORIES, briefOf, blindPage, writePage};
