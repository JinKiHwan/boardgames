const {randomInt,randomUUID}=require('node:crypto')
const {goods,costs,deck,buildings,points,score}=require('./village-rules')
const zero=()=>goods.map(()=>0)
function pieces(){
 return {receipts:[],stock:zero(),gain:zero(),villages:[],cities:[],bridges:[],cards:[],
  knights:0,road:0,longest:false,army:false,score:0}
}
const total=a=>a.reduce((sum,n)=>sum+n,0)
const index=(i,a)=>Number.isInteger(i)&&i>=0&&i<a.length
const online=p=>Date.now()-p.seen<15000
function shuffle(a){
 for(let i=a.length-1;i>0;i--){
  const j=randomInt(i+1)
  ;[a[i],a[j]]=[a[j],a[i]]
 }
 return a
}
function pay(p,cost){
 if(cost.some((n,i)=>p.stock[i]<n))throw '보유 자원이 부족합니다.'
 cost.forEach((n,i)=>p.stock[i]-=n)
}
// 점 좌표는 반 칸, 세로 반지름의 절반을 단위로 계산해 이웃한 타일의 꼭짓점과 변을 공유한다.
function coastline(expanded){
 const vertices=[],edges=[],centers=[]
 const byPoint=new Map(),byPair=new Set()
 const rows=expanded?[5,6,7,6,5]:[3,4,5,4,3]
 const width=Math.max(...rows)
 const corners=[[0,-2],[1,-1],[1,1],[0,2],[-1,1],[-1,-1]]
 rows.forEach((count,row)=>{
  for(let i=0;i<count;i++){
   const x=width+1-count+i*2,y=2+row*3
   const tile=centers.push([x,y])-1
   const ids=corners.map(([dx,dy])=>{
    const key=[x+dx,y+dy].join(',')
    if(!byPoint.has(key))byPoint.set(key,vertices.push({x:x+dx,y:y+dy,tiles:[]})-1)
    const id=byPoint.get(key)
    vertices[id].tiles.push(tile)
    return id
   })
   ids.forEach((a,j)=>{
    const b=ids[(j+1)%6],pair=[Math.min(a,b),Math.max(a,b)],key=pair.join(',')
    if(!byPair.has(key)){edges.push(pair);byPair.add(key)}
   })
  }
 })
 // 항구는 해안선 위의 변 한 개와 양 끝 꼭짓점을 사용한다.
 const inset=width-rows[0],right=width*2-inset
 const shore=[
  [[inset,1],[inset+1,0]],[[right-1,0],[right,1]],
  [[right,15],[right-1,16]],[[inset+1,16],[inset,15]],
  [[0,7],[0,9]],[[width*2,7],[width*2,9]]
 ].map(pair=>pair.map(point=>byPoint.get(point.join(','))))
 return {vertices,edges,centers,shore,width}
}
module.exports=function createVoyage(max=4){
 const expanded=max===6,grid=coastline(expanded)
 const {vertices,edges}=grid
 let players=[],round=0,phase='대기',turn=0,chat=[],log=[],tiles=[],draw=[],current,target=10
 const discards=new Map()
 let harborGoods=[]
 let blocked=null,raidPending=false,loot=null
 let production=null
 let dice=[],played=false,free=0,knightRaid=false,trade=null,winner=null,host
 const player=id=>players.find(p=>p.id===id)
 // 대화와 공개 행동을 같은 순번으로 정렬한다. 비공개 자원 이력은 따로 보관한다.
 let sequence=0
 function record(msg,construction){
  log.unshift({seq:++sequence,msg,...construction,turn:phase==='배치'?0:turn})
  if(log.length>120)log.pop()
 }
 function recordBuild(me,build,msg,site,link){
  // 배치 직후에는 이미 다음 사람 차례이므로 확정 당시의 소유자와 위치를 남긴다.
  record(me.name+' · '+msg,{build,builder:me.id,site,link})
 }
 function reset(){
  discards.clear();harborGoods=[];production=null
  blocked=null;raidPending=false;loot=null
  phase='대기';trade=null;winner=null;current=null;tiles=[];draw=[];played=false;free=0;knightRaid=false;log=[];turn=0;dice=[]
  players=players.filter(p=>Date.now()-p.seen<30000)
  for(const p of players)Object.assign(p,pieces())
 }
 function tick(){
  if(phase==='대기')players=players.filter(p=>Date.now()-p.seen<30000)
  if(players.length&&players.every(p=>Date.now()-p.seen>90000))reset()
  if(!players.includes(host)||!online(host))host=players.find(online)||players[0]
  if(trade&&trade.ids.some(id=>Date.now()-player(id).seen>30000)){
   trade=null;record('연결이 끊겨 교환을 취소했습니다.')
  }
 }
 function start(){
  if(players.length<2||players.some(p=>!online(p)))throw '접속 중인 참가자 2명 이상이 필요합니다.'
  reset()
  round++;turn=1;phase='배치';current=players[0]
  const size=grid.centers.length-1
  harborGoods=shuffle(goods.map((_,i)=>i))
  const resources=shuffle(goods.map((_,i)=>i))
  tiles=shuffle(Array.from({length:size},(_,i)=>({good:resources[i%goods.length]})))
  tiles.splice(size/2,0,null)
  draw=shuffle(deck())
  record('마을과 다리를 두 번씩 배치한 뒤 생산 번호가 공개됩니다.')
 }
 function harbors(me){
  if(!tiles.length)return []
  const reached=new Set([...buildings(me),...me.bridges.flatMap(id=>edges[id])])
  // 좌우 항구는 전원이 한 차례씩 마칠 때마다 교환 품목을 바꾼다.
  const cycle=Math.floor((turn-1)/players.length)
  return grid.shore.map((pair,i)=>({
   good:i<4?harborGoods[i]:phase==='배치'?null:harborGoods[(cycle+(i-4)*2)%goods.length],
   active:pair.some(n=>reached.has(n))
  }))
 }
 function rates(ports){
  return goods.map((_,i)=>ports.some(port=>port.active&&port.good===i)?2:4)
 }
 function choices(me){
  const initial=phase==='배치'
  if(me!==current||trade||discards.size||raidPending||!(initial||phase==='항해'&&(dice.length||free)))return null
  const used=new Set(players.flatMap(buildings))
  const links=new Set(players.flatMap(p=>p.bridges))
  const connected=new Set(me.bridges.flatMap(i=>edges[i]).filter(id=>!used.has(id)))
  for(const node of buildings(me))connected.add(node)
  const open=edges.map((e,i)=>i).filter(i=>!links.has(i)&&(initial||edges[i].some(id=>connected.has(id))))
  // 마을이 있는 꼭짓점과 그곳에서 변 하나로 닿는 이웃을 제외한다.
  const forbidden=new Set(used)
  for(const [a,b] of edges){
   if(used.has(a))forbidden.add(b)
   if(used.has(b))forbidden.add(a)
  }
  const nodes=vertices.map((v,i)=>i).filter(i=>!forbidden.has(i)&&
    (initial?open.some(e=>edges[e].includes(i)):connected.has(i)))
  return {nodes:!free&&me.villages.length<5?nodes:[],open,
   upgrades:!initial&&!free&&me.cities.length<4?me.villages:[]}
 }
 // 폴링 사이의 획득과 약탈은 각자의 이력으로 한 번씩만 표시한다.
 function changeStock(p,source,amounts,lossTo){
  if(!total(amounts))return
  amounts.forEach((n,i)=>p.stock[i]+=lossTo?-n:n)
  const events=p.receipts
  events.push({seq:(events.at(-1)?.seq||0)+1,source,amounts,lossTo})
  if(events.length>8)events.shift()
 }
 function place(me,v){
  const available=choices(me)
  if(!available.nodes.includes(v?.node)||!available.open.includes(v.bridge)||!edges[v.bridge].includes(v.node))throw '빈 꼭짓점과 그곳에 이어진 다리를 고르세요.'
  me.villages.push(v.node);me.bridges.push(v.bridge)
  const initial=zero()
  for(const t of vertices[v.node].tiles)if(tiles[t])initial[tiles[t].good]++
  changeStock(me,'마을 배치 수확',initial)
  recordBuild(me,'place',me.villages.length+'번째 마을과 다리를 놓았습니다.',v.node,v.bridge)
  if(turn<players.length*2){
   turn++
   current=players[Math.min(turn-1,players.length*2-turn)]
   return
  }
  const faces=[2,3,4,5,6,8,9,10,11,12]
  const numbers=shuffle([...faces,3,4,5,6,8,9,10,11,...(expanded?faces:[])])
  for(const t of tiles)if(t)t.face=numbers.pop()
  turn=1;current=players[0];phase='항해'
  record('배치 완료 · 생산 번호를 공개했습니다.')
 }
 function build(me,v){
  const options=choices(me)
  if(!options)throw '지금은 건설할 수 없습니다.'
  const id=v?.id
  if(v?.type==='bridge'&&options.open.includes(id)){
   if(free)free--
   else pay(me,costs.bridge)
   me.bridges.push(id)
   if(free&&!choices(me).open.length)free=0
   recordBuild(me,'bridge','다리를 연결했습니다.',undefined,id)
  }else if(v?.type==='village'&&options.nodes.includes(id)){
   pay(me,costs.village);me.villages.push(id)
   recordBuild(me,'village','마을을 세웠습니다.',id)
  }else if(v?.type==='city'&&options.upgrades.includes(id)){
   pay(me,costs.city)
   me.villages.splice(me.villages.indexOf(id),1)
   me.cities.push(id)
   recordBuild(me,'city','마을을 도시로 발전시켰습니다.',id)
  }else throw '건설할 수 있는 곳을 선택하세요.'
 }
 function buy(me){
  if(!draw.length)throw '발전 카드가 소진되었습니다.'
  pay(me,costs.card)
  me.cards.push({name:draw.pop(),bought:turn})
  record(me.name+' · 발전 카드를 한 장 샀습니다.')
 }
 function useCard(me,v){
  const card=me.cards[v?.index]
  if(played||!index(v?.index,me.cards)||card.bought>=turn||card.name==='승점')
   throw '지금 사용할 수 없는 카드입니다.'
  const picks=v.goods,bonus=zero()
  switch(card.name){
   case '기사':
    raidPending=knightRaid=true
    break
   case '독점':
    if(!index(v.good,goods))throw '독점할 자원을 고르세요.'
    for(const p of players)if(p!==me){
     const lost=zero()
     lost[v.good]=p.stock[v.good]
     bonus[v.good]+=lost[v.good]
     changeStock(p,'독점으로 빼앗김',lost,me.id)
    }
    break
   case '자원 발견':
    if(!Array.isArray(picks)||picks.length!==2||!picks.every(i=>index(i,goods)))throw '자원 두 장을 고르세요.'
    for(const i of picks)bonus[i]++
    break
   case '도로 건설':
    free=2
    if(!choices(me).open.length){free=0;throw '다리를 놓을 자리가 없습니다.'}
    break
  }
  changeStock(me,card.name,bonus)
  played=true
  me.cards.splice(v.index,1)
  record(me.name+' · '+card.name+' 사용'+(card.name==='독점'?' · '+goods[v.good]:''))
 }
 function updateScore(changed){
  score(players,edges,changed)
  // 이전 차례에 특별 승점을 넘겨받아도 자기 차례가 시작되어야 승리한다.
  if(phase==='항해'&&current.score+points(current)>=target){
   winner=current.id;phase='결과';free=0
   record(current.name+' · '+(current.score+points(current))+'점으로 승리했습니다.')
  }
 }
 function next(){
  current=players[(players.indexOf(current)+1)%players.length]
  turn++;dice=[];production=null;played=false;free=0;knightRaid=false;loot=null
  for(const p of players)p.gain=zero()
 }
 function roll(){
  if(dice.length)throw '이미 주사위를 굴렸습니다.'
  dice=[randomInt(1,7),randomInt(1,7)]
  // 생산 시점의 위치와 지급량을 보존해 이후 건설·도둑 이동이 수확 표시를 바꾸지 않게 한다.
  const sum=total(dice)
  const fields=tiles.flatMap((tile,i)=>tile?.face===sum&&i!==blocked?[i]:[])
  production={turn,fields,nodes:[]}
  if(sum===7){
   for(const p of players){
    const count=total(p.stock)
    if(count>=8)discards.set(p.id,Math.floor(count/2))
   }
   raidPending=!discards.size
   record(current.name+' · '+dice.join(' + ')+' = 7 · '+(raidPending?'도둑이 이동합니다.':'자원을 버릴 사람 '+discards.size+'명'))
   return
  }
  for(const p of players){
   for(const node of buildings(p)){
    const count=p.cities.includes(node)?2:1
    for(const t of vertices[node].tiles)if(fields.includes(t)){
     p.gain[tiles[t].good]+=count
     production.nodes.push({node,t,count})
    }
   }
   changeStock(p,'주사위 수확',p.gain)
  }
  record(current.name+' · 주사위 '+dice.join(' + ')+' = '+total(dice)+' · 총 '+players.reduce((n,p)=>n+total(p.gain),0)+'개 생산'+(tiles[blocked]?.face===total(dice)?' · '+goods[tiles[blocked].good]+' 타일 한 곳 봉쇄':''))
 }
 function discard(me,amounts){
  const due=discards.get(me.id)
  if(!due)throw '버릴 자원이 없거나 이미 확정했습니다.'
  if(!Array.isArray(amounts)||amounts.length!==goods.length||
     amounts.some((n,i)=>!Number.isSafeInteger(n)||n<0||n>me.stock[i])||total(amounts)!==due)
   throw '보유한 자원 중 정확히 '+due+'개를 골라 주세요.'
  pay(me,amounts)
  discards.delete(me.id)
  if(!discards.size){
   raidPending=true
   record('모두 자원을 버렸습니다. '+current.name+' 님이 도둑을 이동합니다.')
  }
 }
 function raidOptions(){
  return tiles.map((tile,i)=>{
   if(!tile||i===blocked)return null
   return players.filter(p=>p!==current&&total(p.stock)>0&&
    buildings(p).some(node=>vertices[node].tiles.includes(i))).map(p=>p.id)
  })
 }
 function moveBandit(v){
  const tile=v?.tile,targets=index(tile,tiles)&&raidOptions()[tile]
  if(!targets)throw '도둑이 없는 다른 생산 타일을 고르세요.'
  if(v.target!==null&&!targets.includes(v.target))throw '그 타일에 마을과 자원이 있는 상대를 선택하세요.'
  if(knightRaid&&targets.length&&!v.target)throw '약탈할 상대를 고르세요.'
  if(knightRaid){current.knights++;knightRaid=false}
  loot=null
  const victim=player(v.target)
  if(victim){
   // 보유한 개별 자원 한 개마다 같은 확률을 부여한다.
   let draw=randomInt(total(victim.stock))
   const good=victim.stock.findIndex(n=>(draw-=n)<0)
   const taken=zero();taken[good]=1
   changeStock(victim,'도둑에게 빼앗김',taken,current.id)
   changeStock(current,'약탈 성공',taken)
   loot={victim:victim.id,good}
  }
  blocked=tile;raidPending=false
  record(current.name+' · '+goods[tiles[tile].good]+' '+tiles[tile].face+'번 타일 봉쇄'+
   (victim?' · '+victim.name+' 님에게서 자원 1개 약탈':' · 약탈 없음'))
 }
 function invite(me,id){
  const other=player(id)
  if(!other||other===me||!online(other))throw '거래할 상대를 다시 선택하세요.'
  trade={id:randomUUID(),ids:[me.id,id],accepted:false,offers:[zero(),zero()],rev:0,locked:[false,false],yes:[false,false]}
 }
 function negotiate(me,a,v){
  const t=trade,i=t.ids.indexOf(me.id)
  if(i<0||t.id!==v?.id)throw '진행 중인 내 거래가 아닙니다.'
  if(a==='cancel'){
   record(me.name+' 님이 교환을 취소했습니다.');trade=null;return
  }
  if(a==='accept'&&i===1&&!t.accepted){t.accepted=true;return}
  if(!t.accepted)throw '상대의 수락을 기다려 주세요.'
  if(a==='offer'){
   if(!index(v.good,goods)||![1,-1].includes(v.delta))throw '수량이 올바르지 않습니다.'
   const n=t.offers[i][v.good]+v.delta
   if(n<0||n>me.stock[v.good])throw '보유 수량을 확인하세요.'
   t.offers[i][v.good]=n
   t.rev++;t.locked.fill(false);t.yes.fill(false)
   return
  }
  // 서로 같은 버전의 제안에 두 번씩 동의해야만 자원을 이동한다.
  if(t.rev!==v.rev)throw '제안이 바뀌었습니다. 수량을 다시 확인하세요.'
  if(a==='unlock'){
   t.rev++;t.locked.fill(false);t.yes.fill(false);return
  }
  if(t.offers.some(x=>!total(x)))throw '양쪽 모두 자원을 올려 주세요.'
  if(a==='lock'){t.locked[i]=true;return}
  if(a!=='confirm'||!t.locked.every(Boolean))throw '양쪽의 교환 확정이 필요합니다.'
  t.yes[i]=true
  if(!t.yes.every(Boolean))return
  const sides=t.ids.map(player)
  const after=sides.map((p,k)=>p.stock.map((n,j)=>{
   if(n<t.offers[k][j])throw '보유 자원이 부족합니다.'
   return n-t.offers[k][j]
  }))
  sides.forEach((p,k)=>{
   p.stock=after[k]
   changeStock(p,'교환 완료',t.offers[1-k])
  })
  record(sides.map(p=>p.name).join(' ↔ ')+' · 교환 완료')
  trade=null
 }
 function play(me,a,v){
  if(discards.size){
   if(a==='discard')return discard(me,v)
   throw '모두 자원을 버린 뒤 도둑을 이동하세요.'
  }
  if(a==='skipTurn'&&me===host&&!online(current)){
   if(raidPending){
    const opts=raidOptions(),tile=opts.findIndex(x=>x!==null)
    moveBandit({tile,target:opts[tile][0]??null})
   }
   trade=null;next();return
  }
  if(trade)return negotiate(me,a,v)
  if(me!==current)throw '내 차례에만 할 수 있습니다.'
  if(raidPending){
   if(a==='raid')return moveBandit(v)
   throw '먼저 도둑을 이동하세요.'
  }
  if(free){
   if(a==='build'&&v?.type==='bridge')return build(me,v)
   throw '무료 다리 건설을 먼저 완료하세요.'
  }
  if(a==='use')return useCard(me,v)
  if(a==='roll')return roll()
  if(!dice.length)throw '먼저 주사위를 굴리세요.'
  if(a==='finish')return next()
  if(a==='invite')return invite(me,v)
  if(a==='build')return build(me,v)
  if(a==='port'){
   if(!index(v?.give,goods)||!index(v.get,goods)||v.give===v.get)throw '교역소 수량을 확인하세요.'
   const rate=rates(harbors(me))[v.give]
   if(me.stock[v.give]<rate)throw '보유 자원이 부족합니다.'
   me.stock[v.give]-=rate
   const received=zero();received[v.get]=1
   changeStock(me,'교역소',received)
   record(me.name+' · '+(rate===2?'해안 항구 2:1':'등대 교역소 4:1')+' 교환');return
  }
  if(a==='buy')return buy(me)
  throw '지금 할 수 없는 행동입니다.'
 }
 function view(me){
  if(!me)return {phase,count:players.length,max}
  const mine=trade?.ids.includes(me.id),ports=harbors(me)
  return {key:me.key,id:me.id,phase,round,max,host:host===me,chat,log,tiles,dice,turnNo:turn,target,
   goods,costs,production,receipts:me.receipts,cards:me.cards,played,free,knightRaid,remaining:draw.length,
   ports,rates:rates(ports),discard:discards.size?{required:discards.get(me.id)||0,waiting:[...discards.keys()]}:null,
   blocked,raidPending,raidOptions:raidPending&&me===current?raidOptions():null,
   loot:loot&&(me===current||me.id===loot.victim)?{good:loot.good,taken:me.id===loot.victim}:null,
   grid:tiles.length?grid:null,choices:choices(me),current:current?.id,winner,stock:me.stock,gain:me.gain,busy:!!trade,trade:mine?trade:null,
   players:players.map(p=>({id:p.id,name:p.name,color:p.color,host:p===host,offline:!online(p),
    villages:p.villages,cities:p.cities,bridges:p.bridges,count:total(p.stock),
    road:p.road,longest:p.longest,knights:p.knights,army:p.army,cardCount:p.cards.length,
    score:p.score+(winner===p.id?points(p):0),revealed:winner===p.id?points(p):0}))}
 }
 return function handle({key,a,v,s,r,n}){
  tick()
  let me=players.find(p=>p.key===key)
  if(!me&&a==='join'){
   const name=String(v??'').trim()
   if(phase!=='대기'||players.length>=max)throw '게임 진행 중이거나 정원이 찼습니다.'
   if(!name||name.length>12||players.some(p=>p.name===name))throw '중복되지 않는 1~12자 이름을 입력하세요.'
   let color=0
   while(players.some(p=>p.color===color))color++
   players.push(me={key:randomUUID(),id:randomUUID(),name,color,...pieces(),seen:Date.now()})
   host??=me
  }
  if(!me)return view()
  me.seen=Date.now()
  if(!a||a==='join')return view(me)
  if(s!==phase||r!==round)throw '게임 단계가 바뀌었습니다.'
  if(a==='chat'){
   if(typeof v==='string'&&v.trim()){
    if(Date.now()-me.last<350)throw '잠시 후 보내세요.'
    me.last=Date.now();chat.push({seq:++sequence,id:me.id,color:me.color,name:me.name,msg:v.trim().slice(0,240)})
    if(chat.length>120)chat.shift()
   }
  }else if(a==='leave'&&phase==='대기'){
   players.splice(players.indexOf(me),1);tick();return view()
  }else if(a==='target'&&phase==='대기'&&me===host){
   if(!Number.isInteger(v)||v<3||v>22)throw '목표 승점은 3~22점 사이로 정하세요.'
   target=v
  }else if(a==='start'&&phase==='대기'&&me===host)start()
  else if(a==='reset'&&phase!=='대기'&&me===host)reset()
  else if(phase==='배치'&&n===turn&&a==='place'&&me===current)place(me,v)
  else if(phase==='배치'&&n===turn&&a==='autoPlace'&&me===host&&!online(current)){
   const {nodes,open}=choices(current)
   const node=shuffle(nodes)[0]
   place(current,{node,bridge:open.find(i=>edges[i].includes(node))})
  }
  else if(phase==='항해'&&n===turn)play(me,a,v)
  else throw '현재 차례와 권한을 확인하세요.'
  if(['place','autoPlace','build','buy','raid','finish','skipTurn'].includes(a))
   updateScore(['place','autoPlace','build'].includes(a))
  return view(me)
 }
}
