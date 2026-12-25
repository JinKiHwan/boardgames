// 공개 건설과 개인 카드 이동이 화면 중앙을 차례로 사용한다.
function makeRewards(art,face,buildScene){
 let previous,overlay,queue=Promise.resolve(),generation=0
 const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches
 function reset(){
  generation++
  previous=null
  overlay?.remove()
  queue=Promise.resolve()
 }
 function travel(card,target){
  if(!target)return 'scale(.2)'
  const a=card.getBoundingClientRect(),b=target.getBoundingClientRect()
  const x=b.left+b.width/2-a.left-a.width/2,y=b.top+b.height/2-a.top-a.height/2
  return `translate(${x}px,${y}px) scale(${Math.min(.53,b.width/a.width)})`
 }
 function flash(el){
  if(el&&!reduced())el.animate([
   {filter:'brightness(1.65)',boxShadow:'0 0 24px #ffdb71'},
   {filter:'brightness(1)',boxShadow:'0 0 0 transparent'}
  ],{duration:700})
 }
 async function showBuild(event,p,own){
  const layer=document.createElement('div')
  overlay=layer
  layer.className='buildLayer'
  layer.setAttribute('role','status')
  layer.innerHTML=buildScene(event,p,own)
  document.body.append(layer)
  const setup=event.build==='place',still=reduced()
  const duration=still?1150:setup?1450:1750
  if(setup){
   playSound('build-village')
   playSound('build-bridge',.55)
  }else playSound('build-'+event.build)
  const tokens=layer.querySelectorAll('.buildToken')
  const fade=[{opacity:0},{opacity:1,offset:.12},{opacity:1,offset:.7},{opacity:0}]
  if(!still){
   layer.querySelector('.buildBanner').animate(fade,{duration:duration*.91,fill:'both'})
   tokens.forEach((token,i)=>{
    const end=travel(token,document.querySelector(token.dataset.target))
    token.animate([
     {transform:'translateY(-24%) scale(.55)',opacity:0},
     {transform:'translateY(4%) scale(1.08)',opacity:1,offset:.15},
     {transform:'none',opacity:1,offset:.24},
     {transform:'none',opacity:1,offset:.72},
     {transform:end,opacity:.95,offset:.97},
     {transform:end,opacity:0}
    ],{duration:duration-i*110,delay:i*110,easing:'ease-in-out',fill:'both'})
   })
  }
  await layer.animate(still?[{opacity:1},{opacity:1}]:fade,{duration}).finished.catch(()=>{})
  if(!layer.isConnected)return
  layer.remove()
  if(!still)for(const token of tokens){
   document.querySelector(token.dataset.target)?.animate([
    {filter:'brightness(1.65) drop-shadow(0 0 7px #ffea83)'},
    {filter:'brightness(1.05) drop-shadow(0 0 2px #ffea83)'}
   ],{duration:420,iterations:2,direction:'alternate'})
  }
 }
 async function show(source,items,draw,lossTo){
  const layer=document.createElement('div')
  overlay=layer
  layer.className=lossTo?'rewardLayer loss':'rewardLayer'
  layer.setAttribute('role','status')
  layer.innerHTML=`<strong>${esc(source)}</strong><div>${items.map(item=>
   `<div class="rewardCard ${draw?'newCard':''}">${item.image}<b>${esc(item.label)}</b></div>`
  ).join('')}</div>`
  document.body.append(layer)
  const still=reduced()
  const flights=items.map(({target,amount},i)=>{
   // 수량 표시는 카드가 도착할 때 바꾼다. 도중에 보드가 바뀌면 최신 렌더를 유지한다.
   const counter=document.querySelector(target+' b')
   const actual=counter?.textContent
   if(counter&&amount&&!still&&!lossTo)counter.textContent=Math.max(0,Number(actual)-amount)
   const card=layer.querySelectorAll('.rewardCard')[i]
   const start=draw?travel(card,document.querySelector('.drawPile'))+' rotateY(180deg)':'scale(.45)'
   const hand=document.querySelector(target)
   const player=lossTo&&document.querySelector(`.captain[data-player="${lossTo}"]`)
   const end=travel(card,lossTo?(source.startsWith('도둑')&&document.querySelector('.bandit')||player):hand)
   const frames=still?[{opacity:1},{opacity:1}]:lossTo?[
    {transform:travel(card,hand)+' rotate(-9deg)',opacity:1},
    {transform:'translateY(-4%) scale(1.05) rotate(3deg)',opacity:1,offset:.33},
    {transform:'scale(1)',opacity:1,offset:.62},
    {transform:end+' rotate(12deg)',opacity:.8,offset:.94},
    {transform:end+' scale(.2)',opacity:0}
   ]:[
    {transform:start,opacity:draw?1:0,offset:0},
    ...(draw?[{transform:'translate(0,0) scale(1) rotateY(180deg)',opacity:1,offset:.18}]:[]),
    {transform:'translate(0,0) scale(1.04) rotateY(0deg)',opacity:1,offset:draw?.34:.24},
    {transform:'scale(1)',opacity:1,offset:.67},
    {transform:end,opacity:.95,offset:.97},
    {transform:end,opacity:0}
   ]
   if(lossTo&&!still)hand?.animate([
    {filter:'brightness(1.35)',boxShadow:'0 -6px 26px #ff5139',borderColor:'#ff7455'},
    {filter:'brightness(1)'}
   ],{duration:650})
   const motion=card.animate(frames,{duration:still?1100:draw?1780:1510,delay:still?0:i*65,fill:'both',easing:'ease-in-out'})
   return motion.finished.then(()=>{
    if(counter?.isConnected)counter.textContent=actual
    if(layer.isConnected&&!lossTo)flash(document.querySelector(target))
   },()=>{})
  })
  await Promise.all(flights)
  layer.remove()
 }
 function update(d,me){
  if(d.phase==='대기'){
   reset()
   previous={phase:d.phase,room:d.room,id:d.id,logSeq:0,seq:0,cards:0}
   return queue
  }
  const receipts=d.receipts||[]
  const key=[d.room,d.round,d.id].join('/')
  const starting=previous?.phase==='대기'&&previous.room===d.room&&previous.id===d.id
  if(!starting&&previous?.key!==key)reset()
  const prior=previous
  previous={key,logSeq:d.log[0]?.seq||0,seq:receipts.at(-1)?.seq||0,cards:d.cards.length,phase:d.phase,
   bridge:me.bridges.length,city:me.cities.length,village:me.villages.length}
  // 중간 접속 시 손에 있던 카드를 다시 지급하는 것처럼 보이지 않게 한다.
  if(!prior)return queue
  const current=generation
  function enqueue(effect,...args){
   queue=queue.then(()=>current===generation&&effect(...args))
  }
  const builds=d.log.filter(e=>e.build&&e.seq>prior.logSeq)
  // 이미 열린 방의 이전 서버 기록에는 이름과 건설 종류만 있다.
  const recent=new Map()
  const scenes=[]
  for(const e of builds){
   const p=e.builder?d.players.find(p=>p.id===e.builder):
    d.players.find(p=>p.name===e.msg.slice(0,e.msg.lastIndexOf(' · ')))
   if(!p)continue
   let event=e
   if(!e.builder){
    const key=p.id+e.build,index=(recent.get(key)||0)+1
    recent.set(key,index)
    event={...e,site:(e.build==='city'?p.cities:p.villages).at(-index),link:p.bridges.at(-index)}
   }
   scenes.push({event,p})
  }
  for(const {event,p} of scenes.reverse())enqueue(showBuild,event,p,p.id===me.id)
  for(const event of receipts){
   if(event.seq<=prior.seq)continue
   const items=event.amounts.flatMap((n,i)=>n?[{
    amount:n,label:d.goods[i]+(event.lossTo?' −':' +')+n,image:art(i),target:`.resource[data-good="${i}"]`
   }]:[])
   enqueue(show,event.source,items,false,event.lossTo)
  }
  for(const {name} of d.cards.slice(prior.cards)){
   enqueue(show,'발전 카드 획득',[{label:name,image:face(name),target:'.vault'}],true)
  }
  if(prior.phase==='항해'){
   for(const action of ['bridge','city','village','cards']){
    if(previous[action]<=prior[action])continue
    const recipe=document.querySelector(`.recipe[data-sea="${action==='cards'?'buy':action}"]`)
    if(!recipe)continue
    const badge=document.createElement('span')
    badge.className='built'
    badge.textContent=action==='cards'?'✓ 구매 완료':action==='city'?'✓ 승급 완료':'✓ 건설 완료'
    recipe.append(badge)
    flash(recipe)
    setTimeout(()=>badge.remove(),1350)
   }
  }
  return queue
 }
 return {update,reset,get finished(){return queue}}
}
