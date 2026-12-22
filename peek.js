// 피크(회의 도우미): 캐치업, 질문, 버린 아이디어, 보드 정리, 결정/이슈, 회의록, 맞춤법, 공용 채팅 안내봇.
// 패널에 나오는 것은 나만 보고, 채팅이나 보드에는 내가 버튼을 눌러야 올라갑니다.
// AI 서버가 없어서 답은 예시이지만, 근거 순번(seq)과 버린 아이디어는 실제 이벤트 기록에서 가져옵니다.
const peek={open:false,view:'home',reading:false,fail:false,all:false,base:0,called:false,thread:[],tour:null,ghosts:null,notes:null,todos:null}
let peekTimer
const DEMO_SEEN=6 // 예시: 이서윤은 14:22까지 보고 자리를 비웠어요
const demoLine='구글 로그인 → 친구 목록 → 워크스페이스 흐름으로 확정됐어요.'
const demoNotes=[
  {type:'decided',text:'로그인은 구글 계정 하나로 해요',seqs:[2,6]},
  {type:'decided',text:'로그인하면 친구 목록부터 보여줘요',seqs:[8,14]},
  {type:'decided',text:'왼쪽에서 워크스페이스로 바로 들어가요',seqs:[10,14]},
  {type:'changed',text:'카카오 로그인 메모를 지웠어요',seqs:[5]},
  {type:'changed',text:'첫 화면에 친구 추가 메모가 생겼어요',seqs:[11]},
  {type:'open',text:'초대 링크에 만료 시간을 둘지',seqs:[13]}
]
const demoTodos=[{text:'첫 화면에 친구 추가 버튼 넣기',who:'최민준',seqs:[12]},{text:'초대 링크 만료 시간 정하기',who:'',seqs:[13]}]
// 요소를 만든 이벤트 순번 → 이유
const demoWhy={
  1:['구글 계정 하나로 시작하기로 해서 만들었어요. 카카오 로그인은 일정이 빠듯해 이번에는 빠졌어요.',[2,6]],
  7:['로그인한 뒤 친구 목록부터 보여주자는 제안에서 나왔고, 마지막에 이 흐름으로 확정됐어요.',[8,14]],
  9:['왼쪽에서 워크스페이스로 바로 들어갈 수 있게 하려고 추가했어요.',[10]],
  11:['친구가 없는 사람도 첫 화면에서 바로 추가할 수 있게 하려고 만들었어요.',[12]]
}
const demoAnswers=[
  [/카카오/,'일정이 빠듯해서 이번에는 구글만 쓰기로 했고, 카카오 로그인 메모는 14:22에 지워졌어요.',[4,5,6]],
  [/만료|초대 ?링크/,'아직 정해지지 않았어요. 박지호님이 다음에 더 얘기하자고 했어요.',[13]],
  [/로그인|구글/,'로그인은 구글 계정 하나로 하기로 했어요.',[2,6]],
  [/친구/,'로그인하면 친구 목록부터 보여주고, 친구가 없어도 바로 추가할 수 있게 버튼을 넣기로 했어요.',[8,12]],
  [/워크스페이스/,'왼쪽에서 워크스페이스로 바로 들어갈 수 있게 하기로 했어요.',[10]]
]
const groups={decided:'정해진 것',changed:'바뀐 것',open:'아직 논의 중',talk:'나눈 이야기'}
const seqEvent=s=>events()[s-1]
const missedIn=(r,from)=>(r.events??[]).filter((e,i)=>i>=from&&e.who!==me)
const missed=()=>missedIn(room,peek.base)
// 회의 목록에서 바로 보이는 못 본 변경. 개수만 세므로 AI를 부르지 않고, 누르면 회의에 들어가며 캐치업을 엽니다.
const missedBtn=(r,i)=>{const n=missedIn(r,r.seen??0).length;return n?btn('pk:enter:'+i,'',`못 본 변경 <b>${n}</b>`,'missed small',`못 본 변경 ${n}개, 들어가서 캐치업 보기`):''}
const labelOf=(e,i)=>(e.board.find(o=>o[6]===e.el)??events()[i-1]?.board.find(o=>o[6]===e.el))?.[2]
const eventText=(e,i)=>{
  if(e.kind==='채팅')return `${e.who}: ${room[3][e.message]?.[2]??''}`
  const label=e.kind==='펜 획'?'':labelOf(e,i)
  return `${e.who}님 · ${e.kind}${label?` ‘${short(label)}’`:''}`
}
const eventItem=i=>({type:seqEvent(i+1).kind==='채팅'?'talk':'changed',text:eventText(seqEvent(i+1),i),seqs:[i+1]})

/* 상태 */
function peekEnter(){
  clearTimeout(peekTimer)
  // 들어온 순간의 "마지막으로 본 위치"를 따로 잡아 둡니다. 바로 갱신하면 못 본 내용이 0개가 돼요.
  Object.assign(peek,{open:false,view:'home',reading:false,fail:false,all:false,base:room?.seen??0,called:false,thread:[],tour:null,ghosts:null})
  peek.notes=room?.demo?demoNotes.filter(n=>n.type!=='changed').map(n=>({...n,on:true})):[]
  peek.todos=room?.demo?demoTodos.map(t=>({...t})):[]
}
function peekToggle(open=!peek.open){
  if(!room)return
  peek.open=open
  if(open){
    peek.called=true
    if(timer)seek(past)
    if(peek.tour)peek.tour=null
  }
  peekDraw()
}
// 답을 준비하는 동안 읽는 표정을 보여주고, 끝나면 done을 실행합니다.
function peekRun(view,done){
  clearTimeout(peekTimer)
  Object.assign(peek,{view,reading:true,open:true,called:true,tour:null,ghosts:null})
  if(past>=0)seek(-1);else paint()
  const again=()=>{peek.reading=false;if(!peek.fail)done?.();peekDraw()}
  peek.retry=()=>{peek.fail=false;peekRun(view,done)}
  peekTimer=setTimeout(again,1000)
  peekDraw()
}

/* 패널 */
function peekPanel(){
  return `<div class="helper">
    <button type="button" class="peek-call" data-a="pk:catchup" hidden></button>
    <button type="button" class="mascot" data-a="pk:toggle" aria-controls="peek" aria-expanded="false" aria-label="피크, 회의 도우미">${mascotArt()}<span>피크</span></button>
    <section hidden id="peek" aria-label="피크, 회의 도우미"></section>
  </div><div class="peek-strip" role="status" hidden></div>`
}
function peekDraw(){
  const panel=$('#peek')
  if(!panel)return
  panel.hidden=!peek.open
  panel.classList.toggle('reading',peek.reading)
  $('.mascot').setAttribute('aria-expanded',String(peek.open))
  if(peek.open){
    const views={home:peekHome,catchup:peekCatchup,ask:peekThread,notes:peekNotes,minutes:peekMinutes,board:()=>''}
    const title={home:'피크',catchup:'캐치업',ask:'질문',notes:'결정과 이슈',minutes:'30초 회의록',board:'보드에 정리'}[peek.view]
    const waiting=`<div class="waiting" role="status">${{notes:'정해진 것과 남은 것을 나누고 있어요…',minutes:'회의록을 쓰고 있어요…',board:'보드에 넣을 메모를 그리고 있어요…'}[peek.view]??'회의 기록을 읽고 있어요…'}</div>`
    const failed=`<div class="peek-none"><h3>답을 받지 못했어요</h3><p>회의 내용은 그대로 있어요. 잠시 후 다시 시도해 주세요.</p>${btn('pk:retry','undo','다시 시도','outline small')}</div>`
    const body=peek.reading?(peek.view==='ask'?peekThread():waiting):peek.fail?failed:views[peek.view]()
    panel.innerHTML=`<div class="row">${peek.view==='home'?icon('spark'):btn('pk:home','back','','','피크 메뉴로')}<b class="grow">${title}</b><small class="private">나만 보여요</small>${btn('pk:close','close','','','닫기')}</div>
      <div class="peek-body">${body}</div>
      <form id="peek-ask"><input aria-label="피크에게 질문" placeholder="피크에게 물어보기" maxlength="120" autocomplete="off" required><button class="primary" aria-label="물어보기">${icon('send')}</button></form>`
    if(peek.view==='ask')$('.peek-body').scrollTop=99999
  }
  peekBar()
  review.sync()
}
// 말풍선 알림과 위쪽 띠. 보드를 다시 그릴 때마다 맞춥니다.
function peekBar(){
  const call=$('.peek-call'),strip=$('.peek-strip')
  if(!call)return
  const n=missed().length
  call.hidden=!peekCalling()
  if(!call.hidden)call.innerHTML=`못 본 변경 <b>${n}개</b>`
  const t=peek.tour, g=past<0&&peek.ghosts
  strip.hidden=!t&&!g
  if(t){
    const at=t.items[t.i], e=seqEvent(at.seq)
    strip.innerHTML=`${t.items.length>1?`<small>${t.i+1}/${t.items.length}</small>`:''}<span class="grow"><b>${esc(at.text)}</b><small>${e.time} ${e.kind==='채팅'?`${esc(e.who)}님의 말`:esc(e.kind)}</small></span>
      ${t.items.length>1?btn('pk:tour:-1','back','','','이전 근거')+btn('pk:tour:1','back','','flip','다음 근거'):''}${btn('pk:list','',t.common?'공용 채팅으로':'목록으로','outline small')}`
    const [a,b]=strip.querySelectorAll('[data-a^="pk:tour"]')
    if(a){a.disabled=!t.i;b.disabled=t.i===t.items.length-1}
  }else if(g)strip.innerHTML=`<span class="grow"><b>점선 메모는 아직 나만 보여요</b><small>끌어서 옮기거나 필요 없는 건 빼세요</small></span>${btn('pk:cancel','','취소','outline small')}${btn('pk:insert','',`보드에 넣기 ${g.length}`,'primary small')}`
  pose()
}
const peekCalling=()=>!!room&&!peek.called&&past<0&&!peek.ghosts&&missed().length>0

const sourceBtn=(n,list,k)=>btn(`pk:go:${list}:${k}`,'',`<time>${seqEvent(n.seqs[0]).time}</time><span>${esc(n.text)}</span>${n.seqs.length>1?`<small>근거 ${n.seqs.length}</small>`:''}${icon('back')}`,'source',n.text+' 근거 보기')
// 근거 목록. 누르면 패널이 띠로 줄고 ‹ ›로 근거를 차례로 넘겨 봅니다.
let sourceLists={}
function sources(list,items,grouped){
  sourceLists[list]=items
  if(!grouped)return items.map((n,k)=>sourceBtn(n,list,k)).join('')
  return Object.entries(groups).map(([type,title])=>{
    const html=items.map((n,k)=>n.type===type?sourceBtn(n,list,k):'').join('')
    return html?`<h4 class="${type}">${title}</h4>${html}`:''
  }).join('')
}
function peekHome(){
  const n=missed(), chats=n.filter(e=>e.kind==='채팅').length
  const row=(a,k,title,text)=>btn(a,k,`<span class="grow"><b>${title}</b><small>${text}</small></span>`,'peek-menu',title)
  return row('pk:catchup','clock','캐치업',n.length?`못 본 변경 ${n.length}개 · 채팅 ${chats}, 보드 ${n.length-chats}`:'새로운 내용이 없어요')+
    row('pk:notes','check','결정과 이슈','정해진 것과 남은 것을 나눠요')+
    row('pk:minutes','note','30초 회의록','요약과 할 일을 한 장으로')+
    row('pk:board','board','보드에 정리','결론을 메모로 미리 그려 봐요')+
    `<div class="peek-chips">${(room.demo?['아까 버린 아이디어 찾아줘','카카오 로그인은 왜 빠졌어?']:['버린 아이디어 찾아줘']).map(q=>btn('pk:q:'+q,'',q,'outline small')).join('')}</div>`
}
function peekCatchup(){
  const from=peek.all?0:peek.base
  const canned=room.demo?demoNotes.filter(n=>Math.max(...n.seqs)>from):[]
  const rest=events().map((e,i)=>i).filter(i=>i>=Math.max(from,room.demo?room.demoEnd:0)&&(peek.all||seqEvent(i+1).who!==me)).slice(-6).map(eventItem)
  const items=[...canned,...rest]
  const range=`<div class="units peek-range" role="group" aria-label="요약할 범위">${[['seen','마지막으로 본 뒤'],['all','처음부터']].map(([k,t])=>`<button type="button" data-a="pk:range:${k}" class="${(k==='all')===peek.all?'active':''}" aria-pressed="${(k==='all')===peek.all}">${t}</button>`).join('')}</div>`
  if(!items.length)return range+`<div class="peek-none"><h3>새로운 내용이 없어요</h3><p>${peek.all?'아직 채팅이나 보드 기록이 없어요.':'마지막으로 본 뒤 바뀐 것이 없어요.'}</p></div>`
  return range+`<h3>${canned.length?demoLine:'이런 일이 있었어요.'}</h3><small>누르면 그때의 대화와 보드로 이동해요.</small><div class="stagger">${sources('catchup',items,true)}</div>`
}

/* 질문, 변경 이유, 버린 아이디어 */
function peekThread(){
  return peek.thread.map((t,i)=>{
    const last=i===peek.thread.length-1
    const q=`<p class="peek-q">${esc(t.q)}</p>`
    if(last&&peek.reading)return q+'<div class="waiting" role="status">회의 기록을 찾아보고 있어요…</div>'
    if(last&&peek.fail)return q
    if(t.lost)return q+lostCards(t.lost)
    return q+`<p class="peek-a">${esc(t.text)}</p>`+(t.items?.length?sources('ask'+i,t.items):'')+(t.none?'<small>회의 채팅이나 보드에 나온 말로 물어보면 더 잘 찾아요.</small>':'')
  }).join('')||'<div class="peek-none"><p>이 회의에서 궁금한 걸 물어보세요.</p></div>'
}
const cite=seqs=>seqs.map(s=>({text:eventText(seqEvent(s),s-1),seqs:[s]}))
function answer(q){
  if(/버린|버렸|지운|지웠|삭제|없앤/.test(q)||(/카카오/.test(q)&&/찾|보여/.test(q))){
    const all=lostEls(), hit=all.filter(l=>q.split(/\s+/).some(w=>w.length>1&&l.o[2].includes(w)))
    const lost=hit.length?hit:all
    return lost.length?{q,lost}:{q,text:'이 회의에서 지운 메모가 없어요.'}
  }
  const canned=room.demo&&demoAnswers.find(([re])=>re.test(q))
  if(canned)return {q,text:canned[1],items:cite(canned[2])}
  // 준비된 답이 없으면 같은 말이 나온 채팅만 보여주고, 그것도 없으면 지어내지 않습니다.
  const words=q.split(/[\s?!.,]+/).filter(w=>w.length>1)
  const found=events().flatMap((e,i)=>e.kind==='채팅'&&words.some(w=>room[3][e.message]?.[2].includes(w))?[i+1]:[]).slice(-3)
  return found.length?{q,text:'이 말이 나온 대화를 찾았어요.',items:cite(found)}:{q,text:'회의 기록에서 찾지 못했어요.',none:true}
}
function peekAsk(q){
  if(/보드|메모로/.test(q)&&/정리|넣|그려/.test(q))return peekBoard()
  if(/회의록|할 ?일/.test(q))return peekRun('minutes')
  if(/캐치업|못 본|놓친/.test(q))return peekRun('catchup')
  if(/결정|이슈|미해결/.test(q))return peekRun('notes')
  peek.thread.push({q})
  peekRun('ask',()=>{peek.thread[peek.thread.length-1]=answer(q)})
}
function peekWhy(id){
  const now=room[2].find(o=>o[6]===id), ids=[id,now?.[7]].filter(v=>v!==undefined)
  const q=now?.[0]==='line'?'이 그림은 왜 이렇게 됐어?':`‘${short(now?.[2]??'')}’ 메모는 왜 이렇게 됐어?`
  const log=events().flatMap((e,i)=>ids.includes(e.el)?[i+1]:[])
  const why=room.demo&&demoWhy[log[0]]
  peek.thread.push({q})
  peekRun('ask',()=>{peek.thread[peek.thread.length-1]=why?{q,text:why[0],items:cite([...why[1],...log.slice(1)])}:
    {q,text:'이유를 말한 대화는 찾지 못했어요. 대신 바뀐 기록은 이래요.',items:cite(log)}})
}
// 삭제 이벤트 바로 앞 보드에서 지워진 요소를 꺼냅니다.
const lostEls=()=>events().flatMap((e,i)=>{
  const o=e.kind==='삭제'&&events()[i-1]?.board.find(o=>o[6]===e.el)
  return o&&o[0]!=='line'?[{o,seq:i+1,time:e.time,who:e.who}]:[]
}).reverse()
function lostCards(list){
  return `<p class="peek-a">지운 메모 ${list.length}개를 찾았어요.</p>`+list.map(l=>{
    const back=room[2].some(o=>o[7]===l.o[6])
    const reason=room.demo&&l.seq===5?'일정이 빠듯해서 이번엔 빼기로 했어요.':''
    return `<div class="lost-card"><div class="lost-memo ${l.o[0]}">${esc(l.o[2])}</div><div class="grow"><small>${l.time} ${esc(l.who)}님이 지움</small>${reason?`<p>${reason}</p>`:''}
      <div class="lost-actions">${btn('pk:then:'+l.seq,'','그때 보기','outline small')}${back?'<small>보드에 있어요</small>':btn('pk:back:'+l.seq,'undo','현재로 가져오기','primary small')}</div></div></div>`}).join('')
}

/* 보드에 정리: 점선 미리보기를 나에게만 띄우고, 승인하면 새 메모로 추가합니다. 기존 요소는 건드리지 않아요. */
function peekBoard(){peekRun('board',()=>peekGhosts())}
function peekGhosts(){
  const pick=t=>peek.notes.filter(n=>n.on&&n.type===t).map(n=>'· '+n.text)
  const made=[['green','정해진 것',pick('decided')],['pink','아직 논의 중',pick('open')]].filter(g=>g[2].length)
  Object.assign(peek,{open:false,view:'home',called:true})
  if(!made.length){toast('보드에 정리할 내용이 아직 없어요');return peekDraw()}
  if(past>=0)seek(-1)
  // 왼쪽 아래부터 훑어 다른 요소와 가장 덜 겹치는 자리를 고릅니다. [중심 x, 중심 y, 너비, 높이]
  const taken=[...document.querySelectorAll('#paper .card')].map(n=>[parseFloat(n.style.left),parseFloat(n.style.top),n.offsetWidth+16,n.offsetHeight+16])
  const place=(w,h)=>{
    let best,least=Infinity
    for(let y=384;y>=90;y-=20)for(let x=140;x<=700;x+=20){
      const hidden=taken.reduce((sum,[a,b,c,d])=>sum+Math.max(0,(w+c)/2-Math.abs(a-x))*Math.max(0,(h+d)/2-Math.abs(b-y)),0)
      if(hidden<least){least=hidden;best=[x,y]}
    }
    taken.push([...best,w+16,h+16])
    return best
  }
  peek.ghosts=made.map(([color,title,lines])=>[color,'',title+'\n'+lines.join('\n'),...place(250,84+lines.length*24),0])
  sel.clear();paint();peekDraw()
}
const peekLabel=s=>{const [title,...rest]=s.split('\n');return `<b>${esc(title)}</b>${rest.length?`<span>${esc(rest.join('\n'))}</span>`:''}`}
const ghostHtml=()=>past<0&&peek.ghosts?peek.ghosts.map(([color,,label,x,y],i)=>`<div class="card peek ghost ${color}" data-ghost="${i}" style="left:${x}px;top:${y}px">${peekLabel(label)}${btn('pk:drop:'+i,'close','','ghost-drop','이 메모 빼기')}</div>`).join(''):''
function insertGhosts(){
  const made=peek.ghosts.map(g=>{const o=[...g];o[8]='peek';return o})
  peek.ghosts=null
  made.forEach(o=>{room[2].push(o);save('메모 추가',o,'(피크와 함께)')})
  peek.undo=made.map(o=>o[6])
  toast(`메모 ${made.length}개를 보드에 넣었어요`,btn('pk:undo','undo','되돌리기','outline small'))
  peekDraw()
}
document.addEventListener('pointerdown',e=>{
  const n=e.target.closest('.ghost')
  if(!n||e.button||e.target.closest('button'))return
  const g=peek.ghosts[n.dataset.ghost],s=$('#paper').getBoundingClientRect().width/840,x=g[3],y=g[4]
  const move=a=>{
    g[3]=Math.max(110,Math.min(730,x+(a.clientX-e.clientX)/s));g[4]=Math.max(80,Math.min(440,y+(a.clientY-e.clientY)/s))
    n.style.left=g[3]+'px';n.style.top=g[4]+'px'
  }
  const stop=()=>{removeEventListener('pointermove',move);removeEventListener('pointerup',stop);removeEventListener('pointercancel',stop)}
  addEventListener('pointermove',move);addEventListener('pointerup',stop);addEventListener('pointercancel',stop)
})

/* 결정과 이슈, 회의록 */
const noSample='<div class="peek-none"><h3>아직 정리할 내용이 없어요</h3><p>예시는 ‘첫 진입 플로우 설계’ 회의에 준비돼 있어요.</p></div>'
function peekNotes(){
  if(!peek.notes.length)return noSample
  sourceLists.notes=peek.notes
  const line=(n,i)=>`<div class="note-line ${n.on?'':'off'}"><input type="checkbox" data-note="${i}" aria-label="${esc(n.text)} 포함" ${n.on?'checked':''}><span class="grow" contenteditable="plaintext-only" role="textbox" aria-label="내용 고치기" data-note-text="${i}">${esc(n.text)}</span>${btn('pk:go:notes:'+i,'',seqEvent(n.seqs[0]).time,'when','근거 보기')}</div>`
  return ['decided','open'].map(t=>`<h4 class="${t}">${groups[t]}</h4>`+peek.notes.map((n,i)=>n.type===t?line(n,i):'').join('')).join('')+
    `<small>틀린 건 체크를 빼거나 글을 눌러 고치세요.</small>
    <div class="peek-actions">${btn('pk:share:notes','chat','채팅에 올리기','primary small')}${btn('pk:ghosts','board','보드에 메모로','outline small')}${btn('pk:minutes','note','회의록 만들기','outline small')}</div>`
}
const chosen=t=>peek.notes.filter(n=>n.on&&n.type===t).map(n=>n.text)
const minutesNow=()=>({title:room[0],line:demoLine,people:[...new Set(room[3].map(m=>m[0]))],decided:chosen('decided'),open:chosen('open'),todos:peek.todos.map(t=>[t.text,t.who])})
const bullets=list=>list.map(t=>`<li>${esc(t)}</li>`).join('')
const minutesHtml=(m,todos)=>`<h3>${esc(m.line)}</h3><small>참여 ${m.people.map(esc).join(', ')}</small>
  ${m.decided.length?`<h4 class="decided">정해진 것</h4><ul>${bullets(m.decided)}</ul>`:''}${m.open.length?`<h4 class="open">아직 논의 중</h4><ul>${bullets(m.open)}</ul>`:''}
  ${m.todos.length?`<h4 class="changed">할 일</h4>${todos??`<ul>${bullets(m.todos.map(([t,w])=>`${t} (${w||'담당 미정'})`))}</ul>`}`:''}`
function peekMinutes(){
  if(!room.demo)return noSample
  const todos=peek.todos.map((t,i)=>`<div class="note-line"><span class="grow">${esc(t.text)}</span><select data-todo="${i}" aria-label="${esc(t.text)} 담당" class="${t.who?'':'nobody'}"><option value="">담당 미정</option>${space.members.map(n=>`<option ${n===t.who?'selected':''}>${esc(n)}</option>`).join('')}</select></div>`).join('')
  return `<div class="minutes">${minutesHtml(minutesNow(),todos)}</div><small>대화에 담당자가 없으면 정하지 않고 비워 둬요.</small>
    <div class="peek-actions">${btn('pk:save','check',room.minutes?'다시 저장':'회의록 저장','primary small')}${btn('pk:share:minutes','chat','채팅에 올리기','outline small')}</div>`
}
function shareText(kind){
  const m=minutesNow(), part=(t,l)=>l.length?`${t}\n${l.map(x=>'· '+x).join('\n')}`:''
  return [kind==='minutes'?`30초 회의록\n${m.line}`:'',part('정해진 것',m.decided),part('아직 논의 중',m.open),
    kind==='minutes'?part('할 일',m.todos.map(([t,w])=>`${t} (${w||'담당 미정'})`)):''].filter(Boolean).join('\n\n')
}
document.addEventListener('input',e=>{
  const d=e.target.dataset
  if(d.note!==undefined){peek.notes[d.note].on=e.target.checked;e.target.closest('.note-line').classList.toggle('off',!e.target.checked)}
  if(d.noteText!==undefined)peek.notes[d.noteText].text=e.target.textContent.trim()
  if(d.todo!==undefined){peek.todos[d.todo].who=e.target.value;e.target.classList.toggle('nobody',!e.target.value)}
  if(e.target.matches('#send input,dialog input,dialog textarea'))$('.polish')?.remove()
})

/* 버튼. 'pk:동작:값' */
function peekAct(rest){
  const [act,...args]=rest.split(':'), i=+args[0]
  switch(act){
    case 'toggle':return peekToggle()
    case 'close':peekToggle(false);return $('.mascot').focus()
    case 'home':clearTimeout(peekTimer);Object.assign(peek,{view:'home',reading:false,fail:false});return peekDraw()
    case 'catchup':peek.all=false;return missed().length?peekRun('catchup'):(Object.assign(peek,{view:'catchup',open:true,called:true}),peekDraw()) // 새 내용이 없으면 AI를 부르지 않아요
    case 'range':peek.all=args[0]==='all';return peek.all||missed().length?peekRun('catchup'):peekDraw()
    case 'notes':case 'minutes':return peekRun(act)
    case 'board':return peekBoard()
    case 'ghosts':return peekGhosts()
    case 'retry':return peek.retry?.()
    case 'q':return peekAsk(args.join(':'))
    case 'go':{ // 근거마다 한 칸씩 펼친 목록에서 고른 항목의 첫 근거부터
      const list=sourceLists[args[0]], items=list.flatMap(n=>n.seqs.map(seq=>({text:n.text,seq})))
      return peekTour(items,list.slice(0,+args[1]).reduce((n,x)=>n+x.seqs.length,0))
    }
    case 'then':{const l=lostEls().find(l=>l.seq===i);peekTour([{text:`지우기 전의 ‘${short(l.o[2])}’`,seq:i-1}],0);sel=new Set([l.o[6]]);return markSelected()}
    case 'back':{const l=lostEls().find(l=>l.seq===i);past=i-1;restoreEls([l.o[6]]);toast('보드로 다시 가져왔어요');return peekDraw()}
    case 'tour':return peekTour(peek.tour.items,peek.tour.i+i,peek.tour.common)
    case 'enter':go('room',space.rooms[i]);return peekAct('catchup')
    case 'jump':{ // 안내봇이 인용한 말의 시점으로 회의를 엽니다
      const r=space.rooms[i], seqs=args[1].split(',').map(Number)
      go('room',r)
      return peekTour(seqs.map(seq=>({text:eventText(seqEvent(seq),seq-1),seq})),+args[2],true)
    }
    case 'list':if(peek.tour?.common)return go('common')
      if(past>=0)seek(-1);return peekToggle(true)
    case 'drop':peek.ghosts.splice(i,1);if(!peek.ghosts.length)peek.ghosts=null;paint();return review.sync()
    case 'cancel':peek.ghosts=null;paint();return review.sync()
    case 'insert':return insertGhosts()
    case 'undo':$('.toast')?.remove();if(room&&past>=0)seek(-1);return room&&removeEls(peek.undo.filter(id=>room[2].some(o=>o[6]===id)))
    case 'share':post(shareText(args[0]),true);return toast('회의 채팅에 올렸어요')
    case 'save':room.minutes=minutesNow();toast('회의록을 저장했어요. 회의 목록에서도 볼 수 있어요');return peekDraw()
  }
}
function peekTour(items,i,common){
  Object.assign(peek,{open:false,tour:{items,i,common}})
  seek(items[i].seq)
  peekDraw()
}
document.addEventListener('submit',e=>{
  if(e.target.id!=='peek-ask')return
  e.preventDefault()
  const q=e.target.querySelector('input').value.trim()
  if(q){peekAsk(q);$('#peek-ask input')?.focus()}
})
document.addEventListener('keydown',e=>{
  if(e.target.matches?.('[data-note-text]')&&e.key==='Enter'){e.preventDefault();return e.target.blur()}
  if(e.key!=='Escape'||dialog.open)return
  if(peek.open){peekToggle(false);$('.mascot')?.focus()}
  else if(peek.ghosts)peekAct('cancel')
})
document.addEventListener('pointerdown',e=>{
  if(peek.open&&!e.target.closest('.helper,#review,.review-launch,.el-pop,.toast'))peekToggle(false)
})

/* 맞춤법 다듬기: 자동으로 바꾸지 않고, 바뀐 곳을 보여준 뒤 내가 고릅니다. */
const spelling=[
  [/(?<![가-힣])[안않]되요/y,()=>'안 돼요'],[/(?<![가-힣])[안않](되|돼|됐|된)/y,m=>'안 '+m[1]],[/(?<![가-힣])안(보이|보여|나오|나와|들어)/y,m=>'안 '+m[1]],[/되요/y,()=>'돼요'],[/됬/y,()=>'됐'],
  [/([할갈볼줄올릴낼둘])께/y,m=>m[1]+'게'],[/([할갈볼줄될쓸])(수|거)(?=[\s가-힣]|$)/y,m=>m[1]+' '+m[2]],[/몇일/y,()=>'며칠'],[/금새/y,()=>'금세'],[/웬지/y,()=>'왠지'],
  [/오랫만/y,()=>'오랜만'],[/어떻해/y,()=>'어떡해'],[/(로그인|회의|가입)(후|전)(?=[\s에]|$)/y,m=>m[1]+' '+m[2]],
  [/(친구|회의)목록/y,m=>m[1]+' 목록'],[/첫(화면|진입)/y,m=>'첫 '+m[1]],[/ {2,}/y,()=>' ']
]
function polish(text){
  let out='',html='',n=0
  for(let i=0;i<text.length;){
    let hit,to
    for(const [re,fn] of spelling){re.lastIndex=i;if(hit=re.exec(text)){to=fn(hit);break}}
    if(hit){out+=to;html+=`<del>${esc(hit[0])}</del><ins>${esc(to)}</ins>`;n++;i+=hit[0].length}
    else{out+=text[i];html+=esc(text[i]);i++}
  }
  return {out,html,n}
}
const polishBtn=()=>btn('polish','','가<sup>✓</sup>','polish-btn','맞춤법 다듬기')
function openPolish(form){
  $('.polish')?.remove()
  const field=form.querySelector('input,textarea'), r=polish(field.value)
  if(!field.value.trim()){field.focus();return toast('다듬을 글을 먼저 입력해 주세요')}
  const box=document.createElement('div')
  box.className='polish';box.setAttribute('role','status')
  box.innerHTML=r.n?`<small>${r.n}곳을 다듬었어요</small><p>${r.html}</p><div class="peek-actions">${btn('usepolish','','바꾸기','primary small')}${btn('nopolish','','그대로','outline small')}</div>`:`<small>고칠 곳이 없어요</small>${btn('nopolish','close','','','닫기')}`
  box.classList.toggle('clean',!r.n)
  box.apply=()=>{field.value=r.out;box.remove();field.focus()}
  box.field=field
  form.closest('dialog')?form.after(box):form.before(box)
  box.querySelector('button').focus()
  review.sync()
}

/* 공용 채팅의 피크: @피크로 부르면 모두에게 보이는 답을 회의 카드와 함께 남깁니다. */
const botAsks=['@피크 지난 회의 정리해 줘','@피크 로그인은 어떻게 하기로 했어?']
// [답, 보여줄 회의, 회의별 근거 순번]
function botAnswer(s,q){
  const words=q.replace(/@피크/g,'').split(/[\s?!.,]+/).map(w=>w.replace(/(은|는|이|가|을|를|에서|에|의)$/,'')).filter(w=>w.length>1&&!/^(회의|정리|지난|목록|누가|참여|알려|찾아|보여|이어|해줘|어떤|무슨|어떻게|하기로|했|뭐|왜)/.test(w))
  const text=r=>r[0]+(r.brief??'')+r[3].map(m=>m[2]).join(' ')
  const hit=words.length?s.rooms.filter(r=>words.some(w=>text(r).includes(w))):[]
  if(!s.rooms.length)return ['아직 이 워크스페이스에 회의가 없어요.',[]]
  const people=/누가|참여/.test(q), demo=s.rooms.find(r=>r.demo)
  const canned=!people&&demo&&demoAnswers.find(([re])=>re.test(q))
  if(canned)return [canned[1],[demo],[canned[2].filter(n=>demo.events[n-1].kind==='채팅')]]
  const said=r=>people?[]:r.events?.flatMap((e,i)=>e.kind==='채팅'&&words.some(w=>r[3][e.message]?.[2].includes(w))?[i+1]:[]).slice(-3)??[]
  if(hit.length)return [`관련된 회의 ${hit.length}개를 찾았어요.`,hit,hit.map(said)]
  if(/회의|정리|누가|참여|이어|연관/.test(q))return [`이 워크스페이스의 회의 ${s.rooms.length}개를 정리했어요.`,s.rooms.slice(0,5)]
  return ['회의 기록에서 찾지 못했어요. 이 워크스페이스의 회의에 대해 물어봐 주세요.',[]]
}
function botReply(q){
  const s=space, wait=['피크',now(),'회의 기록을 찾아보고 있어요…']
  wait.bot=true;s.messages.push(wait)
  setTimeout(()=>{
    const [text,rooms,quotes=[]]=botAnswer(s,q)
    wait[2]=text;wait.rooms=[...rooms];wait.quotes=quotes
    if(page!=='common'||space!==s)return
    const old=$('#send input'), draft=old.value, focused=document.activeElement===old
    chat();$('#send input').value=draft;if(focused)$('#send input').focus()
    const log=$('.log') // 답이 길어도 첫 줄부터 보이게
    log.scrollTop=log.lastElementChild.offsetTop-log.offsetTop-12
    review.sync()
  },1100)
}
function botCards(m){
  return (m.rooms??[]).map((r,k)=>{
    const i=space.rooms.indexOf(r)
    if(i<0)return '<div class="bot-card"><small>삭제된 회의예요</small></div>'
    const quotes=m.quotes[k]??[]
    const people=[...new Set(r[3].map(x=>x[0]))], link=!quotes.length&&r.linked&&space.rooms.find(x=>x[0]===r.linked[0])
    return `<div class="bot-card">${btn('open:'+i,'',`<b class="grow">${esc(r[0])}</b><small>오늘 ${r[1]}</small>`,'','회의 열기: '+r[0])}
      ${quotes.length?quotes.map((n,j)=>{const e=r.events[n-1];return btn(`pk:jump:${i}:${quotes}:${j}`,'',`<time>${e.time}</time><span>${esc(e.who)}: ${esc(r[3][e.message][2])}</span>${icon('back')}`,'source','이 말을 한 시점의 보드 열기')}).join(''):`<p>${esc(r.brief??'아직 정리할 내용이 없어요.')}</p>`}${people.length&&!quotes.length?`<small>참여 ${people.map(esc).join(', ')}</small>`:''}
      ${link?btn('open:'+space.rooms.indexOf(link),'board',`<span class="grow">이어지는 회의 · ${esc(link[0])}<small>${esc(r.linked[1])}</small></span>`,'linked','이어지는 회의 열기'):''}</div>`}).join('')
}

/* 디자인 검토 메뉴에서 바로 여는 장면 */
const peekScreens={
  peekHome:'피크 메뉴',catchup:'캐치업 요약',peekTour:'근거 따라가기',peekAsk:'질문과 근거',peekWhy:'요소가 바뀐 이유',peekLost:'버린 아이디어 찾기',
  peekBoard:'보드에 넣기 전 미리보기',peekNotes:'결정과 이슈',peekMinutes:'30초 회의록',spell:'맞춤법 다듬기',listMissed:'회의 목록의 못 본 변경',bot:'안내봇: 회의 정리',botSource:'안내봇: 근거로 이동',
  peekEmpty:'새 내용 없음',peekNone:'근거 없는 질문',peekError:'응답 실패'
}
function peekShow(key){
  if(key==='listMissed'){samples[0].seen=DEMO_SEEN;return render()}
  if(/^bot/.test(key)){if(peekScene()!==key)post(botAsks[key==='bot'?0:1]);return}
  peek.base=key==='peekEmpty'?events().length:DEMO_SEEN
  const skip=()=>{ // 기다리지 않고 바로 결과를 보여줍니다
    clearTimeout(peekTimer);peek.reading=false;peekDraw()
  }
  const asked=q=>{peek.thread=[answer(q)];Object.assign(peek,{view:'ask',open:true,called:true});skip()}
  switch(key){
    case 'peekHome':return peekToggle(true)
    case 'catchup':return peekRun('catchup')
    case 'peekEmpty':return peekAct('catchup')
    case 'peekTour':peekRun('catchup');skip();return peekAct('go:catchup:0')
    case 'peekAsk':return asked('카카오 로그인은 왜 빠졌어?')
    case 'peekNone':return asked('점심 메뉴는 뭐로 정했어?')
    case 'peekLost':return asked('아까 버린 아이디어 찾아줘')
    case 'peekWhy':{const o=room[2].find(o=>o[1]==='users')??room[2][0];return o&&peekWhy(o[6])}
    case 'peekBoard':return peekGhosts()
    case 'peekNotes':case 'peekMinutes':peekRun(key==='peekNotes'?'notes':'minutes');return skip()
    case 'peekError':peek.fail=true;peekRun('catchup');return skip()
    case 'spell':$('#send input').value='첫화면에 친구목록이 안보이면 안되요. 제가 할께요!';openPolish($('#send'));return
    default:peekBar()
  }
}
function peekScene(){
  if(page==='common'){const m=space.messages.findLast(m=>m.bot);return !m?'':m.quotes?.some(q=>q.length)?'botSource':'bot'}
  if(page==='home'&&space===spaces[0]&&missedIn(samples[0],samples[0].seen??0).length)return 'listMissed'
  if(!room?.demo)return ''
  if($('#send')?.parentElement.querySelector('.polish'))return 'spell'
  if(peek.tour)return 'peekTour'
  if(peek.ghosts&&past<0)return 'peekBoard'
  if(!peek.open)return ''
  if(peek.fail)return 'peekError'
  if(peek.view==='catchup')return !peek.all&&!missed().length?'peekEmpty':'catchup'
  const last=peek.thread.at(-1)
  return {home:'peekHome',notes:'peekNotes',minutes:'peekMinutes',board:'peekBoard',ask:last?.lost?'peekLost':last?.none?'peekNone':/왜 이렇게 됐어/.test(last?.q)?'peekWhy':'peekAsk'}[peek.view]
}
