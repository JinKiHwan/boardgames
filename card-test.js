const assert=require('node:assert/strict')
const {handle}=require('./server')
const {createRoom,prizes,settle}=require('./card-room')
const snake=require('./snake')
const sum=ns=>ns.reduce((a,b)=>a+b,0)
const cards=snake.deck(),heads=cards.filter(c=>c.kind==='head'),tails=cards.filter(c=>c.kind==='tail')
const bodies=cards.filter(c=>c.kind==='body')
const green=bodies.find(c=>c.a===0&&c.b===1),purple=bodies.find(c=>c.a===1&&c.b===2)
assert.equal(cards.length,50)
assert.equal(new Set(cards.map(c=>c.id)).size,50)
assert.ok(bodies.every(c=>c.a!==c.b&&c.a<5&&c.b<5))
assert.equal(heads.filter(c=>c.b===5).length,1)
assert.equal(tails.filter(c=>c.a===5).length,1)
for(const c of bodies){
 assert.ok(snake.moves([[c]],heads.at(-1)).every(m=>m.line.length===2))
 assert.ok(snake.moves([[c]],tails.at(-1)).every(m=>m.line.length===2))
}
const single=(line,c)=>snake.moves([line],c)[0]
assert.deepEqual(single([green],purple).line,[green,purple])
assert.deepEqual(single([purple],heads[0]).from,[])
assert.deepEqual(single([heads[0]],tails[0]).from,[])
assert.deepEqual(single([heads[0],green],heads[1]).from,[])
assert.equal(single([tails[0]],green).line[0].a,1)
const join=snake.moves([[heads[0],green],[tails[2]]],purple).find(m=>m.complete)
assert.deepEqual(join.line,[heads[0],green,purple,tails[2]])
assert.deepEqual(snake.play([[heads[0],green],[tails[2]]],join),[])
console.log('뱀 50장, 색상, 뒤집기, 무지개, 머리·꼬리 제한, 두 줄 연결 통과')

function room(game,size,options={}){
 let time=100000
 const run=createRoom(game,{now:()=>time,...options})
 const call=body=>structuredClone(run(body))
 const users=Array.from({length:size},(_,i)=>call({a:'join',v:'참가자'+i}))
 const poll=i=>call({key:users[i].key})
 const post=(i,a,v,d=poll(i))=>call({key:d.key,r:d.round,s:d.phase,n:d.turnNo,a,v})
 return {poll,post,users,elapse(ms){time+=ms}}
}
{
 const first=heads[0],end=tails[2],spare=heads[4]
 const {post,poll}=room('snake',2,{shuffleDeck:()=>[spare,end,purple,green,first]})
 for(let i=0;i<3;i++){
  if(!i)post(0,'start')
  post(i%2,'draw')
  post(i%2,'place',0)
 }
 const turn=post(1,'draw')
 assert.throws(()=>post(0,'edit',0))
 assert.throws(()=>post(1,'edit',-1))
 assert.deepEqual(post(1,'edit',0).draft.lines,[[first,green,purple,end]])
 assert.equal(poll(0).draft,null)
 assert.deepEqual(poll(0).table,turn.table)
 assert.throws(()=>post(1,'pickCard',spare.id))
 const split=post(1,'pickCard',green.id).draft
 assert.deepEqual(split.lines,[[first],[purple,end]])
 assert.deepEqual(split.targets,[[false,true],[true,false]])
 assert.throws(()=>post(1,'finishEdit'))
 assert.throws(()=>post(1,'drop',3))
 assert.throws(()=>post(1,'place',0))
 assert.equal(post(1,'flip').draft.held[0].a,green.b)
 assert.equal(post(1,'drop',-1).draft.lines.length,3)
 assert.deepEqual(post(1,'undo').draft.lines,[[first,green,purple,end]])
 post(1,'pickCard',green.id)
 post(1,'drop',1)
 assert.deepEqual(post(1,'cancelEdit').table,turn.table)
 post(1,'edit',0)
 post(1,'pickCard',green.id)
 post(1,'drop',1)
 post(1,'pickRow',purple.id)
 post(1,'drop',1)
 const claimed=post(1,'finishEdit')
 assert.equal(claimed.players[1].score,4)
 assert.deepEqual(claimed.players[1].won,[[first,green,purple,end]])
 assert.deepEqual(claimed.table,[])
 assert.throws(()=>post(1,'finishEdit',null,turn))
 post(0,'draw');post(0,'edit',0)
 assert.throws(()=>post(0,'pickCard',purple.id))
 assert.equal(post(0,'finishEdit').phase,'결과')
}
{
 const layout=[[heads[0],green],[tails[2]]]
 const draft=snake.edit(layout,join,purple)
 draft.act('pickCard',purple.id)
 draft.act('drop',-1)
 assert.throws(()=>draft.finish())
 draft.act('undo')
 assert.deepEqual(draft.finish().line,join.line)
}
console.log('이전 차례 몸통 분리, 뒤집기, 재연결, 줄 이동, 취소·복구, 점수와 소유권 보호 통과')
assert.deepEqual(prizes().sort((a,b)=>a-b),[-5,-4,-3,-2,-1,1,2,3,4,5,6,7,8,9,10])
assert.equal(settle([10],[15,15,3]).winner,-1)
assert.equal(settle([-5],[2,2,11]).winner,-1)
assert.equal(settle([-2],[5,8,8]).winner,0)
assert.equal(settle([4],[5,5,6]).winner,2)
assert.equal(settle([-4,4],[2,8]).winner,-1)
{
 const ordered=[10,-3,1,-5,-4,4,2,3,5,6,7,8,9,-1,-2]
 const {poll,post,elapse}=room('bid',3,{shuffleDeck:()=>ordered.slice().reverse()})
 const before=post(0,'start')
 assert.deepEqual(before.pot,[10])
 for(const n of [0,16,1.1,'5',null])assert.throws(()=>post(1,'bid',n))
 post(0,'bid',15)
 assert.throws(()=>post(0,'bid',14))
 const other=poll(1)
 assert.equal(other.players[0].submitted,true)
 assert.deepEqual(other.history,[])
 assert.equal(other.players[0].bid,undefined)
 assert.equal(other.players[0].hand,undefined)
 assert.equal(other.mine,null)
 assert.equal(poll(0).mine,15)
 post(1,'bid',15)
 const first=post(2,'bid',2)
 assert.deepEqual(first.history[0].bids,[15,15,2])
 assert.equal(first.history[0].winner,-1)
 elapse(5100)
 assert.deepEqual(poll(2).pot,[10,-3])
 assert.throws(()=>post(0,'bid',15))
 assert.throws(()=>post(0,'bid',1,before))
 const next=()=>{for(let i=0;i<3;i++)post(i,'next')}
 function reveal(...ns){return ns.map((n,i)=>post(i,'bid',n)).at(-1)}
 const second=reveal(2,1,13)
 assert.equal(second.players[2].score,7)
 assert.deepEqual(second.players[2].won,[10,-3])
 next();reveal(9,9,1);next()
 const negative=reveal(3,4,6)
 assert.equal(negative.players[0].score,-4)
 next();reveal(6,6,7);next();reveal(7,8,9);next()
 assert.deepEqual(poll(0).pot,[-4,4,2])
}
{
 const {post,poll}=room('bid',2)
 post(0,'start')
 for(let n=1;n<=15;n++){
  post(0,'bid',n);post(1,'bid',n)
  post(0,'next');post(1,'next')
 }
 assert.equal(poll(0).phase,'결과')
 assert.equal(poll(0).winners.length,2)
 assert.equal(poll(0).history.at(-1).pot.length,15)
 assert.deepEqual(poll(0).players.map(p=>p.score),[0,0])
 post(1,'leave')
 assert.equal(poll(1).key,undefined)
 assert.equal(poll(0).phase,'결과')
 assert.equal(poll(0).history.length,15)
 assert.equal(post(0,'reset').players.length,1)
}
console.log('비공개 손패, 동시 공개, 중복·지연 입력 차단, +10 동점 이월, 부호 역전, 0점, 최종 미획득·공동 승리 통과')

function checkLine(line,done){
 assert.ok(line.length>0)
 for(let j=1;j<line.length;j++){
  const a=line[j-1].b,b=line[j].a
  assert.ok(a!==null&&b!==null&&(a===b||a===5||b===5))
 }
 const ends=line.filter(c=>c.kind!=='body')
 if(done){
  assert.ok(line.length>=3)
  assert.deepEqual(ends.map(c=>c.kind),['head','tail'])
 }else assert.ok(ends.length<2)
}
function simulate(game,size){
 const {post,poll}=room(game,size)
 let d=post(0,'start'),ties=0,steps=0,peak=0
 const plays=[]
 while(d.phase!=='결과'){
  if(game==='snake'){
   const i=steps%size
   assert.equal(d.current,d.players[i].id)
   assert.equal(d.phase,'뽑기')
   if(!steps)assert.throws(()=>post(1,'draw'))
   const drawn=post(i,'draw')
   assert.throws(()=>post(i,'draw'))
   assert.throws(()=>post(i,'place',-1))
   const {choices}=drawn
   for(const m of choices)checkLine(m.line,m.complete)
   const value=m=>m.line.length+100*Number(m.complete)
   const best=choices.reduce((a,b)=>value(a)>value(b)?a:b)
   d=post(i,'place',choices.indexOf(best))
   for(const line of d.table)checkLine(line,false)
   for(const p of d.players){
    for(const line of p.won)checkLine(line,true)
    assert.equal(p.won.flat().length,p.score)
   }
   const seen=[...d.table.flat(),...d.players.flatMap(p=>p.won.flat())]
   assert.equal(new Set(seen.map(c=>c.id)).size,++steps)
   assert.equal(seen.length+d.remaining,50)
   peak=Math.max(peak,d.table.length)
  }else{
   for(let i=0;i<size;i++){
    const mine=poll(i)
    assert.equal(mine.hand.length,15-steps)
    const value=mine.hand[(i*7+3*steps)%mine.hand.length]
    d=post(i,'bid',value)
    if(i<size-1)assert.equal(d.history.length,steps)
   }
   const row=d.history.at(-1)
   const targets=row.points>0?Math.max(...row.bids):Math.min(...row.bids)
   const tie=!row.points||row.bids.filter(n=>n===targets).length>1
   assert.equal(row.winner,tie?-1:row.bids.indexOf(targets))
   if(tie)ties++
   plays.push(row.pot.at(-1))
   for(let i=0;i<size;i++)d=post(i,'next')
   steps++
   for(const p of d.players)assert.equal(sum(p.won),p.score)
  }
 }
 assert.equal(steps,game==='snake'?50:15)
 if(game==='bid'){
  assert.deepEqual(plays.sort((a,b)=>a-b),prizes().sort((a,b)=>a-b))
  for(let i=0;i<size;i++)assert.equal(new Set(d.history.map(row=>row.bids[i])).size,15)
  const end=d.history.at(-1)
  assert.equal(sum(d.players.map(p=>p.score))+(end.winner<0?end.points:0),40)
 }
 assert.deepEqual(d.winners,d.players.filter(p=>p.score===Math.max(...d.players.map(q=>q.score))).map(p=>p.id))
 const result={scores:d.players.map(p=>p.score),steps,peak,ties}
 post(0,'reset')
 assert.equal(poll(1).phase,'대기')
 const restart=post(0,'start')
 assert.equal(restart.round,2)
 assert.ok(restart.players.every(p=>!p.score&&!p.won.length))
 return result
}
function withBots(game,size){
 const {poll,post,elapse}=room(game,1)
 for(let i=1;i<size;i++)post(0,'addBot')
 let d=post(0,'start')
 for(let step=0;step<300&&d.phase!=='결과';step++){
  if(d.players[0].waiting){
   if(game==='snake'){
    const draw=post(0,'draw')
    assert.ok(draw.choices.length)
    d=post(0,'place',0)
   }else d=post(0,'bid',d.hand[0])
  }else{
   elapse(2700)
   d=poll(0)
  }
 }
 assert.equal(d.phase,'결과')
 assert.equal(d.remaining,0)
 if(game==='snake'){
  assert.equal(sum(d.players.map(p=>p.score))+d.table.flat().length,50)
  d.players.forEach(p=>p.won.forEach(line=>checkLine(line,true)))
 }else{
  assert.equal(d.history.length,15)
  for(let i=0;i<size;i++)assert.equal(new Set(d.history.map(r=>r.bids[i])).size,15)
 }
 const again=post(0,'start')
 assert.equal(again.round,2)
 assert.equal(again.turnNo,1)
 assert.ok(again.players.every(p=>!p.score&&!p.won.length))
}
for(const game of ['snake','bid']){
 const repeat=Number(process.env.GAMES||3)
 for(let n=2;n<=5;n++){
  withBots(game,n)
  const runs=Array.from({length:repeat},()=>simulate(game,n))
  console.log(game,n+'인',repeat+'판 통과',runs[0],'최대 줄',Math.max(...runs.map(x=>x.peak)))
 }
 const host=handle({a:'create',v:{game,name:'달빛'}})
 const {room:id,key}=host
 const command=(a,v)=>{
  const {round:r,phase:s,turnNo:n}=handle({room:id,key})
  return handle({room:id,key,a,v,r,s,n})
 }
 assert.throws(()=>command('start'))
 const bot=command('addBot').players[1]
 assert.ok(bot.bot)
 command('removeBot',bot.id)
 for(let i=0;i<4;i++)command('addBot')
 assert.throws(()=>command('addBot'))
 assert.throws(()=>handle({room:id,a:'join',v:'만석'}))
 assert.equal(command('start').players.length,5)
 command('reset')
 command('leave')
 assert.ok(!handle({}).rooms.some(r=>r.room===id))
}
