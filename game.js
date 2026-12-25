const $=id=>document.getElementById(id)
const icon=name=>'<svg aria-hidden="true"><use href="#'+name+'"/></svg>'
const esc=t=>t.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
let audio,mix,timer
const volume=()=>Number($('volume').value)/100
$('volume').oninput=()=>mix?.gain.setTargetAtTime(volume(),audio.currentTime,.08)
function tone(freq,start,duration,level,attack,output=mix){
 const osc=audio.createOscillator(),env=audio.createGain()
 osc.frequency.value=freq
 env.gain.setValueAtTime(0,start)
 env.gain.linearRampToValueAtTime(level,start+attack)
 env.gain.exponentialRampToValueAtTime(.0001,start+duration)
 osc.connect(env).connect(output)
 osc.start(start);osc.stop(start+duration)
}
let bar=0
function wolfScore(){
 const t=audio.currentTime,root=[73.42,73.42,65.41,77.78][bar%4]
 for(const ratio of [1,1.008,1.5,2.01,3.02])tone(root*ratio,t,19,.105/ratio,4)
 if(bar%2===0){
  const bell=[440,466.16,349.23,329.63][bar/2%4]
  for(const ratio of [1,2.007,2.72,4.11])tone(bell*ratio,t+2,8,.07/ratio,.035)
 }
 bar++
}
const villageMusic=new Audio('/village-war.mp3')
villageMusic.loop=true
villageMusic.preload='none'
let musicOn=false,musicGame='',effects=true
function playTurnChime(){
 if(!effects||audio?.state!=='running')return
 // 건설음과 같은 효과음 출력으로 짧은 두 음의 종소리를 낸다.
 const now=audio.currentTime
 for(const [hz,offset] of [[587.33,0],[880,.17]]){
  tone(hz,now+offset,.68,.115,.009,audio.destination)
  tone(hz*2.01,now+offset,.34,.035,.006,audio.destination)
  tone(hz*3.02,now+offset,.16,.012,.004,audio.destination)
 }
}
const sounds=new Map()
function prepareAudio(){
 if(!audio){
  audio=new AudioContext()
  mix=audio.createGain()
  mix.connect(audio.destination)
 }
 if(audio.state==='suspended')audio.resume()
 if(!sounds.size){
  for(const name of ['dice-roll','build-bridge','build-village','build-city']){
   sounds.set(name,fetch('/'+name+'.mp3').then(r=>r.arrayBuffer())
    .then(data=>audio.decodeAudioData(data)).catch(()=>null))
  }
 }
}
function syncMusic(game=state.game||club.game){
 const next=musicOn?game:''
 if(next===musicGame)return
 musicGame=next
 clearInterval(timer)
 villageMusic.pause()
 // 이전 게임의 잔향까지 끊고 새 트랙을 시작한다.
 mix.disconnect()
 mix=audio.createGain()
 mix.connect(audio.destination)
 mix.gain.value=volume()
 if(next==='wolf'){
  wolfScore()
  timer=setInterval(wolfScore,8000)
 }else if(next==='voyage'||cardTableGame.handles(next)){
  villageMusic.volume=volume()
  villageMusic.play().catch(e=>{
   if(e.name!=='AbortError'&&musicGame===next)setMusic(false)
  })
 }
}
function setMusic(on,game){
 prepareAudio()
 musicOn=on
 syncMusic(game)
 $('music').innerHTML=icon(on?'sound':'mute')+'<span>'+(on?'음악 끄기':'음악 켜기')+'</span>'
 $('music').setAttribute('aria-pressed',on)
}
async function playSound(name,delay=0){
 if(!effects||audio?.state!=='running')return
 const sound=await sounds.get(name)
 if(!effects||!sound||state.game!=='voyage')return
 const source=audio.createBufferSource()
 source.buffer=sound
 source.connect(audio.destination)
 source.start(audio.currentTime+delay)
}
$('volume').addEventListener('input',()=>{villageMusic.volume=volume()})
$('music').onclick=()=>setMusic(!musicOn)
$('effects').onclick=()=>{
 prepareAudio()
 effects=!effects
 $('effects').setAttribute('aria-pressed',effects)
 $('effects').ariaLabel=$('effects').title=effects?'효과음 끄기':'효과음 켜기'
}
$('join').addEventListener('submit',()=>{if(!audio)setMusic(true)})
document.addEventListener('click',e=>{
 const b=e.target.closest('button')
 if(b?.dataset.enter&&!audio)setMusic(true,b.dataset.kind)
 if(b?.dataset.game)syncMusic()
 if(state.game==='voyage')prepareAudio()
})
document.addEventListener('keydown',()=>{if(state.game==='voyage')prepareAudio()})

const roles=['늑대','예언자','하수인','말썽쟁이','탐정','주민']
const abilities={
 '늑대':'늑대 차례에 시작 동료를 확인합니다. 사냥을 켜면 늑대가 아닌 한 명과 단둘이 만났을 때 그 사람을 사냥합니다.',
 '탐정':'다른 참가자 한 명을 지목해 그 사람의 행선지만 확인합니다. 조사 결과는 나에게만 보입니다.',
 '예언자':'다른 참가자 한 명 또는 중앙 카드 두 장의 시작 역할을 확인합니다.',
 '하수인':'내 차례에 엄지 신호로 시작 늑대를 확인합니다. 늑대 대신 내가 투표로 지목되면 늑대 편이 이깁니다.',
 '말썽쟁이':'다른 참가자 두 명의 카드를 바꾸거나, 다른 참가자 한 명과 중앙 카드 한 장을 교환합니다.',
 '주민':'아침에 각자의 행선지를 물어보고 대화에서 모순을 찾아보세요.'
}
const targetHints={'탐정':'행선지를 조사할 사람 한 명을 고르세요.','예언자':'다른 참가자 한 명 또는 중앙 카드 두 장을 고르세요.','말썽쟁이':'다른 참가자 두 명 또는 다른 참가자 한 명과 중앙 카드 한 장을 고르세요.'}
const places=['종탑','부두','숲길']
const phases=['대기','밤','토론','투표','결과']
const symbols=['people','moon','talk','vote','crown']
const durations={'밤':75,'토론':180,'투표':45}
const team=role=>['늑대','하수인'].includes(role)?'늑대':'마을'
const person=id=>state.players.find(p=>p.id===id)
let state={}, my, lastBoard='', lastChat='', eventTimer
let targets=[],skip=false,path=null,vote=null
function portrait(role){
 const art=role==='하수인'?'class="portrait minion"':role==='탐정'?'class="portrait detective"':`class="portrait" style="--x:${role==='주민'?100:roles.indexOf(role)*25}%"`
 return `<span ${art} data-role="${role}"><i class="foil" aria-hidden="true"></i><b>${role}</b></span>`
}
function roleCard(role,count=1){
 return `<button class="card" aria-label="${role} ${count}장 능력 보기" data-a="role" data-v="${role}">${portrait(role)}${count>1?`<small>× ${count}</small>`:''}</button>`
}

function guide(role){
 const game=state.game||club.game
 $('guideBody').innerHTML=role?`<div class="guideCard">${portrait(role)}
  <h2 id="guideTitle">${role} · ${team(role)} 편</h2><p>${abilities[role]}</p>
  <button data-a="close" class="gold">확인</button></div>`:cardTableGame.handles(game)?$(game+'Rules').innerHTML:game==='voyage'?$('seaRules').innerHTML:$('rules').innerHTML+'<div class="deck">'+roles.map(r=>roleCard(r)).join('')+'</div>'
 if(!$('guide').open)$('guide').showModal()
 $('guide').scrollTop=0
}
function victoryTitle(){
 const {winner}=state.outcome
 return winner==='무승부'?winner:winner+' 승리'
}
function myResult(){
 const {winner}=state.outcome
 const personal=winner==='무승부'?'무승부':team(my.role)===winner?'나의 승리':'나의 패배'
 return `${personal} · ${my.initial} → ${my.role}`
}
function resultInfo(inDialog=false){
 const {leader,counts,atDawn,noWolf}=state.outcome
 const label=leader==='center'?'늑대 없음':leader?esc(person(leader).name):'동률 또는 기권'
 const reason=atDawn?casualties()+' · 살아남은 늑대가 없습니다.':
  (noWolf?'참가자 중 늑대가 없었습니다. ':'')+label+(leader?' · '+counts[leader]+'표':'')+
  (leader&&leader!=='center'?' · '+person(leader).role:'')
 return `<h2${inDialog?' id="eventTitle"':''}>${victoryTitle()}</h2><p>${reason}</p>
  <strong>${myResult()}</strong>`
}
function casualties(){
 if(!state.hunt)return '카드를 덮고 마을 채팅에서 이야기를 나누세요.'
 const names=state.players.filter(p=>p.dead).map(p=>esc(p.name))
 return names.length?'밤사이 사망 · '+names.join(', '):'밤사이 모두 살아남았습니다.'
}
// 마지막 표가 들어오면 먼저 득표 결과만 알리고, 카드가 돌아선 뒤에 최종 역할을 공개한다.
function revealVerdict(){
 const dialog=$('event'),{leader,counts,winner,noWolf}=state.outcome
 const accused=person(leader),top=Math.max(...Object.values(counts))
 const title=leader?safeName(leader):top?'최다 득표 동률':'전원 기권'
 const tally=leader?`최다 득표 · ${top}표`:top?`각 ${top}표 · 지목 실패`:'지목된 사람이 없습니다'
 const cards=accused?[accused]:state.center
 const wolves=state.players.filter(p=>p.role==='늑대').map(p=>esc(p.name))
 const detail=noWolf?'늑대는 모두 중앙에 있었습니다.':'늑대 · '+wolves.join(', ')
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 dialog.className='verdict'
 dialog.innerHTML=`<div class="judgment">
  <div class="tally">${icon('vote')} ${tally}</div>
  <h2 id="eventTitle">${title}</h2>
  <div class="trialCards ${accused?'':'central'}">
   ${cards.map(()=>'<span class="reverse"></span>').join('')}
  </div>
  <div class="decision" aria-live="polite" aria-atomic="true">
   <p>${accused?'그 정체는…':'중앙 카드 세 장을 공개합니다'}</p>
  </div>
  <button type="button" class="subtle">바로 공개 ${icon('arrow')}</button>
 </div>`
 const row=dialog.querySelector('.trialCards'),message=dialog.querySelector('.decision')
 const button=dialog.querySelector('button')
 // 단계마다 타이머 하나만 유지해 건너뛰거나 방 상태가 바뀌면 다음 효과가 남지 않게 한다.
 function after(ms,next){
  eventTimer=setTimeout(()=>{if(dialog.open&&row.isConnected)next()},ms)
 }
 function finish(){
  message.innerHTML=`<h2>${victoryTitle()}</h2>
   <p>${detail}</p><strong>${myResult()}</strong>`
  button.className='gold'
  button.innerHTML='전체 결과 보기 '+icon('arrow')
  button.onclick=()=>dialog.close()
 }
 function flip(instant=false){
  clearTimeout(eventTimer)
  dialog.classList.toggle('instant',instant)
  dialog.classList.toggle('blood',accused?accused.role==='늑대':!noWolf)
  dialog.classList.add('unsealed')
  row.innerHTML=cards.map(c=>portrait(c.role)).join('')
  message.innerHTML=''
  if(musicOn&&audio?.state==='running'){
   const chord=winner==='늑대'?[73,110,147,175]:winner==='마을'?[147,220,294,370]:[110,165,220]
   chord.forEach((hz,i)=>tone(hz,audio.currentTime+i*.07,1.9,.32,.02))
  }
  if(instant)finish()
  else{
   button.innerHTML='승패 보기 '+icon('arrow')
   button.onclick=()=>{clearTimeout(eventTimer);finish()}
   after(850,finish)
  }
 }
 function beat(i){
  row.animate([{scale:1},{scale:1.045,offset:.2},{scale:1}],{duration:400,easing:'ease-out'})
  if(musicOn&&audio?.state==='running'){
   const t=audio.currentTime
   tone(66,t,.41,.54,.016)
   tone(128,t,.22,.22,.008)
   tone(84,t+.14,.29,.35,.015)
  }
  if(i<2)after(i===0?860:630,()=>beat(i+1))
  else after(550,()=>{
   row.classList.add('turning')
   after(380,flip)
  })
 }
 button.onclick=()=>flip(true)
 dialog.showModal()
 if(reduced||!row.animate)flip(true)
 else after(310,()=>beat(0))
}
function announce(){
 const {phase,round}=state, end=phase==='결과',night=phase==='밤'
 if(end&&!state.outcome.atDawn)return revealVerdict()
 const cue=end?[294,370,440,587]:night?[330,247,165]:phase==='토론'?[392,523]:[392,294]
 if(musicOn&&audio?.state==='running')cue.forEach((hz,i)=>tone(hz,audio.currentTime+i*.21,1.6,.35,.025))
 if(phase==='투표'){
  if(!my.dead&&!state.vote)openBallot()
  return
 }
 const dialog=$('event')
 dialog.className=end?'finale':'transition'
 const intro=night?'각자 내 카드를 눌러 시작 역할을 확인하세요.':casualties()
 dialog.innerHTML=`<div class="ceremony">${icon(symbols[phases.indexOf(phase)])}
  <div class="ornament">${round}라운드 · ${end?'게임 종료':night?'게임 시작':phase}</div>
  ${end?resultInfo(true):`<h2 id="eventTitle">${night?'밤이 찾아왔습니다':'아침이 밝았습니다'}</h2><p>${intro}</p>`}
  <button class="gold" data-a="dismiss">${end?'전체 결과 보기':'확인'} ${icon('arrow')}</button></div>`
 dialog.showModal()
 if(!end)eventTimer=setTimeout(()=>dialog.close(),phase==='토론'?3200:1500)
}
function action(a,label,disabled=false,style='gold'){
 return `<button class="${style}" data-a="${a}" ${disabled?'disabled':''}>${label}</button>`
}
// 대기실에서 적은 메모도 바로 다음 판에 이어서 사용한다.
let memos=JSON.parse(sessionStorage.getItem('playerMemos')||'null')
function syncMemos(d){
 const scope=d.id+':'+(d.round+Number(d.phase==='대기'))
 if(memos?.scope===scope)return
 memos={scope,notes:{}}
 sessionStorage.removeItem('playerMemos')
}
$('room').addEventListener('input',e=>{
 const id=e.target.dataset.memo
 if(!id)return
 memos.notes[id]=e.target.value
 sessionStorage.setItem('playerMemos',JSON.stringify(memos))
})
function participants(){
 return `<div class="players">`+state.players.map((p,i)=>{
  const label=[p===my?'나':'',!i?'방장':'',p.dead?'사망':p.offline?'연결 끊김':p.done?'완료':''].filter(Boolean)
  return `<div class="playerCard">
   <div class="player ${p===my?'self':''} ${p.dead?'dead':''}">
   <span class="seal">${!i?icon('crown'):String(i+1).padStart(2,'0')}</span>
   <span title="${esc(p.name).replaceAll('"','&quot;')}">${esc(p.name)}<small>${label.join(' · ')}</small></span></div>
   <textarea class="memo" data-memo="${p.id}" rows="1" maxlength="120" autocomplete="off" spellcheck="false"
    aria-label="${esc(p.name).replaceAll('"','&quot;')} 개인 메모" placeholder="개인 메모"></textarea>
  </div>`
 }).join('')+'</div><small class="memoHint">메모는 나만 볼 수 있고, 다음 판에는 초기화됩니다.</small>'
}
let openSelf=false
const currentJob=()=>state.turn?.steps[state.turn.step]
const spare=id=>state.center.find(c=>c.id===id)
const displayName=id=>id==='center'?'늑대 없음':spare(id)?.name||person(id)?.name||''
const safeName=id=>esc(displayName(id))
function waiting(){
 const {players,host,hunt,deck}=state,n=players.length
 const missing=Math.max(0,3-n)
 return `<h2>마을 대기실 <small>${n} / 10명</small></h2>
  <p>${missing?missing+'명이 더 입장하면 시작할 수 있어요.':'중앙에 세 장이 남습니다. 늑대가 모두 중앙에 있을 수도 있어요.'}</p>
  ${participants()}
  <div class="actions">${action('leave','나가기',false,'subtle')}
  ${action('hunt','밤 사냥 '+(hunt?'켜짐':'꺼짐'),!host,'subtle')}
  ${host?action('start','게임 시작',!!missing):'방장 시작 대기'}</div>
  <h3 class="ornament">${missing?'기본 구성':'이번 판 · '+deck.length+'장'}</h3>
  <div class="deck">${roles.map(r=>roleCard(r,deck.filter(x=>x===r).length)).join('')}</div>`
}
function privateCards(){
 const records=state.seen||[]
 $('guideBody').innerHTML=`<h2 id="guideTitle">나의 밤 기록</h2>
 <div class="myCards"><div>${portrait(my.role)}시작 역할</div>
 ${records.map(r=>`<div>${portrait(r.role)}${safeName(r.id)} · 시작</div>`).join('')}</div>
 <p>${abilities[my.role]}</p>
 ${state.path!=null?`<strong>방문 기록 · ${places[state.path]}</strong>`:''}
 ${state.note?`<p>${esc(state.note)}</p>`:''}
 <p>교환 이후의 최종 역할은 결과에서 공개됩니다.</p>${action('close','덮기')}`
 $('guide').showModal()
}
function cardAction(c,isCenter){
 const job=currentJob()
 if(state.phase==='결과')return ''
 if(!isCenter&&c===my)return job==='확인'&&!my.role?'peek':'self'
 if(state.phase==='투표'&&!isCenter&&!my.dead&&!state.vote&&!c.dead)return 'pick'
 if(!state.turn?.mine)return ''
 if(job==='탐정'&&!isCenter||job==='예언자'||job==='말썽쟁이')return 'target'
 return ''
}
function tableCard(c,isCenter=false){
 const a=cardAction(c,isCenter),i=state.center.indexOf(c),end=state.phase==='결과'
 const value=c.id
 const selected=a==='target'&&targets.includes(c.id)
 const signal=state.turn?.signals?.includes(c.id)
 const role=end?c.role:c===my&&openSelf?my.role:null
 const text=isCenter?c.name:esc(c.name)+(c===my?' (나)':'')
 const name=text.replaceAll('"','&quot;')
 const badge=selected?icon('check'):signal?'👍':c.dead?'사망':c.done?'✓':''
 const type=isCenter?'reserve':c===my?'you':''
 return `<button type="button" class="seat ${type} ${a?'live':''} ${selected?'chosen':''} ${signal?'signal':''}"
  ${a?`data-a="${a}" data-v="${value}"`:'disabled'} aria-label="${name}${role?' · '+role:''}${signal?' · 늑대 신호':''}" title="${name}">
   <span class="paper">${role?portrait(role):`<span class="reverse">${isCenter?`<i>${['Ⅰ','Ⅱ','Ⅲ'][i]}</i>`:icon('moon')}</span>`}
    ${badge?`<span class="badge">${badge}</span>`:''}</span>
   <span class="seatName">${text}</span></button>`
}
function cardTable(){
 // 본인은 항상 아래쪽 중앙에 두고, 나머지 좌석은 시계 방향으로 배치한다.
 const n=state.players.indexOf(my)
 const others=state.players.slice(n+1).concat(state.players.slice(0,n))
 const side=others.length>=5?2:1
 const topCount=Math.min(3,others.length-2*side)
 const left=others.splice(0,side),top=others.splice(0,topCount),right=others.splice(0,side)
 const bottom=[...others.slice(0,1),my,...others.slice(1)]
 const row=list=>list.map(c=>tableCard(c)).join('')
 const job=state.turn?.mine?currentJob():null
 const title=job==='예언자'?'중앙 조사 · 두 장 선택':job==='말썽쟁이'?'중앙 교환 · 최대 한 장':'중앙 카드'
 return `<div class="arena" data-seats="${state.players.length}">
  <div class="rim north">${row(top)}</div>
  <div class="rim west">${row(left.reverse())}</div>
  ${state.phase==='투표'?voteStatus():`<div class="middle"><small>${title}</small><div>${state.center.map(c=>tableCard(c,true)).join('')}</div></div>`}
  <div class="rim east">${row(right)}</div>
  <div class="rim south">${row(bottom)}</div>
 </div>`
}
// 행동 패널이 다시 그려져도 같은 판의 메모 입력창은 유지한다.
function setNoteSize(expanded){
 $('noteSize').setAttribute('aria-expanded',String(expanded))
 $('noteSize').title=expanded?'메모 접기':'메모 펼치기'
}
$('noteSize').onclick=()=>setNoteSize($('noteSize').getAttribute('aria-expanded')!=='true')
function syncNotePanel(d){
 const panel=$('moonNotes')
 const active=d.key&&d.game==='wolf'&&['밤','토론','투표'].includes(d.phase)
 if(!active){
  if(panel.hidden)return
  panel.hidden=true
  delete panel.dataset.scope
  $('noteList').replaceChildren()
  setNoteSize(false)
  return
 }
 if(panel.dataset.scope===memos.scope)return
 panel.hidden=false
 panel.dataset.scope=memos.scope
 setNoteSize(false)
 $('noteList').innerHTML=d.players.map(p=>{
  const name=esc(p.name).replaceAll('"','&quot;')
  return `<label><span title="${name}">${name}${p===my?' (나)':''}</span>
   <textarea class="memo" data-memo="${p.id}" aria-label="${name} 개인 메모" rows="1" maxlength="120"
    autocomplete="off" spellcheck="false" placeholder="메모 입력">${esc(memos.notes[p.id]||'')}</textarea></label>`
 }).join('')
}
function destinations(){
 return `<div class="destinations" role="group" aria-label="방문 장소">${places.map((name,i)=>
  `<button data-a="place" data-v="${i}" aria-pressed="${path===i}">
    <span style="--x:${i*50}%" aria-hidden="true"></span>
    ${name}${path===i?icon('check'):''}</button>`
 ).join('')}</div>`
}
function nightBoard(){
 const {steps,step,mine,signals}=state.turn, job=currentJob()
 const track=steps.map((name,i)=>`<li class="${i===step?'current':i<step?'complete':''}">${name}</li>`).join('')
 let tip='다른 참가자의 차례입니다.', controls=''
 if(job==='확인'){
  tip=!mine?'다른 참가자들이 카드를 확인 중입니다.':my.role&&openSelf?my.role+' · '+abilities[my.role]:'아래에서 내 카드를 눌러 혼자 확인하세요.'
  if(mine)controls=action('ready','카드 덮고 준비 완료',!my.role)
 }else if(job==='장소'){
  tip=mine?'방문할 장소를 고르거나 무작위로 이동하세요.'+(state.hunt?' 늑대와 단둘이 만나면 사냥당할 수 있어요.':' 탐정은 행선지를 조사할 수 있어요.'):'방문지 선택 완료 · '+places[state.path]
  if(mine)controls=action('path',path===null?'무작위로 방문':places[path]+' 방문 확정')
 }else if(mine&&signals){
  tip=job==='늑대'?(signals.length?'👍 함께 시작한 늑대를 확인하세요.':'혼자 시작한 늑대입니다.'):signals.length?'👍 시작 늑대의 신호를 확인하세요.':'참가자 중 시작 늑대가 없습니다.'
  if(signals.length)tip+=' '+signals.map(safeName).join(', ')
  controls=action('ability','신호 확인 완료')
 }else if(mine){
  const limit=job==='말썽쟁이'||(job==='예언자'&&spare(targets[0]))?2:1
  tip=skip?'이번 능력을 사용하지 않습니다.':targetHints[job]
  if(targets.length){
   const picked=targets.map(safeName).join(job==='말썽쟁이'?' ↔ ':' + ')
   tip=`선택 · ${picked}`
   if(job==='예언자'&&targets.length<limit)tip+=' · 중앙 카드 한 장을 더 고르세요.'
   if(job==='말썽쟁이'&&targets.length<limit)tip+=spare(targets[0])?' · 교환할 참가자 한 명을 고르세요.':' · 다른 참가자 한 명 또는 중앙 한 장을 고르세요.'
  }
  const label=skip?'생략 확정':job==='탐정'?'행선지 확인':job==='예언자'?'카드 확인':'교환 확정'
  controls=action('skip',skip?'다시 선택':'생략',false,'subtle')+action('ability',label,!skip&&targets.length!==limit)
 }else if(step>=2){
  tip=steps.indexOf(my.role)>step?'내 차례가 되면 사용할 카드가 밝아집니다.':'차례가 끝나면 자동으로 넘어갑니다.'
 }
 const progress=step<2?state.players.filter(p=>p.done).length+' / '+state.players.length+'명 완료':mine?'내 차례':'대기 중'
 return `<div class="moonTurn panel">
  <div class="turnInfo ${mine?'mine':''}"><b>${job} ${step<2?'단계':'차례'}</b><span>${progress}</span></div>
  <p class="task" role="status">${tip}</p>
  ${mine&&job==='장소'?destinations():''}
  ${controls?`<div class="actions">${controls}</div>`:''}
  </div>${cardTable()}
  <aside class="nightRail panel"><h2>${icon('moon')} 밤의 순서</h2>
   <ol class="nightSteps">${track}</ol>
   ${privateBar()}${stopButton()}</aside>`
}
function stopButton(){
 return state.host?action('reset','게임 중단',false,'stop'):''
}
function privateBar(){
 if(!my.role)return ''
 const count=state.seen?.length||0
 return `<div class="privateBar">${action('diary',icon('book')+' 내 기록'+(count?' · 단서 '+count+'장':''),false,'subtle')}
  <span>${state.note?esc(state.note):state.path!=null?'방문 기록 · '+places[state.path]:openSelf?'내 카드를 다시 누르면 덮습니다.':'내 카드를 다시 눌러 확인하세요.'}</span></div>`
}
function voteProgress(){
 const voters=state.players.filter(p=>!p.dead)
 return `${voters.filter(p=>p.done).length} / ${voters.length}명 투표 완료`
}
function voteStatus(){
 const notice=my.dead?'관전 중':state.vote?'투표 완료 · '+safeName(state.vote):'비밀 투표'
 return `<section class="middle voteStatus">
  <small>${voteProgress()}</small><h2>${notice}</h2>
  ${!my.dead&&!state.vote?action('ballot','투표창 열기'):''}</section>`
}
function openBallot(){
 if(state.phase!=='투표'||my.dead||state.vote)return
 const dialog=$('ballot')
 const options=state.players.map((p,i)=>{
  if(p===my||p.dead)return ''
  return `<button type="button" class="nominee" data-a="pick" data-v="${p.id}" aria-pressed="false">
   <span class="seatIndex" aria-hidden="true">${String(i+1).padStart(2,'0')}</span>
   <b>${esc(p.name)}</b>${icon('check')}</button>`
 }).join('')
 dialog.innerHTML=`<div class="voteHead"><span>${icon('vote')} ${state.round}라운드 · 비밀 투표</span><strong>${icon('clock')} <span id="voteTime"></span></strong></div>
  <h2 id="ballotTitle" tabindex="-1" autofocus>누가 늑대일까요?</h2>
  <p>지금 늑대인 사람을 고르세요. 늑대가 모두 중앙에 있다면 ‘늑대 없음’을 선택하세요.</p>
  <div class="nominees">${options}
  <button class="nominee noWolf" data-a="pick" data-v="center" aria-pressed="false">
   ${icon('moon')}<b>늑대 없음</b>${icon('check')}</button></div>
  <div class="voteFoot"><small id="votedCount"></small><small>확정한 표는 바꿀 수 없어요.</small></div>
  <div class="actions">${action('review','기록·채팅 보기',false,'subtle')}${action('vote','투표 확정',true)}</div>`
 updateBallot()
 dialog.showModal()
}
function updateBallot(){
 $('voteTime').textContent=state.left+'초 남음'
 $('voteTime').classList.toggle('urgent',state.left<=10)
 $('votedCount').textContent=voteProgress()
 for(const item of $('ballot').querySelectorAll('[data-a=pick]')){
  item.setAttribute('aria-pressed',String(vote===item.dataset.v))
 }
 const confirmButton=$('ballot').querySelector('[data-a=vote]')
 confirmButton.disabled=!vote
 confirmButton.textContent=vote?displayName(vote)+' · 투표 확정':'투표 확정'
}
function daytime(){
 const voting=state.phase==='투표'
 const tip=my.dead?'사망했습니다. 대화와 투표를 지켜보세요.':voting?
  state.vote?'다른 참가자의 투표를 기다리고 있어요.':'투표창에서 한 명을 선택하고 확정하세요. 시간 안에 확정하지 않으면 기권합니다.':
  '마을 채팅에서 각자의 단서와 주장을 비교하세요.'
 return `<div class="moonTurn panel"><h2>${voting?'비밀 투표':'아침 토론'}</h2>
  ${state.hunt?`<div class="morning">${casualties()}</div>`:''}
  <p>${tip}</p>
  ${!voting&&state.host?`<div class="actions">${action('next','토론 종료 후 투표 시작')}</div>`:''}
  ${privateBar()}${stopButton()}</div>${cardTable()}`
}
function nightHistory(){
 const {night}=state.outcome
 if(!night)return ''
 const name=id=>safeName(id)+(id===my.id?' (나)':'')
 const steps=[]
 for(const {actor,job,skipped,seen,changes,victim,target,confirmed,reserve} of night){
  let title,detail
  if(reserve){
   steps.push({role:job,actor:'중앙 카드',title:'행동 없음',detail:'이 역할을 받은 참가자가 없습니다.'})
   continue
  }
  if(job==='늑대'&&!state.hunt){
   title='동료 신호'
   detail=confirmed?'확인 완료':'시간 초과'
  }else if(job==='늑대'){
   title='사냥'
   detail=victim?`<b>${name(victim)}</b> 님과 단둘이 만나 사냥했습니다.`:'사냥 조건이 맞지 않아 아무도 죽이지 못했습니다.'
  }else if(job==='하수인'){
   title='시작 늑대 확인'
   const names=state.players.filter(p=>p.initial==='늑대').map(p=>name(p.id)).join(', ')
   detail=`엄지 신호 · <b>${names||'시작 늑대 없음'}</b> · ${confirmed?'확인 완료':'시간 초과'}`
  }else if(job==='탐정'&&!skipped){
   title='행선지 조사'
   detail=target?`<b>${name(target)}</b> 님의 행선지를 조사했습니다.`:'행선지를 확인했습니다.'
  }else if(skipped){
   title='능력 미사용'
   detail=skipped==='timeout'?'제한 시간이 지나 차례가 끝났습니다.':'능력을 사용하지 않고 차례를 넘겼습니다.'
  }else if(seen){
   title='시작 역할 확인'
   detail=seen.map(c=>`<b>${name(c.id)}</b> · 시작 카드 <strong>${c.role}</strong>`).join('<br>')
  }else{
   title='카드 교환'
   detail=changes.map(({id,before,after})=>`<div class="change">
    <b>${name(id)}</b><span>${before} ${icon('arrow')} <strong>${after}</strong></span>
   </div>`).join('')
  }
  steps.push({role:job,actor:name(actor),title,detail})
 }
 return `<h3>${icon('moon')} 밤 행동 기록</h3>
  <ol class="history">${steps.map(({role,actor,title,detail},i)=>`
   <li><span class="seal">${i+1}</span>${portrait(role)}
    <div class="eventInfo"><div><strong>${role}</strong> · <b>${actor}</b></div>
    <small>${title}</small><div class="detail">${detail}</div></div>
   </li>`).join('')}</ol>`
}
function results(){
 return `<div class="moonTurn panel"><div class="summary">${icon('crown')}${resultInfo()}</div>
  <h3>중앙 카드</h3>
  ${state.center.map(c=>`<p class="reserveResult">${c.name} <strong>${c.initial}${c.initial===c.role?'':' → '+c.role}</strong></p>`).join('')}
  <div class="actions">${action('details','득표와 밤 기록 보기',false,'subtle')}</div>
  <div class="actions">${state.host?action('reset','모두 대기실로 돌아가기'):'방장이 대기실로 돌아갈 때까지 기다려 주세요.'}</div>
  </div>${cardTable()}`
}
function resultDetails(){
 const {counts,leader,atDawn}=state.outcome
 $('guideBody').innerHTML=`<h2 id="guideTitle">${atDawn?'최종 역할':'최종 역할과 득표수'}</h2>
  ${atDawn?'':`<small>늑대 없음 · ${counts.center}표</small>`}
  <div class="results">${[...state.players].sort((a,b)=>(counts[b.id]||0)-(counts[a.id]||0)).map(p=>
   `<div class="record ${leader===p.id?'leader':''}">${portrait(p.role)}
    <div><b>${esc(p.name)}${p===my?' (나)':''}</b>
    <strong>${p.initial} → ${p.role}</strong>
    <small>${p.dead?'밤에 사망':atDawn?'생존':'투표 → '+esc(p.vote)}</small>
    ${memos.notes[p.id]?`<small class="resultMemo">내 메모 · ${esc(memos.notes[p.id])}</small>`:''}</div>
    ${atDawn?'':`<em>${counts[p.id]??0}표</em>`}</div>`).join('')}</div>
  ${nightHistory()}<div class="actions">${action('close','닫기')}</div>`
 $('guide').showModal()
 $('guide').scrollTop=0
}
function drawBoard(){
 const flipped=openSelf&&!$('board').querySelector('.you .portrait')
 const {phase}=state
 const views={'대기':waiting,'밤':nightBoard,'토론':daytime,'투표':daytime,'결과':results}
 $('board').innerHTML=views[phase]()
 if(flipped)$('board').querySelector('.you .portrait')?.classList.add('opening')
 for(const field of $('board').querySelectorAll('[data-memo]'))field.value=memos.notes[field.dataset.memo]||''
}


function progress(){
 const {phase,left,round}=state, duration=state.turn?.seconds??durations[phase]
 $('round').textContent=(round+Number(phase==='대기'))+'라운드'
 $('steps').innerHTML=phases.map((name,i)=>`<span class="${name===phase?'active':i<phases.indexOf(phase)?'past':''}">${icon(symbols[i])}${name}</span>`).join('')
 $('time').textContent=duration?Math.floor(left/60)+':'+String(left%60).padStart(2,'0'):phase==='결과'?'종료':'준비 중'
 $('progress').classList.toggle('urgent',!!duration&&left<=10)
 $('bar').style.width=duration?100*left/duration+'%':'0'
}
let feed='all',lastMessage=0
const feedTabs=[...$('chatTabs').querySelectorAll('[role=tab]')]
function selectFeed(next){
 feed=next
 chatLog(true)
}
$('chatTabs').onclick=e=>{
 const tab=e.target.closest('[data-feed]')
 if(tab)selectFeed(tab.dataset.feed)
}
$('chatTabs').onkeydown=e=>{
 if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return
 e.preventDefault()
 const n=feedTabs.length,i=feedTabs.indexOf(e.target)
 const tab=feedTabs[e.key==='Home'?0:e.key==='End'?n-1:(i+(e.key==='ArrowLeft'?-1:1)+n)%n]
 selectFeed(tab.dataset.feed)
 tab.focus()
}
function chatLog(switched=false){
 const {phase,chat}=state, log=$('log'),war=state.game==='voyage'
 const spectating=my.dead&&phase!=='결과'
 const history=war?state.log:[]
 const key=JSON.stringify([phase,chat,history,spectating,feed])
 if(lastChat===key&&!switched)return
 const bottom=switched||!lastChat||log.scrollHeight-log.scrollTop-log.clientHeight<60
 lastChat=key
 if(war){
  const latest=chat.at(-1)
  const newMessage=latest&&latest.seq!==lastMessage&&latest.id!==my.id
  if(newMessage){
   if(!document.body.classList.contains('showChat'))$('quickChat').classList.add('unread')
   if(feed==='history')$('chatTabs').classList.add('unread')
  }
  lastMessage=latest?.seq||0
  if(feed!=='history')$('chatTabs').classList.remove('unread')
  for(const tab of feedTabs){
   const active=tab.dataset.feed===feed
   tab.setAttribute('aria-selected',String(active))
   tab.tabIndex=active?0:-1
  }
 }
 const locked=phase==='밤'
 $('chat').hidden=war&&feed==='history'
 for(const el of $('chat').elements)el.disabled=locked||spectating
 $('chat')[0].placeholder=spectating?'사망자는 관전 중입니다':locked?'토론부터 대화할 수 있어요':'메시지 입력'
 const rows=war&&feed!=='talk'?history.slice().reverse().map(event=>({
  seq:event.seq,entry:event.msg??event,turn:event.turn
 })):[]
 if(!war||feed!=='history')rows.push(...chat)
 if(war&&feed==='all')rows.sort((a,b)=>a.seq-b.seq)
 const empty=war&&feed==='history'?'아직 게임 기록이 없습니다.':'아직 대화가 없습니다.'
 log.innerHTML=locked||!rows.length?`<div class="empty">${icon(locked?'moon':'talk')}${locked?'밤에는 조용히 행동하세요.':empty}</div>`:
  rows.map(m=>{
   if(m.entry)return `<div class="logEntry"><small>${m.turn?m.turn+'턴':'배치'}</small><span>${esc(m.entry)}</span></div>`
   const own=m.id?m.id===my.id:m.name===my.name
   const color=m.color??state.players.findIndex(p=>p.name===m.name)
   return `<div class="message ${own?'own':''}" data-color="${color}"><b>${esc(m.name)}${own?' (나)':''}</b><span>${esc(m.msg)}</span></div>`
  }).join('')
 if(bottom)log.scrollTop=log.scrollHeight
}
function render(d){
 const changed=d.phase!==state.phase||d.round!==state.round||d.id!==state.id
 const turnChanged=d.turn&&d.turn.step!==state.turn?.step
 // 연속으로 배치하는 경우도 각 차례에 한 번만 알린다.
 if(d.game==='voyage'&&d.current===d.id&&(d.phase==='배치'||d.phase==='항해')&&
    (changed||d.turnNo!==state.turnNo))playTurnChime()
 if(d.id!==state.id){
  feed='all'
  lastMessage=0
  $('chatTabs').classList.remove('unread')
 }
 if(state.key&&!d.key)club.setRoom('')
 state=d
 syncMusic()
 if(d.game!=='voyage')voyage.reset()
 document.body.dataset.game=d.game||''
 if(changed)club.header(d)
 $('progress').hidden=d.game==='voyage'||cardTableGame.handles(d.game)
 document.body.classList.toggle('playing',!!d.key)
 $('room').hidden=!d.key
 $('login').hidden=!!d.key
 if(changed||turnChanged){
  openSelf=false
  clearTimeout(eventTimer)
  $('event').close()
  $('ballot').close()
  lastBoard=lastChat=''
  targets=[];path=vote=null;skip=false
  $('notice').textContent=''
  if(d.phase==='밤'||!d.key||d.phase==='대기')$('chat')[0].value=''
  if(d.key){
   $('guide').close()
   window.scrollTo(0,0)
  }
 }
 if(d.key){
  syncMemos(d)
  my=person(d.id)
 }
 syncNotePanel(d)
 if(!d.key){
  sessionStorage.removeItem('playerToken')
  sessionStorage.removeItem('playerMemos')
  memos=null
  club.home(d)
  return
 }
 sessionStorage.playerToken=d.key
 if(d.game==='voyage'||cardTableGame.handles(d.game)){
  document.body.dataset.phase=d.phase
  if(d.game==='voyage')voyage.render(d,changed)
  else cardTableGame.render(d)
  chatLog()
  return
 }
 if(changed){
  document.body.dataset.phase=d.phase
  document.title=d.phase+' · 늑대의 흔적'
  if(d.phase!=='대기'&&!(d.turn?.step>0))announce()
 }
 if(turnChanged&&d.turn.step>0){
  document.title=(d.turn.mine?'내 차례 · ':'')+d.turn.steps[d.turn.step]+' 차례 · 늑대의 흔적'
  if(musicOn&&audio?.state==='running')tone(440,audio.currentTime,1.1,.28,.025)
 }
 progress()
 if($('ballot').open){
  if(d.vote||my.dead)$('ballot').close()
  else updateBallot()
 }
 const sig=JSON.stringify({...d,left:0,chat:[]})
 // 같은 단계의 상태 갱신으로 한글 조합이나 커서 위치가 끊기지 않게 한다.
 if(sig!==lastBoard&&(changed||turnChanged||!document.activeElement?.matches('#board .memo'))){
  drawBoard()
  lastBoard=sig
 }
 chatLog()
}
let polling=false,submitting=false,revision=0
const queuedOffers=[]
async function send(a,v,room=club.room){
 if(a==='offer'&&submitting&&queuedOffers.length<20){queuedOffers.push(v);return}
 if(submitting||(!a&&polling))return
 if(a){submitting=true;revision++}else polling=true
 const current=revision
 try{
  const response=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({a,v,room,n:state.turnNo,key:sessionStorage.playerToken,r:state.round,s:state.phase,turn:state.turn?.steps[state.turn.step]}),signal:AbortSignal.timeout(4000)})
  const d=await response.json()
  if(current!==revision)return
  if(a||$('notice').dataset.network)$('notice').textContent=d.error||''
  delete $('notice').dataset.network
  if(!d.error){
   if(a==='peek')openSelf=true
   if(a==='ready')openSelf=false
   render(d)
   if(a==='chat'&&$('chat')[0].value===v)$('chat')[0].value=''
  }
 }catch(error){
  if(current===revision){
   console.error(error)
   $('notice').dataset.network='1'
   $('notice').textContent='연결 재시도 중…'
  }
 }finally{
  if(a){
   submitting=false
   const next=queuedOffers.shift()
   if(next&&state.trade?.id===next.id)send('offer',next)
   else queuedOffers.length=0
  }else polling=false
 }
}
$('chat').onsubmit=e=>{e.preventDefault();send('chat',$('chat')[0].value)}
document.addEventListener('click',e=>{
 const btn=e.target.closest('button[data-a]')
 if(!btn)return
 const {a,v}=btn.dataset
 switch(a){
  case 'details':return resultDetails()
  case 'diary':return privateCards()
  case 'self':openSelf=!openSelf;break
  case 'hunt':return send('hunt',!state.hunt)
  case 'role':return guide(v)
  case 'rules':return guide()
  case 'close':return $('guide').close()
  case 'dismiss':return $('event').close()
  case 'skip':skip=!skip;targets=[];break
  case 'place':path=path===Number(v)?null:Number(v);break
  case 'target':
   skip=false
   if(targets.includes(v))targets=targets.filter(id=>id!==v)
   else if(currentJob()==='예언자'){
    // 참가자와 중앙을 오가면 기존 선택을 해제한다.
    targets=spare(v)?[...targets.filter(spare),v].slice(-2):[v]
   }else if(currentJob()==='말썽쟁이'){
    if(spare(v))targets=targets.filter(id=>!spare(id))
    targets=[...targets,v].slice(-2)
   }else targets=[v]
   break
  case 'ballot':return openBallot()
  case 'review':return $('ballot').close()
  case 'pick':
   if(state.phase!=='투표'||my.dead||state.vote)return
   vote=vote===v?null:v
   if(!$('ballot').open)openBallot()
   else updateBallot()
   return
  case 'reset':
   if(state.phase!=='결과'&&!confirm('진행 중인 게임을 중단하고 전원이 대기실로 돌아갈까요?'))return
   return send(a)
  case 'path':return send(a,{path:path??Math.floor(Math.random()*places.length)})
  case 'ability':return send(a,skip?[]:targets)
  case 'vote':if(vote&&!state.vote)return send(a,vote);return
  default:return send(a)
 }
 drawBoard()
 document.querySelector(`#board [data-a="${a}"]${v?'[data-v="'+v+'"]':''}`)?.focus({preventScroll:true})
})
send()
setInterval(()=>send(),650)
