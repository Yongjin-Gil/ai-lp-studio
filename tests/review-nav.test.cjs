'use strict';
// 결함 2: 이전 테이크의 링크가 정확한 버전을 연다. 뒤로 가기 보정은 떠난 그 방문 이력 항목에만.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ReviewNav = require('../review-nav.js');

// A minimal browser history: entries carry {hash, state}; push = link/hash change (state null), back = previous entry.
// open() does what song-app.js does: route → target() (redirect with replaceState) → renderReview assigns a key.
function browser(revisions) {
  const nav = ReviewNav.create();
  const entries = []; let i = -1; let shown = null;
  const cur = () => entries[i];
  const open = () => {
    const id = cur().hash.split('/')[2];
    const want = nav.target(cur().state && cur().state.reviewKey, id, r => revisions.has(r));
    if (want !== id) cur().hash = '#/review/' + want;           // history.replaceState(history.state, '', …)
    if (!cur().state || !cur().state.reviewKey) cur().state = {reviewKey: nav.newKey()};
    shown = {id: want, entryKey: cur().state.reviewKey};
    return want;
  };
  return {
    nav,
    push(hash) { entries.splice(i + 1); entries.push({hash, state: null}); i++; return hash.startsWith('#/review/') ? open() : null; },
    back() { i--; return cur().hash.startsWith('#/review/') ? open() : null; },
    // leaveReview(): the buffer of the shown review was committed as `committedId` (or unchanged → same id)
    leave(committedId) { nav.left(shown.entryKey, shown.id, committedId); shown = null; },
  };
}

// Same start for every case: take t1 was made from v1; v1 was opened, edited, and leaving committed v2.
function start() {
  const revisions = new Set(['v1', 'v2']);
  const b = browser(revisions);
  b.push('#/take/t1');
  assert.equal(b.push('#/review/v1'), 'v1');
  b.leave('v2');
  b.push('#/take/t1');
  return b;
}

test('결함2 ① 브라우저 뒤로 가기로 방금 떠난 검수 화면에 돌아오면 커밋된 v2', () => {
  const b = start();
  assert.equal(b.back(), 'v2');
  assert.equal(b.nav.size(), 0, '표시는 한 번만 쓰임');
});

test('결함2 ② 뒤로 가기 전에 이전 테이크의 ‘이 초안으로 돌아가 고치기’를 먼저 눌러도 v1', () => {
  const b = start();
  assert.equal(b.push('#/review/v1'), 'v1');
  b.leave('v1'); // 고치지 않고 떠남
  b.push('#/take/t1');
  assert.equal(b.push('#/review/v1'), 'v1', '다시 눌러도 v1');
});

test('결함2 ③ 버전 목록의 v1과 직접 주소 #/review/v1은 언제나 v1', () => {
  const b = start();
  b.back(); // v2 화면
  b.leave('v2');
  assert.equal(b.push('#/review/v1'), 'v1', '버전 목록에서 v1 선택');
  b.leave('v1');
  assert.equal(b.push('#/review/v1'), 'v1', '주소창에 직접 입력');
});

test('결함2 커밋된 버전이 사라졌으면 원래 주소의 버전을 연다', () => {
  const nav = ReviewNav.create();
  nav.left('k1', 'v1', 'v9');
  assert.equal(nav.target('k1', 'v1', id => id !== 'v9'), 'v1');
  assert.equal(nav.target(null, 'v1'), 'v1');
});

test('결함2 실제 라우터가 ReviewNav를 쓰고, 버전 ID 기준의 옛 리디렉션(committedFrom)은 남아 있지 않음', () => {
  const root = path.join(__dirname, '..');
  const app = fs.readFileSync(path.join(root, 'song-app.js'), 'utf8');
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.doesNotMatch(app, /committedFrom/);
  assert.match(app, /reviewNav\.target\(history\.state&&history\.state\.reviewKey,parts\[1\]/, 'route()의 review 분기');
  assert.match(app, /reviewNav\.left\(r\.entryKey,r\.id,nid\)/, 'leaveReview()');
  assert.ok(html.indexOf('review-nav.js') > -1 && html.indexOf('review-nav.js') < html.indexOf('song-app.js'), '스크립트 순서');
});
