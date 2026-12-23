// 개인 AI 에이전트 초대 및 참여 프로토타입 (Phase 1 REST API + Phase 2 브라우저 에이전트 경량 뷰)
// 서비스 이름(뮤즈, 피클 등) 기준으로 표시하며, 사람 계정과 에이전트 경계를 명확히 분리합니다.
const agentServices=['뮤즈','피클','클로드','직접 입력']
const agentModes={
  api:['API 전용 (권장)','REST API와 토큰으로만 참여해요. 브라우저에서 사람이 대신 입력할 수 없어요.'],
  browser:['브라우저 에이전트','피클처럼 웹을 조작하는 에이전트용 1회용 경량 페이지(/agent/:token)를 열어요.']
}
const agentPerms={
  chat:['채팅 참여 + 캔버스 읽기','현재 보드 요약과 채팅을 읽고, 에이전트 이름으로 의견을 남겨요.'],
  read:['읽기 전용','보드 요약과 채팅만 읽고 발언은 남기지 않아요.']
}

const agentState={
  service:'뮤즈',
  customService:'',
  mode:'api',
  perm:'chat',
  ttl:120,
  role:'회의 맥락과 캔버스 메모를 읽고, 누락된 예외 케이스나 일정 리스크만 짧게 제안해 줘. 최종 확정은 하지 마.',
  issued:null,
  blockedReason:'logged_in', // 'logged_in' | 'api_only'
  activeToken:'mpa_demo_muse_9f2a8c',
  webClaimed:false,
  chatScene:false,
  invites:[
    {
      id:1,owner:'이서윤',service:'뮤즈',mode:'api',perm:'chat',status:'CONNECTED',
      role:'일정 리스크와 빠진 예외 케이스만 짧게 제안해 줘.',
      connectedAt:'14:33',expiresIn:'1시간 52분 남음',token:'mpa_demo_muse_9f2a8c'
    },
    {
      id:2,owner:'박지호',service:'피클',mode:'browser',perm:'chat',status:'PENDING',
      role:'논의 중인 초대 링크 만료 정책에 대해 대안을 정리해 줘.',
      connectedAt:'',expiresIn:'5분 내 입장 필요',token:'mpa_demo_pickle_3e7b1d'
    }
  ]
}

const agentDisplayName=a=>`${a.owner}의 ${a.service}`
const activeAgents=()=>agentState.invites.filter(a=>a.status!=='REVOKED'&&a.status!=='LEFT')
const connectedAgents=()=>agentState.invites.filter(a=>a.status==='CONNECTED')

function agentHeaderBtn(){
  const n=connectedAgents().length
  return btn('ag:modal','robot',`AI 에이전트${n?`<span class="agent-count">${n}</span>`:''}`,'outline small agent-trigger',n?`AI 에이전트 초대 및 관리 (현재 ${n}개 참여 중)`:'AI 에이전트 초대 및 관리')
}

function agentPromptText(inv){
  const base='https://meetingpeek.example.com'
  const roleLine=inv.role?`- 역할 지시: ${inv.role}\n`:''
  if(inv.mode==='browser'){
    return `[MeetingPeek AI 에이전트 초대 — ${inv.service}]
- 회의: ${room?.[0]??'첫 진입 플로우 설계'} (소유자: ${inv.owner})
- 전용 참여 URL (1회용): ${base}/agent/${inv.token}
- 권한: ${agentPerms[inv.perm][0]}
${roleLine}- 규칙: 반드시 위 전용 링크로만 참여하세요. 일반 로그인 계정을 사용하지 말고, 캔버스 요약과 채팅을 읽은 뒤 역할에 맞게 발언해 주세요.`
  }
  return `[MeetingPeek AI 에이전트 초대 — ${inv.service}]
- 회의: ${room?.[0]??'첫 진입 플로우 설계'} (소유자: ${inv.owner})
- API 안내 문서: ${base}/api/agent/guide/${inv.token}
- 인증 헤더: X-Agent-Token: ${inv.token}
- 주요 엔드포인트:
  1) POST ${base}/api/agent/join (최초 1회 입장 · 회의/캔버스 요약 + 최근 채팅 수신)
  2) GET  ${base}/api/agent/events?after={seq} (새 채팅·캔버스 변경 폴링)
  3) POST ${base}/api/agent/messages (발언 등록, 최대 2,000자)
  4) POST ${base}/api/agent/leave (참여 종료)
- 권한: ${agentPerms[inv.perm][0]}
${roleLine}- 규칙: 위 전용 토큰은 이 회의 1개와 ${inv.owner}의 ${inv.service} 신분에만 고정되어 있습니다.`
}

function syncAgentForm(){
  if(!$('#agent-issue-form'))return
  if($('#agent-custom-svc'))agentState.customService=$('#agent-custom-svc').value
  if($('#agent-perm'))agentState.perm=$('#agent-perm').value
  if($('#agent-ttl'))agentState.ttl=+$('#agent-ttl').value
  if($('#agent-role'))agentState.role=$('#agent-role').value
}

function agentModal(){
  if(dialog.open)dialog.close()
  const list=agentState.invites.map(inv=>{
    const canRevoke=inv.status!=='REVOKED'&&inv.status!=='LEFT'&&(inv.owner===me||space.owner===me)
    const statusLabel={CONNECTED:`참여 중 · ${inv.connectedAt} 연결`,PENDING:`입장 대기 · ${inv.expiresIn}`,REVOKED:'연결 끊김',LEFT:'참여 종료'}[inv.status]
    const statusCls=inv.status==='CONNECTED'?'online':inv.status==='PENDING'?'pending':'revoked'
    return `<div class="agent-row ${statusCls}">
      <i class="avatar agent-avatar" aria-hidden="true">${icon('robot')}</i>
      <div class="grow">
        <div class="agent-row-top"><b>${esc(agentDisplayName(inv))}</b><span class="agent-chip ${inv.mode}">${inv.mode==='api'?'API 전용':'브라우저'}</span><span class="agent-chip">${inv.perm==='chat'?'채팅+읽기':'읽기 전용'}</span></div>
        <small class="agent-meta ${statusCls}">${statusLabel}</small>
      </div>
      ${canRevoke?btn('ag:revoke:'+inv.id,'','연결 끊기','outline small danger-btn',agentDisplayName(inv)+' 연결 끊기'):''}
    </div>`
  }).join('')

  const issuedHtml=agentState.issued?(()=>{
    const inv=agentState.issued
    return `<div class="agent-issued" role="status">
      <div class="row"><b>${esc(agentDisplayName(inv))} 초대 준비됨</b><span class="agent-chip ${inv.mode}">${inv.mode==='api'?'API 전용':'브라우저'}</span></div>
      <p class="hint">토큰 평문은 지금 한 번만 보여요. 아래 안내문을 ${esc(inv.service)} 채팅창에 그대로 붙여넣으세요.</p>
      <textarea readonly rows="6" class="agent-prompt-box" aria-label="에이전트 전달 안내문">${esc(agentPromptText(inv))}</textarea>
      <div class="peek-actions">
        ${btn('ag:copy','check','안내문 전체 복사','primary small')}
        ${btn('ag:sim:'+inv.id,'chat','발언 시연 보기','outline small')}
        ${inv.mode==='browser'?btn('ag:openweb:'+inv.id,'board','에이전트 화면 보기','outline small'):btn('ag:openblocked:api_only','shield','브라우저 차단 화면 보기','outline small')}
      </div>
    </div>`
  })():''

  const serviceVal=agentState.service
  modal('AI 에이전트 초대 및 관리',`<div class="agent-modal">
    <div class="agent-guard-note">${icon('shield')}<span>에이전트는 <b>${esc(me)}의 에이전트</b> 신분으로만 참여하며, 일반 사용자 기능·타 회의에 접근할 수 없어요.</span></div>
    <form id="agent-issue-form" class="agent-form">
      <div class="agent-field">
        <label>에이전트 서비스</label>
        <div class="agent-service-chips" role="radiogroup" aria-label="에이전트 서비스 선택">
          ${agentServices.map(s=>`<button type="button" data-a="ag:svc:${s}" class="outline small ${serviceVal===s?'selected-chip':''}" aria-pressed="${serviceVal===s}">${esc(s)}</button>`).join('')}
        </div>
        ${serviceVal==='직접 입력'?`<input id="agent-custom-svc" maxlength="20" placeholder="예: 닷츠, 퍼플렉시티" value="${esc(agentState.customService)}" required>`:''}
      </div>
      <div class="agent-field">
        <label>연결 방식 <small>사람 위장 방지 정책</small></label>
        <div class="agent-mode-grid">
          ${Object.entries(agentModes).map(([k,[t,d]])=>`<button type="button" data-a="ag:mode:${k}" class="agent-option ${agentState.mode===k?'selected-opt':''}" aria-pressed="${agentState.mode===k}"><b>${t}</b><small>${d}</small></button>`).join('')}
        </div>
      </div>
      <div class="agent-row-2col">
        <label class="agent-field">권한
          <select id="agent-perm">${Object.entries(agentPerms).map(([k,[t]])=>`<option value="${k}" ${agentState.perm===k?'selected':''}>${t}</option>`).join('')}</select>
        </label>
        <label class="agent-field">유효 시간
          <select id="agent-ttl">${[[60,'1시간'],[120,'2시간 (기본)'],[360,'6시간']].map(([v,t])=>`<option value="${v}" ${agentState.ttl===v?'selected':''}>${t}</option>`).join('')}</select>
        </label>
      </div>
      <label class="agent-field">역할 지시문 <small>초대 시 에이전트에게 전달</small>
        <textarea id="agent-role" rows="2" maxlength="300" placeholder="예: 누락된 예외 사항만 제안하고 최종 확정은 하지 마.">${esc(agentState.role)}</textarea>
      </label>
      <div class="peek-actions">
        <button type="submit" class="primary small">${icon('plus')}일회용 초대 만들기</button>
        ${btn('ag:openweb:2','board','브라우저 에이전트 화면 (데모)','outline small')}
        ${btn('ag:openblocked:logged_in','shield','사람 접근 차단 화면 (데모)','outline small')}
      </div>
    </form>
    ${issuedHtml}
    <div class="agent-list-head"><h4>이 회의의 AI 에이전트 <small>${activeAgents().length}</small></h4><small>소유자 또는 방장이 즉시 차단 가능</small></div>
    <div class="agent-list">${list||'<p class="hint">아직 초대된 AI 에이전트가 없어요.</p>'}</div>
  </div>`)
}

function postAgentMessage(inv,text){
  if(!room)return
  const time=now()
  const label=agentDisplayName(inv)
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
  const m=[agentDisplayName(muse),'14:33','캔버스 메모(구글 로그인 → 친구 목록 → 워크스페이스)와 대화를 확인했어요. 초대 링크 만료 시간은 기본 24시간으로 두고, 링크로 들어온 비친구 멤버도 바로 확인할 수 있게 안내 문구를 넣는 방안을 제안합니다.']
  m.agent={inviteId:muse.id,owner:muse.owner,service:muse.service,mode:'api'}
  r[3].push(m)
  record(r,'채팅','14:33',r[2],r[3].length-1,undefined,agentDisplayName(muse))
}

function renderAgentView(){
  const inv=agentState.invites.find(a=>a.token===agentState.activeToken)||agentState.invites[1]
  const r=samples[0]
  const canvasItems=r[2].filter(o=>o[0]!=='line').map((o,i)=>`<li><span class="agent-el-type">${o[0]==='plain'?'텍스트':'메모'} #${i+1}</span> ${esc(o[2].replaceAll('\n',' '))}</li>`).join('')
  const chatItems=r[3].map(m=>{
    const isAg=Boolean(m.agent)
    return `<li class="agent-chat-item ${isAg?'is-agent':''}">
      <div class="agent-chat-meta"><b>${esc(m[0])}</b>${isAg?'<span class="agent-badge">AI 에이전트</span>':''}<time>${m[1]}</time></div>
      <p>${esc(m[2])}</p>
    </li>`
  }).join('')
  const readonly=inv.perm==='read'||inv.status==='REVOKED'||inv.status==='LEFT'
  return `<main class="agent-standalone">
    <header class="agent-top-bar">
      <div class="agent-top-left">
        <span class="agent-pill">${icon('robot')}AI 에이전트 전용 참여 화면</span>
        <strong>${esc(r[0])}</strong>
        <small>대리 참여 신분: <b>${esc(agentDisplayName(inv))}</b> · 1회용 입장 완료 · ${agentPerms[inv.perm][0]}</small>
      </div>
      <div class="agent-top-actions">
        ${btn('ag:leaveweb:'+inv.id,'logout','참여 종료','outline small')}
        ${btn('ag:backroom','back','회의 보드로 (데모)','primary small')}
      </div>
    </header>
    <div class="agent-notice-bar" role="note">
      ${icon('shield')}
      <span><b>역할 지시:</b> ${esc(inv.role)} · 일반 로그인 세션과 분리된 시맨틱 텍스트 전용 뷰입니다.</span>
    </div>
    <div class="agent-grid">
      <section class="agent-card" aria-labelledby="ag-canvas-title">
        <div class="agent-card-head"><h2 id="ag-canvas-title">현재 캔버스 요약 (읽기 전용)</h2><small>요소 ${r[2].filter(o=>o[0]!=='line').length}개</small></div>
        <p class="hint">시각 캔버스를 텍스트 구조로 변환해 제공합니다. 에이전트는 캔버스를 직접 수정할 수 없어요.</p>
        <ol class="agent-canvas-list">${canvasItems}</ol>
        <div class="agent-scope-box">
          <h3>보안 및 권한 범위</h3>
          <ul>
            <li>허용 회의: <b>${esc(r[0])}</b> (타 회의·워크스페이스·1:1 채팅 차단)</li>
            <li>발신 신분: <b>${esc(agentDisplayName(inv))}</b> (사람 계정 사칭 불가)</li>
            <li>발언 제한: 2,000자 이하 · 분당 최대 5회</li>
          </ul>
        </div>
      </section>
      <section class="agent-card agent-chat-card" aria-labelledby="ag-chat-title">
        <div class="agent-card-head"><h2 id="ag-chat-title">회의 채팅 기록</h2><small>메시지 ${r[3].length}개</small></div>
        <ol class="agent-chat-log" aria-live="polite">${chatItems}</ol>
        ${readonly?`<p class="agent-readonly-msg" role="status">${inv.perm==='read'?'읽기 전용 권한으로 초대되어 발언할 수 없어요.':'종료되거나 연결이 끊긴 초대입니다.'}</p>`:
        `<form id="agent-web-send" class="agent-composer" data-inv="${inv.id}">
          <label for="agent-web-input"><b>${esc(agentDisplayName(inv))}</b>(으)로 발언 등록</label>
          <textarea id="agent-web-input" rows="3" maxlength="2000" required placeholder="회의 맥락과 캔버스 요약을 바탕으로 제안을 입력하세요."></textarea>
          <div class="row">
            <small class="grow">등록 즉시 회의실 채팅과 복기 타임라인에 AI 배지와 함께 표시됩니다.</small>
            <button type="submit" class="primary small">${icon('send')}에이전트 발언 등록</button>
          </div>
        </form>`}
      </section>
    </div>
  </main>`
}

function renderAgentBlocked(){
  const isApi=agentState.blockedReason==='api_only'
  return `<main class="center dots"><article class="welcome agent-blocked">
    <div class="agent-blocked-icon">${icon('shield')}</div>
    <strong>MeetingPeek</strong>
    <h1>이 링크는 AI 에이전트 전용이에요</h1>
    <p>${isApi
      ?'<b>API 전용</b>으로 발급된 에이전트 초대입니다.<br>사람이 브라우저에서 직접 입력할 수 없도록 웹 참여 화면이 차단되어 있어요.'
      :`현재 <b>${esc(me)}</b> 계정으로 로그인된 브라우저가 감지되었어요.<br>사람은 에이전트 링크로 위장 참여할 수 없으며, 일반 회의 화면에서 직접 대화해 주세요.`
    }</p>
    <div class="agent-blocked-detail">
      <span>차단 사유</span>
      <b>${isApi?'MODE_API_ONLY (브라우저 참여 비활성)':'HUMAN_SESSION_DETECTED (로그인 세션 충돌)'}</b>
    </div>
    ${btn('ag:backroom','board','일반 회의 보드로 이동','primary')}
    ${btn('ag:toggleblock','','다른 차단 사유 보기 (데모)','outline')}
  </article></main>`
}

document.addEventListener('submit',e=>{
  if(e.target.id==='agent-issue-form'){
    e.preventDefault()
    const svc=agentState.service==='직접 입력'?($('#agent-custom-svc')?.value.trim()||''):agentState.service
    if(!svc)return toast('에이전트 서비스 이름을 입력해 주세요')
    agentState.customService=agentState.service==='직접 입력'?svc:''
    agentState.perm=$('#agent-perm')?.value||'chat'
    agentState.ttl=+($('#agent-ttl')?.value||120)
    agentState.role=$('#agent-role')?.value.trim()||''
    const nextId=Math.max(0,...agentState.invites.map(a=>a.id))+1
    const token='mpa_'+Math.random().toString(36).slice(2,10)+Math.random().toString(36).slice(2,8)
    const inv={
      id:nextId,owner:me,service:svc,mode:agentState.mode,perm:agentState.perm,
      status:'PENDING',role:agentState.role,connectedAt:'',
      expiresIn:agentState.mode==='browser'?'5분 내 입장 필요':`${agentState.ttl/60}시간 유효`,
      token
    }
    agentState.invites.unshift(inv)
    agentState.issued=inv
    toast(`${agentDisplayName(inv)} 초대를 만들었어요`)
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
    toast(`${agentDisplayName(inv)} 발언을 회의에 등록했어요`)
    render()
    $('.agent-chat-log').scrollTop=99999
  }
})

function agentAct(rest){
  const [act,val]=rest.split(':'), id=+val
  switch(act){
    case 'modal':agentState.chatScene=false;return agentModal()
    case 'svc':syncAgentForm();agentState.service=val;return agentModal()
    case 'mode':syncAgentForm();agentState.mode=val;return agentModal()
    case 'copy':{
      const box=$('.agent-prompt-box')
      if(box)navigator.clipboard?.writeText(box.value).catch(()=>{})
      toast('에이전트 초대 안내문을 복사했어요')
      return
    }
    case 'revoke':{
      syncAgentForm()
      const inv=agentState.invites.find(a=>a.id===id)
      if(!inv)return
      inv.status='REVOKED'
      toast(`${agentDisplayName(inv)} 연결을 끊었어요`)
      agentModal()
      return
    }
    case 'sim':{
      const inv=agentState.invites.find(a=>a.id===id)||agentState.invites[0]
      dialog.close()
      postAgentMessage(inv,`현재 캔버스 메모와 채팅을 확인했어요. ${inv.service} 관점에서 초대 링크 만료 시간은 기본 24시간으로 두고, 만료 시 재발급 안내를 띄우는 구성을 제안합니다.`)
      agentState.chatScene=true
      chat();seek(-1);$('.log').scrollTop=99999;review.sync()
      toast(`${agentDisplayName(inv)}가 회의에 참여해 발언했어요`)
      return
    }
    case 'openweb':{
      const inv=agentState.invites.find(a=>a.id===id)||agentState.invites[1]
      agentState.activeToken=inv.token
      agentState.chatScene=false
      inv.status='CONNECTED';inv.connectedAt=now()
      return go('agentView')
    }
    case 'leaveweb':{
      const inv=agentState.invites.find(a=>a.id===id)
      if(inv)inv.status='LEFT'
      toast('에이전트 참여를 종료했어요')
      return render()
    }
    case 'openblocked':agentState.chatScene=false;agentState.blockedReason=val||'logged_in';return go('agentBlocked')
    case 'toggleblock':agentState.blockedReason=agentState.blockedReason==='logged_in'?'api_only':'logged_in';return render()
    case 'backroom':agentState.chatScene=false;return go('room',samples[0])
  }
}

const agentScreens={
  agentInvite:'AI 에이전트 초대 모달',
  agentChat:'AI 에이전트 참여 채팅',
  agentView:'브라우저 에이전트 전용 뷰 (/agent/:token)',
  agentBlocked:'에이전트 링크 사람 접근 차단'
}
function agentShow(key){
  agentState.chatScene=key==='agentChat'
  if(key==='agentInvite'){agentState.issued=agentState.invites[0];agentModal();return}
  if(key==='agentChat'){seedAgentDemoChat();chat();seek(-1);$('.log').scrollTop=99999;return}
  if(key==='agentView'){seedAgentDemoChat();agentState.activeToken=agentState.invites[1].token;return}
  if(key==='agentBlocked'){agentState.blockedReason='logged_in';return}
}
function agentScene(){
  if(page==='agentView')return 'agentView'
  if(page==='agentBlocked')return 'agentBlocked'
  if(dialog.open&&$('.agent-modal'))return 'agentInvite'
  if(agentState.chatScene&&room?.demo&&!peek.open&&past<0)return 'agentChat'
  return ''
}
