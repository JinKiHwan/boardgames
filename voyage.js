const voyage=(()=>{
const goods=['벼','강철','나무','직물']
const colors=['#ff7665','#60d8ff','#ffd269','#c49bff','#75ec95','#ff9fe3']
const symbol=[
 '<g stroke="#874813" stroke-width="2" fill="#ffdf65"><path d="M20 38V14M10 38L6 17M30 38l4-21"/><path d="M20 22Q9 22 11 12Q19 12 20 22Q21 12 29 12Q31 22 20 22M20 32Q9 32 11 22Q19 22 20 32Q21 22 29 22Q31 32 20 32M20 16Q12 9 20 2Q28 9 20 16M8 27Q-1 22 4 12Q12 18 8 27M32 27Q41 22 36 12Q28 18 32 27"/></g>',
 '<g stroke="#233653" stroke-width="1.5"><path fill="#e8f7ff" d="m2 26 19-8 16 1 1 10-20 9-17-2Z"/><path fill="#6586ac" d="m16 29 21-10 1 10-20 9Z"/><path fill="#b4cce3" d="m2 26 14 3 2 9-17-2Z"/><path fill="#eaf8ff" d="m5 14 17-9 12 2 2 10-17 9-16-3Z"/><path fill="#5779a2" d="m17 17 17-10 2 10-17 9Z"/><path fill="#b1cee6" d="m5 14 12 3 2 9-16-3Z"/></g>',
 '<g stroke="#50301c" stroke-width="1.7" fill="#94552b"><path d="M2 23 23 11l9 11-20 14Z"/><path d="M14 25 32 13l7 10-17 14Z"/><path d="M8 13 25 2l9 8-17 14Z"/><g fill="#ffd292"><circle cx="8" cy="29" r="7"/><circle cx="20" cy="30" r="7"/><circle cx="13" cy="18" r="7"/></g><path d="m17 13 12-8M25 28l11-8M6 28l3 2m9-1 3 2m-9-15 2 3"/></g>',
 '<g stroke="#4d2d64" stroke-width="1.6" fill="#b58ad5"><path d="M3 15 27 4l10 8v18L16 39 3 30Z"/><path fill="#edd1fa" d="M3 15 27 4l10 8-21 11Z"/><path fill="#8c5cab" d="M16 23l21-11v18L16 39Z"/><path stroke="#ffd89e" stroke-width="3" d="m10 34 1-15L31 9M16 10l10 8v15"/></g>'
]
const art=i=>`<svg class="goodArt" viewBox="0 0 40 40" aria-hidden="true">${symbol[i]}</svg>`
function town(p){
 const col=p.color%3,row=Math.floor(p.color/3)
 return `<g clip-path="url(#hamletCut)"><svg x="-22" y="-24" width="44" height="44" viewBox="${col*512} ${row*512} 512 512" overflow="hidden">
  <image href="/villages.webp" width="1536" height="1024"/></svg></g>`
}
const emblem=p=>`<svg class="emblem" viewBox="-22 -24 44 44" style="color:${colors[p.color]}">${town(p)}</svg>`
const goodsLine=values=>values.map((n,i)=>n?goods[i]+' '+n+'개':'').filter(Boolean).join(' · ')||'없음'
const cmd=(a,label,disabled=false,v='',style='subtle')=>`<button type="button" class="${style}" data-sea="${a}" data-v="${v}" ${disabled?'disabled':''}>${label}</button>`
const total=a=>a.reduce((s,n)=>s+n,0)
let raidTile=null,victim=null,discardPick=[0,0,0,0],zoom=false
let signature='',site=null,link=null,mode=null,boardKey='',give=null,get=null,historyOpen=false,lastRoll='',lastTrade=''
function showChat(open){
 document.body.classList.toggle('showChat',open)
 $('quickChat').setAttribute('aria-expanded',String(open))
 $('quickChat').classList.remove('unread')
 $('quickChat').querySelector('span').textContent=open?'닫기':'채팅'
 if(open)$('log').scrollTop=$('log').scrollHeight
}
document.getElementById('quickChat').onclick=()=>showChat(!document.body.classList.contains('showChat'))
const ready=()=>state.current===my.id&&state.dice.length&&!state.busy&&!state.discard&&!state.raidPending&&state.phase==='항해'
function players(){
 return `<div class="captains">${state.players.map(p=>`<div class="captain ${state.current===p.id?'active':''}">
  ${emblem(p)}<div><b>${esc(p.name)}${p===my?' (나)':''}</b>
  <small>${p.offline?'연결 끊김':state.phase==='대기'?p.host?'방장':'참가자':state.phase==='배치'?'마을 '+p.villages.length+' · 다리 '+p.bridges.length:p.score+'점 · 자원 '+p.count+'개'}</small></div>
  ${p!==my&&state.phase==='항해'?cmd('invite','교환',!ready()||p.offline,p.id):''}</div>`).join('')}</div>`
}
function waiting(){
 const {max,host,players:ps}=state
 return `<div class="seaBanner"><small>${max===6?'6인 확장':'기본 항로'} · 2~${max}명</small><h2>출항 대기실</h2></div>
  <h3>참가자 명단 · ${ps.length} / ${max}명</h3>${players()}
  <p>${ps.length<2?'한 명 더 입장하면 출항할 수 있습니다.':'마을에서 물자를 얻고 거래와 납품으로 9점을 모으세요.'}</p>
  <div class="actions">${action('leave','나가기',false,'subtle')}${host?action('start','출항하기',ps.length<2||ps.some(p=>p.offline)):'방장의 출항을 기다리는 중'}</div>`
}
function die(n){
 if(!n)return '<span class="diePlace">?</span>'
 const dots=[[4],[0,8],[0,4,8],[0,2,6,8],[0,2,4,6,8],[0,2,3,5,6,8]]
 const faces=['rotateY(0deg)','rotateY(90deg)','rotateX(90deg)','rotateX(-90deg)','rotateY(-90deg)','rotateY(180deg)']
 const end=['none','rotateY(-90deg)','rotateX(-90deg)','rotateX(90deg)','rotateY(90deg)','rotateY(180deg)'][n-1]
 return `<span class="throw" aria-label="주사위 ${n}"><span class="cube" style="transform:${end}">
 ${faces.map((face,i)=>`<span class="dieSide" style="transform:${face} translateZ(calc(var(--size)/2))">${dots[i].map(k=>`<i style="grid-area:${Math.floor(k/3)+1}/${k%3+1}"></i>`).join('')}</span>`).join('')}</span></span>`
}
function animateRoll(d){
 const tray=document.createElement('div')
 tray.className='tossTray'
 tray.innerHTML=`<div class="tossSpace">${d.dice.map(die).join('')}</div>`
 $('board').querySelectorAll('[data-sea]').forEach(button=>button.disabled=true)
 $('board').querySelector('.harvest').textContent='주사위를 굴리는 중…'
 $('board').append(tray)
 const done=[]
 // 각 주사위가 다른 시점에 착지하고, 충돌할 때마다 반동과 회전량이 줄어든다.
 tray.querySelectorAll('.throw').forEach((el,i)=>{
  const cube=el.firstElementChild,dir=i?-1:1
  const settle=cube.style.transform==='none'?'':cube.style.transform
  const frames=[],spin=[],shadows=[]
  const duration=i?1320:1180
  for(let k=0;k<=80;k++){
   const t=k/80,u=1-t
   const [a,b,h]=t<.5?[0,.5,61]:t<.78?[.5,.78,18]:t<.93?[.78,.93,5]:[.93,1,1]
   const q=(t-a)/(b-a),lift=4*h*q*(1-q)
   const x=dir*(-100*u*u+Math.sin(t*Math.PI)*9)
   frames.push({transform:`translate3d(${x}px,${-lift+u*12}px,0) rotateZ(${dir*(u*u*154+6)}deg)`})
   spin.push({transform:`rotateX(${u*u*(i?650:525)}deg) rotateY(${dir*u*u*394}deg) ${settle}`})
   shadows.push({transform:`translateX(${x}px) scale(${1+lift/150})`,opacity:.62-lift/150})
  }
  const shadow=document.createElement('span')
  shadow.className='diceShadow'
  el.before(shadow)
  const opts={duration,fill:'forwards'}
  shadow.animate(shadows,opts)
  el.animate(frames,opts)
  done.push(cube.animate(spin,opts).finished.catch(()=>{}))
 })
 Promise.all(done).then(async()=>{
  if(!tray.isConnected)return
  await tray.animate([{opacity:1},{opacity:0}],{duration:210,delay:230,fill:'forwards'}).finished.catch(()=>{})
  if(!tray.isConnected)return
  tray.remove()
  signature=''
  render(state,false)
 })
}
// 지도 전체에 같은 투영을 적용해 건설 지점과 타일 경계가 정확히 만나도록 한다.
const project=(x,y)=>[x*60,y*29]
const nodeXY=v=>project(v.x,v.y)
const pieceColors=['#fc5036','#0bafff','#ffc017','#a267ff','#36cc61','#ff65af']
function villagePiece(p,chosen){
 return `<g class="model" style="color:${pieceColors[p.color]}">
  <ellipse cx="6" cy="6" rx="24" ry="11" fill="#24180c80"/>
  <ellipse cy="3" rx="22" ry="11" fill="#48260f" stroke="#27170d" stroke-width="2"/>
  <ellipse rx="22" ry="11" fill="currentColor" stroke="${chosen?'#84fffc':'#fff5cc'}" stroke-width="2"/>
  <g stroke="#311b15" stroke-width="1.6" stroke-linejoin="round">
   <path d="M-16-15 -1-27 16-18 16 0 2 7 -16 0Z" fill="currentColor"/>
   <path d="M2-12 16-18V0L2 7Z" fill="#130923" opacity=".38" stroke="none"/>
   <path d="M-16-15 -7-25 2-12V6L-16-1Z" fill="#fff6d6" fill-opacity=".48"/>
   <path d="M-19-14 -8-29 6-35 20-18 3-10 -8-24 -16-12Z" fill="currentColor"/>
   <path d="M-8-29 6-35 20-18 3-10Z" fill="#290d22" fill-opacity=".16"/>
   <path d="M-18-15 -8-29 6-35 M-8-29 3-14" fill="none" stroke="#fff6ce" stroke-width="2.2"/>
   <path d="M-10 1V-9Q-7-13-4-7V4" fill="#46252a"/>
   <path d="M7-9 12-11V-5L7-3Z" fill="#ffeba6"/>
   <path d="M4-35V-47" stroke-width="2.4"/>
   <path d="M4-47 19-44 4-38Z" fill="currentColor"/>
  </g>
 </g>`
}
function seaBoard(g,screen){
 // 각 타일의 외곽 변만 따라 파도와 모래 띠를 잇는다.
 const coast=g.edges.filter(([a,b])=>{
  const A=g.vertices[a].tiles,B=g.vertices[b].tiles
  return A.filter(i=>B.includes(i)).length===1
 }).map(([a,b])=>'M'+screen[a].join(' ')+'L'+screen[b].join(' ')).join('')
 const w=g.width*120
 const hull=`M-119 228 L74 -68 H${w-74} L${w+119} 228 ${w-74} 548 H74Z`
 return `<defs>
   <radialGradient id="tide" r=".62"><stop stop-color="#77f0d7"/><stop offset=".56" stop-color="#22baca"/><stop offset=".83" stop-color="#086893"/><stop offset="1" stop-color="#07395f"/></radialGradient>
   <pattern id="wavelets" width="127" height="83" patternUnits="userSpaceOnUse">
    <path d="M0 20q6 3 12 0t14 0M29 11q6-3 12 0t11 0M20 38q5 2 12 0t7 0M53 29q5 3 11 0M77 7l9 1m6 0 5-1M61 62q11 4 24 0M83 51q9 2 18 0M94 53l18 1M76 18q9 3 21 0M9 73l12 1" fill="none" stroke="#b8ffff" stroke-opacity=".28" stroke-width="1.35"/>
    <path d="M10 9h11m43 36h15M26 54h14m3 1h6M100 69h17M99 26h17" stroke="#06416a" stroke-opacity=".2" stroke-width="2"/>
   </pattern>
   <linearGradient id="ivory" x2=".3" y2="1"><stop stop-color="#fffef6"/><stop offset=".66" stop-color="#fff1ce"/><stop offset="1" stop-color="#dec394"/></linearGradient>
   <linearGradient id="edgeLight" x2=".45" y2="1"><stop stop-color="#fff4c8"/><stop offset=".47" stop-color="#f6cf86"/><stop offset="1" stop-color="#a86423"/></linearGradient>
   <radialGradient id="patina"><stop offset=".48" stop-color="#ffdd98" stop-opacity="0"/><stop offset="1" stop-color="#362004" stop-opacity=".4"/></radialGradient>
   <path id="coastline" d="${coast}" fill="none" stroke-linecap="round"/>
  </defs>
  <g pointer-events="none" stroke-linejoin="round">
   <path d="${hull}" transform="translate(0 10)" fill="#021926" stroke="#031421" stroke-width="6"/>
   <path d="${hull}" transform="translate(0 5)" fill="#083758" stroke="#195078" stroke-width="4"/>
   <path d="${hull}" fill="url(#tide)" stroke="#8ad7e5" stroke-width="3"/>
   <path d="${hull}" fill="url(#wavelets)" stroke="#fff8df" stroke-width="1"/>
   <g transform="translate(0 10)">
    <use href="#coastline" stroke="#5adfe8" stroke-width="45" opacity=".47"/>
    <use href="#coastline" stroke="#b9fffa" stroke-width="32" opacity=".83"/>
    <use href="#coastline" stroke="#fffbea" stroke-width="24"/>
    <use href="#coastline" stroke="#efc17c" stroke-width="19"/>
   </g>
   <use href="#coastline" stroke="#f7d596" stroke-width="13"/>
  </g>`
}
function chart(){
 const d=state,g=d.grid,options=d.choices,setup=d.phase==='배치',sum=total(d.dice)
 const {vertices,edges,centers}=g
 const screen=vertices.map(nodeXY)
 const base='0,-56 58,-28 58,28 0,56 -58,28 -58,-28'
 const tiles=d.tiles.map((t,i)=>{
  const [x,y]=project(...centers[i]),blocked=d.blocked===i,match=!blocked&&t?.face===sum
  const selectable=!!d.raidOptions?.[i],picked=raidTile===i,market=!t&&ready()
  const title=t?goods[t.good]+(t.face?' '+t.face+'번':'')+(blocked?' · 도둑 봉쇄':''):'등대 교역소'
  const button=market?'role="button" tabindex="0" aria-label="등대 교역소 열기" data-sea="market"':selectable?`role="button" tabindex="0" aria-label="${title}에 도둑 이동" aria-pressed="${picked}" data-sea="raidTile" data-v="${i}"`:''
  const badge=t?.face?`<g transform="translate(${blocked?-31:0} -2)"><g class="tileNum">
   <ellipse cx="2" cy="5" rx="19" ry="17" fill="#23130d91"/>
   <ellipse cy="3" rx="18" ry="16.5" fill="#b58848" stroke="#70461d" stroke-width="1.4"/>
   <ellipse rx="18" ry="16.5" fill="${match?'#fff772':'url(#ivory)'}" stroke="#fffae0" stroke-width="1.5"/>
   <text y="6.5" data-face="${t.face}">${t.face}</text></g></g>`:''
  const edge=blocked?'#ff685e':picked?'#72ffe4':match?'#fff771':selectable?'#ffe5a3':'url(#edgeLight)'
  const scene=blocked?5:4
  const picture=t&&!blocked?`<use href="#terrain" x="${-64-128*(t.good%2)}" y="${-64-128*Math.floor(t.good/2)}"/>`:
   `<use href="#scenery" x="${-64-128*(scene%3)}" y="-192"/>`
  const label=blocked?'봉쇄 · '+goods[t.good]:t?goods[t.good]:'교역소'
  const chip=blocked?79:t?(label.length===1?32:44):64
  return `<g transform="translate(${x} ${y})" class="tile ${match?'producing':''} ${blocked?'blocked':''} ${picked?'targeted':''}" style="--i:${i}">
   <title>${title}</title>
   <g class="plate">
    <polygon points="${base}" transform="translate(0 10)" fill="#573017" stroke="#512d14" stroke-width="3"/>
    <path d="M-58-28V38L0 66 58 38V-28Z" fill="#d7a451"/>
    <path d="M0 56V66L58 38V28Z" fill="#925223"/>
    <path d="M-58 35 0 63 58 35" fill="none" stroke="#75481d" stroke-width="1.6"/>
    <polygon points="${base}" fill="#f9d792" stroke="#704620" stroke-width="3.3"/>
    <g clip-path="url(#islandCut)">
     ${picture}
     <polygon points="${base}" fill="url(#patina)"/>
    </g>
    <polygon class="rimLine" points="${base}" fill="none" stroke="${edge}" stroke-width="${blocked||match||picked?5:3.4}"/>
    <path d="M-56 26V-27L0-54 54-28" stroke="#fff7d9" stroke-opacity=".82" stroke-width="1.5" fill="none"/>
    ${badge}
    <g transform="translate(0 ${t?(t.face?-30:0):3})"><rect x="${-chip/2}" y="-10" width="${chip}" height="20" rx="8" fill="${blocked?'#8a2216':'#251c15'}" fill-opacity=".8"/>
     <text class="landName" y="5">${label}</text></g>
    ${picked?'<g transform="translate(32 -7)"><circle r="11" fill="#72ffe8"/><path d="M-5 0l4 4 6-8" stroke="#0a2936" stroke-width="3"/></g>':''}
   </g>${button?`<polygon ${button} points="${base}" fill="transparent"/>`:''}</g>`
 }).join('')
 const nodeMode=options&&(setup?site===null:mode==='village')
 const roadMode=options&&(setup?site!==null:mode==='bridge')
 const roads=edges.map(([a,b],i)=>{
  const owner=d.players.find(p=>p.bridges.includes(i)),chosen=link===i
  const possible=roadMode&&options.open.includes(i)&&(!setup||site===a||site===b)
  if(!owner&&!chosen&&!possible)return ''
  const [x,y]=screen[a],[X,Y]=screen[b],angle=Math.atan2(Y-y,X-x)*180/Math.PI
  const color=owner?pieceColors[owner.color]:chosen?pieceColors[my.color]:'#ffed98'
  const control=possible?`role="button" tabindex="0" aria-label="다리 ${i+1}" data-sea="link" data-v="${i}"`:''
  const size=Math.hypot(X-x,Y-y)-4
  return `<g transform="translate(${(x+X)/2} ${(y+Y)/2})"><g ${control} class="bridge ${possible?'possible':''}">
   <g transform="translate(2 5) rotate(${angle})"><rect x="${-size/2}" y="-6" width="${size}" height="13" rx="3" fill="#25130d" opacity=".82"/></g>
   <g transform="rotate(${angle})">
    <rect x="-23" y="-18" width="46" height="36" fill="transparent"/>
    <rect x="${-size/2}" y="-6" width="${size}" height="12" rx="2.4" stroke="#301e18" stroke-width="2.5" fill="${color}"/>
    <path d="M-24 -4H24" stroke="#fff7df" stroke-width="2" stroke-opacity=".78"/>
    <path d="M-24 4H24" stroke="#31161b" stroke-width="2.5" stroke-opacity=".4"/>
    <path d="M-18-5v10M18-5v10" stroke="#361d1a" stroke-opacity=".62" stroke-width="2.5"/>
   </g>
   ${possible?`<circle r="10" fill="${chosen?'#174c40':'#142b42'}" stroke="${color}" stroke-width="2"/><path d="M-4 0H4M0-4V4" stroke="white" stroke-width="2"/>`:''}
  </g></g>`
 }).join('')
 const piers=g.shore.map(([a,b],i)=>{
  const port=d.ports[i],{good,active}=port
  const [x1,y1]=screen[a],[x2,y2]=screen[b]
  const left=x1<g.width*60
  const x=(x1+x2)/2+(left?-1:1)*(i<4?60:63)
  const y=(y1+y2)/2+(i<2?-42:i<4?42:0)
 const label=good==null?'순환':goods[good]
  const control=active&&ready()?`role="button" tabindex="0" data-sea="pier" data-v="${good}"`:''
  return `<g class="pier ${active?'owned':''}" ${control} aria-label="${label} 항구">
    <title>${active?'연결된 ':''}${label} 항구 · ${i>=4?'순환 품목':'고정 품목'} 2:1</title>
    <path class="pierLine" d="M${x1} ${y1} L${x} ${y} ${x2} ${y2}"/>
    <circle cx="${x1}" cy="${y1}" r="5"/><circle cx="${x2}" cy="${y2}" r="5"/>
    <g transform="translate(${x} ${y})">
     <rect x="-36" y="-21" width="72" height="42" rx="11"/>
     <text y="-3">${i>=4?'≈ ':''}${label}</text><text y="15">2 : 1</text>
    </g></g>`
 }).join('')
 const nodes=vertices.map((v,i)=>{
  const owner=d.players.find(p=>p.villages.includes(i))
  const chosen=site===i
  const [x,y]=screen[i]
  if(owner||chosen)return `<g transform="translate(${x} ${y})" class="village"><title>${esc((owner||my).name)} 마을</title>
   ${villagePiece(owner||my,chosen)}</g>`
  if(!nodeMode||!options.nodes.includes(i))return ''
  return `<g role="button" tabindex="0" aria-label="마을 위치 ${i+1}" data-sea="site" data-v="${i}" transform="translate(${x} ${y})" class="junction">
    <circle r="24" fill="transparent"/><circle r="10" fill="#112f42" stroke="#ffdf92" stroke-width="2"/>
    <path d="M-4 0H4M0-4V4" stroke="#ffedb7" stroke-width="2"/></g>`
 }).join('')
 return `<div class="mapFrame ${zoom?'zoomed':''}"><svg class="isles" viewBox="-132 -81 ${g.width*120+264} 655" aria-label="마을과 다리 지도">
 <defs>
 <image id="scenery" href="/islands.webp" width="384" height="256" preserveAspectRatio="none"/>
 <image id="terrain" href="/terrain.webp" width="256" height="256" preserveAspectRatio="none"/>
 <clipPath id="islandCut"><polygon points="${base}"/></clipPath>
 </defs>
 ${seaBoard(g,screen)}${tiles}${piers}${roads}${nodes}</svg></div>
 <div class="mapLegend"><span>${d.tiles.length}칸 · 항구에 마을이나 다리 연결 시 2:1 · ≈ 순환 품목</span>${cmd('zoom',zoom?'축소':'지도 확대')}</div>`
}
function banditControls(){
 const d=state
 if(!d.raidOptions)return `<div class="raidBox">${esc(person(d.current).name)} 님이 도둑을 이동하고 있습니다.</div>`
 if(raidTile===null)return '<div class="raidBox">도둑을 보낼 생산 타일을 누르세요. 현재 봉쇄된 타일과 등대는 선택할 수 없습니다.</div>'
 const tile=d.tiles[raidTile],targets=d.raidOptions[raidTile]
 const buttons=targets.map(id=>cmd('victim',esc(person(id).name),false,id,id===victim?'chosenOwner':'subtle')).join('')
 return `<div class="raidBox">
  <strong>${goods[tile.good]} ${tile.face}번 타일 봉쇄</strong>
  <small>${targets.length?'무작위 자원 1개를 가져올 상대를 고르세요.':'자원을 가진 다른 마을 주인이 없습니다.'}</small>
  <div class="raidPicks">${buttons}${targets.length?cmd('peace','약탈 안 함',false,'',victim===null?'chosenOwner':'subtle'):''}</div>
  ${cmd('raid',victim?'이동하고 1개 약탈':'약탈 없이 이동',false,'','gold')}</div>`
}
function controls(){
 const d=state,setup=d.phase==='배치'
 if(d.raidPending)return banditControls()
 if(!setup&&!ready())return ''
 if(setup&&d.current!==my.id)return `<div class="buildLine">${esc(person(d.current).name)} 님이 마을과 다리를 고르고 있습니다.</div>`
 if(!setup&&mode==='port')return dock()
 if(!setup&&mode===null){
  const opt=d.choices
  return `<div class="buildLine">${d.built?'<small>이번 차례 건설 완료</small>':
   cmd('bridge','다리 · 나무 1',!opt?.open.length||!d.stock[2])+cmd('village','마을 · 벼 1, 직물 1',!opt?.nodes.length||!d.stock[0]||!d.stock[3])}
   ${cmd('market',d.rates.includes(2)?'교역소 · 2:1 할인':'교역소 4 : 1')}</div>`
 }
 const needNode=setup||mode==='village',needLink=setup||mode==='bridge'
 const tip=needNode&&site===null?'마을 사이를 한 칸 이상 띄우고 ＋를 누르세요.':needLink&&link===null?'연결할 다리의 ＋를 누르세요.':setup?'이곳에 마을과 다리를 놓을까요?':'이곳에 건설할까요?'
 return `<div class="buildLine"><span>${tip}</span>${site!==null||link!==null||!setup?cmd('clear',setup?'다시 선택':'취소'):''}
 ${(needNode&&site===null)||(needLink&&link===null)?'':cmd('commit',setup?'배치 확정':'건설 확정',false,'','gold')}</div>`
}
function dock(){
 const rates=state.rates
 const choices=(a,val)=>goods.map((g,i)=>cmd(a,g+(a==='give'?' '+rates[i]+'개':''),i===(a==='give'?get:give)||(a==='give'&&state.stock[i]<rates[i]),i,'pickGood '+(val===i?'selected':'')+(a==='give'&&rates[i]===2?' bargain':''))).join('')
 const deal=give!==null&&get!==null
 return `<div class="dock">${cmd('clear','닫기')}<b>등대 교역소</b>
 <small>${rates.includes(2)?'기본 4:1 · 항구 할인 '+goods.filter((_,i)=>rates[i]===2).join(', ')+' 2:1':'같은 자원 4개를 원하는 다른 자원 1개로 교환하세요.'}</small>
 <div>줄 자원 ${choices('give',give)}</div><div>받을 자원 1개 ${choices('get',get)}</div>
 ${cmd('port',deal?goods[give]+' '+rates[give]+'개 → '+goods[get]+' 1개 교환':'교환하기',!deal,'','gold')}</div>`
}
function discardPanel(){
 const {required,waiting}=state.discard
 const picked=total(discardPick)
 const pending=waiting.map(id=>esc(person(id).name)+(person(id).offline?' (재접속 대기)':'')).join(', ')
 const tip=required?`보유 ${total(state.stock)}개 중 ${required}개를 골라 주세요.${my.id===state.current?' 주사위를 굴린 사람도 해당됩니다.':''}`:'모두 확정하면 도둑이 이동합니다.'
 return `<div class="discardBox"><div class="rollBar"><h2>${required?'버릴 자원 선택':'자원 정리 대기'}</h2>
 ${required?`<strong>${picked} / ${required}개</strong>`:''}</div>
 <p>${tip}</p>
 ${required?`<div class="provide">${goods.map((g,k)=>`<div>${art(k)} <b>${g}</b><small>보유 ${state.stock[k]}</small>
 <div>${cmd('less','−',!discardPick[k],k)}<b>${discardPick[k]}</b>${cmd('more','+',discardPick[k]>=state.stock[k]||picked>=required,k)}</div></div>`).join('')}</div>
 <div class="actions">${cmd('emptyPick','다시 선택',!picked)}${cmd('discard',required+'개 버리기 확정',picked!==required,'','gold')}</div>`:''}
 <small role="status">선택 중 · ${pending}</small></div>`
}
function contract(j){
 const short=j.cost.some((n,i)=>state.stock[i]<n)
 return `<div class="contract"><b>${j.name}</b> <strong>+${j.points}점</strong>
 <div>${j.cost.map((n,i)=>n?`<span title="${goods[i]}" class="${n>state.stock[i]?'short':''}">${art(i)}${n}</span>`:'').join('')}</div>
 ${cmd('deliver',state.delivered?'납품 완료':short?'자원 부족':'납품',!ready()||state.delivered||short,j.id)}</div>`
}
function exchange(){
 const t=state.trade
 if(!t)return ''
 const i=t.ids.indexOf(my.id),j=1-i,partner=esc(person(t.ids[j]).name)
 const heading=`<h2>${partner} 님과 교환</h2>`
 if(!t.accepted)return `<div id="deal">${heading}<p>${i?'자원 교환 요청이 도착했습니다.':'상대방의 수락을 기다립니다.'}</p>
 <div class="actions">${cmd('cancel',i?'거절':'요청 취소')}${i?cmd('accept','수락',false,'','gold'):''}</div></div>`
 const final=t.locked.every(Boolean)
 const side=(k,label)=>`<div class="offerLine"><b>${label}</b><strong>${esc(goodsLine(t.offers[k]))}</strong><small>${t.yes[k]?'최종 동의':t.locked[k]?'확정':'조정 중'}</small></div>`
 return `<div id="deal">${heading}<p>${final?'교환하시겠습니까?':'각자 줄 자원을 올리세요. 수량이 바뀌면 양쪽 확정이 풀립니다.'}</p>
 ${final?'':`<div class="provide">${goods.map((g,k)=>`<div>${art(k)} <b>${g}</b><small>보유 ${state.stock[k]}</small>
  <div>${cmd('minus','−',!t.offers[i][k],k)}<b>${t.offers[i][k]}</b>${cmd('plus','+',t.offers[i][k]>=state.stock[k],k)}</div></div>`).join('')}</div>`}
 ${side(i,'내가 줄 자원')}${side(j,'내가 받을 자원')}
 <div class="actions">${cmd('cancel','교환 취소')}
 ${t.locked[i]?cmd('unlock','다시 조정'):''}
 ${final?cmd('confirm',t.yes[i]?'상대 동의 대기':'예, 교환합니다',t.yes[i],'','gold'):cmd('lock',t.locked[i]?'상대 확정 대기':'교환 확정',t.locked[i]||t.offers.some(x=>!total(x)),'','gold')}</div></div>`
}
function draw(){
 const d=state
 if(d.phase==='대기')return waiting()
 const turn=person(d.current),mine=my===turn,end=!!d.winner
 if(d.phase==='배치'){
  const order=[...d.players,...d.players.slice().reverse()]
  return `<div class="rollBar"><div><small>초기 배치 · ${d.turnNo} / ${order.length}</small><h2>${mine?'내 차례':esc(turn.name)+' 님 차례'} · ${turn.villages.length+1}번째 마을</h2></div>
   ${turn.offline&&d.host?cmd('autoPlace','오프라인 자동 배치'):''}</div>
   <div class="queue">${order.map((p,i)=>`<span class="${i===d.turnNo-1?'now':i<d.turnNo?'done':''}" style="--flag:${colors[p.color]}">${esc(p.name)}</span>`).join('')}</div>
   ${chart()}${controls()}
   <small class="how">각자 마을 2개와 다리 2개를 놓으면 생산 번호가 공개됩니다.</small>
   ${players()}${d.host?action('reset','게임 중단',false,'stop'):''}`
 }
 const go=!d.dice.length
 const status=end?'항해 종료':mine?'내 차례':esc(turn.name)+' 님 차례'
 const sub=d.discard?'주사위 합 7 · 자원을 8개 이상 가진 참가자는 절반을 버립니다.':d.raidPending?(mine?'합이 7입니다. 도둑을 이동하세요.':'도둑 이동 대기 중'):d.loot?goods[d.loot.good]+(d.loot.taken?' 1개를 빼앗겼습니다.':' 1개를 가져왔습니다.'):d.busy?'거래 진행 중':go?'주사위를 굴릴 차례입니다.':!total(d.gain)?'이번에 받은 자원이 없습니다.':'내 수확 · '+goodsLine(d.gain)
 return `${end?`<div class="seaBanner"><small>최종 ${turn.score}점</small><h2>${esc(turn.name)} 님의 승리!</h2></div>`:''}
 <div class="rollBar"><div><small>${d.turnNo}번째 차례 · 목표 9점</small><h2>${status}</h2></div>
 <div class="dice">${die(d.dice[0])}${die(d.dice[1])}</div>${go?'':`<b class="sumPill">= ${total(d.dice)}</b>`}
 ${end?'':mine?cmd(go?'roll':'finish',go?'주사위 굴리기':d.discard?'자원 정리 중':d.raidPending?'도둑 이동 중':'차례 종료',d.busy||d.raidPending||!!d.discard,'','gold'):!d.discard&&turn.offline&&d.host?cmd('skipTurn','오프라인 차례 넘기기'):''}</div>
 <div class="supply">${goods.map((g,i)=>`<span>${art(i)}${g} <b>${d.stock[i]}</b></span>`).join('')}</div>
 <div class="harvest">${sub}</div>
 ${d.discard?discardPanel():exchange()}
 <div class="lastEvent" role="status">${esc(d.log[0])}</div>
 ${players()}
 ${chart()}${controls()}
 <h3>항구 의뢰 <small>차례마다 한 건</small></h3>
 <div class="contracts">${d.jobs.map(contract).join('')}</div>
 <details id="journal" ${historyOpen?'open':''}><summary>항해 일지</summary>${d.log.map(x=>'<p>'+esc(x)+'</p>').join('')}</details>
 ${d.host?action('reset',end?'대기실로 돌아가기':'게임 중단',false,end?'gold':'stop'):''}`
}
let lastDiscard=''
function render(d,changed){
 if(changed)showChat(false)
 const sig=JSON.stringify({...d,chat:[]})
 if(!changed&&signature===sig)return
 const nextKey=[d.room,d.round,d.phase,d.turnNo,d.built,d.busy,!!d.discard,d.raidPending].join('/')
 const dice=d.room+'/'+d.round+'/'+d.turnNo
 if(d.dice.length&&dice!==lastRoll){
  lastRoll=dice
  if(!changed&&document.querySelector('.dice')&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
   animateRoll(d)
   return
  }
 }
 if(!changed&&d.dice.length&&document.querySelector('.tossTray'))return
 if(nextKey!==boardKey){
  site=link=mode=give=get=raidTile=victim=null
  discardPick=[0,0,0,0]
  boardKey=nextKey
 }
 signature=sig
 document.title=(d.current===my.id?'내 차례 · ':'')+'별빛 항로'
 const prior=$('journal')
 historyOpen=!!prior?.open&&!changed
 const scrollX=document.querySelector('.mapFrame')?.scrollLeft||0
 if(changed)zoom=false
 $('board').innerHTML=draw()
 const frame=document.querySelector('.mapFrame')
 if(frame&&zoom)frame.scrollLeft=scrollX
 if(d.discard?.required&&lastDiscard!==dice){
  lastDiscard=dice
  showChat(false)
  document.querySelector('.discardBox').scrollIntoView({block:'nearest'})
 }
 if(changed&&d.phase==='배치')document.querySelector('.isles').classList.add('laying')
 if(changed&&d.phase==='항해'&&!d.dice.length)document.querySelector('.isles').classList.add('revealing')
 if(d.trade?.id&&d.trade.id!==lastTrade){
  showChat(false)
  $('deal').scrollIntoView({block:'center'})
  if(audio?.state==='running')tone(660,audio.currentTime,.6,.25,.02)
 }
 lastTrade=d.trade?.id
 if(changed&&d.winner){
  $('event').className='finale'
  $('event').innerHTML=`<div class="ceremony">${icon('crown')}<h2 id="eventTitle">${esc(person(d.winner).name)} 님 승리</h2><p>${person(d.winner).score}점으로 항해를 마쳤습니다.</p>${action('dismiss','결과 보기')}</div>`
  $('event').showModal()
 }
}
document.addEventListener('keydown',e=>{
 const button=e.target.closest('.isles [role=button]')
 if(button&&[' ','Enter'].includes(e.key)){e.preventDefault();button.dispatchEvent(new MouseEvent('click',{bubbles:true}))}
})
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-sea]')
 if(!b||b.disabled)return
 const {sea:a,v}=b.dataset,t=state.trade,k=Number(v)
 if(['accept','cancel','lock','confirm','unlock','plus','minus'].includes(a)){
  if(!t)return
  const value={id:t.id,rev:t.rev}
  if(a==='plus'||a==='minus')return send('offer',{...value,good:k,delta:a==='plus'?1:-1})
  return send(a,value)
 }
 if(a==='discard')return send(a,discardPick)
 if(a==='zoom')zoom=!zoom
 else if(a==='more')discardPick[k]++
 else if(a==='less')discardPick[k]--
 else if(a==='emptyPick')discardPick=[0,0,0,0]
 else if(a==='pier'){
  site=link=null
  mode='port';give=state.stock[k]>=2?k:null;get=null
 }
 else if(a==='raidTile'){
  raidTile=k
  const targets=state.raidOptions[k]
  victim=targets.length===1?targets[0]:null
 }else if(a==='victim')victim=v
 else if(a==='peace')victim=null
 else if(a==='raid')return send('raid',{tile:raidTile,target:victim})
 else if(a==='site')site=k
 else if(a==='link')link=k
 else if(a==='clear'){site=link=mode=give=get=null}
 else if(a==='village'||a==='bridge')mode=a
 else if(a==='commit'){
  if(state.phase==='배치')return send('place',{node:site,bridge:link})
  return send('build',{type:mode,id:mode==='village'?site:link})
 }
 else if(a==='market'){site=link=give=get=null;mode='port'}
 else if(a==='give')give=k
 else if(a==='get')get=k
 else if(a==='port'){const value={give,get};mode=give=get=null;return send('port',value)}
 else return send(a,a==='deliver'?k:v)
 signature='';render(state,false)
 if(a==='raidTile')document.querySelector('.raidBox')?.scrollIntoView({block:'nearest'})
 if(a==='market'||a==='pier'||a==='site'||a==='link')document.querySelector('.dock,.buildLine')?.scrollIntoView({block:'nearest'})
})
return {render}
})()
