// Original lyric scenes, paired with section-level arrangement and vocal direction.
const Songwriter=(()=>{
 const stories=[
 {name:'답장을 기다리다 마음을 거두는 밤',title:'Face Down',hook:'Face down',word:'down',
 v1:['The kettle clicks off twice before I pour','Your name lights up the glass beside the drawer','A picture of the street outside your place','I read a little weather in your face','I move the sugar bowl to hide the time','Then move it back to see if you are typing','You only said the rain was coming through','I heard an invitation in the blue'],
 chorus:['Face down','I turn the whole night over','Let the table hold the light','I can leave it there tonight'],
 v2:['At lunch I tell my sister I slept fine','She picks a little paper off the rind','We split an orange standing at the sink','For once I finish saying what I think','The phone goes off upstairs against the floor','My hands are full; I let it ring once more','There is a little sweetness on my sleeve','And nothing I have promised you this evening'],
 bridge:['I thought a silence had to be an answer','Maybe it is only room to breathe'],
 ending:'tonight'},
 {name:'막차를 놓친 두 사람이 가까워지는 순간',title:'One More Block',hook:'One more block',word:'more',
 v1:['The driver folds the mirror to his side','We miss the bus by half a traffic light','You draw a crooked map across my palm','A bakery, a bridge, your jacket on my arm','We take the road your little arrow missed','The rain collects like pennies on your wrist','I nearly ask how far we have to go','Then slow my shoes to match the ones below'],
 chorus:['One more block','Let the corner wait','The town can turn its clocks','We can take the long way'],
 v2:['The crossing starts its counting down in red','You ask about a book I never read','I make you laugh by guessing how it ends','Your shoulder meets my sleeve and stays again','We pass your street; you look the other way','The morning carts are rolling out their trays','I used to hate this stretch from here to home','Tonight it feels too short to walk alone'],
 bridge:['The first bus sighs awake across the square','We watch it go; we leave the timetable there'],
 ending:'way'},
 {name:'떠난 집을 다시 찾아가는 오후',title:'Spare Key',hook:'Spare key',word:'key',
 v1:['The paint has peeled around the number three','I try the brass that used to turn for me','A bicycle is leaning where we stood','Its handle leaves a crescent in the wood','I hear a spoon against a cup upstairs','A stranger shakes a blanket out for air','I had a speech prepared for coming back','It falls between the pavement and the mat'],
 chorus:['Spare key','You can rest inside my coat','Some rooms stay warm in me','Even when the door stays closed'],
 v2:['I cross the road to buy a loaf of rye','The woman weighs it twice and tells me why','Her father kept the old brass scales for years','She wipes the flour off the little gears','I take the heel and eat it on the train','The fields repeat themselves against the pane','My own front step catches the evening sun','I break the loaf and call for everyone'],
 bridge:['Not every lock remembers every hand','I think I finally understand'],
 ending:'closed'}];
 const otherScenes=[
  [
   ['I turn the charger round behind the chair','The cord is just too short to reach me there','You send a blurry dog outside a store','I catch myself enlarging the glass door','As if the glass could tell me who you’re with','As if a little square of light could give','An answer you had never meant to send','I let the picture shrink back down again'],
   ['I walk three blocks to post my brother’s keys','The corner shop is out of chamomile tea','I buy the mint you always said was strong','And take the parkway home the whole way long','The bench beside the court is warm and dry','I sit and let the second bus go by','For half an hour the world is mine to miss','A squeaky wheel, a whistle, nothing else']],
  [
   ['The last train folds its windows into black','You kick a flattened penny down the track','The baker lifts the shutter to his knees','And for a second all the street smells sweet','Your left shoe makes a whistle on the stone','I copy it and nearly lose my phone','You catch my wrist, then let your fingers stay','The ticket in my pocket curls away'],
   ['We reach the crossing where we ought to split','You press the button, neither one of us moves an inch','A taxi throws its yellow on your face','You ask if there’s a quieter kind of place','I know a square where pigeons sleep in pairs','A paper moon hangs halfway up the stairs','You start to tell me something, then you grin','I turn us down the longest street again']],
  [
   ['The blue front door is green in afternoon','A radio upstairs is out of tune','The landing smells of soap and tangerine','A height mark hides beneath the fresh coat’s sheen','I used to stand on tiptoe by that line','My father pressed my heels down every time','I touch the place my head would come to now','Then hear a baby stirring in the house'],
   ['The locksmith on the corner’s selling pears','Two wooden boxes on his old shop stairs','I buy the bruised one resting by his shoe','He wipes it with his sleeve the way you used to','I eat it slowly walking to the square','The juice runs down my wrist in cold clear air','Tonight I’ll plant the seeds beside my door','I think there’s room to grow a little more']]
 ];
 const genres={
 rap:['restrained guitar hip-hop',78,'a palm-muted minor-key electric guitar','deep moving bass and a dry, slightly swung kick-snare pocket','measured, almost-spoken lines behind the beat','low, narrow chest-voice hook','open the guitar into ringing chords'],
 dance:['buoyant dance pop',116,'clipped electric piano on the offbeats','syncopated electric bass and a crisp four-on-the-floor kit','short, percussive phrases with clean consonants','bright, syncopated hook with a held reply','double the bass pulse and open the hi-hat'],
 band:['melodic guitar-band pop',104,'clean picked guitar with audible string noise','fingerstyle bass and a small live drum kit','conversational lines just ahead of the snare','open sustained vowels over ringing chords','spread the guitar voicings and let the toms answer'],
 soul:['intimate contemporary R&B',84,'warm electric piano seventh chords','rounded bass and a sparse rim-click backbeat','unhurried, connected phrases with space after each image','restrained legato hook with a late entrance','widen the piano voicing and bring the bass up an octave']
 };
 function write(concept,storyIndex,voice,take=0){
 const s=stories[storyIndex],g=genres[concept.groove]||genres.band;
 const [genre,defaultBpm,instr,rhythm,verse,hook,surge]=g;
 const bpm=concept.drafts?.[0]?.[3]||defaultBpm;
 const color=concept.drafts?' '+concept.genre+' palette in '+concept.drafts[0][4]+'.':'';
 const scenes=take%2?otherScenes[storyIndex]:[s.v1,s.v2];
 const singer={male:'male mid-low chest voice with a slight grain',female:'female low alto with a warm, close chest resonance',light:'androgynous midrange voice with a light, clear edge'}[voice];
 const lift=take%2?'a moment of breath before the word':'a brief break in the tone on the word';
 const chorus=[...s.chorus,...(take%2?[s.chorus[0],s.chorus[2],s.chorus[3]]:[])];
 const section=(tag,lines)=>'['+tag+']\n'+lines.join('\n');
 return {title:s.title,styles:genre+color+', '+bpm+' BPM, 4/4. '+instr+' over '+rhythm+'. Close '+singer+'; '+verse+' into a '+hook+'. In the last chorus, '+surge+'. One resolving hit with a two-second decay.',
 lyrics:[section('Intro · 2 bars',[ '['+instr+' alone; no vocals.]']),section('Verse 1 · 16 bars · '+verse,scenes[0]),section('Chorus · 8 bars · '+hook,chorus),section('Verse 2 · 16 bars · closer, more pointed',scenes[1]),section('Bridge · 4 bars · drums fall away',s.bridge),section('Final chorus · 8 bars · '+surge,['['+lift+' “'+s.word+'” in the first line; recover immediately.]',...chorus]),'[End · land on “'+s.ending+'”; last band hit, let it ring, then silence.]'].join('\n\n'),
 human:'Use a '+singer+'. Tell the first verse to one person across a kitchen table. Keep the small physical details in focus; leave a breath where the thought changes. In verse two, give the verbs more weight and let the last line hang. Sing “'+s.hook+'” as a private decision the first time. In the final chorus, allow '+lift+' “'+s.word+'”. Return to a steady tone for “'+s.ending+'”. Let the instruments carry the peak. No ornamental runs or theatrical sobbing.'};
 }
 return {stories,write};
})();
