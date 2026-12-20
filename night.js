// 첫 화면(room.html)에서 고른 밤 모드를 다른 화면에도 적용한다. <head>에서 바로 실행.
try { if (localStorage.getItem('ailp-night') === '1') document.documentElement.classList.add('night'); } catch {}
