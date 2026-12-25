const http=require('node:http'), {randomInt}=require('node:crypto')
const {readFileSync}=require('node:fs')
const files=new Map([
 ['/club-cards.webp','club-cards.webp'],['/card-table.css','card-table.css'],['/card-table.js','card-table.js'],
 ['/moon-cards.webp','moon-cards.webp'],['/wolf-table.css','wolf-table.css'],
 ['/development.webp','development.webp'],['/bandit.webp','bandit.webp'],
 ['/dice-roll.mp3','dice-roll.mp3'],['/village-war.mp3','village-war.mp3'],
 ['/rewards.js','rewards.js'],
 ['/build-bridge.mp3','build-bridge.mp3'],['/build-village.mp3','build-village.mp3'],['/build-city.mp3','build-city.mp3'],
 ['/resources.webp','resources.webp'],['/village-war.css','village-war.css'],
 ['/islands.webp','islands.webp'],
 ['/villages.webp','villages.webp'],
 ['/', 'index.html'],['/game.css','game.css'],['/game.js','game.js'],
 ['/club.css','club.css'],['/club.js','club.js'],['/voyage.js','voyage.js'],['/harbor.webp','harbor.webp'],
 ['/village.webp','village.webp'],['/roles.webp','roles.webp'],['/places.webp','places.webp'],
 ['/detective.webp','detective.webp'],['/minion.webp','minion.webp']
])
const types={html:'text/html; charset=utf-8',css:'text/css',js:'text/javascript',webp:'image/webp',mp3:'audio/mpeg'}

const {createRoom}=require('./card-room')
const games={snake:()=>createRoom('snake'),bid:()=>createRoom('bid'),wolf:require('./wolf'),voyage:require('./voyage-server')}
const rooms=new Map()
function list(){
 const open=[]
 for(const [room,entry] of rooms){
  const status=entry.play({})
  if(!status.count){rooms.delete(room);continue}
  open.push({room,game:entry.game,title:entry.title,...status})
 }
 return {rooms:open.reverse(),phase:'대기',count:open.reduce((sum,x)=>sum+x.count,0)}
}
setInterval(list,1000).unref()
function handle(input){
 const {a,v,key}=input
 let room=input.room
 if(a==='create'){
  if(!Object.hasOwn(games,v?.game)||typeof v.game!=='string')throw '게임을 선택하세요.'
  if(rooms.size>=80)throw '열린 방이 너무 많습니다.'
  const title=String(v.title||'').trim().slice(0,24)
  do{room=String(randomInt(100000,1000000))}while(rooms.has(room))
  const play=games[v.game](v.expanded===true?6:4)
  const joined=play({a:'join',v:v.name})
  rooms.set(room,{game:v.game,title:title||joined.players[0].name+'의 방',play})
  return {...joined,room,game:v.game,title:rooms.get(room).title}
 }
 const entry=rooms.get(room)
 if(!entry||!key&&a!=='join'){
  if(a==='join')throw '이미 닫힌 방입니다.'
  return list()
 }
 const result=entry.play(input)
 if(!result.key)return list()
 return {...result,room,game:entry.game,title:entry.title}
}
const server=http.createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store')
 const path=req.url.split('?')[0]
 if(req.method==='GET'&&files.has(path)){
  const file=files.get(path),ext=file.split('.').pop()
  try{
   const contents=readFileSync(__dirname+'/'+file)
   res.setHeader('Content-Type',types[ext])
   if(ext==='webp'||ext==='mp3')res.setHeader('Cache-Control','public, max-age=86400')
   return res.end(contents)
  }catch{res.writeHead(404);return res.end()}
 }
 if(req.url!=='/api'||req.method!=='POST'||req.headers['content-type']!=='application/json'){res.writeHead(404);return res.end()}
 res.setHeader('Content-Type','application/json')
 try{
  let body=''
  req.setEncoding('utf8')
  for await(const part of req){body+=part;if(body.length>4096)throw '입력이 너무 깁니다.'}
  res.end(JSON.stringify(handle(JSON.parse(body))))
 }catch(e){res.end(JSON.stringify({error:typeof e==='string'?e:'요청 오류'}))}
})
if(require.main===module){
 const port=Number(process.argv[2]||31)
 server.listen(port,'0.0.0.0',()=>console.log('http://localhost:'+port))
}
module.exports={handle,server}
