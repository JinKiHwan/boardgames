const voyage=(()=>{
let goods,chatOwner
const colors=['#ff7665','#60d8ff','#ffd269','#c49bff','#75ec95','#ff9fe3']
const sheet=i=>`--x:${(i%3)*50}%;--y:${i>2?100:0}%`
const art=i=>`<span class="goodArt" style="${sheet(i)}" aria-hidden="true"></span>`
const devArt=i=>`<span class="devArt" style="--dx:${i%4*100/3}%;--dy:${i>=4?100:0}%" aria-hidden="true"></span>`
const face=name=>devArt(Object.keys(descriptions).indexOf(name))
const rewards=makeRewards(art,face,buildScene)
function town(p){
 const col=p.color%3,row=Math.floor(p.color/3)
 return `<g clip-path="url(#hamletCut)"><svg x="-22" y="-24" width="44" height="44" viewBox="${col*512} ${row*512} 512 512" overflow="hidden">
  <image href="/villages.webp" width="1536" height="1024"/></svg></g>`
}
const emblem=p=>`<svg class="emblem" viewBox="-22 -24 44 44" style="color:${colors[p.color]}">${town(p)}</svg>`
const goodsLine=values=>values.map((n,i)=>n?goods[i]+' '+n+'개':'').filter(Boolean).join(' · ')||'없음'
const cmd=(a,label,disabled=false,v='',style='subtle')=>`<button type="button" class="${style}" data-sea="${a}" data-v="${v}" ${disabled?'disabled':''}>${label}</button>`
const total=a=>a.reduce((s,n)=>s+n,0)
let raidTile=null,victim=null,discardPick=[],picks=[],selected=null
let signature='',site=null,link=null,mode=null,boardKey='',give=null,get=null,lastRoll='',lastTrade=''
function showChat(open,tab){
 document.body.classList.toggle('showChat',open)
 $('quickChat').setAttribute('aria-expanded',String(open))
 $('quickChat').classList.remove('unread')
 $('quickChat').querySelector('span').textContent=open?'닫기':'채팅'
 if(open){
  if(tab)selectFeed(tab)
  $('log').scrollTop=$('log').scrollHeight
  if(feed!=='history')$('chat')[0].focus({preventScroll:true})
  else $('chatTabs').querySelector('[aria-selected=true]').focus({preventScroll:true})
 }
}
document.getElementById('quickChat').onclick=()=>showChat(!document.body.classList.contains('showChat'))
const unlocked=()=>state.current===my.id&&!state.busy&&!state.discard&&!state.raidPending&&!state.free&&state.phase==='항해'
const ready=()=>unlocked()&&state.dice.length>0
function players(){
 return `<div class="captains">${state.players.map(p=>{
  const active=state.current===p.id
  const info=p.offline?'연결 끊김':state.phase==='대기'?p.host?'방장':'참가자':
   state.phase==='배치'?'마을 '+p.villages.length+' · 다리 '+p.bridges.length:
   '자원 '+p.count+' · 교역로 '+p.road
  const hidden=p.cardCount-p.revealed
  const backs=hidden?`<span class="backs" title="발전 카드 ${hidden}장">${'<i></i>'.repeat(Math.min(hidden,4))} ${hidden}</span>`:''
  const knights=p.knights?`<span class="knights" title="공개 기사 ${p.knights}장">${'<i></i>'.repeat(Math.min(p.knights,3))} ${p.knights}</span>`:''
  return `<div data-player="${p.id}" class="captain ${active?'active':''}" style="--flag:${colors[p.color]}">
  ${emblem(p)}<div><b>${esc(p.name)}${p===my?' (나)':''}</b>
  <small>${info}</small></div>${state.phase==='대기'?'':`<strong>${p.score}점</strong>`}
  ${state.phase==='항해'||state.winner?`<div class="badges">${backs}${knights}
   ${p.revealed?`<span class="revealed">승점 +${p.revealed}</span>`:''}
   ${p!==my&&!state.winner?cmd('invite','교환',!ready()||p.offline,p.id):''}</div>`:''}</div>`
 }).join('')}</div>`
}
function waiting(){
 const {max,host,players:ps,target}=state
 return `<div class="seaBanner"><small>${max===6?'확장':'기본'} 지도 · 2~${max}명</small><h2>빌리지워</h2></div>
  <h3>참가자 · ${ps.length} / ${max}명</h3>${players()}
  <p>다리를 놓고 마을을 도시로 키우세요. 내 차례에 ${target}점에 도달하면 승리합니다.</p>
  <div class="actions">${action('leave','나가기',false,'subtle')}
  ${host?`<label>목표 승점 <select id="targetScore">${Array.from({length:20},(_,i)=>`<option ${i+3===target?'selected':''}>${i+3}</option>`).join('')}</select></label>`
  +action('start','게임 시작',ps.length<2||ps.some(p=>p.offline)):'방장의 시작을 기다리는 중'}</div>`
}
function die(n){
 if(!n)return '<span class="diePlace">?</span>'
 const dots=[[4],[0,8],[0,4,8],[0,2,6,8],[0,2,4,6,8],[0,2,3,5,6,8]]
 const faces=['rotateY(0deg)','rotateY(90deg)','rotateX(90deg)','rotateX(-90deg)','rotateY(-90deg)','rotateY(180deg)']
 const end=['none','rotateY(-90deg)','rotateX(-90deg)','rotateX(90deg)','rotateY(90deg)','rotateY(180deg)'][n-1]
 return `<span class="throw" aria-label="주사위 ${n}"><span class="cube" style="transform:${end}">
 ${faces.map((face,i)=>`<span class="dieSide" style="transform:${face} translateZ(calc(var(--size)/2))">${dots[i].map(k=>`<i style="grid-area:${Math.floor(k/3)+1}/${k%3+1}"></i>`).join('')}</span>`).join('')}</span></span>`
}
async function animateRoll(d){
 const tray=document.createElement('div')
 tray.className='tossTray'
 tray.innerHTML=`<div class="tossSpace">${d.dice.map(die).join('')}</div>`
 $('board').querySelectorAll('[data-sea]').forEach(button=>button.disabled=true)
 $('board').querySelector('.harvest').textContent='주사위를 굴리는 중…'
 tray.hidden=true
 $('board').append(tray)
 // 마지막 배치나 직전 차례의 건설이 끝난 다음에 주사위를 보여 준다.
 await rewards.finished
 if(!tray.isConnected)return
 tray.hidden=false
 playSound('dice-roll',.08)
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
function cityPiece(p,chosen){
 const turret=x=>`<g transform="translate(${x} 0)">
   <path fill="url(#ivory)" d="M-6-17h12V1Q0 5-6 1Z"/>
   <path fill="#b1845d" stroke="none" d="M2-16h3V1L2 2Z"/>
   <path fill="currentColor" d="M-8-16 0-31 8-16Q0-13-8-16Z"/>
   <path fill="#4d3124" d="M-1-6v-5h2v5Z"/>
   <path fill="none" stroke="#ffd78a" d="M-6-15Q0-13 6-15M-5-2Q0 0 5-2"/>
  </g>`
 return `<g class="model" style="color:${pieceColors[p.color]}" stroke="#371d19" stroke-width="1.7" stroke-linejoin="round">
  <ellipse cy="6" rx="26" ry="12" fill="#24180c99" stroke="none"/>
  <ellipse cy="3" rx="25" ry="11" fill="#653616"/>
  <ellipse rx="25" ry="11" fill="currentColor" stroke="${chosen?'#84fffc':'#ffefbf'}" stroke-width="2.5"/>
  <path d="M0-38V-53L15-49 0-44" fill="currentColor"/>
  <path d="M-11-25H11V2H-11Z" fill="url(#ivory)"/>
  <path fill="currentColor" d="M-14-24 0-42 14-24 0-21Z"/>
  <path fill="#ffefbd" stroke="none" opacity=".65" d="M-12-25 0-40-4-24Z"/>
  <path fill="#ffde7b" d="M-6-13v-6h3v6zm9 0v-6h3v6Z"/>
  ${turret(-16)}${turret(16)}
  <path fill="url(#edgeLight)" d="M-12 3v-15h5v4h5v-4h4v4h5v-4h5V3Q0 8-12 3Z"/>
  <path fill="#4a271d" d="M-4 6V0a4 4 0 0 1 8 0v6Z"/>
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
 const harvest=new Map()
 for(const {node,count} of d.production?.nodes||[])harvest.set(node,(harvest.get(node)||0)+count)
 const base='0,-56 58,-28 58,28 0,56 -58,28 -58,-28'
 const tiles=d.tiles.map((t,i)=>{
  const [x,y]=project(...centers[i]),blocked=d.blocked===i,match=!blocked&&(d.production?.fields.includes(i)??(t?.face===sum))
  const selectable=!!d.raidOptions?.[i],picked=raidTile===i,market=!t&&ready()
  const title=t?goods[t.good]+(t.face?' '+t.face+'번':'')+(blocked?' · 도둑 봉쇄':''):'등대 교역소'
  const button=market?'role="button" tabindex="0" aria-label="등대 교역소 열기" data-sea="market"':selectable?`role="button" tabindex="0" aria-label="${title}에 도둑 이동 · 타일 ${i+1}" aria-pressed="${picked}" data-sea="raidTile" data-v="${i}"`:''
  const badge=t?.face?`<g transform="translate(0 -2)"><g class="tileNum">
   <ellipse cx="2" cy="5" rx="19" ry="17" fill="#23130d91"/>
   <ellipse cy="3" rx="18" ry="16.5" fill="#b58848" stroke="#70461d" stroke-width="1.4"/>
   <ellipse rx="18" ry="16.5" fill="${match?'#fff772':'url(#ivory)'}" stroke="#fffae0" stroke-width="1.5"/>
   <text y="6.5" data-face="${t.face}">${t.face}</text></g></g>`:''
  const edge=blocked?'#ff685e':picked?'#72ffe4':match?'#fff771':selectable?'#ffe5a3':'url(#edgeLight)'
  const picture=t?`<use href="#terrain" x="${-64-128*(t.good%3)}" y="${-64-128*Math.floor(t.good/3)}"/>`:
   '<use href="#scenery" x="-192" y="-192"/>'
  const label=t?goods[t.good]:'교역소'
  const chip=t?(label.length===1?32:44):64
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
    ${match?`<polygon class="sunRim" points="${base}" fill="#fff47c29" stroke="#fffdad" stroke-width="6" transform="scale(.91)"/>`:''}
    ${blocked?`<polygon points="${base}" fill="#dc1929" fill-opacity=".48"/>
     <image class="bandit" href="/bandit.webp" x="-36" y="-41" width="72" height="78"/>`:
     `${badge}<g transform="translate(0 ${t?(t.face?-30:0):3})"><rect x="${-chip/2}" y="-10" width="${chip}" height="20" rx="8" fill="#251c15" fill-opacity=".8"/>
     <text class="landName" y="5">${label}</text></g>`}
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
  return `<g transform="translate(${(x+X)/2} ${(y+Y)/2})"><g ${control} data-link="${i}" class="bridge ${possible?'possible':''}">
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
  const owner=d.players.find(p=>p.villages.includes(i)||p.cities.includes(i))
  const chosen=site===i
  const [x,y]=screen[i]
  if(owner||chosen){
   const city=owner?.cities.includes(i)||mode==='city'&&chosen
   const upgrade=mode==='city'&&options?.upgrades.includes(i)
   const count=harvest.get(i)
   return `<g transform="translate(${x} ${y})">
    <g data-site="${i}" class="village ${count?'harvesting':''}"><title>${esc((owner||my).name)} ${city?'도시':'마을'}${count?' · 수확 '+count+'장':''}</title>
    ${count?'<ellipse cy="-7" rx="29" ry="26" stroke="#fff378" stroke-width="3" fill="#ffdb4b70"/>':''}
    ${city?cityPiece(owner||my,chosen):villagePiece(owner||my,chosen)}
    </g>
    ${upgrade?`<circle role="button" tabindex="0" aria-label="도시 승급 ${i+1}" data-sea="site" data-v="${i}" cy="-13" r="27" stroke="#85ffea" stroke-width="4" fill="#87ffe328"/>`:''}</g>`
  }
  if(!nodeMode||!options.nodes.includes(i))return ''
  return `<g role="button" tabindex="0" aria-label="마을 위치 ${i+1}" data-sea="site" data-v="${i}" transform="translate(${x} ${y})" class="junction">
    <circle r="24" fill="transparent"/><circle r="10" fill="#112f42" stroke="#ffdf92" stroke-width="2"/>
    <path d="M-4 0H4M0-4V4" stroke="#ffedb7" stroke-width="2"/></g>`
 }).join('')
 return `<div class="mapFrame"><svg class="isles" viewBox="-122 -72 ${g.width*120+244} 632" aria-label="마을과 다리 지도">
 <defs>
 <image id="scenery" href="/islands.webp" width="384" height="256" preserveAspectRatio="none"/>
 <image id="terrain" href="/resources.webp" width="384" height="256" preserveAspectRatio="none"/>
 <clipPath id="islandCut"><polygon points="${base}"/></clipPath>
 </defs>
 ${seaBoard(g,screen)}${tiles}${piers}${roads}${nodes}</svg></div>`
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
  <div class="raidPicks">${buttons}${targets.length&&!d.knightRaid?cmd('peace','약탈 안 함',false,'',victim===null?'chosenOwner':'subtle'):''}</div>
  ${cmd('raid',victim?'이동하고 1개 약탈':d.knightRaid&&targets.length?'상대 선택 필요':'약탈 없이 이동',d.knightRaid&&targets.length&&!victim,'','gold')}</div>`
}
function controls(){
 const d=state,setup=d.phase==='배치'
 if(d.raidPending)return banditControls()
 if(d.winner)return ''
 if(d.current!==my.id)return setup?'<p>마을과 다리 배치 중</p>':''
 if(!setup&&!['bridge','village','city'].includes(mode))return ''
 const needNode=setup||mode!=='bridge',needLink=setup||mode==='bridge'
 const tip=needNode&&site===null?mode==='city'?'도시로 키울 마을을 고르세요.':'마을을 놓을 ＋를 고르세요.':
  needLink&&link===null?'다리를 놓을 ＋를 고르세요.':setup?'여기에 마을과 다리를 놓을까요?':'여기에 건설할까요?'
 return `<div class="buildLine"><span>${d.free?'무료 다리 '+d.free+'개 남음 · ':''}${tip}</span>
  ${site!==null||link!==null||!setup&&!d.free?cmd('clear',setup||d.free?'다시 선택':'취소'):''}
  ${(needNode&&site===null)||(needLink&&link===null)?'':cmd('commit',setup?'배치 확정':'건설 확정',false,'','gold')}</div>`
}
function growth(){
 const d=state
 const rows=[
  ['bridge','다리',d.choices?.open.length,[2,4],'연결'],
  ['village','마을',d.choices?.nodes.length,[2,4,0,3],my.villages.length+' / 5'],
  ['city','도시 승급',d.choices?.upgrades.length,[1,0],my.cities.length+' / 4'],
  ['card','발전 카드',d.remaining,[0,3,1],d.remaining+'장']
 ]
 return `<section class="growth"><h3>마을 성장</h3>${rows.map(([key,label,available,order,limit])=>{
  const cost=d.costs[key]
  const items=order.map(i=>`<span class="${cost[i]>d.stock[i]?'lack':''}">${art(i)}${goods[i]} ${cost[i]}</span>`).join('')
  const disabled=!ready()||!available||cost.some((n,i)=>n>d.stock[i])
  const deck=key==='card'?`<span class="drawPile ${available?'':'empty'}">${devArt(5)}</span>`:''
  const active=mode===key
  return cmd(key==='card'?'buy':key,`${deck}<b>${label}</b><small>${active?'✓ 선택됨':limit}</small><span class="cost">${d.free&&key==='bridge'?'무료 건설':items}</span>`,disabled,'','recipe '+(active?'selected':''))
 }).join('')}</section>`
}
const descriptions={
 '기사':'도둑을 옮기고 인접한 상대에게서 자원 1장을 빼앗습니다.',
 '독점':'선택한 자원을 다른 참가자에게서 모두 가져옵니다.',
 '자원 발견':'자원 2장을 고르세요. 같은 종류도 두 번 고를 수 있습니다.',
 '도로 건설':'즉시 다리 두 개를 무료로 연결합니다.',
 '승점':'내 차례에 목표를 달성하면 자동으로 공개합니다.'
}
function cards(){
 const d=state
 const list=Object.keys(descriptions).map(name=>{
  const count=d.cards.filter(c=>c.name===name).length
  if(!count)return ''
  const index=d.cards.findIndex(c=>c.name===name&&c.bought<d.turnNo)
  const note=name==='승점'?'비공개 +'+count+'점':index<0?'다음 차례부터':d.played?'이번 차례 사용 완료':'사용'
  return cmd('pickCard',`${face(name)}<b>${name} × ${count}</b><small>${descriptions[name]}</small><strong>${note}</strong>`,!unlocked()||d.played||index<0||name==='승점',index,'ability')
 }).join('')
 const card=d.cards[selected]
 const choose=card&&['독점','자원 발견'].includes(card.name)
 const count=card?.name==='독점'?1:2
 return `<div class="abilityBox">${cmd('clear','닫기')}<h2>내 발전 카드 · ${d.cards.length}장</h2>
 ${card?`${face(card.name)}<h3>${card.name}</h3><p>${descriptions[card.name]}</p>
 ${choose?`<div class="pickResources">${goods.map((g,i)=>cmd('resource',art(i)+g,picks.length>=count,i)).join('')}</div>
 <p>${picks.map(i=>goods[i]).join(' + ')||'자원을 선택하세요.'}</p>`:''}
 <div class="actions">${cmd('back','다시 선택')}${cmd('use','사용 확정',choose&&picks.length!==count,'','gold')}</div>`:
 `<p>이번 차례에 산 카드는 다음 내 차례부터 쓸 수 있습니다. 승점은 즉시 반영합니다.</p>${list||'아직 구매한 발전 카드가 없습니다.'}`}</div>`
}
function dock(){
 const rates=state.rates
 const choices=(a,val)=>goods.map((g,i)=>cmd(a,art(i)+g+' × '+(a==='give'?rates[i]:1),i===(a==='give'?get:give)||(a==='give'&&state.stock[i]<rates[i]),i,'pickGood '+(val===i?'selected':'')+(a==='give'&&rates[i]===2?' bargain':''))).join('')
 const deal=give!==null&&get!==null
 return `<div class="dock">${cmd('clear','닫기')}<b>등대 교역소</b>
 <small>${rates.includes(2)?'기본 4:1 · 항구 할인 '+goods.filter((_,i)=>rates[i]===2).join(', ')+' 2:1':'같은 자원 4개를 원하는 다른 자원 1개로 교환하세요.'}</small>
 <div>줄 자원<div class="tradeGrid">${choices('give',give)}</div></div><div>받을 자원<div class="tradeGrid">${choices('get',get)}</div></div>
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
function exchange(){
 const t=state.trade
 if(!t)return ''
 const i=t.ids.indexOf(my.id),j=1-i,partner=esc(person(t.ids[j]).name)
 const heading=`<h2>${partner} 님과 교환</h2>`
 if(!t.accepted)return `<div id="deal">${heading}<p>${i?'자원 교환 요청이 도착했습니다.':'상대방의 수락을 기다립니다.'}</p>
 <div class="actions">${cmd('cancel',i?'거절':'요청 취소')}${i?cmd('accept','수락',false,'','gold'):''}</div></div>`
 const final=t.locked.every(Boolean)
 const offer=values=>values.map((n,i)=>n?`<span>${art(i)}${goods[i]} × ${n}</span>`:'').join('')||'없음'
 const side=(k,label)=>`<div class="offerLine"><b>${label}</b><strong>${offer(t.offers[k])}</strong><small>${t.yes[k]?'최종 동의':t.locked[k]?'확정':'조정 중'}</small></div>`
 return `<div id="deal">${heading}<p>${final?'교환하시겠습니까?':'각자 줄 자원을 올리세요. 수량이 바뀌면 양쪽 확정이 풀립니다.'}</p>
 ${final?'':`<div class="provide">${goods.map((g,k)=>`<div>${art(k)} <b>${g}</b><small>보유 ${state.stock[k]}</small>
  <div>${cmd('minus','−',!t.offers[i][k],k)}<b>${t.offers[i][k]}</b>${cmd('plus','+',t.offers[i][k]>=state.stock[k],k)}</div></div>`).join('')}</div>`}
 ${side(i,'내가 줄 자원')}${side(j,'내가 받을 자원')}
 <div class="actions">${cmd('cancel','교환 취소')}
 ${t.locked[i]?cmd('unlock','다시 조정'):''}
 ${final?cmd('confirm',t.yes[i]?'상대 동의 대기':'예, 교환합니다',t.yes[i],'','gold'):cmd('lock',t.locked[i]?'상대 확정 대기':'교환 확정',t.locked[i]||t.offers.some(x=>!total(x)),'','gold')}</div></div>`
}
function hand(){
 const cost=!state.free&&state.costs[mode]
 return `<div class="hand" aria-label="내 자원">${goods.map((g,i)=>`<div class="resource${cost?.[i]?' spending':''}" data-good="${i}" style="${sheet(i)};--tilt:${(i-2)*6}deg;--lift:${(i-2)**2*4}%">
 <b>${state.stock[i]}</b>${cost?.[i]?`<em>−${cost[i]}</em>`:''}<span>${g}</span></div>`).join('')}</div>`
}
function honors(){
 return `<div class="honors">${[['longest','최장 교역로','다리 5개'],['army','최강 기사단','기사 3장']].map(([id,label,min],i)=>{
  const p=state.players.find(p=>p[id])
  return `<div class="${p?'awarded':''}" style="--flag:${p?colors[p.color]:'var(--muted)'}">${devArt(6+i)}<b>${label}</b><strong>+2</strong><small>${p?'보유 · '+esc(p.name):min+' 이상'}</small></div>`
 }).join('')}</div>`
}
function turnPanel(){
 const d=state,turn=person(d.current),mine=my===turn,setup=d.phase==='배치',go=!d.dice.length
 const status=d.winner?'승리!':mine?'내 차례':esc(turn.name)+' 님 차례'
 let sub=setup?'마을마다 인접 생산 타일당 1장씩 받습니다.':
  d.discard?'자원 정리 중':d.raidPending?(d.knightRaid?'기사 · 도둑 이동':'도둑 이동'):
  d.loot&&(!d.dice.length||total(d.dice)===7)?goods[d.loot.good]+(d.loot.taken?' 1개를 빼앗겼습니다.':' 1개를 가져왔습니다.'):
  d.busy?'거래 진행 중':d.free?'무료 다리 건설':go?'주사위를 굴릴 차례입니다.':!total(d.gain)?'이번 수확 없음':'수확 · '+goodsLine(d.gain)
 if(d.winner)sub=esc(turn.name)+' 님 · '+turn.score+'점'
 const title=setup?`초기 배치 · ${d.turnNo} / ${2*d.players.length}`:`${d.turnNo}번째 차례 · 목표 ${d.target}점`
 return `<section class="turnBox"><small>${title}</small><h2>${status}</h2>
 ${setup?'':`<div class="dice">${die(d.dice[0])}${die(d.dice[1])}${go?'':`<b class="sumPill">= ${total(d.dice)}</b>`}</div>`}
 <div class="harvest">${sub}</div>
 ${!d.winner&&mine&&!setup?cmd(go?'roll':'finish',go?'주사위 굴리기':'차례 종료',!unlocked(),'','gold'):''}
 ${!d.winner&&!d.discard&&turn.offline&&d.host?cmd(setup?'autoPlace':'skipTurn',setup?'오프라인 자동 배치':'오프라인 차례 넘기기'):''}
 ${controls()}</section>`
}
function overlay(){
 const d=state
 let content=''
 if(d.discard)content=discardPanel()
 else if(d.trade)content=exchange()
 else if(mode==='port')content=dock()
 else if(mode==='cards')content=cards()
 return content?`<div class="curtain"><section role="dialog" aria-label="게임 행동">${content}</section></div>`:''
}
function draw(){
 const d=state
 if(d.phase==='대기')return waiting()
 const vp=d.cards.filter(c=>c.name==='승점').length
 return `<div class="warLayout">
 <aside class="playerRail">
  <h3>참가자 <small>${d.players.length}명</small></h3>${players()}
  ${honors()}
  <div class="playerFooter"><div class="eventBox">${cmd('journal','게임 기록  ›')}<p role="status">${esc(d.log[0].msg??d.log[0])}</p></div>
  ${d.host?action('reset',d.winner?'대기실로 돌아가기':'게임 중단',false,d.winner?'gold':'stop'):''}</div>
 </aside>
 <section class="island">${chart()}${hand()}</section>
 <aside class="growthRail">
 ${turnPanel()}${growth()}
 <div class="extras">
 ${cmd('market',d.rates.includes(2)?'교역소 · 2:1':'교역소 · 4:1',!ready())}
 ${cmd('cards',`<span class="deckBack"></span> 내 발전 카드 · ${d.cards.length}장${vp&&!d.winner?' (+'+vp+'점)':''}`,false,'','vault')}
 </div></aside>
 </div>${overlay()}`
}
function clearSelection(){
 site=link=give=get=selected=null
 mode=state.free&&state.current===my.id?'bridge':null
 picks=[]
}
function bridgePiece(p){
 return `<g stroke="#382017" stroke-width="1.6" stroke-linejoin="round" fill="${pieceColors[p.color]}">
  <ellipse cy="11" rx="34" ry="5" fill="#03142288" stroke="none"/>
  <path d="M-32 5Q0-21 32 5V14H21Q0-13-21 14H-32Z" fill="url(#ivory)"/>
  <path d="M-33 2Q0-25 33 2V7Q0-20-33 7Z"/>
  <path d="M-25-4V-12M25-4V-12M-12-11V-19M12-11V-19M0-13V-21"/>
  <path d="M-28-9Q0-32 28-9" fill="none" stroke="#603c1b" stroke-width="4"/>
  <path d="M-28-10Q0-33 28-10" fill="none" stroke="#ffdfa1"/>
  <path d="M-32 11h8M32 11h-8M-13 0l-2-3M13 0l2-3M0-3v-4" fill="none" stroke="#b3845b"/>
  <path d="M0-20V-40L16-36 0-30Z"/>
  <path d="M-33-14h8V4h-8ZM25-14h8V4h-8Z" fill="url(#edgeLight)"/>
  <path d="M-35-13l6-8 6 8ZM23-13l6-8 6 8Z"/>
 </g>`
}
function buildScene({build,site,link},p,own){
 const label={place:'마을과 다리 배치',bridge:'다리 건설',village:'마을 건설',city:'도시 승급'}[build]
 const token=(kind,id,svg)=>`<svg class="buildToken" data-target=".isles [data-${kind}='${id}']" viewBox="-38 -56 76 76" aria-hidden="true">${svg}</svg>`
 return `<div class="buildSpot" style="--flag:${colors[p.color]}">
   <div class="buildModels">
    ${build==='bridge'?'':token('site',site,build==='city'?cityPiece(p):villagePiece(p))}
    ${build==='bridge'||build==='place'?token('link',link,bridgePiece(p)):''}
   </div>
   <div class="buildBanner"><b>${esc(p.name)}${own?' (나)':''}</b><strong>${label} 완료</strong></div>
  </div>`
}
function render(d,changed){
 goods=d.goods
 if(chatOwner!==d.id){
  showChat(false)
  chatOwner=d.id
 }
 const sig=JSON.stringify({...d,chat:[]})
 if(!changed&&signature===sig)return
 const nextKey=[d.room,d.round,d.phase,d.turnNo,d.busy,!!d.discard,d.raidPending,d.free,d.played,my.bridges.length,my.villages.length,my.cities.length,my.cardCount].join('/')
 const dice=d.room+'/'+d.round+'/'+d.turnNo
 if(d.dice.length&&dice!==lastRoll){
  lastRoll=dice
  if(!changed&&document.querySelector('.dice')){
   if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
    animateRoll(d)
    return
   }
   playSound('dice-roll',.08)
  }
 }
 if(!changed&&d.dice.length&&document.querySelector('.tossTray'))return
 if(nextKey!==boardKey){
  clearSelection()
  raidTile=victim=null
  discardPick=goods.map(()=>0)
  boardKey=nextKey
 }
 signature=sig
 document.title=(d.current===my.id&&!d.winner?'내 차례 · ':'')+'빌리지워'
 $('board').innerHTML=draw()
 const effectsDone=rewards.update(d,my)
 if(changed&&d.phase==='배치')document.querySelector('.isles').classList.add('laying')
 if(changed&&d.phase==='항해'&&!d.dice.length)document.querySelector('.isles').classList.add('revealing')
 if(effects&&d.trade?.id&&d.trade.id!==lastTrade&&audio?.state==='running')tone(660,audio.currentTime,.6,.25,.02)
 lastTrade=d.trade?.id
 if(changed&&d.winner){
  $('event').className='finale'
  $('event').innerHTML=`<div class="ceremony">${icon('crown')}<h2 id="eventTitle">${esc(person(d.winner).name)} 님 승리</h2><p>${person(d.winner).score}점 · 승점 카드 ${person(d.winner).revealed}장 공개</p>${action('dismiss','결과 보기')}</div>`
  effectsDone.then(()=>{if(state.winner===d.winner&&state.room===d.room&&state.round===d.round)$('event').showModal()})
 }
}
document.addEventListener('change',e=>{
 if(e.target.id==='targetScore')send('target',Number(e.target.value))
})
document.addEventListener('keydown',e=>{
 if(state.game==='voyage'&&e.key==='Escape'&&!document.querySelector('dialog[open]')){
  if(document.body.classList.contains('showChat'))showChat(false)
  else if(!state.trade&&!state.discard){clearSelection();signature='';render(state,false)}
 }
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
 if(a==='more')discardPick[k]++
 else if(a==='less')discardPick[k]--
 else if(a==='emptyPick')discardPick.fill(0)
 else if(a==='pier'){
  clearSelection()
  mode='port';give=state.stock[k]>=2?k:null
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
 else if(a==='clear')clearSelection()
 else if(a==='journal')return showChat(true,'history')
 else if(['village','bridge','city','cards'].includes(a)){
  clearSelection();mode=a
 }else if(a==='pickCard')selected=k
 else if(a==='back'){picks=[];selected=null}
 else if(a==='resource')picks.push(k)
 else if(a==='use')return send('use',{index:selected,good:picks[0],goods:picks})
 else if(a==='commit'){
  if(state.phase==='배치')return send('place',{node:site,bridge:link})
  return send('build',{type:mode,id:mode==='bridge'?link:site})
 }
 else if(a==='market'){clearSelection();mode='port'}
 else if(a==='give')give=k
 else if(a==='get')get=k
 else if(a==='port'){const value={give,get};clearSelection();signature='';return send('port',value)}
 else return send(a,v)
 signature='';render(state,false)
})
return {render,reset:rewards.reset}
})()
