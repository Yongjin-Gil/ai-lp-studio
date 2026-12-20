/* All parts are original note patterns rendered by a deterministic synthesizer. */
const BeatEngine = (() => {
  const rate = 32000;
  const track = (name, a, b) => ({name, options:[a,b]});
  const presets = [
    {id:'boom',name:'Boom Bap',ko:'붐뱁',bpm:86,beats:4,key:'D minor',tracks:[
      track('드럼',['Dry pocket','dry kick and snare with loose swung hats'],['Broken beat','syncopated kicks and sparse ticking hats']),
      track('베이스',['Syncopated steps','syncopated bass pulses'],['Long steps','widely spaced low notes']),
      track('건반',['Dusty keys','syncopated chord stabs'],['Offbeat keys','offbeat chord accents'])]},
    {id:'jazz',name:'Jazz Waltz',ko:'재즈 왈츠',bpm:126,beats:3,key:'C major',tracks:[
      track('드럼',['Ride trio','a swung three-beat groove'],['Brush kit','sparse offbeat accents in triple meter']),
      track('베이스',['Walking bass','a walking line on each beat'],['Two-feel','spacious root and fifth bass figures']),
      track('피아노',['Soft comp','swung chord comping'],['Broken chords','ascending chord arpeggios'])]},
    {id:'ambient',name:'Ambient',ko:'앰비언트',bpm:64,beats:4,key:'A minor',tracks:[
      track('패드',['Slow bloom','long held chords'],['Air waves','high-register held chords']),
      track('베이스 드론',['Low horizon','a repeating low pedal tone'],['Open fifth','a layered open fifth']),
      track('벨',['Glass drops','sparse glass bell notes'],['Distant lights','high descending bell phrases'])]}
  ];
  const tonics=['C','C#','D','Eb','E','F','F#','G','Ab','A','Bb','B'];
  const scales={major:[0,2,4,5,7,9,11],minor:[0,2,3,5,7,8,10]};
  const instruments={
    sub:['서브 신스','sub synth bass'], electric:['일렉트릭','electric bass'], upright:['업라이트','upright bass']
  };
  const techniques={
    sustain:['서스테인','sustained'],muted:['뮤트','short muted'],pluck:['강한 플럭','accented plucked']
  };
  function bassSettings(p,s={}){
    const instrument=Object.hasOwn(instruments,s.instrument)?s.instrument:({boom:'sub',jazz:'upright',ambient:'sub'})[p.id];
    const technique=Object.hasOwn(techniques,s.technique)?s.technique:(p.id==='jazz'?'pluck':'sustain');
    return {instrument,technique};
  }
  const guitar=track('기타',['Chord chops','short syncopated chord strokes'],['Picking line','an alternating chord-tone picking pattern']);
  for(const p of presets){
    p.tracks.push(guitar);
    if(p.id==='ambient')p.tracks.push(track('드럼',['Sparse pulse','a sparse kick and hat pulse'],['Half-time','a half-time backbeat']));
  }
  function role(p,i){
    if(p.guide&&i===4)return 'lead';
    if(i===1)return 'bass';
    if(i===3)return 'guitar';
    if(p.id==='ambient')return ['keys','bass','bell','guitar','drums'][i];
    return i===0?'drums':'keys';
  }
  const palettes={
    lead:{instruments:{reed:['리드 신스','rounded reed synth'],bright:['밝은 리드','bright pulse lead'],flute:['플루트 톤','airy flute lead']},techniques:{soft:['부드럽게','softly phrased'],accent:['또렷하게','accented']}},
    bass:{instruments,techniques},
    keys:{instruments:{piano:['피아노','acoustic piano'],ep:['일렉트릭 피아노','electric piano'],pad:['신스 패드','synth pad']},
      techniques:{touch:['기본 터치','evenly articulated'],short:['스타카토','staccato'],pedal:['서스테인','sustained']}},
    guitar:{instruments:{nylon:['나일론','nylon-string guitar'],steel:['스틸','steel-string guitar'],clean:['클린 일렉트릭','clean electric guitar']},
      techniques:{finger:['핑거피킹','fingerpicked'],pick:['피크','flatpicked'],mute:['팜뮤트','palm-muted']}},
    drums:{instruments:{studio:['스튜디오 키트','studio drum kit'],analog:['아날로그 키트','analog drum machine'],room:['룸 키트','resonant room kit']},
      techniques:{stick:['스틱','stick attack'],brush:['브러시','brushed attack'],damp:['댐핑','damped attack']}}
  };
  function settingsFor(p,i,s={}){
    const family=role(p,i);
    if(family==='bass')return bassSettings(p,s);
    const palette=palettes[family];
    if(!palette)return {};
    const defaults={lead:['reed','soft'],keys:[{ambient:'pad',boom:'ep',jazz:'piano'}[p.id],'touch'],drums:['studio','stick'],guitar:['nylon','finger']}[family];
    return {instrument:Object.hasOwn(palette.instruments,s.instrument)?s.instrument:defaults[0],
      technique:Object.hasOwn(palette.techniques,s.technique)?s.technique:defaults[1]};
  }
  const forms={
    loop:['순환형 · 1–6–3–7',[0,0,5,5,2,2,6,6]],
    turnaround:['턴어라운드 · 2–5–1–6',[1,4,0,0,1,4,0,5]],
    cadence:['종지형 · 1–4–5–1',[0,0,3,3,1,4,4,0]],
    pop:['팝 루프 · 1–5–6–4',[0,4,5,3,0,4,5,3]]
  };
  const progression=p=>p.progression||(p.id==='jazz'?[1,1,4,4,0,0,5,5]:forms.loop[1]);
  const usesSevenths=p=>p.sevenths??(p.id!=='ambient');
  function chordLabel(p,degree){
    const [tonic,mode]=p.key.split(' '),scale=scales[mode],letters='CDEFGAB';
    const letter=letters[(letters.indexOf(tonic[0])+degree)%7];
    const pitch=tonics.indexOf(tonic)+scale[degree];
    const accidental=(pitch-tonics.indexOf(letter)+18)%12-6;
    const root=letter+(accidental>0?'#':'b').repeat(Math.abs(accidental));
    const interval=n=>(scale[(degree+n)%7]-scale[degree]+12)%12;
    const diminished=interval(4)===6,minor=interval(2)===3;
    const triad=diminished?'dim':minor?'m':'';
    const seventh=diminished?'m7b5':interval(6)===11?'maj7':minor?'m7':'7';
    const numeral=['I','II','III','IV','V','VI','VII'][degree];
    return {name:root+(usesSevenths(p)?seventh:triad),
      roman:(minor?numeral.toLowerCase():numeral)+(diminished?(usesSevenths(p)?'ø':'°'):'')+(usesSevenths(p)?'7':'')};
  }
  // Each phrase has a pickup or downbeat, a breath and a chord-aware answer.
  const hookRhythms=[
    [[.5,.48],[1.25,.38],[2,.85],[3.25,.48]],
    [[0,.7],[1,.34],[1.5,.35],[2.25,1.35]],
    [[.85,1.38],[2.5,.45],[3.12,.76]]
  ];
  function melodyBar(p,bar,variant,pitch,add){
    const rhythm=hookRhythms[p.pattern],motif=p.motif;
    const root=progression(p)[bar];
    const chordTone=target=>{
      const notes=[root,root+2,root+4].flatMap(n=>[n-7,n,n+7,n+14]);
      return notes.reduce((best,n)=>Math.abs(n-target)<Math.abs(best-target)?n:best);
    };
    const hook=bar>=4,answer=bar%2===1;
    const contour=motif.map((n,k)=>p.pattern===1?n+2:p.pattern===2?motif[3-k]-1:n);
    rhythm.forEach(([at,len],k)=>{
      if((bar===3||bar===7)&&k>1)return;
      const step=answer?contour[(k+1)%4]:contour[k];
      let degree=step+(hook?3:0)+(variant&&k===1?2:0);
      if(k===0)degree=chordTone(degree);
      if(answer&&k===rhythm.length-1)degree=chordTone(degree-1);
      if(bar===6&&k===1)degree=Math.max(...contour)+5;
      if(bar===7&&k===1){degree=chordTone(contour[0]);at=Math.min(at,2.15);len=3.9-at;}
      const emphasis=k===0||bar===6&&k===1?1:.8;
      add(at,len,pitch(degree+14), 'lead',(.23+(hook?.055:0))*emphasis);
    });
  }
  function score(p,i,v){
    const [tonic,mode]=p.key.split(' ');
    const scale=scales[mode];
    // Pick a tonic near the original bass register for each arrangement.
    const base={jazz:36,ambient:33}[p.id]??38;
    const shift=(tonics.indexOf(tonic)-base%12+18)%12-6;
    const pitch=(degree,octave=0)=>base+shift+12*(octave+Math.floor(degree/7))+scale[degree%7];
    const events=[];
    for(let b=0;b<8;b++){
      const add=(at,len,note,voice,amp)=>events.push({beat:b*p.beats+at,len,note,voice,amp});
      const degree=progression(p)[b];
      const root=p.id==='jazz'?degree:(degree<=2?degree+7:degree);
      const chord=usesSevenths(p)?[0,2,4,6]:[0,2,4];
      if(p.guide){
        const hook=b>=4, lift=p.lift??1, strong=hook&&lift>0;
        const gain=hook?1+.1*lift:(p.groove==='rock'?.65:.85);
        const rhythm=['dance','soul'].includes(p.groove);
        if(i===4)melodyBar(p,b,v,pitch,add);
        if(i===0){
          if(p.pattern===2&&b===0)continue;
          const kicks=p.pattern===1?[0,1,2,3]:strong?[0,1.5,2,3.5]:rhythm?[0,2.5]:[0];
          for(const at of kicks)add(at,.4,36,'kick',.53*gain);
          for(const at of (rhythm||strong?[1,3]:[3]))add(at,.3,38,'snare',.31*gain);
          const step=strong&&lift===2?.25:v?.5:1;
          for(let at=0;at<4;at+=step)add(at,.13,42,'hat',(at%1?.065:.12)*gain);
        }
        if(i===1)for(const [at,n] of (v?[[0,0],[2,4]]:rhythm?[[0,0],[1.5,4],[2.75,7]]:[[0,0],[2,0],[3.5,4]]))
          add(at,rhythm?.55:1.1,pitch(root+n,-1),'bass',.33*gain);
        if(i===2){
          const hits=rhythm?(v?[.5,2.5]:[0,1.5,3.5]):(v?[0,2]:[0]);
          for(const at of hits)for(const n of chord)add(at,rhythm?.45:3.6/hits.length,pitch(root+n,1),'keys',.087*gain);
        }
        if(i===3&&(hook||rhythm||p.groove==='band')){
          const hits=strong?(lift===2?[0,.5,1.5,2,2.5,3.5]:[0,1.5,2.5]):[1.5,3.5];
          hits.forEach((at,k)=>(v?[chord[k%chord.length]]:chord).forEach((n,j)=>add(at+j*.016,.48,pitch(root+n,1),'guitar',.084*gain)));
        }
      }else if(i===3){
        const hits=v?[0,.65,1.5,2.25]:[.04,p.beats-1.43];
        hits.forEach((at,k)=>{
          const notes=v?[chord[k%chord.length]]:chord;
          notes.forEach((n,j)=>add(at+j*.018,v?.72:.52,pitch(root+n,p.id==='jazz'?2:1),'guitar',v?.21:.085));
        });
      }else if(p.id==='ambient'&&i===4){
        add(0,.48,36,'kick',.45);add(v?1.5:2,.25,42,'hat',.14);
        if(v)add(2,.32,38,'snare',.27);
      }else if(p.id==='ambient'){
        if(i===0) for(const n of chord) add(0,4.35,pitch(root+n,1+v),'pad',0.095);
        if(i===1){add(0,4.28,pitch(root,-1),'bass',0.16);if(v)add(0,4.28,pitch(root+4,-1),'bass',0.095);}
        if(i===2 && (v||b%2===0)){add(v?0.7:1.4,2.5,pitch(root+(v?14:11),1),'bell',0.14);if(v)add(2.6,1.9,pitch(root+11,1),'bell',0.09);}
      }else if(p.id==='boom'){
        if(i===0){
          for(const x of (v?[0,1.65,2.75]:[0,1.75,2.5]))add(x,.48,36,'kick',.68);
          for(const x of [1.025,3.035])add(x,.33,38,'snare',.37);
          for(let h=0;h<8;h++)if(!v||h%3!==1)add(h/2+(h%2)*.075,.15,42,'hat',h%2?.09:.16);
          if(b%4===3)add(3.79,.15,38,'snare',.13);
        }
        if(i===1)for(const [at,n,len] of (v?[[0,0,1.7],[2,4,1.55]]:[[0,0,.8],[1.75,0,.42],[2.5,4,.59],[3.5,7,.32]]))add(at,len,pitch(root+n,-1),'bass',.33);
        if(i===2)for(const at of (v?[.56,2.56,3.57]:[0,1.58,3]))for(const n of chord)add(at,v?.32:.68,pitch(root+n,1),'keys',v?.084:.075);
      }else{
        if(i===0){
          add(0,.3,36,'kick',.29);
          for(const at of (v?[1,2.68]:[0,1,1.67,2]))add(at,v?.48:.38,46,v?'brush':'ride',v?.22:.15);
        }
        if(i===1)for(const [at,n,len] of (v?[[0,0,1.45],[2,4,.75]]:[[0,0,.76],[1,4,.75],[2,b%2?1:7,.78]]))add(at,len,pitch(root+n),'bass',.36);
        if(i===2){
          for(const at of (v?[0]:[.04,1.67]))chord.forEach((n,k)=>add(at+(v?k*.56:k*.012),v?.84:.69,pitch(root+n,2),'keys',.085));
        }
      }
    }
    return events;
  }
  function renderTrack(p,i,v,settings){
    const {instrument,technique}=settingsFor(p,i,settings);
    const family=role(p,i);
    const beat=60/p.bpm, out=new Float32Array(Math.round(rate*beat*p.beats*8));
    let seed=1597, previous=0;
    for(const ev of score(p,i,v)){
      const start=Math.round(ev.beat*beat*rate), duration=ev.len*beat;
      const lengths={muted:.48,short:.4,pedal:1.55,mute:.46,damp:.56};
      const samples=Math.ceil(duration*rate*(lengths[technique]??1)), f=440*2**((ev.note-69)/12);
      const omega=2*Math.PI*f, sin=Math.sin;
      for(let j=0;j<samples;j++){
        const t=j/rate, pos=j/samples, ph=omega*t;
        const drumTime=t*(instrument==='analog'?.78:instrument==='room'?1.19:1);
        let value;
        if(['hat','snare','brush','ride'].includes(ev.voice)){
          seed=(Math.imul(seed,1664525)+1013904223)>>>0;
          const noise=seed/2147483648-1, high=(noise-previous)*.55;
          previous=noise;
          if(technique==='brush')value=(.65*high+.18*noise)*Math.sin(Math.PI*pos)*Math.exp(-2*pos);
          else if(ev.voice==='snare')value=(noise*.74+sin(2*Math.PI*183*drumTime)*.45)*Math.exp(-6*pos);
          else if(ev.voice==='ride')value=(high*.3+sin(14320*drumTime)*sin(19721*drumTime)*.65)*Math.exp(-3.5*pos);
          else value=high*Math.exp(-(ev.voice==='brush'?2.7:6)*pos);
        }else if(ev.voice==='kick')value=sin(2*Math.PI*(47*drumTime+2.5*(1-Math.exp(-42*drumTime))))*Math.exp(-5*pos);
        else if(family==='keys'&&instrument==='pad')value=(sin(ph)*.64+sin(ph*1.003)*.25+sin(ph*2)*.11)*Math.sin(Math.PI*pos)**.85;
        else if(ev.voice==='lead'){
          const vibrato=.14*Math.min(1,t*4)*sin(t*32);
          const fundamental=sin(ph+vibrato);
          if(instrument==='bright')value=.68*fundamental+.22*sin(2*ph)+.16*sin(3*ph);
          else if(instrument==='flute')value=.90*fundamental+.10*sin(2*ph+.18*sin(37*t));
          else value=.74*fundamental+.23*sin(3*ph+vibrato)*Math.exp(-1.6*t);
          const attack=technique==='accent'?.008:.055;
          value*=Math.min(1,t/attack)*Math.min(1,(duration-t)/.07)*Math.exp(-.55*pos);
        }
        else if(ev.voice==='bell')value=(sin(ph)+.32*sin(ph*2.71)*Math.exp(-5*pos))*.76*Math.exp(-4*pos);
        else if(family==='keys'&&instrument==='piano')value=(sin(ph)+.45*sin(2.001*ph)+.28*sin(4.008*ph)*Math.exp(-5*t))*.65*Math.exp(-2*pos);
        else if(family==='keys')value=(sin(ph)+.33*sin(ph*2)+.20*sin(ph*3)*Math.exp(-6*pos))*.71*Math.exp(-2.6*pos);
        else if(family==='guitar'){
          const bright=instrument==='steel'?.48:instrument==='clean'?.32:.18;
          const attack=technique==='pick'?.38:technique==='mute'?.09:.16;
          value=(.65*sin(ph)+bright*sin(2*ph)+bright*.6*sin(3*ph)+attack*Math.exp(-18*t)*sin(7*ph))*Math.exp(-(technique==='mute'?6:2.1)*pos);
        }else {
          const stringDecay=Math.exp(-7*t);
          if(instrument==='sub')value=.88*sin(ph)+.12*sin(2*ph);
          else if(instrument==='electric')value=.64*sin(ph)+.22*sin(2*ph)+(.10+.13*stringDecay)*sin(3*ph)+.06*sin(5*ph);
          else value=.62*sin(ph)+.27*sin(2*ph)+.27*stringDecay*sin(4.005*ph)+.13*stringDecay*sin(6*ph);
          if(technique==='pluck')value=(value+.24*Math.exp(-32*t)*sin(7*ph))*Math.exp(-3.2*pos);
          else if(technique==='muted')value*=Math.exp(-5.8*pos);
          else value*=Math.min(1,t/(p.id==='ambient'?.18:.015))*Math.exp(-.8*pos);
        }
        if(family==='drums'){
          if(instrument==='analog')value=Math.tanh(value*1.8)*.8;
          if(instrument==='room')value*=.84+.16*Math.cos(31*t);
          if(technique==='damp')value*=Math.exp(-4*pos);
          if(technique==='brush'&&ev.voice==='kick')value*=.64;
        }
        const gate=Math.min(1,j/(rate*.003),(samples-j)/(rate*.012));
        out[(start+j)%out.length]+=value*gate*ev.amp;
      }
    }
    return out;
  }
  function audible(states,i){
    const s=states[i];
    return !s.muted&&s.level>0&&(!states.some(t=>t.solo)||s.solo);
  }
  function mix(tracks,states){
    const pcm=new Float32Array(tracks[0].length);
    tracks.forEach((t,i)=>{if(audible(states,i))for(let j=0;j<t.length;j++)pcm[j]+=t[j]*states[i].level;});
    for(let j=0;j<pcm.length;j++)pcm[j]=Math.tanh(pcm[j]*1.3);
    return pcm;
  }
  function prompt(p,states){
    const parts=p.tracks.flatMap((t,i)=>{
      const s=states[i];
      if(!audible(states,i))return [];
      let part=t.options[s.variant][1];
      if(p.guide&&i===4)part+=', '+['a syncopated pickup','a downbeat hook','a spacious descending entrance'][p.pattern]+', rising in the second half and settling on a held chord tone';
      const palette=palettes[role(p,i)];
      if(palette){
        const {instrument,technique}=settingsFor(p,i,s);
        part=palette.techniques[technique][1]+' '+palette.instruments[instrument][1]+' playing '+part;
      }
      return [(s.level<.45?'subtle ':'')+part];
    });
    if(!parts.length)return '';
    const pitched=p.tracks.some((_,i)=>audible(states,i)&&role(p,i)!=='drums');
    const harmony=pitched?' Chords by bar: '+progression(p).map(d=>chordLabel(p,d).name).join(' | ')+'.':'';
    let arrangement='';
    if(p.guide){
      if(p.groove==='rock'&&audible(states,3))arrangement+=' Bring the guitar in at bar five.';
      if((p.lift??1)>0&&(audible(states,0)||audible(states,3)))arrangement+=' Build a '+(p.lift===2?'dense':'fuller')+' second half over bars five to eight.';
    }
    return 'Instrumental '+(p.genre||p.name).toLowerCase()+', '+p.bpm+' BPM, '+p.beats+'/4 time, '+p.key+'. An eight-bar loop with '+parts.join(', ')+'.'+harmony+arrangement+' No vocals.';
  }
  function wav(pcm){
    const buffer=new ArrayBuffer(44+pcm.length*2), d=new DataView(buffer);
    const tag=(at,s)=>[...s].forEach((c,i)=>d.setUint8(at+i,c.charCodeAt(0)));
    tag(0,'RIFF');d.setUint32(4,buffer.byteLength-8,true);tag(8,'WAVE');tag(12,'fmt ');
    d.setUint32(16,16,true);d.setUint16(20,1,true);d.setUint16(22,1,true);
    d.setUint32(24,rate,true);d.setUint32(28,rate*2,true);d.setUint16(32,2,true);d.setUint16(34,16,true);
    tag(36,'data');d.setUint32(40,pcm.length*2,true);
    pcm.forEach((x,i)=>d.setInt16(44+i*2,Math.round(x*(x<0?32768:32767)),true));
    return buffer;
  }
  return {forms,progression,usesSevenths,chordLabel,role,palettes,settingsFor,audible,tonics,instruments,techniques,bassSettings,presets,score,renderTrack,mix,prompt,wav,rate};
})();
if(typeof module!=='undefined')module.exports=BeatEngine;
