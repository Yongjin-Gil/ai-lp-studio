// Editorial references. All musical settings and events are original to Loopdesk.
const originals=[
  {id:'pocket',name:'Pocket Soul',ko:'따뜻한 소울 팝',mood:'가볍게 몸이 들썩이게',bpm:104,key:'F major',
    song:'Olivia Dean · Man I Need (2025)',source:'https://www.musicradar.com/artists/we-started-with-the-drum-beat-and-i-was-like-yeah-i-want-to-do-something-kind-of-like-the-way-you-make-me-feel-and-i-sat-at-the-wurly-and-i-went-duh-du-duhh-olivia-dean-on-writing-man-i-need-and-the-michael-jackson-hit-that-helped-to-inspire-it',
    reason:'드럼에서 출발해 전자피아노를 더한 제작 방식에 주목했습니다. 이 편곡에서는 짧은 건반과 통통 튀는 베이스가 번갈아 빈 박을 채웁니다.',
    progression:[0,5,1,4,0,5,1,4],sevenths:true,
    sounds:[['studio','damp'],['electric','pluck'],['ep','short'],['clean','mute']]},
  {id:'lift',name:'Guitar Pop',ko:'고조되는 기타 팝',mood:'후렴에서 시원하게 터지게',bpm:128,key:'D major',
    song:'Olivia Rodrigo · Drop Dead (2026)',source:'https://stereogum.com/2496121/drop-dead-gorgeous/columns/sounding-board',
    reason:'차분한 신스 팝이 힘 있는 록으로 바뀌는 흐름에 주목했습니다. 이 편곡에서는 여린 패드로 시작해 5마디부터 기타 스트로크와 드럼을 전면에 둡니다.',
    progression:[5,3,0,4,0,4,5,3],sevenths:false,
    sounds:[['room','stick'],['electric','sustain'],['pad','pedal'],['steel','pick']]}
];
const collections=[
  {id:'dance',country:'한국',title:'경쾌한 댄스 팝',genre:'Dance funk pop',groove:'dance',
    song:'BTS · Butter',source:'https://www.youtube.com/watch?v=I5wML_q0mRw',
    reason:'탄력 있는 저음과 짧게 끊는 반주가 중심입니다. 베이스가 앞서는 버전부터 후렴을 밀어주는 디스코 비트까지 들어보세요.',
    drafts:[
      ['bounce','통통 튀는 베이스','짧은 베이스와 기타가 박자 사이를 주고받아요.',110,'A major','electric','mute','ep',0],
      ['disco','디스코 플로어','매 박을 짚는 킥 위로 밝은 기타가 잘게 나뉘어요.',122,'D major','sub','pick','ep',1],
      ['neon','반짝이는 신스','가벼운 전자 드럼과 넓게 퍼지는 패드가 중심이에요.',116,'E major','sub','finger','pad',2]]},
  {id:'band',country:'한국',title:'담백하고 서정적인 밴드',genre:'Melodic indie rock',groove:'band',
    song:'델리스파이스 · 고백 / 차우차우',source:'https://e-book.hufs.ac.kr/src/viewer/download.php?host=main&no=1&site=20250521_100456#page=12',
    extra:['머무르 · 인디 감성 참고','https://www.ichart.kr/artist/42311'],
    reason:'기타를 처음부터 들려주는 편곡입니다. 잔잔하게 한 음씩 뜯는 쪽과 밴드가 함께 코드를 울리는 쪽을 비교해 보세요.',
    drafts:[
      ['letter','밤에 쓰는 편지','부드러운 기타 한 음 한 음에 낮은 베이스가 따라와요.',86,'G major','upright','finger','piano',2],
      ['room','작은 합주실','단단한 베이스와 클린 기타 스트로크가 나란히 달려요.',112,'D major','electric','pick','ep',0],
      ['after','여운이 남는 후렴','벌스의 짧은 기타가 뒷부분의 촘촘한 드럼과 만나요.',99,'A minor','electric','mute','pad',1]]},
  ...originals.map((r,i)=>({id:r.id,country:i?'미국':'영국',title:r.ko,genre:r.name,groove:i?'rock':'soul',
    song:r.song,source:r.source,reason:r.reason,drafts:[
      [r.id,'기본 편곡',r.mood,r.bpm,r.key,...[r.sounds[1][0],r.sounds[3][1],r.sounds[2][0]],0],
      [r.id+'-soft','가까이서 듣기','속도를 낮추고 기타를 한 음씩 뜯어요.',r.bpm-14,'G major','upright','finger','piano',2],
      [r.id+'-drive','힘 있게 달리기','빠른 박과 강조된 베이스로 후렴에 힘을 실어요.',r.bpm+10,'A major','electric','pick','ep',1]]}))
];
// Tune each reference separately. The four notes are original scale degrees (zero-based).
const additions=[
  ['kr-rnb','한국','soul','피아노 R&B','태양 · 눈, 코, 입','https://yg-life.com/archives/33475?lang=en',78,'D minor',[2,3,4,1]],
  ['us-dance','미국','dance','펑크 댄스팝','Bruno Mars · 24K Magic','https://www.officialcharts.com/songs/bruno-mars-24k-magic/',108,'F minor',[4,2,4,5]],
  ['us-band','미국','band','달리는 기타 밴드','The Killers · Mr. Brightside','https://www.officialcharts.com/songs/killers-mr-brightside/',138,'D major',[1,2,4,6]],
  ['us-rnb','미국','soul','느긋한 R&B','SZA · Snooze','https://www.officialcharts.com/songs/sza-snooze/',84,'F major',[4,3,1,2]],
  ['uk-dance','영국','dance','디스코 댄스팝','Dua Lipa · Don’t Start Now','https://www.officialcharts.com/songs/dua-lipa-dont-start-now/',120,'B minor',[2,5,4,2]],
  ['uk-band','영국','band','넓게 울리는 밴드','Coldplay · Yellow','https://www.officialcharts.com/songs/coldplay-yellow/',92,'B major',[0,2,4,3]],
  ['jp-dance','일본','dance','질주하는 댄스팝','YOASOBI · 夜に駆ける','https://www.billboard-japan.com/d_news/detail/138092/2',142,'A minor',[2,4,5,3]],
  ['jp-band','일본','band','피아노 밴드 팝','Official髭男dism · Pretender','https://www.billboard-japan.com/d_news/detail/137798/2',106,'Ab major',[4,2,3,5]],
  ['jp-rnb','일본','soul','차분한 R&B','우타다 히카루 · Automatic','https://www.youtube.com/watch?v=-9DxpPiE458',91,'Eb major',[2,1,4,3]]
];
for(const [id,country,groove,title,song,source,bpm,key,motif] of additions){
  const category={dance:'Dance pop',band:'Melodic band pop',soul:'Contemporary R&B'}[groove];
  const names={dance:['톡톡 튀는 훅','바닥을 울리는 킥','공중에 뜬 신스'],band:['기타와 주고받기','합주로 치고 나가기','한 줄씩 남는 여운'],soul:['귓가에 맴도는 리듬','치고 올라오는 소울','숨을 고르는 밤']}[groove];
  collections.push({id,country,title,song,source,groove,genre:category,motif,
    reason:'같은 컨셉에서 훅의 첫 박과 음 사이의 공간을 바꿔 보세요. 세 편곡은 각각 따로 저장됩니다.',
    drafts:names.map((name,k)=>[
      id+'-'+k,name,['엇박의 짧은 음으로 말을 걸어요.','첫 박부터 높은 리드와 킥이 함께 나와요.','잠깐의 정적 뒤 긴 선율이 내려와요.'][k],
      bpm+[0,9,-12][k],key,['electric','sub','upright'][k],['mute','pick','finger'][k],['ep','piano','pad'][k],k
    ])});
}
const legacyMotifs={dance:[2,4,2,5],band:[0,2,1,4],lift:[1,3,4,2],pocket:[4,2,1,3]};
const progressions=[[0,5,3,4,0,5,1,4],[0,4,5,3,0,4,5,3],[5,3,0,4,1,4,0,0]];
const recommendations=collections.flatMap(c=>c.drafts.map(([id,title,summary,bpm,key,bass,guitar,keys,pattern])=>{
  const original=originals.find(r=>r.id===id);
  return {...original,id,country:c.country,collection:c.id,groove:c.groove,genre:c.genre,pattern,motif:c.motif||legacyMotifs[c.id],
    name:title,ko:c.title,summary,bpm,key,progression:original?.progression??progressions[pattern],
    sevenths:original?.sevenths??(c.groove==='soul'||pattern===2),
    sounds:[...(original?.sounds??[[c.groove==='dance'?'analog':'studio',pattern===2?'damp':'stick'],
      [bass,pattern===1?'pluck':'sustain'],[keys,keys==='pad'?'pedal':'touch'],
      [c.groove==='band'&&pattern===2?'nylon':'clean',guitar]]),[['reed','soft'],['bright','accent'],['flute','soft']][pattern]]};
}));
if(typeof module!=='undefined')module.exports=recommendations;
