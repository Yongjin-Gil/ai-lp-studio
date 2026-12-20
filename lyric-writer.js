// 여러 단계 가사 작성: 기획(장면·훅 후보) → 전체 가사 → 코드 검사 → 약한 줄만 다시 쓰기.
// 결과 모양은 SongGenerator.draft()와 같다. 엔진은 OpenAI 호환 chat.completions 하나만 있으면 된다.
const LyricWriter=(()=>{
 'use strict';
 const G=()=>(typeof SongGenerator!=='undefined'?SongGenerator:require('./song-generator.js'));
 const DT=()=>(typeof DitTokens!=='undefined'?DitTokens:require('./dit-tokens.js'));
 const fail=(kind,message,extra={})=>Object.assign(new Error(message||kind),{kind},extra);
 const STATUS={planning:'이야기에서 장면과 후렴을 찾고 있어요…',writing:'가사를 쓰고 있어요…',reviewing:'말이 되는지 소리 내어 읽어 보고 있어요…',polishing:'어색한 줄을 다듬고 있어요…'};
 const BASE='http://127.0.0.1:8029';

 // 한국어 가사에서 아주 흔한 표현. 이야기에 사용자가 직접 쓴 말은 걸지 않는다.
 const CLICHES=['별빛','달빛','영원히','운명','눈물이 흘러','가슴이 아파','내 마음속','너 없는','시간이 멈춘','꿈속에서','하늘 아래','바람에 실려','추억 속','그리움','어둠 속','빛나는 별','언제까지나','저 하늘'];
 const WORN_MAX=2; // 대중가요에서 흔한 말은 힘이 있다. 두 줄까지는 두고, 그 말로만 채운 곡을 막는다.
 // 음절을 딱 맞추려다 말이 깨지는 일이 더 나쁘다. 고쳐 쓰기는 이 폭을 벗어난 줄만 한다(화면 경고는 원래 범위 그대로).
 const SLACK=[2,2]; // 짧은 줄을 억지로 늘리면 '동반자처럼이었어' 같은 말이 생긴다.
 const compact=s=>String(s).replace(/[\s.,!?…~'"“”‘’]/g,'');
 const hangul=s=>(String(s).match(/[가-힣]/g)||[]).length;

 // 모델이 코드 울타리나 생각 과정을 붙여도 첫 번째 온전한 JSON 객체만 꺼낸다.
 function extractJson(text){
  const s=String(text||'').replace(/<think>[\s\S]*?<\/think>/g,'');
  for(let from=s.indexOf('{');from>=0;from=s.indexOf('{',from+1)){
   let depth=0,inStr=false,esc=false;
   for(let i=from;i<s.length;i++){
    const c=s[i];
    if(inStr){if(esc)esc=false;else if(c==='\\')esc=true;else if(c==='"')inStr=false;continue;}
    if(c==='"')inStr=true;
    else if(c==='{')depth++;
    else if(c==='}'&&--depth===0){try{return JSON.parse(s.slice(from,i+1));}catch{break;}}
   }
  }
  return null;
 }

 // 글자가 하나도 없는 줄("...")은 빈 줄로 만들어 validateRaw가 잡게 한다.
 function blankPlaceholders(raw){
  const f=v=>Array.isArray(v)?v.map(f):typeof v==='string'&&!/\p{L}/u.test(v)?'':v;
  return raw&&raw.slots&&typeof raw.slots==='object'?{...raw,title:f(raw.title),slots:Object.fromEntries(Object.entries(raw.slots).map(([k,v])=>[k,f(v)]))}:raw;
 }

 function linesOf(brief,raw){
  return G().slotList(brief).flatMap(s=>(s.lines>1?raw.slots[s.name]:[raw.slots[s.name]]).map((text,line)=>({slot:s.name,line,text,multi:s.lines>1})));
 }

 // 줄 끝의 말투: 높임(해요·합니다)이면 'polite', 반말·혼잣말이면 'plain', 이어지는 말이나 명사로 끝나면 null.
 const NOT_POLITE=/^(고요|필요|담요|중요|수요|동요|소요|민요)$/;
 function toneOf(line){
  const w=String(line).trim().replace(/[\s.,!?…~'"“”‘’]+$/,'').split(/\s+/).pop()||'';
  if(/(요|죠|니다|니까|세요|십시오)$/.test(w)&&!NOT_POLITE.test(w))return /[가-힣]니까$/.test(w)&&!/(습|입|합|됩|갑|옵|봅|십)니까$/.test(w)?null:'polite';
  if(/([았었였했갔왔봤됐렸졌쳤꼈섰]어|[는한난간온본인된린진친선]다|[았었였했갔왔봤됐렸졌쳤꼈섰겠있없]다|[았었였했갔왔봤됐렸졌있없]지|잖아|거야|더라|더군|구나|[있없]어|아냐|싶어|같아|좋아|않아|몰라)$/.test(w))return 'plain';
  return null;
 }
 // 문장이 줄 가운데서 끝나고 새 문장이 시작되거나("속이 쓰리다 종점까지") 꾸미는 말로 줄이 끊긴 경우.
 // '올라갔다 내려와'처럼 지난 일을 잇는 '-았다'는 건드리지 않는다.
 function badBreak(text){
  const w=String(text).trim().split(/\s+/);
  // 받침 ㄴ + '다'(걷는다, 한다)와 몇몇 형용사만 문장의 끝으로 본다. '떨리다 멈췄지' 같은 이어지는 말은 두어야 한다.
  const ends=x=>/(쓰리다|프다|좋다|싫다)$/.test(x)||(/.다$/.test(x)&&(x.charCodeAt(x.length-2)-0xAC00)%28===4);
  return w.slice(0,-1).some(ends)||/(혀진|러운)$/.test(w[w.length-1]);
 }
 // 절 안에서 바로 앞 두 줄에 나온 낱말. 조사를 떼고 두 글자 이상일 때만 본다.
 const stems=t=>String(t).split(/\s+/).map(w=>compact(w).replace(/(에서|까지|부터|으로|처럼|이랑|은|는|이|가|을|를|에|로|도|만|의|와|과)$/,'')).filter(w=>w.length>=2);
 const LIGHT=/^(그대$|그대로|아직|이제|다시|그냥|오늘|조금|하나|아무|우리|그때|천천히|가만히)/;

 // 곡의 말투는 후렴 첫 줄이 정하고, 후렴으로 알 수 없으면 더 많은 쪽을 따른다.
 function songTone(brief,raw){
  const A=raw.slots.A,hook=toneOf(A);if(hook)return hook;
  // 후렴은 혼자 서는 말이라 절에서는 애매한 어미(기억해, 걸어가)도 반말로 본다.
  if(/[해어아야지네자래걸줘봐와가내]$/.test(compact(A)))return 'plain';
  const t=linesOf(brief,raw).map(l=>toneOf(l.text)),n=k=>t.filter(x=>x===k).length;
  return n('polite')>=3&&n('polite')>n('plain')?'polite':'plain';
 }

 // 줄마다 고칠 이유. 빈 배열이면 손대지 않는다.
 function lint(brief,raw){
  const out=[],seen=new Map(),ko=brief.lyricsLanguage==='ko',tone=ko?songTone(brief,raw):null;let worn=0;
  for(const l of linesOf(brief,raw)){
   const reasons=[];
   if(ko){
    const r=brief.slotSyllables?.[l.slot],n=hangul(l.text);
    if(r&&(n<r[0]-SLACK[0]||n>r[1]+SLACK[1]))reasons.push({code:'syllables',count:n,range:r});
    if(/[A-Za-z぀-ヿ一-鿿]/.test(l.text))reasons.push({code:'foreign'});
    const c=CLICHES.filter(w=>l.text.includes(w)&&!String(brief.story||'').includes(w));
    if(c.length&&++worn>WORN_MAX)reasons.push({code:'cliche',words:c});
    const t=toneOf(l.text);
    if(t&&tone&&t!==tone)reasons.push({code:'tone',want:tone});
    if(badBreak(l.text))reasons.push({code:'break'});
    if(l.multi){
     const near=raw.slots[l.slot].slice(Math.max(0,l.line-2),l.line).flatMap(stems);
     const echo=stems(l.text).filter(w=>!LIGHT.test(w)&&near.some(n=>n.startsWith(w)||w.startsWith(n)));
     if(echo.length)reasons.push({code:'echo',words:echo});
    }
   }
   const key=compact(l.text);
   if(seen.has(key))reasons.push({code:'repeat',of:seen.get(key)});
   else seen.set(key,`${l.slot}:${l.line}`);
   if(reasons.length)out.push({slot:l.slot,line:l.line,text:l.text,reasons});
  }
  return out;
 }

 function hookProblems(brief,hook,countTokens,avoid={}){
  if(typeof hook!=='string'||!hook.trim())return ['empty'];
  const out=[],r=brief.slotSyllables?.A,n=hangul(hook);
  if(/[()[\]]/.test(hook))out.push('brackets');
  if(brief.lyricsLanguage==='ko'){
   if(/[아어와워해여려줘져]서$/.test(compact(hook)))out.push('dangling'); // '돌아와 줘서'처럼 말이 끝나지 않은 줄
   if(r&&(n<r[0]||n>r[1]))out.push('syllables');
   if(/[A-Za-z぀-ヿ一-鿿]/.test(hook))out.push('foreign');
  }
  if(countTokens(hook,{eos:false})>DT().LIMITS.HOOK_TOKEN_MAX)out.push('tokens');
  if((avoid.hooks||[]).some(h=>compact(h)===compact(hook)))out.push('avoid');
  return out;
 }

 // 한국어 가사는 지시도 한국어로 한다. 영어 지시로 쓰면 번역투와 조사 오류가 늘었다.
 // 노래의 방향. 2026-12-17 사용자 결정: 사물을 관찰하는 인디풍보다 사랑·인생·드라마 OST처럼 바로 와닿는 대중가요로 간다.
 const THEMES={
  auto:{label:'알아서',say:'story에 가장 잘 맞는 대중가요로 쓴다.'},
  love:{label:'사랑',say:'사랑 노래다. 설렘, 고백, 곁에 있고 싶은 마음을 "너"에게 직접 말한다.'},
  farewell:{label:'이별',say:'이별 노래다. 헤어진 "너"에게 아직 하지 못한 말을 한다. 미련, 후회, 고마움을 솔직하게 말한다.'},
  life:{label:'인생·위로',say:'인생 노래다. 힘든 날을 지나온 사람이 자신이나 "너"에게 괜찮다고, 잘하고 있다고 말해 준다.'},
  ost:{label:'드라마 OST',say:'드라마의 가장 중요한 장면에 흐르는 노래다. 한 사람을 향한 깊고 큰 마음을 간절하게 말한다. 드라마 줄거리나 배역은 쓰지 않는다.'},
 };
 const themeOf=t=>(Object.hasOwn(THEMES,t)?THEMES[t]:THEMES.auto).say;

 // 한국어 가사는 지시도 한국어로 한다. 영어 지시로 쓰면 번역투와 조사 오류가 늘었다.
 const KO_PLAN=['너는 많은 사람이 따라 부르는 한국 대중가요를 쓰는 작사가다. 가사를 쓰기 전에 곡을 기획한다. JSON 객체 하나만 답한다.',
  '먼저 story에서 이미 정해진 사실(누가, 무엇을, 결과가 어떻게 됐는지)을 facts에 적는다. 기획과 가사는 이 사실과 절대 어긋나면 안 된다. verse1·verse2·turn을 쓴 뒤 facts와 하나씩 맞춰 보고, 결과가 뒤집힌 곳이 있으면 고쳐서 답한다.',
  'direction: 이 노래의 방향이다. 반드시 따른다.',
  'heart: 이 노래가 하고 싶은 말 한 문장. 노래하는 사람이 상대("너")나 자신에게 실제로 할 말이다.',
  'object: 이야기 속 장면 하나(장소, 날씨, 물건 가운데 하나). 누구나 겪어 본 것으로.',
  'verse1: 지금 어떤 상황이고 왜 그 마음이 들었는지. verse2: 그 마음이 어떻게 더 커졌는지. 같은 말을 되풀이하지 않는다.',
  'turn: 마지막 후렴에서 한 걸음 더 나아가는 말(다짐, 고백, 놓아줌 가운데 하나).',
  'hooks: 서로 다른 후렴 첫 줄 다섯 개, 가장 좋은 것부터. heart를 바로 말하는 쉽고 짧은 말이어야 한다. 처음 들은 사람도 따라 부를 수 있고, 그 줄만 들어도 무슨 노래인지 안다.',
  '다섯 개 모두 반말이나 혼잣말로 쓴다. story가 높임말로 건네는 이야기일 때만 다섯 개 모두 해요체로 쓴다.',
  '이미 나온 노래의 제목이나 가사를 가져오지 않는다. avoid에 있는 제목과 후렴은 쓰지 않는다.'].join('\n');
 const KO_WRITE=['너는 많은 사람이 따라 부르는 한국 대중가요를 쓰는 작사가다. reply와 똑같은 모양의 JSON 객체 하나만 답하고, "..." 자리를 모두 가사로 채운다.',
  '가장 중요한 것: 처음 듣는 사람이 한 번에 알아듣고 자기 이야기처럼 느껴야 한다. 모든 줄이 한국 사람이 실제로 쓰는 쉬운 말이어야 한다.',
  '- direction과 plan.heart를 따른다. 노래 전체가 그 한마디를 향해 간다.',
  '- 한 사람이 "너"에게(인생 노래라면 자신에게) 말하듯 쓴다. 마음을 숨기지 말고 솔직하게 말한다. 보고 싶다, 사랑한다, 고맙다, 힘들었다처럼 바로 말해도 된다.',
  '- 절에서는 상황을 짧게 보여주고 마음으로 이어 간다. 물건을 자세히 묘사하거나 동작을 하나하나 늘어놓지 않는다.',
  '- 후렴은 가장 크고 쉬운 말이다. 설명하지 말고 하고 싶은 말을 터뜨린다. 후렴의 다른 줄은 hook에 바로 이어지는 말이다.',
  '- 절은 두 줄씩 짝을 짓는다. 한 짝은 한 문장이고, 짝이 끝나면 말도 끝난다.',
  '- 한 줄은 한 숨에 부르는 말 한 덩어리다. 줄은 말이 쉬는 자리에서만 바꾼다. 꾸미는 말("손에 남은", "익숙한")로 줄을 끝내거나, 문장이 끝난 뒤 같은 줄에서 새 문장을 시작하지 않는다.',
  '- 2절(v2)은 1절 다음에 벌어진 일이다. 브리지(br)는 절과 후렴에 없던 새로운 말로, 마지막 후렴을 꼭 불러야 할 이유가 된다.',
  '- plan.facts와 어긋나는 일은 쓰지 않는다. 한 번 일어난 일은 뒤에서도 그대로다.',
  '- 같은 낱말을 가까운 줄에서 되풀이하지 않는다(후렴은 괜찮다).',
  '- 조사와 동사가 맞아야 한다. 멋있어 보이지만 뜻이 없는 말, 어려운 비유를 쓰지 않는다.',
  '- 말투는 처음부터 끝까지 hook의 말투 하나로 한다. hook이 반말이면 어떤 줄도 "요"로 끝내지 않는다.',
  '- slots의 syllables는 한글 글자 수다. 맞추되, 말이 어색해지면 한두 글자 넘겨도 된다.',
  '- hook이 있으면 slots.A는 그대로 옮긴다. 마지막에 바뀌는 줄은 plan.turn을 말한다.',
  '- 이미 나온 노래의 가사를 가져오지 않는다. 괄호, 영어, 한자, 구간 이름은 쓰지 않는다. rules를 모두 지킨다. wordNotes는 []로 둔다.',
  '좋은 예 (이야기: 늘 데려다주던 길을 헤어진 뒤 혼자 걷는다):',
  '절: 네가 데려다주던 길을 / 오늘은 나 혼자 걸어 / 괜찮다고 말해 놓고 / 또 네 생각을 하고 있어   후렴: 아직 너를 사랑해 / 하루도 잊은 적 없어',
  '나쁜 예: "손끝이 비워요"(말이 안 됨), "어른 손길의 밀도"(뜻 없는 멋), "낡은 스탠드의 얼룩을 닦아"(물건만 보이고 마음이 없음), "속이 쓰리다 종점까지 / 뛰어가 빈자리만"(줄이 말 중간에서 끊김)'].join('\n');
 // 랩/힙합: 벌스는 라임 있는 랩, 후렴은 따라 부르는 훅
 const isRap=brief=>brief.genreId==='hiphop';
 const KO_RAP=['','이 곡은 한국 힙합이다. 벌스(v1, v2, 브리지)는 노래가 아니라 랩이다.',
  '- 랩 줄도 한 숨에 뱉는 길이로 쓴다. 글자 수는 slots의 syllables를 따른다. 말하듯 자연스럽되 리듬이 있게 쓴다.',
  '- 줄 끝 각운을 맞춘다: 두 줄 짝의 마지막 두 글자 모음이 같거나 비슷하게(예: "말했지/몰랐지", "밤새/한 해"). 네 줄 연속 같은 어미로만 끝내지 않는다.',
  '- 벌스와 훅은 하나로 이어진다: 각 벌스의 마지막 두 줄은 훅(A)을 부르게 만드는 말이다. 그 줄 바로 뒤에 훅을 읽었을 때 한 이야기로 들려야 하고, 훅 낱말을 미리 쓰지 않는다. 훅이 "내 이름 외쳐줘"라면 좋은 예: "아직은 아무도 모르지만 / 너만은 크게 불러주라", 나쁜 예: "잠 못 드는 이 밤이 좋아 / 꿈을 향해 달려가 볼까"(훅과 상관없는 말).',
  '- v1은 지금 상황, v2는 그다음에 달라진 일이다. v2의 첫 줄은 앞의 훅에 대답하듯 시작한다. v1에 나온 장면이나 말을 v2에서 다시 쓰지 않는다.',
  '- 구체적인 장면과 숫자, 장소, 실제 말을 섞어 이야기를 끌고 간다. 같은 말 반복으로 줄을 채우지 않는다.',
  '- 후렴(A와 후렴 줄)은 랩이 아니라 짧고 쉬운 노래 훅이다. 한 번 들으면 따라 부를 수 있게.',
  '- 영어 추임새(yeah, uh)나 랩 용어를 넣지 않는다. 욕설과 과시, 돈·명품 자랑은 쓰지 않는다.'].join('\n');
 const KO_RAP_REVIEW='\n이 곡은 한국 힙합이다. 벌스는 랩이라 줄이 길고 각운(줄 끝 소리 맞춤)이 있다. 이것은 문제가 아니다. 각운 때문에 뜻이 어색해진 줄만 고친다.';
 const KO_REVIEW=['너는 까다로운 한국어 노랫말 편집자다. 이 노래를 처음 듣는 사람이 되어 처음부터 끝까지 검토한다.',
  '먼저 events에 노래 속에서 벌어지는 일을 순서대로 적는다. lyrics를 두 줄씩 읽고, 누가 무엇을 했고 중요한 물건이 어디에 있는지 쉬운 말 한 문장으로 쓴다. 무슨 일인지 쓸 수 없으면 "모름"이라고 쓴다.',
  '그다음 events를 story, facts와 견주고 서로도 견줘서 고칠 줄을 bad에 적는다.',
  '① story나 facts와 어긋난다. 결과가 뒤집혔거나 이야기에 있을 수 없는 물건·냄새·장소가 나온다(예: 떨어진 시험에 합격 화면).',
  '② 앞에서 벌어진 일과 모순된다(예: 빈자리만 있었는데 물건이 그 자리에 있다). ③ events가 "모름"인 줄, 뜻 없이 멋만 있는 줄. ④ 조사나 동사가 틀렸거나 없는 낱말. ⑤ 말 중간에서 끊겨 앞뒤 줄과 이어지지 않는다. ⑥ tone과 말투가 다르다.',
  '고칠 줄마다 why에 이유를 열다섯 글자 안으로, text에 쉬운 말로 새로 쓴 줄을 적는다. 두 줄이 함께 문제면 두 줄 다 적는다. 새 줄은 앞뒤 줄과 이어서 읽었을 때 자연스러운 온전한 말이어야 하고, 길이는 원래 줄과 비슷하게 한다.',
  '글자 수는 검토하지 않는다. 길이나 취향 때문에 고치지 않고, 마음을 바로 말하는 흔한 표현이나 뜻이 통하는 비유는 그대로 둔다. locked에 있는 자리는 고치지 않는다.',
  'JSON 객체 하나만 답한다: {"events":["..."],"bad":[{"slot":"v1","line":1,"why":"이유","text":"새 줄"}]}. line은 lyrics에 적힌 번호 그대로다. 고칠 것이 없으면 bad는 []다.'].join('\n');
 const KO_POLISH=['너는 한국어 노랫말 편집자다. lines에 있는 줄만 problem이 없어지도록 다시 쓴다.',
  '뜻과 말하는 사람은 그대로 두고, 앞뒤 줄과 이어서 읽었을 때 한국 사람이 실제로 하는 말이어야 한다. 글자 수를 줄이려고 조사나 동사를 빼지 않는다. 괄호는 쓰지 않는다.',
  'JSON 객체 하나만 답한다: {"fixes":[{"slot":"v1","line":0,"text":"새 줄"}]}. lines의 모든 줄을 하나씩 답하고 다른 줄은 답하지 않는다. line은 0부터 센다.'].join('\n');
 const TONE={plain:'반말·혼잣말(했어, 한다)',polite:'해요체(했어요, 해요)'};

 function planMessages(brief,avoid={}){
  const ko=brief.lyricsLanguage==='ko';
  const r=ko?brief.slotSyllables?.A:null;
  if(ko)return [{role:'system',content:KO_PLAN},{role:'user',content:JSON.stringify({story:brief.story,direction:themeOf(avoid.theme),
   hookLength:r?`한글 ${r[0]}~${r[1]}글자`:null,avoid:{titles:avoid.titles||[],hooks:avoid.hooks||[]},
   reply:{facts:['...'],heart:'...',object:'...',verse1:'...',verse2:'...',turn:'...',hooks:['...','...','...','...','...']}})}];
  return [{role:'system',content:['You plan one original song before any lyric is written. Return JSON only.',
   'Stay inside the user\'s story. Invent small physical details that could be true in it, never a new plot.',
   'object: one ordinary thing from the story that can change meaning by the end.',
   'verse1: what happens first, as actions. verse2: what has moved on since, never the same moment retold.',
   'turn: what the singer understands at the end that they did not say at the start.',
   'hooks: five different hook lines, best first. Each is something a person would really say aloud,',
   'specific to this story, easy to sing back, and not a summary of the feeling.',
   'Never copy a title or hook listed in avoid. No artist names.'].join('\n')},
  {role:'user',content:JSON.stringify({story:brief.story,language:brief.lyricsLanguage,
   hookLength:r?`${r[0]}-${r[1]} Korean syllables, no Latin letters`:'six words or fewer',
   avoid:{titles:avoid.titles||[],hooks:avoid.hooks||[]},
   reply:{object:'string',verse1:'string',verse2:'string',turn:'string',hooks:['string x5']}})}];
 }

 function writeMessages(brief,plan,hook,avoid){
  const [sys,user]=G().messages(brief,avoid);
  const u=JSON.parse(user.content);
  u.plan={facts:plan.facts||[],object:plan.object,verse1:plan.verse1,verse2:plan.verse2,turn:plan.turn};
  if(hook)u.hook=hook;
  // 답의 틀을 그대로 보여준다. 요청의 slots 설명을 베껴 답하는 모델이 있다.
  u.reply={title:'...',slots:Object.fromEntries(G().slotList(brief).map(s=>[s.name,s.lines>1?Array(s.lines).fill('...'):(s.name==='A'&&hook)||'...'])),wordNotes:[]};
  if(brief.lyricsLanguage==='ko'){u.direction=themeOf(avoid.theme);u.plan.heart=plan.heart;}
  if(brief.lyricsLanguage==='ko')return [{role:'system',content:KO_WRITE+(isRap(brief)?KO_RAP:'')},{role:'user',content:JSON.stringify(u)}];
  const extra=['Follow plan: verse 1 shows plan.verse1, verse 2 moves on to plan.verse2, and the last changed line carries plan.turn without explaining it.',
   hook?'slots.A must be exactly the given hook, character for character.':'',
   'Write the way people speak in that language, not like a translation. Each line is one breath; neighbouring lines connect.',
   'Show actions and things; do not name the emotion.',
   'Reply with the object in reply, replacing every "..." with a lyric line. Do not echo the request. No text outside the JSON object.'].filter(Boolean).join('\n');
  return [{role:'system',content:sys.content+'\n'+extra},{role:'user',content:JSON.stringify(u)}];
 }

 const WHY={
  syllables:r=>`has ${r.count} syllables, needs ${r.range[0]}-${r.range[1]}`,
  foreign:()=>'must be written only in Hangul',
  cliche:r=>`uses a worn-out phrase (${r.words.join(', ')}); show a thing or an action instead`,
  repeat:()=>'repeats an earlier line; say something new',
 };
 const KO_WHY={
  syllables:r=>`${r.count}글자다. ${r.range[0]}~${r.range[1]}글자로`,
  foreign:()=>'한글로만 쓴다',
  cliche:r=>`흔한 표현(${r.words.join(', ')})이 이 노래에 너무 많다. 쉬운 다른 말로`,
  repeat:()=>'앞에 나온 줄과 같다. 다른 말로',
  break:()=>'줄이 말 중간에서 끊긴다. 이 줄만 읽어도 한 덩어리인 말로',
  echo:r=>`바로 앞에 나온 낱말(${r.words.join(', ')})이 또 나온다. 그 낱말 없이`,
  tone:r=>`말투가 다르다. ${TONE[r.want]}로`,
 };
 function polishMessages(brief,raw,issues){
  if(brief.lyricsLanguage==='ko')return [{role:'system',content:KO_POLISH+(isRap(brief)?KO_RAP_REVIEW:'')},{role:'user',content:JSON.stringify({story:brief.story,lyrics:raw.slots,
   lines:issues.map(i=>({slot:i.slot,line:i.line,text:i.text,problem:i.reasons.map(r=>KO_WHY[r.code](r)).join(' / ')}))})}];
  return [{role:'system',content:['You revise single lines of a finished song lyric. Return JSON only: {"fixes":[{"slot":"v1","line":0,"text":"..."}]}.',
   'Return one fix for every item in lines and nothing else. line is zero-based.',
   'Keep the meaning, the speaker and the connection to the lines around it. Write natural sung speech. No brackets.'].join('\n')},
  {role:'user',content:JSON.stringify({language:brief.lyricsLanguage,story:brief.story,lyrics:raw.slots,
   lines:issues.map(i=>({slot:i.slot,line:i.line,text:i.text,problem:i.reasons.map(r=>WHY[r.code](r)).join('; ')}))})}];
 }

 function reviewMessages(brief,raw,plan){
  return [{role:'system',content:KO_REVIEW+(isRap(brief)?KO_RAP_REVIEW:'')},{role:'user',content:JSON.stringify({story:brief.story,facts:plan.facts||[],tone:TONE[songTone(brief,raw)]||TONE.plain,locked:['A'],
   lyrics:linesOf(brief,raw).map(l=>({slot:l.slot,line:l.line,text:l.text}))})}];
 }

 // 고친 줄은 그 줄의 문제가 실제로 줄고 전체 규칙이 그대로 지켜질 때만 받아들인다.
 // issues가 null이면 뜻을 고친 검토 결과다: 새 문제를 만들지 않으면 받아들인다.
 function applyFixes(brief,raw,issues,fixes,countTokens){
  let cur=JSON.parse(JSON.stringify(raw)),accepted=0;
  const count=(r,i)=>lint(brief,r).find(x=>x.slot===i.slot&&x.line===i.line)?.reasons.length||0;
  for(const f of Array.isArray(fixes)?fixes:[]){
   const issue=issues?issues.find(i=>i.slot===f?.slot&&i.line===f?.line):linesOf(brief,cur).find(l=>l.slot===f?.slot&&l.line===f?.line&&l.slot!=='A');
   if(!issue||typeof f.text!=='string'||!f.text.trim())continue;
   const next=JSON.parse(JSON.stringify(cur));
   if(Array.isArray(next.slots[f.slot]))next.slots[f.slot][f.line]=f.text.trim();else next.slots[f.slot]=f.text.trim();
   // 낱말 지시가 바뀐 줄에만 있던 말이면 지시를 뺀다.
   const sung=linesOf(brief,next).map(l=>l.text).join('\n');
   next.wordNotes=(next.wordNotes||[]).filter(n=>sung.includes(n.word));
   if(G().validateRaw(brief,next,countTokens).errors.length)continue;
   if(lint(brief,next).length>lint(brief,cur).length||(issues&&count(next,issue)>=count(cur,issue)))continue;
   cur=next;accepted++;
  }
  return {raw:cur,accepted};
 }

 // 다듬기(코드가 찾은 문제) → 뜻 검토. 검토가 항상 마지막이라 다듬다가 생긴 이상한 줄도 다시 읽는다.
 async function revise(brief,raw,plan,{ask,on=()=>{},countTokens,review,think=false}){
  const changes=[];let reviewed=0;
  const take=(next,step,why=()=>'')=>{
   const was=linesOf(brief,raw);
   linesOf(brief,next.raw).forEach((l,i)=>{if(l.text!==was[i].text)changes.push({step,slot:l.slot,line:l.line,from:was[i].text,to:l.text,why:why(l)||''});});
   raw=next.raw;return next.accepted;
  };
  const polish=async()=>{
   for(let round=0;round<2;round++){
    const issues=lint(brief,raw).filter(i=>i.slot!=='A');
    if(!issues.length)return;
    on('polishing',STATUS.polishing);
    take(applyFixes(brief,raw,issues,extractJson(await ask(polishMessages(brief,raw,issues),.6,1200))?.fixes,countTokens),'polish');
   }
  };
  try{
   await polish();
   if(review!==false&&brief.lyricsLanguage==='ko'){
    on('reviewing',STATUS.reviewing);
    const found=extractJson(await ask(reviewMessages(brief,raw,plan),.3,3000,think))?.bad;
    const bad=(Array.isArray(found)?found:[]).filter(c=>c&&typeof c==='object');
    reviewed=take(applyFixes(brief,raw,null,bad,countTokens),'review',l=>bad.find(c=>c.slot===l.slot&&c.line===l.line)?.why);
   }
  }catch(e){if(e.kind!=='too-long')throw e;}
  return {raw,reviewed,changes};
 }

 async function draft(brief,opts={}){
  const on=opts.onStatus||(()=>{}),eng=opts.engine,avoid={...opts.avoid,theme:opts.theme};
  if(!eng)throw fail('no-engine');
  try{await (opts.loadTokens||(()=>DT().load()))();}catch{throw fail('tokenizer');}
  const countTokens=opts.countTokens||((t,o)=>DT().count(t,o));
  const think=opts.think===true&&brief.lyricsLanguage==='ko';
  let calls=0;
  const ask=async(messages,temperature,max_tokens,think=false)=>{
   calls++;
   const r=await eng.chat.completions.create({messages,temperature,max_tokens:think?max_tokens+6000:max_tokens,think});
   const c=r.choices[0];
   if(c.finish_reason==='length')throw fail('too-long');
   return c.message.content;
  };

  on('planning',STATUS.planning);
  const p=extractJson(await ask(planMessages(brief,avoid),.8,1200,think))||{};
  const plan=Object.fromEntries(['heart','object','verse1','verse2','turn'].map(k=>[k,typeof p[k]==='string'?p[k]:'']));
  plan.facts=Array.isArray(p.facts)?p.facts.filter(f=>typeof f==='string'):[];
  const candidates=(Array.isArray(p.hooks)?p.hooks:[]).filter(h=>typeof h==='string').map(h=>h.trim());
  const usable=candidates.filter(h=>!hookProblems(brief,h,countTokens,avoid).length);
  const hook=usable[0]||null; // 없으면 가사 단계에서 모델이 직접 쓴다

  on('writing',STATUS.writing);
  const base=writeMessages(brief,plan,hook,avoid);
  let v=null,text='';
  for(let attempt=0;attempt<3;attempt++){
   const msgs=attempt?[...base,{role:'assistant',content:text},{role:'user',content:G().repairText(brief,v.errors)}]:base;
   text=await ask(msgs,.7,2400,think);
   const raw=blankPlaceholders(extractJson(text));
   if(raw?.slots&&hook)raw.slots.A=hook;
   v=G().validateRaw(brief,raw,countTokens);
   // 낱말 지시는 선택 사항이라 그것만 틀렸으면 빼고 쓴다.
   if(v.raw&&v.errors.length&&v.errors.every(e=>e.code.startsWith('word-note')))v=G().validateRaw(brief,{...v.raw,wordNotes:[]},countTokens);
   if(!v.errors.length)break;
  }
  if(v.errors.length)throw fail('invalid-output','format errors: '+v.errors.map(e=>e.code).join(', '),{errors:v.errors.map(({word,...e})=>e),userMessage:G().failureMessage(brief,v.errors)});

  const before=lint(brief,v.raw).length;
  const r=await revise(brief,v.raw,plan,{ask,on,countTokens,review:opts.review,think}),raw=r.raw,reviewed=r.reviewed;
  const final=G().validateRaw(brief,raw,countTokens),left=lint(brief,raw);
  const d=G().assemble(brief,raw,countTokens,opts);
  on('done');
  const warnings=[...final.warnings];
  if((avoid.titles||[]).includes(d.title))warnings.push({code:'avoid-title'});
  if((avoid.hooks||[]).includes(raw.slots.A))warnings.push({code:'avoid-hook'});
  return {...d,raw,warnings,generator:{model:eng.label||eng.model||'local',method:'staged',calls,raw,warnings,plan,hooks:candidates,reviewed,changes:r.changes,lint:{before,after:left.length,left}}};
 }

 // 로컬 OpenAI 호환 서버(mlx_lm.server 등). 생각 과정을 끄고 본문만 받는다.
 function createEngine({base=BASE,model='default_model',label=model,fetch:f=(...a)=>fetch(...a),timeoutMs=600000}={}){
  return {model,label,chat:{completions:{create:async({think=false,...req})=>{
   const ctl=new AbortController(),t=setTimeout(()=>ctl.abort(),timeoutMs);
   try{
    const r=await f(base+'/v1/chat/completions',{method:'POST',headers:{'Content-Type':'application/json'},signal:ctl.signal,
     body:JSON.stringify({...req,model,chat_template_kwargs:{enable_thinking:think}})});
    if(!r.ok)throw fail('writer-error',`HTTP ${r.status}`);
    return await r.json();
   }catch(e){if(e.kind)throw e;throw fail(e.name==='AbortError'?'writer-timeout':'writer-off',e.message);}
   finally{clearTimeout(t);}
  }}}};
 }

 return {draft,revise,toneOf,songTone,createEngine,extractJson,lint,hookProblems,planMessages,writeMessages,reviewMessages,polishMessages,applyFixes,CLICHES,THEMES,STATUS};
})();
if(typeof module!=='undefined')module.exports=LyricWriter;
