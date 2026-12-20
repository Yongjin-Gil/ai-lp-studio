'use strict';
// 전용 사진이 없는 앨범은 앨범 제목에서 색과 무늬를 골라 같은 앨범은 늘 같은 표지가 된다.
const LpCover = (() => {
  // [위쪽 색, 아래쪽 색, 글자 색, 레코드 라벨 색]
  const PALETTES = [
    ['#f7dfb8', '#e7a97a', '#6b2c1c', '#d98c5f'], // 살구
    ['#e3e6cc', '#a7b68a', '#2e3b24', '#c9b26a'], // 세이지
    ['#ecd3d9', '#b78a9f', '#47203a', '#d9a3b5'], // 노을
    ['#cdd8e6', '#7d93b6', '#1c2a46', '#e2c48d'], // 밤바다
    ['#f3dd9c', '#d5a447', '#4a3211', '#b5542f'], // 겨자
    ['#3a3240', '#211d27', '#f2d9b0', '#c7684a'], // 밤
  ];
  const MOTIFS = ['rings', 'sun', 'lines', 'arch'];
  const hash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  function look(album) {
    const h = hash(album.title || album.concept || album.id);
    // album.look = {palette, motif}가 있으면 그 색과 무늬로(장르 카드처럼 일부러 정한 표지)
    const [top, bottom, ink, label] = PALETTES[album.look?.palette ?? h % PALETTES.length];
    if (album.id === 'a-mxtzbzkghlsa') return {top, bottom, ink: '#342017', label: '#e8b373', motif: MOTIFS[0]};
    return {top, bottom, ink, label, motif: album.look?.motif || MOTIFS[(h >>> 8) % MOTIFS.length]};
  }
  const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));

  // 제목은 글자 수에 맞춰 두세 줄로 나눈다.
  function lines(title) {
    const words = String(title).split(/\s+/).filter(Boolean);
    if (words.length === 1) return [title];
    const out = [''];
    const max = Math.max(4, Math.ceil(String(title).replace(/\s/g, '').length / Math.min(3, Math.ceil(words.length / 1.5))));
    for (const w of words) { const cur = out[out.length - 1]; if (cur && (cur + w).length > max) out.push(w); else out[out.length - 1] = cur ? cur + ' ' + w : w; }
    return out.slice(0, 3);
  }

  function motif(m, ink) {
    const s = `stroke="${ink}" fill="none" opacity=".16"`;
    if (m === 'rings') return [0, 1, 2, 3, 4].map(i => `<circle cx="300" cy="300" r="${70 + i * 34}" ${s} stroke-width="2"/>`).join('');
    if (m === 'sun') return `<circle cx="292" cy="96" r="62" fill="${ink}" opacity=".12"/>`;
    if (m === 'lines') return [0, 1, 2, 3, 4, 5, 6].map(i => `<line x1="0" y1="${250 + i * 18}" x2="360" y2="${190 + i * 18}" ${s} stroke-width="3"/>`).join('');
    return `<path d="M200 360 V250 a80 80 0 0 1 160 0 V360" fill="${ink}" opacity=".1"/>`;
  }

  const artwork = new Map([
    ['a-mxtzbzkghlsa', ['dance', 'NEO SOUL', '우리의', '사소한 기적', 'neo-soul']],
    ['a-mxtzbzk8hcf6', ['rain', 'PIANO BALLAD', '우산 아래', '머문 시간', 'piano-ballad']],
    ['a-mxtzbzkajwge', ['summer', 'SYNTH POP', '여름밤, 너와', '나의 거리', 'synth-pop']],
    ['a-mxtzbzkf8phe', ['diary', 'GUITAR RAP', '원룸의', '일기장', 'guitar-rap']],
    ['a-mxtzbzkh129w', ['band', 'GUITAR BAND', '마지막', '합주곡', 'indie-band']],
    ['a-mxtzbzkhwy65', ['amp', 'ALTERNATIVE ROCK', '다시 켜지는', '불빛', 'alt-rock']]
  ]);

  // 정사각 표지 SVG 문자열. opts.small: 목록용(글자 줄임)
  function svg(album, {small = false} = {}) {
    const L = look(album), title = album.title || '제목을 짓는 중', ls = lines(title);
    const art = artwork.get(album.id);
    if (art && title === art[2] + ' ' + art[3]) {
      const [file, genre, first, second] = art;
      return `<svg viewBox="0 0 360 360" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(title)} 앨범 표지">
        <image href="img/${file}.jpg" width="360" height="360"/>
        <g fill="#fff4df" font-family="AppleMyungjo,serif" font-size="27" letter-spacing="-1.2">
          <text x="24" y="33" font-family="Georgia,serif" font-size="10" letter-spacing="1.6">AI LP　/　${genre}</text>
          <text x="24" y="73">${first}</text><text x="24" y="108">${second}</text>
        </g></svg>`;
    }
    const size = ls.length === 1 && title.length <= 4 ? 92 : ls.some(l => l.length > 6) ? 46 : 60;
    const id = 'g' + hash(title).toString(36);
    const n = album.tracks?.filter(t => !t.hold).length || album.trackCount || 0;
    return `<svg viewBox="0 0 360 360"${small ? ' preserveAspectRatio="xMidYMax slice"' : ''} xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(title)} 앨범 표지">
<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${L.top}"/><stop offset="1" stop-color="${L.bottom}"/></linearGradient>
<filter id="${id}n"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 .22 0"/></filter></defs>
<rect width="360" height="360" fill="url(#${id})"/>${motif(L.motif, L.ink)}
<rect width="360" height="360" filter="url(#${id}n)" opacity=".55"/>
${small ? '' : `<text x="28" y="44" fill="${L.ink}" font-family="Georgia, 'AppleMyungjo', serif" font-size="15" letter-spacing="3" opacity=".75">AI LP</text>`}
${ls.map((l, i) => `<text x="26" y="${small ? 326 - (ls.length - 1 - i) * size * 1.08 : 110 + i * size * 1.08}" fill="${L.ink}" font-family="'AppleMyungjo', 'Noto Serif KR', Georgia, serif" font-size="${size}" font-weight="700">${esc(l)}</text>`).join('')}
${small ? '' : `<text x="28" y="334" fill="${L.ink}" font-family="Georgia, 'AppleMyungjo', serif" font-size="14" opacity=".7">${n ? n + ' TRACKS' : ''}</text>`}
</svg>`;
  }

  // 표지 + 반쯤 꺼낸 레코드 (목록과 앨범 머리)
  function sleeve(album, {small = false} = {}) {
    const L = look(album), div = document.createElement('div');
    div.className = 'lp' + (small ? ' lp-small' : '');
    div.innerHTML = `<div class="lp-disc"><span style="background:${L.label}"></span></div><div class="lp-cover">${svg(album, {small})}</div>`;
    return div;
  }
  const subgenre = album => artwork.get(album.id)?.[4];
  return {look, svg, sleeve, lines, subgenre};
})();
if (typeof module !== 'undefined') module.exports = LpCover;
