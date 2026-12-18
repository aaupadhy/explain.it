const x=n=>800+(n-3)*177, y=510
const plate=win(.23,.76)*(1-win(2.03,2.39)), set=win(2.28,2.55)
const formal=win(3.01,3.44),ask=win(3.99,4.39)
line(x(0),y,x(6),y,'soft',5)
for(let i=0;i<=6;i++){
  line(x(i),y-12,x(i),y+12,'soft',4)
  text(i,x(i),y+68,40,'soft')
}
for(const v of [1,5])point(x(v),y,'gold',14)
const top=263*plate+163
if(plate>0){
  const holes=[x(0)-46,x(1),x(5),x(6)+46]
  for(let i=0;i<3;i++){
    const a=holes[i]+(i===0?0:42),b=holes[i+1]-(i===2?0:42)
    rect(a,top,b-a,116,'soft',plate*.44,14)
    for(let u=a+10;u<b-58;u+=31)line(u,top+105,u+43,top+13,'ink',3,plate*.31)
  }
  for(const d of [-1,1])line(800+d*18,top+45,800-d*18,top+81,'coral',7,win(.72,1.12)*plate)
  text('3',800,355,52,'coral',win(.74,1.11)*plate)
  arrow(800,386,800,top-3,'coral',5,win(.74,1.11)*plate)
}
const chosen=i=>i===0?1+win(2.55,2.94)*.55:5-win(2.62,2.96)*1.22
const a=x(chosen(0)),b=x(chosen(1))
line(a,y,b,y,'mint',10,set)
point(a,y,'mint',14,set);point(b,y,'mint',14,set)
const travel=win(2.27,3.14)
point(mix(a,b,travel),y,'ink',10,set)
text('Can you choose it?',800,163,59,'ink',plate,'center','serif')
text('Same pricing rule   ·   Only 1 L or 5 L allowed',800,735,41,'soft',plate)
text('Every point in between',800,275,61,'mint',set*(1-formal),'center','serif')
text('Convex choices',800,233,52,'mint',formal*(1-ask))
text('Convex cost',800,150,52,'gold',formal*(1-ask))
text('Convex optimization',800,739,63,'ink',formal*(1-ask),'center','serif')
rect(0,0,1600,900,'bg',ask)
text('Can a small test settle a big question?',800,374,64,'ink',ask,'center','serif')
line(252,547,1348,547,'soft',3,ask*.52)
rect(782,484,110,126,'blue',ask*.15,4)
point(837,547,'gold',14,ask)
