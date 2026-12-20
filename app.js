'use strict';
const E=BeatEngine, $=id=>document.getElementById(id);
const colors=['#bfd486','#ecac82','#9fc9d2','#d8b1d3','#c6badc'];
let preset=E.presets[0], context, source, start=0, offset=0, animation, action=0;
const cache=new Map(), mixes={};
const sessions=E.presets.map(p=>({...p}));
for(const r of recommendations){
  const tracks=sessions[0].tracks.map(t=>({...t}));
  const descriptions=[
    [['Pulse','a steady backbeat'],['Tick','a backbeat with ticking hats']],
    [['Moving bass','a moving bass pulse'],['Root & fifth','a root and fifth pattern']],
    [['Main chords','a repeating chord figure'],['Split chords','alternating chord accents']],
    [['Strum','rhythmic chord strokes'],['Pick','a picked chord-tone line']]
  ];
  tracks.forEach((t,i)=>t.options=descriptions[i]);
  tracks.push({name:'멜로디',options:[['기본 훅','a recurring melodic motif'],['응답 변형','a melodic motif with a lifted answering note']]});
  sessions.push({...r,beats:4,tracks,guide:true,lift:1});
}
preset=sessions.find(p=>p.id===recommendations[0].id);
for(const p of sessions)mixes[p.id]=p.tracks.map((_,i)=>({
  variant:p.guide&&((i===3&&p.pattern===2)||(i===0&&p.pattern===1))?1:0,muted:!p.guide&&i>=3,solo:false,level:.85,
  ...(p.guide?{instrument:p.sounds[i][0],technique:p.sounds[i][1]}:{})
}));
try{
  const saved=JSON.parse(localStorage.getItem('loopdesk.1')||'null');
  if(saved){
    for(const p of sessions){
      const tuning=saved.tunings?.[p.id];
      if(tuning && validBpm(tuning.bpm) && typeof tuning.key==='string'){
        const [tonic,mode]=tuning.key.split(' ');
        if(E.tonics.includes(tonic)&&['major','minor'].includes(mode)){
          if(p.guide&&[0,1,2].includes(tuning.lift))p.lift=tuning.lift;
          p.bpm=tuning.bpm;p.key=tonic+' '+mode;
          if(Array.isArray(tuning.progression)&&tuning.progression.length===8&&tuning.progression.every(d=>Number.isInteger(d)&&d>=0&&d<7))p.progression=tuning.progression;
          if(typeof tuning.sevenths==='boolean')p.sevenths=tuning.sevenths;
        }
      }
    }
    for(const p of sessions)p.tracks.forEach((_,i)=>{
      const s=saved.mixes?.[p.id]?.[i];
      if(s && [0,1].includes(s.variant)&&typeof s.muted==='boolean'&&Number.isFinite(s.level)&&s.level>=0&&s.level<=1)mixes[p.id][i]=s;
    });
    preset=sessions.find(p=>p.id===saved.id)||preset;
  }
}catch{}
const state=()=>mixes[preset.id];
const duration=()=>Math.round(E.rate*8*preset.beats*60/preset.bpm)/E.rate;
function validBpm(n){return Number.isInteger(n)&&n>=40&&n<=240;}
function save(){const tunings=Object.fromEntries(sessions.map(p=>[p.id,{bpm:p.bpm,key:p.key,progression:p.progression,sevenths:p.sevenths,lift:p.lift}]));try{localStorage.setItem('loopdesk.1',JSON.stringify({id:preset.id,mixes,tunings}));}catch{}}
function pcm(){
  const stems=preset.tracks.map((_,i)=>{
    const s=state()[i],v=s.variant;
    const key=[preset.id,preset.bpm,preset.key,preset.lift,E.progression(preset),E.usesSevenths(preset),v,s.instrument,s.technique].join('/');
    if(cache.get(i)?.key!==key)cache.set(i,{key,data:E.renderTrack(preset,i,v,s)});
    return cache.get(i).data;
  });
  return E.mix(stems,state());
}
function position(){return source?(context.currentTime-start)%source.buffer.duration:offset;}
function drawTime(){
  const t=Math.max(0,position());
  $('time').textContent='00:'+String(Math.floor(t)).padStart(2,'0');
  document.querySelectorAll('.cursor').forEach(c=>c.style.left=(t/duration()*100)+'%');
  if(source)animation=requestAnimationFrame(drawTime);
}
function stop(){
  cancelAnimationFrame(animation);
  if(source){offset=position();source.stop();source.disconnect();source=null;}
  $('play').textContent='▶ 재생';
}
function playBuffer(){
  const data=pcm(), buffer=context.createBuffer(1,data.length,E.rate);
  buffer.copyToChannel(data,0);
  const fraction=source?position()/source.buffer.duration:null;
  stop();
  if(fraction!==null)offset=fraction*buffer.duration;
  source=context.createBufferSource();source.buffer=buffer;source.loop=true;
  source.connect(context.destination);source.start(0,offset);
  start=context.currentTime-offset;$('play').textContent='Ⅱ 일시정지';drawTime();
}
$('play').onclick=async()=>{
  const request=++action;
  if(source){stop();return;}
  try{context ||= new AudioContext();await context.resume();if(action===request)playBuffer();}
  catch{$('status').textContent='오디오를 시작할 수 없습니다. 브라우저의 오디오 권한을 확인하세요.';}
};
function updateOutput(){
  const text=E.prompt(preset,state());
  $('prompt').textContent=text||'들리는 트랙을 하나 이상 켜 주세요.';
  for(const id of ['copy','txt','wav'])$(id).disabled=!text;
}
function changed(){
  save();updateOutput();preset.tracks.forEach((_,i)=>lane(i));$('status').textContent='';
  if(source)playBuffer();
}
function lane(i){
  const canvas=$('lane'+i),g=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
  g.clearRect(0,0,w,h);g.fillStyle='#454c40';
  for(let b=0;b<8;b++)g.fillRect(b*w/8,0,2,h);
  const s=state()[i],events=E.score(preset,i,s.variant),notes=events.map(e=>e.note);
  const low=Math.min(...notes),range=Math.max(1,Math.max(...notes)-low);
  g.fillStyle=colors[i];g.globalAlpha=E.audible(state(),i)?.24+.76*s.level:.13;
  for(const ev of events){
    const x=ev.beat/(8*preset.beats)*w,y=8+(1-(ev.note-low)/range)*30;
    g.fillRect(x,y,Math.max(3,ev.len/(8*preset.beats)*w-1),5);
  }
  g.globalAlpha=1;
}
function cover(c,i){
  const g=c.getContext('2d'),colors=['#c5da8d','#e9b28e','#a2c4ce'];
  g.fillStyle=colors[i];g.fillRect(0,0,160,160);g.strokeStyle='#293326';g.lineWidth=2.3;
  for(let j=0;j<28;j++){
    g.beginPath();
    if(!i)g.arc(58,105,5+j*3.8,0,2*Math.PI);
    else for(let x=-2;x<=162;x+=2){
      const y=i===1?j*5.8+29*Math.sin(x/31+j*.075):j*6.7+22*Math.cos(x/34)+8*Math.sin(x/16+j*.14);
      if(x===-2)g.moveTo(x,y);else g.lineTo(x,y);
    }
    g.stroke();
  }
}
function harmonyChanged(){
  renderHarmony();
  changed();
}
function renderHarmony(){
  const degrees=E.progression(preset);
  const form=$('form');
  form.replaceChildren(new Option('직접 편집','custom'));
  for(const [id,[name,sequence]] of Object.entries(E.forms)){
    form.add(new Option(name,id));
    if(sequence.every((d,i)=>d===degrees[i]))form.value=id;
  }
  form.onchange=()=>{
    if(form.value==='custom'){$('chords').querySelector('select').focus();return;}
    preset.progression=[...E.forms[form.value][1]];harmonyChanged();
  };
  $('voicing').value=E.usesSevenths(preset)?'7':'3';
  $('voicing').onchange=()=>{preset.sevenths=$('voicing').value==='7';harmonyChanged();};
  const cells=degrees.map((d,bar)=>{
    const label=document.createElement('label'),control=document.createElement('select');
    label.textContent=(bar+1)+'마디';control.setAttribute('aria-label',(bar+1)+'마디 코드');
    for(let n=0;n<7;n++){
      const {roman,name}=E.chordLabel(preset,n);
      control.add(new Option(roman+' · '+name,n));
    }
    control.value=d;
    control.onchange=()=>{
      preset.progression=[...degrees];preset.progression[bar]=Number(control.value);
      harmonyChanged();$('chords').children[bar].querySelector('select').focus();
    };
    label.append(control);return label;
  });
  $('chords').replaceChildren(...cells);
}
function showTuning(){
  renderHarmony();
  $('bpm').value=preset.bpm;
  const [tonic,mode]=preset.key.split(' ');
  $('tonic').value=tonic;$('mode').value=mode;
  $('meta').textContent=preset.bpm+' BPM   ·   '+preset.beats+'/4   ·   '+preset.key+'   ·   8 BARS';
}
function retune(){
  const bpm=$('bpm').valueAsNumber;
  if(!validBpm(bpm)){
    $('status').textContent='BPM은 40~240 사이의 정수로 입력하세요.';
    showTuning();return;
  }
  const fraction=offset/duration();
  preset.bpm=bpm;preset.key=$('tonic').value+' '+$('mode').value;
  if(!source)offset=fraction*duration();
  save();showTuning();updateOutput();$('status').textContent='';
  preset.tracks.forEach((_,i)=>lane(i));
  const card=document.querySelector('.card[aria-pressed=true] small');
  if(preset.guide)showDrafts();
  if(card)card.textContent=preset.ko+' · '+bpm+' BPM';
  if(source)playBuffer();else drawTime();
}
E.tonics.forEach(t=>$('tonic').add(new Option(t,t)));
for(const id of ['bpm','tonic','mode'])$(id).onchange=retune;
$('bpm').onkeydown=event=>{if(event.key==='Enter')event.target.blur();};
function render(){
  $('genre').textContent=preset.name;
  $('lift-label').hidden=!preset.guide;
  $('hook').hidden=!preset.guide;
  $('lift').value=preset.lift??1;
  if(preset.guide){$('country').value=preset.country;selectedConcept=preset.collection;}
  showCollections();
  showTuning();
  $('presets').replaceChildren();
  sessions.filter(p=>!p.guide).forEach((p,i)=>{
    const b=document.createElement('button');b.className='card';b.setAttribute('aria-pressed',p===preset);
    b.innerHTML='<canvas width="160" height="160" aria-hidden="true"></canvas><div><strong>'+p.name+'</strong><small>'+p.ko+' · '+p.bpm+' BPM</small></div>';
    cover(b.firstChild,i%3);b.onclick=()=>{
      if(p===preset)return;
      const playing=!!source;++action;stop();offset=0;preset=p;save();render();if(playing)playBuffer();
    };$('presets').append(b);
  });
  $('tracks').replaceChildren();
  preset.tracks.forEach((t,i)=>{
    const row=document.createElement('div'),s=state()[i];row.className='track';
    row.innerHTML='<div><div class="line"><label for="opt'+i+'">'+t.name+'</label><select id="opt'+i+'"></select></div><div class="mixctrl"><button>음소거</button><button class="solo">솔로</button><input type="range" min="0" max="100"></div></div><div class="lane"><canvas aria-hidden="true" width="1500" height="52" id="lane'+i+'"></canvas><i class="cursor"></i></div>';
    $('tracks').append(row);
    const select=$('opt'+i),mute=row.querySelector('button'),slider=row.querySelector('input');
    t.options.forEach((o,k)=>select.add(new Option(o[0],k)));
    select.value=s.variant;select.onchange=()=>{s.variant=Number(select.value);changed(i);};
    const family=E.role(preset,i),palette=E.palettes[family];
    if(palette){
      const values=E.settingsFor(preset,i,s);
      const area=document.createElement('div');area.className='bass-options';
      for(const [field,title,choices] of [['instrument','악기',palette.instruments],['technique','주법',palette.techniques]]){
        const label=document.createElement('label'),control=document.createElement('select');
        label.textContent=title;control.id=family+'-'+field;control.setAttribute('aria-label',t.name+' '+title);
        for(const [id,[name]] of Object.entries(choices))control.add(new Option(name,id));
        control.value=values[field];control.onchange=()=>{s[field]=control.value;changed(i);};
        label.append(control);area.append(label);
      }
      select.setAttribute('aria-label',t.name+' 패턴');
      row.firstChild.append(area);
    }
    mute.setAttribute('aria-label',t.name+' 음소거');mute.setAttribute('aria-pressed',s.muted);
    mute.onclick=()=>{s.muted=!s.muted;mute.setAttribute('aria-pressed',s.muted);changed(i);};
    const solo=row.querySelector('.solo');
    solo.setAttribute('aria-label',t.name+' 솔로');solo.setAttribute('aria-pressed',!!s.solo);
    solo.onclick=()=>{
      s.solo=!s.solo;
      if(s.solo){s.muted=false;mute.setAttribute('aria-pressed',false);}
      solo.setAttribute('aria-pressed',s.solo);changed();
    };
    slider.value=s.level*100;slider.setAttribute('aria-label',t.name+' 볼륨');
    slider.oninput=()=>{s.level=slider.valueAsNumber/100;changed(i);};
    lane(i);
  });
  $('status').textContent='';updateOutput();drawTime();
}
function download(blob,ext){
  const url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download=preset.id+'-'+preset.bpm+'bpm-'+preset.key.replace(' ','-')+'.'+ext;document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
}
$('copy').onclick=async()=>{
  try{await navigator.clipboard.writeText(E.prompt(preset,state()));$('status').textContent='프롬프트를 복사했습니다.';}
  catch{const range=document.createRange();range.selectNodeContents($('prompt'));const sel=getSelection();sel.removeAllRanges();sel.addRange(range);$('status').textContent='문구를 선택했습니다. 복사 단축키를 눌러 주세요.';}
};
$('txt').onclick=()=>download(new Blob([E.prompt(preset,state())],{type:'text/plain;charset=utf-8'}),'txt');
$('wav').onclick=()=>download(new Blob([E.wav(pcm())],{type:'audio/wav'}),'wav');
$('numbers').innerHTML=Array.from({length:8},(_,i)=>'<span>'+String(i+1).padStart(2,'0')+'</span>').join('');
let selectedConcept=collections[0].id;
function showDrafts(){
  const group=sessions.filter(p=>p.collection===selectedConcept);
  const buttons=group.map(p=>{
    const button=document.createElement('button');
    button.setAttribute('aria-pressed',p===preset);
    const title=document.createElement('strong'),description=document.createElement('span'),info=document.createElement('small');
    title.textContent='▶ '+p.name;description.textContent=p.summary;info.textContent=p.bpm+' BPM · '+p.key;
    button.append(title,description,info);
    button.onclick=()=>{
      ++action;stop();offset=0;preset=p;save();render();$('play').click();
    };
    return button;
  });
  $('drafts').replaceChildren(...buttons);
}
function showCollections(){
  const visible=collections.filter(c=>c.country===$('country').value);
  const current=visible.find(c=>c.id===selectedConcept)||visible[0];
  selectedConcept=current.id;
  $('concepts').replaceChildren(...visible.map(c=>{
    const button=document.createElement('button');
    button.textContent=(c.id==='pocket'?'R&B · ':'')+c.title+' · '+c.song.split(' · ')[0];
    button.setAttribute('aria-pressed',c===current);
    button.onclick=()=>{selectedConcept=c.id;showCollections();};
    return button;
  }));
  $('reason').textContent=current.reason;
  const refs=[[current.song,current.source]];
  if(current.extra)refs.push(current.extra);
  $('refs').replaceChildren('참고곡 · ',...refs.map(([name,url])=>{
    const a=document.createElement('a');a.textContent=name;a.href=url;a.target='_blank';a.rel='noopener';return a;
  }));
  showDrafts();
}
for(const country of new Set(collections.map(c=>c.country)))$('country').add(new Option(country,country));
$('country').onchange=showCollections;
$('hook').onclick=()=>{stop();offset=duration()/2;$('play').click();};
$('lift').onchange=()=>{preset.lift=Number($('lift').value);changed();};
render();
