const $=s=>document.querySelector(s), dialog=$('dialog')
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const icon=k=>`<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[k]}"/></svg>`
const btn=(action,k,label='',cls='',tip=label)=>`<button type="button" data-a="${action}" class="${cls}" title="${esc(tip)}" aria-label="${esc(tip)}">${k?icon(k):''}${label}</button>`
const avatar=(n,dot)=>n==='피크'?'<i class="avatar bot"><img src="logo.png" alt=""></i>':`<i class="avatar ${n==='이서윤'?'blue':'yellow'}${dot?(isOn(n)?' on':' off'):''}">${esc(n.slice(-2))}</i>`
// 접속 중인지: 나는 항상 접속 중
const isOn=n=>n==='이서윤'||!!presence[n]
const brand='<strong><img src="logo.png" alt="">MeetingPeek</strong>'
let space=spaces[0],room=samples[0],page='room',past=-1,tool='mouse',timer,zoom=1,unit='event',sel=new Set(),nextId=0
const me='이서윤',messages=()=>room?room[3]:space.messages
// 캔버스 요소마다 고정 번호를 붙여 둡니다 (배열 7번째 칸). 순서가 바뀌거나 지워져도 이력을 찾을 수 있게.
const idOf=o=>o[6]??=++nextId
function go(next,r=null){
  // 나갈 때 마지막으로 본 위치를 남겨요. 과거 시점만 보고 나가면 다 본 것으로 치지 않아요.
  if(room&&$('.work')&&past<0)room.seen=events().length
  clearInterval(timer);timer=null;past=-1;tool='mouse';zoom=1;sel.clear();room=r;page=next;dialog.close();peekEnter();render()
}
function render(){
  renderPage()
  review.mount()
}
function renderPage(){
  const google=btn('google','','<b>G</b>구글로 계속하기','outline google','구글로 계속하기')
  const field=(name,label,type,auto,hint='')=>`<label class="field">${label}<input name="${name}" type="${type}" autocomplete="${auto}" placeholder="${hint}"></label>`
  if(page==='login'){
    // 가입은 구글로만 받고, 가입 후에는 아이디·비밀번호와 구글 둘 다로 로그인합니다 (12.11 결정).
    $('#app').innerHTML=`<main class="center dots"><article class="welcome"><strong>MeetingPeek</strong><h1>놓친 회의도 한눈에.</h1><p>대화와 보드를 함께 되짚어 보세요.</p>
    <div class="login-action"><div>${character('login')}</div>
    <form id="login" class="login-card" novalidate>${field('userid','아이디','text','username')}${field('password','비밀번호','password','current-password')}<p class="form-error" role="alert"></p><button class="primary">로그인</button></form></div>
    <div class="or">또는</div>${google}
    <small>처음이라면 구글로 계속하기를 눌러 가입해요.<br>프로토타입은 아무 값이나 넣어도 예시 계정으로 들어가요.</small></article></main>`;return
  }
  if(page==='signup'){
    $('#app').innerHTML=`<main class="center dots"><article class="welcome signup"><strong>MeetingPeek</strong><h1>거의 다 됐어요!</h1><p>구글 계정 <b>seoyun@example.com</b>으로 가입해요.<br>앞으로 쓸 아이디와 비밀번호를 정해 주세요.</p>
    <form id="signup" class="login-card" novalidate>${field('userid','아이디','text','username','영문과 숫자 4~20자')}${field('password','비밀번호','password','new-password','8자 이상')}${field('nickname','닉네임','text','nickname','팀원에게 보이는 이름')}<p class="form-error" role="alert"></p><button class="primary">가입 완료</button></form>
    ${btn('login','back','다른 방법으로 로그인')}
    <small>가입하면 구글로도, 아이디로도 로그인할 수 있어요.</small></article></main>`;return
  }
  if(page==='join'){
    // 초대 링크로 들어온 화면 (/chatroom/invite/{token}). 링크만 있으면 친구가 아니어도 들어올 수 있어요.
    $('#app').innerHTML=`<main class="center dots"><article class="welcome join"><strong>MeetingPeek</strong>${avatar(linkInvite.from)}<h1>${esc(linkInvite.from)}님이 초대했어요</h1>
    <p><b>${esc(linkInvite.space)}</b> 워크스페이스<br><small>멤버 ${linkInvite.members.length}명 · ${linkInvite.members.map(esc).join(', ')}</small></p>
    ${btn('joinlink','','참여하기','primary')}${btn('friends','','나중에','outline')}</article></main>`;return
  }
  if(page==='agentView'){$('#app').innerHTML=agentPage();return}
  if(page==='agentBlocked'||page==='agentClosed'){$('#app').innerHTML=agentStop(page);return}
  $('#app').innerHTML=`<header>${brand}<span class="grow"></span>${btn('friends','users','친구'+(requests.length?`<span class="badge">${requests.length}</span>`:''),'friendLink',requests.length?`친구, 받은 요청 ${requests.length}개`:'친구')}${btn('profile','',avatar(me)+'이서윤','','내 프로필')}</header>
  <main><nav>${page==='noSpaces'?'':spaces.map((s,i)=>btn('space:'+i,'',esc(s.initials),'tile '+(s===space&&page!=='friends'?'selected ':'')+['yellow','blue','green'][i%3],s.name)).join('')}${btn('addspace','plus','','tile dashed','워크스페이스 만들기')}</nav>
  ${specialScreen(page)||(page==='friends'?list(true):room?board():list(false))}</main>`
  if(room){fit();paint();chat()}
  else if(page==='common')chat()
}
function lonelyFriend(){
  return `<div class="friend-empty">
    <svg viewBox="0 0 260 224" fill="var(--sky)" stroke="var(--ink)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <ellipse cx="130" cy="204" rx="96" ry="11" fill="var(--ink)" opacity=".1" stroke="none"/>
      <path d="M62 142Q61 83 130 84Q199 83 198 142L194 183Q189 202 130 202T66 183Z"/>
      <g class="friend-head">
        <path d="M49 102C49 52 83 20 130 20S211 52 211 102C211 144 176 159 130 159S49 144 49 102Z"/>
        <g class="friend-face">
          <g fill="white" stroke-width="4">
            <circle cx="99" cy="85" r="26"/><circle cx="161" cy="85" r="26"/>
          </g>
          <g class="friend-gaze" fill="var(--ink)" stroke="none">
            <circle cx="105" cy="96" r="13"/><circle cx="155" cy="96" r="13"/>
            <g fill="white"><circle cx="109" cy="91" r="4"/><circle cx="159" cy="91" r="4"/></g>
          </g>
          <g class="friend-sad" fill="none" stroke-width="4">
            <path d="M77 56Q91 56 98 46M183 56Q169 56 162 46M121 121Q130 113 139 121"/>
            <path d="M67 101q-10 14 2 14q11-2-2-14Z" fill="white" stroke-width="3"/>
          </g>
          <g class="friend-smile">
            <path d="M107 114Q130 120 153 111C152 144 112 147 107 114Z" fill="white" stroke-width="4"/>
            <g fill="var(--pink)" stroke="none"><ellipse cx="78" cy="113" rx="10" ry="5"/><ellipse cx="182" cy="113" rx="10" ry="5"/></g>
          </g>
        </g>
      </g>
      <g id="friend-knee">
        <path d="M124 191C127 162 116 144 97 144C77 144 68 168 76 188Q86 209 124 191Z"/>
        <path d="M80 204C63 193 68 176 82 175C98 174 115 193 106 202Q98 211 80 204Z"/>
        <path class="friend-arm" d="M56 149C39 168 55 184 78 178L108 169C124 164 118 142 103 145L72 153"/>
      </g>
      <use href="#friend-knee" transform="translate(260 0) scale(-1 1)"/>
      <g class="friend-sad" fill="none" stroke-width="4"><path d="M38 64l4 14M27 71l5 13M18 81l5 10"/></g>
      <g class="friend-joy" fill="var(--sun)" stroke-width="4">
        <path d="M211 13Q213 32 231 34Q213 36 211 54Q209 36 191 34Q209 32 211 13ZM44 64Q45 76 58 78Q45 79 44 92Q42 79 30 78Q42 76 44 64Z"/>
        <path d="M225 65l12-6M226 79l12 3"/>
      </g>
    </svg>
    <p>아직 친구가 없어요.<br><span>첫 친구를 추가해보세요.</span></p>
  </div>`
}
function list(isFriend){
  const people=isFriend?friends:space.members
  const search=isFriend&&people.length?'<input type="search" id="friend-search" aria-label="친구 검색" placeholder="친구 이름 검색"><div class="search-result"></div>':''
  return `<section class="home"><div class="row"><h2>${isFriend?'친구 목록':esc(space.name)}</h2>${isFriend?btn('addfriend','plus','친구 추가','primary'):btn('invite','users','멤버 초대','outline')+btn('leave','logout','','plain','워크스페이스 나가기')}</div>
  ${isFriend?'':`<div class="tabs">${btn('home','board','회의 목록',page==='home'?'active':'')}${btn('common','chat','공용 채팅',page==='common'?'active':'')}</div>`}
  <div class="split"><div class="content">${isFriend?inbox():''}${search}${isFriend?[...people].sort((a,b)=>isOn(b)-isOn(a)).map(n=>`<div class="item friend-row">${avatar(n,1)}<span class="grow">${esc(n)}</span><small class="state ${isOn(n)?'online':''}">${isOn(n)?'접속 중':lastSeen[n]?lastSeen[n]+' 접속':'오프라인'}</small></div>`).join('')||lonelyFriend():
  page==='common'?'<div class="conversation"></div>':`<div class="row"><h3>회의 ${space.rooms.length}</h3>${btn('create','plus','새 회의','primary')}</div>${space.rooms.map(([n,t],i)=>`<div class="item">${btn('open:'+i,'board',esc(n),'grow',n)}${missedBtn(space.rooms[i],i)}${space.rooms[i].minutes?btn('minutes:'+i,'note','회의록','outline small'):''}<small>이서윤 · ${t}</small>${btn('rename:'+i,'pen','','','제목 수정')}${btn('delete:'+i,'trash','','','회의 삭제')}</div>`).join('')||vignette('idea','새 회의에서 첫 아이디어를 펼쳐보세요.')}`}</div>
  ${isFriend?'':`<aside>${memberList(people)}</aside>`}</div></section>`
}
// 받은 요청(친구 요청, 워크스페이스 초대)과 내가 보낸 친구 요청
function inbox(){
  const got=requests.map((r,i)=>`<div class="item request">${avatar(r.from)}<span class="grow">${r.type==='friend'?`<b>${esc(r.from)}</b>님이 친구 요청을 보냈어요`:`<b>${esc(r.from)}</b>님이 <b>${esc(r.space)}</b> 워크스페이스에 초대했어요`}</span>
    ${btn('accept:'+i,'',r.type==='friend'?'수락':'참여','primary small')}${btn('decline:'+i,'','거절','outline small')}</div>`).join('')
  const out=sent.map((n,i)=>`<div class="item request">${avatar(n)}<span class="grow">${esc(n)} <small>요청 보냄 · 수락을 기다리는 중</small></span>${btn('cancelreq:'+i,'','취소','outline small')}</div>`).join('')
  return (got?`<h3 class="inbox-title">받은 요청 <small>${requests.length}</small></h3>${got}`:'')+(out?`<h3 class="inbox-title">보낸 요청 <small>${sent.length}</small></h3>${out}`:'')+(got||out?'<h3 class="inbox-title">친구</h3>':'')
}
// 워크스페이스 멤버. 링크로 들어온 사람은 친구가 아닐 수 있어서 바로 친구 요청을 보낼 수 있어요.
// 멤버 목록: 방장을 맨 위에, 접속 중과 오프라인으로 나눠요.
function memberList(people){
  const order=[...people].sort((a,b)=>(b===space.owner)-(a===space.owner))
  const on=order.filter(isOn), off=order.filter(n=>!isOn(n))
  return `<h3>접속 중 <small>${on.length}</small></h3>${on.map(member).join('')}`+(off.length?`<h3 class="offline">오프라인 <small>${off.length}</small></h3>${off.map(member).join('')}`:'')
}
// 그 멤버가 지금 이 워크스페이스의 어느 회의에 있는지. 나는 지금 보고 있는 회의.
function whereIs(n){
  const p=n===me?(room?{space:space.name,room:room[0]}:{}):presence[n]
  if(!p?.room||p.space!==space.name)return ''
  const i=space.rooms.findIndex(r=>r[0]===p.room)
  return i<0?'':btn('open:'+i,'',`'${esc(p.room)}' 회의 중`,'where',`${p.room} 회의로 이동`)
}
function member(n){
  const action=n===me?'<small>나</small>':friends.includes(n)?'':sent.includes(n)?'<small class="state">요청 보냄</small>':btn('befriend:'+space.members.indexOf(n),'plus','친구 요청','outline small',n+'에게 친구 요청')
  const crown=n===space.owner?`<span class="crown" title="방장" aria-label="방장">${icon('crown')}</span>`:''
  return `<p class="${isOn(n)?'':'away'}">${avatar(n,1)}<span class="grow"><span class="name">${esc(n)}${crown}</span>${whereIs(n)}</span>${action}</p>`
}
// 워크스페이스 아이콘 글자: 한글은 한 글자, 영어는 두 글자까지
const initialsOf=n=>{const t=n.trim();return /^[가-힣ㄱ-ㅎ]/.test(t)?t[0]:t.slice(0,2).toUpperCase()}
const linkInvite={from:'정다혜',space:'졸업 작품',members:['정다혜','최민준']}
function toast(text,action=''){
  $('.toast')?.remove()
  document.body.insertAdjacentHTML('beforeend',`<div class="toast" role="status">${esc(text)}${action}</div>`)
  const box=$('.toast')
  if(action)box.classList.add('has-action')
  setTimeout(()=>box.remove(),action?6000:2600)
}
// 친구 요청 보내기. 데모라서 3초 뒤 상대가 수락한 것처럼 바뀝니다.
function sendRequest(name){
  if(friends.includes(name)||sent.includes(name))return
  sent.push(name);render()
  setTimeout(()=>{
    if(!sent.includes(name))return
    sent.splice(sent.indexOf(name),1);friends.push(name)
    toast(name+'님이 친구 요청을 수락했어요')
    if(!dialog.open)render()
  },3000)
}
function inviteModal(){
  const rows=friends.map((n,j)=>`<div class="item">${avatar(n)}<span class="grow">${esc(n)}</span>${space.members.includes(n)?'<small class="state">참여 중</small>':space.invited?.includes(n)?'<small class="state">초대함</small>':btn('join:'+j,'plus','초대','outline small',n+' 초대')}</div>`).join('')
  modal('멤버 초대',`<div class="invite"><h4>친구 초대</h4>${rows||'<p>초대할 친구가 없어요.</p>'}
    <h4>링크로 초대</h4><p class="hint">링크만 있으면 친구가 아니어도 들어올 수 있어요.</p>
    <div class="link-row"><input readonly aria-label="초대 링크" value="${location.origin+location.pathname}#view=join"><button type="button" class="outline small" data-a="copylink">복사</button></div>
    ${btn('openlink','','링크로 들어온 화면 보기 (데모)','plain small')}${room?agentEntry():''}</div>`)
  review.sync()
}
// 회의에 있는 에이전트(왼쪽)와 사람들. 누르면 멤버 초대가 열려요.
const membersBtn=()=>btn('invite','',joinedAgents(room).slice(0,3).map(a=>agentAvatar(a.service,agentName(a))).join('')+[...space.members].sort((a,b)=>isOn(b)-isOn(a)).slice(0,3).map(n=>avatar(n,1)).join('')+icon('plus'),'members','멤버 초대')
function board(){
  return `<section class="work"><div class="row heading">${btn('home','back',esc(space.name),'crumb','회의 목록으로')}<span>/</span><h2>${esc(room[0])}</h2><div class="grow"></div>${membersBtn()}</div>
  <div class="dots canvas">${keysHelp()}<div class="tools"></div><div id="paper"></div><div class="timeline"></div>${peekPanel()}</div></section><aside class="conversation"></aside>`
}
// Separate moving parts, drawn to match the supplied MeetingPeek logo.
function mascotArt(){
  return `<svg viewBox="0 0 200 200" aria-hidden="true" fill="#65bdf6" stroke="#08152d" stroke-width="7" stroke-linejoin="round" stroke-linecap="round">
    <ellipse cx="100" cy="181" rx="81" ry="10" fill="#08152d" opacity=".13" stroke="none"/>
    <g class="peek-head">
      <path d="M26 88C26 46 56 11 100 11S174 46 174 88Q175 148 100 148T26 88Z"/>
      <g class="peek-lids" fill="none" stroke-width="8">
        <path d="M49 74q14 17 31 0M120 74q15 17 31 0"/>
      </g>
      <g class="peek-eyes">
        <g fill="white" stroke-width="5">
          <circle cx="71" cy="68" r="24"/><circle cx="129" cy="70" r="24"/>
        </g>
        <g class="peek-gaze"><g fill="#08152d" stroke="none">
          <circle cx="80" cy="78" r="12"/><circle cx="120" cy="80" r="12"/>
        </g>
        <g fill="white" stroke="none"><circle cx="84" cy="74" r="3.5"/><circle cx="124" cy="76" r="3.5"/></g></g>
      </g>
    </g>
    <g class="peek-sleep" stroke-width="6" fill="none">
      <path d="M143 40h15l-15 15h15M165 12h20l-20 20h20"/>
    </g>
    <g class="peek-sheet">
      <path fill="#fffaf1" d="M12 103Q12 96 20 96H180Q188 96 188 104V164L158 193H20Q12 193 12 185Z"/>
      <path fill="#ffdf75" d="M158 193V173Q158 164 168 164H188Z"/>
      <path fill="none" stroke-width="8" d="M35 122l10 10 19-21M82 118h79M82 131h50M82 154h73M82 167h49"/>
      <path class="last-tick" fill="none" stroke-width="8" d="M35 159l10 10 19-21"/>
    </g>
    ${pocketWatch()}
    <g class="peek-hands" stroke-width="5">
      <path id="peek-paw" d="M24 98C12 97 14 79 30 82C51 76 59 104 46 105Q40 105 40 98Q38 110 29 104Q24 101 26 94"/>
      <use href="#peek-paw" transform="translate(200 0) scale(-1 1)"/>
    </g>
  </svg>`
}
function chat(){
  $('.conversation').innerHTML=`<div class="row heading"><h3>${icon('chat')}${room?'회의':'공용'} 채팅</h3><small>${messages().length}</small></div>
  <div class="log">${messages().length?'<div class="date">오늘</div>':vignette('plane','첫 메시지를 보내 보세요.')}
  ${messages().map(([n,t,m],i)=>{const item=messages()[i],ag=item.agent;return `<div class="msg ${n===me?'mine':''}${item.peek||item.bot?' with':''}">${ag?agentAvatar(ag):avatar(n)}<div><b>${esc(n)}</b> <small>${t}</small>${ag?'<small>AI 에이전트</small>':''}${item.peek?'<small class="with-peek">피크와 함께</small>':''}${room?btn('past:'+i,'',esc(m),'bubble',t+' 보드 보기'):`<div class="bubble">${esc(m)}</div>${botCards(item)}`}</div></div>`}).join('')}</div>
  ${room?'<small class="hint">메시지를 누르면 당시 보드가 열려요</small>':`<div class="peek-chips">${botAsks.map((q,i)=>btn('bot:'+i,'',q,'outline small')).join('')}</div>`}
  <form id="send"><input aria-label="메시지" placeholder="${room?'메시지 입력...':'메시지 입력, @피크로 물어보기'}" maxlength="400" required>${polishBtn()}<button aria-label="전송" class="primary">${icon('send')}</button></form>`
}
function fit(){
  if(!room)return
  const c=$('.canvas')
  $('#paper').style.setProperty('--scale',Math.min(c.clientWidth/850,(c.clientHeight-132)/520)*zoom)
}
window.onresize=fit
function paint(){
  const history=past>=0, event=events()[past-1]
  const data=history?(event?.board??[]):room[2], count=data.length, icons=data.filter(o=>o[1])
  $('.tools').innerHTML=history?`<b>${event?.time??'시작'} · 읽기 전용</b>${btn('live','','현재로 돌아가기','primary')}`:
  ['mouse','note','text','pen','trash'].map((k,i)=>btn(k,k==='trash'?'eraser':k,'',k===tool?'active':'',['선택 · 더블클릭으로 수정','메모 추가','텍스트 추가','펜','지우개 (메모, 텍스트, 펜 획 전체 삭제)'][i])).join('')
  const paper=$('#paper')
  paper.className=history?'locked':tool
  paper.innerHTML=(room.demo&&icons.length&&icons.every((v,i)=>v[1]===['key','users','board'][i]&&v[3]===[149,420,691][i])?`<svg class="lines" viewBox="0 0 840 520" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">
  <path d="M51 94l-18-13m34 2-8-24m26 22 6-19"/>
  ${icons.length>1?'<path d="M247 189q29-26 72-14m-16-17 17 17-21 10"/>':''}
  ${icons.length>2?'<path d="M519 180q38-15 72 11l-11-23m11 23-25 3M771 106l8-18m5 30 21-10"/>':''}
  ${icons.length>2&&data.some(o=>o[3]===443&&o[4]===393)?'<path stroke-dasharray="7 10" d="M590 408Q699 410 688 312"/><path d="M675 335l13-23 16 21"/><path fill="#ffdb57" d="M292 332l10 19 23 3-16 16 4 21-21-10-20 10 4-22-16-16 23-2z"/>':''}</svg>`:'')+
  data.slice(0,count).map((o,i)=>{
    const [color,k,label,x,y,angle]=o, id=history?o[6]:idOf(o), focus=history&&id!==undefined&&id===event?.el?' focus':''
    return color==='line'?`<svg class="lines"><path data-id="${i}" data-el="${id}" class="${focus}" d="${label}" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/></svg>`:
    `<div data-id="${i}" data-el="${id}" class="card ${color}${o[8]?' peek':''}${focus}" style="left:${x}px;top:${y}px;rotate:${angle}deg">${k?icon(k):''}${o[8]?peekLabel(label)+'<small class="with-peek">피크와 함께</small>':esc(label)}</div>`}).join('')
  if(!count)paper.innerHTML=history?'':'<p class="empty">메모나 펜으로 회의를 시작해 보세요.</p>'
  paper.insertAdjacentHTML('beforeend',ghostHtml())
  $('.el-pop')?.remove()
  markSelected()
  const total=events().length, pos=history?past:total
  if(!$('.timeline input'))$('.timeline').innerHTML=`${btn('play','play','','','복기 재생')}${btn('prev','back','','','이전 이벤트')}<div class="scrubber"><input aria-label="통합 이벤트 순번" type="range" min="0" step="1"><span class="stamp" aria-hidden="true"></span></div>${btn('next','back','','','다음 이벤트')}<b></b><div class="units" role="group" aria-label="넘기는 단위">${Object.entries(units).map(([k,[label,tip]])=>btn('unit:'+k,'',label,'',tip)).join('')}</div>`
  const slider=$('.timeline input'), play=$('[data-a="play"]')
  slider.max=total;slider.value=pos;slider.disabled=!total
  const point=events()[Math.max(0,pos-1)]
  const stamp=point?`${point.date} ${point.time}`:''
  $('.stamp').textContent=stamp
  $('.stamp').style.setProperty('--progress',total?pos/total:0)
  slider.setAttribute('aria-valuetext',`${pos}/${total} · ${stamp} ${pos?point.kind:'시작'}`)
  play.innerHTML=icon(timer?'pause':'play');play.disabled=!total
  play.title=timer?'정지':'복기 재생';play.setAttribute('aria-label',play.title)
  // 슬라이더는 언제나 이벤트 순번. 넘기는 단위는 이전/다음 버튼과 아래 글자에만 쓰입니다.
  const stops=unitStops(), name=units[unit][2]
  $('[data-a="prev"]').disabled=!pos
  $('[data-a="next"]').disabled=pos===total||!stops.some(s=>s>pos)
  for(const [a,w] of [['prev','이전 '],['next','다음 ']]){const b=$(`[data-a="${a}"]`);b.title=w+name;b.setAttribute('aria-label',b.title)}
  document.querySelectorAll('[data-a^="unit:"]').forEach(b=>{b.classList.toggle('active',b.dataset.a==='unit:'+unit);b.setAttribute('aria-pressed',String(b.dataset.a==='unit:'+unit))})
  const where=unit==='event'?`${pos}/${total}`:`${name} ${stops.filter(s=>s<=pos).length+(unit==='segment'&&pos&&!stops.includes(pos)?1:0)}/${stops.length}`
  $('.timeline b').textContent=`${where} · ${history?(event?.kind??'시작'):'현재'}`
  document.querySelectorAll('.bubble').forEach((b,i)=>{
    b.classList.toggle('focus',event?.message===i)
    b.closest('.msg').hidden=history&&messages()[i].seq>past
  })
  peekBar()
}
const events=()=>room.events??=[]
// 넘기는 단위 데모 (12/17 회의 비교용). 저장은 이벤트 단위 그대로, 화면에서 묶는 방식만 바꿔 봅니다.
const GAP=3 // 앞 이벤트와 3분 이상 벌어지면 새 구간
const units={event:['이벤트','이벤트 하나씩 이동','이벤트'],canvas:['캔버스 변경','캔버스 변경만 골라 이동 (사이 채팅은 건너뜀)','변경'],segment:['구간',GAP+'분 이상 공백으로 나눈 구간 단위 이동','구간']}
const minutes=t=>{const [h,m]=t.split(':');return h*60+ +m}
function segments(){ // 구간마다 [첫 순번, 끝 순번]
  const list=[]
  events().forEach((e,i)=>{
    if(i&&minutes(e.time)-minutes(events()[i-1].time)<GAP)list.at(-1)[1]=i+1
    else list.push([i+1,i+1])
  })
  return list
}
function unitStops(){ // 이전/다음 버튼이 멈추는 순번들
  if(unit==='canvas')return events().flatMap((e,i)=>e.kind==='채팅'?[]:[i+1])
  if(unit==='segment')return segments().map(s=>s[1])
  return events().map((e,i)=>i+1)
}
function step(dir){
  const pos=past<0?events().length:past, stops=unitStops()
  if(dir>0)return seek(stops.find(s=>s>pos)??events().length)
  return seek(stops.findLast(s=>s<pos)??0)
}
// el: 바뀐 캔버스 요소 번호, who: 누가, detail: 내용 수정 전후처럼 덧붙일 설명
function record(r,kind,time,board,message,el,who,detail){
  const day=new Date()
  const date=`${day.getMonth()+1}월 ${day.getDate()}일`
  const seq=(r.events??=[]).push({kind,date,time,board:structuredClone(board),message,el,who,detail})
  if(message!==undefined)r[3][message].seq=seq
}
samples[0].demo=true
for(const r of samples){
  const all=r[2].splice(0) // 보드에 하나씩 올리면서 기록을 만듭니다
  r[3].forEach(([who,time,,todo],i)=>{
    const [kind,...els]=todo??[]
    if(kind==='add')for(const n of els){const o=Array.isArray(n)?n:all[n];r[2].push(o);record(r,'메모 추가',time,r[2],undefined,idOf(o),who)}
    if(kind==='remove'){const o=r[2].pop();record(r,'삭제',time,r[2],undefined,o[6],who)}
    record(r,'채팅',time,r[2],i,undefined,who)
  })
}
samples[0].demoEnd=samples[0].events.length
samples[0].seen=6 // 이서윤은 14:22까지 보고 자리를 비웠어요 (peek.js DEMO_SEEN)
// 캔버스 왼쪽 위의 작은 단축키 도움말. 마우스를 올리거나 포커스하면 그 자리에서 오른쪽 아래로 펼쳐집니다.
const keysHelp=()=>`<div class="keys"><button aria-label="단축키 도움말" aria-describedby="keys-list">?</button><dl id="keys-list" role="tooltip">${[
  ['클릭','선택'],['Ctrl / Shift + 클릭','여러 개 선택'],['Shift + 드래그','범위 선택'],['Ctrl + A','전체 선택'],
  ['드래그','선택한 것 옮기기'],['더블클릭','내용 수정'],['우클릭','이력, 삭제'],['Delete','선택 삭제'],['Esc','선택 해제'],
  ['빈 곳 드래그, 휠','화면 이동 (실제 서비스)']].map(([k,v])=>`<dt>${k.split(/\s*([+/,])\s*/).map(w=>/^[+,/]$/.test(w)?`<i>${w}</i>`:`<kbd>${w}</kbd>`).join('')}</dt><dd>${v}</dd>`).join('')}</dl></div>`
// 요소 선택 표시와 아주 작은 변경 이력 버튼. 다시 그리지 않고 표시만 바꿔야 더블클릭 수정이 그대로 동작합니다.
function markSelected(){
  document.querySelectorAll('#paper .selected').forEach(n=>n.classList.remove('selected'))
  document.querySelectorAll('.el-history').forEach(n=>n.remove())
  sel.forEach(id=>$(`#paper [data-el="${id}"]`)?.classList.add('selected'))
  if(sel.size!==1)return // 여러 개를 고르면 작은 버튼 대신 우클릭 메뉴로
  const [id]=sel, el=$(`#paper [data-el="${id}"]`)
  // 과거 시점에서는 변경 이력 대신 "현재로 가져오기" 버튼 (시나리오 S-3, F-018)
  if(el?.classList.contains('card'))el.insertAdjacentHTML('beforeend',past>=0?btn('restore:'+id,'undo','','el-history','현재로 가져오기'):btn('elhist:'+id,'clock','','el-history','변경 이력'))
}
// 과거 시점의 요소들을 복사해 현재 캔버스에 새 요소로 만들고, 하나씩 새 이벤트(되살림)로 기록합니다.
function restoreEls(ids){
  const event=events()[past-1]
  const made=ids.map(id=>event?.board.find(o=>o[6]===id)).filter(Boolean).map(src=>{
    const o=structuredClone(src);o[7]=src[6];o[6]=undefined // 새 번호를 받고, 원래 요소 번호를 기억
    room[2].push(o);idOf(o);return o
  })
  if(!made.length)return
  clearInterval(timer);timer=null;past=-1
  sel=new Set(made.map(o=>o[6]))
  made.forEach(o=>save('되살림',o,`${event.time} 시점에서`))
  $('.log').scrollTop=99999
}
function popup(html,at){
  $('.el-pop')?.remove()
  const c=$('.canvas'),b=c.getBoundingClientRect(),p=document.createElement('div')
  p.className='el-pop';p.setAttribute('role','menu');p.innerHTML=html;c.append(p)
  p.style.left=Math.max(8,Math.min(at.left-b.left,b.width-p.offsetWidth-8))+'px'
  p.style.top=Math.max(8,Math.min(at.bottom-b.top+6,b.height-p.offsetHeight-8))+'px'
  p.querySelector('button')?.focus()
}
function showHistory(id,at){
  // 되살린 요소는 원래 요소의 이력도 함께 보여줍니다.
  const from=room[2].find(o=>o[6]===id)?.[7], ids=from===undefined?[id]:[from,id]
  const list=events().map((e,i)=>[e,i+1]).filter(([e])=>ids.includes(e.el))
  popup(`<b>변경 이력</b>${list.map(([e,seq])=>btn('elseek:'+seq,'',`<time>${e.time}</time><span class="who">${esc(e.who??'')}</span><span class="grow">${esc(e.kind)}${e.detail?' '+esc(e.detail):''}</span>`,'',`${e.time} ${e.kind} 시점 보기`)).join('')||'<p>아직 기록이 없어요</p>'}<small>누르면 그때의 보드와 채팅으로 이동해요</small>`,at)
}
function removeEl(id){
  const i=room[2].findIndex(o=>o[6]===id)
  if(i<0)return
  const [o]=room[2].splice(i,1)
  sel.delete(id)
  save('삭제',o)
}
const removeEls=ids=>ids.forEach(removeEl)
// 범위 선택: Shift + 빈 곳 드래그. 상자에 닿은 요소를 모두 고릅니다.
function marquee(e,p){
  e.preventDefault()
  const base=new Set(sel), r=p.getBoundingClientRect(), s=r.width/840, box=document.createElement('div')
  box.className='marquee';p.append(box)
  document.onpointermove=a=>{
    const L=Math.min(e.clientX,a.clientX),T=Math.min(e.clientY,a.clientY),R=Math.max(e.clientX,a.clientX),B=Math.max(e.clientY,a.clientY)
    box.style.cssText=`left:${(L-r.left)/s}px;top:${(T-r.top)/s}px;width:${(R-L)/s}px;height:${(B-T)/s}px`
    sel=new Set(base)
    p.querySelectorAll('[data-el]').forEach(n=>{const b=n.getBoundingClientRect();if(b.left<R&&b.right>L&&b.top<B&&b.bottom>T)sel.add(+n.dataset.el)})
    markSelected()
  }
  document.onpointerup=()=>{document.onpointermove=document.onpointerup=null;box.remove()}
}
const short=s=>{s=String(s).replace(/\s+/g,' ');return s.length>12?s.slice(0,12)+'…':s}
function seek(i,playing=false){
  if(!playing||i===events().length){clearInterval(timer);timer=null}
  const move=i-(past<0?events().length:past)
  past=i;sel.clear()
  if(i<0)peek.tour=null
  pose(move)
  paint();$('.log').scrollTop=99999
}
document.oninput=e=>{if(e.target.type==='range')seek(+e.target.value)}
function modal(title,html,submit){
  dialog.innerHTML=`<div class="row"><h3>${title}</h3>${btn('close','close','','','닫기')}</div>${html}`
  dialog.showModal()
  if(submit)dialog.querySelector('form').onsubmit=e=>{e.preventDefault();let v=dialog.querySelector('input,textarea')?.value.trim();if(v==='')return;dialog.close();submit(v)}
}
function ask(title,fn,val=''){
  // 여러 줄 메모는 줄바꿈이 사라지지 않게 여러 줄 입력칸으로
  const long=val.includes('\n')
  modal(title,`<form>${long?`<textarea aria-label="${title}" required rows="5" maxlength="400">${esc(val)}</textarea>`:`<input aria-label="${title}" required maxlength="38" value="${esc(val)}">`}${polishBtn()}<button class="primary">확인</button></form>`,fn)
  dialog.querySelector('input,textarea').select()
}
const now=()=>new Date().toTimeString().slice(0,5)
function save(kind,obj,detail){
  room[1]=now()
  record(room,kind,room[1],room[2],undefined,obj&&idOf(obj),me,detail)
  if(tool!=='pen')tool='mouse'
  paint()
}
// 로그인과 가입 확인. 프로토타입이라 서버 없이 형식만 검사합니다.
function formError(form,message,names=[]){
  form.querySelectorAll('input').forEach(i=>i.toggleAttribute('aria-invalid',names.includes(i.name)))
  form.querySelectorAll('[aria-invalid]').forEach(i=>i.setAttribute('aria-invalid','true'))
  form.querySelector('.form-error').textContent=message
  form.querySelector(names.length?'[aria-invalid]':'input')?.focus()
}
function checkAccount(form){
  const v=Object.fromEntries(new FormData(form)), blank=Object.keys(v).filter(k=>!v[k].trim())
  if(blank.length)return formError(form,form.id==='login'?'아이디와 비밀번호를 입력해 주세요.':'빈 칸을 모두 채워 주세요.',blank)
  if(form.id==='signup'){
    if(!/^[a-z0-9]{4,20}$/i.test(v.userid))return formError(form,'아이디는 영문과 숫자 4~20자로 정해 주세요.',['userid'])
    if(v.userid.toLowerCase()==='jiho')return formError(form,'이미 쓰고 있는 아이디예요.',['userid'])
    if(v.password.length<8)return formError(form,'비밀번호는 8자 이상이어야 해요.',['password'])
  }
  go('friends')
}
// 채팅 보내기. 피크가 정리한 글이면 표시를 남깁니다. 공용 채팅에서 @피크를 부르면 피크가 답해요.
function post(text,withPeek){
  const time=now(), m=[me,time,text]
  if(withPeek)m.peek=true
  if(!messages().length)launchPlane()
  messages().push(m)
  if(room){room[1]=time;record(room,'채팅',time,room[2],messages().length-1,undefined,me)}
  else if(text.includes('@피크'))botReply(text)
  chat();if(room)seek(-1);$('.log').scrollTop=99999
}
document.addEventListener('submit',e=>{
  if(e.target.id==='login'||e.target.id==='signup'){e.preventDefault();return checkAccount(e.target)}
  if(e.target.id==='find-friend'){
    e.preventDefault()
    const id=e.target.querySelector('input').value.trim().toLowerCase(), j=users.findIndex(([u])=>u===id), n=users[j]?.[1]
    $('.find-result').innerHTML=j<0?'<p>그 아이디를 찾을 수 없어요.</p>':
      `<div class="item">${avatar(n)}<span class="grow">${esc(n)} <small>@${esc(id)}</small></span>${friends.includes(n)?'<small class="state">이미 친구예요</small>':sent.includes(n)?'<small class="state">요청 보냄</small>':btn('request:'+j,'plus','친구 요청','primary small')}</div>`
    return
  }
  if(e.target.id!=='send')return
  e.preventDefault();const m=e.target.querySelector('input').value.trim()
  if(!m)return
  post(m);$('#send input').focus()
})
document.onclick=e=>{
  const a=e.target.closest('[data-a]')?.dataset.a
  if(!a)return
  const [key,id]=a.split(':'),i=+id
  if(!['copylink','polish','usepolish','nopolish','ag'].includes(key))dialog.close()
  switch(key){
    case 'profile':return modal('이서윤',btn('login','logout','로그아웃','outline'))
    case 'close':return
    case 'home':case 'common':case 'login':case 'signup':case 'friends':return go(key)
    case 'google':return go('signup')
    case 'space':space=spaces[i];return go('home')
    case 'open':return go('room',space.rooms[i])
    case 'clearsearch':$('#friend-search').value='';searchFriends('');return $('#friend-search').focus()
    case 'reconnect':return go('room',samples.find(r=>r.demo)||samples[0])
    case 'addspace':return ask('워크스페이스 이름',n=>{space={name:n,initials:initialsOf(n),owner:me,members:[me],rooms:[],messages:[]};spaces.push(space);go('home')})
    case 'addfriend': // 아이디로 찾아서 요청을 보냅니다 (데모 아이디: yunha, minjun, dahye)
      modal('친구 추가','<form id="find-friend"><input aria-label="친구 아이디" placeholder="친구 아이디 (예: dahye)" autocomplete="off" required><button class="primary">찾기</button></form><div class="find-result" role="status"></div>')
      return $('#find-friend input').focus()
    case 'request':dialog.close();return sendRequest(users[i][1])
    case 'invite':return inviteModal()
    case 'join':{ // 초대를 보내면 "초대함", 3초 뒤 상대가 참여한 것처럼
      const n=friends[i], s=space;(s.invited??=[]).push(n);inviteModal()
      return setTimeout(()=>{s.invited.splice(s.invited.indexOf(n),1);s.members.push(n);toast(n+'님이 '+s.name+'에 참여했어요')
        if(dialog.open&&$('dialog .invite')&&space===s)inviteModal();else if(!dialog.open)render()},3000)
    }
    case 'copylink':{const b=e.target.closest('button');navigator.clipboard?.writeText($('dialog .link-row input').value).catch(()=>{});b.textContent='복사됨';return}
    case 'openlink':return go('join')
    case 'joinlink':{
      let s=spaces.find(x=>x.name===linkInvite.space)
      if(!s){s={name:linkInvite.space,initials:initialsOf(linkInvite.space),owner:linkInvite.from,members:[...linkInvite.members,me],rooms:[],messages:[]};spaces.push(s)}
      space=s;toast(s.name+'에 참여했어요');return go('home')
    }
    case 'accept':case 'decline':{
      const [r]=requests.splice(i,1)
      if(key==='decline')return render()
      if(r.type==='invite'){
        space={name:r.space,initials:initialsOf(r.space),owner:r.from,members:[r.from,me],rooms:[],messages:[]};spaces.push(space)
        toast(r.space+'에 참여했어요');return go('home')
      }
      friends.push(r.from)
      return friends.length===1?celebrate():render()
    }
    case 'cancelreq':sent.splice(i,1);return render()
    case 'befriend':return sendRequest(space.members[i])
    case 'leave':return modal(`${esc(space.name)}에서 나갈까요?`,'<p>다시 들어오려면 초대를 받아야 해요.</p><form><button class="primary">나가기</button></form>',()=>{
      spaces.splice(spaces.indexOf(space),1);space=spaces[0];toast('워크스페이스에서 나왔어요');go(space?'home':'noSpaces')})
    case 'create':return ask('새 회의 제목',n=>{space.rooms.unshift([n,now(),[],[]]);go('room',space.rooms[0])})
    case 'rename':return ask('회의 제목 수정',n=>{space.rooms[i][0]=n;space.rooms[i][1]=now();render()},space.rooms[i][0])
    case 'delete':return modal('이 회의를 삭제할까요?',`<p>${esc(space.rooms[i][0])}의 보드와 채팅도 삭제됩니다.</p><form><button class="primary">삭제</button></form>`,()=>{space.rooms.splice(i,1);render()})
    case 'pk':return peekAct(a.slice(3))
    case 'ag':return agentAct(a.slice(3))
    case 'polish':return openPolish(e.target.closest('form'))
    case 'usepolish':$('.polish').apply();return review.sync()
    case 'nopolish':{const f=$('.polish').field;$('.polish').remove();f.focus();return review.sync()}
    case 'bot':return post(botAsks[i])
    case 'minutes':return modal(esc(space.rooms[i][0])+' 회의록',`<div class="minutes">${minutesHtml(space.rooms[i].minutes)}</div>`)
    case 'past':peek.tour=null;return seek(messages()[i].seq)
    case 'prev':return step(-1)
    case 'next':return step(1)
    case 'unit':unit=id;return paint()
    case 'live':return seek(-1)
    case 'play':
      if(timer||!events().length)return seek(past)
      timer=setInterval(()=>seek(past+1,true),1600)
      return seek(past<0||past===events().length?1:past+1,true)
    case 'note':case 'text':return ask(key==='note'?'새 메모':'텍스트 입력',v=>{const o=[key==='note'?'yellow':'plain','',v,220,350,0];room[2].push(o);save(key==='note'?'메모 추가':'텍스트 추가',o)})
    case 'pen':case 'mouse':case 'trash':tool=key;sel.clear();paint();return
    case 'elhist':{ // 우클릭 메뉴에서 열면 메뉴 자리에, 시계 버튼에서 열면 버튼 바로 아래에
      const menu=e.target.closest('.el-pop')?.getBoundingClientRect()
      return showHistory(i,menu?{left:menu.left,bottom:menu.top-6}:e.target.closest('[data-a]').getBoundingClientRect())
    }
    case 'eldelete':return removeEls(id.split(',').map(Number))
    case 'restore':return restoreEls(id.split(',').map(Number))
    case 'why':$('.el-pop')?.remove();return peekWhy(i)
    case 'elseek':return seek(i)
  }
}
document.ondblclick=e=>{
  const el=e.target.closest('.card:not(.ghost)')
  if(!el||past>=0||tool!=='mouse'||e.target.closest('button'))return
  const obj=room[2][el.dataset.id], old=obj[2]
  ask('내용 수정',v=>{if(old===v)return;obj[2]=v;save('내용 수정',obj,`"${short(old)}" → "${short(v)}"`)},old)
}
// 우클릭 메뉴: 변경 이력 보기, 삭제
document.addEventListener('contextmenu',e=>{
  const el=e.target.closest('#paper [data-el]')
  if(!el)return
  e.preventDefault()
  if(!sel.has(+el.dataset.el)){sel=new Set([+el.dataset.el]);markSelected()}
  const ids=[...sel].join(','), n=sel.size>1?sel.size+'개 ':''
  popup(past>=0?btn('restore:'+ids,'undo',n+'현재로 가져오기'):
    (n?'':btn('elhist:'+ids,'clock','변경 이력 보기')+btn('why:'+ids,'spark','왜 이렇게 됐어?'))+btn('eldelete:'+ids,'trash',n+'삭제','danger'),{left:e.clientX,bottom:e.clientY-6})
})
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.el-pop'))$('.el-pop')?.remove()})
// 캔버스 단축키: Esc 선택 해제, Delete 선택 삭제, Ctrl+A 전체 선택
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){if($('.el-pop'))return $('.el-pop').remove();sel.clear();return markSelected()}
  if(page!=='room'||!room||dialog.open||e.target.closest('input,textarea,[contenteditable]'))return
  if((e.key==='Delete'||e.key==='Backspace')&&sel.size&&past<0){e.preventDefault();removeEls([...sel])}
  if(e.key.toLowerCase()==='a'&&(e.ctrlKey||e.metaKey)){e.preventDefault();sel=new Set([...document.querySelectorAll('#paper [data-el]')].map(n=>+n.dataset.el));markSelected()}
})
document.onpointerdown=e=>{
  if(e.target.matches('.scrubber input'))startScrub(e)
  const p=e.target.closest('#paper')
  if(!p||e.button||e.target.closest('button,.ghost'))return
  const el=e.target.closest('[data-el]'),r=p.getBoundingClientRect(),s=r.width/840
  const xy=a=>[(a.clientX-r.left)/s,(a.clientY-r.top)/s]
  if(past<0&&tool==='trash'&&el)return removeEl(+el.dataset.el)
  if(past<0&&tool==='pen'){
    let d=['line','','M'+xy(e).join(' ')+' l0.01 0']
    room[2].push(d)
    document.onpointermove=a=>{d[2]+=' L'+xy(a).join(' ');paint()}
    document.onpointerup=()=>{document.onpointermove=document.onpointerup=null;save('펜 획',d)}
    return
  }
  // 선택: Ctrl(또는 Shift)+클릭으로 추가/해제, Shift+빈 곳 드래그로 범위 선택. 과거 시점에서도 고를 수 있어요.
  const id=el&&+el.dataset.el
  if(el&&(e.ctrlKey||e.metaKey||e.shiftKey)){sel.has(id)?sel.delete(id):sel.add(id);return markSelected()}
  if(!el){if(e.shiftKey)return marquee(e,p);sel.clear();return markSelected()}
  if(past>=0||!el.classList.contains('card')){sel=new Set([id]);return markSelected()}
  // 메모 드래그: 선택된 여러 개 중 하나를 잡으면 같이 움직여요 (펜 획은 제외)
  const group=(sel.has(id)&&sel.size>1?[...sel]:[id]).map(k=>room[2].find(o=>o[6]===k)).filter(o=>o&&o[0]!=='line')
  const start=group.map(o=>[o[3],o[4]])
  let moved=false
  document.onpointerup=()=>{
    document.onpointermove=document.onpointerup=null
    if(!moved){sel=new Set([id]);return markSelected()}
    group.forEach((o,j)=>{if(start[j][0]!==o[3]||start[j][1]!==o[4])save('이동',o)})
  }
  document.onpointermove=a=>{
    moved=true
    group.forEach((o,j)=>{
      o[3]=Math.max(90,Math.min(750,start[j][0]+(a.clientX-e.clientX)/s))
      o[4]=Math.max(80,Math.min(440,start[j][1]+(a.clientY-e.clientY)/s))
      const n=$(`#paper [data-el="${o[6]}"]`);n.style.left=o[3]+'px';n.style.top=o[4]+'px'
    })
  }
}
document.onpointercancel=()=>document.onpointerup?.()
