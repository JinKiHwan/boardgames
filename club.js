const club=(()=>{
 const names={snake:'무지개 뱀',bid:'눈치게임',voyage:'빌리지워',wolf:'늑대의 흔적'}
 const url=new URL(location.href)
 let room=url.searchParams.get('room')||'',game='voyage',signature=''
 const el=id=>document.getElementById(id)
 const nickname=el('nick')
 nickname.value=localStorage.getItem('clubNick')||''
 function name(){
  const value=nickname.value.trim()
  if(!value){nickname.focus();nickname.reportValidity();return ''}
  localStorage.setItem('clubNick',value)
  return value
 }
 el('join').onsubmit=e=>{
  e.preventDefault()
  const user=name()
  if(user)send('create',{name:user,title:el('roomName').value,game,expanded:game==='voyage'&&el('six').checked})
 }
 document.addEventListener('click',e=>{
  const b=e.target.closest('button')
  if(!b)return
  if(b.dataset.game){
   game=b.dataset.game
   for(const item of document.querySelectorAll('.cover'))item.setAttribute('aria-pressed',item===b)
   el('expand').hidden=game!=='voyage'
  }
  if(b.dataset.enter){
   const user=name()
   if(user)send('join',user,b.dataset.enter)
   else el('notice').textContent='입장할 닉네임을 입력하세요.'
  }
  if(b.id==='copyRoom'){
   const field=el('inviteLink')
   field.hidden=false;field.select()
   try{if(document.execCommand('copy')){field.hidden=true;b.textContent='링크 복사됨'}}catch{}
  }
 })
 function roomRow(row){
  const max=row.max||10,open=row.phase==='대기'&&row.count<max
  return `<div class="roomRow"><span class="thumb ${row.game}"></span>
   <div><small>${names[row.game]} · #${row.room}</small><b>${esc(row.title)}</b></div>
   <span>${row.count} / ${max}명</span>
   <button class="subtle" data-enter="${row.room}" data-kind="${row.game}" ${open?'':'disabled'}>${open?'입장':row.phase==='대기'?'정원 마감':'진행 중'}</button></div>`
 }
 function home(d){
  const rows=d.rooms||[]
  document.title='밤의 보드클럽'
  el('online').textContent=d.rooms?'실시간 · '+d.count+'명 접속':'서버 연결을 확인하세요'
  const key=JSON.stringify([room,rows])
  if(key===signature)return
  signature=key
  el('total').textContent=rows.length
  const invite=rows.find(x=>x.room===room)
  el('invited').hidden=!room
  el('invited').innerHTML=invite?'<strong>초대받은 방</strong>'+roomRow(invite):'<p>초대받은 방이 닫혔습니다.</p>'
  el('rooms').innerHTML=rows.map(roomRow).join('')||'<div class="emptyRooms">아직 열린 방이 없습니다. 첫 번째 방을 만들어 보세요.</div>'
 }
 function setRoom(id){
  room=id||''
  if(room)url.searchParams.set('room',room)
  else url.searchParams.delete('room')
  if(location.href!==url.href)history.replaceState(null,'',url)
 }
 function header(d){
  if(!d.key)return
  setRoom(d.room)
  document.querySelector('.brand').innerHTML=icon('moon')+names[d.game]
  el('chatTitle').textContent=cardTableGame.handles(d.game)?'테이블 채팅':'마을 채팅'
  el('tools').innerHTML=`<b>${esc(d.title)} <small>#${d.room}</small></b><input id="inviteLink" aria-label="초대 링크" readonly hidden>
  <button id="copyRoom" class="subtle">초대 링크 복사</button>`
  el('inviteLink').value=location.href
 }
 return {home,header,setRoom,get room(){return room},get game(){return game}}
})()
