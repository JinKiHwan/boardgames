// a, b는 테이블에서 보이는 왼쪽과 오른쪽 끝이다. null은 닫힌 끝이다.
const colors=['노랑','초록','보라','빨강','파랑']
const rainbow=colors.length
function deck(){
 const cards=[]
 function add(kind,a,b){cards.push({id:cards.length,kind,a,b})}
 for(let i=0;i<10;i++){
  add('head',null,i%5)
  add('tail',i%5,null)
 }
 add('head',null,rainbow)
 add('tail',rainbow,null)
 // 다섯 색의 모든 쌍을 두 번 넣고 여덟 쌍을 한 번씩 더 넣는다.
 for(let i=0;i<28;i++)add('body',i%5,(i+1+Math.floor(i/5)%2)%5)
 return cards
}
const flip=line=>line.slice().reverse().map(c=>({...c,a:c.b,b:c.a}))
const fits=(a,b)=>a!==null&&b!==null&&(a===b||a===rainbow||b===rainbow)
function moves(lines,card){
 const sides=lines.flatMap((line,i)=>[{line,i},{line:flip(line),i}])
 const left=sides.filter(x=>fits(x.line.at(-1).b,card.a))
 const right=sides.filter(x=>fits(card.b,x.line[0].a))
 const choices=[]
 function add(l,r){
  if(l&&r&&l.i===r.i)return
  let line=[...l?.line||[],card,...r?.line||[]]
  const start=line[0],end=line.at(-1)
  const complete=start.a===null&&end.b===null
  if(complete&&(line.length<3||start.kind===end.kind))return
  if(start.kind==='tail'||end.kind==='head')line=flip(line)
  const from=[l,r].filter(Boolean).map(x=>x.i)
  choices.push({from,line,complete})
 }
 for(const l of left){
  add(l,null)
  for(const r of right)add(l,r)
 }
 for(const r of right)add(null,r)
 if(!choices.length)add(null,null)
 // 먼저 가장 긴 완성 후보를 보여 주고, 다른 수는 직접 비교할 수 있게 둔다.
 return choices.sort((a,b)=>Number(b.complete)-Number(a.complete)||b.line.length-a.line.length)
}
function play(table,choice){
 const {line,complete,from}=choice
 const at=from.length?Math.min(...from):table.length
 const next=table.filter((_,i)=>!from.includes(i))
 if(!complete)next.splice(at,0,line)
 return next
}

// 편집 중에도 카드는 항상 한 곳에만 있다. 선택한 카드는 원래 줄에서 빼 둔다.
const complete=line=>line[0].a===null&&line.at(-1).b===null
function connect(left,right){
 if(!fits(left.at(-1).b,right[0].a))return null
 const line=left.concat(right)
 if(complete(line)&&(line.length<3||line[0].kind===line.at(-1).kind))return null
 return line[0].kind==='tail'||line.at(-1).kind==='head'?flip(line):line
}
function edit(table,choice,drawn){
 let lines=play(table,{...choice,complete:false})
 let held=null,targets=[],back=[],origin
 function pick(id,whole){
  const i=lines.findIndex(row=>row.some(c=>c.id===id))
  if(i<0||held)throw '다시 옮길 카드를 고르세요.'
  const row=lines[i],j=row.findIndex(c=>c.id===id)
  origin=lines
  held=whole?row:[row[j]]
  const halves=whole?[]:[row.slice(0,j),row.slice(j+1)].filter(part=>part.length)
  lines=lines.slice()
  lines.splice(i,1,...halves)
  update()
 }
 function update(){
  targets=lines.map(row=>{
   const reversed=flip(held)
   return [connect(held,row)||connect(reversed,row),connect(row,held)||connect(row,reversed)]
  })
 }
 function drop(pos){
  if(!held||!Number.isInteger(pos))throw '먼저 카드를 고르세요.'
  const i=Math.floor(pos/2)
  const joined=targets[i]?.[pos%2]
  if(pos!==-1&&!joined)throw '색과 방향이 맞는 곳을 고르세요.'
  back.push(origin)
  if(back.length>100)back.shift()
  lines=lines.slice()
  if(pos===-1)lines.push(held)
  else lines[i]=joined
  held=null;targets=[]
 }
 function issue(){
  if(held)return '고른 카드를 놓아 주세요.'
  if(lines.filter(complete).length>1)return '한 차례에 한 마리만 완성할 수 있어요.'
  const fresh=lines.find(row=>row.some(c=>c.id===drawn.id))
  if(fresh.length===1&&moves(lines.filter(row=>row!==fresh),drawn).some(m=>m.from.length))
   return '이번에 뽑은 카드를 연결해 주세요.'
  return ''
 }
 function act(action,value){
  switch(action){
   case 'pickCard':return pick(value,false)
   case 'pickRow':return pick(value,true)
   case 'drop':return drop(value)
   case 'flip':
    if(!held)throw '먼저 카드를 고르세요.'
    held=flip(held);update();return
   case 'undo':
    if(!held&&!back.length)throw '되돌릴 변경이 없습니다.'
    lines=held?origin:back.pop()
    held=null;targets=[];return
   default:throw '편집 명령을 확인하세요.'
  }
 }
 function view(){
  return {lines,held,targets:targets.map(pair=>pair.map(Boolean)),canUndo:!!(held||back.length),issue:issue()}
 }
 function finish(){
  const problem=issue()
  if(problem)throw problem
  const won=lines.find(complete)
  const line=won||lines.find(row=>row.some(c=>c.id===drawn.id))
  return {table:lines.filter(row=>row!==won),line,complete:!!won}
 }
 return {act,view,finish}
}
module.exports={deck,moves,play,colors,edit}
