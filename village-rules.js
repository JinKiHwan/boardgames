// 비용과 수량은 언제나 goods와 같은 순서다.
const goods=['벼','철','나무','양','벽돌']
const costs={
 bridge: [0,0,1,0,1],
 village:[1,0,1,1,1],
 city:   [3,2,0,0,0],
 card:   [1,1,0,1,0]
}
const deck=()=>Object.entries({기사:14,독점:2,'자원 발견':2,'도로 건설':2,승점:5})
 .flatMap(([name,n])=>Array(n).fill(name))
const buildings=p=>p.villages.concat(p.cities)
const points=p=>p.cards.filter(c=>c.name==='승점').length

// 출발점을 모두 시도한다. 같은 다리는 두 번 셀 수 없고, 상대 건물은 종점으로만 쓴다.
function longestRoad(edges,bridges,blocked){
 const adjacent=new Map()
 for(const id of bridges){
  const [a,b]=edges[id]
  for(const [from,to] of [[a,b],[b,a]]){
   if(!adjacent.has(from))adjacent.set(from,[])
   adjacent.get(from).push({id,to})
  }
 }
 let longest=0
 const used=new Set()
 function walk(node){
  longest=Math.max(longest,used.size)
  if(longest===bridges.length||used.size&&blocked.has(node))return
  for(const {id,to} of adjacent.get(node)){
   if(used.has(id))continue
   used.add(id)
   walk(to)
   used.delete(id)
  }
 }
 for(const node of adjacent.keys())walk(node)
 return longest
}
function award(players,stat,min,holder){
 const best=Math.max(...players.map(p=>p[stat]))
 if(best<min)return null
 const leaders=players.filter(p=>p[stat]===best)
 if(leaders.includes(holder))return holder
 return leaders.length===1?leaders[0]:null
}
function score(players,edges,changed){
 if(changed){
  for(const p of players){
   const blocked=new Set(players.filter(q=>p!==q).flatMap(buildings))
   p.road=longestRoad(edges,p.bridges,blocked)
  }
 }
 const road=award(players,'road',5,players.find(p=>p.longest))
 const army=award(players,'knights',3,players.find(p=>p.army))
 for(const p of players){
  p.longest=p===road
  p.army=p===army
  p.score=p.villages.length+2*p.cities.length+2*p.longest+2*p.army
 }
}
module.exports={goods,costs,deck,buildings,points,longestRoad,score}
