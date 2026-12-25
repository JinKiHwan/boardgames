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
 for(const p of ps)assert.deepEqual(stock(p),[0,0,0,0,0])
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
  const expected=stock(p)
  for(const i of vertices[node].tiles)if(start.tiles[i])expected[start.tiles[i].good]++
  const placed=act(p,'place',{node,bridge})
  const placement=placed.log.find(e=>e.build==='place')
  assert.equal(placement.builder,p.id)
  assert.equal(placement.site,node)
  assert.equal(placement.link,bridge)
  assert.deepEqual(poll(ps.find(q=>q!==p)).log.find(e=>e.build==='place'),placement)
  assert.deepEqual(placed.stock,expected)
  assert.ok(expected.reduce((a,b)=>a+b)<=6)
  assert.equal(placed.receipts.length,placed.players.find(x=>x.id===p.id).villages.length)
  assert.equal(placed.receipts.at(-1).amounts.reduce((a,b)=>a+b),vertices[node].tiles.filter(i=>start.tiles[i]).length)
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
 const check=[0,0,0,0,0]
 const me=r.players.find(q=>q.id===p.id)
 for(const id of [...me.villages,...me.cities]){
  for(const i of r.grid.vertices[id].tiles){
   const t=r.tiles[i]
   if(i!==r.blocked&&t?.face===r.dice[0]+r.dice[1])check[t.good]+=me.cities.includes(id)?2:1
  }
 }
 return check
}
const board=setUp([a,b,c,d])
assert.ok(board.chat[0].seq<board.log.at(-1).seq)
assert.equal(board.log.filter(e=>e.build==='place').length,8)
assert.ok(board.log.every((e,i)=>!i||e.seq<board.log[i-1].seq))
act(c,'chat','배치 완료!')
assert.ok(poll(a).chat.at(-1).seq>board.log[0].seq)
assert.equal(board.tiles.length,19)
assert.deepEqual([2,5,8,11,14].map(row=>board.grid.centers.filter(([,y])=>y===row).length),[3,4,5,4,3])
assert.equal(board.remaining,25)
assert.deepEqual(board.goods,['벼','철','나무','양','벽돌'])
assert.deepEqual([0,1,2,3,4].map(i=>board.tiles.filter(t=>t?.good===i).length).sort(),[3,3,4,4,4])
assert.equal(board.tiles.filter(t=>!t).length,1)
assert.throws(()=>act(a,'invite',b.id))
assert.throws(()=>act(b,'roll'))
const starts=[a,b,c,d].map(stock)
forceSum(8)
const r=act(a,'roll')
assert.ok(r.dice.every(n=>n>=1&&n<=6))
assert.throws(()=>act(a,'roll'))
for(const p of [a,b,c,d]){
 const check=produced(p,r)
 assert.deepEqual(poll(p).gain,check)
 assert.deepEqual(stock(p),plus(starts[[a,b,c,d].indexOf(p)],check))
}
assert.ok(r.players.every(q=>!q.key&&!q.stock))
console.log('방 분리, 채팅, 기본 4인 제한, 주사위 생산 통과')
supply(a,2);supply(b,2)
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
assert.deepEqual(stock(a),plus(initialA,[1,-2,-1,0,0]))
assert.deepEqual(stock(b),plus(initialB,[-1,2,1,0,0]))
assert.deepEqual(poll(a).receipts.at(-1).amounts,[1,0,0,0,0])
assert.deepEqual(poll(b).receipts.at(-1).amounts,[0,2,1,0,0])
assert.equal(poll(a).receipts.at(-1).source,'교환 완료')
act(a,'invite',c.id);trade(c,'cancel')
assert.equal(poll(a).busy,false)
act(a,'invite',b.id);trade(b,'accept')
assert.throws(()=>act(a,'cancel',last))
offer(b,2);offer(a,0);trade(a,'lock');trade(b,'lock');trade(b,'confirm');trade(a,'cancel')
assert.deepEqual(stock(a),plus(initialA,[1,-2,-1,0,0]))
console.log('양방향 확정, 조건 변경, 취소, 중복 확정 및 재고 보존 통과')
const options=poll(a).choices
for(const edge of r.grid.edges.filter(e=>r.players[0].villages.some(v=>e.includes(v)))){
 for(const id of edge)assert.throws(()=>act(a,'build',{type:'village',id}))
}
const bad=r.grid.edges.findIndex((_,i)=>!options.open.includes(i))
assert.throws(()=>act(a,'build',{type:'bridge',id:bad}))
const beforeBuild=stock(a)
act(a,'build',{type:'bridge',id:options.open[0]})
assert.deepEqual(stock(a),plus(beforeBuild,[0,0,-1,0,-1]))
assert.throws(()=>act(a,'build',{type:'bridge',id:options.open[0]}))
if(stock(a)[0]>=poll(a).rates[0])act(a,'port',{give:0,get:1})
else assert.throws(()=>act(a,'port',{give:0,get:1}))
assert.throws(()=>act(a,'port',{give:0,get:0}))
act(a,'finish');assert.throws(()=>act(a,'roll'))
const expanded=create('voyage',true),six=[expanded]
for(let i=1;i<6;i++)six.push(join(expanded,'항해사'+i))
assert.throws(()=>join(expanded,'초과'))
const big=setUp(six)
assert.equal(big.max,6);assert.equal(big.remaining,25);assert.equal(big.tiles.length,29)
for(let i=2;i<=12;i++)if(i!==7)assert.ok(big.tiles.some(t=>t?.face===i))
console.log('다리 연결, 교역소, 6인 확장 통과')
const crew=[create('voyage')]
crew.push(join(crew[0],'바다'),join(crew[0],'육지'))
const [one,two,three]=crew
const scene=setUp(crew)
crew.forEach(p=>supply(p,2))
forceSum(7)
const seven=act(one,'roll')
assert.equal(seven.discard.required,5)
assert.equal(seven.raidPending,false)
assert.equal(seven.raidOptions,null)
assert.equal(seven.discard.waiting.length,3)
for(const a of ['finish','roll','build','deliver','invite','port','raid','skipTurn'])assert.throws(()=>act(one,a,{tile:0,target:null}))
for(const invalid of [null,[],[2,2,1,0],[1,1,1,0,0],[2,2,1,1,0],[2,2,-1,1,1],[1.5,0.5,1,1,1],[3,1,0,0,1],['1',1,1,1,1]]){
 assert.throws(()=>act(one,'discard',invalid))
}
assert.deepEqual(stock(one),[2,2,2,2,2])
act(two,'discard',[2,0,2,0,1])
assert.equal(poll(two).discard.required,0)
assert.deepEqual(stock(two),[0,2,0,2,1])
assert.throws(()=>act(two,'discard',[0,2,0,2,1]))
act(one,'discard',[1,1,1,1,1])
assert.deepEqual(poll(one).discard.waiting,[three.id])
assert.throws(()=>act(one,'raid',{tile:0,target:null}))
act(three,'discard',[0,0,2,2,1])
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
assert.ok(!poll(three).receipts.some(x=>x.source==='약탈 성공'))
assert.equal(after.receipts.at(-1).amounts[after.loot.good],1)
assert.ok(after.players.every(q=>!q.receipts))
assert.equal(poll(two).loot.good,after.loot.good)
assert.equal(poll(two).loot.taken,true)
const loss=poll(two).receipts.at(-1)
assert.equal(loss.lossTo,one.id)
assert.deepEqual(loss.amounts,after.receipts.at(-1).amounts)
assert.ok(!poll(three).receipts.some(x=>x.lossTo))
for(let i=0;i<5;i++){
 const n=+(i===after.loot.good)
 assert.equal(stock(one)[i],before[0][i]+n)
 assert.equal(stock(two)[i],before[1][i]-n)
}
assert.throws(()=>act(one,'raid',again))
act(one,'finish')
assert.equal(poll(two).loot,null)
assert.deepEqual(poll(two).receipts.at(-1),loss)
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
supply(captain,2);supply(trader,2)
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
assert.equal(mixed.discard.required,4)
assert.equal(poll(captain).discard.required,5)
assert.throws(()=>act(trader,'discard',[1,1,1,1,1]))
clearDiscards([captain,trader])
act(trader,'raid',{tile:0,target:null});act(trader,'finish')
assert.notEqual(poll(captain).ports[4].good,coast.ports[4].good)
forceSum(quiet);act(captain,'roll')
act(captain,'finish');forceSum(7)
const nobody=act(trader,'roll')
assert.equal(nobody.discard,null)
assert.ok(nobody.raidPending)
console.log('8개 이상 동시 정리, 중복 및 잘못된 수량 차단, 고정·순환 항구 통과')

// 13개를 가진 주사위 당사자와 7개를 가진 상대
const left=create('voyage'),right=join(left,'부두')
const quietBoard=setUp([left,right],true)
supply(left,2);supply(right,2)
const touching=quietBoard.players.flatMap(p=>p.villages.flatMap(node=>quietBoard.grid.vertices[node].tiles))
forceSum([2,3,4,5,6,8,9,10,11,12].find(sum=>!touching.some(i=>quietBoard.tiles[i]?.face===sum)))
act(left,'roll')
act(left,'invite',right.id);trade(right,'accept')
offer(left,0);offer(left,0);offer(left,4);offer(left,4);offer(right,1)
trade(left,'lock');trade(right,'lock');trade(left,'confirm');trade(right,'confirm')
act(left,'finish')
forceSum(7)
const odd=act(right,'roll')
assert.deepEqual(odd.discard.waiting,[right.id])
assert.equal(odd.discard.required,6)
assert.throws(()=>act(right,'discard',[4,1,0,0,0]))
assert.equal(act(right,'discard',[4,0,0,0,2]).raidPending,true)
assert.deepEqual(stock(right),[0,1,2,2,2])
console.log('13개 보유한 차례 당사자 6개 버림, 7개 보유한 상대 제외 통과')

const buyer=create('voyage'),supplier=join(buyer,'나루')
const market=setUp([buyer,supplier],true)
supply(buyer,2);supply(supplier,2)
const settled=market.players.flatMap(p=>p.villages.flatMap(node=>market.grid.vertices[node].tiles))
forceSum([2,3,4,5,6,8,9,10,11,12].find(n=>!settled.some(i=>market.tiles[i]?.face===n)))
act(buyer,'roll')
const give=market.rates.indexOf(4),get=(give+1)%5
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

const {longestRoad,score,deck}=require('./village-rules')
const line=Array.from({length:7},(_,i)=>[i,i+1])
const ids=line.map((_,i)=>i)
assert.equal(longestRoad(line,ids,new Set([3])),4)
assert.equal(longestRoad(line.concat([[3,8]]),[...ids,7],new Set()),7)
assert.equal(longestRoad([[0,1],[1,2],[2,0],[2,3]],[0,1,2,3],new Set()),4)
const first={villages:[],cities:[],bridges:ids,knights:3}
const second={villages:[],cities:[],bridges:[7,8,9,10,11],knights:2}
const ways=line.concat(line.map(([a,b])=>[a+10,b+10]))
const recalc=()=>score([first,second],ways,true)
recalc()
assert.equal(first.score,4)
second.bridges.push(12,13);second.knights++
recalc()
assert.equal(first.score,4)
second.villages.push(3);second.knights++
recalc()
assert.equal(first.road,4)
assert.equal(first.score,0)
assert.equal(second.score,5)
console.log('갈림길, 순환, 마을에 의한 교역로 단절, 특별 승점 동률과 이전 통과')

// 단위 테스트에서만 방의 실제 재고 배열을 채워 희귀한 후반 상황을 재현한다.
// 검증하는 모든 행동은 일반 플레이어와 동일한 handle 경로를 거친다.
function supply(p,n=20){
 handle({key:p.key,room:p.room}).stock.fill(n)
}
function roll(p,sum=6){forceSum(sum);return act(p,'roll')}
function nextRound(ps){
 act(ps[0],'finish')
 for(const p of ps.slice(1)){roll(p);act(p,'finish')}
}
const buyer2=create('voyage'),others=[join(buyer2,'숲'),join(buyer2,'바다')]
const party=[buyer2,...others]
assert.throws(()=>act(others[0],'target',15))
assert.throws(()=>act(buyer2,'target',2))
act(buyer2,'target',22)
const setup=setUp(party)
others.forEach(p=>supply(p,2))
assert.equal(setup.target,22)
assert.equal(setup.players[0].score,2)
assert.throws(()=>act(buyer2,'target',9))
assert.throws(()=>act(buyer2,'buy'))
roll(buyer2)
supply(buyer2,30)
for(let i=0;i<25;i++){
 const bought=act(buyer2,'buy')
 assert.equal(bought.remaining,24-i)
 assert.equal(bought.cards.length,i+1)
 assert.throws(()=>act(buyer2,'use',{index:i}))
}
assert.deepEqual(stock(buyer2),[5,5,30,5,30])
assert.throws(()=>act(buyer2,'buy'))
const pile=poll(buyer2).cards.map(c=>c.name).sort()
assert.deepEqual(pile,deck().sort())
assert.deepEqual(['기사','독점','자원 발견','도로 건설','승점'].map(name=>pile.filter(c=>c===name).length),[14,2,2,2,5])
const spectator=poll(others[0])
assert.equal(spectator.players[0].score,2)
assert.equal(spectator.players[0].cardCount,25)
assert.equal(spectator.players[0].cards,undefined)
assert.equal(spectator.cards.length,0)
act(buyer2,'finish')
roll(others[0]);assert.throws(()=>act(others[0],'buy'));act(others[0],'finish')
roll(others[1]);act(others[1],'finish')
const use=(name,data={})=>act(buyer2,'use',{index:poll(buyer2).cards.findIndex(c=>c.name===name),...data})
assert.throws(()=>use('승점'))
assert.throws(()=>use('자원 발견',{goods:[0,5]}))
const initial=stock(buyer2)
assert.deepEqual(use('자원 발견',{goods:[4,4]}).stock,plus(initial,[0,0,0,0,2]))
assert.deepEqual(poll(buyer2).receipts.at(-1).amounts,[0,0,0,0,2])
assert.throws(()=>use('독점',{good:1}))
roll(buyer2)
assert.throws(()=>use('기사'))
nextRound(party)
roll(buyer2)
const held=others.map(p=>stock(p)[4])
const sumBrick=party.reduce((n,p)=>n+stock(p)[4],0)
assert.throws(()=>use('독점',{good:5}))
assert.equal(use('독점',{good:4}).stock[4],sumBrick)
for(const [i,p] of others.entries()){
 assert.equal(stock(p)[4],0)
 if(held[i]){
  assert.equal(poll(p).receipts.at(-1).lossTo,buyer2.id)
  assert.equal(poll(p).receipts.at(-1).amounts[4],held[i])
 }
}
nextRound(party)
const roadCard=use('도로 건설')
assert.equal(roadCard.free,2)
for(const n of [1,0]){
 assert.throws(()=>act(buyer2,'roll'))
 assert.throws(()=>act(buyer2,'finish'))
 const now=act(buyer2,'build',{type:'bridge',id:poll(buyer2).choices.open[0]})
 assert.equal(now.free,n)
 assert.equal(now.log[0].build,'bridge')
 assert.equal(now.log[0].builder,buyer2.id)
 assert.equal(now.log[0].link,now.players.find(p=>p.id===buyer2.id).bridges.at(-1))
 assert.deepEqual(now.stock,roadCard.stock)
}
roll(buyer2)
nextRound(party)
for(let k=1;k<=3;k++){
 const active=use('기사')
 assert.equal(active.raidPending,true)
 assert.equal(active.discard,null)
 assert.throws(()=>act(buyer2,'roll'))
 const tile=active.raidOptions.findIndex(ids=>ids?.length)
 assert.ok(tile>=0)
 const victim=others.find(p=>p.id===active.raidOptions[tile][0])
 assert.throws(()=>act(buyer2,'raid',{tile,target:null}))
 const count=stock(victim).reduce((a,b)=>a+b)
 const hit=act(buyer2,'raid',{tile,target:victim.id})
 assert.equal(stock(victim).reduce((a,b)=>a+b),count-1)
 assert.equal(hit.players[0].knights,k)
 assert.equal(hit.players[0].army,k===3)
 assert.equal(hit.players[0].score,k===3?4:2)
 roll(buyer2)
 nextRound(party)
}
console.log('25장 공동 더미, 구매·소진·비공개, 사용 제한, 독점·발견·무료 다리·기사 효과 통과')

// 같은 생산 타일 하나로 승급 전후의 실제 손패 변화를 비교한다.
{
 const h=create('voyage'),guest=join(h,'이웃')
 const board=setUp([h,guest])
 const [v,other]=board.players[0].villages
 const t=board.grid.vertices[v].tiles.find(i=>board.tiles[i]&&!board.grid.vertices[other].tiles.includes(i))
 const live=handle({room:h.room,key:h.key})
 live.tiles.forEach((tile,i)=>{if(tile)tile.face=i===t?8:12})
 const expected=n=>board.goods.map((_,i)=>i===board.tiles[t].good?n:0)
 const previous=stock(h)
 const village=roll(h,8)
 assert.deepEqual(village.stock,plus(previous,expected(1)))
 assert.deepEqual(village.production.fields,[t])
 supply(h)
 const city=act(h,'build',{type:'city',id:v})
 assert.equal(city.production.nodes.find(x=>x.node===v).count,1)
 act(h,'finish')
 roll(guest,8)
 assert.deepEqual(stock(h),plus(city.stock,expected(2)))
 assert.deepEqual(poll(h).receipts.at(-1).amounts,expected(2))
 console.log('같은 타일에서 마을 1장, 승급 후 도시 2장 손패 증가 통과')
}

for(const n of [2,3,4,5,6]){
 const h=create('voyage',n>=5),ps=[h]
 for(let i=1;i<n;i++)ps.push(join(h,'p'+i))
 const board=setUp(ps)
 assert.equal(board.target,10)
 const v=board.players[0].villages[0]
 const tile=board.grid.vertices[v].tiles.find(i=>board.tiles[i])
 roll(h);supply(h,40)
 assert.throws(()=>act(h,'build',{type:'city',id:board.players[1].villages[0]}))
 const city=act(h,'build',{type:'city',id:v})
 assert.deepEqual(city.stock,[37,38,40,40,40])
 assert.equal(city.players[0].score,3)
 assert.equal(city.log[0].build,'city')
 assert.equal(city.log[0].site,v)
 assert.equal(city.log[0].builder,h.id)
 assert.deepEqual(poll(ps[1]).log[0],city.log[0])
 assert.ok(!city.choices.upgrades.includes(v))
 assert.throws(()=>act(h,'build',{type:'city',id:v}))
 act(h,'finish')
 const result=roll(ps[1],board.tiles[tile].face)
 assert.deepEqual(poll(h).gain,produced(h,result))
 assert.ok(poll(h).gain[board.tiles[tile].good]>=2)
 assert.equal(result.production.nodes.filter(x=>x.node===v&&x.t===tile).length,1)
 assert.equal(result.production.nodes.find(x=>x.node===v&&x.t===tile).count,2)
 act(ps[1],'finish')
 for(const p of ps.slice(2)){roll(p);act(p,'finish')}
 roll(h)
 const snapshot=poll(h)
 const {edges}=snapshot.grid
 // 초기 마을에서 두 칸 떨어진 빈 자리를 찾아 이어서 건설한다.
 const occupied=snapshot.players.flatMap(p=>[...p.villages,...p.cities])
 const valid=node=>!occupied.includes(node)&&!edges.some(e=>e.includes(node)&&e.some(i=>occupied.includes(i)))
 let progress=snapshot
 while(!progress.choices.nodes.length){
  const id=progress.choices.open.find(i=>edges[i].some(valid))??progress.choices.open[0]
  progress=act(h,'build',{type:'bridge',id})
 }
 const village=progress.choices.nodes[0]
 const built=act(h,'build',{type:'village',id:village})
 assert.equal(built.log[0].site,village)
 assert.equal(built.log[0].builder,h.id)
 assert.deepEqual(poll(ps[1]).log[0],built.log[0])
 assert.deepEqual(built.stock,plus(progress.stock,[-1,0,-1,-1,-1]))
 const upgraded=act(h,'build',{type:'city',id:village})
 assert.equal(upgraded.players[0].cities.length,2)
 assert.equal(upgraded.players[0].score,5)
 let end=upgraded
 while(end.remaining&&!end.winner)end=act(h,'buy')
 assert.equal(end.phase,'결과')
 assert.equal(end.winner,h.id)
 assert.equal(end.players[0].score,10)
 assert.equal(poll(ps[1]).players[0].revealed,5)
 assert.throws(()=>act(h,'finish'))
 const reset=act(h,'reset')
 assert.equal(reset.phase,'대기')
 assert.equal(reset.cards.length,0)
 assert.equal(reset.players[0].score,0)
 assert.equal(act(h,'start').remaining,25)
 console.log(n+'인 마을·도시 건설과 생산, 구매 즉시 비공개 승점 승리, 재시작 통과')
}

// 제3자의 교역로가 이번 건설로 끊어져도 새 보유자의 차례에만 승리한다.
{
 const h=create('voyage'),next=join(h,'교역상'),old=join(h,'건축가')
 act(h,'target',4)
 const {grid}=setUp([h,next,old])
 supply(h,2)
 const [builder,merchant,architect]=handle({room:h.room,key:h.key}).players
 const edge=(a,b)=>grid.edges.findIndex(pair=>pair.includes(a)&&pair.includes(b))
 const route=nodes=>nodes.slice(1).map((id,i)=>edge(nodes[i],id))
 const ring=i=>grid.vertices.map((v,id)=>({id,...v})).filter(v=>v.tiles.includes(i))
  .sort((a,b)=>Math.atan2(a.y-grid.centers[i][1],a.x-grid.centers[i][0])-Math.atan2(b.y-grid.centers[i][1],b.x-grid.centers[i][0]))
  .map(v=>v.id)
 // 중앙 타일 외곽의 중앙 교차점 양쪽으로 세 칸씩 뻗는다.
 const center=ring(9)
 const cut=center[0]
 const side=grid.edges.filter(pair=>pair.includes(cut)).flat().find(v=>v!==cut&&!center.includes(v))
 const path=[...center.slice(-3),...center.slice(0,3)]
 const end=grid.edges.filter(pair=>pair.includes(path.at(-1))).flat().find(v=>!center.includes(v))
 path.push(end)
 const far=ring(18)
 builder.villages.splice(0,2,ring(0)[0],ring(2)[0])
 builder.bridges.splice(0,2,edge(side,cut))
 merchant.villages.splice(0,2,far[0],far[3])
 merchant.bridges.splice(0,2,...route(far))
 architect.villages.splice(0,2,path[0],path.at(-1))
 architect.bridges.splice(0,2,...route(path))
 assert.ok([builder,merchant,architect].every(p=>p.bridges.every(i=>i>=0)))
 roll(h)
 // 누적된 교역로를 판정한 뒤 교차점에 마을을 놓는다.
 act(h,'build',{type:'bridge',id:poll(h).choices.open.find(id=>grid.edges[id].includes(builder.villages[0]))})
 assert.equal(poll(h).players[2].longest,true)
 const result=act(h,'build',{type:'village',id:cut})
 assert.equal(result.players[2].road,3)
 assert.equal(result.players[1].longest,true)
 assert.equal(result.players[1].score,4)
 assert.equal(result.winner,null)
 assert.equal(act(h,'finish').winner,next.id)
 console.log('상대 차례에 교역로를 넘겨받은 뒤 자기 차례 시작 시 승리 통과')
}
