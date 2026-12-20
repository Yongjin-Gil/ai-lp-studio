'use strict';
// 화면 #/compare/{id}: 실제 WAV 두 개의 같은 후렴을 번갈아 듣고 화성을 검수한다.
// 비교쌍·시작점·판정은 songdesk.2의 comparisons에, WAV와 자동 분석은 docs/song-flow/listening/harmony-ab/{id}/ 파일에 있다.
const CompareView = (() => {
  const H = () => HarmonyAB;
  const VERDICTS = ['', '일치 근거 있음', '일부 일치', '다른 진행으로 들림', '판정 어려움'];
  const FOLDER = id => `docs/song-flow/listening/harmony-ab/${id}/`;
  const fmt = s => `${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, '0')}`;

  function create({box, el, store, runner, notice}) {
    let v = null; // {id, cmp, manifest, player, ctx, buffers, errors, timer}
    const btn = (text, onclick, cls = 'quiet') => el('button', {type: 'button', class: cls, text, onclick});
    const takeOf = s => { const id = v.cmp.sides[s].takeId; return id ? (runner().live(id) || store().read().takes[id] || v.manifest?.sides?.[s]?.take || null) : null; };
    const save = fn => { fn(v.cmp); return H().patch(store(), v.id, fn); };

    function leave() { if (!v) return; clearInterval(v.timer); v.player.destroy(); v = null; }

    async function render(id) {
      if (v && v.id === id) { refresh(); return true; }
      leave();
      let manifest = null;
      try { const r = await fetch(FOLDER(id) + 'manifest.json'); if (r.ok) manifest = await r.json(); } catch { /* not generated yet */ }
      let cmp = store().read().comparisons?.[id] || null;
      if (!cmp && manifest) { // opened in another browser: start from the saved experiment record
        await store().transact(d => { d.comparisons = d.comparisons || {}; d.comparisons[id] = manifest.comparison; return {}; });
        cmp = store().read().comparisons[id];
      }
      if (!cmp) return false;
      const ctx = new AudioContext();
      const me = v = {id, cmp, manifest, ctx, buffers: {}, errors: {}, loading: {}, drawn: '', player: null, timer: null};
      v.player = H().createPlayer(ctx, {onChange: tick});
      v.player.setLength(cmp.section.seconds); v.player.setLoop(cmp.loop); v.player.setVolume(cmp.volume);
      for (const s of H().SIDES) v.player.setStart(s, cmp.sides[s].start);
      draw();
      me.timer = setInterval(tick, 150);
      H().SIDES.forEach(loadAudio);
      return true;
    }

    async function loadAudio(s) {
      const me = v, t = takeOf(s);
      if (me.buffers[s] || me.loading[s] || !t || t.status !== 'succeeded') return;
      me.loading[s] = true; delete me.errors[s];
      const file = me.manifest?.sides?.[s]?.file;
      try {
        const r = await fetch(file ? FOLDER(me.id) + file : t.result.url);
        if (!r.ok) throw new Error('HTTP ' + r.status);
        const b = await me.ctx.decodeAudioData(await r.arrayBuffer());
        if (v !== me) return;
        me.buffers[s] = b; me.player.setBuffer(s, b); levels();
      } catch (e) { if (v === me) me.errors[s] = e.message; }
      if (v === me) { me.loading[s] = false; draw(); }
    }
    function levels() {
      const c = v.cmp, b = v.buffers;
      const m = c.levelMatch && b.A && b.B ? H().matchLevels(...H().SIDES.map(s => H().rms(b[s], c.sides[s].start, c.section.seconds))) : {A: 1, B: 1};
      v.levels = m; H().SIDES.forEach(s => v.player.setLevel(s, m[s]));
    }
    function setStart(s, sec, confirmed = v.cmp.sides[s].confirmed) {
      if (!Number.isFinite(sec)) return drawSides();
      const max = v.buffers[s] ? v.buffers[s].duration - 1 : 600;
      sec = Math.round(Math.min(max, Math.max(0, sec)) * 100) / 100;
      save(c => { c.sides[s].start = sec; c.sides[s].confirmed = confirmed; });
      v.player.setStart(s, sec); levels(); drawSides();
    }
    async function generate(s) {
      const c = v.cmp, id = v.id;
      if (v.busy || !H().canGenerate(c, store().read().takes, s)) return;
      v.busy = true; draw();
      try {
        const out = await runner().startTake({revisionId: c.sides[s].revisionId, onReserved: ({takeId}) => { H().patch(store(), id, x => { x.sides[s].takeId = takeId; }); }});
        await H().patch(store(), id, x => { x.sides[s].takeId = out.takeId; });
      } catch (e) { notice('생성을 시작하지 못했어요: ' + e.message); }
      if (v && v.id === id) { v.busy = false; v.cmp = store().read().comparisons[id]; draw(); }
    }
    // take status changed somewhere
    function refresh() {
      if (!v) return;
      v.cmp = store().read().comparisons?.[v.id] || v.cmp;
      const sig = H().SIDES.map(s => { const t = takeOf(s); return t ? t.status + Math.round((t.lastProgress || 0) * 100) : '-'; }).join();
      if (sig !== v.drawn) draw();
      H().SIDES.forEach(loadAudio);
    }

    function tick() {
      const out = document.getElementById('cmp-now'); if (!v || !out) return;
      const p = v.player.state();
      out.textContent = !p.playing ? '멈춤' : p.mode === 'clip' ? `${p.side} 재생 중 · 후렴 ${p.position.toFixed(1)}초 / ${v.cmp.section.seconds.toFixed(1)}초` : `${p.side} 전체곡 · ${fmt(p.position)}`;
      for (const s of H().SIDES) {
        document.getElementById('cmp-play-' + s)?.setAttribute('aria-pressed', String(p.playing && p.mode === 'clip' && p.side === s));
        const r = document.getElementById('cmp-seek-' + s);
        if (r && p.playing && p.mode === 'full' && p.side === s && document.activeElement !== r) r.value = p.position;
      }
    }
    function sideBox(s) {
      const x = v.cmp.sides[s], ready = !!v.buffers[s];
      const num = el('input', {type: 'number', step: '0.05', min: '0', value: x.start, 'aria-label': `${s} 후렴 시작점(초)`}); num.value = x.start;
      num.onchange = () => setStart(s, num.valueAsNumber);
      const seek = el('input', {type: 'range', id: 'cmp-seek-' + s, min: '0', max: ready ? v.buffers[s].duration : 1, step: '0.1', 'aria-label': `${s} 전체곡 위치`, disabled: !ready}); seek.value = x.start;
      seek.onchange = () => { v.player.full(s, Number(seek.value)); seek.blur(); };
      const ok = el('input', {type: 'checkbox', checked: x.confirmed}); ok.checked = x.confirmed;
      ok.onchange = () => setStart(s, v.cmp.sides[s].start, ok.checked);
      const nudge = d => btn((d > 0 ? '+' : '−') + Math.abs(d), () => setStart(s, v.cmp.sides[s].start + d), 'quiet small');
      return el('div', {class: 'cmp-side'}, el('h3', {text: `${s} 시작점 ${fmt(x.start)} `}, el('span', {class: 'cmp-tag', text: x.confirmed ? '맞춤 확인함' : '예상 위치'})),
        el('div', {class: 'cmp-row'}, nudge(-0.5), nudge(-0.05), num, nudge(0.05), nudge(0.5)),
        el('div', {class: 'cmp-row'}, btn('전체곡 듣기', () => v.player.full(s, Math.max(0, v.cmp.sides[s].start - 5)), 'quiet small'), seek),
        el('div', {class: 'cmp-row'}, btn('지금 위치를 시작점으로', () => { const p = v.player.state(); if (p.playing && p.mode === 'full' && p.side === s) setStart(s, p.position, false); else notice(`${s} 전체곡을 들으면서 눌러 주세요.`); }, 'quiet small')),
        el('label', {class: 'cmp-check'}, ok, ` 첫 훅 ‘${v.cmp.section.hook}’의 첫 박에 맞췄어요`));
    }
    function drawSides() { const d = document.getElementById('cmp-sides'); if (d) d.replaceChildren(...H().SIDES.map(sideBox)); }

    function verdictSelect(value, label, fn) {
      const x = el('select', {'aria-label': label}, ...VERDICTS.map(t => el('option', {value: t, text: t || '아직'}))); x.value = value; x.onchange = () => fn(x.value); return x;
    }
    function table() {
      const c = v.cmp, an = v.manifest?.analysis;
      const cell = (s, i) => { const x = c.sides[s].candidate; return `${x.chords[i]} · 베이스 ${x.bass[i]}`; };
      const heard = (s, i) => el('td', {}, el('small', {text: '자동 분석: ' + (an?.[s]?.bars?.[i] || '없음')}), el('br'), '내 귀: ', verdictSelect(c.judge[s][i], `${s} ${i + 1}마디 판정`, val => save(x => { x.judge[s][i] = val; })));
      return el('div', {class: 'cmp-scroll'}, el('table', {class: 'cmp-table'}, el('thead', {}, el('tr', {}, ...['마디', 'A 기대 코드·베이스', 'A에서 들린 근거', 'B 기대 코드·베이스', 'B에서 들린 근거', '자동 판정'].map(t => el('th', {text: t})))),
        el('tbody', {}, ...[0, 1, 2, 3].map(i => el('tr', {}, el('th', {text: String(i + 1)}), el('td', {text: cell('A', i)}), heard('A', i), el('td', {text: cell('B', i)}), heard('B', i), el('td', {text: an ? `A ${an.A.verdicts[i]} / B ${an.B.verdicts[i]}` : '—'}))))),
        an?.note ? el('p', {class: 'help', text: an.note}) : null);
    }
    function sentBox(s) {
      const x = v.cmp.sides[s], t = takeOf(s);
      if (!t) return el('p', {text: `${s}: 아직 보내지 않았어요.`});
      const line = (H().SENTENCE_RE.exec(t.payload.prompt) || ['(요청에 화성 문장이 없음)'])[0];
      return el('div', {}, el('h3', {text: `${s} · ${x.candidate.name}`}), el('p', {}, '실제 보낸 후렴 문장: ', el('strong', {text: line})),
        el('p', {class: 'help', text: `고른 후보의 마디별 코드 ${x.candidate.chords.join(' | ')} · 베이스 ${x.candidate.bass.join(' | ')} · ${t.ditTokens} / 248토큰 · 시드 요청 ${t.payload.seed ?? '없음'}, 반환 ${t.result?.seed ?? '없음'}`}),
        el('p', {class: 'help', text: `후보 ${x.candidate.id} · 버전 ${x.revisionId} · 테이크 ${t.id} · 작업 ${t.taskId || '없음'}`}), el('pre', {class: 'dit', text: t.payload.prompt}));
    }

    function draw() {
      if (!v) return;
      const c = v.cmp, takes = store().read().takes, open = box().querySelector('#cmp-expect')?.open, openSent = box().querySelector('#cmp-sent')?.open;
      v.drawn = H().SIDES.map(s => { const t = takeOf(s); return t ? t.status + Math.round((t.lastProgress || 0) * 100) : '-'; }).join();
      const gen = H().SIDES.map(s => {
        const t = takeOf(s);
        if (t && t.status === 'succeeded') return v.errors[s] ? el('p', {text: `${s} 음원을 열지 못했어요 (${v.errors[s]}). `}, btn('다시 열기', () => loadAudio(s), 'quiet small')) : v.buffers[s] ? null : el('p', {text: `${s} 음원을 불러오는 중…`});
        if (t) return el('p', {}, `${s}: ${t.status === 'failed' ? '만들지 못했어요' : t.status === 'unknown' ? '요청이 닿았는지 알 수 없어요' : '만드는 중'}${typeof t.lastProgress === 'number' ? ` ${Math.round(t.lastProgress * 100)}%` : ''} `, el('a', {href: '#/take/' + t.id, text: '테이크 보기'}));
        const can = !v.busy && H().canGenerate(c, takes, s);
        return el('p', {}, el('button', {type: 'button', class: can ? 'primary' : 'quiet', disabled: !can, text: `${s} 한 곡 생성`, onclick: () => generate(s)}), s === 'B' && !can ? ' A가 완성되면 만들 수 있어요.' : '');
      });
      const play = s => el('button', {type: 'button', class: 'cmp-play', id: 'cmp-play-' + s, 'aria-pressed': 'false', disabled: !v.buffers[s], text: `${s} 듣기`, onclick: () => v.player.listen(s)});
      const check = (key, label, fn) => { const i = el('input', {type: 'checkbox'}); i.checked = c[key]; i.onchange = () => { save(x => { x[key] = i.checked; }); fn(i.checked); }; return el('label', {class: 'cmp-check'}, i, ' ' + label); };
      const vol = el('input', {type: 'range', min: '0', max: '1', step: '0.05', 'aria-label': '음량'}); vol.value = c.volume;
      vol.oninput = () => v.player.setVolume(Number(vol.value)); vol.onchange = () => save(x => { x.volume = Number(vol.value); });
      const diff = el('select', {'aria-label': '두 진행이 다르게 들리나요'}, ...['', '다르게 들려요', '거의 같게 들려요', '모르겠어요'].map(t => el('option', {value: t, text: t || '아직'}))); diff.value = c.judge.different; diff.onchange = () => save(x => { x.judge.different = diff.value; });
      box().replaceChildren(
        el('div', {class: 'topline'}, c.sides.A.takeId ? el('a', {href: '#/take/' + c.sides.A.takeId, text: '← A 전체곡'}) : el('a', {href: '#/', text: '← 처음으로'}), c.sides.B.takeId ? el('a', {href: '#/take/' + c.sides.B.takeId, text: 'B 전체곡 →'}) : ''),
        el('h1', {id: 'compare-title', text: '같은 후렴 비교'}),
        el('p', {class: 'lead', text: `${c.title} · ${c.section.name} 첫 줄 ‘${c.section.hook}’부터 ${c.section.bars}마디 (${c.section.seconds.toFixed(1)}초)`}),
        ...gen.filter(Boolean),
        el('div', {class: 'cmp-player'}, el('div', {class: 'cmp-row'}, play('A'), play('B'), btn('후렴 처음부터', () => v.player.restart(), 'quiet'), btn('정지', () => v.player.stop(), 'quiet')),
          el('div', {class: 'cmp-row'}, check('loop', '구간 반복', on => v.player.setLoop(on)), el('label', {class: 'cmp-check'}, '음량 ', vol), check('levelMatch', '두 곡 음량 맞추기', () => { levels(); draw(); })),
          el('p', {id: 'cmp-now', role: 'status', text: '멈춤'}),
          c.levelMatch && v.levels ? el('p', {class: 'help', text: `비교할 때만 큰 쪽을 낮춰요: A ${(20 * Math.log10(v.levels.A)).toFixed(1)} dB, B ${(20 * Math.log10(v.levels.B)).toFixed(1)} dB. 파일은 그대로예요.`}) : null,
          el('p', {class: 'help', text: '재생 중에 A/B를 누르면 시작점에서 같은 시간만큼 지난 자리로 바뀌어요. 마디가 맞는지는 확인된 것이 아니니, 어긋나면 ‘후렴 처음부터’로 비교하세요.'})),
        el('h2', {text: '후렴 시작점 맞추기'}), el('div', {id: 'cmp-sides', class: 'cmp-sides'}),
        el('h2', {text: '먼저 귀로 비교하기'}),
        el('ol', {class: 'cmp-q'}, ...(v.manifest?.questions || [
          '시작하자마자: 첫 마디가 집에 온 듯 편안한가요, 어둡고 쓸쓸한가요?',
          '첫째 → 둘째 마디: 가장 낮은 소리(베이스)가 바로 옆 음으로 살짝 내려오나요, 뚝 떨어지나요?',
          '넷째 마디 끝: 부드럽게 쉬는 느낌인가요, 다음 마디를 기다리는 느낌인가요?']).map(t => el('li', {text: t}))),
        el('p', {}, '두 진행이 다르게 들리나요? ', diff),
        el('details', {id: 'cmp-expect', open: !!open}, el('summary', {text: '기대 진행 보기'}), table()),
        el('details', {id: 'cmp-sent', open: !!openSent}, el('summary', {text: '전송 확인 · 엔진에 실제로 보낸 요청'}), el('p', {class: 'help', text: '보냈다는 기록일 뿐, 녹음에서 그 코드가 들린다는 뜻은 아니에요.'}), sentBox('A'), sentBox('B')));
      drawSides(); tick();
    }
    return {render, leave, refresh};
  }
  return {create};
})();
