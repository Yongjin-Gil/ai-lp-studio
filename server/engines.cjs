'use strict';
// 가사 작성기와 음악 엔진을 기존 실행 파일로 띄운다. 이미 켜져 있으면 그대로 쓰고, 끌 때는 여기서 띄운 것만 끈다.
const {spawn} = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const DEFS = {
  writer: {name: '가사 작성기', port: 8029, command: '가사 작성기 실행.command'},
  music: {name: '음악 엔진', port: 8019, command: 'ACE-Step 실행.command'},
};

function createEngines({root, logDir, defs = DEFS, fetch: f = fetch, spawn: sp = spawn, startMs = 10 * 60000, pollMs = 1500}) {
  const state = {};
  for (const [id, d] of Object.entries(defs)) state[id] = {id, ...d, status: 'off', error: null, child: null};

  async function healthy(port) {
    try { return (await f(`http://127.0.0.1:${port}/health`, {signal: AbortSignal.timeout(3000)})).ok; } catch { return false; }
  }
  // 켜질 때까지 기다린다. 동시에 여러 번 불러도 한 번만 띄운다.
  function ensure(id) {
    const s = state[id];
    return s.starting ||= (async () => {
      if (await healthy(s.port)) { s.status = 'ready'; s.error = null; return; }
      if (!s.child) {
        s.status = 'starting'; s.error = null;
        fs.mkdirSync(logDir, {recursive: true});
        const log = fs.openSync(path.join(logDir, id + '.log'), 'a');
        const child = sp(path.join(root, s.command), [], {cwd: root, stdio: ['ignore', log, log]});
        fs.closeSync(log);
        s.child = child;
        const gone = msg => { if (s.child === child) { s.child = null; s.status = 'off'; s.error = msg; } };
        child.once('error', e => gone(e.message));
        child.once('exit', (code, sig) => gone(`종료됨 (${sig || code})`));
      }
      const until = Date.now() + startMs;
      while (Date.now() < until) {
        if (await healthy(s.port)) { s.status = 'ready'; return; }
        if (!s.child) throw Object.assign(new Error(s.error || 'exited'), {kind: 'engine-off', engine: id});
        await new Promise(r => setTimeout(r, pollMs));
      }
      throw Object.assign(new Error('start timeout'), {kind: 'engine-off', engine: id});
    })().finally(() => { s.starting = null; });
  }
  async function status() {
    await Promise.all(Object.values(state).map(async s => {
      if (s.starting) return;
      s.status = await healthy(s.port) ? 'ready' : s.child ? 'starting' : 'off';
    }));
    return Object.values(state).map(({id, name, status: st, error}) => ({id, name, status: st, error: st === 'off' ? error : null}));
  }
  function stop() { for (const s of Object.values(state)) if (s.child) s.child.kill('SIGTERM'); }
  return {ensure, status, stop};
}
module.exports = {createEngines, DEFS};
