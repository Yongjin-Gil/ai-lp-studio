'use strict';
// 음악 엔진 조건 비교: 같은 요청·같은 시드로 조건만 바꿔 테이크를 만들고, 이름을 가린 청취 페이지를 쓴다.
// 사용: node tools/compare-music.cjs <출력 폴더> [--seeds 101,202,303] [--conditions base,lm]
// turbo·xl 조건은 그 모델로 띄운 엔진(ACESTEP_CONFIG_PATH)이 필요해 한 번에 하나씩 실행한다. 페이지에는 만들어진 조건이 모두 나온다.
// 엔진(127.0.0.1:8019)이 먼저 떠 있어야 하고, lm 조건은 LM을 켠 엔진이 필요하다. 이미 만든 테이크는 건너뛴다.
const fs = require('node:fs');
const path = require('node:path');
const BASE = 'http://127.0.0.1:8019';
const CONDITIONS = {
  base: {label: 'LM 끔', patch: {thinking: false}},
  lm: {label: 'LM 켬 (현재 설정)', patch: {thinking: true}},
  turbo: {label: '현재 모델 (turbo) + LM', patch: {thinking: true}, model: 'acestep-v15-turbo'},
  xl: {label: 'XL-turbo + LM', patch: {thinking: true}, model: 'acestep-v15-xl-turbo'},
};
const sleep = ms => new Promise(r => setTimeout(r, ms));

function args(argv) {
  const opt = {seeds: [101, 202, 303], conditions: ['base', 'lm']};
  const rest = [];
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--seeds') opt.seeds = argv[++i].split(',').map(Number);
    else if (argv[i] === '--conditions') opt.conditions = argv[++i].split(',');
    else rest.push(argv[i]);
  }
  if (!rest[0] || opt.seeds.some(n => !Number.isInteger(n)) || opt.conditions.some(c => !CONDITIONS[c])) throw new Error('사용법은 파일 맨 위를 보세요');
  return {...opt, out: path.resolve(rest[0])};
}

async function post(route, body) {
  const r = await fetch(BASE + route, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)});
  if (!r.ok) throw new Error(`${route} ${r.status}: ${(await r.text()).slice(0, 300)}`);
  return r.json();
}

async function make(payload) {
  const started = Date.now();
  const {data} = await post('/release_task', payload);
  for (;;) {
    await sleep(2000);
    if (Date.now() - started > 20 * 60000) throw new Error('20분이 지나도 끝나지 않음');
    const item = (await post('/query_result', {task_id_list: [data.task_id]})).data.find(d => d.task_id === data.task_id);
    const first = JSON.parse(item?.result || '[]')[0];
    if (item?.status === 2) throw new Error(first?.error || item.error || '생성 실패');
    if (item?.status !== 1) continue;
    const url = new URL(first.file, BASE);
    if (url.origin !== BASE) throw new Error('예상하지 못한 결과 주소');
    const wav = Buffer.from(await (await fetch(url)).arrayBuffer());
    return {wav, seconds: Math.round((Date.now() - started) / 1000), seed: first.seed_value};
  }
}

// 시드마다 A/B 순서를 무작위로 정해 manifest.order에 남긴다. 듣기 전에는 어느 쪽이 어떤 조건인지 알 수 없다.
function blindPage(manifest) {
  const rows = manifest.seeds.map((seed, i) => {
    const order = manifest.order[seed];
    return `<section><h2>비교 ${i + 1}</h2>${order.map((c, j) => `<div><b>${'ABCD'[j]}</b> <audio controls preload="none" src="${c}-${seed}.wav"></audio> <span class="key" hidden>${CONDITIONS[c].label}</span></div>`).join('')}</section>`;
  }).join('\n');
  return `<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>음악 엔진 비교</title>
<style>body{font:16px/1.6 system-ui;max-width:760px;margin:40px auto;padding:0 20px}section{border-top:1px solid #ccc;padding:12px 0}audio{vertical-align:middle;width:min(420px,75vw)}button{font:inherit;padding:8px 16px}</style>
<h1>음악 엔진 비교</h1><p>같은 가사와 같은 시드입니다. 가사 전달, 보컬의 자연스러움, 후렴이 기억에 남는지를 기준으로 고른 뒤 정답을 여세요.</p>
${rows}
<p><button onclick="document.querySelectorAll('.key').forEach(e=>e.hidden=false)">정답 보기</button></p></html>`;
}

async function main() {
  const o = args(process.argv.slice(2));
  const base = require('../tests/fixtures/reference/indie-band--band-lift.json').payloadV2;
  fs.mkdirSync(o.out, {recursive: true});
  const file = path.join(o.out, 'manifest.json');
  const manifest = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file)) : {request: base, takes: {}};
  manifest.seeds = o.seeds;
  manifest.conditions = [...new Set([...(manifest.conditions || []), ...o.conditions])];
  const todo = o.conditions.filter(c => o.seeds.some(n => !manifest.takes[`${c}-${n}`]));
  const loaded = todo.length ? (await (await fetch(BASE + '/health')).json()).data.loaded_model : null;
  for (const c of todo) if (CONDITIONS[c].model && CONDITIONS[c].model !== loaded) throw new Error(`${c} 조건에는 ${CONDITIONS[c].model} 엔진이 필요한데 지금은 ${loaded}`);
  for (const seed of o.seeds) for (const c of o.conditions) {
    const name = `${c}-${seed}`;
    if (manifest.takes[name] && fs.existsSync(path.join(o.out, name + '.wav'))) continue;
    const patch = CONDITIONS[c].patch;
    const r = await make({...base, ...patch, use_random_seed: false, seed});
    fs.writeFileSync(path.join(o.out, name + '.wav'), r.wav);
    manifest.takes[name] = {condition: c, patch, seed: r.seed, seconds: r.seconds};
    fs.writeFileSync(file, JSON.stringify(manifest, null, 2));
    console.log(name, `${r.seconds}초`, `${(r.wav.length / 1e6).toFixed(1)}MB`);
  }
  manifest.order = manifest.order || {};
  for (const seed of o.seeds) {
    if (manifest.order[seed]?.length === manifest.conditions.length) continue;
    manifest.order[seed] = manifest.conditions.map(c => [Math.random(), c]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  }
  fs.writeFileSync(file, JSON.stringify(manifest, null, 2));
  fs.writeFileSync(path.join(o.out, 'index.html'), blindPage(manifest));
}
if (require.main === module) main().catch(e => { console.error(e.message); process.exit(1); });
module.exports = {args, blindPage, CONDITIONS};
