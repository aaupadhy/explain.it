const b=Math.min(20,Math.floor(t-(p===1?.00001:0)))
const word=(s,f)=>words.includes(s)?at(s):f
const title=(s,x,y,z=54,k='ink',a=1)=>text(s,x,y,z,k,a,'center','serif')
const number=x=>String(quantize(x,2)).replace('-','−')
const cash=x=>'$'+Math.abs(x).toFixed(2)
const bill=x=>(x-3)**2
const gold=(x,r)=>bill(x)+r*(x-2)
const baseOpt=r=>Math.max(0,3-r/2)
const floor=r=>gold(baseOpt(r),r)
const X=x=>165+196*(x-.5),Y=h=>615-86*h
if(b<4){
 const x=b===0?2+win(.46,.82,p):b===1?3-1.5*win(.17,.75,p):b===2?1.5+win(.01,.24,p):2.5
 const h=n=>268+333*n
 const offer=b===0?win(.44,.9,p):b===3?1-win(.02,.25,p):1
 const k=x<2?'blue':'gold'
 title(b===3?'Back to the old limit':'One dollar per litre',800,106,62)
 line(h(0),324,h(3.28),324,'soft',2,.7)
 line(h(0),324,h(2),324,'mint',8)
 line(h(2),240,h(2),341,'blue',4)
 text('Limit',h(2),197,39,'blue')
 for(let i=0;i<=3;i++){
  line(h(i),309,h(i),340,'ink',3)
  text(i+' L',h(i),392,35,'soft')
 }
 line(h(2),324,h(x),324,k,8,offer)
 point(h(x),324,b===3?'coral':'ink',15)
 if(b===3){
   const u=win(.18,.4,p)
   for(const d of [-1,1])line(h(x)-35,324+d*35,h(x)+35,324-d*35,'coral',6,u)
 }
 const columns=[['Ordinary bill',cash(bill(x)),281,'mint',1],[x<2?'Refund':'Extra charge',(x<2?'−':'+')+cash(x-2),800,k,1],['Total',cash(gold(x,1)),1314,'ink',b===2?win(.53,.87,p):1]]
 for(const [label,value,left,tone,a] of columns){
   text(label,left,556,42,tone,a)
   title(value,left,655,76,tone,a)
 }
 if(b===3)title('Can this tell us anything?',800,802,48,'coral',1-offer)
 if(b===1)text('Output   '+number(x)+' L',800,799,39,'blue',win(.48,.81,p))
 return
}
function curves(r,draw=1,pin=1){
 for(let n=0;n<=4;n++){
  line(X(.77),Y(n),X(4.5),Y(n),'soft',n?1.4:3,n?.18:1)
  text('$'+n,X(.77)-28,Y(n),31,'soft',1,'right')
 }
 for(let i=1;i<=4;i++){
   line(X(i),Y(0)-9,X(i),Y(0)+11,'soft',3)
   text(i,X(i),Y(0)+49,32,'soft')
 }
 const unrestricted=b===5?win(word('On paper',.2),word('try every',.34),p):b>5?1:0
 rect(X(.77),Y(4.4),X(2)-X(.77),Y(0)-Y(4.4),'blue',.1*(1-unrestricted))
 line(X(2),Y(4.4),X(2),Y(0),'blue',3,.85,9)
 path(sample(x=>[X(x),Y(bill(x))],.94,4.5),'mint',5)
 const h=baseOpt(r)
 const last=Math.min(4.5,h+Math.sqrt(4.46-floor(r)))
 path(sample(x=>[X(x),Y(gold(x,r))],.94,last),'gold',6,draw)
 point(X(2),Y(1),'ink',11,pin)
}
function priceTag(r,y=281){
 text('Price per litre',1241,y-64,35,'soft')
 title(cash(r),1241,y+9,64,'gold')
}
if(b<=8){
 const r=1
 curves(r,b===4?win(.11,.51,p):1)
 if(b===4||b===5){
  title(b===4?'Pick any legal output.':'The deal never costs more.',783,110,58)
  const x=b===4?2-.9*win(.18,.55,p):1.1+.9*win(.15,.64,p)
  const y=Y(bill(x)),z=Y(gold(x,r))
  line(X(x),y,X(x),z,'ink',6)
  point(X(x),y,'mint',11)
  point(X(x),z,'gold',11)
  text('Original bill',1258,291,38,'mint')
  title(cash(bill(x)),1258,358,59,'mint')
  text('With the deal',1258,480,38,'gold')
  title(cash(gold(x,r)),1258,547,59,'gold')
  if(b===5){
    const a=win(word('Call the lowest',.37),word('Call the lowest',.37)+.08,p)
    line(X(.77),Y(.75),X(4.5),Y(.75),'gold',3,a,8)
    point(X(2.5),Y(.75),'gold',13,a)
    text('g = lowest deal bill over x ≥ 0',1230,677,33,'gold',a)
    tex('cmp',800,794,52,a)
  }
 }else{
  if(b===6)title('Could there be a cheaper setting?',800,113,57)
  else tex('l',800,112,56)
  if(b===6){
   const x=1.35+2.5*win(.18,.83,p)
   point(X(x),Y(gold(x,1)),'gold',14)
   text('One setting',1250,329,41,'ink')
   title(cash(gold(x,1)),1250,436,77,'gold')
   title('Where is the minimum?',800,784,51)
  }else if(b===7){
    tex('fee',1249,307,65)
    text('x below 2',1248,449,42,'blue')
    text('Refund',1248,531,51,'gold',win(.42,.7,p))
    tex('ok',535,784,47)
  }else{
   const a=win(.4,.66,p)
   const x=1.55+.95*a
   const f=z=>gold(x,1)+(2*(x-3)+1)*(z-x)
   line(X(x-.65),Y(f(x-.65)),X(x+.65),Y(f(x+.65)),'ink',4)
   point(X(x),Y(gold(x,1)),'gold',15)
   text('New slope',1242,263,40,'soft')
   tex('slope',1242,369,59)
   tex('min',1242,497,49,a)
   title('At one dollar per litre, choose 2.5 litres.',800,781,47,'ink',a)
  }
 }
 return
}
if(b<=12){
 const r=b===9?1:b===10?1-win(.1,.32,p)+2.92*win(.34,.68,p)-1.92*win(.7,.98,p):b===11?1:2
 const opt=baseOpt(r),g=floor(r)
 curves(r)
 title(b===9?'How low could the real bill go?':b===10?'Which price raises the floor?':b===11?'The pin stays put.':'The floor meets the bill.',800,100,56)
 line(X(.77),Y(g),X(4.5),Y(g),'gold',3,.75,8)
 point(X(opt),Y(g),'gold',13)
 if(b===11||b===12){
   const m=r-2,ay=z=>Y(1+m*(z-2))
   line(X(1.25),ay(1.25),X(2.75),ay(2.75),'ink',4)
   ring(X(2),Y(1),29,'ink',4)
   text('Slope at the pin',1246,496,39,'soft')
   text('−2 + '+number(r)+' = '+number(m),1246,575,47,'gold')
 }
 priceTag(r,303)
 if(b<=10){
   const h=y=>611-y*157
   line(1024,h(1),1454,h(1),'mint',4)
   text('Feasible   $1.00',1239,h(1)-41,36,'mint')
   line(1024,h(g),1454,h(g),'gold',4)
   rect(1024,h(1),430,Math.max(.1,h(g)-h(1)),'gold',.12)
   text('Floor   '+cash(g),1239,h(g)+42,36,'gold')
   tex(b===9?'bound':'g',800,792,52)
 }else if(b===11)title('Which price makes the slope zero?',800,790,48)
 else tex('match',800,783,53,win(.33,.72,p))
 return
}
if(b===13||b===14){
 title(b===13?'Two numbers are enough.':'Two ways to squeeze the answer.',800,118,57)
 const a=b===13?win(.14,.34,p):1,d=b===13?win(.4,.56,p):1
 text(b===13?'Setting   2 litres':'Choose the setting',443,287,44,'mint',a)
 text(b===13?'Price   $2 per litre':'Choose the price',1157,287,44,'gold',d)
 tex('f',443,393,54,a)
 const open=b===13?(p<word('completes a square',.61)?1:0):0
 tex('expand',1157,393,52,open*d)
 tex('match',1157,393,52,(1-open)*d)
 tex('right',443,499,55,a)
 tex('left',1157,499,55,(1-open)*d)
 arrow(436,586,685,700,'mint',5,a)
 arrow(1164,586,915,700,'gold',5,d)
 title('$1',800,731,93,'ink',d)
 return
}
const V=x=>x<3?bill(x):0
const x=c=>238+(c-1.5)*367
const y=v=>624-170*v
const h=b===15?.1*win(.19,.55,p):b===16||b===17?.1:b===18?.1-.08*win(.23,.85,p):b===19?.02+1.68*win(.01,.18,p):b===20?1.7-1.7*win(.3,.45,p)+1.7*win(.7,.85,p):1.7
const c=2+h
for(let i=0;i<=4;i++){
 const q=1.5+i*.5
 line(x(q),y(0)-8,x(q),y(0)+10,'soft',3)
 text(number(q),x(q),y(0)+49,33,'soft')
}
line(x(1.48),y(0),x(3.9),y(0),'soft',3)
for(let n=0;n<=2;n++){
 line(x(1.5),y(n),x(3.9),y(n),'soft',1.5,.22)
 text('$'+n,163,y(n),32,'soft')
}
path(sample(z=>[x(z),y(V(z))],1.5,3.85),'mint',6)
const label=b===15?'Would you pay twenty cents?':b===16?'A penny short':b===17?'What the line missed':b===18?'The value of a little more room':b===19?'Unused capacity':'Price or spare capacity'
title(label,800,96,56)
line(x(c),y(0),x(c),y(V(c)),'blue',3,1,7)
point(x(c),y(V(c)),'mint',14)
if(b!==20)text('Capacity in litres',617,744,36,'soft')
if(b===15||b===16){
 text('New limit',1312,274,39,'blue')
 title(number(c)+' L',1312,351,65,'ink')
 text('New bill',1312,478,39,'soft')
 title(b===15?'?':cash(V(c)),1312,554,65,'mint')
 if(b===16)text('Saving   $0.19',1312,690,43,'mint',win(.4,.69,p))
}
if(b===17||b===18){
 const sy=q=>y(1-2*(q-2))
 line(x(1.55),sy(1.55),x(2.5),sy(2.5),'gold',5)
 point(x(2),y(1),'gold',12)
 const a=b===17?win(.12,.34,p):1
 text('Extra room  '+quantize(h,3)+' L',1317,301,36,'blue',a)
 text('Estimate',1317,412,34,'soft',a)
 text((h*200).toFixed(1)+' ¢',1317,463,45,'gold',a)
 text('Actual saving',1317,565,34,'soft',a)
 text(((1-V(c))*100).toFixed(2)+' ¢',1317,615,45,'mint',a)
 if(b===17)tex('est',822,822,48)
 else tex('value',823,819,48)
}
if(b>=19){
 const spare=Math.max(0,c-3)
 const price=Math.max(0,6-2*c)
 text('Spare capacity',1314,299,37,'soft')
 text(number(spare)+' L',1314,367,52,'mint')
 text('Price per litre',1314,509,36,'soft')
 text(cash(price),1314,582,49,'gold')
 if(spare>.04)line(x(3),y(0)-65,x(c),y(0)-65,'blue',5)
 if(b===20){
  text('λ   price per litre       c   capacity (L)       x   output (L)',800,733,33,'soft')
  tex('slack',800,818,51,win(.26,.55,p))
 }
}
