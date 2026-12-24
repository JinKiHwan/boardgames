const assert=require('node:assert/strict')
const crypto=require('node:crypto')
const random=crypto.randomInt,realNow=Date.now
let now=Date.now(),draws=[]
Date.now=()=>now
// 배정 순서와 빈 차례의 대기 시간만 고정한다.
crypto.randomInt=(min,max)=>max===undefined?(draws.shift()??0):min
const handle=require('./wolf')()
crypto.randomInt=random
let ps=[],w,d,e,h,m,w2
function act({key},a,v){
 const {phase:s,round:r,turn}=handle({key})
 return handle({key,a,v,s,r,turn:turn?.steps[turn.step]})
}
function elapse(seconds){
 now+=seconds*1000
 ps.forEach(p=>act(p))
}
const job=()=>{const {turn}=act(w);return turn?.steps[turn.step]}
const self=p=>act(p).players.find(q=>q.id===p.id)
function privateState(){
 for(const p of ps){
  const s=act(p)
  assert.equal(s.outcome,undefined)
  assert.ok(s.center.every(c=>!c.initial&&!c.role))
  assert.ok(s.players.every(q=>!q.initial&&!q.vote&&!('path' in q)&&(p.id===q.id||!q.role)))
  if(s.phase==='밤'){
   assert.ok(s.players.every(q=>!q.dead))
   assert.doesNotMatch(s.note,/사냥|사망/)
   if(s.turn.mine&&['늑대','하수인'].includes(job())){
    assert.deepEqual(s.turn.signals,ps.filter(q=>q!==p&&self(q).role==='늑대').map(q=>q.id))
   }else assert.equal(s.turn.signals,undefined)
  }
 }
}
function start(n,hunt=false,order=[]){
 if(ps.length){
  act(w,'reset')
  assert.ok(act(w).players.every(p=>!p.dead&&!p.role))
  assert.equal(act(w).outcome,undefined)
  ps.forEach(p=>act(p,'leave'))
 }
 ps=Array.from({length:n},(_,i)=>handle({a:'join',v:'p'+i}))
 ;[w,d,e,h,m,w2]=ps
 act(w,'hunt',hunt)
 draws=order.slice()
 const s=act(w,'start')
 assert.equal(s.deck.length,n+3)
 assert.equal(s.center.length,3)
 assert.equal(job(),'확인')
 assert.throws(()=>act(w,'path',{path:1}))
 assert.throws(()=>act(w,'ready'))
 for(const p of ps){
  assert.ok(act(p).players.every(q=>!q.role&&!q.offline))
  assert.ok(act(p,'peek').players.find(q=>q.id===p.id).role)
  privateState()
  act(p,'ready')
 }
 assert.equal(job(),'장소')
 assert.throws(()=>act(w,'peek'))
}
function places(pick){
 assert.throws(()=>act(w,'ability',[]))
 assert.throws(()=>act(d,'path',{path:3}))
 ps.forEach(p=>act(p,'path',{path:pick(p)}))
 assert.equal(job(),'늑대')
 assert.throws(()=>act(w,'path',{path:1}))
 assert.throws(()=>act(e,'ability',[w.id]))
 privateState()
}
function finishNight(){
 while(job()){
  privateState()
  const active=ps.filter(p=>act(p).turn.mine)
  if(!active.length)elapse(20)
  else active.forEach(p=>act(p,'ability',[]))
 }
 assert.equal(act(w).phase,'토론')
 privateState()
}
function vote(target){
 act(w,'next')
 const live=ps.filter(p=>!self(p).dead)
 for(const p of live)act(p,'vote',target==='center'?target:p===target?live.find(q=>q!==p).id:target.id)
 const s=act(w)
 assert.equal(s.phase,'결과')
 assert.deepEqual([...s.players,...s.center].map(p=>p.role).sort(),s.deck.sort())
 return s.outcome
}
try{
 for(let n=3;n<=10;n++){
  start(n)
  act(w,'chat','밤에는 금지')
  places(()=>0)
  finishNight()
  for(const p of ps)act(p,'chat','hello')
  const messages=act(w).chat
  assert.equal(messages.length,n)
  assert.equal(new Set(messages.map(q=>q.color)).size,n)
  assert.deepEqual(messages,act(e).chat)
  const {winner,counts,night}=vote(w)
  assert.equal(winner,'마을')
  assert.equal(counts[w.id],n-1)
  assert.equal(night.filter(a=>a.reserve).length,Math.max(0,5-n))
  assert.equal(night.filter(a=>a.job==='늑대').length,n>=7?2:1)
 }
 console.log('3~10인 카드 배정, 비공개 정보, 빈 차례, 채팅 색상, 투표 통과')
 start(6)
 places(p=>p===d?0:1)
 assert.deepEqual(act(d).clue,{id:'c0',role:'주민'})
 assert.equal(act(w).clue,null)
 act(w,'ability',[])
 assert.throws(()=>act(d,'ability',['c0']))
 assert.throws(()=>act(d,'ability',[d.id]))
 assert.throws(()=>act(d,'ability',[e.id,h.id]))
 assert.match(act(d,'ability',[e.id]).note,/부두/)
 assert.throws(()=>act(d,'ability',[w.id]))
 assert.throws(()=>act(e,'ability',[e.id]))
 assert.throws(()=>act(e,'ability',['c3']))
 act(e,'ability',['c1'])
 elapse(1)
 assert.deepEqual(act(e).seen,{id:'c1',role:'주민'})
 assert.equal(act(h).seen,null)
 privateState()
 assert.throws(()=>act(h,'ability',[w.id]))
 act(h,'ability',[])
 assert.throws(()=>act(m,'ability',[w.id,w.id]))
 assert.throws(()=>act(m,'ability',[w.id,m.id]))
 assert.throws(()=>act(m,'ability',[w.id,'c2']))
 act(m,'ability',[w.id,'c1'])
 privateState()
 assert.equal(self(w).role,'늑대')
 assert.equal(act(e).seen.role,'주민')
 const result=vote('center')
 assert.ok(result.noWolf)
 assert.equal(result.winner,'마을')
 assert.equal(act(w).center[1].role,'늑대')
 assert.deepEqual(result.night.map(a=>a.job),['늑대','탐정','예언자','하수인','말썽쟁이'])
 assert.equal(result.night.at(-1).changes[1].before,'주민')
 console.log('비공개 조사, 중앙 단서·교환, 기록 유지, 늑대 없음 투표 통과')
 start(5,true)
 places(p=>p===w||p===d?0:1)
 act(w,'ability',[])
 assert.match(act(d,'ability',[e.id]).note,/부두/)
 assert.match(act(e,'ability',[d.id]).note,/탐정/)
 finishNight()
 assert.ok(self(d).dead)
 assert.throws(()=>act(d,'chat','사망자'))
 act(w,'next')
 assert.throws(()=>act(d,'vote',w.id))
 assert.throws(()=>act(w,'vote',d.id))
 assert.equal(vote(h).winner,'늑대')
 start(5,true)
 places(p=>p===h||p===w?0:1)
 act(w,'ability',[]);act(d,'ability',[]);act(e,'ability',[]);act(h,'ability',[])
 privateState()
 const dawn=act(m,'ability',[w.id,h.id])
 assert.ok(dawn.outcome.atDawn)
 assert.equal(dawn.outcome.winner,'마을')
 assert.ok(self(h).dead)
 console.log('아침 사망, 관전, 하수인 대신 지목, 교환 후 최종 늑대 사망 통과')
 start(7,true)
 places(p=>[w,e].includes(p)?0:[w2,m].includes(p)?1:2)
 act(w,'ability',[])
 assert.equal(job(),'늑대')
 assert.throws(()=>act(w,'ability',[]))
 act(w2,'ability',[])
 act(d,'ability',[w2.id])
 act(e,'ability',[m.id])
 privateState()
 act(h,'ability',[])
 act(m,'ability',[e.id,w.id])
 assert.deepEqual(act(w).players.filter(p=>p.dead).map(p=>p.id),[e.id,m.id])
 assert.equal(vote(w2).night.filter(a=>a.victim).length,2)
 console.log('늑대 2명, 중복 행동 차단, 동시 사냥 통과')
 start(3,false,[0,2,2])
 assert.equal(self(d).role,'하수인')
 assert.equal(self(e).role,'말썽쟁이')
 places(()=>0)
 act(w,'ability',[])
 elapse(7);elapse(7)
 assert.equal(job(),'하수인')
 act(d,'ability',[])
 elapse(20)
 assert.equal(act(w).phase,'토론')
 act(w,'next')
 ps.forEach((p,i)=>act(p,'vote',ps[(i+1)%ps.length].id))
 assert.equal(act(w).outcome.leader,null)
 assert.equal(act(w).outcome.winner,'늑대')
 start(6)
 act(w,'reset')
 act(w,'start')
 for(const seconds of [25,25,20,20,20,20,20,180,45]){
  for(let t=0;t<seconds;t+=5)elapse(5)
 }
 assert.equal(act(w).phase,'결과')
 assert.equal(act(w).outcome.night.at(-1).skipped,'timeout')
 console.log('동률, 자동 전환, 전원 미입력 통과')
}finally{Date.now=realNow}
