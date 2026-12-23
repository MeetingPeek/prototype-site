// Share only whitelisted design settings and sample screens.
const review = (() => {
  const colors = {sun:'강조',sky:'하늘',mint:'민트',pink:'메모',paper:'배경',ink:'선과 글자'}
  const ranges = {
    edgeWidth:['선 두께',1,5,2],radius:['둥글기',0,26,10],
    depth:['그림자',0,8,3],size:['글자 크기',12,20,15]
  }
  const root = document.documentElement
  const defaults = Object.fromEntries(Object.keys(colors).map(k=>[k,getComputedStyle(root).getPropertyValue('--'+k).trim()]))
  for(const [k,def] of Object.entries(ranges)) defaults[k]=def[3]
  const demoRooms = [...samples], regularFriends=friends, emptyFriends=[]
  const screens = {
    room:'회의 보드',home:'워크스페이스',common:'공용 채팅',
    friends:'친구 목록',join:'초대 링크로 참여',login:'로그인',loginError:'로그인 실패',signup:'가입 정보 입력',noFriends:'친구 없음',noRooms:'회의 없음',
    blank:'빈 회의',replay:'회의 복기 UX',noSpaces:'워크스페이스 없음',
    search:'검색 결과 없음',offline:'연결 끊김',lost:'404 페이지',history:'과거 시점'
  }
  const panel=document.createElement('section')
  panel.id='review'
  panel.setAttribute('aria-label','디자인 검토')
  panel.hidden=true
  panel.innerHTML=`
    <div class="row"><h3 class="grow">디자인 검토</h3><kbd>Shift + D</kbd>
      <button id="review-close" aria-label="검토 닫기">${icon('close')}</button></div>
    <label class="screen-label">화면과 상태
      <select id="review-screen">${[['화면',screens],['피크 (AI)',peekScreens],['AI 에이전트 초대',agentScreens]].map(([name,list])=>`<optgroup label="${name}">${Object.entries(list).map(([key,title])=>`<option value="${key}">${title}</option>`).join('')}</optgroup>`).join('')}</select>
    </label>
    <div class="palette">${Object.entries(colors).map(([k,title])=>`<label><input type="color" name="${k}" aria-label="${title}">${title}</label>`).join('')}</div>
    ${Object.entries(ranges).map(([k,[title,min,max]])=>`<label class="tuning">${title}<input type="range" name="${k}" min="${min}" max="${max}" aria-label="${title}"><output></output></label>`).join('')}
    <div class="row actions"><button id="review-reset">초기화</button><button id="review-copy">공유 링크 복사</button></div>
    <small role="status"></small><input hidden readonly aria-label="공유 주소" id="review-url">
  `
  document.body.append(panel)
  const fields=[...panel.querySelectorAll('[name]')]
  const select=$('#review-screen'),status=panel.querySelector('small'),urlBox=$('#review-url')
  function clearStatus(){
    status.textContent='디자인과 예시 화면만 공유돼요.'
    urlBox.hidden=true
  }
  function apply(field){
    const k=field.name,v=field.value
    const isRange=field.type==='range'
    if(isRange)field.nextElementSibling.textContent=v+'px'
    const val=String(defaults[k])===v?'':v+(isRange?'px':'')
    root.style.setProperty('--'+k,val)
    root.toggleAttribute('data-'+k,Boolean(val))
    clearStatus()
  }
  function restore(params){
    for(const f of fields){
      const v=params.get(f.name)
      const valid=f.type==='color'?/^#[0-9a-f]{6}$/i.test(v):/^\d{1,2}$/.test(v)&&+v>=+f.min&&+v<=+f.max
      f.value=valid?v:defaults[f.name]
      apply(f)
    }
    if($(".canvas"))fit()
  }
  function show(key){
    const ai=Object.hasOwn(peekScreens,key), ag=Object.hasOwn(agentScreens,key)
    if(!ai&&!ag&&!Object.hasOwn(screens,key))key='room'
    if(key==='noFriends')emptyFriends.length=0
    friends=key==='noFriends'?emptyFriends:regularFriends
    space=spaces[key==='noRooms'?1:0]
    const target={loginError:'login',search:'friends',history:'room',noFriends:'friends',noRooms:'home',blank:'room',replay:'room',agentList:'room',agentInvite:'room',agentRole:'room',agentDone:'room',agentChat:'room'}[key]||(/^bot/.test(key)?'common':key==='listMissed'?'home':ai?'room':key)
    go(target,target==='room'?demoRooms[key==='blank'?2:key==='replay'?1:0]:null)
    if(key==='search'){$('#friend-search').value='윤하';searchFriends('윤하')}
    if(key==='loginError'){$('#login [name=userid]').value='seoyun';formError($('#login'),'아이디 또는 비밀번호가 맞지 않아요.',['userid','password'])}
    if(key==='history')seek(8)
    if(ai||key==='room')peekShow(key)
    if(ag)agentShow(key); else agentState.chatScene=false
    sync()
  }
  function current(){
    const ag=agentScene()
    if(ag)return ag
    const ai=peekScene()
    if(ai)return ai
    if($('.search-result .vignette'))return 'search'
    if(page==='friends')return friends===emptyFriends&&!friends.length?'noFriends':'friends'
    if(page==='home'&&space===spaces[1])return 'noRooms'
    if(page==='login'&&$('#login .form-error')?.textContent)return 'loginError'
    if(!room)return page
    if(room===demoRooms[2])return 'blank'
    if(room===demoRooms[1])return 'replay'
    return past>=0?'history':'room'
  }
  function sync(){
    select.value=current()
    clearStatus()
  }
  function toggle(open=panel.hidden){
    panel.hidden=!open
    document.body.classList.toggle('reviewing',open)
    $('.review-launch')?.setAttribute('aria-expanded',String(open))
    if(open)sync()
    fit()
  }
  function mount(){
    const launch=document.createElement('button')
    launch.className='review-launch'
    launch.title='디자인 검토 (Shift + D)'
    launch.setAttribute('aria-label','디자인 검토')
    launch.setAttribute('aria-controls','review')
    launch.setAttribute('aria-expanded',String(!panel.hidden))
    launch.innerHTML='<svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" fill="white" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M3 7h18M3 17h18"/><circle cx="8" cy="7" r="3"/><circle cx="16" cy="17" r="3"/></svg><span>디자인 검토</span>'
    launch.onclick=()=>toggle()
    if($('header'))$('.friendLink').before(launch)
    else $('#app').prepend(launch)
    sync()
  }
  panel.oninput=e=>{
    e.stopPropagation()
    if(fields.includes(e.target)){apply(e.target);fit()}
  }
  select.onchange=()=>show(select.value)
  $('#review-close').onclick=()=>toggle(false)
  $('#review-reset').onclick=()=>restore(new URLSearchParams())
  $('#review-copy').onclick=async()=>{
    const params=new URLSearchParams({view:current()})
    for(const f of fields)if(String(defaults[f.name])!==f.value)params.set(f.name,f.value)
    if(room?.demo&&past>=0&&past<=room.demoEnd)params.set('event',past)
    const link='https://meetingpeek.github.io/prototype-site/#'+params.toString()
    urlBox.value=link
    urlBox.hidden=false
    urlBox.onclick=()=>urlBox.select()
    try{
      await navigator.clipboard.writeText(link)
      status.textContent='링크를 복사했어요. 새 탭에서 열어 보세요.'
    }catch{
      status.textContent='아래 주소를 복사하세요.'
      urlBox.hidden=false;urlBox.select()
    }
  }
  document.addEventListener('keydown',e=>{
    if(dialog.open||e.isComposing||e.repeat)return
    if(e.shiftKey&&e.code==='KeyD'&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&!e.target.matches('textarea,input[type=text],input:not([type]),[contenteditable]')){
      e.preventDefault();toggle()
    }else if(e.key==='Escape'&&!panel.hidden)toggle(false)
  })
  function load(){
    const params=new URLSearchParams(location.hash.slice(1))
    restore(params)
    show(params.get('view'))
    if(room?.demo&&/^\d{1,2}$/.test(params.get('event'))&&+params.get('event')<=room.demoEnd)seek(+params.get('event'))
  }
  window.addEventListener('hashchange',load)
  return {load,mount,sync}
})()
review.load()
