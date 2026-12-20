const test=require('node:test'),assert=require('node:assert/strict'),m=require('../midi.js');
test('edit note while preserving tempo, controller, running status notes, and last tick',()=>{
 const events=[0,255,81,3,7,161,32,0,176,64,127,0,144,60,90,10,62,86,10,128,60,0,10,62,0,0,255,47,0];
 const bytes=Uint8Array.from([77,84,104,100,0,0,0,6,0,0,0,1,1,224,77,84,114,107,0,0,0,events.length,...events]);
 const f=m.read(bytes),n=f.tracks[0].notes[0];n.on.data[0]=n.off.data[0]=67;n.off.tick=60;
 const edited=m.read(m.write(f)).tracks[0];
 assert.deepEqual(edited.notes.map(n=>[n.on.data[0],n.off.tick]),[[67,60],[62,30]]);
 assert.equal(edited.events.at(-1).tick,60);assert.equal(edited.events[1].status,176);
 assert.deepEqual([...edited.events[0].data],[81,3,7,161,32]);
});
