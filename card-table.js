const cardTableGame=(()=>{
 const handles=game=>game==='snake'||game==='bid'
 const names={snake:'무지개 뱀',bid:'눈치게임'}
 const ink=['#ffd147','#48da8b','#be8bff','#ff7063','#62bcff','url(#prism)']
 const marks=['✦','♧','◆','♥','●','✧']
 const figures={head:'머리',body:'몸통',tail:'꼬리'}
 const flags=['#ffba79','#80caff','#73e5bd','#ff95ac','#ceadff']
 const signed=n=>n>0?'+'+n:n<0?'−'+Math.abs(n):'0'
 const btn=(a,label,v='',style='subtle',disable=false)=>`<button type="button" class="${style}" data-club="${a}" data-value="${v}" ${disable?'disabled':''}>${label}</button>`
 const pic=kind=>`<span class="print ${kind}" aria-hidden="true"></span>`
 const clan=()=>state.game==='snake'
 let signature='',selection=null,scope='',focusRow=-1
 function defs(){
  return `<svg class="inkDefs" aria-hidden="true"><defs>
   <linearGradient id="prism" x2="0" y2="1">
    ${[3,0,1,4,2].map((c,i)=>`<stop offset="${i/4}" stop-color="${ink[c]}"/>`).join('')}
   </linearGradient>
   <linearGradient id="enamel" x2="0" y2="1">
    <stop stop-color="#fff" stop-opacity=".18"/><stop offset=".24" stop-color="#fff" stop-opacity=".45"/>
    <stop offset=".44" stop-color="#fff" stop-opacity="0"/><stop offset=".8" stop-color="#041523" stop-opacity=".3"/>
    <stop offset="1" stop-color="#051420" stop-opacity=".65"/>
   </linearGradient>
   <linearGradient id="jade" x2=".8" y2="1"><stop stop-color="#22504a"/><stop offset=".44" stop-color="#0f302f"/><stop offset="1" stop-color="#081a23"/></linearGradient>
   <pattern id="scales" patternUnits="userSpaceOnUse" width="12" height="12">
    <path d="M0 0Q6 1 6 6Q6 11 0 12M6 -6Q12 -5 12 0Q12 5 6 6Q12 7 12 12" stroke="#162322" stroke-opacity=".32" stroke-width="1.2" fill="none"/>
   </pattern>
  </defs></svg>`
 }
 function cardName(c){
  return [c.a,c.b].filter(n=>n!==null).map(n=>state.colors[n]||'무지개').join('·')+' '+figures[c.kind]
 }
 function segment(c,index,added){
  const {a,b,kind}=c,primary=a??b
  const body=kind==='body',head=kind==='head'
  // 카드 양 끝의 높이와 접선을 맞춰 어느 방향으로 붙여도 곡선이 이어진다.
  const bend=(c.id%2?1:-1)*(9+c.id%4)
  const wave=(y,k)=>`C10 ${y} 12 ${y+k} 23 ${y+k} C34 ${y+k} 36 ${y} 46 ${y} C56 ${y} 58 ${y-k} 69 ${y-k} C80 ${y-k} 82 ${y} 94 ${y}`
  const path=body?`M-2 29${wave(29,bend)}V59 C82 59 80 ${59-bend} 69 ${59-bend} C58 ${59-bend} 56 59 46 59 C36 59 34 ${59+bend} 23 ${59+bend} C12 ${59+bend} 10 59 -2 59Z`:
   head?'M95 29C75 29 74 44 60 29C39 5 5 27 14 52Q23 72 50 62C73 77 76 59 95 59Z':
   'M-2 29C22 29 27 62 52 54C78 45 64 18 49 29Q41 35 47 41C28 31 52 11 69 23C98 43 72 78 44 74C23 72 14 59 -2 59Z'
  const shape=`<path d="${path}"/>`
  const paint=body?`<g fill="${ink[a]}">${shape}</g>
   <path d="M46 29C56 29 58 ${29-bend} 69 ${29-bend} C80 ${29-bend} 82 29 94 29V59C82 59 80 ${59-bend} 69 ${59-bend} C58 ${59-bend} 56 59 46 59Q55 44 46 29Z" fill="${ink[b]}"/>
   <path d="M44 29Q53 44 44 59M48 29Q57 44 48 59" fill="none" stroke="#ffdf91" stroke-width="1.6"/>`:`<g fill="${ink[primary]}">${shape}</g>`
  const text=(x,y,v,color,size)=>`<text x="${x}" y="${y}" text-anchor="middle" fill="${color}" stroke="none" font-size="${size}" font-weight="800">${v}</text>`
  return `<svg x="${index*92}" width="92" height="106" viewBox="0 0 92 106" overflow="hidden">
   <rect x="1" y="1" width="90" height="104" rx="9" fill="url(#jade)" stroke="${added?'#fcffad':'#e4bc72'}" stroke-width="${added?4:2}"/>
   <path d="M6 18V6H18M74 6H86V18M6 88V100H18M74 100H86V88" stroke="#d5af6c" fill="none"/>
   ${text(46,16,figures[kind],'#eed9a6',12)}
   <g transform="${head&&b===null||kind==='tail'&&a===null?'translate(92 0) scale(-1 1)':''}">
    ${head?'<path d="M20 54L7 60 3 59M7 60L6 65" stroke="#fd7280" stroke-width="3" fill="none"/>':''}
    <g stroke="#231822" stroke-width="5" fill="none">${shape}</g>
    ${paint}<g fill="url(#scales)">${shape}</g><g fill="url(#enamel)">${shape}</g>
    ${head?`<circle cx="47" cy="37" r="11" fill="#ffe69d"/><circle cx="45" cy="37" r="8.7" fill="#080f18"/><circle cx="42" cy="34" r="3.2" fill="white"/><circle cx="22" cy="46" r="2" fill="#4b3440"/><path d="M16 53Q28 60 39 52" stroke="#31221d" stroke-width="2.2" fill="none"/>`:''}
    ${body?`<path d="M-2 34${wave(34,bend)}" fill="none" stroke="#fff" stroke-opacity=".32" stroke-width="2.6"/>`+
     text(23,50+bend,marks[a],'#101e29',18)+text(69,50-bend,marks[b],'#101e29',18):text(head?80:14,51,marks[primary],'#11222a',17)}
   </g>
   ${body?text(24,89,state.colors[a],ink[a],15)+text(68,89,state.colors[b],ink[b],15):text(46,91,state.colors[primary]||'무지개',primary===5?'#fff5cb':ink[primary],16)}
  </svg>`
 }
 function strip(line,highlight){
  return `<svg class="serpent" role="img" aria-label="${line.map(cardName).join(' / ')}" viewBox="0 0 ${92*line.length} 106" style="aspect-ratio:${92*line.length}/106">
   ${line.map((c,i)=>segment(c,i,c.id===highlight)).join('')}</svg>`
 }
 function seat(p,i){
  const lobby=state.phase==='대기',done=state.phase==='결과'
  const tag=p.bot?'가상':p.offline?'자리 비움':p===my?'나':p.host?'방장':''
  const status=lobby?(p.host?'방장':p.bot?'가상 플레이어':'참가자'):clan()?
   (p.waiting?'진행 중 · ':'')+p.won.length+'마리':done?p.won.length+'장 획득':
   state.phase==='공개'?'공개 '+state.history.at(-1).bids[i]:p.submitted?'제출 완료':'선택 중'
  return `<li class="seatLine ${p.waiting&&clan()||state.winners.includes(p.id)?'turnSeat':''}" style="--flag:${flags[p.color]}">
   <i>${state.winners.includes(p.id)?icon('crown'):String(i+1).padStart(2,'0')}</i>
   <div><b title="${esc(p.name).replaceAll('"','&quot;')}">${esc(p.name)}</b>${tag&&(!lobby||p===my)?`<em>${tag}</em>`:''}<small>${status}</small></div>
   ${lobby?(state.host&&p.bot?btn('removeBot','빼기',p.id):''):`<strong>${p.score}점</strong>`}
   ${p.waiting&&p.offline&&state.host?btn('auto','이번 차례 대행',p.id):''}</li>`
 }
 function roster(){
  const d=state,lobby=d.phase==='대기',ended=d.phase==='결과'
  return `<aside class="panel gameSeats">
   <h2>${icon('people')} ${lobby?'참가자':'점수판'}<small>${d.players.length} / 5명</small></h2>
   <ol>${d.players.map(seat).join('')}</ol>
   ${lobby&&d.host?btn('addBot','＋ 가상 상대 추가','','subtle',d.players.length===5):''}
   <div class="seatBottom">
    ${lobby?btn('leave','나가기'):btn('history',icon('book')+(clan()?' 모은 뱀':' 공개 기록'))}
    ${!lobby&&d.host?action('reset',ended?'대기실로 돌아가기':'게임 중단',false,ended?'gold':'stop'):''}
   </div>
  </aside>`
 }
 function lobby(){
  const d=state,has=d.players.length>=2&&!d.players.some(p=>p.offline)
  return `<section class="panel tableFelt welcome">${pic(d.game)}
   <div><small>${clan()?'색 맞추기 · 50장':'동시 공개 · 15라운드'}</small>
    <h1>${names[d.game]}</h1>
    <p>${clan()?'같은 색끼리 이으세요. 머리부터 꼬리까지 뱀 한 마리를 완성하면 그 줄이 전부 내 점수가 됩니다.':'모두 한 장씩 뒤집어 내세요. 양수는 가장 높은 수, 음수는 가장 낮은 수가 가져갑니다. 동점이면 다음 점수까지 한 번에!'}</p>
    ${d.host?btn('start','게임 시작 '+icon('arrow'),'','gold',!has):'<strong>방장의 시작을 기다리는 중</strong>'}
    <small>${!has&&d.host?'친구를 초대하거나 가상 상대를 추가하세요.':d.players.length+'명 참가 · 최대 5명'}</small>
   </div></section>`
 }
 function history(){
  const d=state
  const rows=clan()?d.players.map(p=>`<section><h3>${esc(p.name)} · ${p.score}장</h3>
    ${p.won.map(line=>`<div class="earned">${strip(line)}<b>${line.length}장</b></div>`).join('')||'<small>아직 완성한 뱀이 없습니다.</small>'}</section>`).join(''):
    d.history.slice().reverse().map(row=>`<section><h3>${row.turn}라운드 · ${outcome(row)}</h3>
     <small>${row.pot.map(signed).join('  ')}점</small>
     <p>${row.bids.map((n,i)=>esc(d.players[i].name)+' <strong>'+n+'</strong>').join('　')}</p></section>`).join('')||'<p>아직 공개된 숫자가 없습니다.</p>'
  $('guideBody').innerHTML=`<h2 id="guideTitle">${clan()?'모은 뱀':'공개 기록'}</h2><div class="roundArchive">${rows}</div>`
  $('guide').showModal()
  $('guide').scrollTop=0
 }
 function outcome(row){
  if(row.winner>=0)return esc(state.players[row.winner].name)+' '+signed(row.points)+'점 획득'
  const reason=row.points===0?'합계 0점':'동점'
  return reason+(row.turn===15?' · 획득 없음':' · 다음으로 이월')
 }
 function journal(){
  const d=state
  let title,detail
  if(d.phase==='대기'){
   title='게임 요약'
   detail=clan()?'<p>머리 11장 · 몸통 28장 · 꼬리 11장</p><small>무지개 머리와 꼬리는 모든 색에 연결됩니다.</small>':'<p>내 숫자 1~15 · 매번 한 장씩 사용</p><small>점수 카드 +1~+10, −1~−5</small>'
  }else if(clan()){
   const m=d.last
   title=m?'최근 연결':'시작 안내'
   detail=m?`<b>${esc(m.name)} · ${m.complete?m.line.length+'장 획득':m.line.length+'장 연결 중'}</b>
     ${strip(m.line,m.card.id)}`:'<p>가운데 카드를 누르면 차례가 시작돼요.</p>'
  }else{
   title='최근 공개'
   detail=d.history.slice(-3).reverse().map(row=>`<div class="bidLog"><small>${row.turn}R</small><b>${outcome(row)}</b></div>`).join('')||'<p>모두 카드를 내면 숫자가 공개됩니다.</p>'
  }
  return `<aside class="panel gameRecord"><h2>${icon('book')} ${title}</h2>${detail}</aside>`
 }
 function editBoard(d){
  const {lines,held,targets,issue,canUndo}=d.draft
  const finished=lines.find(line=>line[0].a===null&&line.at(-1).b===null)
  const rows=lines.map((line,i)=>{
   const end=side=>`<button class="snap" data-club="drop" data-value="${2*i+side}"
    aria-label="${i+1}번 줄 ${side?'오른쪽':'왼쪽'}에 연결" ${targets[i]?.[side]?'':'disabled'}>＋</button>`
   const ready=line[0].a===null&&line.at(-1).b===null
   return `<div class="editRow ${ready?'isWhole':''}">
    ${held?end(0):`<button class="liftRow" data-club="pickRow" data-value="${line[0].id}" aria-label="${i+1}번 줄 통째로 옮기기">${i+1}줄</button>`}
    <div class="editCards">${line.map(c=>`<button data-club="pickCard" data-value="${c.id}" aria-label="${cardName(c)} 옮기기" ${held?'disabled':''}>${strip([c],d.drawn.id)}</button>`).join('')}</div>
    ${held?end(1):`<b>${ready?'완성':line.length+'장'}</b>`}
   </div>`
  }).join('')
  return `<section class="panel tableFelt editBoard">
   <div class="editTools">
    <h2>몸통 재배치</h2>
    ${btn('undo',held?'선택 취소':'되돌리기','','subtle',!canUndo)}
    ${btn('cancelEdit','편집 취소')}
   </div>
   <p>${held?'빛나는 ＋를 누르면 맞는 방향으로 이어져요.':'옮길 카드를 누르세요. 줄 번호를 누르면 한 줄씩 옮겨요.'}</p>
   <div class="fields editLines">${rows||'<small>아래에서 따로 놓기를 선택하세요.</small>'}</div>
   <div class="editFoot">${held?`
     <div class="heldStrip">${strip(held,d.drawn.id)}</div>
     ${btn('flip','뒤집기')}${btn('drop','따로 놓기',-1,'gold')}`:`
     <strong>${issue||(finished?finished.length+'장 완성 · 계속 수정할 수 있어요.':'금색 테두리는 이번에 뽑은 카드예요.')}</strong>
     ${btn('finishEdit',finished?finished.length+'장 가져가기':'배치 확정','','gold',!!issue)}`}
   </div>
  </section>`
 }
 function snakeBoard(){
  const d=state,active=d.current===my.id,draw=d.phase==='뽑기',move=d.choices[selection]
  if(d.draft)return editBoard(d)
  const actor=active?'내 차례':esc(person(d.current).name)+' 차례'
  const instruction=draw?(active?'카드 더미를 눌러 한 장을 뒤집으세요.':'카드를 뒤집고 있어요.'):
   !active?'어디에 이을지 고르고 있어요.':!move.from.length?'이어 붙일 곳이 없어 새 줄을 시작합니다.':
   d.choices.some(m=>m.from.length===2)?'두 줄을 차례로 누르면 한 번에 이을 수 있어요.':
   '빛나는 줄을 눌러 연결할 위치를 고르세요.'
  const count=d.table.length,cols=count>8?3:count>3?2:1
  const rows=d.table.map((line,i)=>{
   const possible=d.choices.some(m=>m.from.includes(i))
   const on=move?.from.includes(i)
   return `<button class="track ${possible?'canJoin':''} ${on?'linked':''}" data-club="line" data-value="${i}"
    aria-label="${i+1}번 줄 ${line.map(cardName).join(' ')}" aria-pressed="${!!on}" ${possible?'':'disabled'}>
    <span>${i+1}</span>${strip(line)}<b>${line.length}장</b></button>`
  }).join('')
  const links=move?.from.map(i=>(i+1)+'번').join(' + ')
  return `<section class="panel tableFelt snakeBoard">
    <div class="deckArea">
     <button class="cardStack" data-club="draw" aria-label="뱀 카드 뒤집기" ${draw&&active?'':'disabled'}>
      ${pic('snake')}<b>${d.remaining}장</b></button>
     ${d.drawn?`<div class="turned">${strip([d.drawn])}</div>`:''}
     <div class="deckInfo"><h2>${actor}</h2><p>${instruction}</p>
      ${draw&&active?btn('draw','한 장 뒤집기','','gold'):d.drawn?`<strong>${cardName(d.drawn)}</strong>`:''}</div>
    </div>
    <div class="fields ${count>8?'many':''}" style="--columns:${cols};--rows:${Math.max(1,Math.ceil(count/cols))}">
     ${rows||'<div class="emptyField">✦ 뱀을 이어 놓는 자리 ✦</div>'}
    </div>
    ${move?`<div class="snakePreview">
      <div class="previewInfo"><b>${links||'새 줄'} ${move.complete?'· 완성!':'· 미리보기'}</b>
       ${d.choices.length>1?`<div>${btn('prev','‹')}<small>${selection+1} / ${d.choices.length}</small>${btn('more','›')}</div>`:''}
      </div>
      ${strip(move.line,d.drawn.id)}
      <div class="placeActions">
       ${'draft' in d&&d.table.length?btn('edit','몸통 재배치',selection):''}
       ${btn('place',move.complete?move.line.length+'장 가져가기':move.from.length?'연결 확정':'새 줄 놓기',selection,'gold')}
      </div>
     </div>`:`<div class="snakeHint">${d.last?.complete?`<strong>${esc(d.last.name)} 님이 뱀을 완성해 ${d.last.line.length}장을 가져갔어요!</strong>`:'머리 한 장 · 몸통 한 장 이상 · 꼬리 한 장'}</div>`}
  </section>`
 }
 function number(n){
  return `<span class="rankFace"><i>${n}</i><b>${n}</b><i>${n}</i></span>`
 }
 function prize(n){
  return `<div class="prize ${n<0?'minus':''}">${pic(n<0?'moonPrint':'sunPrint')}<b>${signed(n)}</b></div>`
 }
 const pickMessage=()=>selection?'숫자 '+selection+' 선택':'이번에 낼 숫자를 고르세요.'
 const submitLabel=()=>selection?selection+' 내기':'카드 내기'
 function bidBoard(){
  const d=state,reveal=d.phase==='공개',row=d.history.at(-1)
  const total=d.pot.reduce((a,b)=>a+b,0)
  const seats=d.players.map((p,i)=>{
   const v=reveal?row.bids[i]:p===my?d.mine:null,win=reveal&&row.winner===i
   return `<div class="bidSeat ${win?'bidWinner':''}" style="--flag:${flags[p.color]}">
    <div class="playSlot">${v?number(v):p.submitted?pic('bid'):'<span>···</span>'}</div>
    <b>${esc(p.name)}${p===my?' (나)':''}</b></div>`
  }).join('')
  const hand=ranksHTML(d.hand,d.mine!==null||reveal)
  const actionText=reveal?outcome(row):d.mine?'다른 참가자의 선택을 기다려요.':pickMessage()
  return `<section class="panel tableFelt bidBoard">
    <div class="stake">
     <div class="prizes" style="--stack:${Math.min(d.pot.length,4)}">${d.pot.slice(-4).map(prize).join('')}</div>
     <div class="betInfo">
      <small>${d.pot.length>1?'묻고 더블로 · '+d.pot.length+'장 합산':'이번 점수'}</small>
      <strong class="${total<0?'debt':''}">${signed(total)}<em>점</em></strong>
      <b>${total>0?'가장 높은 숫자가 획득':total<0?'가장 낮은 숫자가 획득':d.remaining?'0점 · 이번 점수는 이월':'0점 · 획득 없음'}</b>
      ${d.pot.length>1?`<small class="addition">${d.pot.map(signed).join(' ')}</small>`:''}
     </div>
    </div>
    <div class="bidSeats ${reveal?'revealedBids':''}">${seats}</div>
    <div class="bidAction"><strong role="status">${actionText}</strong>
     ${reveal?btn('next',my.ready?'대기 중':d.remaining?'다음 라운드':'결과 보기','','gold',my.ready)+`<small id="revealTime">${d.left}초</small>`:
      btn('bid',d.mine?'제출 완료':submitLabel(),selection,'gold',!!d.mine||!selection)}</div>
    <div class="myNumbers" role="group" aria-label="내 숫자 카드 ${d.hand.length}장">${hand}</div>
   </section>`
 }
 function ranksHTML(hand,locked){
  if(!hand.length)return '<small class="emptyHand">숫자 카드를 모두 냈어요.</small>'
  // 좁은 화면에서는 두 부채로 나눠 카드 모서리와 터치 영역을 확보한다.
  const split=hand.length>8?Math.ceil(hand.length/2):hand.length
  function arc(cards,offset){
   if(!cards.length)return ''
   const buttons=cards.map((n,i)=>{
    const pos=offset+i-(hand.length-1)/2,compact=i-(cards.length-1)/2
    return `<button class="numPick" aria-label="숫자 ${n}" data-club="number" data-value="${n}"
     style="--pos:${pos};--compact:${compact}" aria-pressed="${selection===n&&!locked}" ${locked?'disabled':''}>
     <span class="handFace" aria-hidden="true"><b>${n}</b></span></button>`
   }).join('')
   return `<div class="fanArc" style="--rowGaps:${Math.max(1,cards.length-1)}">${buttons}</div>`
  }
  return `<div class="numberFan ${split<hand.length?'twoArcs':''}" style="--gaps:${Math.max(1,hand.length-1)}">
   ${arc(hand.slice(0,split),0)}${arc(hand.slice(split),split)}</div>`
 }
 function finish(){
  const d=state,win=d.winners.map(id=>esc(person(id).name)).join(' · ')
  const result=d.players.slice().sort((a,b)=>b.score-a.score).map(p=>`<div class="resultLine"><b>${esc(p.name)}</b>
   <span>${clan()?p.won.length+'마리':p.won.map(signed).join(' ')||'획득 없음'}</span><strong>${p.score}점</strong></div>`).join('')
  return `<section class="panel tableFelt awards"><div>${icon('crown')}<small>${d.winners.length>1?'공동 승리':'최종 승리'}</small><h2>${win}</h2></div>
   <div>${result}</div>
   <small>${clan()?'총 50장 중 미완성 '+d.table.flat().length+'장 제외':'마지막 공개 · '+outcome(d.history.at(-1))}</small>
   ${d.host&&d.players.every(p=>!p.offline)?btn('start','다시 하기','','gold'):btn('leave','나가기')}</section>`
 }
 function render(d){
  const key=[d.id,d.round,d.turnNo,d.phase].join('/')
  const sig=JSON.stringify({...d,chat:[],left:0})
  if(sig===signature){
   if($('revealTime'))$('revealTime').textContent=d.left+'초'
   return
  }
  const changed=scope!==key
  if(changed){
   scope=key;focusRow=-1
   selection=d.choices?.length?0:null
  }
  signature=sig
  document.title=names[d.game]+' · '+(my.waiting?'내 차례':d.phase)
  const lobbyOpen=d.phase==='대기',ended=d.phase==='결과',max=clan()?50:15
  const title=lobbyOpen?'대기실':ended?'최종 결과':clan()?d.turnNo+'번째 차례':d.turnNo+'라운드'
  const status=lobbyOpen?'친구 초대 · 가상 상대 추가':ended?'게임 종료':clan()?
   esc(person(d.current).name)+' · '+d.phase:d.phase==='선택'?'제출 '+d.players.filter(p=>p.submitted).length+' / '+d.players.length+'명':'동시 공개'
  const scroll=document.querySelector(d.draft?'.editLines':'.fields:not(.editLines)')?.scrollTop
  const focusedRank=!changed&&document.activeElement?.matches('.numPick:focus-visible')?document.activeElement.dataset.value:null
  $('board').innerHTML=`${clan()?defs():''}<div class="panel cardProgress">
    <b>${title}</b><div>${status}</div><strong>${lobbyOpen?max+'장':d.remaining+'장 남음'}</strong>
    <i style="width:${lobbyOpen?0:100*(max-d.remaining)/max}%"></i></div>
    ${roster()}${lobbyOpen?lobby():ended?finish():clan()?snakeBoard():bidBoard()}${journal()}`
  if(changed)document.querySelector('.tableFelt')?.classList.add('deal')
  if(focusedRank)document.querySelector(`.numPick[data-value="${focusedRank}"]`)?.focus({preventScroll:true})
  const fields=document.querySelector('.fields')
  if(fields&&scroll)fields.scrollTop=scroll
 }
 document.addEventListener('click',e=>{
  const b=e.target.closest('button[data-club]')
  if(!b||b.disabled||!handles(state.game))return
  const {club:a,value:v}=b.dataset,n=Number(v)
  if(a==='history')return history()
  if(a==='number'){
   selection=selection===n?null:n
   for(const card of document.querySelectorAll('.numPick'))card.setAttribute('aria-pressed',Number(card.dataset.value)===selection)
   const submit=document.querySelector('.bidAction button')
   submit.disabled=!selection
   submit.dataset.value=selection??''
   submit.textContent=submitLabel()
   document.querySelector('.bidAction strong').textContent=pickMessage()
   const board=b.closest('.bidBoard')
   if(board.clientHeight<=window.innerHeight&&board.getBoundingClientRect().top<0){
    board.scrollIntoView({block:'nearest'})
   }
   return
  }
  else if(a==='line'){
   const list=state.choices
   const both=list.findIndex(m=>m.from.includes(n)&&m.from.includes(focusRow)&&n!==focusRow)
   const indices=list.map((m,i)=>m.from.includes(n)?i:-1).filter(i=>i>=0)
   selection=both>=0?both:indices[(indices.indexOf(selection)+1)%indices.length]
   focusRow=n
  }else if(a==='prev'||a==='more'){
   const size=state.choices.length
   selection=(selection+(a==='more'?1:-1)+size)%size
   focusRow=-1
  }else return send(a,['bid','place','edit','pickCard','pickRow','drop'].includes(a)?n:v)
  signature=''
  render(state)
  document.querySelector(`[data-club="${a}"][data-value="${v}"]`)?.focus({preventScroll:true})
 })
 return {handles,render}
})()
