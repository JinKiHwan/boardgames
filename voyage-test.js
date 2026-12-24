const assert=require('node:assert/strict')
// 테스트에서 필요한 주사위 눈만 고정한다. 섞기와 약탈에는 원래 난수를 사용한다.
const crypto=require('node:crypto'),random=crypto.randomInt,forced=[]
crypto.randomInt=(...args)=>args[0]===1&&args[1]===7&&forced.length?forced.shift():random(...args)
const {handle}=require('./server')
crypto.randomInt=random
function forceSum(n){
 const first=Math.min(n-1,6)
 forced.push(first,n-first)
}
const run=input=>structuredClone(handle(input))
const create=(game,expanded=false)=>run({a:'create',v:{name:'선장',game,expanded}})
const join=(p,name)=>run({room:p.room,a:'join',v:name})
const poll=({room,key})=>run({room,key})
const act=(p,a,v)=>{
 const {room,key,round:r,phase:s,turnNo:n}=poll(p)
 return run({room,key,r,s,n,a,v})
}
const trade=(p,a,value={})=>{
 const {id,rev}=poll(p).trade
 return act(p,a,{id,rev,...value})
}
const offer=(p,good,delta=1)=>trade(p,'offer',{good,delta})
const stock=p=>poll(p).stock
const plus=(a,b)=>a.map((n,i)=>n+b[i])
const a=create('voyage'),b=join(a,'수선화'),c=join(a,'매화'),d=join(a,'무궁화')
assert.equal(a.max,4)
assert.throws(()=>join(a,'초과'))
const wolf=create('wolf')
join(wolf,'수선화');join(wolf,'매화')
act(wolf,'start')
act(a,'chat','벼가 필요해요')
assert.equal(poll(wolf).chat.length,0)
assert.equal(poll(wolf).phase,'밤')
assert.equal(poll({...a,key:wolf.key}).key,undefined)
assert.equal(poll(b).chat[0].msg,'벼가 필요해요')
assert.throws(()=>act(b,'start'))
function setUp(ps,coastal=false){
 const start=act(ps[0],'start')
 assert.equal(start.phase,'배치')
 const {edges,vertices}=start.grid
 assert.equal(new Set(edges.map(e=>e.join(','))).size,edges.length)
 assert.equal(vertices.length-edges.length+start.tiles.length,1)
 assert.equal(start.ports.length,6)
 for(const pair of start.grid.shore)assert.ok(edges.some(e=>pair.every(id=>e.includes(id))))
 const order=[...ps,...ps.slice().reverse()]
 for(const [k,p] of order.entries()){
  const s=poll(p)
  assert.equal(s.current,p.id)
  assert.equal(s.turnNo,k+1)
  assert.ok(s.tiles.every(t=>!t||!t.face))
  assert.throws(()=>act(p,'roll'))
  const {nodes,open}=s.choices
  const occupied=s.players.flatMap(q=>q.villages)
  for(const id of occupied){
   for(const edge of edges.filter(e=>e.includes(id))){
    const adjacent=edge.find(i=>i!==id)
    assert.ok(!nodes.includes(adjacent))
    const free=open.find(i=>edges[i].includes(adjacent))
    if(free!=null)assert.throws(()=>act(p,'place',{node:adjacent,bridge:free}))
   }
  }
  const shore=start.grid.shore[k]
  const node=coastal?shore[0]:nodes.sort((a,b)=>vertices[b].tiles.length-vertices[a].tiles.length)[0]
  const bridge=open.find(i=>edges[i].includes(node)&&(!coastal||edges[i].includes(shore[1])))
  const wrong=open.find(i=>!edges[i].includes(node))
  assert.throws(()=>act(p,'place',{node,bridge:wrong}))
  assert.throws(()=>act(ps.find(x=>x!==p),'place',{node,bridge}))
  act(p,'place',{node,bridge})
  assert.throws(()=>run({key:p.key,room:p.room,r:s.round,s:s.phase,n:s.turnNo,a:'place',v:{node,bridge}}))
 }
 const d=poll(ps[0])
 assert.equal(d.phase,'항해')
 assert.equal(d.current,ps[0].id)
 assert.ok(d.players.every(p=>p.villages.length===2&&p.bridges.length===2))
 assert.equal(new Set(d.players.flatMap(p=>p.villages)).size,ps.length*2)
 assert.equal(new Set(d.players.flatMap(p=>p.bridges)).size,ps.length*2)
 assert.ok(d.tiles.every(t=>!t||t.face>=2&&t.face<=12&&t.face!==7))
 for(const p of ps)assert.deepEqual(poll(p).tiles,d.tiles)
 return d
}
function clearDiscards(ps){
 for(const p of ps){
  const d=poll(p)
  if(!d.discard?.required)continue
  let left=d.discard.required
  const pick=d.stock.map(n=>{const take=Math.min(n,left);left-=take;return take})
  act(p,'discard',pick)
 }
 return poll(ps[0])
}
function produced(p,r){
 const check=[0,0,0,0]
 for(const id of r.players.find(q=>q.id===p.id).villages){
  for(const i of r.grid.vertices[id].tiles){
   const t=r.tiles[i]
   if(i!==r.blocked&&t?.face===r.dice[0]+r.dice[1])check[t.good]++
  }
 }
 return check
}
const board=setUp([a,b,c,d])
assert.equal(board.tiles.length,19)
assert.deepEqual([2,5,8,11,14].map(row=>board.grid.centers.filter(([,y])=>y===row).length),[3,4,5,4,3])
assert.equal(board.jobs.length,3)
assert.deepEqual([0,1,2,3].map(i=>board.tiles.filter(t=>t?.good===i).length).sort(),[4,4,5,5])
assert.equal(board.tiles.filter(t=>!t).length,1)
assert.throws(()=>act(a,'invite',b.id))
assert.throws(()=>act(b,'roll'))
forceSum(8)
const r=act(a,'roll')
assert.ok(r.dice.every(n=>n>=1&&n<=6))
assert.throws(()=>act(a,'roll'))
for(const p of [a,b,c,d]){
 const check=produced(p,r)
 assert.deepEqual(poll(p).gain,check)
 assert.deepEqual(stock(p),plus([2,2,2,2],check))
}
assert.ok(r.players.every(q=>!q.key&&!q.stock))
console.log('방 분리, 채팅, 기본 4인 제한, 주사위 생산 통과')
const initialA=stock(a),initialB=stock(b)
assert.throws(()=>act(c,'invite',a.id))
act(a,'invite',b.id)
assert.equal(poll(c).trade,null)
assert.throws(()=>act(c,'accept',poll(b).trade))
assert.throws(()=>act(a,'finish'))
assert.throws(()=>trade(a,'accept'))
trade(b,'accept')
assert.throws(()=>offer(a,0,-1))
assert.throws(()=>offer(b,0,500))
assert.throws(()=>offer(a,1,-0.5))
assert.throws(()=>trade(a,'lock'))
offer(b,0);offer(a,1);offer(a,1);offer(a,2)
trade(a,'lock')
assert.throws(()=>trade(a,'confirm'))
trade(b,'lock');trade(a,'confirm')
assert.deepEqual(stock(a),initialA)
assert.deepEqual(stock(b),initialB)
const stale=poll(b).trade
offer(b,0)
assert.deepEqual(poll(a).trade.locked,[false,false])
assert.deepEqual(poll(a).trade.yes,[false,false])
assert.throws(()=>act(b,'confirm',stale))
offer(b,0,-1)
trade(b,'lock');trade(a,'lock')
assert.throws(()=>act(a,'confirm',stale))
trade(b,'confirm');trade(b,'confirm')
const last=poll(a).trade
trade(a,'confirm')
assert.throws(()=>act(a,'confirm',last))
assert.deepEqual(stock(a),plus(initialA,[1,-2,-1,0]))
assert.deepEqual(stock(b),plus(initialB,[-1,2,1,0]))
act(a,'invite',c.id);trade(c,'cancel')
assert.equal(poll(a).busy,false)
act(a,'invite',b.id);trade(b,'accept')
assert.throws(()=>act(a,'cancel',last))
offer(b,2);offer(a,0);trade(a,'lock');trade(b,'lock');trade(b,'confirm');trade(a,'cancel')
assert.deepEqual(stock(a),plus(initialA,[1,-2,-1,0]))
console.log('양방향 확정, 조건 변경, 취소, 중복 확정 및 재고 보존 통과')
const options=poll(a).choices
for(const edge of r.grid.edges.filter(e=>r.players[0].villages.some(v=>e.includes(v)))){
 for(const id of edge)assert.throws(()=>act(a,'build',{type:'village',id}))
}
const bad=r.grid.edges.findIndex((_,i)=>!options.open.includes(i))
assert.throws(()=>act(a,'build',{type:'bridge',id:bad}))
act(a,'build',{type:'bridge',id:options.open[0]})
assert.throws(()=>act(a,'build',{type:'bridge',id:options.open[1]}))
if(stock(a)[0]>=poll(a).rates[0])act(a,'port',{give:0,get:1})
else assert.throws(()=>act(a,'port',{give:0,get:1}))
assert.throws(()=>act(a,'port',{give:0,get:0}))
act(a,'finish');assert.throws(()=>act(a,'roll'))
const expanded=create('voyage',true),six=[expanded]
for(let i=1;i<6;i++)six.push(join(expanded,'항해사'+i))
assert.throws(()=>join(expanded,'초과'))
const big=setUp(six)
assert.equal(big.max,6);assert.equal(big.jobs.length,4);assert.equal(big.tiles.length,29)
for(let i=2;i<=12;i++)if(i!==7)assert.ok(big.tiles.some(t=>t?.face===i))
console.log('다리 연결, 교역소, 6인 확장 통과')
for(const n of [2,3,4,5,6]){
 const host=create('voyage',n>=5),ps=[host]
 for(let i=1;i<n;i++)ps.push(join(host,'p'+i))
 let s=setUp(ps)
 for(let i=0;i<500&&!s.winner;i++){
  const p=ps.find(x=>x.id===s.current)
  s=act(p,'roll')
  for(const q of ps)assert.deepEqual(poll(q).gain,produced(q,s))
  if(s.discard){clearDiscards(ps);s=poll(p)}
  if(s.raidPending)s=act(p,'raid',{tile:s.raidOptions.findIndex(t=>t!==null),target:null})
  const j=s.jobs.find(j=>j.cost.every((cost,k)=>cost<=s.stock[k]))
  if(j)s=act(p,'deliver',j.id)
  else{
   const give=s.stock.findIndex(x=>x>=4)
   const get=s.stock.indexOf(Math.min(...s.stock))
   if(give>=0&&get!==give)act(p,'port',{give,get})
  }
  if(!s.winner)s=act(p,'finish')
 }
 assert.equal(s.phase,'결과')
 assert.ok(s.players.find(p=>p.id===s.winner).score>=9)
 assert.equal(act(host,'reset').phase,'대기')
 console.log(n+'인 완주 및 재시작 통과')
}


const crew=[create('voyage')]
crew.push(join(crew[0],'바다'),join(crew[0],'육지'))
const [one,two,three]=crew
const scene=setUp(crew)
forceSum(7)
const seven=act(one,'roll')
assert.equal(seven.discard.required,4)
assert.equal(seven.raidPending,false)
assert.equal(seven.raidOptions,null)
assert.equal(seven.discard.waiting.length,3)
for(const a of ['finish','roll','build','deliver','invite','port','raid','skipTurn'])assert.throws(()=>act(one,a,{tile:0,target:null}))
for(const invalid of [null,[],[0,0,0,3],[1,1,1,0],[2,2,1,0],[2,2,-1,1],[1.5,0.5,1,1],[3,1,0,0],['1',1,1,1]]){
 assert.throws(()=>act(one,'discard',invalid))
}
assert.deepEqual(stock(one),[2,2,2,2])
act(two,'discard',[2,0,2,0])
assert.equal(poll(two).discard.required,0)
assert.deepEqual(stock(two),[0,2,0,2])
assert.throws(()=>act(two,'discard',[0,2,0,2]))
act(one,'discard',[1,1,1,1])
assert.deepEqual(poll(one).discard.waiting,[three.id])
assert.throws(()=>act(one,'raid',{tile:0,target:null}))
act(three,'discard',[0,0,2,2])
const event=poll(one)
assert.equal(event.discard,null)
assert.ok(event.raidPending)
assert.equal(event.choices,null)
assert.ok(event.gain.every(n=>n===0))
assert.equal(poll(two).raidOptions,null)
for(const a of ['finish','roll','build','deliver','invite','port'])assert.throws(()=>act(one,a,two.id))
const tile=event.raidOptions.findIndex(list=>list?.includes(two.id))
assert.ok(tile>=0)
const again={tile,target:two.id}
assert.throws(()=>act(two,'raid',again))
assert.throws(()=>act(one,'raid',{tile,target:one.id}))
assert.throws(()=>act(one,'raid',{tile:scene.tiles.indexOf(null),target:null}))
const far=event.raidOptions.findIndex(list=>list&&!list.includes(two.id))
assert.throws(()=>act(one,'raid',{tile:far,target:two.id}))
const before=crew.map(stock)
const after=act(one,'raid',again)
assert.equal(after.blocked,tile)
assert.ok(!after.raidPending)
assert.equal(poll(three).loot,null)
assert.equal(poll(two).loot.good,after.loot.good)
assert.equal(poll(two).loot.taken,true)
for(let i=0;i<4;i++){
 const n=+(i===after.loot.good)
 assert.equal(stock(one)[i],before[0][i]+n)
 assert.equal(stock(two)[i],before[1][i]-n)
}
assert.throws(()=>act(one,'raid',again))
act(one,'finish')
forceSum(scene.tiles[tile].face)
const stopped=act(two,'roll')
for(const p of crew)assert.deepEqual(poll(p).gain,produced(p,stopped))
assert.notDeepEqual(poll(two).gain,produced(two,{...stopped,blocked:null}))
act(two,'finish')
forceSum(7)
act(three,'roll')
clearDiscards(crew)
const fresh=poll(three)
assert.equal(fresh.raidOptions[tile],null)
assert.throws(()=>act(three,'raid',{tile,target:null}))
const empty=fresh.raidOptions.findIndex(list=>list?.length===0)
assert.ok(empty>=0)
act(three,'raid',{tile:empty,target:null})
act(three,'finish')
forceSum(scene.tiles[tile].face)
const resumed=act(one,'roll')
assert.deepEqual(poll(two).gain,produced(two,resumed))
assert.notDeepEqual(poll(two).gain,produced(two,stopped))
act(one,'reset')
assert.equal(poll(two).blocked,null)
console.log('마을 간격, 7 전용 이동, 약탈 및 비공개 정보, 봉쇄와 생산 재개 통과')



const captain=create('voyage'),trader=join(captain,'항구')
const coast=setUp([captain,trader],true)
assert.equal(coast.ports[0].active,true)
assert.equal(coast.ports[1].active,false)
assert.equal(coast.ports[3].active,true)
const payGood=coast.ports[0].good
const standard=coast.ports[1].good
assert.equal(coast.rates[payGood],2)
assert.equal(coast.rates[standard],4)
const used=coast.players.flatMap(p=>p.villages.flatMap(id=>coast.grid.vertices[id].tiles.map(i=>coast.tiles[i]?.face)))
const quiet=[2,3,4,5,6,8,9,10,11,12].find(i=>!used.includes(i))
forceSum(quiet);act(captain,'roll')
assert.throws(()=>act(captain,'port',{give:standard,get:payGood,rate:2}))
act(captain,'port',{give:payGood,get:standard})
assert.equal(stock(captain)[payGood],0)
assert.equal(stock(captain)[standard],3)
act(captain,'invite',trader.id);trade(trader,'accept')
offer(captain,standard);offer(trader,payGood);offer(trader,payGood)
trade(captain,'lock');trade(trader,'lock');trade(captain,'confirm');trade(trader,'confirm')
act(captain,'finish');forceSum(7)
const mixed=act(trader,'roll')
assert.equal(mixed.discard.required,0)
assert.equal(poll(captain).discard.required,4)
assert.throws(()=>act(trader,'discard',[1,1,1,1]))
clearDiscards([captain,trader])
act(trader,'raid',{tile:0,target:null});act(trader,'finish')
assert.notEqual(poll(captain).ports[4].good,coast.ports[4].good)
forceSum(quiet);act(captain,'roll')
act(captain,'finish');forceSum(7)
const nobody=act(trader,'roll')
assert.equal(nobody.discard,null)
assert.ok(nobody.raidPending)
console.log('8개 이상 동시 정리, 중복 및 잘못된 수량 차단, 고정·순환 항구 통과')

// 9개를 가진 주사위 당사자와 7개를 가진 상대
const left=create('voyage'),right=join(left,'부두')
const quietBoard=setUp([left,right],true)
const touching=quietBoard.players.flatMap(p=>p.villages.flatMap(node=>quietBoard.grid.vertices[node].tiles))
forceSum([2,3,4,5,6,8,9,10,11,12].find(sum=>!touching.some(i=>quietBoard.tiles[i]?.face===sum)))
act(left,'roll')
act(left,'invite',right.id);trade(right,'accept')
offer(left,0);offer(left,0);offer(right,1)
trade(left,'lock');trade(right,'lock');trade(left,'confirm');trade(right,'confirm')
act(left,'finish')
forceSum(7)
const odd=act(right,'roll')
assert.deepEqual(odd.discard.waiting,[right.id])
assert.equal(odd.discard.required,4)
assert.throws(()=>act(right,'discard',[4,1,0,0]))
assert.equal(act(right,'discard',[4,0,0,0]).raidPending,true)
assert.deepEqual(stock(right),[0,1,2,2])
console.log('9개 보유한 차례 당사자 4개 버림, 7개 보유한 상대 제외 통과')

const buyer=create('voyage'),supplier=join(buyer,'나루')
const market=setUp([buyer,supplier],true)
const settled=market.players.flatMap(p=>p.villages.flatMap(node=>market.grid.vertices[node].tiles))
forceSum([2,3,4,5,6,8,9,10,11,12].find(n=>!settled.some(i=>market.tiles[i]?.face===n)))
act(buyer,'roll')
const give=market.rates.indexOf(4),get=(give+1)%4
assert.ok(give>=0)
for(let count=3;count<=4;count++){
 act(buyer,'invite',supplier.id);trade(supplier,'accept')
 offer(buyer,get);offer(supplier,give)
 trade(buyer,'lock');trade(supplier,'lock')
 trade(buyer,'confirm');trade(supplier,'confirm')
 assert.equal(stock(buyer)[give],count)
 if(count===3)assert.throws(()=>act(buyer,'port',{give,get,rate:3}))
}
assert.throws(()=>act(buyer,'port',{give,get:give}))
assert.throws(()=>act(supplier,'port',{give,get}))
const balance=stock(buyer)
balance[give]-=4;balance[get]++
act(buyer,'port',{give,get})
assert.deepEqual(stock(buyer),balance)
assert.throws(()=>act(buyer,'port',{give,get}))
console.log('일반 4:1 교환, 3개 이하 거부, 재고 차감 및 중복 방지 통과')
