'use strict';
// 스튜디오 첫 화면: 새 앨범·한 곡으로 가는 두 문과, 만든(만드는 중인) 앨범 목록
(async () => {
  const shelf = document.getElementById('shelf'), notice = document.getElementById('studio-notice');
  const el = (tag, text) => { const n = document.createElement(tag); if (text) n.textContent = text; return n; };
  const STATE = {planning: '기획 중', failed: '기획 실패'};
  let list;
  try { const r = await fetch('/api/albums'); if (!r.ok) throw 0; list = await r.json(); }
  catch { document.getElementById('albums-help').hidden = true; notice.textContent = '앨범을 불러오지 못했어요. ‘앨범 만들기 실행.command’를 연 뒤 새로고침해 주세요.'; return; }
  if (!list.length) { document.getElementById('albums-help').textContent = '아직 만든 앨범이 없어요.'; return; }
  shelf.replaceChildren(...list.map(a => {
    const li = el('li'), link = el('a');
    link.href = 'album.html#/a/' + encodeURIComponent(a.id);
    link.append(LpCover.sleeve(a, {small: true}), el('b', a.title || '제목을 짓는 중'), el('span', `${a.trackCount}곡 · ${STATE[a.status] || (a.finished ? '완성' : '만드는 중')}`));
    li.append(link); return li;
  }));
  if (location.hash === '#albums') document.getElementById('albums').scrollIntoView();
})();
