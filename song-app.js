'use strict';
// 기존 도구 (#legacy, T-15에서 '내 작업'으로 옮길 때까지): SUNO 결과 링크와 MIDI 후편집.
const $=id=>document.getElementById(id);
const options=(el,pairs)=>el.replaceChildren(...pairs.map(([v,t])=>new Option(t,v)));
function download(data,name){const a=document.createElement('a'),url=URL.createObjectURL(data);a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);}
function link(){let url;try{url=new URL($('resultlink').value);}catch{}const ok=url?.protocol==='https:'&&['suno.com','www.suno.com'].includes(url.hostname);
 $('resultopen').hidden=!ok;if(ok)$('resultopen').href=url.href;else $('resultopen').removeAttribute('href');}
$('resultlink').oninput=link;
let audioUrl;
$('resultfile').onchange=()=>{const f=$('resultfile').files[0];if(!f)return;if(audioUrl)URL.revokeObjectURL(audioUrl);audioUrl=URL.createObjectURL(f);$('player').src=audioUrl;$('player').hidden=false;};
let midi,midiName,serial=0;
const track=()=>midi.tracks[Number($('track').value)],note=()=>track().notes[Number($('note').value)];
const controls=[['pitch','음높이 (MIDI)',0,127],['start','시작 (tick)',0,268435454],['length','길이 (tick)',1,268435455],['velocity','세기',1,127]];
const noteLabel=n=>'음 '+n.on.data[0]+' · '+n.on.tick+' tick';
function showNote(){const n=note();[$('pitch').value,$('start').value,$('length').value,$('velocity').value]=[n.on.data[0],n.on.tick,n.off.tick-n.on.tick,n.on.data[1]];}
function showTrack(){options($('note'),track().notes.map((n,i)=>[i,noteLabel(n)]));showNote();}
for(const [id,title,min,max] of controls){
 const label=document.createElement('label'),input=document.createElement('input');label.textContent=title;input.id=id;input.type='number';input.min=min;input.max=max;input.step=1;
 input.onchange=()=>{const value=input.valueAsNumber;if(!Number.isInteger(value)||value<min||value>max){showNote();return;}
 const n=note(),length=n.off.tick-n.on.tick;
 if(id==='pitch')n.on.data[0]=n.off.data[0]=value;
 if(id==='start'){n.on.tick=value;n.off.tick=value+length;}
 if(id==='length')n.off.tick=n.on.tick+value;
 if(id==='velocity')n.on.data[1]=value;
 $('note').selectedOptions[0].textContent=noteLabel(n);showNote();};label.append(input);$('noteFields').append(label);
}
$('track').onchange=showTrack;$('note').onchange=showNote;
$('midifile').onchange=async()=>{const f=$('midifile').files[0],request=++serial;if(!f)return;
 try{const data=new Uint8Array(await f.arrayBuffer());if(request!==serial)return;
 const next=MidiEditor.read(data),items=next.tracks.flatMap((t,i)=>t.notes.length?[[i,t.name+' · '+t.notes.length+'음']]:[]);
 if(!items.length)throw Error('편집할 음표가 없습니다.');
 midi=next;midiName=f.name;options($('track'),items);showTrack();$('midiedit').hidden=false;$('midistatus').textContent=f.name+' · 4분음표 = '+midi.division+' ticks';
 }catch(e){$('midiedit').hidden=true;$('midistatus').textContent=e.message;}};
$('export').onclick=()=>{try{download(new Blob([MidiEditor.write(midi)],{type:'audio/midi'}),midiName.replace(/\.(mid|midi)$/i,'')+'-edited.mid');}catch(e){$('midistatus').textContent=e.message;}};

// ===== 새 흐름: #/ 주소에서만 보인다 (T-07: 홈 → 세부 장르와 컨셉 → 이야기 → 초안, 검수는 읽기 전용 도착점) =====
(()=>{
 const el=(tag,props={},...kids)=>{const n=document.createElement(tag);for(const [k,v] of Object.entries(props)){if(k==='class')n.className=v;else if(k==='text')n.textContent=v;else if(k.startsWith('on'))n.addEventListener(k.slice(2),v);else if(v===true)n.setAttribute(k,'');else if(v!==false&&v!=null)n.setAttribute(k,v);}n.append(...kids.flat().filter(x=>x!=null&&x!==false));return n;};
 const byId=id=>document.getElementById(id);
 const SCREENS=['home','pick','story','review','take','compare'];
 const openNames=list=>list.filter(x=>x.status==='open').map(x=>`‘${x.name}’`).join(', ');
 const soonMessage=()=>`이 장르는 준비 중이에요. 지금은 ${openNames(Catalog.genres)} 장르로 만들어 볼 수 있어요.`;
 // 컨셉 카드 그림: 처음·후렴·마지막의 크기(소리가 얼마나 커지는지)
 const LIFT={intimate:[26,38,30],pulse:[58,62,60],'band-lift':[24,50,94]};
 const CONCEPT_ORDER=['intimate','pulse','band-lift'];
 const LANGS=[['ko','한국어'],['en','English'],['ja','日本語']];
 const KEYS=['C','C#','D','Eb','E','F','F#','G','Ab','A','Bb','B'].flatMap(r=>[r+' major',r+' minor']);
 // 가사 작성기: ‘가사 작성기 실행.command’가 띄우는 로컬 모델. 대중가요 방향(2026-12-18)에서는 Gemma가 더 자연스러웠다.
 const writer=LyricWriter.createEngine({label:'gemma4-31b'});
 const FAIL={
  'writer-off':'가사 작성기가 꺼져 있어요. ‘가사 작성기 실행.command’를 연 뒤 다시 눌러 주세요. 적어 둔 이야기는 그대로 있어요.',
  'writer-timeout':'가사 작성기가 10분 안에 답하지 않았어요. ‘가사 작성기 실행.command’를 닫았다가 다시 열어 주세요.',
  'writer-error':e=>`가사 작성기에서 오류가 났어요. 다시 시도해 주세요. (${e.message})`,
  'no-webgpu':'이 브라우저에서는 글쓰기 모델을 쓸 수 없어요. Chrome 또는 Edge에서 열거나 ‘AI 없이 직접 쓰기’로 계속하세요.',
  'model-download':e=>`글쓰기 모델을 내려받지 못했어요. 인터넷 연결을 확인하고 다시 시도하세요. (${e.message})`,
  'too-long':'초안이 너무 길어졌어요. 주제를 조금 줄여 다시 시도하세요.',
  'invalid-output':e=>e.userMessage||'두 번 써 봤지만 형식이 맞지 않았어요. 다시 시도하거나 ‘AI 없이 직접 쓰기’로 계속하세요.',
  'tokenizer':'엔진에 보낼 길이를 확인할 수 없어요. 다시 시도해 주세요.',
 };
 const storage={getItem:k=>{try{return localStorage.getItem(k);}catch{return null;}},setItem:(k,v)=>localStorage.setItem(k,v)};
 let store=null,doc=null,writing=false,storyTimer=null,lastNotice='';
 const isFlow=()=>location.hash.startsWith('#/');
 const count=(t,o)=>DitTokens.count(t,o);

 function notice(msg){lastNotice=msg||'';byId('flow-notice').textContent=lastNotice;}
 const go=hash=>{if(location.hash===hash)route();else location.hash=hash;};
 async function change(fn){const r=await store.transact(fn);doc=store.read();if(store.status.unsaved)notice('브라우저 저장이 제한되었어요. 이 창을 닫으면 입력이 사라질 수 있어요.');return r;}
 async function select(event){
   const r=await change(d=>{const out=SongBrief.nextSelection({selection:d.selection,storyInput:d.storyInput},event,Catalog);d.selection=out.state.selection;d.storyInput=out.state.storyInput;return {value:out.notices};});
   for(const n of r.value||[])if(n.kind==='advanced-reset')notice(`빠르기와 조를 ${n.subgenreName} 기본값으로 바꿨어요.`);
 }
 function show(name,title){
   for(const s of SCREENS)byId('screen-'+s).hidden=s!==name;
   const h=byId(title);if(h){h.tabIndex=-1;h.focus({preventScroll:false});}
   window.scrollTo(0,0);
 }
 // ---------- 홈 ----------
 function lastPlace(song){
   const takes=Object.values(doc.takes).filter(t=>t.songId===song.id&&t.status!=='abandoned').sort((a,b)=>b.n-a.n);
   const live=takes.find(t=>SongStore.IN_PROGRESS.includes(t.status))||takes[0];
   if(live)return '#/take/'+live.id;
   const rev=doc.revisions[song.currentRevisionId];
   return rev?'#/review/'+rev.id:'#/story';
 }
 function renderHome(){
   const box=byId('screen-home');box.replaceChildren();
   box.append(el('h1',{id:'home-title',text:'어떤 노래를 만들까요?'}),el('p',{class:'lead',text:'그림을 보고 듣고 싶은 소리에 가까운 쪽을 고르세요. 나중에 바꿀 수 있어요.'}));
   const song=doc.currentSongId&&doc.songs[doc.currentSongId];
   if(song){
     const rev=doc.revisions[song.currentRevisionId];
     const takes=Object.values(doc.takes).filter(t=>t.songId===song.id).length;
     const when=new Date(song.updatedAt||song.createdAt).toLocaleString('ko-KR',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'});
     box.append(el('div',{class:'resume'},
       el('div',{},el('strong',{text:(rev&&rev.title)||'제목 없는 곡'}),el('span',{text:` · ${takes?`테이크 ${takes}개`:rev?'검수 중':'이야기 쓰는 중'} · ${when}`})),
       el('div',{class:'resume-actions'},
         el('button',{type:'button',class:'primary',text:'이어서 작업',onclick:()=>go(lastPlace(song))}),
         el('button',{type:'button',class:'quiet',text:'새 곡 만들기',onclick:async()=>{await change(d=>{d.currentSongId=null;d.storyInput.story='';return {};});notice('새 곡을 시작해요. 고른 방향과 목소리는 그대로 두었어요.');renderHome();}}))));
   }
   const grid=el('div',{class:'cards cards-3'});
   for(const g of Catalog.genres){
     const open=g.status==='open',last=doc.selection.genreId===g.id;
     grid.append(el('button',{type:'button',class:'card'+(open?'':' soon'),'aria-disabled':open?false:'true',
       onclick:async()=>{if(!open){notice(soonMessage());return;}await select({type:'genre',genreId:g.id});go('#/pick/'+g.id);}},
       GenreArt(g),el('span',{class:'card-name',text:g.name}),el('span',{class:'card-line',text:g.homeLine}),
       open?null:el('span',{class:'badge',text:'준비 중'}),last?el('span',{class:'badge mark',text:'지난번 선택'}):null));
   }
   box.append(grid); // 옛 도구(비트 편집기, SUNO 링크·MIDI)는 메뉴에서 뺐다. 파일과 #legacy 주소는 테스트 때문에 남겨 둔다.
 }

 // ---------- 세부 장르와 컨셉 ----------
 function renderPick(genreId){
   const g=Catalog.genre(genreId),box=byId('screen-pick');box.replaceChildren();
   const sel=doc.selection,sub=sel.subgenreId&&Catalog.subgenre(sel.subgenreId);
   const crumbs=[g.name,sub?sub.name:'세부 장르',sel.conceptId&&sub?Catalog.concept(sel.conceptId).name:'컨셉'];
   box.append(el('div',{class:'topline'},el('a',{href:'#/',text:'← 장르 다시 고르기'}),el('span',{class:'crumbs',text:crumbs.join(' › ')})),
     el('h1',{id:'pick-title',text:`${g.name} · 어떤 소리로 연주할까요?`}),
     el('p',{class:'lead',text:'먼저 ‘누가 어떤 악기로’ 연주할지 고르고, 그다음 ‘한 곡 안에서 어떻게 변할지’ 고릅니다.'}));
   const subs=el('div',{class:'cards cards-3'});
   for(const s of Catalog.subgenres.filter(x=>x.genreId===genreId)){
     const open=s.status==='open',on=sel.subgenreId===s.id;
     subs.append(el('button',{type:'button',class:'card'+(open?'':' soon')+(on?' selected':''),'aria-pressed':String(on),'aria-disabled':open?false:'true',
       onclick:async()=>{if(!open){notice(`‘${s.name}’ 소리는 준비 중이에요. 지금은 ${openNames(Catalog.subgenres.filter(x=>x.genreId===genreId))} 소리로 만들어 볼 수 있어요.`);return;}await select({type:'subgenre',subgenreId:s.id});renderPick(genreId);byId('concept-title')?.focus();}},
       GenreArt(s),el('span',{class:'tag',text:'세부 장르'}),el('span',{class:'card-name',text:(on?'✓ ':'')+s.name}),el('span',{class:'card-line',text:s.sound}),
       open?null:el('span',{class:'badge',text:'준비 중'})));
   }
   box.append(el('h2',{text:'세부 장르 — 곡 내내 들리는 악기와 박자'}),subs);
   if(sub&&sub.genreId===genreId){
     const cs=el('div',{class:'cards cards-3 concepts'});
     for(const id of CONCEPT_ORDER){
       const c=Catalog.concept(id),say=Catalog.copyOf(sub.id,id),on=sel.conceptId===id;
       const strip=el('div',{class:'strip'},...[['start','처음'],['chorus','후렴'],['end','마지막']].map(([k,label])=>el('div',{class:'cell'},el('span',{class:'cell-label',text:label}),el('span',{text:say[k]}))));
       cs.append(el('button',{type:'button',class:'card concept'+(on?' selected':''),'aria-pressed':String(on),
         onclick:async()=>{await select({type:'concept',conceptId:id});renderPick(genreId);}},
         el('div',{class:'art-strip','aria-hidden':'true'},...['처음','후렴','마지막'].map((t,k)=>el('span',{text:t,style:`--h:${LIFT[id][k]}`}))),
         el('span',{class:'tag',text:'컨셉'}),el('span',{class:'card-name',text:(on?'✓ ':'')+c.name}),el('span',{class:'card-line',text:say.oneLine}),strip));
     }
     box.append(el('h2',{id:'concept-title',tabindex:'-1',text:`컨셉 — 같은 ‘${sub.name}’가 한 곡 안에서 어떻게 변할까요?`}),cs);
   }
   const ready=!!(sub&&sub.genreId===genreId&&sel.conceptId);
   box.append(el('div',{class:'next'},el('button',{type:'button',class:'primary',disabled:!ready,text:'이 방향으로 이야기 쓰기 →',onclick:()=>go('#/story')}),
     ready?null:el('small',{text:'세부 장르와 컨셉을 하나씩 골라 주세요'})));
 }

 // ---------- 이야기 ----------
 function saveStory(fields,{now=false}={}){
   Object.assign(doc.storyInput,fields);
   clearTimeout(storyTimer);
   const run=()=>change(d=>{Object.assign(d.storyInput,fields);return {};});
   if(now)return run();
   storyTimer=setTimeout(run,400);
 }
 function radios(name,items,value,onpick){
   return el('div',{class:'radios pills',role:'radiogroup'},...items.map(([v,label])=>el('label',{class:'pill'},el('input',{type:'radio',name,value:v,checked:v===value,onchange:()=>onpick(v)}),el('span',{text:label}))));
 }
 function priorBrief(){
   const song=doc.currentSongId&&doc.songs[doc.currentSongId];if(!song)return {prev:undefined,avoid:{titles:[],hooks:[]}};
   const revs=Object.values(doc.revisions).filter(r=>r.songId===song.id).sort((a,b)=>a.n-b.n);
   const ai=revs.filter(r=>r.kind==='ai');
   const last=ai.at(-1);
   const pair=last&&last.brief.subgenreId===doc.selection.subgenreId&&last.brief.conceptId===doc.selection.conceptId;
   return {prev:pair?last.brief.textureIndex:undefined,avoid:{titles:[...new Set(revs.map(r=>r.title).filter(Boolean))],hooks:[...new Set(ai.map(r=>r.generator?.raw?.slots?.A).filter(Boolean))]}};
 }
 function renderStory(){
   const box=byId('screen-story');box.replaceChildren();
   const sel=doc.selection,inp=doc.storyInput,g=Catalog.genre(sel.genreId),sub=Catalog.subgenre(sel.subgenreId),c=Catalog.concept(sel.conceptId);
   const resolved=Catalog.resolve(sel.subgenreId,sel.conceptId);
   const adv=inp.advanced||{};
   const status=el('p',{role:'status',id:'draft-status',class:'status'});
   const story=el('textarea',{id:'flow-story',rows:'3',maxlength:'1800',placeholder:'예: 문을 닫는 단골 세탁소에서 마지막 셔츠를 찾으며, 처음으로 주인에게 고맙다고 말하는 저녁'});
   story.value=inp.story;story.oninput=()=>saveStory({story:story.value});
   const deliveryHelp=el('p',{class:'help',text:Catalog.deliveries[inp.deliveryId]?.help||''});
   const bpm=el('input',{type:'number',min:'30',max:'300',step:'1',value:String(adv.bpm??resolved.bpm),'aria-label':'빠르기 (BPM)'});
   const key=el('select',{'aria-label':'조'},...KEYS.map(k=>new Option(k,k)));key.value=adv.keyScale??resolved.keyScale;
   const manual=el('input',{type:'number',min:'10',max:'600',step:'1','aria-label':'직접 길이 (초)',value:adv.durationMode==='manual'?String(adv.durationSec):''});
   const autoLabel=el('span');const lenWarn=el('small',{class:'warn'});
   const totalBars=resolved.sections.reduce((n,s)=>n+s.bars,0);
   function autoSec(){const b=Number(bpm.value);return Number.isInteger(b)&&b>=30&&b<=300?SongBrief.computeDuration(totalBars*SongBrief.barScale(totalBars,b,resolved.timeSignature),b,resolved.timeSignature):null;}
   function refreshLen(){const a=autoSec();autoLabel.textContent=a?`자동: ${totalBars}마디 · 약 ${Math.floor(a/60)}분 ${a%60}초`:'자동: 빠르기를 30–300 사이로 적어 주세요';
     const m=Number(manual.value);lenWarn.textContent=(doc.storyInput.advanced?.durationMode==='manual'&&a&&m<a)?'마지막 후렴이 잘릴 수 있어요.':'';}
   function saveAdv(){
     const b=Number(bpm.value),mode=byId('len-manual').checked?'manual':'auto',m=Number(manual.value);
     const next={bpm:Number.isInteger(b)?b:undefined,keyScale:key.value,durationMode:mode,durationSec:mode==='manual'&&Number.isInteger(m)?m:undefined};
     const same=next.bpm===resolved.bpm&&next.keyScale===resolved.keyScale&&mode==='auto';
     saveStory({advanced:same?null:next});refreshLen();
   }
   bpm.oninput=saveAdv;key.onchange=saveAdv;manual.oninput=()=>{byId('len-manual').checked=true;saveAdv();};
   const write=el('button',{type:'button',class:'primary',id:'write-draft',text:'가사와 프롬프트 작성',onclick:()=>startDraft(false)});
   const manualBtn=el('button',{type:'button',class:'quiet',id:'write-manual',text:'AI 없이 직접 쓰기',onclick:()=>startDraft(true)});
   box.append(
     el('div',{class:'topline'},el('a',{href:'#/pick/'+sel.genreId,text:'← 방향 다시 고르기'}),el('span',{class:'crumbs'},`${g.name} › ${sub.name} › ${c.name} `,el('a',{href:'#/pick/'+sel.genreId,text:'[바꾸기]'}))),
     el('div',{class:'formcard'},el('p',{class:'kicker',text:'STORY'}),el('h1',{id:'story-title',text:'어떤 이야기를 노래할까요?'}),el('p',{class:'lead',text:Catalog.copyOf(sub.id,c.id).oneLine}),
     el('label',{class:'field',for:'flow-story'},'주제나 상황'),story,
     el('p',{class:'help',text:'누가, 어디서, 무엇을 하고 있는지 한두 문장이면 충분해요. 가사는 쓸 때마다 새로 나오고, 한 번 쓰는 데 1~2분 걸려요.'}),
     el('fieldset',{},el('legend',{text:'가사 언어'}),radios('lang',LANGS,inp.lyricsLanguage,v=>saveStory({lyricsLanguage:v},{now:true}))),
     el('fieldset',{},el('legend',{text:'목소리'}),radios('voice',Object.entries(Catalog.voices).map(([k,v])=>[k,v.label]),inp.voiceId,v=>saveStory({voiceId:v},{now:true}))),
     el('fieldset',{},el('legend',{text:'말투'}),radios('delivery',Object.entries(Catalog.deliveries).map(([k,v])=>[k,v.label]),inp.deliveryId,async v=>{await select({type:'delivery',deliveryId:v});deliveryHelp.textContent=Catalog.deliveries[v].help;}),deliveryHelp),
     el('details',{class:'advanced',open:!!inp.advanced},el('summary',{text:'빠르기와 길이 (선택)'}),
       el('div',{class:'adv-row'},el('label',{},'빠르기 ',bpm,' BPM'),el('label',{},'조 ',key)),
       el('div',{class:'adv-row'},el('span',{text:'길이 '}),
         el('label',{},el('input',{type:'radio',name:'len',id:'len-auto',checked:adv.durationMode!=='manual',onchange:saveAdv}),' ',autoLabel),
         el('label',{},el('input',{type:'radio',name:'len',id:'len-manual',checked:adv.durationMode==='manual',onchange:saveAdv}),' 직접 ',manual,'초')),lenWarn),
     el('div',{class:'next'},write,manualBtn),status));
   refreshLen();
 }
 async function startDraft(manual){
   if(writing)return;
   const status=byId('draft-status'),inp=doc.storyInput,sel=doc.selection;
   clearTimeout(storyTimer);await change(d=>{d.storyInput=doc.storyInput;return {};});
   if(!manual&&!inp.story.trim()){status.textContent='노래에 담고 싶은 주제나 상황을 적어 주세요.';byId('flow-story').focus();return;}
   const {prev,avoid}=priorBrief();
   let brief;
   try{brief=SongBrief.buildBrief(sel,doc.storyInput,Catalog.resolve(sel.subgenreId,sel.conceptId),{prevTextureIndex:prev,stretch:true});}
   catch(e){status.textContent=e.kind==='bad-bpm'?'빠르기는 30–300 사이 정수로 적어 주세요.':e.kind==='bad-duration'?'직접 길이는 10–600초 사이 정수로 적어 주세요.':'설정을 확인해 주세요. ('+e.message+')';return;}
   const controls=[...byId('screen-story').querySelectorAll('textarea,input,select,button')];
   writing=true;controls.forEach(c=>c.disabled=true);
   const btn=byId(manual?'write-manual':'write-draft'),label=btn.textContent;btn.textContent='쓰는 중…';
   try{
     let fields;
     if(manual){
       try{await DitTokens.load();}catch{throw Object.assign(new Error('tokenizer'),{kind:'tokenizer'});}
       const s=SongGenerator.skeleton(brief,count);
       fields={kind:'manual',brief,title:s.title,lyrics:s.lyrics,styles:s.styles,human:s.human,trimmed:s.trimmed,warnings:[],generator:null};
     }else{
       const d=await LyricWriter.draft(brief,{engine:writer,avoid,onStatus:(st,text)=>{if(text&&st!=='failed')status.textContent=text;}});
       fields={kind:'ai',brief,title:d.title,lyrics:d.lyrics,styles:d.styles,human:d.human,trimmed:d.trimmed,warnings:d.warnings,generator:d.generator};
     }
     const id=await store.addRevision(fields);doc=store.read();
     status.textContent='';writing=false;go('#/review/'+id);
   }catch(e){
     if(e.kind==='invalid-output')console.warn('[draft] invalid-output',e.diagnostics);
     const m=FAIL[e.kind];status.textContent=typeof m==='function'?m(e):m||('초안을 만들지 못했어요. ('+e.message+')');
   }finally{
     writing=false;btn.textContent=label;controls.forEach(c=>c.disabled=false);
   }
 }

 // ---------- 검수 (T-09) ----------
 const KIND={ai:'AI 초안',edit:'직접 고침',manual:'직접 쓰기',imported:'이전 초안'};
 const FIELDS=[['lyrics','Lyrics · 가사','대괄호 [ ] 줄은 구간 이름과 연주 지시예요. 엔진에는 [Chorus]처럼 구간 이름만 보내고, 연주 지시는 Styles가 전해요. 소괄호 ( )는 코러스로 불릴 수 있어요.'],['styles','Styles · 편곡','어떤 악기가 언제 어떻게 연주할지 영어로 적은 문장이에요.'],['human','Human · 보컬 연출','목소리 높이·세기·숨을 영어로 적은 문장이에요.']];
 const LANG_NAME={ko:'한국어',en:'English',ja:'日本語'};
 const TS=['4/4','3/4','6/8'];
 let rv=null,runner=null,inFlight=false,engineOk=null,retryTimer=null;
 const reviewNav=ReviewNav.create(); // 뒤로 가기로 떠난 검수 화면에 돌아올 때만 방금 커밋한 버전을 연다 (review-nav.js)
 const timeOf=ms=>new Date(ms).toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit'});
 const mmss=s=>`약 ${Math.floor(s/60)}분 ${s%60}초`;
 function lineageKind(id){let r=doc.revisions[id];while(r&&r.kind==='edit')r=doc.revisions[r.parentId];return r?r.kind:null;}
 function content(){return rv.buf?{title:rv.buf.title,lyrics:rv.buf.lyrics,styles:rv.buf.styles,human:rv.buf.human}:{title:rv.rev.title,lyrics:rv.rev.lyrics,styles:rv.rev.styles,human:rv.rev.human};}
 function patchOf(){return rv.buf?.briefPatch||{};}
 function briefNow(){const p=patchOf();try{return Object.keys(p).length?SongBrief.applyBriefPatch(rv.rev.brief,p):rv.rev.brief;}catch{return rv.rev.brief;}}
 function differs(){if(!rv.buf)return false;const c=content();return ['title','lyrics','styles','human'].some(k=>(c[k]??'')!==(rv.rev[k]??''))||Object.keys(patchOf()).length>0;}
 function typed(fields){
   if(!rv.owns)return;
   rv.buf=store.typeBuffer(fields);
   clearTimeout(rv.saveTimer);rv.saveTimer=setTimeout(()=>store.setBuffer().catch(()=>{}),400);
   clearTimeout(rv.checkTimer);rv.checkTimer=setTimeout(refreshChecks,300);
   byId('rv-changed').textContent=differs()?'고친 내용 있음 · 자동으로 보관돼요':'';
 }
 async function leaveReview(){
   if(!rv)return;
   const r=rv;rv=null;clearTimeout(r.saveTimer);clearTimeout(r.checkTimer);clearInterval(retryTimer);
   if(r.owns&&store.ownsEdit()){try{const nid=await store.commitBuffer();reviewNav.left(r.entryKey,r.id,nid);}catch{}store.releaseEdit();}
   doc=store.read();
 }
 async function renderReview(id){
   if(rv&&rv.id!==id)await leaveReview();
   const box=byId('screen-review');
   let tokOk=true;try{await DitTokens.load();}catch{tokOk=false;}
   let owns=await store.holdEdit();
   doc=store.read();
   if(!doc.revisions[id]){go('#/');return;}
   let entryKey=history.state&&history.state.reviewKey;
   if(!entryKey){entryKey=reviewNav.newKey();history.replaceState({...(history.state||{}),reviewKey:entryKey},'',location.href);}
   let buf=null;
   if(owns){buf=await store.openBuffer(id);doc=store.read();}
   else if(doc.editBuffer&&doc.editBuffer.baseRevisionId===id)buf=doc.editBuffer;
   rv={id,entryKey,rev:doc.revisions[id],buf,owns,tokOk,saveTimer:null,checkTimer:null,conflict:null,check:null,settingsOpen:doc.revisions[id].kind==='imported'};
   drawReview();
   clearInterval(retryTimer);
   if(!owns)retryTimer=setInterval(tryEdit,5000);
   checkEngine();
 }
 async function tryEdit(){
   if(!rv||rv.owns)return;
   if(await store.holdEdit()){clearInterval(retryTimer);const id=rv.id;rv=null;await renderReview(id);notice('이제 이 탭에서 고칠 수 있어요.');}
 }
 async function stealEdit(){
   await store.holdEdit({steal:true});doc=store.read();
   const id=rv.id;rv=null;await renderReview(id);
 }
 async function checkEngine(){
   engineOk=null;drawEngine();
   const h=await runner.health();engineOk=h.ok;drawEngine();return h.ok;
 }
 function drawEngine(){
   const e=byId('rv-engine');if(!e)return;
   e.replaceChildren(engineOk===null?el('span',{text:'엔진 확인 중…'}):engineOk?el('span',{class:'ok',text:'● 엔진 연결됨'}):el('span',{class:'off',text:'○ 엔진 꺼짐 — ‘ACE-Step 실행.command’를 연 뒤 '}),
     engineOk?'':el('button',{type:'button',class:'quiet small',text:'연결 확인',onclick:checkEngine}));
 }
 function strikeDit(text,cut){return cut==null?el('pre',{class:'dit',text}):el('pre',{class:'dit'},text.slice(0,cut),el('s',{class:'cut',text:text.slice(cut)}));}
 const WARN={
   'tag-missing':w=>`‘${w.tag}’ 태그 줄이 없어요. 구간 지시 없이 불릴 수 있어요.`,
   syllables:w=>`${w.section||w.slot} ${w.line+1}번째 줄이 ${w.count}음절이에요 (권장 ${w.range[0]}–${w.range[1]}).`,
   parentheses:w=>`소괄호가 있는 줄은 코러스로 불릴 수 있어요: “${w.line}”`,
   shouting:w=>`대문자 낱말은 외치듯 불릴 수 있어요: “${w.line}”`,
   'check-words':w=>`이 세부 장르에서 피하는 말이 있어요: ${w.words.join(', ')}`,
   'final-variation-words':()=>'마지막 훅이 끝 낱말 말고도 바뀌었어요.',
   'avoid-title':()=>'이전 버전과 같은 제목이에요.',
   'avoid-hook':()=>'이전 버전과 같은 훅이에요.',
 };
 function blockText(b,check){
   if(b.code==='dit-too-long'){
     if(check.cutIndex!=null)return `엔진에 보낼 문구가 ${b.tokens}토큰이에요. 248 이하로 줄여 주세요. 지금 보내면 ‘${check.ditText.slice(check.cutIndex,check.cutIndex+20)}…’부터 뒤가 엔진에 닿지 않아요.`;
     return `엔진에 보낼 문구가 ${b.tokens}토큰이에요. 엔진이 적는 방식에 따라 끝부분(빠르기·조·길이 정보)이 잘릴 수 있어 248 이하로 줄여 주세요.`;
   }
   if(b.code==='bpm-conflict')return '글에 적힌 빠르기와 곡 설정이 달라요. 아래에서 하나를 골라 주세요.';
   return b.message||b.code;
 }
 function refreshChecks(){
   if(!rv)return;
   const brief=briefNow(),c=content();
   rv.check=SongGenerator.checkDraft(brief,c,rv.tokOk?count:null);
   const ch=rv.check,panel=byId('rv-checks'),tok=byId('rv-tokens');
   if(!panel)return;
   const items=[];
   if(rv.rev.kind==='imported'||lineageKind(rv.id)==='imported')items.push(el('li',{class:'info',text:'예전 화면에서 만든 초안이에요. 빠르기·박자·조를 골라야 생성할 수 있어요.'}));
   for(const b of ch.blocks)items.push(el('li',{class:'block',text:'✕ '+blockText(b,ch)}));
   const warns=[...ch.warnings,...(rv.rev.warnings||[]).filter(w=>WARN[w.code]&&!['syllables'].includes(w.code))];
   for(const w of warns)items.push(el('li',{class:'warn',text:'⚠ '+(WARN[w.code]?WARN[w.code](w):w.code)}));
   if(!ch.warnings.some(w=>w.code==='check-words'))items.push(el('li',{class:'good',text:'✓ 금지어 없음'}));
   if(!ch.blocks.some(b=>b.code==='bpm-conflict'))items.push(el('li',{class:'good',text:'✓ BPM 충돌 없음'}));
   if(rv.rev.trimmed?.length){
     const word=rv.rev.generator?.raw?.wordNotes?.[0]?.word;
     items.push(el('li',{class:'info',text:'길이 한도 때문에 빠진 지시: '+rv.rev.trimmed.map(t=>t==='wordNote'?`낱말 지시${word?` ‘${word}’`:''}`:'질감 문장').join(', ')}));
   }
   panel.replaceChildren(...items);
   const n=ch.ditTokens,over=n!=null&&n>248;
   tok.replaceChildren(
     el('span',{class:over?'over':'',text:n==null?'엔진에 보낼 문구 길이를 확인할 수 없어요':`엔진에 보낼 문구 ${n} / 248`}),
     ch.ditText?el('details',{},el('summary',{text:'펼쳐 보기'}),strikeDit(ch.ditText,ch.cutIndex)):'',
     el('details',{id:'rv-lyrics-sent'},el('summary',{text:`엔진에 보낼 가사${ch.lyricsTokens==null?'':` · ${ch.lyricsTokens} / ${DitTokens.LIMITS.LYRICS_LIMIT}`}${ch.lyricsSent!==String(c.lyrics||'').trim()?' · 구간 이름만 보내요':''}`}),el('pre',{class:'dit',text:ch.lyricsSent})),
     over&&lineageKind(rv.id)!=='imported'&&rv.owns?el('button',{type:'button',class:'quiet small',text:'이 초안의 기본 문장으로 되돌리기',onclick:revertDefaults}):'');
   drawGenerate();
 }
 async function revertDefaults(){
   const base=await store.commitBuffer({keepOpen:true});doc=store.read();
   const def=SongGenerator.defaultTexts(doc.revisions,base,count);if(!def)return;
   if(base!==rv.id)history.replaceState(null,'','#/review/'+base);
   const id=base;rv=null;await renderReview(id);
   rv.buf=store.typeBuffer({styles:def.styles,human:def.human});await store.setBuffer();
   drawReview();notice('Styles와 Human을 이 초안의 기본 문장으로 되돌렸어요. 고친 글은 버전 목록에 남았어요.');
 }
 function bpmChoices(){
   const box=byId('rv-bpm');if(!box)return;box.replaceChildren();
   const brief=briefNow(),d=AceClient.detectBpmConflict(content(),brief.bpm);
   if(!d.conflict||!rv.owns)return;
   const others=d.found.filter(n=>n!==brief.bpm);
   const q=others.length===1?`Styles나 Human에는 ${others[0]} BPM, 곡 설정은 ${brief.bpm} BPM이에요. 어느 빠르기로 만들까요?`:`글에 빠르기가 여러 개 있어요(${others.join(', ')}). 곡 설정은 ${brief.bpm} BPM이에요. 하나를 골라 주세요.`;
   box.append(el('p',{text:q}),...d.choices.map(ch=>el('button',{type:'button',class:'quiet',disabled:!ch.enabled,text:`${ch.bpm} BPM으로`,onclick:()=>chooseBpm(ch.bpm)})));
 }
 function chooseBpm(n){
   const r=AceClient.applyBpmChoice(content(),rv.rev.brief,n,count);
   const patch={...patchOf()};if(n===rv.rev.brief.bpm)delete patch.bpm;else patch.bpm=n;
   rv.buf=store.typeBuffer({styles:r.content.styles,human:r.content.human,briefPatch:patch},{replacePatch:true});
   clearTimeout(rv.saveTimer);store.setBuffer().catch(()=>{});
   drawReview();
 }
 function setPatch(next){
   const patch={...patchOf(),...next};
   for(const [k,v] of Object.entries(next))if(v===undefined||v===rv.rev.brief[k])delete patch[k];
   rv.buf=store.typeBuffer({briefPatch:patch},{replacePatch:true});
   clearTimeout(rv.saveTimer);store.setBuffer().catch(()=>{});
 }
 function drawSettings(){
   const box=byId('rv-settings');if(!box)return;
   const b=briefNow(),ro=!rv.owns;
   const summary=`ACE-Step 1.5 · ${b.bpm??'빠르기 ?'} BPM · ${b.timeSignature??'박자 ?'} · ${b.keyScale??'조 ?'} · ${b.durationSec?mmss(b.durationSec):'길이 ?'} · ${LANG_NAME[b.lyricsLanguage]||b.lyricsLanguage}`;
   box.replaceChildren(el('span',{text:summary}),ro?null:el('button',{type:'button',class:'quiet small',text:rv.settingsOpen?'접기':'설정 바꾸기',onclick:()=>{rv.settingsOpen=!rv.settingsOpen;drawSettings();}}));
   if(!rv.settingsOpen||ro)return;
   const imported=rv.rev.brief.sections==null;
   const bpm=el('input',{type:'number',min:'30',max:'300',step:'1',value:b.bpm??'','aria-label':'빠르기 (BPM)',placeholder:'골라 주세요'});
   bpm.onchange=()=>{const n=Number(bpm.value);if(!Number.isInteger(n)||n<30||n>300){notice('빠르기는 30–300 사이 정수로 적어 주세요.');drawSettings();return;}
     const r=AceClient.onSettingsBpm(content(),briefNow(),n,count);
     if(r.notice){typed({styles:r.content.styles,human:r.content.human});notice(r.notice);}
     setPatch({bpm:n});drawReview();};
   const key=el('select',{'aria-label':'조'},new Option('골라 주세요',''),...KEYS.map(k=>new Option(k,k)));key.value=b.keyScale||'';
   key.onchange=()=>{setPatch({keyScale:key.value||undefined});drawReview();};
   const ts=el('select',{'aria-label':'박자'},new Option('골라 주세요',''),...TS.map(t=>new Option(t,t)));ts.value=b.timeSignature||'';
   ts.onchange=()=>{setPatch({timeSignature:ts.value||undefined});drawReview();};
   const auto=b.sections?SongBrief.computeDuration(b.totalBars,b.bpm,b.timeSignature):null;
   const manual=el('input',{type:'number',min:'10',max:'600',step:'1','aria-label':'길이 (초)',value:String(b.durationSec??'')});
   manual.onchange=()=>{const n=Number(manual.value);if(!Number.isInteger(n)||n<10||n>600){notice('길이는 10–600초 사이 정수로 적어 주세요.');drawSettings();return;}setPatch({durationMode:imported?undefined:'manual',durationSec:n});drawReview();};
   box.append(el('div',{class:'adv-row'},el('label',{},'빠르기 ',bpm,' BPM'),imported?el('label',{},'박자 ',ts):null,el('label',{},'조 ',key),
     auto?el('label',{},el('input',{type:'radio',name:'rvlen',checked:b.durationMode!=='manual',onchange:()=>{setPatch({durationMode:'auto',durationSec:undefined});drawReview();}}),` 자동 (${mmss(auto)})`):null,
     el('label',{},auto?el('input',{type:'radio',name:'rvlen',checked:b.durationMode==='manual',onchange:()=>manual.focus()}):null,' 직접 ',manual,'초')),
     auto&&b.durationMode==='manual'&&b.durationSec<auto?el('small',{class:'warn',text:'마지막 후렴이 잘릴 수 있어요.'}):null);
 }
 function takesOf(id){return Object.values(store.read().takes).filter(t=>t.revisionId===id).sort((a,b)=>b.n-a.n);}
 function drawGenerate(){
   const box=byId('rv-generate');if(!box||!rv)return;
   const ch=rv.check,lockOk=store.status.locks;
   const takes=takesOf(rv.id).map(t=>runner.live(t.id)||t);
   const busy=takes.find(t=>SongStore.IN_PROGRESS.includes(t.status));
   const parts=[];
   if(!lockOk)parts.push(el('p',{class:'warn',text:'이 브라우저 창에서는 탭 사이 중복 생성을 막을 수 없어 생성을 껐어요. 최신 Chrome에서 열어 주세요. 여러 탭에서 동시에 고치면 한쪽 내용이 덮일 수 있어요.'}));
   if(!rv.owns&&lockOk)parts.push(el('p',{class:'readonly'},'다른 탭에서 고치는 중이에요 · ',el('button',{type:'button',class:'quiet small',text:'여기서 고치기',onclick:stealEdit})));
   else if(busy&&!differs())parts.push(el('p',{class:'take-line',role:'status'},`${{submitting:'요청을 보내는 중',queued:'만드는 중',running:'만드는 중',paused:'연결 끊김',unknown:'접수 확인 필요'}[busy.status]} · `,el('a',{href:'#/take/'+busy.id,text:'결과 보기'})));
   else parts.push(el('button',{type:'button',class:'primary',id:'rv-go',disabled:!lockOk||inFlight||!ch||!ch.ok,text:inFlight?'요청 준비 중…':'ACE-Step으로 한 곡 생성',onclick:onGenerate}));
   const last=takes.find(t=>t!==busy);
   if(last&&!(busy&&!differs()))parts.push(el('p',{class:'take-line'},'지난 '+AceClient.takeLine(last)+' · ',el('a',{href:'#/take/'+last.id,text:'결과 보기'})));
   parts.push(el('p',{class:'gen-msg',id:'rv-msg',role:'status',text:rv.msg||''}));
   box.replaceChildren(...parts);
 }
 function setFieldsReadonly(on){if(!rv)return;const lock=on||!rv.owns;for(const n of byId('screen-review').querySelectorAll('textarea,input,select')){if(n.tagName==='SELECT'&&n.id!=='rv-version')n.disabled=lock;else if(n.tagName!=='SELECT')n.readOnly=lock;}}
 async function onGenerate(){
   if(inFlight||!rv)return;
   inFlight=true;rv.msg='';drawGenerate();setFieldsReadonly(true);
   const fail=m=>{rv.msg=m;inFlight=false;if(rv){setFieldsReadonly(false);drawGenerate();}};
   refreshChecks();
   if(!rv.check.ok){fail('생성하기 전에 오른쪽 ✕ 항목을 고쳐 주세요.');bpmChoices();return;}
   const id0=rv.id;
   try{
     const out=await runner.startTake({fromBuffer:true,onReserved:({revisionId,takeId})=>{history.replaceState(null,'','#/review/'+revisionId);inFlight=false;location.hash='#/take/'+takeId;}});
     inFlight=false;doc=store.read();
     if(out.existing){notice('이 버전은 이미 만드는 중이에요.');location.hash='#/take/'+out.takeId;}
   }catch(e){
     const M={'engine-off':'엔진이 꺼져 있어요. ‘ACE-Step 실행.command’를 연 뒤 [연결 확인]을 눌러 주세요.','no-locks':'이 브라우저 창에서는 탭 사이 중복 생성을 막을 수 없어 생성을 껐어요. 최신 Chrome에서 열어 주세요.','dit-too-long':'엔진에 보낼 문구가 248토큰을 넘어요. 줄인 뒤 다시 눌러 주세요.'};
     if(e.kind==='engine-off'){engineOk=false;drawEngine();}
     fail(M[e.kind]||e.message);
     if(e.kind==='not-owner'&&rv&&rv.id===id0){rv=null;await renderReview(id0);}
   }
 }
 async function otherDraft(){
   const msg=byId('rv-other-msg');
   if(rv.owns){try{await store.commitBuffer({keepOpen:true});}catch{}}
   doc=store.read();
   const song=doc.songs[doc.currentSongId]||doc.songs[rv.rev.songId];
   const cur=doc.revisions[song.currentRevisionId]||rv.rev;
   const brief=SongBrief.withNextTexture(cur.brief);
   const revs=Object.values(doc.revisions).filter(r=>r.songId===cur.songId);
   const avoid={titles:[...new Set(revs.map(r=>r.title).filter(Boolean))],hooks:[...new Set(revs.map(r=>r.generator?.raw?.slots?.A).filter(Boolean))]};
   const btn=byId('rv-other');btn.disabled=true;btn.textContent='쓰는 중…';
   try{
     const d=await LyricWriter.draft(brief,{engine:writer,avoid,onStatus:(st,t)=>{if(t&&st!=='failed')msg.textContent=t;}});
     const id=await store.transact(dd=>{dd.currentSongId=cur.songId;return {};}).then(()=>store.addRevision({kind:'ai',brief,title:d.title,lyrics:d.lyrics,styles:d.styles,human:d.human,trimmed:d.trimmed,warnings:d.warnings,generator:d.generator,songId:cur.songId}));
     msg.textContent='';go('#/review/'+id);
   }catch(e){if(e.kind==='invalid-output')console.warn('[draft] invalid-output',e.diagnostics);const m=FAIL[e.kind];msg.textContent=typeof m==='function'?m(e):m||('초안을 만들지 못했어요. ('+e.message+')');btn.disabled=false;btn.textContent='다른 초안 쓰기';}
 }
 function saveTxt(){
   const c=content(),blob=new Blob([['LYRICS','STYLES','HUMAN'].map((h,i)=>h+'\n\n'+c[['lyrics','styles','human'][i]]).join('\n\n')],{type:'text/plain;charset=utf-8'});
   const a=document.createElement('a'),url=URL.createObjectURL(blob);a.href=url;a.download=(c.title||'제목 없는 곡').replace(/[\\/:*?"<>|]/g,'-')+'.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
 }
 function drawReview(){
   const box=byId('screen-review'),rev=rv.rev,b=rev.brief,c=content(),sel=doc.selection;
   const song=doc.songs[rev.songId];
   const versions=Object.values(doc.revisions).filter(r=>r.songId===rev.songId).sort((a,b2)=>b2.n-a.n);
   const cName=id=>id?Catalog.concept(id)?.name:null;
   const crumbs=b.subgenreId?[Catalog.genre(b.genreId)?.name,Catalog.subgenre(b.subgenreId)?.name,cName(b.conceptId)].join(' › '):'이전 초안';
   const title=el('input',{id:'rv-title',type:'text',value:c.title,'aria-label':'곡 제목',readonly:!rv.owns});title.oninput=()=>typed({title:title.value});
   const vsel=el('select',{id:'rv-version','aria-label':'버전'},...versions.map(r=>new Option(`v${r.n} · ${KIND[r.kind]||r.kind}${r.brief.conceptId&&r.brief.conceptId!==sel.conceptId?' · '+cName(r.brief.conceptId):''} · ${timeOf(r.createdAt)}${song.currentRevisionId===r.id?' (현재)':''}`,r.id)));
   vsel.value=rev.id;vsel.onchange=()=>go('#/review/'+vsel.value);
   const mismatch=b.conceptId&&sel.conceptId&&(b.conceptId!==sel.conceptId||b.subgenreId!==sel.subgenreId);
   const strip=b.conceptId?Catalog.copyOf(b.subgenreId,b.conceptId):null;
   const fields=FIELDS.map(([k,label,help])=>{
     const ta=el('textarea',{id:'rv-'+k,rows:k==='lyrics'?'20':'5',readonly:!rv.owns});ta.value=c[k];
     ta.oninput=()=>typed({[k]:ta.value});
     if(k!=='lyrics')ta.onblur=bpmChoices;
     return [el('div',{class:'fieldhead'},el('label',{for:'rv-'+k,text:label}),el('button',{type:'button',class:'quiet small',text:'복사',onclick:async()=>{try{await navigator.clipboard.writeText(ta.value);notice('복사했어요.');}catch{ta.select();notice('선택한 문구를 복사하세요.');}}})),ta,el('p',{class:'help',text:help})];
   });
   box.replaceChildren(
     el('div',{class:'topline'},el('a',{href:'#/story',text:'← 이야기 고치기'}),el('span',{class:'crumbs',text:crumbs})),
     el('p',{class:'kicker',text:'LYRICS · 가사 검토'}),el('h1',{id:'review-title',class:'sr-title',text:c.title||'제목 없는 곡'}),
     el('label',{class:'field',for:'rv-title'},'곡 제목'),title,
     el('div',{class:'versionrow'},el('label',{for:'rv-version',text:'버전 '}),vsel,el('span',{id:'rv-changed',class:'help',text:differs()?'고친 내용 있음 · 자동으로 보관돼요':'(고친 내용은 자동으로 보관돼요)'})),
     !rv.owns&&store.status.locks?el('p',{class:'readonly'},'다른 탭에서 이 초안을 고치고 있어요. ',el('button',{type:'button',class:'quiet small',text:'여기서 고치기',onclick:stealEdit})):'',
     mismatch?el('p',{class:'mismatch'},`이 초안은 ‘${cName(b.conceptId)}’으로 쓴 초안이에요. 지금 고른 ‘${cName(sel.conceptId)}’으로 `,el('a',{href:'#/story',text:'[가사와 프롬프트 작성]'})):'',
     el('div',{class:'review-grid'},
       el('div',{class:'review-main'},...fields.flat()),
       el('aside',{class:'review-side'},el('h2',{text:'이 초안이 지시하는 것'}),
         strip?el('dl',{class:'stripdl'},...[['start','처음'],['chorus','후렴'],['end','마지막']].flatMap(([k,l])=>[el('dt',{text:l}),el('dd',{text:strip[k]})])):'',
         el('ul',{id:'rv-checks',class:'checks'}))),
     el('section',{class:'makecard'},el('p',{class:'kicker',text:'MAKE THE SONG'}),el('h2',{text:'이 가사로 노래 만들기'}),
     el('div',{id:'rv-settings',class:'settings'}),
     el('div',{id:'rv-tokens',class:'tokens'}),
     el('div',{id:'rv-engine',class:'engine'}),
     el('div',{id:'rv-bpm',class:'bpmchoice'}),
     el('div',{id:'rv-generate',class:'generate'})),
     el('p',{class:'secondary'},
       rev.brief.sections?el('button',{type:'button',class:'linkish',id:'rv-other',text:'다른 초안 쓰기',onclick:otherDraft}):'',' · ',
       el('button',{type:'button',class:'linkish',text:'TXT 저장',onclick:saveTxt}),` · 이 곡의 테이크 ${Object.values(doc.takes).filter(t=>t.songId===rev.songId).length}개`),
     el('p',{id:'rv-other-msg',role:'status',class:'status'}));
   drawSettings();drawEngine();refreshChecks();bpmChoices();
 }

 // ---------- 결과 (T-10) ----------
 let tk=null,tickTimer=null,avgSec=null;
 const STATUS_NAME={submitting:'요청 보내는 중',queued:'대기',running:'만드는 중',paused:'연결 끊김',unknown:'접수 확인 필요',succeeded:'완성',failed:'실패',lost:'작업 번호를 모름',abandoned:'두고 새로 만든 테이크'};
 const FAIL_TEXT={busy:()=>'엔진의 대기열이 가득 찼어요. 잠시 뒤 다시 생성하세요. 초안은 그대로 있어요.',rejected:e=>`엔진이 요청을 받지 않았어요: ${e.message}.`,
   engine:e=>`${e.message||AceClient.DEFAULT_ERROR.engine} 초안은 그대로 있어요.`,timeout:()=>'엔진 기록상 이 작업이 1시간 안에 끝나지 않았어요. 엔진이 도중에 다시 시작됐을 수 있어요.','bad-result':()=>'결과 주소를 확인할 수 없어요.'};
 const takeNow=id=>runner.live(id)||store.read().takes[id];
 const clock=ms=>new Date(ms).toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit',second:'2-digit'});
 const elapsed=ms=>{const s=Math.max(0,Math.floor(ms/1000));return `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;};
 function confirmDialog(text,yes){
   return new Promise(res=>{
     const d=el('dialog',{class:'confirm'},el('p',{text}),el('div',{class:'next'},
       el('button',{type:'button',class:'primary',text:yes,onclick:()=>{d.close();res(true);}}),
       el('button',{type:'button',class:'quiet',text:'취소',onclick:()=>{d.close();res(false);}})));
     d.addEventListener('close',()=>{d.remove();res(false);});
     document.body.append(d);d.showModal();
   });
 }
 async function regenerate(t,{replace=false}={}){
   if(replace){
     const q=t.status==='unknown'?'엔진이 이 요청을 이미 받았다면 같은 곡이 두 번 만들어져요. 엔진 창에서 작업이 시작되지 않은 것을 확인했나요?':'이 테이크는 엔진에서 계속 만들어지고 있을 수 있어요. 두고 새로 만들까요?';
     if(!await confirmDialog(q,t.status==='unknown'?'확인했어요, 다시 요청':'두고 새로 만들기'))return;
   }
   tk.msg='요청 준비 중…';drawTake();
   try{
     const out=await runner.startTake({revisionId:t.revisionId,replaceTakeId:replace?t.id:null,onReserved:({takeId})=>go('#/take/'+takeId)});
     if(out.existing){notice('이 초안은 이미 만드는 중이에요.');go('#/take/'+out.takeId);}
   }catch(e){
     const M={'engine-off':'엔진이 꺼져 있어요. ‘ACE-Step 실행.command’를 연 뒤 다시 눌러 주세요.','no-locks':'이 브라우저 창에서는 탭 사이 중복 생성을 막을 수 없어 생성을 껐어요. 최신 Chrome에서 열어 주세요.','dit-too-long':'이 초안은 엔진에 보낼 문구가 248토큰을 넘어요. 초안 수정에서 줄여 주세요.','meta-missing':'빠르기·박자·조·길이를 골라야 생성할 수 있어요. 초안 수정에서 골라 주세요.'};
     if(tk){tk.msg=M[e.kind]||e.message;drawTake();}
   }
 }
 function renderTake(id){
   clearInterval(tickTimer);
   tk={id,audio:'loading',localUrl:null,msg:''};
   drawTake(true);
   tickTimer=setInterval(()=>{if(tk&&['queued','running','submitting'].includes(takeNow(tk.id)?.status))drawStatus();},1000);
   runner.stats().then(s=>{avgSec=s&&s.avg_job_seconds||null;if(tk)drawStatus();});
 }
 function statusText(t){
   switch(t.status){
     case 'submitting':return '엔진에 요청을 보내는 중…';
     case 'queued':return t.queuePositionAtSubmit===0?'차례를 기다리는 중 · 접수할 때 바로 시작할 차례였어요':`차례를 기다리는 중${t.queuePositionAtSubmit!=null?` · 접수할 때 대기 ${t.queuePositionAtSubmit}번째`:''}`;
     case 'running':{
       let s=`곡을 만드는 중 · ${elapsed(Date.now()-t.submittedAt)} 지남${t.lastCheckedAt?` · 마지막 확인 ${clock(t.lastCheckedAt)}`:''}`;
       if(typeof t.lastProgress==='number')s+=` · ${Math.round(t.lastProgress*100)}%`;
       if(t.progressChangedAt&&Date.now()-t.progressChangedAt>=600000)s+=' 10분째 진행값이 바뀌지 않았어요. 엔진 창에서 작업이 계속되는지 확인하세요.';
       return s;}
     case 'succeeded':return tk.audio==='error'?'음원 파일을 열 수 없어요. 엔진이 꺼졌거나 파일이 지워졌을 수 있어요. 저장해 둔 WAV가 있으면 열어 보세요.':tk.audio==='loading'?'완성됐어요. 음원을 불러오는 중…':'';
     case 'failed':return (FAIL_TEXT[t.error?.kind]||FAIL_TEXT.engine)(t.error||{});
     case 'unknown':return '요청이 엔진에 닿았는지 확인하지 못했어요. ACE-Step 창에 새 작업이 시작됐는지 본 뒤, 시작되지 않았으면 ‘다시 요청’을 누르세요.';
     case 'paused':return '엔진과 연결이 끊겨 확인을 멈췄어요. 엔진이 켜져 있으면 ‘상태 다시 확인’을 누르세요. 같은 작업을 다시 확인할 뿐 새로 만들지 않아요.';
     case 'lost':return '엔진이 이 작업 번호를 모른다고 세 번 답했어요. 엔진이 다시 시작됐을 수 있어요.';
     case 'abandoned':return '이 테이크는 두고 새로 만들었어요.';
   }
   return t.status;
 }
 function drawStatus(){
   const box=byId('tk-status');if(!box||!tk)return;const t=takeNow(tk.id);if(!t)return;
   let s=statusText(t);
   if(avgSec&&['queued','running'].includes(t.status))s+=` · 평균 ${Math.max(1,Math.round(avgSec/60))}분쯤 걸려요`;
   box.textContent=s;
 }
 function drawTake(focus=false){
   const box=byId('screen-take');if(!tk)return;
   const d=store.read(),t=takeNow(tk.id);if(!t){go('#/');return;}
   const rev=d.revisions[t.revisionId],title=rev?.title||'제목 없는 곡';
   const p=t.payload;
   const btn=(text,fn,cls='quiet')=>el('button',{type:'button',class:cls,text,onclick:fn});
   const actions=[];
   const edit=el('a',{href:'#/review/'+t.revisionId,text:'초안 수정'});
   const noAudio=t.status==='succeeded'&&tk.audio==='error'&&!tk.localUrl;
   if(t.status==='succeeded'&&!noAudio){
     actions.push(btn('WAV 저장',async()=>{try{const name=await runner.downloadWav(t,title);notice(name+'으로 저장했어요.');}catch(e){tk.audio='error';drawTake();}},'primary'),
       el('small',{class:'help',text:'다운로드하면 엔진 상태와 관계없이 보관할 수 있어요.'}));
   }
   if(['succeeded','failed','lost'].includes(t.status))actions.push(btn('같은 초안으로 다시 생성',()=>regenerate(t)));
   if(t.status==='unknown')actions.push(btn('다시 요청',()=>regenerate(t,{replace:true}),'primary'));
   if(t.status==='paused'||t.status==='lost')actions.push(btn('상태 다시 확인',async()=>{await runner.checkAgain(t.id);notice('같은 작업 번호로 다시 확인하고 있어요.');}));
   if(t.status==='paused')actions.push(btn('이 테이크를 두고 새로 만들기',()=>regenerate(t,{replace:true})));
   if(['succeeded','failed'].includes(t.status)&&!noAudio)actions.push(edit);
   const cmp=HarmonyAB.forTake(d,t.id);if(cmp)actions.push(el('a',{href:'#/compare/'+cmp.id,text:'같은 후렴 비교'}));
   let player='';
   if(t.status==='succeeded'){
     const showAudio=!(tk.audio==='error'&&!tk.localUrl);
     const audio=showAudio?el('audio',{controls:true,preload:'metadata',src:tk.localUrl||t.result.url,'aria-label':`${title} 테이크 ${t.n} 재생`}):null;
     if(audio){
       audio.addEventListener('play',()=>byId('tk-cover')?.classList.add('playing'));
       for(const ev of ['pause','ended'])audio.addEventListener(ev,()=>byId('tk-cover')?.classList.remove('playing'));
       audio.addEventListener('loadedmetadata',()=>{if(tk&&tk.audio!=='ready'){tk.audio='ready';drawStatus();}});
       audio.addEventListener('error',()=>{if(!tk||tk.localUrl||tk.audio==='error'||!audio.isConnected)return;tk.audio='error';drawTake();});
     }
     const pick=el('input',{type:'file',accept:'audio/wav,audio/*','aria-label':'저장한 WAV 열기'});
     pick.onchange=()=>{const f=pick.files[0];if(!f)return;if(tk.localUrl)URL.revokeObjectURL(tk.localUrl);tk.localUrl=URL.createObjectURL(f);tk.audio='ready';drawTake();};
     player=el('div',{class:'player'},audio||'',tk.audio==='error'?el('label',{class:'filepick'},'저장한 WAV 열기 ',pick):'');
   }
   const takes=Object.values(d.takes).filter(x=>x.songId===t.songId).sort((a,b)=>b.n-a.n);
   const list=el('ul',{class:'takelist'},...takes.map(x=>{const xr=d.revisions[x.revisionId];const xl=runner.live(x.id)||x;
     return el('li',{class:(x.id===t.id?'current ':'')+(x.status==='abandoned'?'dim':'')},el('a',{href:'#/take/'+x.id,'aria-current':x.id===t.id?'page':false,text:`${x.id===t.id?'●':'○'} 테이크 ${x.n} · v${xr?.n??'?'} · ${STATUS_NAME[xl.status]||xl.status} · ${timeOf(x.finishedAt||x.submittedAt)}`}));}));
   box.replaceChildren(
     el('div',{class:'topline'},el('a',{href:'#/review/'+t.revisionId,text:'← 초안 수정'}),el('span',{class:'crumbs',text:rev?.brief?.conceptId?Catalog.concept(rev.brief.conceptId)?.name:''})),
     el('section',{class:'nowcard'+(t.status==='succeeded'?' done':'')},
       el('div',{id:'tk-cover',class:'nowcover'},LpCover.sleeve({title},{small:true})),
       el('div',{class:'nowbody'},
         el('p',{class:'kicker',text:t.status==='succeeded'?'NOW PLAYING · SONG':'IN THE STUDIO · SONG'}),
         el('h1',{id:'take-title'},title,el('span',{class:'take-n',text:` 테이크 ${t.n}`})),
         el('p',{id:'tk-status',class:'tk-status',role:'status'}),
         player,
         el('div',{class:'next'},...actions),
         el('p',{class:'gen-msg',role:'status',text:tk.msg||''}))),
     el('details',{class:'sent'},el('summary',{text:`이 테이크에 쓴 초안 (v${rev?.n??'?'} · ${KIND[rev?.kind]||''})`}),
       el('p',{class:'help',text:`${p.bpm} BPM · ${p.time_signature==='6'?'6/8':p.time_signature+'/4'} · ${p.key_scale} · ${p.audio_duration}초 · ${LANG_NAME[p.vocal_language]||p.vocal_language} · 엔진에 보낸 문구 ${t.ditTokens} / 248`}),
       el('h3',{text:'Lyrics'}),el('pre',{class:'dit',text:p.lyrics}),el('h3',{text:'엔진에 보낸 문구 (Styles + Human)'}),el('pre',{class:'dit',text:p.prompt}),
       el('a',{href:'#/review/'+t.revisionId,text:'이 초안으로 돌아가 고치기'})),
     el('h2',{text:'이 곡의 테이크'}),list);
   drawStatus();
 }
 // 다른 화면에서 완성 알림 (01 5단계 '생성 중 이동')
 const lastStatus=new Map();
 function onTakeChange(){
   const d=store.read();
   for(const t0 of Object.values(d.takes)){
     const t=runner.live(t0.id)||t0,prev=lastStatus.get(t.id);lastStatus.set(t.id,t.status);
     if(prev&&prev!==t.status&&t.status==='succeeded'&&!(tk&&tk.id===t.id&&location.hash==='#/take/'+t.id)){
       const n=byId('flow-notice');n.replaceChildren(`테이크 ${t.n}이 완성됐어요 `,el('a',{href:'#/take/'+t.id,text:'[듣기]'}));
     }
   }
   if(tk&&location.hash==='#/take/'+tk.id){const t=takeNow(tk.id);if(t&&(t.status!==tk.drawn)){tk.drawn=t.status;drawTake();}else drawStatus();}
   if(rv)drawGenerate();
   compareView.refresh();
 }
 const compareView=CompareView.create({box:()=>byId('screen-compare'),el,store:()=>store,runner:()=>runner,notice});

 // ---------- 라우팅 ----------
 async function route(){
   const legacy=byId('legacy'),flow=byId('flow');
   if(location.hash==='#legacy'){compareView.leave();if(rv)await leaveReview();flow.hidden=true;legacy.hidden=false;return;}
   if(!isFlow()){history.replaceState(null,'','#/');}
   legacy.hidden=true;flow.hidden=false;
   if(!store)return;
   doc=store.read();
   const parts=location.hash.slice(2).split('/').filter(Boolean),sel=doc.selection;
   const carry=lastNotice;notice(carry);lastNotice='';
   const redirect=h=>{history.replaceState(null,'',h);route();};
   if(rv&&!(parts[0]==='review'&&parts[1]===rv.id))await leaveReview();
   if(parts[0]!=='compare')compareView.leave();
   if(parts[0]!=='take'){clearInterval(tickTimer);if(tk&&tk.localUrl)URL.revokeObjectURL(tk.localUrl);tk=null;}
   switch(parts[0]){
     case undefined:renderHome();show('home','home-title');break;
     case 'pick':{
       const g=Catalog.genre(parts[1]);
       if(!g){redirect('#/');return;}
       if(g.status!=='open'){lastNotice=soonMessage();redirect('#/');return;}
       if(sel.genreId!==g.id){await select({type:'genre',genreId:g.id});}
       renderPick(g.id);show('pick','pick-title');break;}
     case 'story':
       if(!sel.genreId){redirect('#/');return;}
       if(!sel.subgenreId||!sel.conceptId){redirect('#/pick/'+sel.genreId);return;}
       renderStory();show('story','story-title');break;
     case 'review':
       {const want=reviewNav.target(history.state&&history.state.reviewKey,parts[1],id=>!!doc.revisions[id]);
        if(want!==parts[1]){history.replaceState(history.state,'','#/review/'+want);route();return;}}
       if(!doc.revisions[parts[1]]){lastNotice='찾을 수 없는 초안이에요. 이어서 작업에서 다시 열어 주세요.';redirect('#/');return;}
       if(rv&&rv.id===parts[1]&&!rv.stale){show('review','review-title');break;}
       await renderReview(parts[1]);show('review','review-title');break;
     case 'take':{
       const t=doc.takes[parts[1]];
       if(!t){lastNotice='찾을 수 없는 테이크예요. 이어서 작업에서 다시 열어 주세요.';redirect('#/');return;}
       if(!(tk&&tk.id===t.id))renderTake(t.id);else drawTake();
       show('take','take-title');break;}
     case 'compare':{
       const hash=location.hash,ok=parts[1]&&/^[\w-]+$/.test(parts[1])&&await compareView.render(parts[1]);
       if(location.hash!==hash){if(!location.hash.startsWith('#/compare/'))compareView.leave();return;}
       if(!ok){lastNotice='찾을 수 없는 비교예요.';redirect('#/');return;}
       show('compare','compare-title');break;}
     default:
       lastNotice='찾을 수 없는 화면이에요.';redirect('#/');
   }
 }
 window.addEventListener('hashchange',route);
 window.addEventListener('storage',e=>{
   if(e.key!=='songdesk.2'||!store||!isFlow()||writing)return;
   doc=store.read();
   if(tk){onTakeChange();return;}
   if(rv){
     if(!rv.owns){const b=doc.editBuffer;rv.rev=doc.revisions[rv.id]||rv.rev;rv.buf=b&&b.baseRevisionId===rv.id?b:null;drawReview();tryEdit();}
     else drawGenerate();
     return;
   }
   const active=document.activeElement;if(!(active&&/^(TEXTAREA|INPUT|SELECT)$/.test(active.tagName)))route();});
 window.addEventListener('pagehide',()=>{if(rv&&rv.owns&&store.pending())store.setBuffer().catch(()=>{});if(storyTimer){clearTimeout(storyTimer);try{store?.transact(d=>{d.storyInput=doc.storyInput;return {};});}catch{}}});
 (async()=>{
   if(location.hash!=='#legacy'){byId('legacy').hidden=true;byId('flow').hidden=false;}
   store=await SongStore.open({storage,locks:navigator.locks});
   store.subscribe(e=>{if(e.type!=='edit-lost')return;notice(e.savedRevision?`다른 탭이 고치기 시작했어요. 이 탭에서 고친 내용은 v${e.savedRevision.n}으로 남겼어요.`:'다른 탭이 고치기 시작했어요.');if(rv){const id=rv.id;rv.owns=false;doc=store.read();rv=null;renderReview(id);}});
   runner=AceClient.createRunner({store,fetch:(u,o)=>fetch(u,o),locks:navigator.locks,onChange:onTakeChange});
   try{await store.migrateV1();}catch{}
   doc=store.read();
   for(const t of Object.values(doc.takes))lastStatus.set(t.id,t.status);
   route();
   runner.watch();
 })();
})();
