(async function(){
 const preview=location.protocol==='file:'
 function script(url){
  return new Promise((resolve,reject)=>{
   const el=document.createElement('script')
   el.src=url;el.onload=resolve;el.onerror=reject;document.head.append(el)
  })
 }
 if(preview){
  $('videoName').textContent='Watch illustrated video (local MP4 preview)'
  await Promise.allSettled(['movie-paths','local-captions'].map(n=>script('../../../Production Tools/'+n+'.js')))
 }
 const season=document.body.dataset.season,params=new URLSearchParams(location.search)
 const belongs=i=>items[i]?.short[0]===season
 const requested=items.findIndex(e=>e.key===params.get('episode'))
 let i=belongs(requested)?requested:belongs(saved)&&+get(items[saved].key)>3?saved:items.findIndex((_,j)=>belongs(j))
 let mode=get('format','video'),player,api,version=0,ready=false,want=false,started=false,position=0,chapter=-1,trackURL
 let waiting,failed=false,buffering=false
 const episode=()=>items[i],parts=()=>window.chapters[episode().key]
 const available=()=>preview?!!window.previewPaths?.[i]:/^[\w-]{11}$/.test(window.videoIds?.[episode().key]||'')
 const embedded=()=>mode==='video'&&!preview
 const say=msg=>{if($('notice').textContent!==msg)$('notice').textContent=msg}
 const clock=()=>time(position)+' of '+episode().duration+' · Chapter '+(chapter+1)+' · '+parts()[chapter][1]
 function render(){
  const c=Math.max(0,parts().findLastIndex(([start])=>start<=position+.001))
  if(c!==chapter){
   chapter=c
   if(document.activeElement!==$('chapter'))$('chapter').value=c
   $('text').href=folder(i)+'transcript.html#part'+c
  }
  const external=$('external')
  if(external)external.href='https://www.youtube.com/watch?v='+videoIds[episode().key]+'&t='+Math.floor(position)+'s'
  $('clock').textContent=clock()
  const buttonText=want?'Pause':position>3?'Resume at '+time(position):'Play'
  if($('play').textContent!==buttonText)$('play').textContent=buttonText
 }
 function remember(){
  if(!started)return
  put(episode().key,position.toFixed(2));put('last',episode().key)
 }
 function sample(){
  if(ready&&started&&want&&!buffering){
   const t=embedded()?player.getCurrentTime():player.currentTime
   if(Number.isFinite(t))position=t
  }
 }
 function bufferingVideo(){
  if(buffering)return
  buffering=true
  waiting=setTimeout(()=>{
   if(buffering&&want)say('Waiting for YouTube at '+time(position)+'. You can switch to MP3 or open YouTube at this point.')
  },6000)
 }
 function seek(t){
  const [m,s]=episode().duration.split(':').map(Number)
  position=Math.max(0,Math.min(t,60*m+s-.1))
  if(ready){
   if(embedded()){
    if(!started&&!want)player.cueVideoById({videoId:videoIds[episode().key],startSeconds:position})
    else {if(want)bufferingVideo();player.seekTo(position,true)}
   }
   else player.currentTime=position
  }
  render();remember()
 }
 function skip(manual=false){
  const r=episode().ranges
  const k=position>=r[0]&&position<r[1]?0:position>=r[2]&&position<r[3]?2:-1
  if(k<0){if(manual)say('No theme music at this point.');return}
  if(manual||$(k?'outro':'intro').checked){
   seek(r[k+1]);say((k?'Closing':'Opening')+' music skipped. '+time(position))
  }
 }
 function speed(){
  if(!ready)return
  const rate=+$('speed').value
  if(embedded())player.setPlaybackRate(rate)
  else player.playbackRate=rate
 }
 function state(playing){
  want=playing
  if(playing)started=true
  render()
 }
 function blocked(){
  state(false);say('Press Play to continue '+label(i)+'.')
 }
 function play(){
  if(failed){load(position,true);return}
  want=true;render()
  if(!ready)return
  skip()
  if(embedded())player.playVideo()
  else{
   const v=version
   player.play().catch(()=>{if(v===version&&want)blocked()})
  }
 }
 function toggle(){
  if(!want){play();return}
  sample();remember()
  if(ready)embedded()?player.pauseVideo():player.pause()
  state(false)
 }
 function finish(){
  started=false;position=0;state(false);put(episode().key,0)
  if($('auto').checked&&items[i+1])choose(i+1,true,true)
  else say('Finished '+label(i)+'.')
 }
 function load(t,run){
  clearTimeout(waiting);failed=false;buffering=false
  version++
  const live=version
  ready=false;started=false;want=run;position=t;chapter=-1
  if(player?.destroy)player.destroy()
  else player?.pause()
  player=null
  if(trackURL)URL.revokeObjectURL(trackURL)
  $('stage').replaceChildren()
  $('visual').disabled=!available()
  if(!preview)$('videoName').textContent='Watch on YouTube'
  if(!available())mode='audio'
  $(mode==='video'?'visual':'sound').checked=true
  const e=episode(),r=e.ranges
  $('now').textContent=label(i)
  $('details').href=folder(i)+'index.html'
  $('prevEp').disabled=!items[i-1];$('nextEp').disabled=!items[i+1]
  $('hint').textContent='Opening '+time(r[0])+' to '+time(r[1])+'. Closing '+time(r[2])+' to '+time(r[3])+'.'
  $('chapter').replaceChildren(...parts().map(([t,title],j)=>new Option((j+1)+'. '+title+' · '+time(t),j)))
  for(const b of document.querySelectorAll('[data-pick]'))b.setAttribute('aria-current',String(+b.dataset.pick===i))
  render()
  say(label(i)+' · '+(mode==='audio'?'Audio':'Video')+' · '+time(t)+(!available()?'. Video unavailable here.':''))
  const valid=fn=>(...args)=>{if(live===version)fn(...args)}
  const fail=valid(error=>{
   failed=true;clearTimeout(waiting);buffering=false
   state(false)
   say(embedded()?'YouTube playback failed. Choose MP3 to continue at '+time(position)+' or use the Watch on YouTube link.':'Playback unavailable. Try the other format or download the MP3.')
   if(error?.data)console.warn('YouTube player error',error.data)
  })
  const begin=valid(()=>{
   ready=true;speed()
   if(position>0&&!embedded())player.currentTime=position
   if(want)play()
  })
  if(!embedded()){
   const p=player=document.createElement(mode)
   p.controls=true;p.preload='metadata';p.setAttribute('aria-label',e.title)
   p.src=mode==='video'?previewPaths[i]:folder(i)+e.key+'.mp3'
   if(mode==='video'&&window.subtitles){
    const tr=document.createElement('track')
    tr.kind='captions';tr.srclang='en';tr.label='English';tr.default=true
    tr.src=trackURL=URL.createObjectURL(new Blob([subtitles[i]],{type:'text/vtt'}));p.append(tr)
   }
   p.onseeked=valid(()=>{if(!want){position=p.currentTime;render();remember()}})
   p.onloadedmetadata=begin;p.onplay=valid(()=>state(true));p.onpause=valid(()=>state(false))
   p.onended=valid(finish);p.onerror=fail
   $('stage').append(p)
  }else{
   const id=videoIds[e.key],link=document.createElement('a'),slot=document.createElement('div')
   link.id='external';link.href='https://www.youtube.com/watch?v='+id+'&t='+Math.floor(position)+'s';link.textContent='Watch on YouTube from here';link.setAttribute('aria-label','Watch on YouTube from here · '+e.title)
   $('stage').append(slot,link)
   setTimeout(valid(()=>{if(!ready&&!failed)say('YouTube is taking longer than expected. Try the MP3 option or the Watch on YouTube link.')}),15000)
   api??=new Promise((resolve,reject)=>{
    window.onYouTubeIframeAPIReady=resolve
    script('https://www.youtube.com/iframe_api').catch(err=>{api=null;reject(err)})
   })
   api.then(valid(()=>{
    player=new YT.Player(slot,{host:'https://www.youtube-nocookie.com',videoId:id,playerVars:{origin:location.origin,playsinline:1,cc_lang_pref:'en',start:Math.floor(position)},events:{
     onReady:valid(()=>{player.getIframe().title=e.title+' · Chatbot Chronicles'
      if(position>0)player.cueVideoById({videoId:id,startSeconds:position})
      begin()}),
     onStateChange:valid(({data})=>{
      if(data===3){bufferingVideo();return}
      clearTimeout(waiting);buffering=false
      if(data===1){
       if($('notice').textContent.startsWith('Waiting for YouTube')||$('notice').textContent.startsWith('YouTube is taking'))say('Playing '+label(i))
       state(true);speed()
      }
      if(data===2)state(false)
      if(data===0)finish()
     }),onError:fail,onAutoplayBlocked:valid(blocked)
    }})
   })).catch(fail)
  }
 }
 function choose(j,run,fromStart=false){
  if(!items[j])return
  remember()
  if(!belongs(j)){
   const href='../season-'+items[j].short[0]+'/index.html?episode='+items[j].key
   if(run)try{sessionStorage.setItem('cc.advance',items[j].key)}catch{}
   location.assign(href);return
  }
  i=j
  try{history.replaceState(null,'','?episode='+episode().key)}catch{}
  load(fromStart?0:+get(episode().key),run)
 }
 for(const el of [$('visual'),$('sound')])el.onchange=()=>{
  sample();remember();mode=el.value;put('format',mode);load(position,want)
 }
 for(const k of ['intro','outro','auto']){
  $(k).checked=get(k)==='true'
  $(k).onchange=()=>put(k,$(k).checked)
 }
 $('speed').value=String(parseFloat(get('speed','1')))
 $('speed').onchange=()=>{put('speed',$('speed').value+'×');speed()}
 $('play').onclick=toggle
 $('restart').onclick=()=>{seek(0);play()}
 $('once').onclick=()=>skip(true)
 $('rewind').onclick=()=>{seek(position-15);say(clock())}
 $('forward').onclick=()=>{seek(position+15);say(clock())}
 function jump(n){
  if(!parts()[n]){say(n<0?'First chapter.':'Last chapter.');return}
  seek(parts()[n][0]);$('chapter').value=n;say(clock())
 }
 $('go').onclick=()=>jump(+$('chapter').value)
 $('prevCh').onclick=()=>jump(chapter-1)
 $('nextCh').onclick=()=>jump(chapter+1)
 $('prevEp').onclick=()=>choose(i-1,want)
 $('nextEp').onclick=()=>choose(i+1,want)
 for(const b of document.querySelectorAll('[data-pick]'))b.onclick=()=>{choose(+b.dataset.pick,true);$('now').focus()}
 const shortcuts={p:'play',j:'rewind',l:'forward',b:'prevCh',n:'nextCh',s:'once'}
 for(const [key,id] of Object.entries(shortcuts))$(id).setAttribute('aria-keyshortcuts','Alt+Shift+'+key.toUpperCase())
 document.addEventListener('keydown',ev=>{
  if(!ev.altKey||!ev.shiftKey||ev.ctrlKey||ev.metaKey||ev.repeat)return
  const k=ev.key.toLowerCase()
  if(k==='t'||Object.hasOwn(shortcuts,k)){
   ev.preventDefault()
   if(k==='t')say(clock())
   else $(shortcuts[k]).click()
  }
 })
 setInterval(()=>{
  if(ready&&started&&want&&!buffering){
   sample()
   if(want)skip()
   if($('clock').textContent!==clock())render()
   remember()
  }
 },250)
 window.addEventListener('pagehide',()=>{sample();remember()})
 let advance=false
 try{advance=sessionStorage.getItem('cc.advance')===episode().key;sessionStorage.removeItem('cc.advance')}catch{}
 const start=params.has('chapter')?parts()[+params.get('chapter')]?.[0]:undefined
 load(advance?0:start??+get(episode().key),advance)
})()
