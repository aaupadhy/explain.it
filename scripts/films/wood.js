// Successive changes of scale, from the wet wall to the tracheid network.
const wide=win(1.56,2.23),bubble=win(3.21,3.59)
const x=800, dx=mix(160,183,wide), w=mix(192,72,wide), top=130, bottom=792
function vessel(col,y1,y2){
 const mid=x+col*dx
 const wall=sample(u=>[mid+w*Math.tanh(Math.sin(u)*3),mix(y1,y2,(1-Math.cos(u))/2)],0,Math.PI*2,96)
 area(wall,'blue',.17*wide)
 path(wall,'mint',6,.75*wide)
 path(wall.map(([a,b])=>[mid+(a-mid)*.86,b]),'blue',3,.45*wide)
}
const linked=1-wide
if(linked>0){
  const u=win(.02,.42)
  rect(x-w,top,2*w,bottom-top,'blue',.17*linked)
  for(const d of [-1,1])line(x+d*w,top,x+d*w,bottom,'mint',8,linked)
  path(sample(v=>[x+v*w,top+53*(1-v*v)],-1,1),'blue',8,linked)
  text('Lower pressure',x,64,41,'blue',linked)
  const group=win(.8,1.16)
  for(let i=0;i<7;i++){
    const y=251+i*87-u*42
    for(let j=-1;j<=1;j++){
      const cx=x+j*94+11*Math.sin(i*13+j*24+t*12),cy=y+Math.cos(i*14+j*4+t*7)*10
      const fade=linked*win(.02+i*.016,.29+i*.022)
      dot(cx,cy,23,'blue',fade*.87)
      dot(cx-17,cy-16,11,'ink',fade);dot(cx+14,cy-18,11,'ink',fade)
      if(i<6)line(cx,cy+22,cx,cy+56,'blue',4,group*fade,7)
      if(j<1)line(cx+27,cy,cx+59,cy,'blue',4,group*fade,7)
    }
  }
  for(let j=0;j<3;j++)arrow(1121,360+185*j,1121,227+185*j,'blue',6,win(.47+j*.17,.77+j*.17)*linked)
  text('Cohesion',301,391,56,'ink',group*linked,'center','serif')
  line(431,387,682,402,'soft',3,group*linked)
  text('A pull at the leaf',1218,137,40,'blue',win(.05,.29)*linked)
}
if(wide>0){
 for(const col of [-1,1])for(const [a,b] of [[-290,105],[124,773],[792,1160]])vessel(col,a,b)
 vessel(0,-193,261);vessel(0,281,611);vessel(0,631,1082)
 const junctions=[218,329,537,684]
 for(const y of junctions)for(const d of [-1,1]){
    const cx=800+dx*d/2
    line(cx-32,y,cx+32,y,'blue',16,.33*wide)
    for(let i=0;i<5;i++)dot(cx,y-16+8*i,2.4,'mint',wide)
 }
 rect(0,0,1600,900,'bg',1-wide)
 text('Xylem',245,129,61,'ink',wide,'center','serif')
 text('One tracheid',245,401,43,'mint',win(2.18,2.53))
 line(373,402,714,440,'mint',3,win(2.18,2.53))
 text('Porous wall',1300,200,40,'blue',win(2.58,2.84))
 line(1188,221,909,323,'blue',3,win(2.58,2.84))
 if(bubble>0){
   const shape=sample(a=>[800+50*bubble*Math.sin(a),451+115*bubble*Math.cos(a)],0,Math.PI*2)
   area(shape,'bg',.93);path(shape,'coral',6,bubble)
   text('Gas',800,451,35,'coral',bubble)
   text('Blocked',333,549,42,'coral',bubble)
   line(416,541,742,489,'coral',3,bubble)
 }
  const pathA=[[800,846],[800,684],[617,684],[617,537],[800,537],[800,329],[617,329],[617,218],[800,218],[800,70]]
  // Adjacent cells must overlap both end regions for a route around a gas-filled cell.
 const bypass=[[800,846],[800,684],[617,684],[617,537],[617,329],[617,218],[800,218],[800,70]]
 function trace(vertices,u,opacity){
   const lengths=vertices.slice(1).map(([x,y],i)=>Math.hypot(x-vertices[i][0],y-vertices[i][1]))
   const total=lengths.reduce((a,b)=>a+b,0)
   function along(f){
     let len=clamp(f)*total
     for(let i=0;i<lengths.length;i++){
       if(len<=lengths[i]){
         const [x,y]=vertices[i],[a,b]=vertices[i+1]
         return [mix(x,a,len/lengths[i]),mix(y,b,len/lengths[i])]
       }
       len-=lengths[i]
     }
     return vertices.at(-1)
   }
   const pts=sample(along,0,u,182)
   path(pts,'gold',6,opacity)
   if(u>.01)arrow(...along(u-.038),...along(u),'gold',6,opacity)
   for(let i=0;i<11;i++){
     const f=((t*1.1+i/11)%1)
     if(f<u)point(...along(f),'gold',6,opacity)
   }
 }
 trace(pathA,win(2.35,2.91),wide*(1-win(3.01,3.23)))
 trace(bypass,win(3.99,4.54),win(3.99,4.08))
 text('A second path',298,665,42,'gold',win(4.16,4.49))
 line(466,663,603,650,'gold',3,win(4.16,4.49))
}
if(t<1){const a=win(.015,.09,p),s=words.includes('subtract')?at('subtract'):.24,answer=words.includes('We get')?at('We get'):.48;rect(442,770,716,91,'bg',.93*a,8);text(p<s?'101 kPa':p<answer?'101 − 1,440 kPa':'101 − 1,440 = −1,339 kPa',800,816,40,'gold',a)}