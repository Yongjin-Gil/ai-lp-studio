'use strict';
// 스튜디오의 앨범 화면: #/ 새 앨범(컨셉 입력). 앨범 목록은 studio.html에 있다. #/a/<id> 기획. 작업은 서버가 하고 화면은 읽기만 한다.
(()=>{
 const el=(tag,props={},...kids)=>{const n=document.createElement(tag);for(const [k,v] of Object.entries(props)){if(k==='class')n.className=v;else if(k==='text')n.textContent=v;else if(k.startsWith('on'))n.addEventListener(k.slice(2),v);else if(v===true)n.setAttribute(k,'');else if(v!==false&&v!=null)n.setAttribute(k,v);}n.append(...kids.flat().filter(x=>x!=null&&x!==false));return n;};
 const byId=id=>document.getElementById(id),screen=byId('screen');
 const notice=t=>{byId('album-notice').textContent=t||'';};
 const mmss=s=>`${Math.floor(s/60)}분 ${s%60}초`;
 const DRAFT='albumdesk.draft';
 const saved=()=>{try{return JSON.parse(localStorage.getItem(DRAFT))||{};}catch{return {};}};
 const save=v=>{try{localStorage.setItem(DRAFT,JSON.stringify(v));}catch{}};
 let serial=0,timer=null;

 async function call(path,body){
  let r;
  try{r=await fetch('/api/'+path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{});}
  catch{throw new Error('서버가 꺼져 있어요. ‘앨범 만들기 실행.command’를 연 뒤 다시 시도해 주세요.');}
  const d=await r.json().catch(()=>null);
  if(!r.ok)throw new Error(d?.error||'서버에서 오류가 났어요.');
  if(d===null)throw new Error('서버의 답을 읽을 수 없어요.');
  return d;
 }

 const ENGINE={ready:'켜짐',starting:'켜는 중…',off:'꺼짐'};
 async function drawEngines(){
  try{const s=await call('status');byId('engines').replaceChildren(...s.engines.map(e=>el('span',{class:e.status,text:`${e.status==='ready'?'●':'○'} ${e.name} ${ENGINE[e.status]}`})));}
  catch(e){byId('engines').replaceChildren(el('span',{class:'off',text:e.message}));}
 }

 const STATE={planning:'기획 중',failed:'기획 실패',planned:'기획 완료'};
 async function home(my){
  const d=saved();
  const concept=el('textarea',{id:'concept',rows:'4',maxlength:'1800',placeholder:'예: 대학 때 만나 오 년을 사귄 두 사람. 설레던 시작부터 익숙해져 소홀해지고, 헤어진 뒤에야 얼마나 사랑했는지 알게 된다.'});concept.value=d.concept||'';
  const count=el('select',{id:'count'},...[6,8,10].map(n=>new Option(n+'곡',n)));count.value=String(d.trackCount||8);
  const pill=(name,value,text,checked,title)=>el('label',{class:'pill',title:title||''},el('input',{type:'radio',name,value,checked}),el('span',{text}));
  const voice=Object.entries(Catalog.voices).map(([k,v])=>pill('voice',k,v.label,(d.voiceId||'male')===k));
  const open=Catalog.subgenres.filter(s=>Catalog.isOpen(s.id)),picked=open.some(s=>s.id===d.subgenreId)?d.subgenreId:open[0].id;
  // 소리: 장르마다 한 줄로 묶는다
  const sound=Catalog.genres.map(g=>{
   const subs=open.filter(s=>s.genreId===g.id);
   if(!subs.length)return null;
   const choices=subs.map(s=>{
    const choice=pill('sound',s.id,s.name,picked===s.id,s.sound);
    choice.querySelector('span').prepend(GenreArt(s));
    return choice;
   });
   return el('div',{class:'genre-row'},
    el('span',{class:'genre-name'},GenreArt(g),g.name),
    el('div',{class:'pills'},...choices));
  }).filter(Boolean);
  const theme=Object.entries(LyricWriter.THEMES).map(([k,v])=>pill('theme',k,v.label,(d.theme||'auto')===k));
  const auto=el('input',{type:'checkbox',id:'auto',checked:d.auto===true});
  const read=()=>({subgenreId:screen.querySelector('[name=sound]:checked')?.value||picked,theme:screen.querySelector('[name=theme]:checked')?.value||'auto',auto:auto.checked,concept:concept.value,trackCount:Number(count.value),voiceId:screen.querySelector('[name=voice]:checked')?.value||'male'});
  const msg=el('p',{id:'make-status',role:'status',class:'status'});
  const go=el('button',{type:'button',class:'primary',id:'make',text:'앨범 기획하기',onclick:async()=>{
   const b=read();if(!b.concept.trim()){msg.textContent='앨범에 담고 싶은 이야기를 적어 주세요.';concept.focus();return;}
   go.disabled=true;
   try{const a=await call('albums',b);save({});location.hash='#/a/'+a.id;}catch(e){msg.textContent=e.message;go.disabled=false;}
  }});
  const form=el('div',{class:'formcard'},el('p',{class:'kicker',text:'NEW ALBUM'}),el('h1',{text:'어떤 앨범을 만들까요?'}),el('p',{class:'lead',text:'앨범 전체에 흐르는 이야기를 적으면 제목과 곡 목록을 짜 드려요.'}),
   el('label',{class:'field',for:'concept'},'앨범 컨셉'),concept,el('p',{class:'help',text:'누구의 이야기인지, 처음과 끝에 무엇이 달라지는지 적으면 더 좋아요.'}),
   el('fieldset',{class:'sounds'},el('legend',{text:'소리'}),...sound),
   el('fieldset',{},el('legend',{text:'노래 분위기'}),el('div',{class:'pills'},...theme)),
   el('fieldset',{},el('legend',{text:'목소리'}),el('div',{class:'pills'},...voice)),
   el('label',{class:'field',for:'count'},'곡 수'),count,el('p',{},el('label',{},auto,' 검토 없이 가사와 노래까지 한 번에 만들기')),el('div',{class:'next'},go),msg);
  form.addEventListener('input',()=>save(read()));
  screen.replaceChildren(form);
 }

 async function album(id,my){
  let a;
  try{a=await call('albums/'+encodeURIComponent(id));}
  catch(e){if(my===serial){screen.replaceChildren(el('p',{},el('a',{href:'studio.html#albums',text:'← 만든 앨범'})),el('p',{class:'status',text:e.message}));}return;}
  if(my!==serial)return;
  const top=el('div',{class:'topline'},el('a',{href:'studio.html#albums',text:'← 만든 앨범'}),a.folder?el('span',{class:'crumbs',text:a.folder+'/'}):null);
  const concept=el('p',{class:'help',text:'컨셉: '+a.concept});
  if(a.status==='planning'){
   screen.replaceChildren(top,el('h1',{text:'앨범을 기획하고 있어요'}),concept,el('p',{class:'status',role:'status',text:a.progress||''}),el('p',{class:'help',text:'이 창을 닫아도 계속돼요. 나중에 만든 앨범에서 다시 열 수 있어요.'}));
   timer=setTimeout(()=>album(id,my),2000);return;
  }
  const again=async(path,body,btn)=>{btn.disabled=true;try{const n=await call(path,body);if(n.id===id)route();else location.hash='#/a/'+n.id;}catch(e){notice(e.message);btn.disabled=false;}};
  if(a.status==='failed'){
   screen.replaceChildren(top,el('h1',{text:'기획을 마치지 못했어요'}),concept,el('p',{class:'warn',text:a.error||''}),el('div',{class:'next'},el('button',{type:'button',class:'primary',text:'다시 시도',onclick:e=>again(`albums/${id}/retry`,{},e.currentTarget)})));
   return;
  }
  draw(a);
  if(busy(a))timer=setTimeout(()=>album(id,my),2500);
 }

 // ---- 기획이 끝난 앨범 ----
 // 고치고 있는 칸과 재생 중인 노래를 지우지 않도록, 내용이 바뀐 곡의 카드만 새로 그린다.
 const busy=a=>a.tracks.some(working)||a.finished?.status==='working',live=a=>a.tracks.filter(t=>!t.hold);
 const working=t=>['queued','writing'].includes(t.lyrics.status)||t.takes.some(k=>['queued','running'].includes(k.status));
 const version=t=>t.draft?.version||0,plain=l=>l.split('\n').map(x=>x.replace(/^\[([^·\]]+?) ·.*\]$/,'[$1]')).join('\n');
 let view=null; // {id, cards:Map(trackId→{node,key}), open:Set(trackId)}
 async function act(path,body={}){
  notice('');
  try{const a=await call(`albums/${view.id}/${path}`,body);clearTimeout(timer);draw(a);if(busy(a))timer=setTimeout(()=>album(a.id,serial),1000);return true;}
  catch(e){notice(e.message);return false;}
 }
 const button=(text,onclick,cls='quiet small',extra={})=>el('button',{type:'button',class:cls,text,...extra,onclick:async e=>{const b=e.currentTarget;b.disabled=true;await onclick();b.disabled=false;}});

 // 앨범 완성: 고른 버전을 마스터링하고 가사집·표지와 함께 ZIP으로
 function finishBox(a,ready){
  const f=a.finished,picked=t=>t.pick||t.takes.find(k=>k.status==='done')?.id;
  if(f?.status==='working')return el('div',{class:'finish'},el('b',{text:'앨범을 완성하는 중'}),el('span',{class:'help',text:f.progress||''}));
  if(!ready&&!f)return null;
  const changed=f?.status==='done'&&(live(a).length!==f.tracks.length||live(a).some(t=>f.tracks.find(x=>x.no===t.no)?.takeId!==picked(t)));
  const zip=`/api/albums/${encodeURIComponent(a.id)}/zip`;
  return el('div',{class:'finish'},
   f?.status==='done'?el('div',{},el('b',{text:changed?'고른 곡이나 버전이 바뀌었어요':'앨범 완성'}),el('span',{class:'help',text:changed?'다시 완성하면 지금 고른 버전으로 묶어요.':`음량을 맞춘 ${f.tracks.length}곡 · 가사집 · 표지를 ZIP 하나로 받을 수 있어요.`})):
    el('div',{},el('b',{text:'앨범 완성하기'}),el('span',{class:'help',text:f?.status==='failed'?f.error:'곡마다 고른 버전의 음량을 맞추고, 가사집과 표지를 붙여 ZIP으로 묶어요.'})),
   el('div',{class:'finish-actions'},
    f?.status==='done'?el('a',{class:'button primary',href:zip,download:f.zip,text:'ZIP 받기'}):null,
    ready?button(f?.status==='done'?'다시 완성':'앨범 완성하기',()=>act('finish'),f?.status==='done'&&!changed?'quiet':'primary',{id:'finish'}):null));
 }
 function takeRow(a,t,k){
  const name=`버전 ${k.n}`,old=k.version!==version(t)?' · 이전 가사':'';
  if(k.status==='queued')return el('li',{class:'help',text:`${name} · 차례를 기다리고 있어요`});
  if(k.status==='running')return el('li',{class:'status',text:`${name} · 만드는 중${k.progress?` ${Math.round(k.progress*100)}%`:'…'}`});
  if(k.status==='failed')return el('li',{class:'warn',text:`${name} · ${k.error}`});
  return el('li',{class:'take'},el('label',{},el('input',{type:'radio',name:'pick-'+t.id,checked:t.pick===k.id,onchange:()=>act(`tracks/${t.id}/pick`,{takeId:k.id})}),` ${name}${old}`),
   el('audio',{controls:true,preload:'none',src:`/api/albums/${a.id}/audio/${k.id}`,'aria-label':`${t.title} ${name}`}));
 }
 function card(a,t){
  const kids=[el('h3',{text:t.title}),t.hold?el('p',{class:'help',text:'보류한 곡 · 완성한 앨범과 턴테이블에서는 빠져요.'}):null,el('p',{text:t.story}),t.heart?el('p',{class:'heart',text:`“${t.heart}”`}):null,
   el('p',{class:'meta',text:`${t.when?t.when+' · ':''}${Catalog.concept(t.conceptId)?.name||t.conceptId} · ${t.bpm} BPM · ${mmss(t.durationSec)}`})];
  const L=t.lyrics,busy=['queued','writing'].includes(L.status);
  if(view.open.has(t.id)){
   const f={title:el('input',{type:'text',value:t.title,maxlength:'60'}),story:el('textarea',{rows:'3',maxlength:'1000'}),heart:el('input',{type:'text',value:t.heart||'',maxlength:'300'}),lyrics:t.draft?el('textarea',{rows:'24',class:'lyricedit'}):null};
   f.story.value=t.story;if(f.lyrics)f.lyrics.value=plain(t.draft.lyrics);
   const field=(label,n)=>n&&el('label',{class:'field'},label,n);
   const save=async rewrite=>{
    const b={title:f.title.value,story:f.story.value};if(f.heart.value.trim())b.heart=f.heart.value;if(f.lyrics&&!rewrite)b.lyrics=f.lyrics.value;
    view.open.delete(t.id);
    if(!await act('tracks/'+t.id,b)){view.open.add(t.id);return;}
    if(rewrite)await act(`tracks/${t.id}/lyrics`);
   };
   kids.length=0;
   kids.push(field('제목',f.title),field('이야기',f.story),field('하고 싶은 말',f.heart),field('가사',f.lyrics),f.lyrics?el('p',{class:'help',text:'[Chorus] 같은 구간 이름 줄은 그대로 두세요.'}):null,
    el('div',{class:'next'},button('저장',()=>save(false),'primary'),button(t.draft?'이 이야기로 가사 다시 쓰기':'저장하고 가사 쓰기',()=>save(true)),button('취소',()=>{view.open.delete(t.id);draw(view.album);})));
   return kids;
  }
  if(busy)kids.push(el('p',{class:'status',text:L.status==='queued'?'가사 차례를 기다리고 있어요':L.progress||'가사를 쓰고 있어요…'}));
  if(L.status==='failed')kids.push(el('p',{class:'warn',text:L.error}));
  if(t.draft)kids.push(el('details',{class:'lyrics',open:!t.takes.length},el('summary',{text:'가사 보기'}),el('pre',{text:plain(t.draft.lyrics)})));
  if(t.takes.length)kids.push(el('ul',{class:'takes'},...t.takes.map(k=>takeRow(a,t,k))));
  if(!busy)kids.push(el('div',{class:'rowbtns'},button('고치기',()=>{view.open.add(t.id);draw(view.album);}),
   button(t.draft?'가사 다시 쓰기':'가사 쓰기',()=>act(`tracks/${t.id}/lyrics`)),
   t.previous?button('이전 가사로',()=>act(`tracks/${t.id}/undo`)):null,
   t.draft?button(t.takes.length?'노래 하나 더 만들기':'이 곡만 노래 만들기',()=>act(`tracks/${t.id}/takes`)):null,
   t.takes.length?button(t.hold?'앨범에 다시 넣기':'보류하기',()=>act(`tracks/${t.id}/hold`,{on:!t.hold})):null));
  return kids;
 }
 function draw(a){
  if(view?.id!==a.id){view={id:a.id,cards:new Map(),open:new Set(),head:el('div'),list:el('ol',{class:'tracks'}),foot:el('div')};}
  view.album=a;
  if(view.head.parentNode!==screen)screen.replaceChildren(view.head,view.list,view.foot);
  const n=a.tracks.length,total=a.tracks.reduce((s,t)=>s+t.durationSec,0),drafts=a.tracks.filter(t=>t.draft).length;
  const songs=a.tracks.filter(t=>t.takes.some(k=>k.status==='done'&&k.version===version(t))).length;
  const takesLeft=a.tracks.some(t=>t.draft&&t.takes.filter(k=>k.version===version(t)&&k.status!=='failed').length<2);
  const waiting=a.tracks.some(t=>t.lyrics.status==='queued'||t.takes.some(k=>k.status==='queued'));
  const lyricsLeft=a.tracks.some(t=>!t.draft&&!['queued','writing'].includes(t.lyrics.status));
  view.head.replaceChildren(
   el('div',{class:'topline'},el('a',{href:'studio.html#albums',text:'← 만든 앨범'}),el('span',{class:'crumbs',text:a.folder?a.folder+'/':''})),
   el('div',{class:'albumhead'},LpCover.sleeve(a),el('div',{},
    el('h1',{id:'album-title',text:a.title}),el('p',{class:'help',text:`${Catalog.subgenre(a.subgenreId||'indie-band').name} · 컨셉: ${a.concept}`}),
    songs?el('a',{class:'button primary listen',href:'turntable.html#'+encodeURIComponent(a.id),target:'_blank',rel:'noopener',text:'턴테이블로 듣기 ↗'}):el('p',{class:'help',text:'노래를 만들면 턴테이블로 들을 수 있어요.'}))),
   ...[finishBox(a,songs===n)].filter(Boolean),
   el('div',{class:'narrative'},el('p',{},el('b',{text:'노래하는 사람 '}),a.speaker),el('p',{text:a.narrative})),
   el('h2',{text:`${n}곡 · 약 ${mmss(total)} · 가사 ${drafts}/${n} · 노래 ${songs}/${n}`}),
   el('div',{class:'next'},
    lyricsLeft?button(drafts?'남은 가사 쓰기':'모든 곡 가사 쓰기',()=>act('lyrics'),'primary',{id:'write-all'}):null,
    drafts&&takesLeft?button('곡마다 두 버전씩 노래 만들기',()=>act('takes'),lyricsLeft?'quiet':'primary',{id:'make-all'}):null,
    waiting?button('남은 작업 멈추기',()=>act('stop'),'quiet',{id:'stop'}):null,
    el('small',{text:a.tracks.some(working)?'창을 닫아도 계속돼요. 지금 만드는 하나는 멈춰도 끝까지 만들어요.':lyricsLeft?'가사는 한 곡에 1~2분쯤 걸려요.':''})));
  let stale=false;
  for(const t of a.tracks){
   const key=JSON.stringify([t,view.open.has(t.id)]),old=view.cards.get(t.id);
   if(old&&(old.key===key||(view.open.has(t.id)&&old.open)))continue;
   // 듣고 있는 곡은 끊기지 않게 두고, 멈춘 뒤 다음 번에 새로 그린다.
   if(old&&!old.open&&!view.open.has(t.id)&&[...old.node.querySelectorAll('audio')].some(x=>!x.paused)){stale=true;continue;}
   const body=el('div',{},...card(a,t).filter(Boolean)),li=el('li',{},el('span',{class:'no',text:t.no}),body);
   if(old)old.node.replaceWith(li);else view.list.append(li);
   view.cards.set(t.id,{node:li,key,open:view.open.has(t.id)});
  }
  view.stale=stale;
  view.foot.replaceChildren(el('div',{class:'next'},button('같은 컨셉으로 하나 더 기획하기',async()=>{try{const x=await call('albums',{concept:a.concept,trackCount:a.trackCount,voiceId:a.voiceId,theme:a.theme||'auto',subgenreId:a.subgenreId||'indie-band'});location.hash='#/a/'+x.id;}catch(e){notice(e.message);}},'quiet',{id:'another'}),el('small',{text:'이 앨범은 그대로 남아요.'})));
 }
 addEventListener('play',e=>{if(e.target.tagName==='AUDIO')for(const x of document.querySelectorAll('audio'))if(x!==e.target)x.pause();},true);
 for(const ev of ['pause','ended'])addEventListener(ev,()=>setTimeout(()=>{if(view?.stale&&view.head.isConnected)draw(view.album);},0),true);

 function route(){
  const my=++serial;clearTimeout(timer);notice('');
  const m=/^#\/a\/([\w-]+)$/.exec(location.hash);
  if(m)album(m[1],my);else home(my);
 }
 addEventListener('hashchange',()=>{route();scrollTo(0,0);});
 route();drawEngines();setInterval(drawEngines,5000);
})();
