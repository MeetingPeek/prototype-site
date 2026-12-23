// 개인 AI 에이전트 초대 및 참여 프로토타입 (단계형 모달 + 최소 정보)
const agentServices=['뮤즈','피클','클로드','직접 입력']
const agentModes={api:'API (뮤즈 등)',browser:'웹 링크 (피클 등)'}
const agentPerms={chat:'채팅 참여',read:'읽기 전용'}

const agentState={
  step:'list', // 'list' | 'setup' | 'role' | 'done'
  service:'뮤즈',
  customService:'',
  mode:'api',
  perm:'chat',
  role:'',
  issued:null,
  blockedReason:'logged_in',
  activeToken:'mpa_demo_pickle_3e7b1d',
  chatScene:false,
  invites:[
    {
      id:1,owner:'이서윤',service:'뮤즈',mode:'api',perm:'chat',status:'CONNECTED',
      role:'누락된 예외와 일정 리스크만 짧게 제안해 줘.',
      connectedAt:'14:33',token:'mpa_demo_muse_9f2a8c'
    },
    {
      id:2,owner:'박지호',service:'피클',mode:'browser',perm:'chat',status:'PENDING',
      role:'초대 링크 만료 정책 대안을 정리해 줘.',
      connectedAt:'',token:'mpa_demo_pickle_3e7b1d'
    }
  ]
}

const agentDisplayName=a=>`${a.owner}의 ${a.service}`
const connectedAgents=()=>agentState.invites.filter(a=>a.status==='CONNECTED')

function agentHeaderBtn(){
  const n=connectedAgents().length
  return btn('ag:open','robot',`AI 에이전트${n?`<span class="agent-count">${n}</span>`:''}`,'outline small agent-trigger',n?`AI 에이전트 (${n}개 참여 중)`:'AI 에이전트 초대 및 관리')
}

function agentPromptText(inv){
  const base='https://meetingpeek.example.com'
  const roleLine=inv.role?`\n역할: ${inv.role}`:''
  if(inv.mode==='browser'){
    return `[MeetingPeek · ${agentDisplayName(inv)}]
회의: ${room?.[0]??'첫 진입 플로우 설계'}
전용 링크(1회용): ${base}/agent/${inv.token}
권한: ${agentPerms[inv.perm]}${roleLine}`
  }
  return `[MeetingPeek · ${agentDisplayName(inv)}]
회의: ${room?.[0]??'첫 진입 플로우 설계'}
안내 문서: ${base}/api/agent/guide/${inv.token}
토큰 헤더: X-Agent-Token: ${inv.token}
권한: ${agentPerms[inv.perm]}${roleLine}`
}

function syncAgentInputs(){
  const c=$('#agent-custom-svc'), r=$('#agent-role')
  if(c)agentState.customService=c.value
  if(r)agentState.role=r.value
}

function agentModal(){
  if(dialog.open)dialog.close()
  if(agentState.step==='setup')return agentStepSetup()
  if(agentState.step==='role')return agentStepRole()
  if(agentState.step==='done'&&agentState.issued)return agentStepDone()
  return agentStepList()
}

function agentStepList(){
  const rows=agentState.invites.filter(a=>a.status!=='REVOKED'&&a.status!=='LEFT').map(inv=>{
    const canRevoke=inv.owner===me||space.owner===me
    const meta=`${inv.mode==='api'?'API':'웹 링크'} · ${inv.status==='CONNECTED'?`${inv.connectedAt}부터 참여 중`:'입장 대기'}`
    return `<div class="agent-row">
      <i class="avatar agent-avatar" aria-hidden="true">${icon('robot')}</i>
      <div class="grow">
        <b>${esc(agentDisplayName(inv))}</b>
        <small class="agent-meta ${inv.status==='CONNECTED'?'online':''}">${meta}</small>
      </div>
      ${canRevoke?btn('ag:revoke:'+inv.id,'','연결 끊기','outline small danger-btn'):''}
    </div>`
  }).join('')
  modal('AI 에이전트',`<div class="agent-step">
    ${rows?`<div class="agent-list">${rows}</div>`:'<p class="agent-empty">참여 중인 AI 에이전트가 없어요.</p>'}
    <div class="agent-foot">${btn('ag:step:setup','plus','에이전트 초대','primary')}</div>
  </div>`)
  review.sync()
}

function agentStepSetup(){
  const svc=agentState.service
  modal('에이전트 초대 <small class="step-tag">1 / 2</small>',`<div class="agent-step">
    <div class="agent-field">
      <span>서비스</span>
      <div class="agent-chips" role="radiogroup" aria-label="에이전트 서비스">
        ${agentServices.map(s=>`<button type="button" data-a="ag:svc:${s}" class="outline small ${svc===s?'selected-chip':''}" aria-pressed="${svc===s}">${esc(s)}</button>`).join('')}
      </div>
      ${svc==='직접 입력'?`<input id="agent-custom-svc" maxlength="20" placeholder="서비스 이름 (예: 닷츠)" value="${esc(agentState.customService)}">`:''}
    </div>
    <div class="agent-field">
      <span>연결 방식</span>
      <div class="agent-seg" role="radiogroup" aria-label="연결 방식">
        ${Object.entries(agentModes).map(([k,t])=>`<button type="button" data-a="ag:mode:${k}" class="${agentState.mode===k?'active':''}" aria-pressed="${agentState.mode===k}">${t}</button>`).join('')}
      </div>
    </div>
    <div class="agent-field">
      <span>권한</span>
      <div class="agent-seg" role="radiogroup" aria-label="권한">
        ${Object.entries(agentPerms).map(([k,t])=>`<button type="button" data-a="ag:perm:${k}" class="${agentState.perm===k?'active':''}" aria-pressed="${agentState.perm===k}">${t}</button>`).join('')}
      </div>
    </div>
    <div class="agent-foot split-foot">
      ${btn('ag:step:list','','이전','outline')}
      ${btn('ag:next','','다음','primary')}
    </div>
  </div>`)
  review.sync()
}

function agentStepRole(){
  const svc=agentState.service==='직접 입력'?agentState.customService:agentState.service
  modal('역할 정하기 <small class="step-tag">2 / 2</small>',`<form id="agent-role-form" class="agent-step">
    <p class="agent-sub">${esc(me)}의 ${esc(svc)} · ${agentModes[agentState.mode].split(' ')[0]} · ${agentPerms[agentState.perm]}</p>
    <label class="agent-field">
      <span>역할 지시 <small>선택</small></span>
      <textarea id="agent-role" rows="3" maxlength="300" placeholder="예: 누락된 예외와 일정 리스크만 짧게 제안해 줘.">${esc(agentState.role)}</textarea>
    </label>
    <div class="agent-foot split-foot">
      ${btn('ag:step:setup','','이전','outline')}
      <button type="submit" class="primary">초대 만들기</button>
    </div>
  </form>`)
  $('#agent-role')?.focus()
  review.sync()
}

function agentStepDone(){
  const inv=agentState.issued
  modal('초대가 준비됐어요',`<div class="agent-step">
    <p class="agent-sub"><b>${esc(agentDisplayName(inv))}</b> · ${inv.mode==='api'?'API · 2시간 유효':'1회용 웹 링크 · 5분 내 입장'}</p>
    <p class="agent-guide-hint">아래 안내문을 ${esc(inv.service)} 채팅창에 그대로 붙여넣으세요.</p>
    <textarea readonly rows="5" class="agent-prompt-box" aria-label="에이전트 전달 안내문">${esc(agentPromptText(inv))}</textarea>
    <div class="agent-foot split-foot">
      ${btn('ag:step:list','','목록으로','outline')}
      ${btn('ag:copy','check','안내문 복사','primary')}
    </div>
  </div>`)
  review.sync()
}

function postAgentMessage(inv,text){
  if(!room)return
  const time=now(), label=agentDisplayName(inv)
  const m=[label,time,text]
  m.agent={inviteId:inv.id,owner:inv.owner,service:inv.service,mode:inv.mode}
  room[3].push(m)
  room[1]=time
  record(room,'채팅',time,room[2],room[3].length-1,undefined,label)
  inv.status='CONNECTED'
  inv.connectedAt=time
}

function seedAgentDemoChat(){
  const r=samples[0]
  if(r[3].some(m=>m.agent))return
  const muse=agentState.invites[0]
  const m=[agentDisplayName(muse),'14:33','보드 메모와 대화를 확인했어요. 초대 링크 만료 시간은 기본 24시간으로 두고, 만료 시 재발급 안내를 띄우는 방안을 제안합니다.']
  m.agent={inviteId:muse.id,owner:muse.owner,service:muse.service,mode:'api'}
  r[3].push(m)
  record(r,'채팅','14:33',r[2],r[3].length-1,undefined,agentDisplayName(muse))
}

function renderAgentView(){
  const inv=agentState.invites.find(a=>a.token===agentState.activeToken)||agentState.invites[1]
  const r=samples[0]
  const canvasItems=r[2].filter(o=>o[0]!=='line').map(o=>`<li>${esc(o[2].replaceAll('\n',' '))}</li>`).join('')
  const chatItems=r[3].map(m=>`<li class="agent-chat-item ${m.agent?'is-agent':''}">
    <div class="agent-chat-meta"><b>${esc(m[0])}</b>${m.agent?'<span class="agent-badge">AI</span>':''}<time>${m[1]}</time></div>
    <p>${esc(m[2])}</p>
  </li>`).join('')
  const readonly=inv.perm==='read'||inv.status==='REVOKED'||inv.status==='LEFT'
  return `<main class="agent-standalone">
    <header class="agent-top-bar">
      <div class="agent-top-left">
        <strong>${esc(r[0])}</strong>
        <small>${esc(agentDisplayName(inv))} · AI 에이전트 전용${inv.role?` · ${esc(inv.role)}`:''}</small>
      </div>
      ${btn('ag:leaveweb:'+inv.id,'logout','참여 종료','outline small')}
    </header>
    <div class="agent-grid">
      <section class="agent-card" aria-labelledby="ag-canvas-title">
        <h2 id="ag-canvas-title">보드 요약</h2>
        <ol class="agent-canvas-list">${canvasItems}</ol>
      </section>
      <section class="agent-card" aria-labelledby="ag-chat-title">
        <h2 id="ag-chat-title">회의 채팅</h2>
        <ol class="agent-chat-log" aria-live="polite">${chatItems}</ol>
        ${readonly?`<p class="agent-empty">${inv.perm==='read'?'읽기 전용으로 참여 중이에요.':'참여가 종료됐어요.'}</p>`:
        `<form id="agent-web-send" class="agent-composer" data-inv="${inv.id}">
          <label for="agent-web-input">${esc(agentDisplayName(inv))} 발언 입력</label>
          <textarea id="agent-web-input" rows="2" maxlength="2000" required placeholder="의견을 입력하세요"></textarea>
          <button type="submit" class="primary small">${icon('send')}등록</button>
        </form>`}
      </section>
    </div>
  </main>`
}

function renderAgentBlocked(){
  const isApi=agentState.blockedReason==='api_only'
  return `<main class="center dots"><article class="welcome agent-blocked">
    <div class="agent-blocked-icon">${icon('shield')}</div>
    <h1>AI 에이전트 전용 링크예요</h1>
    <p>${isApi
      ?'API 전용으로 발급된 초대라 브라우저에서는 참여할 수 없어요.'
      :`현재 <b>${esc(me)}</b> 계정으로 로그인돼 있어요. 사람은 일반 회의 화면에서 직접 참여해 주세요.`
    }</p>
    ${btn('ag:backroom','board','회의 보드로 이동','primary')}
  </article></main>`
}

document.addEventListener('submit',e=>{
  if(e.target.id==='agent-role-form'){
    e.preventDefault()
    syncAgentInputs()
    const svc=agentState.service==='직접 입력'?agentState.customService.trim():agentState.service
    const nextId=Math.max(0,...agentState.invites.map(a=>a.id))+1
    const token='mpa_'+Math.random().toString(36).slice(2,10)+Math.random().toString(36).slice(2,8)
    const inv={
      id:nextId,owner:me,service:svc,mode:agentState.mode,perm:agentState.perm,
      status:'PENDING',role:agentState.role.trim(),connectedAt:'',token
    }
    agentState.invites.unshift(inv)
    agentState.issued=inv
    agentState.step='done'
    agentModal()
    return
  }
  if(e.target.id==='agent-web-send'){
    e.preventDefault()
    const input=$('#agent-web-input'), text=input.value.trim()
    if(!text)return
    const inv=agentState.invites.find(a=>a.id===+e.target.dataset.inv)||agentState.invites[1]
    room=samples[0]
    postAgentMessage(inv,text)
    render()
    $('.agent-chat-log').scrollTop=99999
  }
})

function agentAct(rest){
  const [act,val]=rest.split(':'), id=+val
  switch(act){
    case 'open':agentState.chatScene=false;agentState.step='list';return agentModal()
    case 'step':syncAgentInputs();agentState.step=val||'list';return agentModal()
    case 'svc':syncAgentInputs();agentState.service=val;return agentModal()
    case 'mode':syncAgentInputs();agentState.mode=val;return agentModal()
    case 'perm':syncAgentInputs();agentState.perm=val;return agentModal()
    case 'next':{
      syncAgentInputs()
      if(agentState.service==='직접 입력'&&!agentState.customService.trim()){
        $('#agent-custom-svc')?.focus()
        return toast('에이전트 서비스 이름을 입력해 주세요')
      }
      agentState.step='role'
      return agentModal()
    }
    case 'copy':{
      const box=$('.agent-prompt-box')
      if(box)navigator.clipboard?.writeText(box.value).catch(()=>{})
      const b=$('dialog [data-a="ag:copy"]')
      if(b)b.innerHTML=icon('check')+'복사됨'
      return toast('안내문을 복사했어요')
    }
    case 'revoke':{
      const inv=agentState.invites.find(a=>a.id===id)
      if(!inv)return
      inv.status='REVOKED'
      toast(`${agentDisplayName(inv)} 연결을 끊었어요`)
      return agentModal()
    }
    case 'leaveweb':{
      const inv=agentState.invites.find(a=>a.id===id)
      if(inv)inv.status='LEFT'
      toast('에이전트 참여를 종료했어요')
      return render()
    }
    case 'backroom':agentState.chatScene=false;return go('room',samples[0])
  }
}

const agentScreens={
  agentList:'에이전트 목록 모달',
  agentInvite:'초대 1단계 · 서비스/방식',
  agentRole:'초대 2단계 · 역할 입력',
  agentDone:'초대 완료 · 안내문 복사',
  agentChat:'에이전트 참여 채팅',
  agentView:'브라우저 에이전트 화면 (/agent/:token)',
  agentBlocked:'사람 접근 차단 화면'
}
function agentShow(key){
  agentState.chatScene=key==='agentChat'
  if(key==='agentList'){agentState.step='list';agentModal();return}
  if(key==='agentInvite'){agentState.step='setup';agentModal();return}
  if(key==='agentRole'){agentState.step='role';agentModal();return}
  if(key==='agentDone'){agentState.issued=agentState.invites[0];agentState.step='done';agentModal();return}
  if(key==='agentChat'){seedAgentDemoChat();chat();seek(-1);$('.log').scrollTop=99999;return}
  if(key==='agentView'){seedAgentDemoChat();agentState.activeToken=agentState.invites[1].token;return}
  if(key==='agentBlocked'){agentState.blockedReason='logged_in';return}
}
function agentScene(){
  if(page==='agentView')return 'agentView'
  if(page==='agentBlocked')return 'agentBlocked'
  if(dialog.open&&$('.agent-step')){
    return {list:'agentList',setup:'agentInvite',role:'agentRole',done:'agentDone'}[agentState.step]||'agentList'
  }
  if(agentState.chatScene&&room?.demo&&!peek.open&&past<0)return 'agentChat'
  return ''
}
