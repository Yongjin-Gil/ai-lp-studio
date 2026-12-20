const SongGenerator=(()=>{
 // ---- new path (03 §초안 작성) ----
 const MODEL='Qwen2.5-3B-Instruct-q4f16_1-MLC', TEMPERATURE=.91, MAX_TOKENS=2100;
 const DT=()=>(typeof DitTokens!=='undefined'?DitTokens:require('./dit-tokens.js'));
 const SBr=()=>(typeof SongBrief!=='undefined'?SongBrief:require('./song-brief.js'));
 const fail=(kind,message,extra={})=>Object.assign(new Error(message||kind),{kind},extra);
 const SYSTEM=['You write original song lyrics. Return JSON only, matching the schema.',
  'Write every lyric line in the requested language. No section names, brackets,',
  'parentheses, stage directions or capitalised shouting inside lyric lines.',
  'Fill each slot exactly once with the requested number of lines and syllables.',
  'Follow every item in "rules" exactly; the reply is checked against them.',
  'Slot A is the hook: one short, plain sentence the listener can sing back.',
  'Use concrete objects and hand movements from the scene in verse 1, and move',
  'the event or point of view forward in the next verse or chorus. The final',
  'variation slot must change the meaning of the repeated chorus. wordNotes: at',
  'most one entry; its word must appear in your lines; its note is a performance',
  'cue of at most eight words about breath, pause or weight. If no word needs a',
  'note, return [] for wordNotes. Never ask for',
  'higher, louder, belting, ad-libs or harmonies. Avoid artist names and every',
  'title or hook listed in avoid.'].join('\n');
 const DELIVERY={'plain-talk':'low, plain, conversational','soft-breath':'close, soft, with audible breath','on-beat':'short, clipped, on the beat'};
 const STATUS={preparingFirst:'처음 한 번은 글쓰기 모델(수 GB)을 내려받아요',preparing:'글쓰기 모델을 준비하고 있어요…',writing:'가사와 프롬프트를 쓰고 있어요…',repairing:'형식이 맞지 않아 한 번 더 쓰고 있어요…'};

 // Slot list in section order, first occurrence only: [{name, lines}]
 function slotList(brief){
   const seen=new Set(),out=[];
   for(const s of brief.sections||[]){
     if(!s.slots)continue;
     const names=typeof s.slots==='string'?[s.slots]:s.slots;
     for(const n of names){
       const m=/^(\w+)\[(\d+)\]$/.exec(n),name=m?m[1]:n,lines=m?Number(m[2]):1;
       if(!seen.has(name)){seen.add(name);out.push({name,lines});}
     }
   }
   return out;
 }
 function parseVariation(fv){
   const m=/^(\w+) != (\w+)(, last word only)?$/.exec(fv||'');
   return m?{slot:m[1],base:m[2],lastWordOnly:!!m[3]}:null;
 }
 function messages(brief,avoid={}){
   const v=parseVariation(brief.finalVariation);
   const user={
     scene:brief.story,
     language:brief.lyricsLanguage,
     slots:slotList(brief).map(s=>({name:s.name,lines:s.lines,...(brief.lyricsLanguage==='ko'?{syllables:brief.slotSyllables[s.name]}:{})})),
     finalVariation:v?`${v.slot} must differ from ${v.base}${v.lastWordOnly?' only in its last word':''}`:null,
     delivery:DELIVERY[brief.deliveryId]||null,
     avoid:{titles:avoid.titles||[],hooks:avoid.hooks||[]},
     rules:rulesFor(brief),
   };
   return [{role:'system',content:SYSTEM},{role:'user',content:JSON.stringify(user)}];
 }

 // ---- where each slot sits, for instructions (English) and messages to the user (Korean) ----
 const TAG_KO={'Intro':'인트로','Verse 1':'1절','Verse 2':'2절','Verse':'벌스','Chorus':'후렴','Final Chorus':'마지막 후렴','Hook':'훅','Final Hook':'마지막 훅','Bridge':'브리지','Break':'브레이크','Outro':'아웃트로'};
 function slotPlace(brief,name){
   for(const s of brief.sections||[]){
     if(!s.slots)continue;
     if(typeof s.slots==='string'){if(s.slots.replace(/\[\d+\]$/,'')===name)return {tag:s.tag,line:null};continue;}
     const i=s.slots.indexOf(name);if(i>=0)return {tag:s.tag,line:i};
   }
   return {tag:null,line:null};
 }
 function slotLabel(brief,name){
   const p=slotPlace(brief,name),ko=TAG_KO[p.tag]||p.tag||name;
   if(name==='A')return {en:'the hook',ko:p.tag==='Chorus'?'후렴 훅 줄':'훅 줄'};
   if(p.line===null)return {en:p.tag||name,ko};
   return {en:`${p.tag} line ${p.line+1}`,ko:`${ko} ${p.line+1}번째 줄`};
 }
 const HOOK_MAX=()=>DT().LIMITS.HOOK_TOKEN_MAX;
 // The exact rules validateRaw() checks, said to the model up front (one string per rule).
 function rulesFor(brief){
   const ko=brief.lyricsLanguage==='ko',slots=slotList(brief),v=parseVariation(brief.finalVariation);
   const syl=n=>ko&&brief.slotSyllables?.[n]?`, each ${brief.slotSyllables[n][0]}–${brief.slotSyllables[n][1]} Korean syllables`:'';
   const out=['Return one JSON object with exactly the keys title, slots and wordNotes.','title: a short, non-empty title.',
     `slots must have exactly these keys: ${slots.map(s=>s.name).join(', ')}.`];
   for(const s of slots){
     const where=`slots.${s.name} (${slotLabel(brief,s.name).en})`;
     if(s.name==='A'){out.push(`${where}: one string of at most ${HOOK_MAX()} tokens — ${ko&&brief.slotSyllables?.A?`${brief.slotSyllables.A[0]}–${brief.slotSyllables.A[1]} Korean syllables`:'six words or fewer'}, one plain sentence. The app repeats it wherever the chorus needs it.`);continue;}
     out.push(s.lines>1?`${where}: an array of exactly ${s.lines} lines${syl(s.name)}.`:`${where}: one string (a single line)${syl(s.name).replace(', each',',')}.`);
   }
   if(v)out.push(`slots.${v.slot} (${slotLabel(brief,v.slot).en}): must not be the same as slots.${v.base}${v.lastWordOnly?`; keep every word of slots.${v.base} except the last one, and change only that last word`:'; change what the line says'}.`);
   out.push('Every line: not empty, no brackets or parentheses, no words in capital letters, no section names.');
   out.push('wordNotes: an array with at most one entry. If no word needs a note, return []. An entry is {"word": a word that appears in your lines, "note": a cue of at most eight words}.');
   return out;
 }
 // One repair turn: each broken rule as something the model can do (not error codes).
 function repairText(brief,errors){
   const lab=n=>`slots.${n} (${slotLabel(brief,n).en})`;
   const lines=[];
   for(const e of errors){
     switch(e.code){
       case 'json':lines.push('Your reply was not a valid JSON object. Reply with one JSON object only, with the keys title, slots and wordNotes, and no other text.');break;
       case 'title':lines.push('title is missing or empty. Write a short title.');break;
       case 'slot-missing':{const s=slotList(brief).find(x=>x.name===e.slot);lines.push(`${lab(e.slot)} is missing. Add it as ${s&&s.lines>1?`an array of exactly ${s.lines} lines`:'one string'}. Keep the other slots unchanged.`);break;}
       case 'line-count':
         if(e.expected===1)lines.push(`${lab(e.slot)} must be one string (a single line), not a list. Keep the other slots unchanged.`);
         else if(e.got==null)lines.push(`${lab(e.slot)} must be an array of exactly ${e.expected} lines. Keep the other slots unchanged.`);
         else lines.push(`${lab(e.slot)} needs exactly ${e.expected} lines but has ${e.got}. Keep the other slots unchanged and ${e.got<e.expected?'complete':'rewrite'} slots.${e.slot} to exactly ${e.expected} lines.`);
         break;
       case 'empty-line':lines.push(`Line ${e.line+1} of ${lab(e.slot)} is empty. Write that line.`);break;
       case 'brackets':lines.push(`Line ${e.line+1} of ${lab(e.slot)} has brackets or parentheses. Rewrite that line without them.`);break;
       case 'shouting':lines.push(`Line ${e.line+1} of ${lab(e.slot)} has words in capital letters. Rewrite it in normal case.`);break;
       case 'final-variation':{const v=parseVariation(brief.finalVariation);lines.push(`${lab(e.slot)} is the same as slots.${v?v.base:'?'}. ${v&&v.lastWordOnly?'Change only its last word.':'Change what it says.'}`);break;}
       case 'hook-tokens':lines.push(`The hook slots.A is ${e.tokens} tokens; the limit is ${e.limit}. Rewrite it shorter, keeping its meaning.`);break;
       default:lines.push('wordNotes breaks its rule (at most one entry; the word must appear in your lines; the note at most eight words, no banned words). Fix it or return wordNotes as [].');
     }
   }
   return ['Your JSON broke these rules. Fix them:',...[...new Set(lines)].map(l=>'- '+l),'Keep everything else as it was and return the whole JSON again.'].join('\n');
 }
 // Error records for logs/UI: codes, slots, expected and actual numbers only — never the story or the model's words.
 const sanitize=errors=>errors.map(({word,...e})=>e);
 const josa=(w,a,b)=>{const c=String(w).trim().slice(-1).charCodeAt(0);return c>=0xac00&&c<=0xd7a3&&(c-0xac00)%28?a:b;};
 // Korean message for the final failure, from the last attempt's errors.
 function failureMessage(brief,errors){
   const tail=' 초안을 완성하지 못했어요. 입력한 이야기는 그대로예요. 같은 입력으로 다시 작성하거나 ‘AI 없이 직접 쓰기’로 계속하세요.';
   const e=errors[0]||{code:'?'},ko=n=>slotLabel(brief,n).ko;
   const i=(w)=>w+josa(w,'이','가');
   const more=errors.length>1?` (그 밖에 ${errors.length-1}건)`:'';
   let why;
   switch(e.code){
     case 'json':return 'AI의 답을 읽을 수 없는 형식(JSON 아님)이어서'+tail;
     case 'title':why='AI 답에 제목이 비어 있어서';break;
     case 'slot-missing':why=`AI 답에 ${i(ko(e.slot))} 빠져 있어서`;break;
     case 'line-count':why=e.expected===1?`AI가 만든 ${i(ko(e.slot))} 한 줄이어야 하는데 여러 줄이어서`:e.got==null?`AI가 만든 ${i(ko(e.slot))} 줄 목록이 아니어서`:`AI가 만든 ${i(ko(e.slot))} ${e.expected}줄이어야 하는데 ${e.got}줄이어서`;break;
     case 'empty-line':why=`AI가 만든 ${ko(e.slot)}의 ${e.line+1}번째 줄이 비어 있어서`;break;
     case 'brackets':why=`AI가 만든 ${ko(e.slot)}의 ${e.line+1}번째 줄에 괄호가 들어 있어서`;break;
     case 'shouting':why=`AI가 만든 ${ko(e.slot)}의 ${e.line+1}번째 줄에 대문자 낱말이 있어서`;break;
     case 'final-variation':why=`마지막에 바뀌어야 할 ${i(ko(e.slot))} 앞의 줄과 똑같아서`;break;
     case 'hook-tokens':why=`AI가 만든 ${i(ko('A'))} ${e.tokens}토큰으로 한도(${e.limit}토큰)보다 길어서`;break;
     default:why='AI가 붙인 낱말 연주 지시(wordNotes)가 규칙에 맞지 않아서';
   }
   return why+more+tail;
 }
 function schemaFor(brief){
   const props={},req=[];
   for(const s of slotList(brief)){
     props[s.name]=s.lines>1?{type:'array',items:{type:'string'},minItems:s.lines,maxItems:s.lines}:{type:'string'};
     req.push(s.name);
   }
   return {type:'object',properties:{title:{type:'string'},slots:{type:'object',properties:props,required:req},
     wordNotes:{type:'array',maxItems:1,items:{type:'object',properties:{word:{type:'string'},note:{type:'string'}},required:['word','note']}}},
     required:['title','slots','wordNotes']};
 }

 const isTagLine=l=>/^\s*\[/.test(l);
 const isSung=l=>l.trim()!==''&&!isTagLine(l);
 const hangul=l=>(l.match(/[가-힣]/g)||[]).length;
 const words=l=>l.trim().split(/\s+/).filter(Boolean);

 // lines each slot contributes, in order
 function slotLines(raw,name){const v=raw.slots?.[name];return Array.isArray(v)?v:[v];}
 function sectionLines(raw,s){
   if(!s.slots)return [];
   if(typeof s.slots==='string')return slotLines(raw,s.slots.replace(/\[\d+\]$/,''));
   return s.slots.map(n=>raw.slots?.[n]);
 }
 function allLyricLines(brief,raw){return (brief.sections||[]).flatMap(s=>sectionLines(raw,s));}

 // checkWords: case-insensitive, from a word start; negated when no/never/not/without/avoid precede it in the same clause.
 function checkWordHits(text,checkWords){
   const hits=[];
   for(const clause of String(text||'').split(/[.;:]/)){
     for(const w of checkWords||[]){
       const re=new RegExp('(^|[^\\p{L}\\p{N}])('+w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+')','giu');
       let m;
       while((m=re.exec(clause))){
         const before=clause.slice(0,m.index+m[1].length);
         if(!/(^|[^\p{L}])(no|never|not|without|avoid)([^\p{L}]|$)/iu.test(before))hits.push(w);
       }
     }
   }
   return [...new Set(hits)];
 }

 function validateRaw(brief,raw,countTokens){
   const errors=[],warnings=[];
   if(typeof raw==='string'){try{raw=JSON.parse(raw);}catch{return {errors:[{code:'json'}],warnings,raw:null};}}
   if(!raw||typeof raw!=='object')return {errors:[{code:'json'}],warnings,raw:null};
   if(typeof raw.title!=='string'||!raw.title.trim())errors.push({code:'title'});
   const slots=raw.slots&&typeof raw.slots==='object'?raw.slots:{};
   for(const s of slotList(brief)){
     const v=slots[s.name];
     if(v===undefined){errors.push({code:'slot-missing',slot:s.name});continue;}
     const lines=s.lines>1?v:[v];
     if(s.lines>1&&(!Array.isArray(v)||v.length!==s.lines)){errors.push({code:'line-count',slot:s.name,expected:s.lines,got:Array.isArray(v)?v.length:null});continue;}
     if(s.lines===1&&typeof v!=='string'){errors.push({code:'line-count',slot:s.name,expected:1});continue;}
     lines.forEach((l,i)=>{
       if(typeof l!=='string'||!l.trim())errors.push({code:'empty-line',slot:s.name,line:i});
       else{
         if(/[()[\]]/.test(l))errors.push({code:'brackets',slot:s.name,line:i});
         if(/\p{Lu}{2,}/u.test(l))errors.push({code:'shouting',slot:s.name,line:i});
       }
     });
   }
   const v=parseVariation(brief.finalVariation);
   if(v&&typeof slots[v.slot]==='string'&&slots[v.slot].trim()===String(slots[v.base]||'').trim())errors.push({code:'final-variation',slot:v.slot});
   if(typeof slots.A==='string'&&countTokens&&countTokens(slots.A,{eos:false})>HOOK_MAX())errors.push({code:'hook-tokens',slot:'A',tokens:countTokens(slots.A,{eos:false}),limit:HOOK_MAX()});
   const notes=raw.wordNotes===undefined?[]:raw.wordNotes;
   if(!Array.isArray(notes))errors.push({code:'word-notes'});
   else{
     if(notes.length>1)errors.push({code:'word-notes-count',count:notes.length});
     // With a missing slot or a wrong line count the lyric text is incomplete: skip the "word appears" check
     // instead of reporting a false word-note-word error (it would also confuse the repair turn).
     const structureBroken=errors.some(e=>e.code==='slot-missing'||e.code==='line-count');
     const text=structureBroken?'':allLyricLines(brief,raw).join('\n');
     for(const n of notes){
       if(!n||typeof n.word!=='string'||!n.word.trim()||typeof n.note!=='string'||!n.note.trim()){errors.push({code:'word-note-shape'});continue;}
       if(!structureBroken&&!text.includes(n.word))errors.push({code:'word-note-word',word:n.word});
       if(words(n.note).length>8)errors.push({code:'word-note-long',words:words(n.note).length});
       if(checkWordHits(n.word+' '+n.note,brief.checkWords).length)errors.push({code:'word-note-banned',hits:checkWordHits(n.word+' '+n.note,brief.checkWords)});
     }
   }
   if(!errors.length){
     if(brief.lyricsLanguage==='ko'){
       for(const s of slotList(brief)){
         const range=brief.slotSyllables?.[s.name];if(!range)continue;
         (s.lines>1?slots[s.name]:[slots[s.name]]).forEach((l,i)=>{const n=hangul(l);if(n<range[0]||n>range[1])warnings.push({code:'syllables',slot:s.name,line:i,count:n,range});});
       }
     }
     if(v&&v.lastWordOnly){
       const a=words(slots[v.base]),b=words(slots[v.slot]);
       if(a.length!==b.length||a.slice(0,-1).join(' ')!==b.slice(0,-1).join(' '))warnings.push({code:'final-variation-words',slot:v.slot});
     }
   }
   return {errors,warnings,raw};
 }

 const tagLine=s=>`[${s.tag} · ${s.bars} bars: ${s.cue}]`;
 function lyricsOf(brief,raw){
   return brief.sections.map(s=>[tagLine(s),...(raw?sectionLines(raw,s):[])].join('\n')).join('\n\n');
 }
 function fitLength(brief,build,{hasWordNote},countTokens,opts={}){
   const ditText=opts.ditText||DT().ditText;
   const target=DT().LIMITS.ASSEMBLY_TARGET;
   const metas=SBr().briefMetas(brief);
   const plans=[[]];
   if(hasWordNote)plans.push(['wordNote']);
   plans.push(hasWordNote?['wordNote','texture']:['texture']);
   for(const trimmed of plans){
     const d=build({wordNote:!trimmed.includes('wordNote'),texture:!trimmed.includes('texture')});
     const tokens=countTokens(ditText(DT().engineCaption(d),metas));
     if(tokens<=target)return {...d,trimmed,ditTokens:tokens};
   }
   throw fail('catalog-too-long','required sentences alone exceed the assembly target');
 }
 function assemble(brief,raw,countTokens,opts={}){
   if(!countTokens)throw fail('tokenizer','no token counter');
   const SB=SBr(),note=(raw.wordNotes||[])[0]||null;
   const lyrics=lyricsOf(brief,raw);
   return fitLength(brief,({wordNote,texture})=>({
     title:raw.title.trim(),lyrics,
     styles:SB.composeStyles(brief.text.styles,{texture}),
     human:SB.composeHuman(brief.text.human,raw.slots.A,wordNote?note:null),
   }),{hasWordNote:!!note},countTokens,opts);
 }
 function skeleton(brief,countTokens,opts={}){
   if(!countTokens)throw fail('tokenizer','no token counter');
   const SB=SBr();
   return fitLength(brief,({texture})=>({
     title:'제목 없는 곡',lyrics:lyricsOf(brief,null),
     styles:SB.composeStyles(brief.text.styles,{texture}),
     human:SB.composeHuman(brief.text.human,null,null,{skeleton:true}),
   }),{hasWordNote:false},countTokens,opts);
 }

 // [이 초안의 기본 문장으로 되돌리기]: Styles·Human from the nearest ai/manual ancestor (03 §초과했을 때 3). imported → null.
 function defaultTexts(revisions,revisionId,countTokens){
   let r=revisions[revisionId];
   while(r&&r.kind==='edit')r=revisions[r.parentId];
   if(!r||r.kind==='imported')return null;
   const d=r.kind==='ai'?assemble(r.brief,r.generator.raw,countTokens):skeleton(r.brief,countTokens);
   return {styles:d.styles,human:d.human,fromRevisionId:r.id};
 }

 function bpmNumbers(text){return [...String(text||'').matchAll(/(\d{2,3})\s*BPM/gi)].map(m=>Number(m[1]));}

 // Generation gate after editing (03 §검사 ①–⑧). countTokens(text,{eos}) must be the real counter.
 function checkDraft(brief,content,countTokens,opts={}){
   const blocks=[],warnings=[];
   const lines=String(content.lyrics||'').split('\n');
   if(!String(content.styles||'').trim())blocks.push({code:'styles-empty',message:'Styles가 비어 있어요.'});
   if(!lines.some(isSung))blocks.push({code:'no-sung-lines',message:'노래할 줄이 없어요.'});
   if(Array.isArray(brief.sections)){
     let from=0;
     for(const s of brief.sections){
       if(s.vocal!=='sung')continue;
       const at=lines.findIndex((l,i)=>i>=from&&l.trimStart().startsWith(`[${s.tag} ·`));
       if(at<0){warnings.push({code:'tag-missing',section:s.id,tag:s.tag});continue;}
       let end=lines.findIndex((l,i)=>i>at&&isTagLine(l));if(end<0)end=lines.length;
       const sung=lines.slice(at+1,end).filter(isSung);
       if(!sung.length)blocks.push({code:'section-empty',section:s.id,message:`‘${s.tag}’에 노래할 줄이 없어요.`});
       if(brief.lyricsLanguage==='ko'){
         const names=typeof s.slots==='string'?Array(sung.length).fill(s.slots.replace(/\[\d+\]$/,'')):s.slots||[];
         sung.forEach((l,i)=>{const r=brief.slotSyllables?.[names[i]];const n=hangul(l);if(r&&(n<r[0]||n>r[1]))warnings.push({code:'syllables',section:s.id,line:i,count:n,range:r});});
       }
       from=end;
     }
   }
   const nums=bpmNumbers(content.styles+'\n'+content.human);
   if(nums.some(n=>n!==brief.bpm))blocks.push({code:'bpm-conflict',candidates:[...new Set([...nums,brief.bpm])].filter(n=>n!==null&&n!==undefined),message:'글의 빠르기와 곡 설정이 달라요.'});
   const missing=['bpm','keyScale','timeSignature','durationSec'].filter(k=>brief[k]===null||brief[k]===undefined||brief[k]==='');
   if(missing.length)blocks.push({code:'meta-missing',fields:missing,message:'빠르기·박자·조·길이를 골라야 생성할 수 있어요.'});
   let measured=null;
   const lyricsSent=DT().engineLyrics(content.lyrics,brief); // what payload.lyrics will be (전송 미리보기)
   try{
     if(!countTokens)throw fail('tokenizer');
     const D=DT(),caption=D.engineCaption(content);
     const dit=D.ditText(caption,missing.length?{...SBr().briefMetas({...brief,timeSignature:brief.timeSignature||null})}:SBr().briefMetas(brief));
     const ditTokens=countTokens(dit);
     const lyricsTokens=countTokens(D.lyricsText(lyricsSent,brief.lyricsLanguage));
     const cutIndex=ditTokens>D.LIMITS.DIT_TEXT_MAX&&opts.cutIndexOf?opts.cutIndexOf(dit):(ditTokens>D.LIMITS.DIT_TEXT_MAX&&D.isReady()?D.cutIndexOf(dit):null);
     measured={ditTokens,lyricsTokens,ditText:dit,cutIndex};
     if(ditTokens>D.LIMITS.DIT_TEXT_LIMIT)blocks.push({code:'dit-too-long',tokens:ditTokens,cutIndex,message:`엔진에 보낼 문구가 ${ditTokens}토큰이에요. ${D.LIMITS.DIT_TEXT_LIMIT} 이하로 줄여 주세요.`});
     if(lyricsTokens>D.LIMITS.LYRICS_LIMIT)blocks.push({code:'lyrics-too-long',tokens:lyricsTokens,message:`가사가 ${lyricsTokens}토큰이에요. ${D.LIMITS.LYRICS_LIMIT} 이하로 줄여 주세요.`});
   }catch(e){
     if(e.kind!=='tokenizer')throw e;
     blocks.push({code:'tokenizer',message:'엔진에 보낼 길이를 확인할 수 없어요. 다시 시도해 주세요.'});
   }
   for(const l of lines.filter(isSung)){
     if(/[()]/.test(l))warnings.push({code:'parentheses',line:l});
     if(/\p{Lu}{2,}/u.test(l))warnings.push({code:'shouting',line:l});
   }
   const hits=checkWordHits(content.styles+'. '+content.human,brief.checkWords);
   if(hits.length)warnings.push({code:'check-words',words:hits});
   return {ok:!blocks.length,blocks,warnings,lyricsSent,...(measured||{ditTokens:null,lyricsTokens:null,ditText:null,cutIndex:null})};
 }

 async function createEngine(onStatus){
   if(!createEngine.engine){
     onStatus&&onStatus('preparing',STATUS.preparing);
     try{
       const {CreateMLCEngine}=await import('https://esm.sh/@mlc-ai/web-llm@0.2.79');
       createEngine.engine=await CreateMLCEngine(MODEL,{initProgressCallback:p=>onStatus&&onStatus('preparing',STATUS.preparingFirst+' · '+p.text)});
     }catch(e){throw fail('model-download',e.message);}
   }
   return createEngine.engine;
 }

 // draft(brief,{engine,avoid,countTokens,onStatus,gpu,loadTokens}) → {title,lyrics,styles,human,raw,trimmed,warnings,generator}
 async function draft(brief,opts={}){
   const onStatus=opts.onStatus||(()=>{});
   const setStatus=(s,t)=>onStatus(s,t);
   try{await (opts.loadTokens||(()=>DT().load()))();}
   catch(e){throw fail('tokenizer','엔진에 보낼 길이를 확인할 수 없어요. 다시 시도해 주세요.');}
   const countTokens=opts.countTokens||((t,o)=>DT().count(t,o));
   const gpu='gpu' in opts?opts.gpu:(typeof navigator!=='undefined'?navigator.gpu:undefined);
   if(!gpu){setStatus('failed','no-webgpu');throw fail('no-webgpu');}
   const eng=opts.engine||await createEngine(setStatus);
   const schema=JSON.stringify(schemaFor(brief));
   const base=messages(brief,opts.avoid);
   let attempts=0,last=null;const diagnostics=[];
   for(const repair of [false,true]){
     setStatus(repair?'repairing':'writing',repair?STATUS.repairing:STATUS.writing);
     const msgs=repair?[...base,{role:'assistant',content:last.text},{role:'user',content:repairText(brief,last.errors)}]:base;
     attempts++;
     const out=await eng.chat.completions.create({messages:msgs,temperature:TEMPERATURE,max_tokens:MAX_TOKENS,response_format:{type:'json_object',schema}});
     const choice=out.choices[0];
     if(choice.finish_reason==='length'){setStatus('failed','too-long');throw fail('too-long');}
     setStatus('checking');
     const v=validateRaw(brief,choice.message.content,countTokens);
     if(!v.errors.length){
       const d=assemble(brief,v.raw,countTokens,opts);
       const avoidHit=[];
       if((opts.avoid?.titles||[]).includes(d.title))avoidHit.push({code:'avoid-title'});
       if((opts.avoid?.hooks||[]).includes(v.raw.slots.A))avoidHit.push({code:'avoid-hook'});
       setStatus('done');
       return {...d,raw:v.raw,warnings:[...v.warnings,...avoidHit],generator:{model:MODEL,temperature:TEMPERATURE,attempts,raw:v.raw,warnings:[...v.warnings,...avoidHit]}};
     }
     last={text:choice.message.content,errors:v.errors};
     diagnostics.push({attempt:attempts,errors:sanitize(v.errors)});
   }
   setStatus('failed','invalid-output');
   const errors=sanitize(last.errors);
   throw fail('invalid-output','format errors after one repair: '+errors.map(e=>e.code).join(', '),{errors,diagnostics,userMessage:failureMessage(brief,errors)});
 }

 return {messages,rulesFor,repairText,failureMessage,slotLabel,schemaFor,slotList,validateRaw,assemble,skeleton,defaultTexts,checkDraft,checkWordHits,bpmNumbers,draft,SYSTEM,STATUS};
})();
if(typeof module!=='undefined')module.exports=SongGenerator;
