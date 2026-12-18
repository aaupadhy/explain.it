const b=Math.min(27,Math.floor(t-(p===1?.00001:0)))
const title=(s,x=800,y=107,z=58,k='ink',a=1)=>text(s,x,y,z,k,a,'center','serif')
const word=(s,f)=>words.includes(s)?at(s):f
const num=x=>String(quantize(x,2)).replace('-','−')
const cash=x=>'$'+Math.abs(x).toFixed(2)
const cost=x=>x*x+2*(4-x)**2
const optimum=8/3
const each=(x,y,s,c,a=1)=>{
 if(s<=0)return
 rect(x,y-s,s,s,c,.18*a,3)
 path([[x,y],[x,y-s],[x+s,y-s],[x+s,y],[x,y]],c,4,a)
}
function grid(x,y,h,k,c,a=1){
 const s=h*k
 each(x,y,s,c,a)
 for(let i=1;i<h;i++){
  line(x,y-i*k,x+s,y-i*k,c,1.8,.65*a)
  line(x+i*k,y-s,x+i*k,y,c,1.8,.65*a)
 }
}
function brace(x,y,w,c,a=1){
 line(x,y,x+w,y,c,3,a)
 line(x,y-11,x,y+11,c,3,a)
 line(x+w,y-11,x+w,y+11,c,3,a)
}
if(b<7){
 const low=574
 const u=b===4?win(.005,word('to three',.18)+.045,p):b>=5?1:0
 const a=b===0?4:b<3?3:4-u
 const d=b===2?3:b<5?0:win(0,.22,t-5)
 const left=167,k=95,mid=1018
 const sum=a*a+2*d*d
 title(b===0?'An order for four litres':b<3?'The price of three litres':b===3?'Use the expensive machine?':b<6?'Trade the last litre for the first.':'What would the next drop cost?')
 grid(left,low,a,k,'mint')
 if(b===4){
   const peel=win(.28,.58,p)
   rect(left+3*k+58*peel,low-4*k,k,4*k,'coral',.52*peel,3)
   rect(left,low-4*k-26*peel,3*k,k,'coral',.52*peel,3)
   for(let j=0;j<4;j++)text('1',left+3.5*k+58*peel,low-(j+.5)*k,33,'ink',peel)
   for(let j=0;j<3;j++)text('1',left+(j+.5)*k,low-3.5*k-26*peel,33,'ink',peel)
 }
 const big=b===2
 const center=1150
 const gap=big?48:40
 const w=d*k
 if(d>0)for(const x of [center-gap/2-w,center+gap/2])grid(x,low,d,k,'gold')
 line(left-38,low,left+4*k+26,low,'mint',3)
 line(mid-207,low,mid+472,low,'gold',3)
 text(num(a)+' L',357,637,38,'mint')
 text(num(d)+' L',center,637,38,'gold')
 const qa=b===0||b===4||b===6
 if(!qa){
  title(cash(a*a),357,728,60,'mint')
  title(cash(2*d*d),center,728,60,'gold',b===1?0:1)
 }
 if(b===0)title('Which machine would you use?',800,770,52,'ink',win(.54,.87,p))
 if(b===2)tex('cost',800,804,49,win(.25,.6,p))
 if(b===1){
   text('Green machine',309,218,40,'mint',win(.12,.26,p))
   tex('x',755,401,71,win(.32,.53,p))
   line(480,401,583,401,'mint',3,win(.32,.53,p))
 }
 if(b===2)text('× 2',747,419,50,'ink',win(.2,.57,p))
 if(b===3||b===5)title('Total   '+cash(sum),800,821,47,'ink',b===5?win(.35,.63,p):1)
 if(b===4)title('4  +  3  =  7 dollars back',800,779,55,'coral',win(.54,.8,p))
 if(b===6){
  const r=pulse(.23,.81,p)
  rect(left+3*k-.19*k,low-3*k,.19*k,3*k,'mint',.38+.6*r)
  rect(left,low-3*k,2.81*k,.19*k,'mint',.38+.6*r)
  for(const x of [center-gap/2-k,center+gap/2]){
   rect(x+k,low-k,.19*k,k,'gold',.88-.35*r)
   rect(x,low-1.19*k,1.19*k,.19*k,'gold',.88-.35*r)
  }
  tex('order',800,798,53)
 }
 return
}
function divider(x,y=249,l=212,r=1388,cap=false){
 const j=(r-l)/4,u=l+j*x
 rect(l,y-17,j*x,34,'mint',.9,2)
 rect(u,y-17,j*(4-x),34,'gold',.9,2)
 for(let i=0;i<=4;i++)line(l+i*j,y-21,l+i*j,y+21,'bg',4,.75)
 line(u,y-44,u,y+42,'ink',5)
 dot(u,y,12,'ink')
 if(cap)line(l+2*j+4,y-44,l+2*j+4,y+44,'blue',7)
}
if(b===7||b===8||b===9){
 const x=b===7?3-win(.07,.34,p)+.75*pulse(.4,.94,p):b===8?2+win(.19,.57,p)/3:7/3
 title(b===7?'One control, two outputs':b===8?'Move a third of a litre.':'A second eleven dollar plan')
 divider(x,243)
 for(const [name,c,u,d,q,change] of [['x','mint',395,x,x*x,13/9],['y','gold',1205,4-x,2*(4-x)**2,-22/9]]){
   text(name+'  =  '+num(d)+' L',u,362,45,c)
   title(cash(q),u,482,78,c)
   if(b===9)text((change>0?'+':'−')+cash(change),u,588,47,'ink',win(.05,.26,p))
 }
 if(b===7)tex('order',800,714,60)
 else if(b===8)text('What happens to the total?',800,733,46,'ink')
 else title('Total   '+cash(cost(x)),800,748,61,'ink',win(.35,.66,p))
 return
}
const X=x=>286+628*(x-2),Y=v=>609-253*(v-10.5)
function valley(x,draw=1){
 for(const v of [11,12]){
  text('$'+v,234,Y(v),37,'soft',1,'right')
  line(264,Y(v),1240,Y(v),'soft',2,.32)
 }
 line(264,637,1240,637,'soft',3)
 for(const [j,s] of [[2,'2'],[7/3,'tickA'],[8/3,'tickB'],[3,'3'],[10/3,'tickC']]){
   line(X(j),635,X(j),650,'soft',2)
   if(s.length===1)text(s,X(j),688,34,'soft')
   else tex(s,X(j),690,34)
 }
 text('x   (L)',1329,636,36,'mint')
 path(sample(i=>[X(i),Y(cost(i))],1.98,10/3+.02),'mint',5,draw)
 const y=Y(11)
 line(X(7/3),y,X(3),y,'ink',4)
 point(X(7/3),y,'ink',11)
 point(X(3),y,'ink',11)
 if(x!==null){
  const h=X(x)
  line(h,634,h,Y(cost(x)),'gold',3,.7,8)
  if(draw>0)point(h,Y(cost(x)),'gold',13,draw)
 }
}
if(b===18){
 const slide=win(word('And look',.69)-.04,word('And look',.69)+.09,p)
 if(slide<1){
   title('Four litres in three equal shares',800,131,57,'ink',1-slide)
   for(let i=0;i<3;i++){
     const x=196+406*i, gold=i===2, color=gold?'gold':'mint'
     const a=win(.005,.18,p)*(1-slide)
     const tint=win(gold?word('One goes',.3):word('Two go',.48),gold?word('One goes',.3)+.08:word('Two go',.48)+.08,p)
     rect(x,276,395,155,color,a*(.08+.2*tint),3)
     text('4 / 3 L',x+197,354,47,color,a)
     text(gold?'Gold':'Green',x+197,501,41,color,a*tint)
   }
   tex('solution',800,706,60,(1-slide)*win(.49,.66,p))
   return
 }
}
if(b===10||b===11||b===18||b===19||b===22){
 title(b===10?'Two plans, one price':b===11?'Could we go even lower?':b===18?'The midpoint, after all':b===19?'Why should I believe you?':'Exactly one cheapest split')
 valley(optimum,b===10?0:b===11?win(.16,.55,p):1)
 if(b<=11){
   const a=b===10?win(.43,.67,p):1
   ring(X(optimum),Y(11),13,'gold',4,a)
   if(b===10){
    text('Average of the two bills',X(optimum),Y(11)-69,32,'gold',a)
    text('?',X(optimum),Y(11)+71,48,'ink',a)
   }
   if(b===11)line(X(optimum),Y(11)+12,X(optimum),Y(cost(optimum))-12,'gold',4,win(.18,.54,p))
   title(b===10?'What does the midpoint cost?':'The midpoint beats them both.',800,797,47,'ink',a)
 }else if(b===18)tex('solution',800,797,58)
 else if(b===19)tex('equal',800,790,58)
 else tex('total',800,788,53)
 return
}
if(b===12||b===13||b===14){
 const side=232,h=64
 title(b===12?'What does green add?':b===13?'What does gold give back?':'Collect the strips and corners.')
 const y=514,left=201
 const green=b===12?win(.11,.53,p):1
 const yellow=b===12?0:b===13?win(.1,.38,p):1
 const a=h*green,d=h*yellow
 each(left,y,side,'mint')
 rect(left,y-side-a,side,a,'mint',.65)
 rect(left+side,y-side,a,side,'mint',.65)
 rect(left+side,y-side-a,a,a,'ink',b===12?win(.42,.7,p):1)
 brace(left,y+37,side,'mint')
 text('x',left+side/2,y+82,34,'mint')
 text('h',left+side+h*.5,y+80,34,'ink',green)
 for(const j of [828,1168]){
  each(j,y,side,'gold')
  rect(j,y-side,side,d,'gold',.56)
  rect(j+side-d,y-side,d,side,'gold',.56)
  rect(j+side-d,y-side,d,d,'ink',b===12?0:b===13?win(.33,.59,p):1)
  if(d>1)path([[j,y-side+d],[j+side-d,y-side+d],[j+side-d,y]],'ink',3,.85)
  brace(j,y+37,side,'gold')
  text('y',j+side/2,y+82,34,'gold')
 }
 tex('first',398,685,44,b===12?win(.5,.8,p):1)
 tex('second',1113,685,44,b===12?0:b===13?win(.58,.86,p):1)
 if(b===14)tex('delta',800,807,55,win(.05,.51,p))
 return
}
if(b>=15&&b<=17){
 // The displayed even-split calculation applies throughout this cue.
 const other=word('If gold has the smaller rate',.02),left=word('slide to the left',.22)
 let x=b===15?2:b===16?2+win(other,other+.09,p)-.29*win(left,left+.24,p):2.71+(optimum-2.71)*win(.02,.37,p)
 title(b===17?'When does trading stop?':'Marginal cost per litre',800,103,55)
 divider(x,229)
 for(const [u,c,m,label] of [[477,'mint',2*x,'Green'],[1123,'gold',4*(4-x),'Gold']]){
  text(label,u,358,40,c)
  const k=42
  rect(u-200,433,400,31,'soft',.12,4)
  rect(u-200,433,m*k,31,c,.93,4)
  title(cash(m)+' / L',u,553,64,c)
 }
 if(b===15){
   text('Starting at 2 + 2',423,700,35,'soft')
   tex('even',946,700,54)
   tex('small',800,803,47,win(.7,.89,p))
 }
 if(b===16)tex('delta',800,731,61)
 if(b===17){
   tex('solve',800,684,55,win(.09,.32,p))
   tex('sub',800,799,55,win(.51,.84,p))
 }
 return
}
if(b===20||b===21){
 const h=b===20?1.04*pulse(.16,.54,p)-1.25*pulse(.54,.97,p):win(.36,.44,p)/3-2*win(.64,.74,p)/3
 title(b===20?'Choose any rival split.':'How much more does it cost?')
 divider(optimum+h,266)
 const left=212+294*optimum
 line(left,201,left,329,'ink',3,.8,7)
 if(Math.abs(h)>.07)arrow(left,365,left+h*294,365,'ink',4)
 text('h  =  '+num(h)+' L',800,428,45,'ink')
 tex(b===20?'delta':'zero',800,556,64)
 if(b===21){
   tex('proof',800,691,69,win(.11,.41,p))
   title('Extra cost   '+cash(3*h*h),800,808,45,'mint',win(.41,.69,p))
 }else tex('solution',800,744,58)
 return
}
const cap=b===23?win(.1,.4,p):1
const h=b===23?2/3:b===24?2/3*(1-win(0,.21,p)):b===25?-.55*pulse(.21,.76,p):b===26?.1*win(.15,.47,p):-1.23*pulse(.29,.94,p)
const x=2+h
title(b===23?'A limit on green':b===24?'Unequal rates at the minimum':b===25?'The only legal way to go':b===26?'Buy a little more capacity?':'Can you offer a better plan?')
divider(x,281)
const boundary=800+(b===26?29.4*win(.15,.47,p):0)
rect(boundary+4,232,1388-boundary,99,'blue',.14*cap)
line(boundary,202,boundary,348,'blue',7,cap)
tex('capped',624,196,42,b===26?0:cap)
if(b===23){
 text('Green   '+num(x)+' L',447,453,42,'mint')
 text('Gold   '+num(4-x)+' L',1153,453,42,'gold')
 title(x>2.0001?'Over the limit':'Exactly four litres',800,682,60,x>2.0001?'coral':'ink')
}else if(b===24){
 text('Green',427,460,46,'mint')
 text('Gold',1173,460,46,'gold')
 title(cash(2*x)+' / L',427,572,70,'mint')
 title(cash((4-x)*4)+' / L',1173,572,70,'gold')
 tex('even',800,774,63,win(.22,.52,p))
}else if(b===26){
 text('New limit   '+num(x)+' L',800,409,45,'blue')
 text('Still below the cheapest unrestricted split of 8/3 L',800,476,32,'ink',win(.4,.49,p))
 tex('value',800,589,56)
 const a=win(.53,.75,p)
 title('Saving   '+cash(4*h)+'  −  '+cash(3*h*h)+'  =  '+cash(4*h-3*h*h),800,745,61,'mint',a)
}else{
 text('Transfer   '+num(h)+' L',800,425,44,'ink')
 tex('signs',800,561,55)
 title('Extra cost   '+cash(cost(x)-12),800,755,68,'mint',b===25?win(.38,.7,p):1)
}
