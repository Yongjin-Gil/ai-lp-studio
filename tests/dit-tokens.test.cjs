'use strict';
// A-19 · DitTokens against Python (tools/count-dit-tokens.py) reference values.
const {test, before} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const DT = require('../dit-tokens.js');
const fx = require('./fixtures/dit-token-counts.json');

const ROOT = path.join(__dirname, '..');
const payloadOf = c => c.payload || JSON.parse(fs.readFileSync(path.join(ROOT, c.file), 'utf8'));
const doc05 = fs.readFileSync(path.join(ROOT, 'docs/song-flow/05-reference-song.md'), 'utf8');
const FENCE = '`'.repeat(3);

before(() => DT.load());

test('A-19 fixture has 20+ cases and every python value was filled', () => {
  assert.ok(fx.cases.length >= 20);
  assert.equal(fx.tokenizerSha256, 'def76fb086971c7867b829c23a26261e38d9d74e02139253b38aeb9df8b4b50a');
  for (const c of fx.cases) assert.ok(c.python, c.name);
  const names = fx.cases.map(c => c.name).join('\n');
  for (const k of ['Japanese', 'emoji', 'quotes', 'NFD']) assert.match(names, new RegExp(k));
});

for (const c of fx.cases) {
  test(`A-19 ${c.name}`, () => {
    if (c.kind === 'text') {
      assert.equal(DT.count(c.text), c.python.tokens, 'with EOS');
      assert.equal(DT.count(c.text, {eos: false}), c.python.tokensNoEos, 'without EOS');
      assert.equal(DT.cutIndexOf(c.text), c.python.cutIndex, 'cutIndex');
    } else {
      const m = DT.measure(payloadOf(c));
      assert.equal(m.ditTokens, c.python.ditTokens, 'DiT tokens');
      assert.equal(m.lyricsTokens, c.python.lyricsTokens, 'lyrics tokens');
      assert.equal(m.cutIndex, c.python.cutIndex, 'cutIndex');
      if (c.python.ditText !== undefined) assert.equal(m.ditText, c.python.ditText, 'ditText');
    }
    if (c.expect) for (const [k, v] of Object.entries(c.expect)) assert.equal(c.python[k], v, `documented ${k}`);
  });
}

test('A-19 ditText(05 §7) equals the reconstruction printed in 05 character for character', () => {
  const sec = doc05.split(/^## /m).find(s => s.startsWith('7.'));
  const blocks = [...sec.matchAll(new RegExp(FENCE + '(\\w*)\\n([\\s\\S]*?)\\n' + FENCE, 'g'))];
  const payload = JSON.parse(blocks[0][2]);
  const printed = blocks[1][2] + '\n'; // the fenced block drops the template's final newline
  assert.equal(DT.ditText(payload.prompt, DT.payloadMetas(payload)), printed);
});

test('A-19 05 §9 (3차 기준): 259토큰 — 앱 차단(>248)과 서버 절단(>256)을 따로 확인; 249–256은 차단만', () => {
  const over = fx.cases.find(c => c.name.startsWith('05 §9'));
  const m = DT.measure(over.payload);
  assert.equal(m.ditTokens, 259);
  assert.equal(m.ditTokens, over.python.ditTokens, 'Python 실측과 같음');
  // ① 앱 차단: 248을 넘음
  assert.ok(m.ditTokens > DT.LIMITS.DIT_TEXT_LIMIT);
  // ② 서버 절단: 256을 넘어 실제로 잘리는 위치가 있음 — 지금은 duration 줄 바로 뒤의 줄바꿈부터 (이전 267일 때는 duration 줄 시작)
  assert.ok(m.ditTokens > DT.LIMITS.DIT_TEXT_MAX);
  assert.equal(m.cutIndex, over.python.cutIndex);
  assert.equal(m.ditText.slice(m.cutIndex), '\n<|endoftext|>\n');
  assert.ok(m.ditText.slice(0, m.cutIndex).endsWith('- duration: 117 seconds'));
  for (const name of ['249–256 band', 'exactly 256', 'one over limit 249']) {
    const c = fx.cases.find(x => x.name.startsWith(name));
    const r = DT.measure(c.payload);
    assert.ok(r.ditTokens > DT.LIMITS.DIT_TEXT_LIMIT && r.ditTokens <= DT.LIMITS.DIT_TEXT_MAX, name);
    assert.equal(r.cutIndex, null, name);
  }
  const c257 = DT.measure(fx.cases.find(c => c.name.startsWith('257')).payload);
  assert.equal(c257.ditTokens, 257);
  assert.equal(typeof c257.cutIndex, 'number');
});

test('A-19 hook tokens are counted without the post-processor EOS', () => {
  assert.equal(DT.count('열쇠를 쥐고 한참 서 있었어', {eos: false}), 12);
  assert.equal(DT.count('문을 닫고 혼자 걸어가는 밤', {eos: false}), 13);
  assert.equal(DT.count('손이 먼저 기억해', {eos: false}), 5);
});

test('A-19 limits match 03', () => {
  assert.deepEqual(DT.LIMITS, {DIT_TEXT_MAX: 256, DIT_TEXT_LIMIT: 248, ASSEMBLY_TARGET: 240, LYRICS_MAX: 2048, LYRICS_LIMIT: 2000, HOOK_TOKEN_MAX: 12});
});

test('A-19 vendor file records the tokenizer SHA-256', () => {
  const head = fs.readFileSync(path.join(ROOT, 'vendor/qwen3-tokenizer.js'), 'utf8').slice(0, 400);
  assert.match(head, /SHA-256: def76fb086971c7867b829c23a26261e38d9d74e02139253b38aeb9df8b4b50a/);
});

test('A-19 load() failure rejects with kind "tokenizer", counting is refused, and a retry succeeds', async () => {
  DT.reset();
  await assert.rejects(DT.load({loader: () => Promise.reject(new Error('offline'))}), e => e.kind === 'tokenizer');
  assert.equal(DT.isReady(), false);
  assert.throws(() => DT.count('x'), e => e.kind === 'tokenizer');
  await assert.rejects(DT.load({data: {sha256: 'wrong'}}), e => e.kind === 'tokenizer');
  await DT.load();
  assert.equal(DT.isReady(), true);
  assert.equal(DT.count('손이 먼저 기억해'), 6);
});
