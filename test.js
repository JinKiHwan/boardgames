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
  if(self(p).role!=='예언자')assert.deepEqual(s.seen,[])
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
 assert.deepEqual(s.center.map(c=>c.name),['중앙 1번','중앙 2번','중앙 3번'])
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
 assert.throws(()=>act(live[0],'vote',live[0].id))
 for(const c of act(live[0]).center)assert.throws(()=>act(live[0],'vote',c.id))
 for(const p of live){
  const selected=target==='center'?target:p===target?live.find(q=>q!==p).id:target.id
  act(p,'vote',selected)
  if(p===live[0]&&live.length>1){
   assert.equal(act(p,'vote',selected==='center'?live[1].id:'center').vote,selected)
   assert.equal(act(live[1]).players.find(q=>q.id===p.id).vote,undefined)
  }
 }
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
 assert.equal(act(d).clue,undefined)
 act(w,'ability',[])
 assert.throws(()=>act(d,'ability',['c0']))
 assert.throws(()=>act(d,'ability',[d.id]))
 assert.throws(()=>act(d,'ability',[e.id,h.id]))
 assert.match(act(d,'ability',[e.id]).note,/부두/)
 assert.throws(()=>act(d,'ability',[w.id]))
 assert.throws(()=>act(e,'ability',[e.id]))
 assert.throws(()=>act(e,'ability',['c3']))
 for(const pair of [['c1'],['c0','c0'],['c0','c3'],['c0',w.id],[w.id,d.id],['c0','c1','c2']]){
  assert.throws(()=>act(e,'ability',pair))
 }
 const vision=act(e,'ability',['c2','c0'])
 assert.deepEqual(vision.seen,[{id:'c2',role:'주민'},{id:'c0',role:'주민'}])
 elapse(1)
 assert.deepEqual(act(h).seen,[])
 privateState()
 assert.throws(()=>act(h,'ability',[w.id]))
 act(h,'ability',[])
 assert.throws(()=>act(m,'ability',[w.id,w.id]))
 assert.throws(()=>act(m,'ability',[w.id,m.id]))
 assert.throws(()=>act(m,'ability',['c0','c2']))
 assert.throws(()=>act(m,'ability',['c0','c0']))
 assert.throws(()=>act(m,'ability',[w.id,'c3']))
 assert.match(act(m,'ability',[w.id,'c2']).note,/중앙 3번 교환 완료/)
 privateState()
 assert.equal(self(w).role,'늑대')
 assert.deepEqual(act(e).seen,vision.seen)
 const result=vote('center')
 assert.ok(result.noWolf)
 assert.equal(result.winner,'마을')
 assert.equal(act(w).center[2].role,'늑대')
 assert.deepEqual(result.night.find(a=>a.job==='예언자').seen,vision.seen)
 assert.deepEqual(result.night.map(a=>a.job),['늑대','탐정','예언자','하수인','말썽쟁이'])
 assert.equal(result.night.at(-1).changes[1].before,'주민')
 console.log('비공개 조사, 중앙 단서·교환, 기록 유지, 늑대 없음 투표 통과')
 start(5,true)
 places(p=>p===w||p===d?0:1)
 act(w,'ability',[])
 assert.match(act(d,'ability',[e.id]).note,/부두/)
 assert.deepEqual(act(e,'ability',[d.id]).seen,[{id:d.id,role:'탐정'}])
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
 // 늑대가 처음부터 한 명도 배부되지 않는 경우와 교환으로 들어오는 경우
 for(const n of [6,7]){
  start(n,true,n===6?[1,1,1,1,1,1]:[1,1,1,1,2,2,2])
  assert.ok(ps.every(p=>self(p).role!=='늑대'))
  places(()=>0)
  elapse(7)
  assert.equal(job(),'탐정')
  act(ps[0],'ability',[])
  const pair=act(ps[1],'ability',['c0','c1']).seen
  assert.deepEqual(pair.map(x=>x.role),n===6?['늑대','주민']:['늑대','늑대'])
  assert.deepEqual(act(ps[2]).turn.signals,[])
  privateState()
  assert.match(act(ps[2],'ability',[]).note,/시작 늑대가 참가자 중에 없었습니다/)
  act(ps[3],'ability',[])
  assert.equal(act(w).phase,'토론')
  const empty=vote('center')
  assert.ok(empty.noWolf)
  assert.equal(empty.winner,'마을')
  assert.equal(empty.counts.center,n)
 }
 start(6,false,[1,1,1,1,1,1])
 places(()=>2)
 elapse(7)
 act(ps[0],'ability',[]);act(ps[1],'ability',[]);act(ps[2],'ability',[])
 act(ps[3],'ability',['c0',ps[4].id])
 const returned=vote(ps[4])
 assert.equal(returned.noWolf,false)
 assert.equal(returned.winner,'마을')
 assert.equal(self(ps[4]).role,'늑대')
 console.log('예언자 1인·중앙 2장 조사, 늑대 전원 미배부와 교환 후 승패 통과')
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
