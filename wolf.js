const {randomInt,randomUUID}=require('node:crypto')
const places=['종탑','부두','숲길']
const steps=['확인','장소','늑대','탐정','예언자','하수인','말썽쟁이']
const signalRoles=['늑대','하수인']
function createWolf(){
let players=[],chat=[],center=[],phase='대기',end=0,round=0,step=0
let outcome,nightActions=[],hunt=false
const job=()=>steps[step]
const wolves=()=>players.filter(p=>p.initial==='늑대')
const card=id=>players.find(p=>p.id===id)||center.find(p=>p.id===id)
function deck(n){
 const jobs=['늑대','탐정','예언자','하수인','말썽쟁이']
 if(n>=7)jobs.push('늑대')
 while(jobs.length<n+3)jobs.push('주민')
 return jobs
}
function say({id,name,color},msg){
 chat.push({id,name,color,msg})
 if(chat.length>120)chat.shift()
}
function clearPlayer(p){
 Object.assign(p,{initial:null,role:null,note:'',path:null,vote:null,dead:false,opened:false,ready:false,acted:false,vision:[]})
}
function lobby(){
 phase='대기';end=0;step=0;outcome=undefined;nightActions=[];center=[]
 players=players.filter(p=>Date.now()-p.seen<30000)
 players.forEach(clearPlayer)
}
function turnSeconds(){
 return step<2?25:20
}
function beginTurn(){
 // 중앙에 놓인 역할도 목록과 제한 시간을 동일하게 표시한다.
 const absent=step>=2&&!players.some(p=>p.initial===job())
 end=Date.now()+turnSeconds()*1000
 autoPass=absent?Date.now()+randomInt(6,16)*1000:0
}
let autoPass=0
function deal(){
 round++;chat=[];phase='밤';step=0;nightActions=[];outcome=undefined
 const jobs=deck(players.length)
 const draw=()=>jobs.splice(randomInt(jobs.length),1)[0]
 // 참가자와 중앙 세 자리에 같은 더미에서 순서대로 배정한다.
 for(const p of players){
  clearPlayer(p)
  p.initial=p.role=draw()
 }
 center=Array.from({length:3},(_,i)=>{
  const role=draw()
  return {id:'c'+i,name:'중앙 '+(i+1)+'번',role,initial:role}
 })
 beginTurn()
}
function dawn(){
 if(hunt){
  for(const wolf of wolves()){
   const others=players.filter(p=>p!==wolf&&p.path===wolf.path)
   const victim=others.length===1&&others[0].initial!=='늑대'?others[0]:null
   if(victim)victim.dead=true
   wolf.note=victim?'사냥에 성공했습니다.':'사냥에 실패했습니다.'
   nightActions.find(a=>a.actor===wolf.id).victim=victim?.id??null
  }
  const finalWolves=players.filter(p=>p.role==='늑대')
  if(finalWolves.length&&finalWolves.every(p=>p.dead))return finishGame(true)
 }
 phase='토론';end=Date.now()+180000
}
function finishGame(atDawn=false){
 const options=[...players.filter(p=>!p.dead).map(p=>p.id),'center']
 const counts=Object.fromEntries(options.map(id=>[id,players.filter(p=>p.vote===id).length]))
 const top=options.filter(id=>counts[id]===Math.max(...Object.values(counts)))
 const leader=!atDawn&&top.length===1?top[0]:null
 const noWolf=!players.some(p=>p.role==='늑대')
 const found=noWolf?leader==='center':card(leader)?.role==='늑대'
 const winner=atDawn||found?'마을':players.some(p=>['늑대','하수인'].includes(p.role))?'늑대':'무승부'
 outcome={winner,noWolf,atDawn,leader,counts,night:nightActions}
 phase='결과';end=0
}
function swap(a,b){
 const changes=[{id:a.id,before:a.role,after:b.role},{id:b.id,before:b.role,after:a.role}]
 ;[a.role,b.role]=[b.role,a.role]
 return changes
}
function resolveAbility(actor,targets){
 const action={actor:actor.id,job:actor.initial}
 actor.acted=true
 if(signalRoles.includes(actor.initial)){
  action.confirmed=!!targets
  actor.note=!targets?'신호 확인 시간이 끝났습니다.':
   actor.initial==='하수인'&&!wolves().length?'시작 늑대가 참가자 중에 없었습니다.':'늑대 신호를 확인했습니다.'
 }else if(!targets?.length){
  action.skipped=targets?'skip':'timeout'
  actor.note=targets?'능력을 생략했습니다.':'능력 사용 시간이 끝났습니다.'
 }else{
  const [a,b]=targets.map(card)
  if(actor.initial==='탐정'){
   action.target=a.id
   actor.note=a.name+' 님의 행선지 · '+places[a.path]
  }else if(actor.initial==='예언자'){
   // 말썽쟁이가 나중에 바꿔도 조사 시점의 역할을 기록한다.
   action.seen=actor.vision=targets.map(id=>({id,role:card(id).initial}))
   actor.note=actor.vision.map(c=>card(c.id).name+' · '+c.role).join(' / ')
  }else if(actor.initial==='말썽쟁이'){
   action.changes=swap(a,b)
   actor.note=a.name+' ↔ '+b.name+' 교환 완료'
  }
 }
 nightActions.push(action)
}
function advance(){
 if(phase==='밤'){
  if(job()==='장소')for(const p of players)p.path??=randomInt(places.length)
  if(step>=2){
   const actors=players.filter(p=>p.initial===job())
   if(!actors.length)nightActions.push({job:job(),reserve:true})
   for(const p of actors)if(!p.acted)resolveAbility(p)
  }
  step++
  autoPass=0
  if(step<steps.length)beginTurn()
  else dawn()
 }else if(phase==='토론'){
  phase='투표';end=Date.now()+45000
 }else if(phase==='투표')finishGame()
}
function tick(){
 if(phase==='대기')players=players.filter(p=>Date.now()-p.seen<30000)
 if(players.length&&players.every(p=>Date.now()-p.seen>60000)){lobby();chat=[]}
 if((end&&Date.now()>=end)||(phase==='밤'&&autoPass&&Date.now()>=autoPass))advance()
 if(players.length&&Date.now()-players[0].seen>15000){
  const i=players.findIndex(p=>Date.now()-p.seen<5000)
  if(i>0)players.unshift(...players.splice(i,1))
 }
}
function validTargets(me,turn,ids){
 if(!Array.isArray(ids)||ids.length>2||new Set(ids).size!==ids.length)return false
 if(!ids.length)return true // 신호 확인 또는 능력 생략
 if(ids.some(id=>me.id===id||!card(id)))return false
 const middle=ids.filter(id=>center.some(c=>c.id===id)).length
 if(turn==='탐정')return ids.length===1&&middle===0
 if(turn==='예언자')return ids.length===1&&middle===0||ids.length===2&&middle===2
 if(turn==='말썽쟁이')return ids.length===2&&middle<=1
 return false
}
function useAbility(me,turn,v){
 if(phase!=='밤'||step<2||turn!==job()||me.initial!==turn||me.acted)throw '현재 행동할 수 없습니다.'
 if(!validTargets(me,turn,v))throw '대상을 다시 선택하세요.'
 resolveAbility(me,v)
 if(players.every(p=>p.initial!==turn||p.acted))advance()
}
function view(me){
 const reveal=phase==='결과',night=phase==='밤'
 const mine=night&&(step===0?!me.ready:step===1?me.path==null:me.initial===job()&&!me.acted)
 const signals=mine&&signalRoles.includes(job())?wolves().filter(p=>p!==me).map(p=>p.id):undefined
 return {key:me.key,id:me.id,host:me===players[0],phase,round,left:Math.max(0,Math.ceil((end-Date.now())/1000)),
  chat,hunt,deck:deck(Math.max(players.length,3)),outcome:reveal?outcome:undefined,
  note:me.note,path:me.path,vote:me.vote,seen:me.vision,
  turn:night?{steps,step,signals,seconds:turnSeconds(),mine}:undefined,
  center:center.map(c=>({id:c.id,name:c.name,...(reveal?{role:c.role,initial:c.initial}:{})})),
  players:players.map(p=>({name:p.name,id:p.id,dead:p.dead,offline:Date.now()-p.seen>7000,
   done:night&&step===0?p.ready:night&&step===1?p.path!=null:phase==='투표'&&!!p.vote,
   initial:reveal?p.initial:undefined,
   role:reveal?p.role:phase!=='대기'&&p===me&&(p.opened||step>0)?p.initial:undefined,
   vote:reveal?(p.vote==='center'?'늑대 없음':card(p.vote)?.name||'기권'):undefined}))}
}
function handle({key,a,v,r,s,turn}){
 tick()
 let me=players.find(p=>p.key===key)
 if(!me&&a==='join'){
  const name=String(v??'').trim()
  if(phase!=='대기'||players.length>=10)throw '게임 진행 중이거나 정원이 찼습니다.'
  if(!name||name.length>12||players.some(p=>p.name===name))throw '중복되지 않는 1~12자 이름을 입력하세요.'
  let color=0
  while(players.some(p=>p.color===color))color++
  players.push(me={name,key:randomUUID(),id:randomUUID(),color,path:null,vote:null,dead:false})
 }
 if(!me)return {phase,count:players.length}
 me.seen=Date.now()
 const host=me===players[0]
 if(a&&a!=='join'&&(s!==phase||r!==round))throw '단계가 바뀌었습니다.'
 if(a==='leave'&&phase==='대기'){players.splice(players.indexOf(me),1);return {phase,count:players.length}}
 if(host&&a==='start'&&phase==='대기'&&players.length>=3){
  if(players.some(p=>Date.now()-p.seen>7000))throw '접속이 끊긴 참가자가 있습니다. 자동 퇴장을 기다려 주세요.'
  deal()
 }
 if(a==='hunt'&&phase==='대기'&&host)hunt=!!v
 if(host&&a==='next'&&phase==='토론')advance()
 if(host&&a==='reset'&&phase!=='대기')lobby()
 if(me.dead&&phase!=='결과'&&['chat','vote','ability'].includes(a))throw '사망자는 관전만 가능합니다.'
 if(a==='chat'&&phase!=='밤'&&typeof v==='string'&&v.trim()){
  if(Date.now()-me.last<400)throw '잠시 후 보내세요.'
  me.last=Date.now();say(me,v.trim().slice(0,240))
 }
 if(a==='peek'||a==='ready'){
  if(phase!=='밤'||step!==0||me.ready)throw '카드 확인이 끝났습니다.'
  if(a==='peek')me.opened=true
  else{
   if(!me.opened)throw '내 카드를 먼저 열어 주세요.'
   me.ready=true
   if(players.every(p=>p.ready))advance()
  }
 }
 if(a==='path'){
  if(phase!=='밤'||step!==1||me.path!=null)throw '지금은 장소를 선택할 수 없습니다.'
  if(!Number.isInteger(v?.path)||!places[v.path])throw '장소를 다시 선택하세요.'
  me.path=v.path
  if(players.every(p=>p.path!=null))advance()
 }
 if(a==='ability')useAbility(me,turn,v)
 if(a==='vote'&&phase==='투표'){
  if(v!=='center'&&!players.some(p=>p.id===v&&p!==me&&!p.dead))throw '투표할 수 없는 대상입니다.'
  me.vote??=v
  if(players.every(p=>p.dead||p.vote))advance()
 }
 return view(me)
}
return handle
}
module.exports=createWolf
