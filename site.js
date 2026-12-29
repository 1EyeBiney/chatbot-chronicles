function get(k,d=''){try{return localStorage.getItem('cc.'+k)??d}catch{return d}}
function put(k,v){try{localStorage.setItem('cc.'+k,v)}catch{}}
function display(){
 document.documentElement.dataset.theme=get('colors','night')
 document.documentElement.style.fontSize=get('size','100%')
}
display()
for(const k of ['colors','size']){
 const el=document.getElementById(k)
 if(el){el.value=get(k,el.value);el.onchange=()=>{put(k,el.value);display()}}
}
const $=id=>document.getElementById(id),base=document.body.dataset.prefix,items=window.episodes
const folder=i=>base+'episodes/'+items[i].key+'/'
const time=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0')
const label=i=>items[i].short+' · '+items[i].title
const local=!!window.localMovies
const idx=local?Math.max(0,items.findIndex(e=>e.key===location.hash.slice(1))):Number(document.body.dataset.index)
const saved=items.findIndex(e=>e.key===get('last'))
function showResume(){
 const saved=items.findIndex(e=>e.key===get('last'))
 $('resume').replaceChildren()
 if($('resume')&&saved>=0&&+get(items[saved].key)>3){
 const a=document.createElement('a')
 a.className='button';a.href=base+'episodes/season-'+items[saved].short[0]+'/index.html?episode='+items[saved].key
 a.textContent=(get('format','video')==='audio'?'Continue listening':'Continue watching')+' · '+label(saved)+' at '+time(+get(items[saved].key))
 $('resume').append(a)
 }
}
if($('resume')){
 showResume()
 window.addEventListener('pageshow',showResume)
 window.addEventListener('storage',showResume)
}
if($('q')){
 const script=document.createElement('script');script.src=base+'search-index.js'
 const ready=new Promise((ok,no)=>{script.onload=ok;script.onerror=no})
 document.head.append(script)
 $('q').form.onsubmit=async ev=>{
  ev.preventDefault();const query=$('q').value.toLocaleLowerCase().trim();$('results').replaceChildren()
  if(!query){$('count').textContent='Enter a phrase to search.';return}
  try{await ready}catch{$('count').textContent='Search is unavailable. Open an episode transcript below.';return}
  let n=0
  window.sections.forEach((sections,i)=>sections.forEach(([stamp,heading,body],j)=>{
   const source=body.replace(/\s+/g,' '),pos=source.toLocaleLowerCase().indexOf(query)
   if(pos<0&&!(heading+' '+items[i].title).toLocaleLowerCase().includes(query))return
   const li=document.createElement('li'),a=document.createElement('a')
   a.href=folder(i)+'transcript.html#part'+j;a.textContent=label(i)+' · '+stamp+' · '+heading
   li.append(a,document.createElement('br'),(pos>60?'…':'')+source.slice(Math.max(0,pos-60),Math.max(0,pos)+105)+'…')
   $('results').append(li);n++
  }))
  $('count').textContent=n+' matching chapter'+(n===1?'':'s')+'.'
 }
}
if(idx>=0){
 let current=idx,media=document.querySelector('audio,video'),youtube=null,lastSave=-1,started=false
 const controls=$('controls')
 controls.innerHTML='<p><strong id="now"></strong></p><div class="actions"><button id="play" class="primary">Play</button><button id="continue" hidden></button><button id="restart">Start over</button><button id="rewind">Back 15 seconds</button><button id="forward">Forward 15 seconds</button><label>Speed <select id="speed">'+[.75,1,1.25,1.5,1.75,2].map(n=>'<option>'+n+'×</option>').join('')+'</select></label></div><p id="notice" role="status"></p><fieldset><legend>Playback preferences</legend><label><input type="checkbox" id="intro">Skip opening music</label><label><input type="checkbox" id="outro">Skip closing music</label><label><input type="checkbox" id="auto">Play next episode automatically</label><p id="hint"></p><button id="once" disabled>Skip current theme</button></fieldset>'
 const tell=s=>$('notice').textContent=s
 function update(){
  const e=items[current],r=e.ranges
  $('now').textContent=label(current)
  if(current!==idx){const a=document.createElement('a');a.href=folder(current)+'index.html#read';a.textContent='Open this episode’s transcript';a.target='_blank';a.rel='noopener';$('now').append(' · ',a)}
  media.setAttribute('aria-label',e.title)
  if(local){
   $('back').href=folder(current)+'index.html'
   document.title=e.title+' · Local video'
   media.src=localMovies[current]
   media.querySelector('track')?.remove()
   if(window.subtitles){
    const tr=document.createElement('track');tr.kind='captions';tr.label='English';tr.srclang='en';tr.default=true
    tr.src=URL.createObjectURL(new Blob([subtitles[current]],{type:'text/vtt'}));media.append(tr)
   }
  }else{
   if(current!==idx)media.src=folder(current)+e.key+'.mp3'
   $('download').href=folder(current)+e.key+'.mp3';$('download').textContent='Download MP3 · '+e.title
  }
  $('hint').textContent='Opening '+time(r[0])+' to '+time(r[1])+'. Closing '+time(r[2])+' to '+time(r[3])+'. '+(current===0?'The Prolog has an extended closing song. ':current===11?'This closing is instrumental. ':'')+'Scenes before and after the music stay in.'
  const pos=Number(get(e.key))
  $('continue').hidden=!(pos>3)
  $('continue').textContent='Resume at '+time(pos)
  $('continue').onclick=()=>{media.currentTime=pos;start()}
  lastSave=-1;started=false;$('once').disabled=true
  playLabel()
 }
 function playLabel(){
  $('play').textContent=media.paused?'Play':'Pause'
  $('play').setAttribute('aria-label',$('play').textContent+' '+items[current].title)
 }
 function start(){media.play().catch(()=>tell('Press Play to start '+label(current)+'.'))}
 function jump(delta){if(Number.isFinite(media.duration))media.currentTime=Math.min(media.duration,Math.max(0,media.currentTime+delta))}
 function save(){
  const pos=Math.floor(media.currentTime)
  if(started&&!media.ended&&pos!==lastSave&&Number.isFinite(media.duration)){
   put(items[current].key,pos);lastSave=pos
   if(pos>3)put('last',items[current].key)
  }
 }
 function skip(t,i,seek,manual=false){
  const r=items[i].ranges
  const key=t>=r[0]&&t<r[1]?'intro':t>=r[2]&&t<r[3]?'outro':''
  if(!key)return false
  if(manual||$(key).checked){
   const end=r[key==='intro'?1:3]
   seek(end);tell((key==='intro'?'Opening':'Closing')+' music skipped. '+time(end)+'.');return false
  }
  return true
 }
 function tick(){
  const t=media.currentTime
  const active=skip(t,current,end=>media.currentTime=end)
  if(active&&$('once').disabled)tell('Theme music. Skip current theme is available.')
  if(!active&&!$('once').disabled&&$('notice').textContent.startsWith('Theme music'))tell('')
  $('once').disabled=!active
  
 }
 for(const k of ['intro','outro','auto']){
  $(k).checked=get(k)==='true'
  $(k).onchange=()=>{put(k,$(k).checked);if(!media.paused)tick()}
 }
 $('speed').value=get('speed','1×')
 function speed(){media.playbackRate=parseFloat($('speed').value)}
 $('speed').onchange=()=>{put('speed',$('speed').value);speed()}
 $('once').onclick=()=>{skip(media.currentTime,current,end=>media.currentTime=end,true);$('play').focus()}
 $('play').onclick=()=>media.paused?start():media.pause()
 $('restart').onclick=()=>{media.currentTime=0;start()}
 $('rewind').onclick=()=>jump(-15);$('forward').onclick=()=>jump(15)
 media.onloadedmetadata=speed
 media.onplay=()=>{started=true;youtube?.pauseVideo?.();playLabel();$('continue').hidden=true;tell('Playing '+label(current));tick()}
 media.onpause=()=>{playLabel();save()}
 media.ontimeupdate=()=>{if(!media.paused){tick();save()}}
 media.onended=()=>{started=false;
  put(items[current].key,0);playLabel()
  if($('auto').checked&&current+1<items.length){current++;update();start()}
  else tell('Finished '+label(current)+'.')
 }
 window.addEventListener('pagehide',save)
 media.onerror=()=>tell('The media could not be loaded. Check that the file is available.')
 update()
}
