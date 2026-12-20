// AI LP 첫 화면: SVG로 그린 오후의 음악실. 물건을 누르면 오른쪽 패널이 열린다.
(function () {
  'use strict';
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const coverURI = a => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(LpCover.svg(a));
  let albums = [];

  // ---------- 그림 ----------
  const SPINES = ['#2f4a44', '#b4532e', '#e3c79c', '#5d6b8a', '#8b4e31', '#d9b26a', '#3b2a22', '#9aa98a', '#c97b5a', '#6d4c6a', '#e8dcc6', '#4f6b5a'];
  function spines(x, y, w, h, seed) {
    let out = '', cx = x + 6, i = seed;
    while (cx < x + w - 10) {
      const sw = 6 + (i * 7) % 6, sh = h - 6 - (i * 13) % 14, c = SPINES[i % SPINES.length];
      out += `<rect x="${cx}" y="${y + h - sh}" width="${sw}" height="${sh}" rx="1" fill="${c}"/><rect x="${cx}" y="${y + h - sh}" width="1.4" height="${sh}" fill="#fff" opacity=".18"/>`;
      cx += sw + 1.2; i++;
    }
    return out;
  }
  function frontCover(a, x, y, s, tilt) {
    if (!a) return '';
    return `<g transform="rotate(${tilt} ${x + s / 2} ${y + s})"><circle cx="${x + s * .78}" cy="${y + s * .5}" r="${s * .47}" fill="#141210"/><circle cx="${x + s * .78}" cy="${y + s * .5}" r="${s * .14}" fill="#c9774c"/>
      <image href="${coverURI(a)}" x="${x}" y="${y}" width="${s}" height="${s}"/><rect x="${x}" y="${y}" width="${s}" height="${s}" fill="none" stroke="#0002"/></g>`;
  }
  function scene(list) {
    const a0 = list[0], a1 = list[1];
    return `<svg viewBox="0 0 1600 900" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="오후 햇살이 드는 음악실. 레코드 선반, 턴테이블, 라디오, 마이크, 노트, 스탠드가 있다.">
<defs>
  <linearGradient id="wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4dcc4"/><stop offset="1" stop-color="#e9c4a2"/></linearGradient>
  <linearGradient id="floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c4884f"/><stop offset="1" stop-color="#94582f"/></linearGradient>
  <linearGradient id="oak" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dcaa72"/><stop offset="1" stop-color="#bd8048"/></linearGradient>
  <linearGradient id="oakSide" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#b47640"/><stop offset="1" stop-color="#9c6234"/></linearGradient>
  <linearGradient id="walnut" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7c4b2b"/><stop offset="1" stop-color="#55301a"/></linearGradient>
  <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bfe0ee"/><stop offset="1" stop-color="#fbe9cf"/></linearGradient>
  <linearGradient id="skyN" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0f1a33"/><stop offset="1" stop-color="#2c3556"/></linearGradient>
  <radialGradient id="lampGlow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffc979" stop-opacity=".75"/><stop offset="1" stop-color="#ffc979" stop-opacity="0"/></radialGradient>
  <radialGradient id="vig" cx=".5" cy=".45" r=".75"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#3a1f10" stop-opacity=".28"/></radialGradient>
  <filter id="blur18"><feGaussianBlur stdDeviation="18"/></filter>
  <filter id="blur6"><feGaussianBlur stdDeviation="6"/></filter>
  <filter id="blur3"><feGaussianBlur stdDeviation="3"/></filter>
  <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="7"/><feColorMatrix values="0 0 0 0 .3  0 0 0 0 .2  0 0 0 0 .1  0 0 0 .09 0"/></filter>
  <pattern id="grille" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#4a2a17"/><rect x="0" y="0" width="5" height="8" fill="#5e3720"/></pattern>
</defs>

<!-- 벽과 바닥 -->
<rect width="1600" height="720" fill="url(#wall)"/>
<rect y="700" width="1600" height="200" fill="url(#floor)"/>
${Array.from({length: 9}, (_, i) => `<line x1="0" y1="${720 + i * 22 + i * i * 1.5}" x2="1600" y2="${720 + i * 22 + i * i * 1.5}" stroke="#6b3a1c" stroke-opacity=".22"/>`).join('')}
<rect y="694" width="1600" height="16" fill="#e9d3bb"/><rect y="708" width="1600" height="3" fill="#b8916c" opacity=".5"/>

<!-- 창문 -->
<g>
  <rect x="1290" y="80" width="250" height="330" rx="6" fill="#f7e8d2"/>
  <rect x="1306" y="96" width="218" height="298" fill="url(#sky)" class="day-only"/>
  <rect x="1306" y="96" width="218" height="298" fill="url(#skyN)" class="night-only"/>
  <circle cx="1470" cy="150" r="20" fill="#fff4d6" class="night-only"/><circle cx="1478" cy="144" r="18" fill="#26304f" class="night-only"/>
  ${[[1340, 140], [1400, 120], [1430, 210], [1360, 250], [1500, 280]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.6" fill="#fff" class="night-only"/>`).join('')}
  <ellipse cx="1360" cy="330" rx="70" ry="44" fill="#9fbf8c" opacity=".55" class="day-only"/><ellipse cx="1480" cy="350" rx="80" ry="40" fill="#8db07a" opacity=".5" class="day-only"/>
  <rect x="1412" y="96" width="6" height="298" fill="#f7e8d2"/><rect x="1306" y="242" width="218" height="6" fill="#f7e8d2"/>
  <rect x="1280" y="404" width="270" height="14" rx="3" fill="#ead2b6"/>
  <rect x="1268" y="66" width="294" height="8" rx="4" fill="#8b6a4e"/>
  <path d="M1272 72 C1290 160 1266 260 1284 440 L1330 440 C1318 300 1336 170 1320 72 Z" fill="#fbf3e6" opacity=".86"/>
  <path d="M1558 72 C1540 160 1564 260 1546 440 L1500 440 C1512 300 1494 170 1510 72 Z" fill="#fbf3e6" opacity=".86"/>
  <path d="M1290 90 C1300 200 1286 300 1300 430 M1540 90 C1530 200 1544 300 1530 430" stroke="#e2cfb5" stroke-width="2" fill="none"/>
</g>
<!-- 벽시계: 지금 시각 -->
<g aria-hidden="true">
  <circle cx="1120" cy="236" r="46" fill="#3b2a20" opacity=".2" filter="url(#blur3)" transform="translate(4 6)"/>
  <circle cx="1120" cy="236" r="46" fill="#7c4b2b"/><circle cx="1120" cy="236" r="39" fill="#fbf4e6"/>
  ${Array.from({length: 12}, (_, i) => { const a = i * Math.PI / 6; return `<line x1="${1120 + Math.sin(a) * 32}" y1="${236 - Math.cos(a) * 32}" x2="${1120 + Math.sin(a) * (i % 3 ? 35 : 37)}" y2="${236 - Math.cos(a) * (i % 3 ? 35 : 37)}" stroke="#3b2a20" stroke-width="${i % 3 ? 1.5 : 3}"/>`; }).join('')}
  <line id="clockH" x1="1120" y1="236" x2="1120" y2="214" stroke="#3b2a20" stroke-width="4" stroke-linecap="round"/>
  <line id="clockM" x1="1120" y1="236" x2="1120" y2="205" stroke="#3b2a20" stroke-width="2.5" stroke-linecap="round"/>
  <circle cx="1120" cy="236" r="3.5" fill="#b4532e"/>
</g>

<!-- 햇살과 나뭇잎 그림자 -->
<g class="day-only">
  <polygon points="1290,110 1060,90 760,620 1180,640" fill="#fff6e4" opacity=".34" filter="url(#blur18)"/>
  <polygon points="1290,250 1150,250 640,690 960,700" fill="#fff6e4" opacity=".22" filter="url(#blur18)"/>
  <g fill="#7a4a2c" opacity=".07" filter="url(#blur6)">
    ${[[300, 70, 60, 26, -20], [360, 110, 50, 20, 30], [250, 130, 44, 18, 10], [420, 60, 40, 16, -40], [470, 130, 56, 22, 15], [330, 170, 40, 15, -10], [540, 90, 46, 18, 25], [200, 80, 38, 14, -30]].map(([x, y, rx, ry, r]) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" transform="rotate(${r} ${x} ${y})"/>`).join('')}
  </g>
  <polygon points="980,720 1300,720 1100,880 700,880" fill="#ffe6bf" opacity=".22" filter="url(#blur6)"/>
  <g class="dust">${Array.from({length: 22}, (_, i) => { const x = 820 + ((i * 97) % 420), y = 160 + ((i * 173) % 420), d = 9 + (i % 5) * 3; return `<circle cx="${x}" cy="${y}" r="${1 + (i % 3) * .6}" fill="#fff8e6" opacity=".7" style="animation-duration:${d}s;animation-delay:-${i * 1.3}s"/>`; }).join('')}</g>
</g>

<!-- 러그 -->
<ellipse cx="840" cy="830" rx="420" ry="52" fill="#a8553a" opacity=".85"/><ellipse cx="840" cy="830" rx="390" ry="44" fill="none" stroke="#e7b98d" stroke-opacity=".5" stroke-width="3" stroke-dasharray="2 8"/>

<!-- 벽 포스터: 만든 방법 -->
<g class="hit" data-open="about" tabindex="0" role="button" aria-label="만든 방법 보기">
  <rect x="790" y="150" width="190" height="250" rx="3" fill="#2f2620" opacity=".25" transform="translate(6 8)" filter="url(#blur6)"/>
  <rect x="790" y="150" width="190" height="250" rx="3" fill="#f6efe2"/>
  <rect x="804" y="164" width="162" height="150" fill="#2e4a44"/>
  <circle cx="885" cy="239" r="56" fill="#161311"/><circle cx="885" cy="239" r="44" fill="none" stroke="#3a3330" stroke-width="1"/><circle cx="885" cy="239" r="32" fill="none" stroke="#3a3330" stroke-width="1"/><circle cx="885" cy="239" r="17" fill="#e3a46d"/><circle cx="885" cy="239" r="2.5" fill="#161311"/>
  <text x="885" y="345" text-anchor="middle" font-family="Georgia,serif" font-size="20" font-weight="700" fill="#2e2620" letter-spacing="2">MADE ON</text>
  <text x="885" y="370" text-anchor="middle" font-family="Georgia,serif" font-size="20" font-weight="700" fill="#b4532e" letter-spacing="2">WITH AI</text>
  <text x="885" y="390" text-anchor="middle" font-family="-apple-system,sans-serif" font-size="9" fill="#6b5d52" letter-spacing="3">GEMMA 4 · ACE-STEP 1.5</text>
  <circle cx="885" cy="158" r="4" fill="#b4532e"/>
</g>

<!-- 레코드 선반 + 라디오 + 화분 -->
<g class="hit" data-open="albums" tabindex="0" role="button" aria-label="내 앨범 보기">
  <rect x="90" y="760" width="16" height="44" fill="#9c6234"/><rect x="544" y="760" width="16" height="44" fill="#9c6234"/>
  <ellipse cx="325" cy="806" rx="250" ry="12" fill="#3a1f10" opacity=".25" filter="url(#blur6)"/>
  <rect x="80" y="476" width="490" height="290" rx="6" fill="url(#oak)"/>
  <rect x="80" y="476" width="490" height="10" fill="#e9bb84"/>
  ${[0, 1].map(r => [0, 1, 2].map(c => `<rect x="${96 + c * 156}" y="${496 + r * 134}" width="146" height="124" rx="3" fill="#7a4a28"/><rect x="${96 + c * 156}" y="${496 + r * 134}" width="146" height="10" fill="#5e351b" opacity=".6"/>`).join('')).join('')}
  ${spines(96, 496, 146, 124, 1)}${spines(252, 496, 146, 124, 4)}${spines(96, 630, 146, 124, 7)}${spines(408, 630, 146, 124, 2)}
  ${a0 ? frontCover(a0, 418, 512, 104, -4) : spines(408, 496, 146, 124, 9)}
  ${a1 ? frontCover(a1, 262, 646, 100, 3) : spines(252, 630, 146, 124, 5)}
  <rect class="zone" x="80" y="476" width="490" height="330"/>
</g>
<g class="hit" data-open="genres" tabindex="0" role="button" aria-label="장르 보기">
  <rect x="120" y="384" width="210" height="92" rx="14" fill="#8b4e31"/>
  <rect x="120" y="384" width="210" height="14" rx="7" fill="#a5643f"/>
  <circle cx="178" cy="432" r="32" fill="#e8d6bd"/><circle cx="178" cy="432" r="32" fill="url(#grille)" opacity=".35"/>
  ${[0, 1, 2, 3, 4].map(i => `<line x1="152" y1="${416 + i * 8}" x2="204" y2="${416 + i * 8}" stroke="#8b4e31" stroke-opacity=".45" stroke-width="2"/>`).join('')}
  <rect x="226" y="408" width="88" height="34" rx="5" fill="#f3e2c3"/>
  ${[0, 1, 2, 3, 4, 5, 6, 7].map(i => `<line x1="${232 + i * 11}" y1="${412}" x2="${232 + i * 11}" y2="${i % 2 ? 420 : 424}" stroke="#6b4a33" stroke-width="1.2"/>`).join('')}
  <line x1="262" y1="410" x2="262" y2="440" stroke="#c0392b" stroke-width="2"/>
  <circle cx="246" cy="458" r="9" fill="#3b2a22"/><circle cx="294" cy="458" r="9" fill="#3b2a22"/>
  <line x1="300" y1="384" x2="340" y2="320" stroke="#6b5d52" stroke-width="3" stroke-linecap="round"/>
  <rect class="zone" x="110" y="315" width="235" height="165"/>
</g>
<g aria-hidden="true">
  <path d="M470 476 L478 420 L532 420 L540 476 Z" fill="#e9d6bf"/><rect x="474" y="414" width="62" height="10" rx="3" fill="#f1e2cf"/>
  <g fill="#5d8a56">
    <path d="M505 418 C476 392 462 370 470 352 C486 368 500 392 505 418"/><path d="M505 418 C522 384 545 364 568 362 C556 386 530 404 505 418"/>
    <path d="M505 418 C497 380 503 352 516 336 C524 360 518 392 505 418" fill="#6f9c62"/><path d="M500 420 C460 410 430 430 418 455 C450 450 480 440 500 420" fill="#4f7a4a"/>
    <path d="M512 420 C540 430 560 460 562 490 C540 475 520 450 512 420" fill="#4f7a4a"/>
  </g>
</g>

<!-- 콘솔 + 턴테이블 + 스피커 -->
<g aria-hidden="true">
  <ellipse cx="865" cy="798" rx="270" ry="14" fill="#3a1f10" opacity=".3" filter="url(#blur6)"/>
  <rect x="640" y="752" width="14" height="44" fill="#4a2a17" transform="skewX(6)"/><rect x="1080" y="752" width="14" height="44" fill="#4a2a17" transform="skewX(-6)"/>
  <rect x="610" y="530" width="510" height="228" rx="8" fill="url(#walnut)"/>
  <rect x="610" y="530" width="510" height="12" rx="6" fill="#8d5a35"/>
  <rect x="632" y="560" width="226" height="180" rx="4" fill="url(#grille)"/>
  <rect x="872" y="560" width="226" height="180" rx="4" fill="#6a3d22"/><rect x="872" y="560" width="226" height="180" rx="4" fill="none" stroke="#3d2212" stroke-opacity=".5"/>
  <circle cx="1080" cy="650" r="5" fill="#d9b26a"/>
  ${[0, 1, 2].map(i => `<rect x="${893 + i * 66}" y="${582}" width="52" height="${136}" rx="2" fill="none" stroke="#3d2212" stroke-opacity=".35"/>`).join('')}
</g>
${['640', '1030'].map((x, k) => `<g aria-hidden="true"><rect x="${x}" y="${398}" width="66" height="132" rx="6" fill="#5a331c"/><rect x="${+x + 6}" y="404" width="54" height="120" rx="4" fill="#2f2520"/>
  <circle cx="${+x + 33}" cy="436" r="13" fill="#1b1714"/><circle cx="${+x + 33}" cy="436" r="5" fill="#4a403a"/><circle cx="${+x + 33}" cy="488" r="22" fill="#1b1714"/><circle cx="${+x + 33}" cy="488" r="9" fill="#4a403a"/></g>`).join('')}
<path d="M720 500 C690 505 690 515 706 520 M1016 500 C1036 505 1034 515 1030 520" stroke="#2a211c" stroke-width="2.5" fill="none" aria-hidden="true"/>
<g class="hit" id="tt" data-open="turntable" tabindex="0" role="button" aria-label="턴테이블로 듣기">
  <rect x="720" y="452" width="296" height="78" rx="8" fill="#d7a46e"/>
  <rect x="720" y="508" width="296" height="22" rx="6" fill="#a96f3d"/>
  <rect x="726" y="456" width="284" height="56" rx="6" fill="#e5b886"/>
  <ellipse cx="840" cy="484" rx="104" ry="26" fill="#9d9d9d"/>
  <g id="disc"><ellipse cx="840" cy="481" rx="98" ry="23.5" fill="#161311"/>
    <ellipse cx="840" cy="481" rx="80" ry="19" fill="none" stroke="#3b3430" stroke-width="1"/><ellipse cx="840" cy="481" rx="62" ry="15" fill="none" stroke="#3b3430" stroke-width="1"/>
    <ellipse cx="840" cy="481" rx="28" ry="7" fill="#c9774c"/><ellipse cx="826" cy="476" rx="40" ry="5" fill="#fff" opacity=".08"/></g>
  <g id="orbit"><circle r="3" fill="#f3c9a4"><animateMotion dur="1.8s" repeatCount="indefinite" path="M840,474 a24,6.5 0 1,0 0.1,0"/></circle><circle r="1.6" fill="#fff" opacity=".5"><animateMotion dur="1.8s" repeatCount="indefinite" path="M840,466 a70,16 0 1,0 0.1,0"/></circle></g>
  <ellipse cx="840" cy="481" rx="2.5" ry="1.2" fill="#ddd"/>
  <circle cx="976" cy="470" r="12" fill="#c9c9c9"/><circle cx="976" cy="470" r="6" fill="#7a7a7a"/>
  <path d="M976 470 L960 494 L898 494" fill="none" stroke="#dedede" stroke-width="4" stroke-linecap="round"/><rect x="886" y="489" width="16" height="9" rx="2" fill="#2a2a2a"/>
  <circle cx="994" cy="500" r="5" fill="#f2e3c9"/>
  <rect class="zone" x="710" y="440" width="316" height="96"/>
</g>

<!-- 바닥의 레코드 상자 -->
<g aria-hidden="true" transform="translate(-40 46)">
  <ellipse cx="640" cy="810" rx="70" ry="8" fill="#3a1f10" opacity=".3" filter="url(#blur3)"/>
  ${[0, 1, 2, 3, 4].map(i => `<rect x="${586 + i * 6}" y="${716 + i * 2}" width="96" height="92" rx="2" fill="${['#e3c79c', '#2f4a44', '#c97b5a', '#5d6b8a', '#e8dcc6'][i]}" transform="rotate(${-10 + i * 4} ${634 + i * 6} 808)"/>`).join('')}
  <rect x="578" y="756" width="122" height="54" rx="4" fill="#a5683a"/><rect x="578" y="756" width="122" height="7" fill="#c4874f"/>
  <rect x="624" y="772" width="30" height="8" rx="4" fill="#7a4a28"/>
</g>

<!-- 책상: 마이크, 노트, 스탠드 -->
<g aria-hidden="true">
  <ellipse cx="1370" cy="800" rx="210" ry="12" fill="#3a1f10" opacity=".25" filter="url(#blur6)"/>
  <rect x="1172" y="586" width="16" height="210" fill="#b47640"/><rect x="1546" y="586" width="16" height="210" fill="#b47640"/>
  <rect x="1150" y="566" width="430" height="24" rx="5" fill="url(#oak)"/><rect x="1150" y="586" width="430" height="8" fill="#9c6234"/>
  <rect x="1440" y="530" width="44" height="36" rx="6" fill="#f2e9dc"/><path d="M1484 538 q16 4 0 20" fill="none" stroke="#f2e9dc" stroke-width="5"/>
  <path d="M1452 522 q6 -10 0 -20 M1466 524 q6 -10 0 -20" stroke="#fff" stroke-opacity=".5" stroke-width="2" fill="none" class="day-only"/>
</g>
<g aria-hidden="true">
  <rect x="1202" y="556" width="70" height="12" rx="4" fill="#3b3330"/>
  <rect x="1233" y="470" width="8" height="88" fill="#8a8a8a"/>
  <path d="M1237 470 l-20 -20" stroke="#8a8a8a" stroke-width="6" stroke-linecap="round"/>
  <g transform="rotate(-24 1210 420)"><rect x="1186" y="376" width="48" height="84" rx="24" fill="#cfcfcf"/>
    ${[0, 1, 2, 3, 4, 5].map(i => `<line x1="1190" y1="${392 + i * 10}" x2="1230" y2="${392 + i * 10}" stroke="#9a9a9a" stroke-width="2"/>`).join('')}
    <rect x="1186" y="430" width="48" height="10" fill="#a9a9a9"/></g>
</g>
<g class="hit" data-open="process" tabindex="0" role="button" aria-label="만드는 과정 보기">
  <path d="M1300 566 L1318 534 L1394 530 L1408 566 Z" fill="#fbf6ec"/>
  <path d="M1318 534 L1356 532 L1354 566 L1300 566 Z" fill="#fffdf7"/>
  ${[0, 1, 2, 3].map(i => `<line x1="${1318 - i * 4}" y1="${541 + i * 6}" x2="${1350 - i * 1}" y2="${540 + i * 6}" stroke="#b9a88f" stroke-width="1.2"/><line x1="${1360}" y1="${540 + i * 6}" x2="${1392 + i * 3}" y2="${539 + i * 6}" stroke="#b9a88f" stroke-width="1.2"/>`).join('')}
  <line x1="1358" y1="562" x2="1418" y2="528" stroke="#b4532e" stroke-width="5" stroke-linecap="round"/><line x1="1414" y1="530" x2="1420" y2="527" stroke="#2a2a2a" stroke-width="5" stroke-linecap="round"/>
  <rect class="zone" x="1292" y="514" width="134" height="58"/>
</g>
<g class="hit" id="lamp" data-night="1" tabindex="0" role="button" aria-label="스탠드 켜고 끄기(밤 모드)">
  <ellipse cx="1510" cy="400" rx="140" ry="140" fill="url(#lampGlow)" class="night-only"/>
  <ellipse cx="1528" cy="566" rx="28" ry="6" fill="#2f3b36"/>
  <path d="M1528 564 L1500 470 L1540 410" fill="none" stroke="#2f4a44" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M1512 384 L1570 408 L1556 438 L1498 414 Z" fill="#3a5a52"/><ellipse cx="1527" cy="426" rx="26" ry="8" fill="#fff2cf" transform="rotate(22 1527 426)" class="night-only"/>
  <rect class="zone" x="1480" y="370" width="100" height="200"/>
</g>

<!-- 밤 -->
<rect width="1600" height="900" fill="#141a2e" fill-opacity=".58" class="night-only" pointer-events="none"/>
<ellipse cx="1500" cy="520" rx="300" ry="240" fill="url(#lampGlow)" fill-opacity=".55" class="night-only" pointer-events="none"/>
<ellipse cx="860" cy="480" rx="220" ry="90" fill="url(#lampGlow)" fill-opacity=".28" class="night-only" pointer-events="none"/>
<rect width="1600" height="900" fill="url(#vig)" pointer-events="none"/>
<rect width="1600" height="900" filter="url(#grain)" pointer-events="none" opacity=".9"/>
</svg>`;
  }

  // ---------- 패널 ----------
  const ORDER = ['albums', 'turntable', 'process', 'genres', 'about'];
  const TITLE = {albums: '내 앨범', turntable: '턴테이블', process: '만드는 과정', genres: '장르', about: '만든 방법'};
  const TAG = {albums: 'ALBUMS', turntable: 'TURNTABLE', process: 'PROCESS', genres: 'GENRES', about: 'HOW IT’S MADE'};
  const tracksOf = a => a.trackCount ? `${a.trackCount}곡` : '';
  const albumLink = a => `turntable.html#${encodeURIComponent(a.id)}`;
  // 완성한 앨범만 꽂는다. 만드는 중인 앨범과 초기 실험 앨범은 스튜디오(studio.html)에만 있다
  const ready = () => albums.filter(a => a.status === 'planned' && a.finished !== false && LpCover.subgenre(a));

  // 이 사이트는 듣기만 한다. 만드는 곳은 스튜디오이고, 저장소 주소(Api.repo)가 있으면 "만드는 과정" 끝에서 잇는다
  function body(key) {
    if (key === 'process') return '<div id="record" aria-live="polite"><p class="lead">제작 기록을 꺼내고 있어요…</p></div>';
    if (key === 'albums') {
      const list = ready();
      if (!list.length) return '<p class="lead">아직 선반에 꽂힌 앨범이 없어요.</p>';
      return `<p class="lead">선반에 꽂힌 앨범 ${list.length}장. 표지를 누르면 턴테이블에서 들을 수 있어요.</p>
        <div class="shelfgrid">${list.map(a => `<a href="${albumLink(a)}"><div class="cover">${LpCover.svg(a)}</div><b>${esc(a.title)}</b><small>${tracksOf(a)}</small></a>`).join('')}</div>`;
    }
    if (key === 'turntable') {
      const list = ready();
      return `<p class="lead">판을 고르면 톤암이 내려가고, A면이 끝나면 직접 뒤집어요. 따뜻한 음색과 판 잡음은 켜고 끌 수 있어요.</p>
        ${list.length ? `<ul class="rows">${list.map(a => `<li><span class="mini">${LpCover.svg(a, {small: true})}</span><div><b>${esc(a.title)}</b><small>${tracksOf(a)} · A면 / B면</small></div><a class="cta main" href="turntable.html#${encodeURIComponent(a.id)}">▶ 듣기</a></li>`).join('')}</ul>`
          : '<p>아직 들을 앨범이 없어요.</p>'}`;
    }
    if (key === 'genres') return `<p class="lead">라디오 다이얼을 돌리듯, 6개 장르 18가지 소리. 각 소리는 세 가지 흐름으로 만들 수 있어요. 이름을 누르면 25초씩 들려드려요.</p>
      ${Catalog.genres.map(g => `<section><strong>${esc(g.name)}</strong><p aria-live="polite">${esc(g.homeLine || '')}</p><div class="chips">${Catalog.subgenres.filter(s => s.genreId === g.id).map(s => `<button type="button" data-sample="${s.id}" aria-pressed="false">${esc(s.name)}</button>`).join('')}</div></section>`).join('')}`;
    if (key === 'about') return `<p class="lead">AI가 앨범을 기획하고 가사를 써서 노래까지 불러요.</p>
      <section><strong>메이킹 필름</strong><p>여덟 마디 비트에서 여섯 장의 앨범이 되기까지의 기록이에요.</p>
      <div class="ctas"><a class="cta" data-film href="${$('#making-film') ? '' : 'room.html'}#making-film">메이킹 필름 보기 · 02:31</a></div></section>
      <div class="stats"><div><b>18</b><span>세부 장르</span></div><div><b>54</b><span>장르 × 흐름 조합</span></div><div><b>3</b><span>곡의 흐름</span></div></div>
      <div class="stats" id="made" aria-live="polite"><div><b>…</b><span>완성한 앨범</span></div><div><b>…</b><span>만든 버전</span></div><div><b>…</b><span>버전당 걸린 시간</span></div></div>
      <table class="spec"><tr><th>가사</th><td>Gemma 4 31B · MLX. 앨범 기획, 곡마다 가사, 훅이 겹치지 않게 다시 쓰기</td></tr>
      <tr><th>노래</th><td>ACE-Step 1.5 XL-sft + 5Hz LM 4B. 곡의 흐름을 먼저 설계하고 50단계로 소리를 만듦</td></tr>
      <tr><th>완성</th><td>ffmpeg. -14 LUFS로 음량을 맞추고 가사집·표지와 함께 ZIP</td></tr>
      <tr><th>화면</th><td>의존성 없는 HTML·CSS·JS. 앨범 표지는 AI로 만든 그림에 제목을 얹고, 카페 사진은 Unsplash 무료 사진</td></tr></table>
      <section><strong>장르를 데이터로</strong><p>장르마다 악기 단계(혼자 → 전체), 대답하는 소리, 피할 것을 적어 두고, 곡의 흐름(처음·후렴·마지막)과 엮어 엔진에 보낼 한 문장을 만들어요. 문장 길이 한도와 금지어는 테스트가 지켜요.</p></section>
      <section><strong>Discussion</strong><p>만들며 부딪힌 문제와 아직 풀지 못한 것이에요.</p><div id="discussion"></div></section>`;
    return '';
  }

  // 만드는 과정: 사람이 하는 일과 AI가 하는 일을 실제 제작 기록으로 보여 준다
  async function record() {
    let p;
    try { p = (await (await fetch('showcase/showcase.json')).json()).process; } catch {}
    const box = $('#record');
    if (!box || $('#panel-title').textContent !== TITLE.process) return; // 그사이 다른 창으로 넘어감
    if (!p) { box.innerHTML = '<p class="lead">제작 기록을 불러오지 못했어요. 창을 닫고 다시 열어 주세요.</p>'; return; }
    const {input, plan, song, times} = p;
    const step = (who, title, html) => `<li><b><i class="who">${who}</i>${title}</b>${html}</li>`;
    box.innerHTML = `<p class="lead">이야기 한 문단이 〈${esc(plan.album)}〉이 되기까지, 사람과 AI가 나눠 한 일이에요. 실제 제작 기록이에요.</p>
      <ol class="steps">${[
        step('사람', '이야기를 적어요', `<p>“${esc(input.concept)}”</p>`),
        step('사람', '소리를 골라요', `<p>${esc(input.sound)} · ${esc(input.mood)} · ${input.songs}곡</p>`),
        step('AI', '앨범을 기획해요', `<p>${esc(plan.narrative)} (${esc(times.plan)})</p><details><summary>AI가 정한 ${plan.tracks.length}곡의 이야기 보기</summary><ol>${plan.tracks.map(t => `<li><b>${esc(t.title)}</b> ${esc(t.story)}</li>`).join('')}</ol></details>`),
        step('AI', '후렴 첫 줄을 다섯 개 쓰고 하나를 골라요', `<p>〈${esc(song.title)}〉의 후보예요.</p><div class="chips">${song.hookCandidates.map(h => h === song.hook ? `<span class="on">${esc(h)} ✓</span>` : `<span>${esc(h)}</span>`).join('')}</div>`),
        step('AI', '가사를 완성해요', `<p>${esc(times.lyrics)}쯤 걸려요.</p><details><summary>〈${esc(song.title)}〉 가사 보기</summary><p class="words">${esc(song.lyrics)}</p></details>`),
        step('AI', '여러 버전으로 노래해요', `<p>${esc(times.song)}쯤 걸려요.</p>`),
        step('사람', '듣고 하나를 골라요', `<p>마음에 들지 않으면 다시 만들거나 앨범에서 빼요.</p><button type="button" class="cta" data-song="${esc(Api.path('/api/albums/a-mxtzbzkh129w/final/5'))}">▶ 고른 노래 듣기</button>`),
        step('자동', '한 장의 앨범으로 묶어요', '<p>곡마다 음량을 맞추고 표지, 가사집과 함께 묶어요.</p>'),
      ].join('')}</ol>
      <div class="ctas"><a class="cta main" href="turntable.html#a-mxtzbzkh129w">완성한 앨범 듣기 →</a>${Api.repo ? `<a class="cta" href="${esc(Api.repo)}" target="_blank" rel="noopener">만드는 프로그램 보기 (GitHub) →</a>` : ''}</div>`;
    const listen = box.querySelector('[data-song]');
    listen.onclick = () => playSample(listen);
  }

  async function discussion() {
    let html = '<p>내용을 불러오지 못했어요. 창을 닫고 다시 열어 주세요.</p>';
    try { const r = await fetch('showcase/discussion.html'); if (r.ok) html = await r.text(); } catch {}
    const box = $('#discussion'); if (box) box.innerHTML = html;
  }

  // 실제 숫자: 기획을 마친 앨범, 만든 버전(앨범에서 뺀 곡도 포함)과 그중 고른 곡, 한 버전을 만드는 데 걸린 평균 시간
  async function made() {
    const full = await Promise.all(ready().map(a => fetch(Api.path('/api/albums/' + encodeURIComponent(a.id))).then(r => r.json()).catch(() => null)));
    const got = full.filter(Boolean), picked = got.reduce((n, a) => n + (a.finished?.tracks?.length || 0), 0);
    // 듣는 사이트의 자료에는 뺀 곡이 없어서, 버전마다 걸린 시간만 versionSeconds로 따로 싣는다
    const times = got.flatMap(a => a.versionSeconds || (a.tracks || []).flatMap(t => t.takes || []).filter(k => k.status === 'done').map(k => k.seconds));
    const secs = times.filter(Number.isFinite), avg = secs.length ? Math.round(secs.reduce((x, y) => x + y, 0) / secs.length) : 0;
    const box = $('#made'); if (!box) return;
    box.querySelectorAll('b').forEach((b, i) => { b.textContent = [`${ready().length}장`, `${times.length}`, avg ? `${Math.floor(avg / 60)}분 ${String(avg % 60).padStart(2, '0')}초` : '—'][i]; });
    if (picked) box.querySelectorAll('span')[1].textContent = `만든 버전 · ${picked}곡 선택`;
  }

  // 장르 샘플: 하나를 틀면 앞의 소리는 멈추고, 다시 누르거나 창을 닫아도 멈춘다
  const sample = new Audio();
  let playing = null;
  function stopSample() {
    if (!playing) return;
    const {button, line, text} = playing;
    playing = null;
    sample.pause();
    button.setAttribute('aria-pressed', 'false');
    if (button.dataset.song) button.textContent = '▶ 고른 노래 듣기';
    line.textContent = text;
  }
  function playSample(button) {
    const again = playing?.button === button;
    stopSample();
    if (again) return;
    const line = button.closest('section, li').querySelector('p');
    const now = playing = {button, line, text: line.textContent};
    button.setAttribute('aria-pressed', 'true');
    if (button.dataset.song) {
      button.textContent = '❚❚ 멈추기';
      sample.src = button.dataset.song;
    } else {
      line.textContent = Catalog.subgenres.find(s => s.id === button.dataset.sample).sound;
      sample.src = `showcase/genres/${button.dataset.sample}.m4a`;
    }
    sample.play().catch(() => {
      if (playing !== now) return; // 그사이 다른 샘플을 눌렀거나 창을 닫음
      stopSample();
      line.textContent = '소리를 불러오지 못했어요. 다시 눌러 주세요.';
    });
  }
  sample.addEventListener('ended', stopSample);

  // 메이킹 필름: 재생을 눌러야 영상 주소를 연결한다. 실패하면 멈춘 곳부터 다시 시도한다
  function film() {
    const video = $('#making-film video'); if (!video) return;
    const play = $('#making-film .play'), length = $('#making-film .length'), error = $('#making-film .film-error');
    let at = 0;
    const cover = on => { play.hidden = length.hidden = !on; video.controls = !on; };
    const fail = () => {
      if (!video.hasAttribute('src')) return;
      const focused = document.activeElement === video;
      at = video.currentTime || at;
      video.removeAttribute('src'); video.load();
      cover(true);
      error.textContent = '영상을 불러오지 못했어요. 재생 버튼을 다시 눌러 주세요.';
      if (focused) play.focus({preventScroll: true});
    };
    play.addEventListener('click', () => {
      error.textContent = '';
      cover(false);
      video.src = video.dataset.src;
      if (at) video.currentTime = at;
      video.focus({preventScroll: true});
      video.play().catch(e => { if (e.name !== 'AbortError') fail(); }); // AbortError: 불러오는 사이 창을 열어 멈춘 것
    });
    video.addEventListener('error', fail);
    video.addEventListener('play', () => { stopSample(); if (dlg().open) video.pause(); });
    addEventListener('pagehide', () => video.pause());
  }

  const dlg = () => $('#panel');
  let opener = null; // 창을 닫으면 돌아갈 자리
  function open(key, from) {
    const d = dlg(), i = ORDER.indexOf(key);
    if (!d.open) opener = from || null;
    stopSample();
    $('#making-film video')?.pause();
    $('#panel-pos').textContent = `${String(i + 1).padStart(2, '0')} / ${String(ORDER.length).padStart(2, '0')} — ${TAG[key]}`;
    $('#panel-title').textContent = TITLE[key];
    $('#panel-body').innerHTML = body(key);
    if (key === 'about') { made(); discussion(); }
    const toFilm = $('#panel-body [data-film]'), section = $('#making-film');
    if (toFilm && section) toFilm.onclick = e => {
      e.preventDefault();
      opener = $('#film-title');
      close();
      section.scrollIntoView();
    };
    if ($('#record')) record();
    for (const b of d.querySelectorAll('[data-sample]')) b.onclick = () => playSample(b);
    const prev = ORDER[(i + ORDER.length - 1) % ORDER.length], next = ORDER[(i + 1) % ORDER.length];
    const [pb, nb] = [d.querySelector('.previous'), d.querySelector('.next')];
    pb.textContent = '← ' + TITLE[prev]; pb.onclick = () => open(prev);
    nb.textContent = TITLE[next] + ' →'; nb.onclick = () => open(next);
    d.scrollTop = 0;
    if (!d.open) d.showModal();
    $('#room')?.classList.toggle('spin', key === 'turntable');
    history.replaceState(null, '', '#' + key);
  }
  function close() { dlg().close(); }

  function night(on) {
    document.body.classList.toggle('night', on);
    $('#night').textContent = on ? '낮 모드' : '밤 모드';
    try { localStorage.setItem('ailp-night', on ? '1' : ''); } catch {}
  }

  function draw() {
    if (!$('#art')) return cafe();
    $('#art').innerHTML = scene(ready());
    for (const g of document.querySelectorAll('#art .hit')) {
      const act = () => g.dataset.night ? night(!document.body.classList.contains('night')) : open(g.dataset.open);
      g.addEventListener('click', act);
      g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); act(); } });
      g.addEventListener('pointerenter', () => hint(g, true)); g.addEventListener('pointerleave', () => hint(g, false));
      g.addEventListener('focus', () => hint(g, true)); g.addEventListener('blur', () => hint(g, false));
    }
  }
  function tick() {
    const d = new Date(), m = d.getMinutes(), h = d.getHours() % 12 + m / 60;
    const c = $('#clock'); if (c) c.textContent = `${String(d.getHours()).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    $('#clockH')?.setAttribute('transform', `rotate(${h * 30} 1120 236)`);
    $('#clockM')?.setAttribute('transform', `rotate(${m * 6} 1120 236)`);
  }
  // 사진 첫 화면(cafe.html): 지금 흐르는 음반, 선반, 메뉴판 숫자
  function cafe() {
    const list = ready(), rack = $('#rack'), now = $('#now');
    if (rack) rack.innerHTML = list.length ? list.map(a => `<a href="${albumLink(a)}"><div class="cover">${LpCover.svg(a)}</div><b>${esc(a.title)}</b><small>${tracksOf(a)}</small></a>`).join('')
      : `<p class="empty">아직 선반이 비어 있어요. </p>`;
    const m = $('#m-albums'); if (m) m.textContent = list.length ? `${list.length}장` : '비어 있음';
    if (now && list.length) {
      const covers = list.filter(a => LpCover.subgenre(a));
      const records = covers.length ? covers : list;
      let index = Math.max(0, records.findIndex(a => a.id === 'a-mxtzbzkghlsa'));
      const link = now.querySelector('.featured-link');
      const arrows = now.querySelector('.album-arrows');
      const [prev, next] = arrows.querySelectorAll('button');
      arrows.hidden = records.length < 2;
      function show(step) {
        index = (index + step + records.length) % records.length;
        const album = records[index];
        const genre = Catalog.subgenres.find(s => s.id === LpCover.subgenre(album));
        const sleeve = LpCover.sleeve(album);
        const old = link.lastElementChild;
        link.replaceChildren(sleeve);
        if (step) {
          try { sessionStorage.setItem('ailp-selected-album', album.id); } catch {}
        }
        if (step && old && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
          old.setAttribute('aria-hidden', 'true');
          link.prepend(old);
          const timing = {duration: 360, easing: 'ease-out'};
          old.animate([{opacity: 1}, {opacity: 0, transform: `translateX(${-step * 5}%)`}], timing)
            .onfinish = () => old.remove();
          sleeve.animate([{opacity: 0, transform: `translateX(${step * 5}%)`}, {opacity: 1, transform: 'none'}], timing);
        }
        link.href = `turntable.html#${encodeURIComponent(album.id)}`;
        link.setAttribute('aria-label', album.title + ' 턴테이블로 듣기');
        now.querySelector('b').textContent = album.title;
        now.querySelector('.album-caption span').textContent = [genre?.name, album.trackCount && `A면 ${Math.ceil(album.trackCount / 2)}곡`, album.trackCount > 1 && `B면 ${Math.floor(album.trackCount / 2)}곡`].filter(Boolean).join('  ·  ');
      }
      prev.onclick = () => show(-1);
      next.onclick = () => show(1);
      now.onkeydown = e => {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault();
          show(e.key === 'ArrowLeft' ? -1 : 1);
        }
      };
      function restoreSelection() {
        try {
          const saved = sessionStorage.getItem('ailp-selected-album');
          const found = records.findIndex(a => a.id === saved);
          if (found >= 0) index = found;
        } catch {}
        show(0);
      }
      restoreSelection();
      window.addEventListener('pageshow', event => {
        if (event.persisted) restoreSelection();
      });
      now.hidden = false;
    }
    const top = $('#top');
    if (top && !top.dataset.on) { top.dataset.on = 1; const f = () => top.classList.toggle('solid', scrollY > innerHeight * .6); addEventListener('scroll', f, {passive: true}); f(); }
  }
  function hint(g, show) {
    const h = $('#hint');
    if (!show) { h.hidden = true; if (g.id === 'tt' && !dlg().open) $('#room').classList.remove('spin'); return; }
    const r = g.getBoundingClientRect(), room = $('#room').getBoundingClientRect();
    h.textContent = g.getAttribute('aria-label');
    h.style.left = (r.left + r.width / 2 - room.left) + 'px'; h.style.top = (r.top - room.top) + 'px'; h.hidden = false;
    if (g.id === 'tt') $('#room').classList.add('spin');
  }

  addEventListener('DOMContentLoaded', async () => {
    if (document.body.classList.contains('cafe')) document.body.classList.add('night');
    else try { night(localStorage.getItem('ailp-night') === '1'); } catch {}
    draw();
    for (const b of document.querySelectorAll('[data-open]:not(.hit)')) {
      b.addEventListener('click', () => {
        if (b.matches('#scene .acts [data-open="turntable"]')) {
          const selected = $('#now .featured-link[href]');
          if (selected) return location.assign(selected.href);
        }
        open(b.dataset.open, b);
      });
    }
    $('#night').addEventListener('click', () => night(!document.body.classList.contains('night')));
    film();
    $('#close').addEventListener('click', close);
    dlg().addEventListener('click', e => { if (e.target === dlg()) close(); });
    dlg().addEventListener('close', () => { stopSample(); opener?.focus({preventScroll: true}); opener = null; $('#room')?.classList.remove('spin'); history.replaceState(null, '', location.pathname); });
    try { albums = await (await fetch(Api.path('/api/albums'))).json(); } catch { albums = []; }
    draw(); tick(); setInterval(tick, 30000);
    const key = location.hash.slice(1);
    if (ORDER.includes(key)) open(key);
    // 휴대폰: 방 가운데(턴테이블)부터 보이게
    const pan = $('#pan'); if (pan) pan.scrollLeft = (pan.scrollWidth - pan.clientWidth) / 2;
  });
})();
