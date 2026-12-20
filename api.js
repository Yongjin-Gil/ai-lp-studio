'use strict';
// 앱(서버)과 듣기 전용 사이트(정적 파일)가 같은 화면 코드를 쓴다.
// 듣기 전용 사이트는 window.AILP_STATIC = {repo} 를 먼저 정의하고, /api/ 주소를 미리 만들어 둔 파일로 바꾼다.
const Api = (() => {
  const S = typeof window !== 'undefined' ? window.AILP_STATIC : null;
  function path(p) {
    if (!S) return p;
    let m;
    if (p === '/api/albums') return 'data/albums.json';
    if ((m = /^\/api\/albums\/([^/]+)$/.exec(p))) return `data/${m[1]}.json`;
    if ((m = /^\/api\/albums\/([^/]+)\/final\/(\d+)$/.exec(p))) return `audio/${m[1]}/${m[2]}.m4a`;
    return p;
  }
  return {static: !!S, repo: S?.repo || '', path};
})();
if (typeof module !== 'undefined') module.exports = Api;
