'use strict';
const GenreArt=(()=>{
 // 장르별 사진 한 장에 대표 장면(왼쪽 위)과 세부 장면 세 개를 담는다.
 const scenes={
   ballad:['piano-ballad','folk-ballad','soul-ballad'],
   dance:['disco-pop','synth-pop','uk-garage'],
   hiphop:['boom-bap','trap','guitar-rap'],
   rnb:['neo-soul','alt-rnb','swing-rnb'],
   indie:['indie-band','dream-pop','indie-folk'],
   rock:['alt-rock','pop-punk','post-rock']
 };
 return function image(item){
   const genre=item.genreId||item.id;
   const panel=item.genreId?scenes[genre]?.indexOf(item.id)+1:0;
   const d=document.createElement('i');
   d.className='art art-'+(item.genreId?'sub':'genre');
   d.setAttribute('aria-hidden','true');
   if(!scenes[genre]||(item.genreId&&!panel)){
     d.innerHTML=LpCover.svg({title:item.name},{small:true});
     return d;
   }
   d.style.backgroundImage=`url("img/genres/${genre}.jpg")`;
   d.style.backgroundPosition=['left top','right top','left bottom','right bottom'][panel];
   return d;
 };
})();
