// 내 AI 에이전트 부르기: 멤버 초대 안의 한 줄에서 시작해 한 화면에 한 가지씩만 묻습니다.
// 고르기 → 부탁할 일 → 초대장 복사 → 기다리기. 연결 방식은 서비스에 맞춰 정하고 사용자에게 묻지 않아요.
// 에이전트는 회의마다 따로 부르고(room.agents), 언제나 "주인의 서비스" 이름과 네모난 아바타로 보입니다.
const agentServices=[['뮤즈','api'],['피클','browser'],['닷츠','api'],['클로드','api']] // [서비스, 기본 연결 방식]
const agentSite='https://meetingpeek.example.com'
const agent={service:'',mode:'api',inv:null} // 지금 부르고 있는 에이전트
let agentTimer,agentIds=0

const agentName=a=>`${a.owner}의 ${a.service}`
// 아는 서비스는 앱스토어의 앱 아이콘, 처음 보는 서비스는 빼꼼 내다보는 친구. 색은 이름마다 정해져 있어요.
// 파랑은 피크, 초록은 피클과 헷갈려서 쓰지 않습니다. 닷츠는 ChatGPT 안에서 쓰는 에이전트라 ChatGPT 아이콘이에요.
const agentLogos={'뮤즈':'logos/muse.png','피클':'logos/pickle.png','닷츠':'logos/dots.png','클로드':'logos/claude.png'}
const buddyColors=[['#ffe1e6','#ff8a9f'],['#fff0bd','#ffbf2e'],['#e8e1ff','#a48bf5'],['#ffe5d3','#ff9a5c']] // [배경, 몸]
function agentAvatar(service,title=''){
  const src=agentLogos[service], tip=title?` title="${esc(title)}"`:''
  const [back,body]=buddyColors[[...service].reduce((n,c)=>n+c.codePointAt(0),0)%buddyColors.length]
  const art=src?`<img src="${src}" alt="">`:service?`<svg viewBox="0 0 32 32" style="background:${back}"><circle cx="16" cy="25" r="13" fill="${body}"/>
    <g fill="white"><circle cx="11.5" cy="20" r="3.8"/><circle cx="20.5" cy="20" r="3.8"/></g><g fill="var(--ink)"><circle cx="12.5" cy="19.2" r="2"/><circle cx="21.5" cy="19.2" r="2"/></g></svg>`:icon('plus')
  return `<i class="avatar agent${service?'':' blank'}"${tip} aria-hidden="true">${art}</i>`
}
// 회의 헤더: 넷까지는 모두, 더 많으면 셋과 +N. 같은 서비스가 여럿이면 서로 다른 서비스를 먼저 보여줘요.
function agentStack(list){
  const first=list.filter((a,i)=>list.findIndex(b=>b.service===a.service)===i)
  const order=[...first,...list.filter(a=>!first.includes(a))], show=order.length>4?3:4, rest=order.slice(show)
  return order.slice(0,show).map(a=>agentAvatar(a.service,agentName(a))).join('')+
    (rest.length?`<i class="avatar agent more" title="${esc(rest.map(agentName).join(', '))}" aria-hidden="true">+${rest.length}</i>`:'')
}
const agentsIn=r=>r.agents??=[]
const joinedAgents=r=>agentsIn(r).filter(a=>a.joined)
// 다른 사람이 부르는 중인 에이전트는 들어온 뒤에만 보여요.
const seenAgents=()=>agentsIn(room).filter(a=>a.joined||a.owner===me)
const agentToken=()=>'mpa_'+crypto.getRandomValues(new Uint32Array(2)).join('')
// 받침에 맞는 조사. 한글이 아니면 받침이 없는 것으로 봅니다.
const josa=(word,[a,b])=>{const c=word.charCodeAt(word.length-1)-0xac00;return word+(c>=0&&c<11172&&c%28?a:b)}

/* 부르기 */
function agentModal(scene,title,html,back){
  if(dialog.open)dialog.close()
  modal(`${back?btn(back,'back','','agent-back','이전'):''}${title}`,`<div class="agent-step" data-agent="${scene}">${html}</div>`)
  review.sync()
}
// 멤버 초대 맨 아래 한 줄. 에이전트는 회의에 부르는 것이라 회의 안에서만 보입니다.
function agentEntry(){
  const on=joinedAgents(room), wait=seenAgents().find(a=>!a.joined)
  const text=on.length>1?`${on.length}개 참여 중`:on.length?`${agentName(on[0])} 참여 중`:wait?`${wait.service} 기다리는 중`:'내가 쓰는 에이전트를 이 회의에 불러요'
  return btn('ag:open','',`<span class="grow"><b>AI 에이전트</b><small>${esc(text)}</small></span>${icon('back')}`,'agent-entry','AI 에이전트')
}
function agentList(){
  // 내가 부른 에이전트를 먼저
  const rows=seenAgents().sort((a,b)=>(b.owner===me)-(a.owner===me)).map(a=>`<div class="item">${agentAvatar(a.service)}<span class="grow">${esc(agentName(a))}<small>${a.joined?a.read?'읽기만 하는 중':'참여 중':'기다리는 중'}</small></span>${
    !a.joined?btn('ag:invite:'+a.id,'','초대장','outline small'):a.owner===me||space.owner===me?btn('ag:remove:'+a.id,'','내보내기','outline small',agentName(a)+' 내보내기'):''}</div>`).join('')
  agentModal('agentList','AI 에이전트',`<div class="agent-list">${rows}</div>${btn('ag:new','plus','에이전트 부르기','outline agent-wide')}`,'ag:members')
}
function agentPick(){
  const used=s=>agentsIn(room).some(a=>a.owner===me&&a.service===s)
  const row=(action,service,label)=>btn(action,'',`${agentAvatar(service)}<span class="grow">${label}</span>${icon('back')}`,'agent-row',label)
  agentModal('agentInvite','누구를 부를까요?',agentServices.map(([s],i)=>used(s)?
    `<div class="agent-row">${agentAvatar(s)}<span class="grow">${s}</span><small>이미 불렀어요</small></div>`:row('ag:pick:'+i,s,s)).join('')+
    row('ag:other','','다른 에이전트'),seenAgents().length?'ag:list':'ag:members')
}
function agentOther(){
  agentModal('agentInvite','어떤 에이전트인가요?',`<form id="agent-other"><input aria-label="에이전트 서비스 이름" placeholder="서비스 이름" maxlength="12" autocomplete="off" required><button class="primary">다음</button></form><p class="form-error" role="alert"></p>`,'ag:new')
  $('#agent-other input').focus()
}
function agentAsk(){
  agentModal('agentRole',`${esc(agent.service)}에게 부탁할 일`,`<form id="agent-ask">
    <textarea aria-label="부탁할 일 (선택)" rows="3" maxlength="300" placeholder="예: 빠진 예외가 보이면 짧게 알려 줘 (비워 둬도 돼요)"></textarea>
    <label><input type="checkbox"> 채팅에 쓰지 않고 읽기만 하기</label>
    <button class="primary">초대장 만들기</button></form>`,'ag:new')
  $('#agent-ask textarea').focus()
}
function agentLetter(a){
  return [`MeetingPeek 회의에 '${agentName(a)}'로 참여해 줘.`,`회의: ${room[0]}`,a.role&&`부탁할 일: ${a.role}`,a.read&&'채팅에는 쓰지 말고 읽기만 해 줘.',
    ...a.mode==='browser'?[`아래 링크를 브라우저로 열어 줘. 한 번만 열 수 있어.`,`${agentSite}/agent/${a.token}`]:
      ['아래 안내를 읽고 그대로 따라 해 줘.',`${agentSite}/api/agent/guide/${a.token}`,`요청 헤더: X-Agent-Token: ${a.token}`]].filter(Boolean).join('\n')
}
// 자동 복사가 막힌 브라우저에서는 내용을 펼쳐 직접 복사하게 합니다.
function agentHandoff(manual){
  const a=agent.inv
  agentModal('agentDone',`${esc(a.service)}에게 초대장 전하기`,`<p${manual?' role="alert"':''}>${manual?'자동으로 복사하지 못했어요. 아래 내용을 직접 복사해':'초대장을 복사해서'} ${esc(a.service)} 대화창에 붙여넣어 주세요.</p>
    ${manual?btn('ag:sent','','붙여넣었어요','primary agent-wide'):btn('ag:copy','','초대장 복사','primary agent-wide')}
    <details${manual?' open':''}><summary>초대장 내용 보기</summary><pre>${esc(agentLetter(a))}</pre></details>
    <small>${a.mode==='browser'?'한 번만 열 수 있고 5분 뒤에 닫혀요.':'이 회의에서만 2시간 동안 쓸 수 있어요.'}</small>`,'ag:list')
  if(manual)getSelection().selectAllChildren($('.agent-step pre'))
}
function agentWait(copied){
  const a=agent.inv
  agentModal('agentWait','',`${vignette('search',`${esc(josa(a.service,'을를'))} 기다리고 있어요`,`<p>${copied?'초대장을 복사했어요. 대화창에 붙여넣어 주세요.<br>':''}창을 닫아도 들어오면 알려 드려요.</p>`)}
    <div class="agent-actions">${btn('ag:copy','','다시 복사','outline small')}${btn('ag:cancel','','초대 취소','outline small')}</div>
    ${a.mode==='api'?btn('ag:switch','','못 들어오면 웹 링크로 바꾸기','agent-text'):''}`,'ag:list')
}
async function agentCopy(){
  const a=agent.inv, r=room
  try{await navigator.clipboard.writeText(agentLetter(a))}
  catch{return agentHandoff(true)}
  if(room===r&&agentsIn(r).includes(a))agentSent(true)
}
// 데모: 붙여넣은 것처럼 5초 뒤 들어와 한마디 합니다.
function agentSent(copied){
  const a=agent.inv, r=room
  agentWait(copied)
  clearTimeout(agentTimer)
  agentTimer=setTimeout(()=>agentJoin(r,a),5000)
}
function agentJoin(r,a){
  if(!agentsIn(r).includes(a)||a.joined)return
  a.joined=now()
  const scene=dialog.open&&$('dialog [data-agent]')?.dataset.agent
  if(room===r){
    if(agent.inv===a&&(scene==='agentWait'||scene==='agentDone'))dialog.close()
    else if(scene==='agentList')agentList()
    agentHeader()
  }
  toast(`${josa(agentName(a),'이가')} 들어왔어요`)
  if(!a.read)agentTimer=setTimeout(()=>agentsIn(r).includes(a)&&agentSay(r,a,'안녕하세요. 지금까지의 보드와 대화를 읽었어요.'),2000)
}
const agentHeader=()=>{const b=$('.work .members');if(b)b.outerHTML=membersBtn()}
function agentSay(r,a,text){
  const time=now(), m=[agentName(a),time,text]
  m.agent=a.service
  r[3].push(m);r[1]=time
  record(r,'채팅',time,r[2],r[3].length-1,undefined,m[0])
  if(room!==r||!$('.log'))return
  // 쓰던 글과 보고 있던 시점은 그대로 둡니다.
  const old=$('#send input'), draft=old.value, focused=document.activeElement===old, top=$('.log').scrollTop
  chat();paint()
  $('#send input').value=draft;if(focused)$('#send input').focus()
  $('.log').scrollTop=past<0?99999:top
}
function agentRemove(a){
  agentModal('agentRemove',`${esc(josa(agentName(a),'을를'))} 내보낼까요?`,`<p>지금까지 한 말은 채팅에 남아요.</p>${btn('ag:out:'+a.id,'','내보내기','primary agent-wide')}`,'ag:list')
}
function agentDrop(a){
  clearTimeout(agentTimer)
  room.agents=agentsIn(room).filter(x=>x!==a)
  agentHeader()
}

/* 버튼. 'ag:동작:값' */
function agentAct(rest){
  const [act,val]=rest.split(':'), a=room&&agentsIn(room).find(x=>x.id===+val)
  switch(act){
    case 'members':dialog.close();return inviteModal()
    case 'open':case 'list':return seenAgents().length?agentList():agentPick()
    case 'new':return agentPick()
    case 'other':return agentOther()
    case 'pick':[agent.service,agent.mode]=agentServices[val];return agentAsk()
    case 'invite':agent.inv=a;return a?agentHandoff():agentList()
    case 'copy':return agentCopy()
    case 'sent':return agentSent()
    case 'switch': // 새 초대장을 만들고 앞의 것은 못 쓰게 합니다
      clearTimeout(agentTimer);Object.assign(agent.inv,{mode:'browser',token:agentToken()});return agentHandoff()
    case 'cancel':agentDrop(agent.inv);dialog.close();return toast('초대를 취소했어요')
    case 'remove':return agentRemove(a)
    case 'out':agentDrop(a);dialog.close();return toast(`${josa(agentName(a),'을를')} 내보냈어요`)
    case 'leave':samples[0].agents=agentsIn(samples[0]).filter(x=>x.mode!=='browser');return go('agentClosed')
  }
}
document.addEventListener('submit',e=>{
  const id=e.target.id
  if(!['agent-other','agent-ask','agent-send'].includes(id))return
  e.preventDefault()
  const field=e.target.querySelector('input:not([type=checkbox]),textarea'), text=field.value.trim()
  if(id==='agent-other'){
    if(!text)return
    if(agentsIn(room).some(a=>a.owner===me&&a.service===text)){$('.agent-step .form-error').textContent='이미 부른 에이전트예요.';return field.focus()}
    Object.assign(agent,{service:text,mode:'api'})
    return agentAsk()
  }
  if(id==='agent-ask'){
    agent.inv={id:++agentIds,owner:me,service:agent.service,mode:agent.mode,read:e.target.querySelector('[type=checkbox]').checked,role:text,token:agentToken()}
    agentsIn(room).push(agent.inv)
    return agentHandoff()
  }
  if(!text)return
  agentSay(samples[0],webAgent(),text)
  render();scrollTo(0,document.body.scrollHeight);$('#agent-send textarea').focus()
})

/* 브라우저로 들어온 에이전트의 화면 (/agent/{token}). 사람 화면으로 나가는 링크는 두지 않습니다. */
const webAgent=()=>agentsIn(samples[0]).find(a=>a.joined&&a.mode==='browser')
function agentPage(){
  const r=samples[0], a=webAgent()
  if(!a)return agentStop('agentClosed')
  return `<main class="agent-page"><div class="row"><h1 class="grow">${esc(r[0])}</h1>${btn('ag:leave','','나가기','outline small')}</div>
    <p>${esc(agentName(a))} 자격으로 참여하고 있어요.${a.role?` 부탁받은 일: ${esc(a.role)}`:''}</p>
    <h2>보드</h2><ul>${r[2].filter(o=>o[0]!=='line').map(o=>`<li>${esc(o[2].replaceAll('\n',' '))}</li>`).join('')}</ul>
    <h2>채팅</h2><ol>${r[3].map(m=>`<li class="msg">${m.agent?agentAvatar(m.agent):avatar(m[0])}<div><b>${esc(m[0])}</b> <small>${m[1]}</small>${m.agent?'<small>AI 에이전트</small>':''}<p class="bubble">${esc(m[2])}</p></div></li>`).join('')}</ol>
    ${a.read?'<p>읽기만 할 수 있는 초대예요.</p>':`<form id="agent-send"><textarea aria-label="메시지" rows="1" maxlength="400" required placeholder="메시지 입력..."></textarea><button class="primary" aria-label="전송">${icon('send')}</button></form>`}</main>`
}
// 막힌 화면. 누구의 어떤 회의인지, 왜 닫혔는지는 자세히 알려 주지 않아요.
function agentStop(kind){
  const [title,text]=kind==='agentBlocked'?['에이전트만 쓰는 링크예요','이 탭을 닫고, 원래 쓰던 MeetingPeek에서 회의를 열어 주세요.']:['닫힌 링크예요','이미 썼거나 시간이 지났어요. 부른 사람에게 새 초대장을 받아 주세요.']
  return `<main class="center dots"><article class="welcome">${character('lost')}<h1>${title}</h1><p>${text}</p></article></main>`
}

/* 디자인 검토 메뉴에서 바로 여는 장면 */
const agentScreens={
  agentEntry:'멤버 초대 안의 입구',agentInvite:'1. 누구를 부를지',agentRole:'2. 부탁할 일',agentDone:'3. 초대장 전하기',agentWait:'4. 기다리기',
  agentChat:'회의에 들어온 에이전트',agentMany:'에이전트가 많을 때',agentList:'부른 에이전트 목록',agentRemove:'내보내기',
  agentView:'에이전트가 보는 화면 (/agent)',agentBlocked:'사람이 링크를 연 경우',agentClosed:'닫힌 링크'
}
const agentPages=['agentView','agentBlocked','agentClosed']
// 화면을 그리기 전에 예시 에이전트를 준비합니다. 다른 장면에는 남기지 않아요.
function agentSeed(key){
  const r=samples[0]
  clearTimeout(agentTimer)
  while(r[3].at(-1)?.sample&&r.events.at(-1).message===r[3].length-1){r[3].pop();r.events.pop()}
  r.agents=[]
  if(!['agentChat','agentMany','agentList','agentRemove','agentView'].includes(key))return
  r.agents=[{id:++agentIds,owner:me,service:'뮤즈',mode:'api',role:'',joined:'14:33'},
    {id:++agentIds,owner:'박지호',service:'피클',mode:'browser',role:'초대 링크 만료 시간의 대안을 정리해 줘.',joined:'14:33'},
    {id:++agentIds,owner:'최민준',service:'모아봇',mode:'api',role:'',joined:'14:33'}]
  if(key==='agentMany')r.agents.push(...[['최민준','뮤즈'],['최민준','클로드'],['박지호','닷츠'],['박지호','뮤즈'],['이서윤','도우미']]
    .map(([owner,service])=>({id:++agentIds,owner,service,mode:'api',role:'',joined:'14:34'})))
  if(r[3].at(-1).agent)return
  const m=[agentName(r.agents[0]),'14:33','초대 링크는 24시간 뒤에 닫고, 닫힌 링크를 열면 다시 요청하게 하면 어떨까요?']
  m.agent='뮤즈';m.sample=true
  r[3].push(m)
  record(r,'채팅','14:33',r[2],r[3].length-1,undefined,m[0])
}
function agentShow(key){
  if(agentPages.includes(key))return
  if(key==='agentChat'||key==='agentMany'){$('.log').scrollTop=99999;return}
  if(key==='agentEntry')return inviteModal()
  if(key==='agentList')return agentList()
  if(key==='agentRemove')return agentRemove(room.agents[0])
  if(key==='agentInvite')return agentPick()
  ;[agent.service,agent.mode]=agentServices[0]
  if(key==='agentRole')return agentAsk()
  agent.inv={id:++agentIds,owner:me,service:agent.service,mode:agent.mode,read:false,role:'빠진 예외가 보이면 짧게 알려 줘.',token:agentToken()}
  room.agents=[agent.inv]
  return key==='agentDone'?agentHandoff():agentWait()
}
function agentScene(){
  if(agentPages.includes(page))return page
  if(dialog.open)return $('dialog .agent-entry')?'agentEntry':$('dialog [data-agent]')?.dataset.agent??''
  return room?.demo&&past<0&&room[3].at(-1).agent&&!peekScene()?joinedAgents(room).length>4?'agentMany':'agentChat':''
}
