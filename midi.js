// Keep all SMF track events, including tempo maps, controllers and SysEx.
const MidiEditor=(()=>{
 function read(bytes){
  const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);let at=0,end=bytes.length;
  const byte=()=>{if(at>=end)throw Error('MIDI 데이터가 잘렸습니다.');return bytes[at++];};
  const text=()=>String.fromCharCode(byte(),byte(),byte(),byte());
  const size=()=>{const n=v.getUint32(at);at+=4;return n;};
  function vlq(){let n=0;for(let i=0;i<4;i++){const b=byte();n=n*128+(b&127);if(b<128)return n;}throw Error('잘못된 MIDI 시간 값입니다.');}
  if(text()!=='MThd'||size()!==6)throw Error('표준 MIDI 파일을 선택하세요.');
  const format=v.getUint16(at),count=v.getUint16(at+2),division=v.getUint16(at+4);at+=6;
  if(format>1||!division||division&32768)throw Error('박 단위 형식의 MIDI 0·1 파일을 지원합니다.');
  const header=bytes.slice(0,at),tracks=[];
  for(let i=0;i<count;i++){
    end=bytes.length;if(text()!=='MTrk')throw Error('MIDI 트랙을 읽을 수 없습니다.');
    const length=size();end=at+length;if(end>bytes.length)throw Error('MIDI 트랙이 잘렸습니다.');
    let tick=0,running=0,name='트랙 '+(i+1);const events=[],notes=[],pending=new Map();
    while(at<end){
      tick+=vlq();let status=bytes[at];
      if(status>=128){byte();running=status<240?status:0;}else status=running;
      if(!status)throw Error('잘못된 MIDI 상태입니다.');
      const high=status>>4;let data;
      if(status===255||status===240||status===247){
        const from=at,type=status===255?byte():-1,n=vlq();
        if(n>end-at)throw Error('잘못된 MIDI 이벤트 길이입니다.');
        if(type===3)name=new TextDecoder().decode(bytes.subarray(at,at+n))||name;
        at+=n;data=bytes.slice(from,at);
      }else if(high>=8&&high<=14){data=[byte()];if(high!==12&&high!==13)data.push(byte());}
      else throw Error('지원하지 않는 MIDI 이벤트입니다.');
      const event={tick,status,data,index:events.length};events.push(event);
      const key=(status&15)*128+data[0];
      if(high===9&&data[1]>0){if(!pending.has(key))pending.set(key,[]);pending.get(key).push(event);}
      if(high===8||(high===9&&!data[1])){const on=pending.get(key)?.shift();if(on)notes.push({on,off:event});}
    }
    notes.sort((a,b)=>a.on.tick-b.on.tick);tracks.push({name,events,notes});
  }
  return {header,division,tracks};
 }
 function encode(n){if(!Number.isSafeInteger(n)||n<0||n>0xfffffff)throw Error('MIDI 시간 범위를 벗어났습니다.');const out=[n%128];while((n=Math.floor(n/128)))out.unshift(128+n%128);return out;}
 function write(file){
  const bytes=Array.from(file.header);
  for(const t of file.tracks){
   const isEnd=e=>e.status===255&&e.data[0]===47;
   const events=t.events.filter(e=>!isEnd(e)).sort((a,b)=>a.tick-b.tick||a.index-b.index);
   let last=0;const body=[];
   for(const e of events){body.push(...encode(e.tick-last),e.status);for(const b of e.data)body.push(b);last=e.tick;}
   const originalEnd=t.events.find(isEnd)?.tick||0;
   body.push(...encode(Math.max(0,originalEnd-last)),255,47,0);
   const n=body.length;bytes.push(77,84,114,107,n>>>24,n>>>16&255,n>>>8&255,n&255);for(const b of body)bytes.push(b);
  }
  return Uint8Array.from(bytes);
 }
 return {read,write};
})();
if(typeof module!=='undefined')module.exports=MidiEditor;
