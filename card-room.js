const {randomUUID,randomInt}=require('node:crypto')
const snake=require('./snake')
const ranks=()=>Array.from({length:15},(_,i)=>i+1)
const prizes=()=>ranks().map(n=>n>10?10-n:n)
const sum=list=>list.reduce((a,b)=>a+b,0)
function shuffle(list){
 for(let i=list.length-1;i>0;i--){
  const j=randomInt(i+1)
  ;[list[i],list[j]]=[list[j],list[i]]
 }
 return list
}
// 가장 높은 사람 또는 가장 낮은 사람이 겹칠 때만 이월한다.
function settle(pot,bids){
 const points=sum(pot)
 const target=points>0?Math.max(...bids):Math.min(...bids)
 const tie=bids.filter(n=>n===target).length>1
 return {points,winner:points&&!tie?bids.indexOf(target):-1}
}
const fresh=()=>({score:0,won:[],hand:ranks(),bid:null,ready:false})
const aliases=['단비','해솔','유자','밤비','루비','다온','여울','별이','포도','두리']
function createRoom(kind,{now=Date.now,shuffleDeck=shuffle}={}){
 const serpents=kind==='snake'
 const max=5
 let players=[],host,phase='대기',round=0,turnNo=0,chat=[]
 let deck=[],table=[],drawn=null,choices=[],current=0,last=null,history=[],pot=[]
 let botAt=0,deadline=0,draft=null
 const online=p=>p.bot||(!p.left&&now()-p.seen<15000)
 function lobby(){
  players=players.filter(p=>!p.left&&(p.bot||now()-p.seen<30000))
  if(!players.some(p=>!p.bot))players=[]
  if(!players.includes(host)||!online(host))host=players.find(p=>!p.bot&&online(p))||players.find(p=>!p.bot)
 }
 function clear(){
  phase='대기';deck=[];table=[];drawn=null;choices=[];pot=[];history=[];last=null
  deadline=botAt=turnNo=current=0;draft=null
  lobby()
  players.forEach(p=>Object.assign(p,fresh()))
 }
 function start(){
  if(players.length<2||players.some(p=>!online(p)))throw '접속 중인 참가자가 2명 이상 필요합니다.'
  clear()
  round++;turnNo=1
  deck=shuffleDeck(serpents?snake.deck():prizes())
  phase=serpents?'뽑기':'선택'
  if(!serpents)pot.push(deck.pop())
  botAt=now()+950
 }
 function draw(){
  drawn=deck.pop()
  choices=snake.moves(table,drawn)
  phase='연결'
  botAt=now()+1150
 }
 function place(i){
  if(!Number.isInteger(i)||!choices[i])throw '가능한 연결을 고르세요.'
  const move=choices[i]
  commit({...move,table:snake.play(table,move)})
 }
 function commit(move){
  const p=players[current]
  table=move.table
  draft=null
  if(move.complete){
   p.score+=move.line.length
   p.won.push(move.line)
  }
  last={id:p.id,name:p.name,card:drawn,turn:turnNo,complete:move.complete,line:move.line}
  choices=[];drawn=null
  if(!deck.length){phase='결과';return}
  current=(current+1)%players.length
  turnNo++;phase='뽑기';botAt=now()+(last.complete?2400:1050)
 }
 function bid(p,value){
  if(p.bid!==null||!p.hand.includes(value))throw '손에 남은 카드 한 장만 낼 수 있습니다.'
  p.bid=value
  p.hand.splice(p.hand.indexOf(value),1)
  if(players.some(q=>q.bid===null))return
  const bids=players.map(q=>q.bid)
  const {points,winner}=settle(pot,bids)
  if(winner>=0){
   players[winner].score+=points
   players[winner].won.push(...pot)
  }
  history.push({turn:turnNo,pot:pot.slice(),points,bids,winner})
  phase='공개';deadline=now()+5000
 }
 function advance(){
  deadline=0
  if(!deck.length){phase='결과';return}
  if(history.at(-1).winner>=0)pot=[]
  pot.push(deck.pop())
  for(const p of players){p.bid=null;p.ready=false}
  turnNo++;phase='선택';botAt=now()+850
 }
 // 가상 플레이어는 공개된 판과 자기 손패만 사용한다.
 function auto(p){
  if(phase==='뽑기')return draw()
  if(phase==='연결'){
   const scores=choices.map(m=>Number(m.complete)*100+m.line.length+randomInt(3))
   return place(scores.indexOf(Math.max(...scores)))
  }
  const points=sum(pot)
  // 큰 점수에 힘을 아끼는 정도를 달리하고, 가끔 낮은 패를 소진한다.
  const style=players.filter(q=>q.bot).indexOf(p)
  const weight=[1.6,1.05,1.35,1.85][style]??1.4
  const pass=points===0||(points>0&&randomInt(7)===0)
  const target=pass?p.hand[0]:Math.round(Math.min(15,Math.abs(points)*(points<0?1.7:1)*weight))+randomInt(7)-3
  const best=p.hand.reduce((a,b)=>Math.abs(a-target)<=Math.abs(b-target)?a:b)
  bid(p,best)
 }
 function pending(p){
  return serpents?['뽑기','연결'].includes(phase)&&players[current]===p:phase==='선택'&&p.bid===null
 }
 function tick(){
  if(phase==='대기')return lobby()
  if(players.every(p=>p.bot||p.left||now()-p.seen>90000))return clear()
  if(!online(host))host=players.find(p=>!p.bot&&online(p))||host
  if(phase==='공개'&&now()>=deadline)return advance()
  if(now()>=botAt){
   const bot=players.find(p=>p.bot&&pending(p))
   if(bot){auto(bot);if(phase==='선택')botAt=now()+420}
  }
 }
 function view(me){
  if(!me)return {phase,count:players.length,max}
  const winners=phase==='결과'?players.filter(p=>p.score===Math.max(...players.map(q=>q.score))).map(p=>p.id):[]
  const data={key:me.key,id:me.id,host:me===host,phase,round,turnNo,max,chat,winners,remaining:deck.length,
   players:players.map(({id,name,bot,score,won,bid,ready,color},i)=>({
    id,name,bot,score,won,ready,color,offline:!online(players[i]),host:players[i]===host,
    submitted:bid!==null,waiting:pending(players[i])
   }))}
  if(serpents)return {...data,current:players[current]?.id,table,drawn,choices:players[current]===me?choices:[],
   draft:players[current]===me&&draft?draft.view():null,last,colors:snake.colors}
  return {...data,hand:me.hand,mine:me.bid,pot,history,left:Math.max(0,Math.ceil((deadline-now())/1000))}
 }
 function join(name,bot){
  if(phase!=='대기'||players.length>=max)throw '게임 중이거나 정원이 찼습니다.'
  if(!name||name.length>12||players.some(p=>p.name===name))throw '중복되지 않는 1~12자 이름을 입력하세요.'
  const color=[0,1,2,3,4].find(n=>players.every(p=>p.color!==n))
  const p={...fresh(),name,color,bot,id:randomUUID(),key:randomUUID(),seen:now()}
  players.push(p)
  host??=p
  return p
 }
 return ({key,a,v,r,s,n})=>{
  tick()
  let me=players.find(p=>p.key===key&&!p.bot&&!p.left)
  if(!me&&a==='join')me=join(String(v??'').trim(),false)
  if(!me)return view()
  me.seen=now()
  if(!a||a==='join')return view(me)
  if(r!==round)throw '새 판이 시작되었습니다.'
  if(a==='chat'){
   const msg=typeof v==='string'?v.trim().slice(0,240):''
   if(msg){
    if(now()-me.spoke<350)throw '잠시 후 보내세요.'
    me.spoke=now()
    chat.push({id:me.id,name:me.name,color:me.color,msg})
    if(chat.length>120)chat.shift()
   }
  }else if(a==='reset'&&me===host&&phase!=='대기')clear()
  else if(s!==phase||n!==turnNo)throw '이미 차례가 넘어갔습니다.'
  else if(a==='leave'&&['대기','결과'].includes(phase)){
   // 결과의 입찰 기록은 좌석 순서를 참조한다. 남은 참가자가 확인할 때까지 보존한다.
   me.left=true
   tick()
   return view()
  }else if(a==='addBot'&&me===host&&phase==='대기'){
   join(aliases.find(name=>players.every(p=>p.name!==name)),true)
  }else if(a==='removeBot'&&me===host&&phase==='대기'&&players.some(p=>p.id===v&&p.bot)){
   players=players.filter(p=>p.id!==v)
  }else if(a==='start'&&me===host&&['대기','결과'].includes(phase))start()
  else if(a==='auto'&&me===host){
   const p=players.find(q=>q.id===v&&!online(q)&&pending(q))
   if(!p)throw '연결이 끊긴 사람의 차례만 대행할 수 있어요.'
   auto(p)
  }else if(a==='draw'&&phase==='뽑기'&&pending(me))draw()
  else if(phase==='연결'&&pending(me)){
   if(!draft&&a==='place')place(v)
   else if(!draft&&a==='edit'&&Number.isInteger(v)&&choices[v])draft=snake.edit(table,choices[v],drawn)
   else if(!draft)throw '연결할 위치를 고르세요.'
   else if(a==='cancelEdit')draft=null
   else if(a==='finishEdit')commit(draft.finish())
   else draft.act(a,v)
  }
  else if(a==='bid'&&phase==='선택')bid(me,v)
  else if(a==='next'&&phase==='공개'){
   me.ready=true
   if(players.every(p=>p.bot||!online(p)||p.ready))advance()
  }else throw '지금은 할 수 없는 행동입니다.'
  return view(me)
 }
}
module.exports={createRoom,settle,prizes}
