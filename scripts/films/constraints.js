const b=Math.min(20,Math.floor(t-(p===1?.00001:0)))
const title=(s,x,y,z=55,k='ink',a=1)=>text(s,x,y,z,k,a,'center','serif')
const word=(s,f)=>words.includes(s)?at(s):f
const num=x=>String(quantize(x,2)).replace('-','−')
const price=x=>(x-3)**2
const X=x=>154+188*x,Y=y=>617-45*y
function graph(max=4.65,cap=1){
 rect(X(0),Y(9.15),X(2)-X(0),Y(0)-Y(9.15),'blue',.09*cap)
 for(let i=0;i<=9;i++){
  line(X(0),Y(i),X(max),Y(i),'soft',i?1.4:3,i?.16:.86)
  if(!i||i%2)text('$'+i,X(0)-35,Y(i),32,'soft',1,'right')
 }
 for(let i=0;i<=4;i++){
  line(X(i),Y(0)-8,X(i),Y(0)+10,'soft',3)
  text(i,X(i),Y(0)+43,32,'soft')
 }
 line(X(2),Y(9.15),X(2),Y(0),'blue',3,cap,9)
 path(sample(x=>[X(x),Y(price(x))],0,max),'mint',6)
}
function value(x,h,k,a=1){
 line(X(x),Y(0),X(x),Y(h),k,2.5,.5*a,8)
 point(X(x),Y(h),k,12,a)
}
function tangent(a,z=1){
 const d=2*(a-3),intercept=price(a)-a*d
 const right=d<0?Math.min(4.65,-intercept/d):4.65
 line(X(0),Y(intercept),X(right),Y(intercept+right*d),'gold',5,z)
}
if(b<4){
 graph()
 value(2,1,'ink')
 tex('initial',551,94,58)
 tex('lock',1281,276,56)
 tex('slope',1281,407,55,b===0?win(.21,.46,p):1)
 if(b===0)title('A minimum?',800,779,57,'ink',win(.5,.82,p))
 if(b===1){
   const a=win(.05,.33,p),r=win(.53,.74,p)
   arrow(X(2),753,X(3.7),753,'coral',6,a*(1-r))
   arrow(X(2),753,X(.32),753,'blue',6,r)
   text('Allowed',1293,556,46,'blue',r)
 }
 if(b===2){
   tangent(2,win(.01,.23,p))
   const x=2-2*win(.22,.58,p)
   point(X(x),Y(5-2*x),'gold',12,win(.12,.26,p))
   line(X(0),Y(1),X(2),Y(1),'ink',3,win(.67,.85,p),9)
   title('Could this line prove it?',800,776,55)
 }
 if(b===3){
   const a=win(.23,.56,p)
   tangent(2,.8)
   line(X(0),Y(9),X(2),Y(1),'blue',5,a)
   point(X(0),Y(9),'blue',10,a)
   text('Chord above',1279,533,38,'blue',a)
   text('Tangent below',1279,611,38,'gold',win(.54,.85,p))
   title('We need the opposite inequality.',800,773,52)
 }
 return
}
if(b<13){
 // Give each named fraction time to settle before moving to the next.
 const quarter=word('A quarter',.18),tenth=word('A tenth',.63)
 const u=b<9?.5:b===9?.5-.25*win(quarter,quarter+.05,p)-.15*win(tenth,tenth+.05,p):b===10?.1:b===11?.1*(1-win(.05,.53,p)):0
 const z=2-2*u,priceZ=price(z),extended=5+4*u
 const a=b===4?win(.22,.59,p):1
 const actual=b<5?0:b===5?win(.24,.5,p):1
 const gold=b<5?0:b===5?win(.56,.93,p):1
 const reach=b<7?0:b===7?win(.01,.18,p):1
 const chord=b<11?1:b===11?1-win(.28,.57,p):0
 const xEnd=z*(1-reach)
 const yEnd=mix(priceZ,extended,reach)
 // Magnify the part of the same curve between 0 and 2.
 const x=n=>185+338*n
 const y=n=>655-49*n
 const hidden=b===8?win(.06,.29,p):0
 for(let i=1;i<=9;i+=2){
  line(x(0),y(i),x(2.06),y(i),'soft',2,.18)
  text(b===8&&i===9&&hidden>.5?'?':'$'+i,113,y(i),32,'soft')
 }
 line(x(0)-16,y(0),x(2.08),y(0),'soft',3)
 for(let i=0;i<=2;i++)text(i,x(i),y(0)+42,36,'soft')
 path(sample(n=>[x(n),y(price(n))],hidden*.33,2.02),'mint',5)
 line(x(0),y(9),x(2),y(1),'blue',5,chord*(1-hidden))
 point(x(0),y(9),'blue',11,1-hidden)
 line(x(z),y(0),x(z),y(1+8*u),'ink',2.5,(b===4?0:a)*chord,7)
 point(x(z),y(1+8*u),'blue',11,(b===4?0:a)*chord)
 line(x(2),y(1),x(xEnd),y(yEnd),'gold',6,gold)
 point(x(2),y(1),'ink',13)
 point(x(z),y(priceZ),'mint',12,actual*chord)
 point(x(xEnd),y(yEnd),'gold',11,reach)
 if(b===4||b===5){
   title('Half the trip',509,99,54)
   text('String',1254,250,42,'blue',a)
   title(b===4?'?':'$5',1254,336,69,'blue',a)
   text('Bill',1254,476,42,'mint',actual)
   title('$4',1254,562,68,'mint',actual)
 }
 if(b===6||b===7||b===8){
   title(b===6?'Extend the new line':b===7?'Two equal rises':'Hide the rival’s bill',518,99,54)
   if(b===6){
      text('Above $9?',1251,355,49,'blue',win(.33,.6,p))
      text('Below $9?',1251,470,49,'gold',win(.54,.8,p))
   }else{
     for(let i=0;i<2;i++){
       const x1=x(2-i),x2=x(1-i),start=y(1+3*i),end=y(4+3*i)
       const a=b===8?1:win(.09+.23*i,.29+.23*i,p)
       area([[x1,start],[x2,start],[x2,end]],'gold',.11*a)
       line(x1,start,x2,start,'gold',3,a)
       line(x2,start,x2,end,'gold',4,a)
       text('+$3',x2+102,start-39,35,'gold',a)
     }
     if(b===7)text('$1  +  $3  +  $3',1246,336,51,'ink',win(.35,.67,p))
     else title('The bill must be',1246,338,47)
     title(b===7?'$7':'at least $7',1246,455,67,'gold',b===7?win(.63,.85,p):win(word('at least seven',.72),.94,p))
   }
 }
 if(b===9||b===10){
   title('Shorten the chord',518,99,54)
   tex('mix',1248,233,48)
   text('t  =  '+num(u),1248,352,48,'blue')
   text('Stretch   × '+num(1/u),1248,457,41,'gold')
   text('Bound   $'+extended.toFixed(2),1248,570,42,'gold')
   if(b===10){
     const subtract=word('Subtract one dollar',.50), divide=word('Now divide',.59), add=word('Add the dollar',.79)
     const formula=p<subtract?'compare':p<divide?'difference':p<add?'stretch':'extended'
     tex(formula,800,802,49,win(.02,.13,p))
   }
 }
 if(b===11||b===12){
   title(b===11?'The secant approaches the tangent.':'The tangent remains below.',530,99,51)
   text('Rival’s bill',1242,235,42,'blue')
   title('$9',1242,318,65,'blue')
   text(b===11?'Secant bound':'Tangent',1242,475,42,'gold')
   title('$'+num(extended),1242,555,68,'gold')
   tex(b===11?'extended':'limit',800,802,51)
 }
 return
}
if(b===13||b===14){
 const a=b===13?2:2+.8*win(.22,.59,p)
 graph(4.65,b===13?1:1-win(.03,.45,p))
 tangent(a)
 value(a,price(a),'ink')
 const x=b===13?2-1.62*win(.14,.55,p):.38
 line(X(x),Y(price(a)),X(x),Y(price(a)+2*(a-3)*(x-a)),'blue',5)
 point(X(x),Y(price(a)+2*(a-3)*(x-a)),'gold',11)
 title(b===13?'Could we pay less?':'Move the pin.',525,94,54)
 if(b===13){
   tex('product',1282,312,51)
   text('Slope  −2',1282,434,39,'gold')
   text('Change  '+num(x-2),1282,533,39,'blue')
   tex('limit',800,789,57)
 }else{
   text('Pin',1284,333,40,'soft')
   text('a  =  '+num(a),1284,425,60,'gold')
   tex('any',800,798,56)
 }
 return
}
if(b===15||b===16){
 const bad=b===16?win(.41,.62,p):0
 title('Take one trip through the set.',800,105,55)
 const start=[687,491]
 const shift=382*bad
 const c=[[183,275],[460,223],[687+shift,304],[687+shift,672],[344,698],[180,540]]
 area(c,'blue',.12)
 path([...c,c[0]],'blue',4)
 const target=[mix(356,977,bad),mix(275,385,bad)]
 // A fixed gradient points in the direction of greater cost.
 const v=win(.12,.38,p)
 arrow(...start,437,491,'gold',6,b===15?win(.39,.65,p):1)
 arrow(...start,...target,'ink',6,b===15?v:1)
 point(...start,'mint',13)
 point(...target,'ink',11)
 text('a',635,552,39,'mint',1-pulse(.26,.63,b===16?p:0))
 text('Rival',target[0]-10,target[1]+(bad>.58?78:-82),37,'ink',b===15?v:1-pulse(.375,.685,p))
 text('Gradient',448,551,36,'gold',b===15?win(.39,.65,p):1)
 if(b===16){
  const k=.19*win(.74,.93,p)
  point(mix(start[0],target[0],k),mix(start[1],target[1],k),'coral',12,bad)
 }
 if(b===15||bad<.5)tex('vector',1327,395,44,b===15?win(.58,.85,p):1)
 else title('Negative slope',1326,397,47,'coral',bad)
 text('Allowed plans',428,765,37,'blue')
 if(b===16)text(bad<.5?'No cheaper plan':'A cheaper step',1316,495,40,bad<.5?'mint':'coral')
 return
}
const shift=word('one and a half',.46),second=word('two and a quarter',.78)
const raw=b===17?1.5*win(shift-.08,shift,p)+.75*win(second-.08,second,p):b===18?2.25:b===19?2+.5*win(.09,.37,p):2.5
const accepted=b===17?1.5*win(shift-.08,shift,p):b===18?1.5+.5*win(.17,.57,p):2
const snap=b===18?win(.17,.57,p):b===19?win(.4,.73,p):b===20?1:0
const proposal=mix(raw,2,snap),x=n=>273+343*n,y=445
title(b===20?'What is another litre worth?':'A proposal and a setting',800,111,59)
line(176,y,1434,y,'soft',3)
line(x(0),y,x(2),y,'mint',14)
for(let i=0;i<=3;i++){
 line(x(i),y-15,x(i),y+15,'soft',3)
 text(i,x(i),y+61,37,'soft')
}
line(x(2),y-130,x(2),y+18,'blue',5)
text('Limit',x(2),y-172,41,'blue')
point(x(accepted),y,'mint',17)
if(b!==20){
 point(x(proposal),y,'gold',14,1-snap)
 if(raw>2){
  line(x(2),y+131,x(raw),y+131,'gold',4,1-snap)
  line(x(raw),y,x(raw),y+131,'gold',3,1-snap,8)
 }
 text('Proposal   '+num(raw),468,665,42,'gold')
 text('Setting   '+num(accepted),1139,665,42,'mint')
 if(b===17)tex(p<word('The slope there',.55)?'proposalA':'proposalB',800,790,51,win(.15,.3,p))
 else tex('project',800,790,52,win(18.24,18.56))
}else {
 tex('slope',800,686,64)
 arrow(x(2)+30,387,x(2)+30+134*win(.21,.58,p),387,'gold',5,win(.21,.58,p))
}
