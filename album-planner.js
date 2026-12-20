// 앨범 기획: 컨셉 한 줄 → 제목, 줄거리, 곡마다의 제목·이야기. 곡 순서의 흐름·빠르기·조는 코드가 정하고 모델은 이야기만 쓴다.
// 엔진은 LyricWriter와 같은 chat.completions 모양이다.
const AlbumPlanner=(()=>{
 'use strict';
 const LW=()=>(typeof LyricWriter!=='undefined'?LyricWriter:require('./lyric-writer.js'));
 const SB=()=>(typeof SongBrief!=='undefined'?SongBrief:require('./song-brief.js'));
 const CAT=()=>(typeof Catalog!=='undefined'?Catalog:require('./genre-catalog.js'));
 const fail=(kind,message,extra={})=>Object.assign(new Error(message||kind),{kind},extra);
 const COUNTS=[6,8,10];
 const STATUS={planning:'앨범 이야기와 곡 목록을 짜고 있어요…',fixing:'겹치거나 부족한 곡을 고치고 있어요…',reviewing:'첫 곡부터 끝 곡까지 이어지는지 읽어 보고 있어요…'};

 // 같은 컨셉이 이어지지 않게 놓고, 첫 곡은 리듬으로 열고 끝 곡은 크게 닫는다.
 const ROLE={pulse:'리듬이 있는 곡. 설렘, 들뜬 마음, 털어내고 나아가는 마음',intimate:'조용한 곡. 가까이서 속삭이는 고백이나 혼잣말','band-lift':'마지막에 감정이 터지는 곡. 앨범에서 가장 하고 싶은 말을 한다'};
 // 세부 장르의 기본 빠르기 둘레에서만 움직인다. 이웃한 두 곡은 빠르기와 조가 모두 다르다.
 const SOUND={
  'indie-band':{bpm:{pulse:[100,104,96,102],'band-lift':[88,92,86,90],intimate:[78,74,80]},
   keys:['G major','D major','A major','C major','E minor','G major','A minor','D major','C major','G major']},
  'piano-ballad':{bpm:{pulse:[80,84,78,82],'band-lift':[68,72,66,70],intimate:[62,60,64]},
   keys:['Eb major','Bb major','Ab major','F major','C minor','Eb major','G minor','Ab major','F major','Eb major']},
 };
 // 표가 없는 세부 장르: 기본 빠르기 둘레(리듬 곡은 빠르게, 조용한 곡은 느리게)와 그 조에서 시작하는 조 목록
 const KEYRING=['C major','G major','A minor','F major','D major','E minor','Bb major','D minor','Eb major','A major'];
 function soundOf(subgenreId){
  const sg=CAT().subgenre(subgenreId),b=sg?.bpm||100;
  const keys=[sg?.key||'C major',...KEYRING.filter(k=>k!==sg?.key)].slice(0,10);
  const c=x=>Math.min(180,Math.max(56,x));
  return {bpm:{pulse:[b+8,b+12,b+6,b+10].map(c),'band-lift':[b,b+4,b-2,b+2].map(c),intimate:[b-12,b-16,b-10].map(c)},keys};
 }
 function layout(count,subgenreId='indie-band'){
  const {bpm:BPM,keys:KEYS}=SOUND[subgenreId]||soundOf(subgenreId);
  if(!COUNTS.includes(count))throw fail('bad-count',`track count ${count}`);
  const mid=['band-lift','pulse','intimate'],used={};
  return Array.from({length:count},(_,i)=>{
   let conceptId=i===0?'pulse':i===count-1?'band-lift':mid[(i-1)%3];
   if(i===count-2&&conceptId==='band-lift')conceptId='pulse'; // 끝 곡과 겹치지 않게
   const n=used[conceptId]=(used[conceptId]??-1)+1;
   return {no:i+1,conceptId,bpm:BPM[conceptId][n%BPM[conceptId].length],keyScale:KEYS[i]};
  });
 }

 const PLACE=(i,n)=>i===0?'앨범을 여는 곡. 이야기가 시작되는 순간':i===n-1?'앨범을 닫는 곡. 처음과 달라진 모습':i<n/2?'앞쪽. 무슨 일이 있었는지 알게 된다':'뒤쪽. 마음이나 상황이 바뀌어 간다';
 const SYSTEM=['너는 많은 사람이 듣는 한국 대중가요 앨범을 기획하는 프로듀서다. 앨범 컨셉을 받아 앨범 하나를 기획하고 JSON 객체 하나만 답한다.',
  'direction: 이 앨범의 방향이다. 반드시 따른다.',
  'facts: 먼저 concept이 정해 둔 것을 하나씩 적는다. 누구인지, 언제부터 언제까지인지, 무슨 일인지. 여기에 적은 것과 어긋나면 안 된다.',
  'start, end: 노래하는 사람의 마음이 첫 곡에서 어떻고 끝 곡에서 어떻게 달라져 있는지 한 문장씩. concept에 변화가 적혀 있으면 그대로 따른다.',
  '앨범은 한 사람의 이야기다. 드라마처럼 만남, 설렘, 갈등, 이별, 후회, 회복 같은 고비가 있고 누구나 겪어 본 일이어야 한다. concept의 기간 안에서 순서대로 흘러간다.',
  'title: 앨범 제목. 열두 글자 안. 한 번 들으면 기억나는 쉬운 말.',
  'speaker: 앨범 내내 노래하는 한 사람과, 그 사람이 마음을 전하는 상대. 한 문장.',
  'narrative: 첫 곡부터 끝 곡까지 무슨 일이 있고 마음이 어떻게 달라지는지 쉬운 말로 세 문장.',
  'tracks: slots와 같은 개수, 같은 순서. 각 slot의 mood와 place에 맞춘다.',
  '- when: 그 곡이 벌어지는 때. 뒤 곡일수록 나중이다.',
  '- title: 곡 제목. 열 글자 안. 실제 노래 제목처럼 쉽고 마음이 보이는 말. 서로 닮지 않게.',
  '- story: 그 곡의 상황. 누구와 무슨 일이 있었고 지금 어떤 마음인지 한두 문장. 가사를 쓸 사람은 이 story만 읽으므로 "그때 그 일", "앞 곡의"처럼 다른 곡을 알아야 하는 말을 쓰지 않는다.',
  '- heart: 그 곡에서 상대("너")나 자신에게 하고 싶은 말 한마디. 실제로 입으로 할 말이고, 곡마다 다르다.',
  '곡마다 상황과 하고 싶은 말이 다르다. 물건을 정리하거나 바라보는 장면만으로 채우지 말고 사람 사이의 일과 마음을 쓴다.',
  '이미 나온 노래나 드라마의 제목, 배역, 줄거리를 가져오지 않는다. 한글로만 쓴다.'].join('\n');
 const REVIEW=['너는 앨범 기획을 처음 읽는 편집자다. 곡들의 story를 순서대로 읽고 고칠 곡만 bad에 적는다.',
  '먼저 events에 곡마다 무슨 일이 있었는지 짧게 적는다. 그다음 아래만 본다.',
  '① facts와 어긋나거나 기간을 벗어났다. ② 앞 곡에서 벌어진 일과 모순된다(예: 이미 헤어졌는데 까닭 없이 다시 만나고 있다). ③ 다른 곡과 같은 일이나 같은 말이 되풀이된다. ④ 이 곡의 story만 읽으면 누구와 무슨 일이 있었는지 알 수 없다.',
  '고칠 곡은 no, why(열다섯 글자 안), when, title, story, heart를 모두 새로 쓴다. 취향 때문에 고치지 않는다. 한글로만 쓴다.',
  'JSON 객체 하나만 답한다: {"events":["..."],"bad":[{"no":3,"why":"...","when":"...","title":"...","story":"...","heart":"..."}]}. 고칠 것이 없으면 bad는 []다.'].join('\n');

 const compact=s=>String(s||'').replace(/[\s.,!?…~'"“”‘’·-]/g,'');
 const FOREIGN=/[A-Za-z぀-ヿ㐀-鿿]/;
 const words=s=>new Set(String(s).split(/\s+/).map(w=>compact(w).replace(/(에서|까지|부터|으로|처럼|은|는|이|가|을|를|에|로|도|만|의|와|과)$/,'')).filter(w=>w.length>=2));
 function similarity(a,b){const x=words(a),y=words(b);if(!x.size||!y.size)return 0;let n=0;for(const w of x)if(y.has(w))n++;return n/Math.min(x.size,y.size);}

 // 곡마다 고칠 이유. 앞 곡은 두고 뒤 곡에 표시한다. 사용자가 컨셉에 직접 쓴 외국어는 문제 삼지 않는다.
 function problems(concept,tracks,count){
  const out=[],allowed=new Set(String(concept).match(/[A-Za-z]+/g)||[]);
  const foreign=s=>FOREIGN.test(String(s).replace(/[A-Za-z]+/g,w=>allowed.has(w)?'':w));
  for(let i=0;i<count;i++){
   const t=tracks[i],why=[];
   if(!t||typeof t.title!=='string'||!t.title.trim()||typeof t.story!=='string'||!t.story.trim()){out.push({no:i+1,why:['비어 있다']});continue;}
   if(compact(t.story).length<15)why.push('story가 너무 짧다. 누가 어디서 무엇을 했는지 적는다');
   if(t.story.length>200)why.push('story가 너무 길다. 두 문장 안으로');
   if(compact(t.title).length>14)why.push('제목이 너무 길다');
   if(foreign(t.title)||foreign(t.story))why.push('한글로만 쓴다');
   if(/(앞|이전|지난|다음)\s?(곡|노래|트랙)/.test(t.story))why.push('다른 곡을 알아야 이해된다');
   for(let j=0;j<i;j++){
    const p=tracks[j];if(!p||!p.title||!p.story)continue;
    if(compact(p.title)===compact(t.title))why.push(`${j+1}번 곡과 제목이 같다`);
    if(t.heart&&compact(p.heart)===compact(t.heart))why.push(`${j+1}번 곡과 하고 싶은 말이 같다`);
    if(similarity(p.story,t.story)>=.6)why.push(`${j+1}번 곡과 같은 일이다`);
   }
   if(why.length)out.push({no:i+1,why});
  }
  return out;
 }

 const slotsOf=lay=>lay.map((l,i)=>({no:l.no,place:PLACE(i,lay.length),mood:ROLE[l.conceptId]}));
 const str=(v,max)=>typeof v==='string'?v.trim().slice(0,max):'';
 const pick=t=>({when:str(t?.when,40),title:str(t?.title,60),story:str(t?.story,400),heart:str(t?.heart,120)});

 async function plan({concept,count=8,voiceId='male',theme='auto',subgenreId='indie-band'},opts={}){
  const eng=opts.engine,on=opts.onStatus||(()=>{});
  if(!eng)throw fail('no-engine');
  concept=String(concept||'').trim();
  if(!concept)throw fail('no-concept');
  const lay=layout(count,subgenreId);
  let calls=0;
  const ask=async(messages,temperature,max_tokens)=>{
   calls++;
   const c=(await eng.chat.completions.create({messages,temperature,max_tokens})).choices[0];
   if(c.finish_reason==='length')throw fail('too-long');
   return LW().extractJson(c.message.content);
  };
  const user=extra=>JSON.stringify({concept,direction:(LW().THEMES[theme]||LW().THEMES.auto).say.replace('이 노래의','이 앨범의'),slots:slotsOf(lay),...extra});

  on('planning',STATUS.planning);
  let head=null,tracks=[];
  for(let attempt=0;attempt<3&&!head;attempt++){
   const r=await ask([{role:'system',content:SYSTEM},{role:'user',content:user({reply:{facts:['...'],start:'...',end:'...',title:'...',speaker:'...',narrative:'...',tracks:lay.map(l=>({no:l.no,when:'...',title:'...',story:'...',heart:'...'}))}})}],.8,4000);
   if(!r||!str(r.title,60)||!Array.isArray(r.tracks)||r.tracks.length<Math.ceil(count/2))continue;
   head={title:str(r.title,60),speaker:str(r.speaker,300),narrative:str(r.narrative,900),facts:(Array.isArray(r.facts)?r.facts:[]).map(f=>str(f,200)).filter(Boolean),start:str(r.start,300),end:str(r.end,300)};
   tracks=lay.map((l,i)=>pick(r.tracks.find(t=>t?.no===l.no)||r.tracks[i]));
  }
  if(!head)throw fail('invalid-plan');

  const changes=[];
  const replace=(no,t,step,why)=>{
   const next=pick(t);if(!lay[no-1]||!next.title||!next.story)return;
   const was=tracks[no-1],cand=tracks.map((x,i)=>i===no-1?next:x);
   // 고친 곡이 문제를 늘리면 받지 않는다.
   const n=l=>l.reduce((s,p)=>s+p.why.length,0);
   if(n(problems(concept,cand,count))>n(problems(concept,tracks,count)))return;
   tracks=cand;changes.push({step,no,why,from:was,to:next});
  };
  const fix=async()=>{
   for(let round=0;round<2;round++){
    const bad=problems(concept,tracks,count);
    if(!bad.length)return;
    on('fixing',STATUS.fixing);
    const r=await ask([{role:'system',content:SYSTEM+'\n지금은 이미 짠 앨범에서 fix에 적힌 곡만 새로 쓴다. 다른 곡과 겹치지 않는 새 장면이어야 한다. {"tracks":[...]}에 고친 곡만 담는다.'},
     {role:'user',content:user({...head,tracks:tracks.map((t,i)=>({no:i+1,...t})),fix:bad,reply:{tracks:bad.map(b=>({no:b.no,when:'...',title:'...',story:'...',heart:'...'}))}})}],.9,2500);
    for(const t of Array.isArray(r?.tracks)?r.tracks:[])if(bad.some(b=>b.no===t?.no))replace(t.no,t,'fix',bad.find(b=>b.no===t.no).why.join(' / '));
   }
  };
  await fix();
  on('reviewing',STATUS.reviewing);
  const r=await ask([{role:'system',content:REVIEW},{role:'user',content:JSON.stringify({concept,facts:head.facts,start:head.start,end:head.end,speaker:head.speaker,tracks:tracks.map((t,i)=>({no:i+1,...t}))})}],.3,3500).catch(e=>{if(e.kind==='too-long')return null;throw e;});
  for(const b of Array.isArray(r?.bad)?r.bad:[])if(Number.isInteger(b?.no))replace(b.no,b,'review',str(b.why,60));
  await fix();
  const left=problems(concept,tracks,count);
  if(left.some(p=>p.why.includes('비어 있다')))throw fail('invalid-plan');
  return {...head,tracks:lay.map((l,i)=>({...l,...tracks[i]})),voiceId,generator:{model:eng.label||eng.model||'local',calls,changes,left}};
 }

 // 기획한 곡 → 기존 한 곡 흐름이 쓰는 brief. 가사·생성 단계가 같은 것을 쓴다.
 // 앨범용 '리듬을 타고' 구조(2026-12-19 사용자 의견: 벌스가 하나뿐이고 후렴–간주–같은 후렴으로 끝나 반복이 심하다).
 // 벌스 2와 브리지를 넣고 후렴의 넷째 줄을 매번 같은 줄로 두지 않는다. 마디가 늘어 보통 빠르기에서는 길이 늘이기도 필요 없다.
 // 빠른 4/4 곡은 마디를 늘이는 대신 절을 열두 줄로 써서 길이를 채운다(늘이면 목소리를 끌어 떨린다).
 const isFast=(r,bpm)=>r.timeSignature==='4/4'&&bpm>106&&bpm<=145;
 function fullSong(r,sub,bpm){
  const at=id=>r.sections.find(s=>s.id===id),chorus=at('chorus'),cho=['A','b','A','c'],long=isFast(r,bpm)?12:8,verse={...at('verse1'),bars:long,slots:`v1[${long}]`};
  r.sections=[at('intro'),{...verse,tag:'Verse 1'},{...chorus,slots:cho},{...verse,id:'verse2',tag:'Verse 2',slots:`v2[${long}]`},{...chorus,id:'chorus2',slots:cho},
   {...verse,id:'bridge',tag:'Bridge',bars:4,level:'0',slots:'br[2]',extras:[],cue:sub.levels['0'].cue},{...at('finalChorus'),slots:['A','b','A','b2']},at('outro')];
  const q=r.slotSyllables;
  r.slotSyllables={A:q.A,b:[5,8],c:[5,8],b2:[5,8],v1:q.v1,v2:q.v1,br:[6,10]};
  r.styles.arc=r.styles.arc.map(t=>t.replace(/^Intro and break:/,'Intro:')).filter(t=>!/^The break ends/.test(t));
  return r;
 }
 // 랩: 훅–벌스 1–훅–벌스 2–마지막 훅, 한 줄 7~10자, 비트를 끊지 않는다(2026-12-20 〈한 평의 우주〉 A/B 청취에서 고른 방식).
 const RAP_LINE=[7,10];
 function rapSong(r,pulse){
  for(const k of ['v1','v2'])if(r.slotSyllables[k])r.slotSyllables[k]=RAP_LINE;
  r.styles.arc=r.styles.arc.map(t=>t.replace('the hook “{A}” is sung','the hook is sung'));
  if(!pulse)return r;
  const at=id=>r.sections.find(s=>s.id===id),verse=at('verse1'),open=at('hookOpen'),hook={...open,id:'hook',tag:'Hook',bars:8};
  r.sections=[at('intro'),{...open,slots:['A','b']},{...verse,tag:'Verse 1'},{...hook,slots:['A','b','A','c']},{...verse,id:'verse2',tag:'Verse 2',slots:'v2[8]'},
   {...hook,id:'finalHook',tag:'Final Hook',slots:['A','b','A','b2']},at('outro')];
  r.slotSyllables={A:r.slotSyllables.A,b:[5,8],c:[5,8],b2:[5,8],v1:RAP_LINE,v2:RAP_LINE};
  r.styles.arc=[...r.styles.arc,'The beat never stops between verse and hook.'];
  return r;
 }
 function briefOf(track,{voiceId='male',subgenreId='indie-band'}={}){
  const C=CAT(),sub=C.subgenre(subgenreId);let r=C.resolve(subgenreId,track.conceptId);
  const pulse=track.conceptId==='pulse',rap=sub.genreId==='hiphop';
  if(rap)r=rapSong(r,pulse);else if(pulse)r=fullSong(r,sub,track.bpm);
  return SB().buildBrief({genreId:sub.genreId,subgenreId,country:null,conceptId:track.conceptId},{story:track.heart?`${track.story} 하고 싶은 말: ${track.heart}`:track.story,lyricsLanguage:'ko',voiceId,deliveryId:null,advanced:{bpm:track.bpm,keyScale:track.keyScale}},r,{prevTextureIndex:track.no-2<0?undefined:(track.no-2)%3,stretch:!(pulse&&(rap?track.bpm<=110:isFast(r,track.bpm)))});
 }

 return {plan,layout,problems,similarity,briefOf,COUNTS,STATUS};
})();
if(typeof module!=='undefined')module.exports=AlbumPlanner;
