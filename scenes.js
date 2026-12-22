// Small illustrations share the same face, with a different prop for each scene.
function character(kind){
  const props={
    box:'<path fill="#ffcf88" d="M31 124h178v64l-89 18-89-18z"/><path fill="#ffe2ae" d="M31 124l-19 27 85 13 23-30 20 30 87-13-18-27z"/><path d="M120 134v71" fill="none"/>',
    idea:'<path fill="#fff" d="M57 135l114-9 19 60-126 12z"/><path d="M88 158l46-4m-42 20 26-2" fill="none"/><g class="pencil"><path fill="var(--sun)" d="M138 163l13-29 51-48 13 14-51 49z"/><path d="M151 134l13 15m18-44 13 14"/></g>',
    plane:'<g class="airmail"><path fill="white" d="M65 130l154-55-61 102-32-28-18 18 1-24z"/><path fill="#d3efff" d="M109 143l110-68-93 74-18 18z"/></g>',
    search:'<g class="glass"><path stroke-width="17" d="M182 123l36 37"/><circle cx="156" cy="93" r="42" fill="#fff" fill-opacity=".27" stroke-width="9"/><path stroke="white" fill="none" d="M131 87q2-11 15-15"/></g>',
    lost:'<path fill="#fffaf0" d="M39 112l52 16 57-16 53 16v73l-53-16-57 16-52-16z"/><path d="M91 128v73m57-89v73" fill="none" opacity=".42"/><path fill="none" stroke-dasharray="5 8" d="M55 170Q63 120 95 160T168 146"/><path fill="var(--pink)" d="M178 142q-24 28 0 35 24-7 0-35Z"/><circle cx="178" cy="165" r="3"/>',
    login:''
  }
  return `<svg class="scene ${kind}" aria-hidden="true" viewBox="0 0 240 220" stroke="var(--ink)" stroke-width="5" fill="var(--sky)" stroke-linecap="round" stroke-linejoin="round">
    <ellipse cx="120" cy="196" rx="87" ry="11" fill="var(--ink)" stroke="none" opacity=".1"/>
    ${kind==='box'?'<path fill="#ce8a54" d="M31 124l28-35h122l28 35-89 35z"/>':''}
    <g class="buddy">
      <path d="M45 112C45 13 195 13 195 112Q202 194 120 193T45 112Z"/>
      <g fill="white" stroke-width="4"><circle cx="92" cy="94" r="25"/><circle cx="148" cy="94" r="25"/></g>
      <g class="pupils" stroke="none" fill="var(--ink)">
        <circle cx="96" cy="96" r="13"/><circle cx="144" cy="96" r="13"/>
        <g fill="white"><circle cx="100" cy="91" r="4"/><circle cx="148" cy="91" r="4"/></g>
      </g>
      ${kind==='offline'||kind==='lost'?'<ellipse cx="120" cy="128" rx="6" ry="8" fill="white"/>':'<path d="M111 125q9 10 18 0" fill="none"/>'}
    </g>
    ${kind==='offline'?unplugged():props[kind]}
    ${kind==='idea'?'<g class="bulb" fill="var(--sun)"><path d="M190 62c0-14-12-15-12-29a22 22 0 0 1 44 0c0 14-12 15-12 29z"/><path d="M193 71h14M164 27l-8-4m74 24 7 4M168 49l-9 5" /></g>':''}
    ${kind==='lost'?'<path d="M196 42q1-23 22-15t-7 32v6m0 13v1" fill="none" stroke-width="8"/>':''}
    ${kind==='offline'?'':'<g class="paws"><path d="M52 133c-11-14 14-31 26-11 8 17-17 22-26 11Z"/><path d="M188 133c11-14-14-31-26-11-8 17 17 22 26 11Z"/></g>'}
  </svg>`
}
function vignette(kind,title,action=''){
  return `<div class="vignette">${character(kind)}<h3>${title}</h3>${action}</div>`
}
function specialScreen(key){
  const back=btn('home','back','워크스페이스로','outline')
  if(key==='noSpaces')return vignette('box','아직 워크스페이스가 없어요.',btn('addspace','plus','워크스페이스 만들기','primary'))
  if(key==='offline')return vignette('offline','연결이 끊겼어요.',btn('reconnect','undo','다시 연결','primary'))
  if(key==='lost')return vignette('lost','404 · 페이지를 찾을 수 없어요.',back)
  return ''
}
function searchFriends(value){
  const query=value.trim().toLowerCase()
  let found=false
  document.querySelectorAll('.friend-row').forEach(row=>{
    row.hidden=!row.textContent.toLowerCase().includes(query)
    found ||= !row.hidden
  })
  $('.search-result').innerHTML=found?'':vignette('search','검색 결과가 없어요.',btn('clearsearch','','검색어 지우기','outline'))
  review.sync()
}
document.addEventListener('input',e=>{
  if(e.target.id==='friend-search')searchFriends(e.target.value)
  if(e.target.matches('#send input'))$('.conversation').classList.toggle('ready',!!e.target.value.trim())
})
document.addEventListener('pointermove',e=>{
  if(page!=='login')return
  const eyes=$('.login .pupils')
  if(!eyes)return
  const b=eyes.closest('svg').getBoundingClientRect()
  const dx=e.clientX-b.left-b.width/2,dy=e.clientY-b.top-b.height*.44
  const scale=9/Math.max(50,Math.hypot(dx,dy))
  eyes.style.transform=`translate(${dx*scale}px,${dy*scale}px)`
})
function celebrate(){
  const box=$('.friend-empty')
  if(!box||matchMedia('(prefers-reduced-motion: reduce)').matches)return render()
  box.classList.add('celebrating')
  box.querySelector('p').textContent='첫 친구가 생겼어요!'
  box.insertAdjacentHTML('beforeend','<i>♥</i><i>♥</i><i>♥</i>')
  setTimeout(()=>{if(box.isConnected)render()},850)
}
function launchPlane(){
  const scene=$('.log .plane')
  if(!scene||matchMedia('(prefers-reduced-motion: reduce)').matches)return
  const b=scene.getBoundingClientRect()
  const ghost=scene.cloneNode(true)
  Object.assign(ghost.style,{left:b.left+'px',top:b.top+'px',width:b.width+'px'})
  ghost.classList.add('flying')
  document.body.append(ghost)
  setTimeout(()=>ghost.remove(),720)
}

// One active pose. Detached controls never receive delayed updates.
let poseDelay
let scrubPointer=null
function startScrub(e){
  if(!e.isPrimary||e.button!==0||e.target.disabled)return
  scrubPointer=e.pointerId
  if(timer)seek(past)
  else pose()
}
function finishScrub(e){
  if(scrubPointer===null||(e.type!=='blur'&&e.pointerId!==scrubPointer))return
  scrubPointer=null
  pose()
}
window.addEventListener('pointerup',finishScrub,true)
window.addEventListener('pointercancel',finishScrub,true)
window.addEventListener('blur',finishScrub)
function pose(direction=0){
  clearTimeout(poseDelay)
  const buddy=$('.mascot')
  if(!buddy)return
  const panel=$('#peek')
  if(!panel.hidden)buddy.dataset.pose=panel.classList.contains('reading')?'reading':'done'
  else if(scrubPointer!==null||timer){
    buddy.dataset.pose=direction>0?'right':direction<0?'left':'awake'
  }
  else if(past<0)buddy.dataset.pose=peekCalling()?'awake':'sleep'
  else if(direction){
    buddy.dataset.pose=direction>0?'right':'left'
    poseDelay=setTimeout(()=>{if(buddy.isConnected)pose()},380)
  }else buddy.dataset.pose='watch'
}
function pocketWatch(){
  return `<g class="watch" fill="var(--sun)" stroke-width="6">
    <path d="M38 135Q7 196 61 186T98 125" fill="none" stroke-width="5"/>
    <circle cx="100" cy="103" r="10"/><circle cx="100" cy="150" r="41"/>
    <circle cx="100" cy="150" r="32" fill="#fffdf7" stroke-width="4"/>
    <path d="M100 126v4m0 40v4m-24-24h4m40 0h4M100 135v15l14 8" fill="none"/>
  </g>`
}

// Each hand moves with its connector. Mirror the socket side around the body.
function unplugged(){
  const side=socket=>`<g${socket?' transform="translate(240 0) scale(-1 1)"':''}>
    <path class="sleeve" d="M56 131C36 134 26 162 42 181L60 167Q49 152 67 145"/>
    <path class="cord" fill="none" stroke-width="8" d="M4 204C9 181 15 168 54 168"/>
    <g class="connector">
      ${socket?'':'<path stroke-width="6" d="M86 160h18m-18 16h18"/>'}
      <path fill="#fffaf1" d="M46 157h13q4-7 13-7h17v36H72q-9 0-13-7H46Z"/>
      <rect x="79" y="149" width="10" height="38" rx="3" fill="var(--sun)" stroke-width="4"/>
      <path d="M39 170c-3-11 1-18 10-18 6 0 8 4 8 10 9-3 14 7 8 14-1 11-19 13-25 2"/>
      <path d="M57 162l-4 3" stroke-width="3"/>
    </g>
  </g>`
  return side(false)+side(true)+`<path class="snap" fill="var(--sun)" stroke-width="3.5" d="M130 144l-17 22h10l-6 20 19-26h-10Z"/>`
}
