// The opening between wet fibers and the two ends of the line have the same anchors.
const rope=win(1,1.15)*(1-win(1.95,2.11)), narrow=win(4.31,4.7)
const drop=win(.36,.84)*(1-win(1.02,1.21))+.018+1.15*win(1.43,1.83)-.16*win(2,2.5)
const split=win(3.82,4.28)
const x=800-255*split,y=390+84*split, a=273-90*split, k=mix(drop/2.38,1/(2.3-1.15*narrow),split)
const r=a/k, angle=Math.asin(k),top=y-r*Math.cos(angle)
const height=u=>top+Math.sqrt(r*r-u*u)
const curve=sample(u=>[x+u,height(u)],-a,a)
const wet=1-rope
area([...curve,[x+a,905],[x-a,905]],'blue',.24*wet)
for(const d of [-1,1]){
  const edge=x+d*a
  rect(edge-(d<0?135:0),y-13,135,564,'mint',.18*wet,9)
  for(let i=0;i<8;i++){
    path(sample(q=>[edge+d*(9+i*16+5*Math.sin(q/21+i*2)),y+q],-8,547,23),'mint',2.6,.33*wet)
  }
  line(edge,y-12,edge,918,'mint',7,wet)
  line(edge,y-201,edge,725,'gold',19,rope*.8)
  for(let i=0;i<5;i++){
    const v=i/5
    area([[edge,88+92*v],[edge-87*(.3+v),223+108*v],[edge+87*(.3+v),223+108*v]],'mint',.49*rope)
  }
}
const label=1-win(.9,1.1), evaporate=win(.31,.45)*(1-win(.75,.89))
for(let i=0;i<22;i++){
  const u=((i*.637+t*1.94)%1)
  const dx=Math.sin(i*75)*.86*a
  dot(x+dx+14*Math.sin(7*u+i),height(dx)-u*165,6,'blue',Math.sin(Math.PI*u)*evaporate)
}
text('Air',x,171,52,'ink',label,'center','serif')
text('Water',x,687,54,'blue',wet,'center','serif')
text('Wet wall',240,577,41,'mint',label)
line(315,557,425,495,'mint',3,label)
path(curve,'blue',8,wet);path(curve,'gold',9,rope)
const tension=win(1.17,1.35)*(1-.74*split)
for(const d of [-1,1]){
 const edge=x+d*a, len=194,dx=len*Math.cos(angle)*d, up=len*k
 arrow(edge,y,edge+dx,y-up,'gold',7,tension)
 const comp=win(1.52,1.67)*tension
 line(edge+dx,y-up,edge,y-up,'gold',3,comp,8)
 arrow(edge,y,edge,y-up,'mint',6,comp)
 point(edge,y,'gold',10)
}
text('Meniscus',1148,253,44,'blue',win(.77,.94)*label)
line(1067,293,931,height(131)-17,'blue',3,win(.77,.94)*label)
text(rope>.5?'Supports pull up on rope':'Walls pull up on surface',800,170,42,'mint',win(1.54,1.89)*(1-win(2.79,2.98)),'center','serif')
const force=win(2.91,3.19)*(1-split)
text('Air pushes down',800,139,43,'gold',force,'center')
text('Water pushes up',800,761,43,'blue',force,'center')
for(let i=-2;i<=2;i++){
 const u=i*76,hy=height(u)
 arrow(x+u,hy-175,x+u,hy-15,'gold',6,force)
 arrow(x+u,hy+106,x+u,hy+15,'blue',6,force)
}
const center=y-r*Math.cos(angle)
line(x,center,x+a*.73,height(a*.73),'ink',4,split)
dot(x,center,7,'ink',split)
text('R',x+a*.52,center+r*.48,45,'ink',split,'center','serif')
text('Example radius',1235,177,43,'soft',split)
text(Math.round((2-narrow)*100)+' nm',1235,259,58,'mint',split)
tex('laplace',1235,419,59,split)
text('Pressure difference',1235,558,41,'soft',split)
text('≈ '+Math.round(1440/(2-narrow))+' kPa',1235,641,63,'gold',split)
text('Water at 25 °C   ·   γ ≈ 0.072 N/m',1235,768,29,'soft',split)
const need=win(5.06,5.35)
rect(90,0,860,912,'bg',need)
text('A 100 m column',439,189,61,'ink',need,'center','serif')
tex('column',439,330,58,need)
text('≈ 981 kPa',439,459,64,'blue',need)
const scale=.4
for(const [n,col,side] of [[981,'blue',0],[1440,'gold',1]]){
  const base=569+side*83
  rect(158,base,1440*scale,38,'soft',need*.16,7)
  rect(158,base,scale*n*win(5.13+side*.21,5.36+side*.21),38,col,need,7)
}
text('Gravity alone',438,744,37,'blue',win(5.29,5.45))
