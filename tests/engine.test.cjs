const {test}=require('node:test');
const assert=require('node:assert/strict');
const e=require('../engine.js');
for(const p of e.presets){
  test(p.name+' — eight bars and matching exports',()=>{
    const states=p.tracks.map(()=>({variant:0,level:1,muted:false}));
    const tracks=p.tracks.map((_,i)=>e.renderTrack(p,i,0));
    for(const [i,t] of p.tracks.entries()){
      assert.ok(tracks[i].some(v=>v!==0));
      assert.notDeepEqual(e.renderTrack(p,i,1),tracks[i]);
      states[i].variant=1;
      assert.ok(e.prompt(p,states).includes(t.options[1][1]));
      states[i].muted=true;
      assert.ok(!e.prompt(p,states).includes(t.options[1][1]));
    }
    const silent=e.mix(tracks,states);
    assert.ok(silent.every(x=>x===0));
    states[0].muted=false;
    const pcm=e.mix(tracks,states);
    assert.ok(pcm.some(x=>x!==0));
    assert.ok(pcm.every(x=>Number.isFinite(x)&&Math.abs(x)<=1));
    assert.equal(pcm.length,Math.round(8*p.beats*60/p.bpm*e.rate));
    const wav=new DataView(e.wav(pcm));
    assert.equal(wav.getUint32(24,true),e.rate);
    assert.equal(wav.getUint32(40,true),pcm.length*2);
    assert.equal(wav.byteLength,44+pcm.length*2);
  });
}
for(const p of e.presets){
  test(p.name+' — tempo, transposition, modes and bass voicing',()=>{
    const tuned={...p,bpm:120,key:'F major'};
    const minor={...tuned,key:'F minor'};
    const raised={...tuned,key:'F# major'};
    for(let i=0;i<3;i++){
      for(const v of [0,1]){
        const a=e.score(tuned,i,v), b=e.score(raised,i,v);
        const pitched=p.id==='ambient'||i!==0;
        a.forEach((event,k)=>{
          assert.equal((b[k].note-event.note+12)%12,pitched?1:0);
          assert.equal(b[k].beat,event.beat);
          if(pitched)assert.ok([0,2,4,5,7,9,11].includes((event.note-5+120)%12));
        });
      }
    }
    assert.notDeepEqual(e.score(tuned,p.id==='ambient'?0:2,0),e.score(minor,p.id==='ambient'?0:2,0));
    const bass=e.renderTrack(tuned,1,0,{instrument:'electric',technique:'muted'});
    assert.equal(bass.length,8*p.beats*.5*e.rate);
    for(const settings of [{instrument:'sub',technique:'muted'},{instrument:'electric',technique:'sustain'}]){
      assert.notDeepEqual(bass,e.renderTrack(tuned,1,0,settings));
    }
    const states=p.tracks.map(()=>({variant:0,level:1,muted:false}));
    Object.assign(states[1],{instrument:'electric',technique:'muted'});
    assert.match(e.prompt(tuned,states),/120 BPM.*F major.*muted.*electric bass/);
  });
}
test('editable harmony, independent guitars, and shared solo routing',()=>{
  const p={...e.presets[0],key:'C major',progression:[1,4,0,0,3,4,0,0],sevenths:true};
  assert.equal(e.chordLabel(p,1).name,'Dm7');
  assert.equal(e.chordLabel(p,4).name,'G7');
  const changed={...p,progression:[0,...p.progression.slice(1)]};
  for(const i of [1,2,3])assert.notDeepEqual(e.score(p,i,0),e.score(changed,i,0));
  assert.deepEqual(e.score(p,0,0),e.score(changed,0,0));
  const states=p.tracks.map(()=>({variant:0,level:1,solo:false,muted:false}));
  states[3].solo=true;
  const result=e.prompt(p,states);
  assert.match(result,/guitar/);assert.match(result,/Dm7.*G7/);assert.doesNotMatch(result,/snare/);
  const stems=states.map((s,i)=>Float32Array.of(i/10));
  assert.ok(Math.abs(e.mix(stems,states)[0]-Math.tanh(.3*1.3))<1e-6);
  states[3].solo=false;states[0].solo=true;
  assert.doesNotMatch(e.prompt(p,states),/Dm7|guitar/);
});
test('keys, drums and guitar each change timbre and articulation on the same score',()=>{
  const p={...e.presets[0],bpm:180};
  for(const i of [0,2,3]){
    const settings=e.settingsFor(p,i);
    const palette=e.palettes[e.role(p,i)];
    const baseline=e.renderTrack(p,i,0,settings);
    for(const [property,options] of [['instrument',palette.instruments],['technique',palette.techniques]]){
      for(const value of Object.keys(options)){
        if(value===settings[property])continue;
        const modified={...settings,[property]:value};
        assert.notDeepEqual(e.renderTrack(p,i,0,modified),baseline);
        const states=p.tracks.map(()=>({variant:0,level:1}));
        states[i]={...states[i],...modified,solo:true};
        assert.ok(e.prompt(p,states).includes(options[value][1]));
      }
    }
  }
});
for(const r of require('../recommendations.js')){
  test(r.name+' — intro, hook and export',()=>{
    const p={...r,guide:true,beats:4,tracks:e.presets[0].tracks,lift:0};
    const states=r.sounds.map(([instrument,technique])=>({instrument,technique,variant:0,level:.8}));
    const quiet=e.score(p,0,0);
    const louder={...p,lift:2};
    const full=e.score(louder,0,0);
    assert.deepEqual(quiet.filter(x=>x.beat<16),full.filter(x=>x.beat<16));
    assert.ok(full.length>quiet.length);
    if(p.id==='lift')assert.ok(e.score(p,3,0).every(x=>x.beat>=16));
    assert.match(e.prompt(louder,states),/dense second half/);
    for(let i=0;i<states.length;i++){
      const stem=e.renderTrack(louder,i,0,states[i]);
      assert.ok(stem.every(Number.isFinite)&&stem.some(x=>Math.abs(x)>.01));
    }
  });
}
test('each collection has three distinct lead entrances and a resolving phrase',()=>{
  const recipes=require('../recommendations.js');
  const groups=Map.groupBy(recipes,r=>r.collection);
  assert.equal(new Set(recipes.map(r=>r.country)).size,4);
  for(const variants of groups.values()){
    assert.equal(variants.length,3);
    const openings=new Set();
    for(const r of variants){
      const p={...r,guide:true,beats:4,tracks:[...e.presets[0].tracks,{options:[['훅','melodic motif']]}]};
      const notes=e.score(p,4,0);
      openings.add(notes.find(n=>n.beat<4).beat);
      assert.ok(new Set(notes.map(n=>n.note)).size>=4);
      assert.ok(notes.at(-1).len>1.5);
      assert.notDeepEqual(e.score(p,4,1),notes);
      const states=r.sounds.map(([instrument,technique])=>({instrument,technique,variant:0,level:.85}));
      assert.match(e.prompt(p,states),/melodic motif/);
      states[4].muted=true;assert.doesNotMatch(e.prompt(p,states),/melodic motif/);
    }
    assert.equal(openings.size,3);
  }
});
