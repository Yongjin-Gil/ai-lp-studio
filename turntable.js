'use strict';
// 턴테이블: turntable.html#<앨범 id>. 앨범에서 고른 버전을 A면·B면으로 나눠 LP처럼 튼다.
// 바늘을 올리면 판이 돌기 시작하고, 들어가는 홈의 잡음 뒤에 노래가 나온다. 톤암은 면이 진행될수록 안쪽으로 들어간다.
(() => {
  const $ = id => document.getElementById(id);
  const audio = $('audio'), arm = $('arm'), disc = $('disc');
  const SVGNS = 'http://www.w3.org/2000/svg';
  // 좌표는 #tt의 600 × 450 viewBox 기준
  const CENTER = [222, 217], PIVOT = [527, 74], TIP = [505, 357];
  const ARM = Math.hypot(TIP[0] - PIVOT[0], TIP[1] - PIVOT[1]);
  const RPM = 33.333, LEAD = 1600, GAP = 2200; // 들어가는 홈, 곡 사이 홈(ms)
  const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  // 휴대폰은 화면이 꺼지면 Web Audio와 타이머가 멈춘다. 그래서 노래는 거치지 않고 바로 내보내고, 기다림은 화면이 꺼지는 순간 끝낸다
  const phone = matchMedia('(pointer:coarse)').matches;
  const sleep = ms => (phone && document.hidden) ? Promise.resolve() : new Promise(r => {
    const done = () => { clearTimeout(timer); document.removeEventListener('visibilitychange', done); r(); };
    const timer = setTimeout(done, ms);
    if (phone) document.addEventListener('visibilitychange', done);
  });

  // 바늘 끝이 판 중심에서 r만큼 떨어지는 톤암 각도. 0도는 쉬는 자리(판 밖)다.
  const base = Math.atan2(TIP[1] - PIVOT[1], TIP[0] - PIVOT[0]);
  function tip(deg) { const a = base + deg * Math.PI / 180; return [PIVOT[0] + ARM * Math.cos(a), PIVOT[1] + ARM * Math.sin(a)]; }
  function angleFor(r) { let lo = 0, hi = 64; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2, [x, y] = tip(m); (Math.hypot(x - CENTER[0], y - CENTER[1]) > r ? lo = m : hi = m); } return lo; }
  const OUTER = angleFor(178), INNER = angleFor(86), REST = -4;

  // 홈: 곡 사이마다 조금 더 밝은 띠(곡 사이 빈 홈)를 둔다.
  function drawGrooves(durations) {
    const g = $('grooves'); g.replaceChildren();
    const total = durations.reduce((a, b) => a + b, 0) || 1;
    let t = 0;
    for (const d of durations.slice(0, -1)) {
      t += d;
      const r = 178 - (178 - 86) * (t / total), c = document.createElementNS(SVGNS, 'circle');
      Object.entries({cx: CENTER[0], cy: CENTER[1], r, fill: 'none', stroke: '#e8d6ba', 'stroke-width': .55, opacity: .22}).forEach(([k, v]) => c.setAttribute(k, v));
      g.append(c);
    }
  }

  // ---- 소리: 노래 → 따뜻한 음색 → 출력, 그리고 판 잡음 ----
  let ctx = null, warm = null, noise = null, noiseGain = null;
  function audioSetup() {
    if (ctx) return;
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    const low = ctx.createBiquadFilter(); low.type = 'lowshelf'; low.frequency.value = 160;
    const high = ctx.createBiquadFilter(); high.type = 'highshelf'; high.frequency.value = 9000;
    warm = {low, high};
    if (!phone) ctx.createMediaElementSource(audio).connect(low).connect(high).connect(ctx.destination); // 휴대폰에서는 잡음만 ctx로 낸다
    // 잡음 4초: 아주 작은 쉬익 소리 + 가끔 '틱'
    const len = ctx.sampleRate * 4, buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch); let last = 0;
      for (let i = 0; i < len; i++) {
        last = last * .97 + (Math.random() * 2 - 1) * .03; d[i] = last * .5;
        if (Math.random() < .00025) { const a = (Math.random() * .5 + .2) * (Math.random() < .5 ? -1 : 1); for (let k = 0; k < 40 && i + k < len; k++) d[i + k] += a * Math.exp(-k / 6); }
      }
    }
    noise = ctx.createBufferSource(); noise.buffer = buf; noise.loop = true;
    noiseGain = ctx.createGain(); noiseGain.gain.value = 0;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 700;
    noise.connect(hp).connect(noiseGain).connect(ctx.destination); noise.start();
    applyAnalog();
  }
  function applyAnalog() {
    if (!warm) return;
    const on = $('analog').checked;
    warm.low.gain.value = on ? 2.5 : 0; warm.high.gain.value = on ? -3 : 0;
    setNoise(state.needle ? 1 : 0);
  }
  // 휴대폰에서는 ctx가 깨어나기를 기다리지 않는다(잠금 화면에서 누르면 깨어나지 못한다)
  async function wakeAudio() {
    audioSetup(); if (ctx.state === 'running') return;
    if (!phone) await ctx.resume(); else if (!document.hidden) ctx.resume().catch(() => {});
  }
  if (phone) document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    (document.hidden ? ctx.suspend() : ctx.resume()).catch(() => {});
  });
  function setNoise(level) {
    if (!noiseGain) return;
    const v = $('analog').checked ? level * .5 : 0;
    noiseGain.gain.setTargetAtTime(v, ctx.currentTime, .08);
  }

  // ---- 판 돌리기: 켜고 끌 때 서서히 빨라지고 느려진다 ----
  let angle = 0, speed = 0, target = 0, lastT = 0;
  function spin(t) {
    const dt = lastT ? (t - lastT) / 1000 : 0; lastT = t;
    speed += (target - speed) * Math.min(1, dt * 2.2);
    angle = (angle + speed * dt) % 360;
    disc.style.transform = `rotate(${angle}deg)`;
    requestAnimationFrame(spin);
  }
  requestAnimationFrame(spin);
  const motor = on => { target = on ? RPM * 6 : 0; $('lamp').classList.toggle('on', on); };

  // ---- 상태 ----
  const state = {album: null, tracks: [], side: 0, index: -1, needle: false, busy: false, run: 0, heard: new Set(), trail: []}; // heard·trail: 랜덤 재생에서 이미 튼 곡과 튼 순서
  const sideOf = i => (i < Math.ceil(state.tracks.length / 2) ? 0 : 1);
  const sideTracks = s => state.tracks.filter((_, i) => sideOf(i) === s);
  const dur = t => t.seconds || t.durationSec || 120;

  function setArm(deg, tracking = false) { arm.classList.toggle('tracking', tracking); arm.style.transform = `rotate(${deg}deg)`; }
  function armForProgress() {
    if (!state.needle || state.index < 0) return;
    const list = sideTracks(state.side), first = state.tracks.indexOf(list[0]);
    const before = list.slice(0, state.index - first).reduce((s, t) => s + dur(t), 0);
    const total = list.reduce((s, t) => s + dur(t), 0) || 1;
    const p = Math.min(1, (before + (audio.currentTime || 0)) / total);
    setArm(OUTER + (INNER - OUTER) * p, true);
  }
  // ---- 재생 막대와 5초 감기 ----
  function drawBar() {
    const len = audio.duration || 0, live = state.index >= 0 && len > 0, now = live ? audio.currentTime : 0;
    for (const id of ['bar', 'words-bar']) {
      const b = $(id), p = live ? now / len * 100 : 0;
      b.disabled = !live; b.value = p; b.style.setProperty('--p', p + '%');
      b.setAttribute('aria-valuetext', `${mmss(now)} / ${mmss(len)}`);
    }
  }
  function seekTo(sec) {
    if (state.index < 0 || !audio.duration) return;
    const again = audio.ended; // 곡이 끝나고 다음 곡을 기다리던 중이면 다음 곡으로 넘어가지 않고 이 곡을 잇는다
    audio.currentTime = Math.max(0, Math.min(audio.duration - .2, sec));
    if (again && state.needle) { state.run++; audio.play(); }
    drawBar(); armForProgress(); followLyrics();
  }
  for (const id of ['bar', 'words-bar']) $(id).oninput = e => seekTo(e.target.value / 100 * audio.duration);
  for (const e of ['timeupdate', 'loadedmetadata', 'emptied', 'seeked']) audio.addEventListener(e, drawBar);
  audio.addEventListener('timeupdate', armForProgress);
  audio.addEventListener('loadedmetadata', () => { const t = state.tracks[state.index]; if (t && audio.duration) { t.seconds = audio.duration; drawList(); } });

  function drawLabel() {
    $('label-side').textContent = state.side ? 'SIDE B' : 'SIDE A';
    $('flip').textContent = state.side ? 'A면으로 뒤집기' : 'B면으로 뒤집기';
    drawGrooves(sideTracks(state.side).map(dur));
  }
  // ---- 가사: 노래를 따라가는 세 줄, 누르면 전체 가사 ----
  const words = $('words');
  let shown = null, lineAt = null, firstLine = 0; // 화면에 그린 곡, 지금 줄(줄 사이가 길게 비면 -1), 세 줄 가운데 첫 줄의 번호
  const lyricTrack = () => state.tracks[state.index] || sideTracks(state.side)[0]; // 고른 곡이 없으면 이 면의 첫 곡
  function drawLyrics() {
    const t = lyricTrack(); if (!t || t === shown) return;
    shown = t; lineAt = null;
    $('lines').hidden = !t.lines.length;
    if (!t.lines.length && words.open) words.close();
    $('words-title').textContent = t.title; $('words-album').textContent = state.album.title;
    $('words-list').replaceChildren(...t.lines.map((l, i) => {
      const li = document.createElement('li'); if (l.gap) li.className = 'gap';
      const b = document.createElement(t.times ? 'button' : 'span'); b.textContent = l.text;
      if (t.times) { b.type = 'button'; b.onclick = () => seekLine(t, i); }
      li.append(b); return li;
    }));
    $('words-list').scrollTop = 0;
    followLyrics();
  }
  // 이 줄부터 듣기. 멈춰 있었다면 바늘을 내리고 그 자리에서 시작한다.
  async function seekLine(t, i) {
    const at = Math.max(0, t.times[i][0] - .15), k = state.tracks.indexOf(t);
    if (state.index !== k || !audio.src || !audio.duration) return playFrom(k, at);
    seekTo(at);
    if (audio.paused && !state.needle) resume();
  }
  function followLyrics() {
    const t = lyricTrack(); if (!t || !t.lines.length) return;
    const live = state.index >= 0, now = live ? audio.currentTime || 0 : 0;
    $('words-now').textContent = mmss(now); $('words-end').textContent = mmss(dur(t));
    let at = -1, next = 0;
    if (t.times) {
      next = t.times.findIndex(x => x[0] > now + .2); if (next < 0) next = t.lines.length;
      at = next - 1;
      // 간주: 부르던 줄이 끝나고 2초가 지났는데 다음 줄까지 2초 넘게 남았으면 밝은 줄 없이 앞뒤 가사만 둔다
      if (at >= 0 && now > t.times[at][1] + 2 && (next === t.lines.length || t.times[next][0] - now > 2)) at = -1;
    }
    const key = at >= 0 ? at : -1 - next;
    if (key === lineAt) return;
    lineAt = key;
    const text = i => t.lines[i]?.text || '', first = !t.times ? 0 : at >= 0 ? at - 1 : Math.max(0, next - 1);
    firstLine = first;
    [...$('lines').children].forEach((s, i) => { s.textContent = text(first + i); s.className = at >= 0 && i === 1 ? 'on' : ''; });
    [...$('words-list').children].forEach((li, i) => { li.classList.toggle('on', i === at); if (i === at) li.setAttribute('aria-current', 'true'); else li.removeAttribute('aria-current'); });
    if (words.open) centerLine();
  }
  function centerLine(smooth = true) {
    const list = $('words-list'), li = list.querySelector('.on'); if (!li || Date.now() < readingUntil) return;
    list.scrollTo({top: li.offsetTop - list.clientHeight * .38, behavior: smooth && !matchMedia('(prefers-reduced-motion:reduce)').matches ? 'smooth' : 'auto'});
  }
  let readingUntil = 0; // 직접 넘겨 읽는 동안에는 4초 동안 따라가지 않는다
  for (const e of ['wheel', 'touchmove']) $('words-list').addEventListener(e, () => { readingUntil = Date.now() + 4000; }, {passive: true});
  $('lines').onclick = e => {
    // 휴대폰에서 듣다가 멈췄을 때는 누른 줄부터 다시 튼다. 그 밖에는 전체 가사를 연다
    const t = lyricTrack(), i = firstLine + [...$('lines').children].indexOf(e.target);
    if (matchMedia('(max-width:860px)').matches && state.index >= 0 && !state.needle && t.times && e.target !== $('lines') && t.lines[i]) return seekLine(t, i);
    openWords();
  };
  const openWords = () => { $('words-art').innerHTML = LpCover.svg(state.album); readingUntil = 0; words.showModal(); centerLine(false); };
  $('words-close').onclick = () => words.close();
  // 창 바깥을 누르면 닫는다. 휴대폰은 창이 화면을 꽉 채우므로 창 안의 빈 곳도 여백으로 본다
  const blank = e => e.target === words || (matchMedia('(max-width:860px)').matches && !e.target.closest('button,input,#words-list span,#words h2,#words p'));
  let pressed = false; // 재생 막대를 끌다가 바깥에서 손을 떼도 닫히지 않게, 누른 곳도 여백이어야 한다
  words.addEventListener('pointerdown', e => { pressed = blank(e); });
  words.addEventListener('click', e => { if (pressed && blank(e)) words.close(); pressed = false; });
  $('words-play').onclick = () => $('play').click();
  setInterval(() => { if (!audio.paused) followLyrics(); }, 100); // timeupdate는 0.25초마다라 줄이 늦게 바뀐다
  audio.addEventListener('seeked', followLyrics);
  function drawList() {
    drawLyrics();
    const box = $('sides'); box.replaceChildren();
    [0, 1].forEach(s => {
      const list = sideTracks(s); if (!list.length) return;
      const sec = document.createElement('section'); sec.className = 'side';
      sec.innerHTML = `<h2>Side ${s ? 'B' : 'A'}</h2>`;
      const ol = document.createElement('ol');
      for (const t of list) {
        const i = state.tracks.indexOf(t), li = document.createElement('li');
        li.className = (i === state.index ? 'on ' : '') + (t.url ? '' : 'missing');
        const b = document.createElement('button'); b.type = 'button';
        b.innerHTML = `<span class="n">${t.no}</span><span class="t"></span><span class="d">${t.url ? mmss(dur(t)) : '노래 없음'}</span>`;
        b.querySelector('.t').textContent = t.title;
        if (t.url) b.onclick = () => playFrom(i); else b.disabled = true;
        li.append(b); ol.append(li);
      }
      sec.append(ol); box.append(sec);
    });
  }
  function drawNow(text) {
    const t = state.tracks[state.index];
    $('now').innerHTML = '';
    if (text) { $('now').textContent = text; return; }
    if (!t) return;
    $('now').append(`${t.no}. ${t.title}`);
    const s = document.createElement('small'); s.textContent = state.side ? 'B면' : 'A면'; $('now').append(s);
    nowPlaying(t);
  }
  // ⏸ 같은 글자는 휴대폰에서 이모지로 바뀌어 보이므로 그림으로 그린다
  const icon = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  const PLAY = icon('M8 5v14l11-7z'), PAUSE = icon('M7 5h3.5v14H7zM13.5 5H17v14h-3.5z');
  // 잠금 화면에 곡 이름과 표지, 재생 버튼을 보여 준다
  const session = navigator.mediaSession;
  function nowPlaying(t) {
    if (!session || !window.MediaMetadata) return;
    session.metadata = new MediaMetadata({title: t.title, artist: 'AI LP', album: state.album.title,
      artwork: [{src: new URL(`showcase/readme/${state.album.subgenreId}.jpg`, location.href).href, sizes: '540x540', type: 'image/jpeg'}]});
  }
  if (session) for (const [name, act] of [
    ['play', () => { if (!state.needle) resume(); }], ['pause', () => lift()],
    ['nexttrack', () => $('next').click()], ['previoustrack', () => $('prev').click()],
    ['seekto', e => seekTo(e.seekTime)],
  ]) try { session.setActionHandler(name, act); } catch {}
  const drawPlay = () => {
    if (session) session.playbackState = state.needle ? 'playing' : state.index < 0 ? 'none' : 'paused';
     $('play').innerHTML = $('words-play').innerHTML = state.needle ? PAUSE : PLAY; $('play').setAttribute('aria-label', state.needle ? '바늘 들기' : '바늘 내리기'); $('words-play').setAttribute('aria-label', state.needle ? '멈추기' : '재생'); };

  // ---- 동작 ----
  async function flipTo(side) {
    if (state.side === side) return;
    await lift();
    const vinyl = $('vinyl');
    vinyl.classList.remove('flip');
    void vinyl.getBoundingClientRect();
    vinyl.classList.add('flip');
    await sleep(450); state.side = side; drawLabel(); await sleep(450);
  }
  async function lift() {
    state.run++; audio.pause(); state.needle = false; setNoise(0); setArm(REST); motor(false); drawPlay();
    await sleep(300);
  }
  async function playFrom(i, at = 0) {
    const t = state.tracks[i]; if (!t?.url) return;
    state.heard.add(i);
    await wakeAudio();
    if (sideOf(i) !== state.side) { const before = state.run; await flipTo(sideOf(i)); if (state.run !== before + 1) return; } // 뒤집는 사이에 다른 버튼을 눌렀으면 그만둔다
    const my = ++state.run;
    state.index = i; drawList(); drawNow();
    audio.src = t.url; audio.load();
    motor(true);
    // 판 바깥 홈으로 바늘을 옮겨 내리고, 들어가는 홈의 잡음 뒤에 노래가 나온다
    const list = sideTracks(state.side), first = state.tracks.indexOf(list[0]);
    const before = list.slice(0, i - first).reduce((s, x) => s + dur(x), 0), total = list.reduce((s, x) => s + dur(x), 0) || 1;
    setArm(OUTER + (INNER - OUTER) * before / total);
    await sleep(1100); if (my !== state.run) return;
    state.needle = true; setNoise(1); drawPlay();
    await sleep(LEAD); if (my !== state.run) return;
    if (at) audio.currentTime = at;
    try { await audio.play(); } catch { drawNow('재생하지 못했어요. 다시 눌러 주세요.'); }
  }
  async function resume() {
    if (state.index < 0 && mode('shuffle')) {
      let i = randomNext(false);
      if (i < 0) { state.tracks.forEach((t, k) => { if (sideOf(k) === state.side) state.heard.delete(k); }); i = randomNext(false); }
      if (i >= 0) return playFrom(i);
    }
    if (state.index < 0) { const i = state.tracks.findIndex(t => t.url && sideOf(state.tracks.indexOf(t)) === state.side); return playFrom(i >= 0 ? i : state.tracks.findIndex(t => t.url)); }
    await wakeAudio();
    const my = ++state.run; motor(true); await sleep(700); if (my !== state.run) return;
    state.needle = true; setNoise(1); drawPlay(); armForProgress(); await sleep(500); if (my !== state.run) return;
    audio.play();
  }
  // ---- 재생 방식: 한 곡 반복, 랜덤, 자동 판 뒤집기 (고른 것을 기억한다) ----
  const mode = id => $(id).checked;
  for (const id of ['repeat', 'shuffle', 'autoflip']) {
    try { $(id).checked = localStorage.getItem('ailp-' + id) === '1'; } catch {}
    $(id).addEventListener('change', () => { try { localStorage.setItem('ailp-' + id, mode(id) ? '1' : '0'); } catch {} });
  }
  $('shuffle').addEventListener('change', () => { state.heard = new Set(state.index >= 0 ? [state.index] : []); state.trail = []; });
  // 아직 안 튼 곡 가운데 하나. 자동 뒤집기가 꺼져 있으면 지금 면에서만 고른다. 없으면 -1
  function randomNext(anySide) {
    const pool = state.tracks.map((t, i) => i).filter(i => state.tracks[i].url && i !== state.index && !state.heard.has(i) && (anySide || sideOf(i) === state.side));
    return pool.length ? pool[Math.floor(Math.random() * pool.length)] : -1;
  }
  audio.addEventListener('ended', async () => {
    const my = state.run;
    if (mode('repeat')) {
      await sleep(GAP); if (my !== state.run) return;
      audio.currentTime = 0; audio.play(); return;
    }
    const next = mode('shuffle') ? randomNext(mode('autoflip')) : state.index + 1;
    if (mode('shuffle') && next >= 0) {
      await sleep(GAP); if (my !== state.run) return;
      state.trail.push(state.index); playFrom(next); return;
    }
    if (mode('shuffle')) {
      const rest = state.tracks.some((t, i) => t.url && !state.heard.has(i));
      setArm(INNER + 1.2, true); await sleep(2600); if (my !== state.run) return;
      await lift(); state.index = -1; state.trail = []; if (!rest) state.heard.clear(); drawList(); drawBar();
      drawNow(rest ? `${state.side ? 'B' : 'A'}면이 끝났어요. 판을 뒤집어 반대 면을 들어 보세요.` : '앨범이 끝났어요.'); return;
    }
    if (mode('autoflip') && next < state.tracks.length && sideOf(next) !== state.side) {
      const to = state.tracks.findIndex((t, i) => i >= next && t.url);
      if (to >= 0) { setArm(INNER + 1.2, true); await sleep(2600); if (my !== state.run) return; playFrom(to); return; }
    }
    // 면이 끝나면 바늘이 안쪽 홈을 맴돌다 올라간다. 뒤집는 것은 듣는 사람이 한다.
    if (next >= state.tracks.length || sideOf(next) !== state.side) {
      setArm(INNER + 1.2, true); await sleep(2600); if (my !== state.run) return;
      await lift(); state.index = -1; drawList(); drawBar();
      drawNow(next < state.tracks.length ? 'A면이 끝났어요. 판을 뒤집어 B면을 들어 보세요.' : '앨범이 끝났어요.');
      return;
    }
    await sleep(GAP); if (my !== state.run || !state.tracks[next].url) return;
    state.index = next; drawList(); drawNow(); audio.src = state.tracks[next].url; audio.play();
  });

  $('play').onclick = () => (state.needle ? lift() : resume());
  $('next').onclick = () => {
    if (mode('shuffle')) {
      let i = randomNext(mode('autoflip'));
      if (i < 0) i = randomNext(true);
      if (i < 0) { state.heard.clear(); i = randomNext(true); }
      if (i >= 0) { if (state.index >= 0) state.trail.push(state.index); playFrom(i); }
      return;
    }
    const i = state.tracks.findIndex((t, k) => k > state.index && t.url); if (i >= 0) playFrom(i);
  };
  $('prev').onclick = () => { if (audio.currentTime > 4 && state.index >= 0) { seekTo(0); return; } if (mode('shuffle') && state.trail.length) return playFrom(state.trail.pop()); for (let k = state.index - 1; k >= 0; k--) if (state.tracks[k].url) return playFrom(k); };
  $('flip').onclick = async () => { const to = 1 - state.side; await flipTo(to); state.index = -1; drawList(); drawBar(); drawNow(`${to ? 'B' : 'A'}면이에요. ▶을 누르면 첫 곡부터 나와요.`); };
  $('analog').onchange = applyAnalog;
  addEventListener('keydown', e => {
    if ((e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
    e.preventDefault(); seekTo(audio.currentTime + (e.key === 'ArrowLeft' ? -5 : 5)); // 막대에 초점이 있어도 똑같이 5초
  });
  addEventListener('keydown', e => { if (e.code === 'Space' && !/INPUT|BUTTON/.test(document.activeElement.tagName)) { e.preventDefault(); $('play').click(); } });

  // ---- 불러오기 ----
  // 시각은 잰 노래와 지금 고른 버전이 같고 줄 수도 같을 때만 쓴다(가사나 버전을 바꾸면 어긋난다)
  function lyricsOf(t, timed, takeId) {
    const lines = [];
    let gap = false;
    for (const raw of (t.lyricsText || t.draft?.lyrics || '').split('\n')) {
      const text = raw.trim();
      if (!text || /^\[[^\]]*\]$/.test(text)) { gap = lines.length > 0; continue; }
      lines.push({text, gap}); gap = false;
    }
    return {lines, times: timed && timed.takeId === takeId && timed.lines.length === lines.length ? timed.lines : null};
  }
  async function load() {
    const id = decodeURIComponent(location.hash.slice(1));
    if (!id) { location.href = 'room.html#turntable'; return; }
    $('back').href = 'room.html#albums';
    $('back').textContent = '← 음악실';
    let a;
    const fail = text => { $('empty').hidden = false; $('empty').innerHTML = ''; $('empty').append(text, ' ', Object.assign(document.createElement('a'), {href: 'room.html#turntable', textContent: '음악실에서 다른 앨범 고르기 →'})); };
    try { const r = await fetch(Api.path('/api/albums/' + encodeURIComponent(id))); if (r.status === 404) return fail('이 앨범을 찾을 수 없어요.'); if (!r.ok) throw 0; a = await r.json(); }
    catch { return fail('앨범을 불러오지 못했어요. 잠시 뒤 새로고침해 주세요.'); }
    state.album = a;
    let times = null; // 줄마다 부르기 시작하는 시각. 없으면 가사만 보인다
    try { const r = await fetch('showcase/lyric-times.json'); if (r.ok) times = await r.json(); } catch {}
    try { sessionStorage.setItem('ailp-selected-album', a.id); } catch {}
    document.title = `${a.title} · 턴테이블`;
    const L = LpCover.look(a);
    $('label').setAttribute('fill', L.label);
    for (const n of ['label-side', 'label-title', 'label-sub']) $(n).setAttribute('fill', L.ink);
    const labelTitle = $('label-title');
    labelTitle.textContent = a.title;
    labelTitle.style.fontSize = Math.min(12, 104 / a.title.length) + 'px';
    $('sleeve').replaceChildren(LpCover.sleeve(a));
    $('title').textContent = a.title; $('speaker').textContent = a.narrative || '';
    state.tracks = (a.tracks || []).filter(t => !t.hold).map((t, at) => {
      const k = (t.takes || []).find(x => x.id === t.pick && x.status === 'done');
      // 완성(마스터링)한 곡이 지금 고른 버전과 같으면 그 파일을 튼다
      const fin = a.finished?.status === 'done' && a.finished.tracks.find(x => x.no === t.no && x.takeId === k?.id);
      const url = fin ? Api.path(`/api/albums/${encodeURIComponent(a.id)}/final/${t.no}`) : k ? `/api/albums/${encodeURIComponent(a.id)}/audio/${encodeURIComponent(k.id)}` : null;
      return {no: at + 1, title: t.title, durationSec: fin ? fin.seconds : t.durationSec, url, ...lyricsOf(t, times?.[a.id]?.[t.no], k?.id)};
    });
    if (!state.tracks.some(t => t.url)) { $('empty').hidden = false; $('empty').textContent = '아직 완성된 노래가 없어요.'; $('play').disabled = true; }
    $('flip').hidden = state.tracks.length < 2;
    setArm(REST); drawLabel(); drawList(); drawPlay();
    drawNow('▶을 누르면 바늘이 내려가요.');
  }
  addEventListener('hashchange', () => location.reload());
  load();
})();
