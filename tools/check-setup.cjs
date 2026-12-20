#!/usr/bin/env node
'use strict';
// 새 컴퓨터에서 무엇이 준비됐고 무엇이 빠졌는지 알려 준다. 아무것도 설치하거나 바꾸지 않는다.
//   node tools/check-setup.cjs
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const ROOT = path.join(__dirname, '..');
const has = p => fs.existsSync(path.join(ROOT, p));
const weights = p => { try { return fs.readdirSync(path.join(ROOT, p)).some(f => /\.safetensors$/.test(f)); } catch { return false; } };
const runs = (cmd, args) => { try { execFileSync(cmd, args, {stdio: 'ignore'}); return true; } catch { return false; } };
const albums = () => { try { return fs.readdirSync(path.join(ROOT, 'albums')).filter(d => has(`albums/${d}/album.json`)).length; } catch { return 0; } };
const ACE = '.ace-step/checkpoints/';

const groups = [
  ['화면과 코드 고치기', [
    ['Node 22 이상', Number(process.versions.node.split('.')[0]) >= 22],
    ['듣는 사이트 저장소(site/)', has('site/data/albums.json')],
  ]],
  ['새 앨범과 노래 만들기', [
    ['macOS Apple Silicon', process.platform === 'darwin' && process.arch === 'arm64'],
    ['ffmpeg', runs('ffmpeg', ['-version'])],
    ['가사 작성기 실행 환경(.llm/venv)', has('.llm/venv/bin/python')],
    ['가사 모델 Gemma 4 31B', weights('.llm/models/gemma4-31b')],
    ['음악 엔진 실행 환경(.ace-step/.mac-venv)', has('.ace-step/.mac-venv/bin/python')],
    ['음악 모델 XL-sft', weights(ACE + 'acestep-v15-xl-sft')],
    ['곡 설계 모델 5Hz LM 4B', weights(ACE + 'acestep-5Hz-lm-4B')],
    ['음악 엔진 공통 파일(vae, Qwen3-Embedding)', weights(ACE + 'vae') && weights(ACE + 'Qwen3-Embedding-0.6B')],
  ]],
  ['지금까지 만든 앨범 이어서 고치기', [
    [`앨범 원본(albums/) ${albums()}장`, albums() > 0],
  ]],
];
for (const [name, items] of groups) {
  console.log(`\n${items.every(x => x[1]) ? '준비됨' : '부족함'} · ${name}`);
  for (const [label, ok] of items) console.log(`  ${ok ? '✓' : '✗'} ${label}`);
}
console.log('\n빠진 것을 준비하는 방법: docs/WORKING.md');
