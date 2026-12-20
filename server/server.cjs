'use strict';
// 앱 화면, 앨범 API, 두 엔진을 하나로 띄우는 로컬 서버. 실행: node server/server.cjs [--open] [--no-engines]
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const {spawn} = require('node:child_process');
const {createEngines} = require('./engines.cjs');
const {createStore} = require('./album-store.cjs');
const Planner = require('../album-planner.js');
const Writer = require('../lyric-writer.js');
const Catalog = require('../genre-catalog.js');
const {createWork} = require('./album-work.cjs');
const {createFinish} = require('./album-finish.cjs');

const ROOT = path.resolve(__dirname, '..');
const TYPES = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.wav': 'audio/wav', '.m4a': 'audio/mp4', '.mp4': 'video/mp4', '.mp3': 'audio/mpeg', '.mid': 'audio/midi', '.svg': 'image/svg+xml', '.zip': 'application/zip', '.png': 'image/png', '.jpg': 'image/jpeg'};
function createApp({albumsDir = path.join(ROOT, 'albums'), engines, llm = Writer.createEngine({label: 'gemma4-31b'}), ...opts}) {
  const store = createStore(albumsDir);
  const work = createWork({store, engines, llm, holdFile: path.join(albumsDir, '.hold-songs'), ...opts});
  const fin = createFinish({store, ...opts.finish});
  // 서버가 완성 도중 꺼졌으면 그 표시를 지운다
  for (const a of store.list()) if (a.finished?.status === 'working') store.update(a.id, {finished: {status: 'failed', error: '완성하다 멈췄어요. 다시 시도해 주세요.'}});

  const send = (res, code, body) => { res.writeHead(code, {'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store'}); res.end(JSON.stringify(body)); };
  const bad = (code, message) => Object.assign(new Error(message), {code});
  async function readJson(req) {
    if (!/^application\/json\b/.test(req.headers['content-type'] || '')) throw bad(415, 'JSON만 받아요.');
    let s = ''; req.setEncoding('utf8');
    for await (const c of req) { s += c; if (s.length > 100000) throw bad(413, '내용이 너무 길어요.'); }
    try { const v = JSON.parse(s); if (v && typeof v === 'object') return v; } catch {}
    throw bad(400, '내용을 읽을 수 없어요.');
  }

  async function api(req, res, url) {
    const [, , kind, id, action, sub, what] = url.pathname.split('/'), key = `${req.method} ${kind}${id ? '/:id' : ''}${action ? '/' + action : ''}${sub ? '/:sub' : ''}${what ? '/' + what : ''}`;
    if (key === 'GET status') return send(res, 200, {app: 'loopdesk', engines: await engines.status(), songsHeld: work.held()});
    if (key === 'POST hold') { const b = await readJson(req); return send(res, 200, {songsHeld: work.hold(b.on !== false)}); }
    if (key === 'GET albums') return send(res, 200, store.list().map(({id, title, concept, status, progress, trackCount, createdAt, finished, tracks}) => ({id, title, concept, status, progress, trackCount: trackCount - (tracks || []).filter(t => t.hold).length, createdAt, finished: finished?.status === 'done'})));
    if (key === 'POST albums') {
      const b = await readJson(req), concept = typeof b.concept === 'string' ? b.concept.trim() : '', trackCount = b.trackCount ?? 8, voiceId = b.voiceId ?? 'male', theme = b.theme ?? 'auto', subgenreId = b.subgenreId ?? 'indie-band';
      if (!concept) throw bad(400, '앨범에 담고 싶은 이야기를 적어 주세요.');
      if (concept.length > 1800) throw bad(400, '컨셉은 1800자 안으로 적어 주세요.');
      if (!Planner.COUNTS.includes(trackCount)) throw bad(400, '곡 수를 다시 골라 주세요.');
      if (!Object.hasOwn(Catalog.voices, voiceId)) throw bad(400, '목소리를 다시 골라 주세요.');
      if (!Object.hasOwn(Writer.THEMES, theme)) throw bad(400, '노래 분위기를 다시 골라 주세요.');
      if (typeof subgenreId !== 'string' || !Catalog.isOpen(subgenreId)) throw bad(400, '소리를 다시 골라 주세요.');
      const a = store.create({status: 'planning', progress: '차례를 기다리고 있어요…', title: null, concept, trackCount, voiceId, theme, subgenreId, auto: b.auto === true, tracks: []});
      work.kick();
      return send(res, 201, a);
    }
    const a = id && store.get(id);
    if (id && !a) throw bad(404, '앨범을 찾을 수 없어요.');
    if (key === 'GET albums/:id') return send(res, 200, {...a, folder: a.status === 'planned' ? path.relative(ROOT, store.dirOf(id)) : null});
    if (key === 'POST albums/:id/retry') {
      await readJson(req);
      if (a.status !== 'failed') throw bad(409, '실패한 기획만 다시 시도할 수 있어요.');
      store.update(id, {status: 'planning', progress: '차례를 기다리고 있어요…', error: null}); work.kick();
      return send(res, 202, store.get(id));
    }
    if (a && a.status === 'planned') {
      const t = sub && a.tracks.find(x => x.id === sub);
      if (key === 'GET albums/:id/audio/:sub') {
        const take = a.tracks.flatMap(x => x.takes || []).find(x => x.id === sub && x.file);
        if (!take) throw bad(404, '노래 파일을 찾을 수 없어요.');
        return sendFile(req, res, path.join(store.dirOf(id), path.basename(take.file)));
      }
      if (key === 'GET albums/:id/final/:sub') {
        const f = fin.fileOf(a, Number(sub));
        if (!f) throw bad(404, '완성된 곡을 찾을 수 없어요.');
        return sendFile(req, res, f);
      }
      if (key === 'GET albums/:id/zip') {
        const f = fin.zipOf(a);
        if (!f) throw bad(404, '아직 완성하지 않았어요.');
        return sendFile(req, res, f, a.finished.zip);
      }
      if (key === 'POST albums/:id/finish') {
        await readJson(req);
        try { fin.finish(a); } catch (e) { throw e.kind === 'user' ? bad(400, e.message) : e; }
        return send(res, 202, store.get(id));
      }
      if (req.method === 'POST') {
        const b = await readJson(req);
        if (sub && !t) throw bad(404, '곡을 찾을 수 없어요.');
        const run = {
          'POST albums/:id/lyrics': () => work.writeAll(a), 'POST albums/:id/takes': () => work.generateAll(a), 'POST albums/:id/stop': () => work.stop(a),
          'POST albums/:id/tracks/:sub': () => work.edit(a, t, b), 'POST albums/:id/tracks/:sub/lyrics': () => work.rewrite(a, t), 'POST albums/:id/tracks/:sub/undo': () => work.undo(a, t),
          'POST albums/:id/tracks/:sub/takes': () => work.another(a, t), 'POST albums/:id/tracks/:sub/pick': () => work.pick(a, t, b.takeId),
          'POST albums/:id/tracks/:sub/hold': () => work.shelve(a, t, b.on),
        }[key];
        if (!run) throw bad(404, '없는 주소예요.');
        try { await run(); } catch (e) { throw e.kind === 'user' ? bad(400, e.message) : e; }
        return send(res, 200, store.get(id));
      }
    }
    throw bad(404, '없는 주소예요.');
  }

  // 화면에 필요한 파일만 내보낸다. 점으로 시작하는 폴더(모델·엔진)와 서버 코드는 막는다.
  function file(req, res, url) {
    let rel;
    try { rel = decodeURIComponent(url.pathname).replace(/^\/+/, '') || 'room.html'; } catch { throw bad(400, '잘못된 주소예요.'); }
    const full = path.resolve(ROOT, rel), type = TYPES[path.extname(full).toLowerCase()];
    const inside = full.startsWith(ROOT + path.sep) && !path.relative(ROOT, full).split(path.sep).some(p => p.startsWith('.')) && !/^(server|tests|tools|albums)\//.test(path.relative(ROOT, full) + '/');
    if (!inside || !type) throw bad(404, '없는 파일이에요.');
    sendFile(req, res, full);
  }
  function sendFile(req, res, full, download) {
    const type = TYPES[path.extname(full).toLowerCase()];
    let st = null;
    try { st = fs.statSync(full); } catch {}
    if (!st?.isFile()) throw bad(404, '없는 파일이에요.');
    const head = {'Content-Type': type, 'Cache-Control': 'no-store', 'Accept-Ranges': 'bytes'};
    if (download) head['Content-Disposition'] = `attachment; filename="album.zip"; filename*=UTF-8''${encodeURIComponent(download)}`;
    const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
    let from = 0, to = st.size - 1, code = 200;
    if (m && (m[1] || m[2])) {
      from = m[1] ? Number(m[1]) : Math.max(0, st.size - Number(m[2]));
      if (m[1] && m[2]) to = Math.min(to, Number(m[2]));
      if (from > to) { res.writeHead(416, {'Content-Range': `bytes */${st.size}`}); return res.end(); }
      code = 206; head['Content-Range'] = `bytes ${from}-${to}/${st.size}`;
    }
    head['Content-Length'] = st.size ? to - from + 1 : 0;
    res.writeHead(code, head);
    if (req.method === 'HEAD' || !st.size) return res.end();
    fs.createReadStream(full, {start: from, end: to}).on('error', () => res.destroy()).pipe(res);
  }

  const server = http.createServer(async (req, res) => {
    try {
      // 다른 웹사이트가 이 서버를 부르지 못하게 한다.
      const port = server.address().port, hosts = [`localhost:${port}`, `127.0.0.1:${port}`];
      if (!hosts.includes(req.headers.host)) throw bad(403, '허용하지 않는 주소예요.');
      if (req.headers.origin && !hosts.includes(req.headers.origin.replace(/^http:\/\//, ''))) throw bad(403, '허용하지 않는 곳에서 온 요청이에요.');
      const url = new URL(req.url, 'http://localhost');
      if (url.pathname.startsWith('/api/')) return await api(req, res, url);
      if (req.method !== 'GET' && req.method !== 'HEAD') throw bad(405, '지원하지 않는 요청이에요.');
      file(req, res, url);
    } catch (e) {
      if (!e.code || typeof e.code !== 'number') console.error('[server]', e);
      if (!res.headersSent) send(res, typeof e.code === 'number' ? e.code : 500, {error: typeof e.code === 'number' ? e.message : '서버에서 오류가 났어요.'}); else res.destroy();
    }
  });
  work.kick(); // 도중에 꺼졌던 작업을 이어 간다
  return {server, store, work, idle: async () => { await work.idle(); await fin.idle(); }};
}

if (require.main === module) {
  const PORT = 8123, url = `http://localhost:${PORT}/studio.html`, // 프로그램을 켜면 만드는 사이트가 열린다
     flag = f => process.argv.includes(f);
  const open = () => { if (flag('--open')) spawn('open', [url], {stdio: 'ignore'}); };
  const engines = createEngines({root: ROOT, logDir: path.join(ROOT, 'albums', '.logs')});
  // 포트를 잡은 뒤에만 앨범 폴더를 읽고 작업을 이어 간다(두 번 실행해도 같은 앨범을 함께 쓰지 않게).
  const probe = http.createServer();
  probe.once('error', async e => {
    if (e.code !== 'EADDRINUSE') throw e;
    const s = await fetch(`http://127.0.0.1:${PORT}/api/status`).then(r => r.json()).catch(() => null);
    if (s?.app === 'loopdesk') { console.log('이미 켜져 있어요. 화면만 엽니다.'); open(); } else { console.error(`${PORT}번 포트를 다른 프로그램이 쓰고 있어요.`); process.exitCode = 1; }
  });
  probe.listen(PORT, '127.0.0.1', () => probe.close(() => {
    const {server} = createApp({engines});
    server.listen(PORT, '127.0.0.1', () => {
      console.log(`Loopdesk ${url}\n이 창을 닫으면 앱과 두 엔진이 함께 꺼져요.`);
      if (!flag('--no-engines')) for (const id of ['writer', 'music']) engines.ensure(id).then(() => console.log(`${id} 준비됨`), err => console.error(`${id} 켜지 못함: ${err.message}`));
      open();
    });
    for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, () => { engines.stop(); process.exit(0); });
  }));
}
module.exports = {createApp};
