// Follow the top of the water as the camera backs away.
const shrink=win(2.45,2.91), scale=mix(45,6,shrink), floor=708, x=mix(812,590,shrink), tube=mix(88,23,shrink)
const rise=win(.56,1.31)*4.2+win(1.52,2.04)*6.1
const level=floor-rise*scale, rim=floor-13.35*scale
const pool=mix(290,365,shrink), edge=mix(1312,818,shrink)
rect(pool,floor,edge-pool,130,'blue',.28,3)
line(pool,floor,x-tube,floor,'blue',6)
line(x+tube,floor,edge,floor,'blue',6)
rect(x-tube,level,tube*2,floor-level+1,'blue',.29)
line(x-tube,level,x+tube,level,'blue',6)
path([[pool,floor-27],[pool,838],[edge,838],[edge,floor-27]],'soft',5)
path([[x-tube,floor+76],[x-tube,rim],[x+tube,rim],[x+tube,floor+76]],'ink',6)
for (let i=0;i<65;i++){
  const u=(i*39%67)/67,v=(i*31%71)/71
  dot(x+(u-.5)*tube*1.66, mix(rim+12,level-12,v),3.3,'gold',.65*(1-win(.46+u*1.02,.83+u*1.38)))
}
const air=win(.97,1.12)*(1-shrink)
for (const dir of [-1,1])for(let i=0;i<3;i++){
  const a=x+dir*(212+i*101)
  arrow(a,floor-130,a,floor-17,'gold',6,air)
}
text('Air pushes down',411,487,40,'gold',air)
text('Less air inside',1048,291,38,'soft',win(.48,.62)*(1-win(1.41,1.61)),'left')
text('Vacuum',1030,166,39,'ink',win(1.61,1.88)*(1-shrink),'left')
line(1002,166,915,194,'soft',3,win(1.61,1.88)*(1-shrink))
const ht=win(.82,1.13),tick=x+tube+68
line(tick,level,tick,floor,'blue',3.6,ht)
for(const y of [floor,level])line(tick-15,y,tick+15,y,'blue',3.6,ht)
text(rise.toFixed(1)+' m',tick+28,(level+floor)/2-51*(1-shrink),40,'blue',ht,'left')
tex('balance',360,220,64,win(2,2.24)*(1-win(2.4,2.55)))
text('At sea level',360,119,39,'soft',win(2,2.24)*(1-shrink))
const H=100*scale, root=1090, top=floor-H
if(shrink>0){
  const h=H*shrink
  area([[root-64,floor],[root-33,floor-37],[root-8,top],[root+8,top],[root+33,floor-37],[root+64,floor]],'gold',.36*shrink)
  for(let i=0;i<45;i++){
    const v=i/45, a=(1+Math.sin(i*26)*.18)*Math.sqrt(v)*196
    const y=top+8+H*.78*v,dir=i%2?1:-1
    const end=[root+a*dir,y-25+21*Math.sin(i*4)]
    line(root,y,...end,'mint',5,shrink*.72)
    area([[root,y-46],end,[root+dir*a*.24,y+20],[root,y]],'mint',.31*shrink)
    for(let j=1;j<5;j++)line(root+a*j*.19*dir,y-j*4,root+a*(j*.19+.13)*dir,y-31-j*5,'mint',4,shrink*.58)
  }
  line(856,floor,1285,floor,'soft',4,shrink)
  line(1392,floor,1392,top,'mint',4,shrink)
  for (const y of [floor,top])line(1377,y,1407,y,'mint',4,shrink)
  text('100 m',1421,(floor+top)/2,40,'mint',shrink,'left')
  line(tick,level,1392,level,'blue',3,shrink*.64,10)
  text('The limit of a push',436,269,57,'ink',win(2.69,2.94),'center','serif')
  arrow(411,340,564,level-22,'blue',4,shrink)
}
