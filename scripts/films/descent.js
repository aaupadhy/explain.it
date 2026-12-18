const b=Math.min(22,Math.floor(t-(p===1?.00001:0)))
const word=(s,f)=>words.includes(s)?at(s):f
const say=(s,f,length=.14)=>win(word(s,f)-.035,word(s,f)+length,p)
const title=(s,x,y,size=55,col='ink',a=1)=>text(s,x,y,size,col,a,'center','serif')
const round=(x,n=2)=>quantize(x,n)
const num=x=>String(round(x,3)).replace('-','−')
const cost=x=>(x-3)**2
const minus=x=>Math.abs(x)<.0005?'0':num(x)
function dial(x,y,r,val,max,name,k='ink'){
 for(let i=0;i<=24;i++){
  const a=Math.PI*(-1.22+1.44*i/24)
  const dx=Math.cos(a),dy=Math.sin(a),n=i%4?12:28
  line(x+(r-n)*dx,y+(r-n)*dy,x+r*dx,y+r*dy,k,i%4?3:5,.75)
 }
 const angle=Math.PI*(-1.22+1.44*val/max)
 const u=Math.cos(angle),v=Math.sin(angle)
 dot(x,y,r-39,'ink',.06)
 line(x,y,x+(r-22)*u,y+(r-22)*v,k,7)
 dot(x,y,12,k)
 text(name,x,y+r*.85,39,k)
}
const X=x=>143+145*x,Y=y=>598-44*y
function bowl(end=1,opacity=1){
 for(let i=0;i<=9;i+=3){
  line(X(0),Y(i),X(6),Y(i),'soft',2,.17*opacity)
  text('$'+i,X(0)-34,Y(i),30,'soft',opacity,'right')
 }
 for(let i=0;i<=6;i++){
  line(X(i),Y(0)-9,X(i),Y(0)+10,'soft',2.5,opacity)
  text(i,X(i),Y(0)+47,31,'soft',opacity)
 }
 line(X(0),Y(0),X(6),Y(0),'soft',2,.79*opacity)
 path(sample(x=>[X(x),Y(cost(x))],0,.003+5.997*end),'mint',5,opacity)
}
function pebble(x,ink='ink',o=1){
 const y=Y(cost(x))
 line(X(x),y,X(x),Y(0),ink,2.5,.51*o,7)
 point(X(x),y,ink,13,o)
}
function tangent(x,alpha=1){
 const m=2*(x-3)
 const f=z=>cost(x)+m*(z-x)
 const distance=Math.min(1.58,5/(.1+Math.abs(m)))
 const root=m===0?x:x-cost(x)/m
 const left=Math.max(0,x-distance,m>0?root:0),right=Math.min(6,x+distance,m<0?root:6)
 line(X(left),Y(f(left)),X(right),Y(f(right)),'gold',5.5,alpha)
}
if(b<5){
 const start=word('Let’s check',.57), price=word('Eight dollars',.67)
 const reset=word('Start over',.26)
 const x=b===3?.1*win(start-.035,price-.015,p):b===4?.1*(1-win(reset-.04,reset+.065,p)):0
 const visible=b===0?win(.15,.4,p):1
 dial(355,429,214,x,6,'Output · '+num(x)+' L','blue')
 title('Can you tune it blind?',800,107,65,'ink',b===0?win(.19,.56,p):1)
 const read=(label,value,y,k,alpha)=>{
   text(label,753,y,42,'soft',alpha,'left')
   text(value,1398,y,64,k,alpha,'right','serif')
   line(748,y+61,1405,y+61,'soft',2,.23*alpha)
 }
 read('Bill','$'+cost(x).toFixed(2),327,'mint',b===0?win(.57,.84,p):1)
 read('Slope',minus(2*(x-3))+' $/L',490,'gold',b===0?win(.83,.99,p):1)
 if(b===0||b===1){
   const a=b===0?visible:1
   text('The rest of the price curve is hidden.',800,742,38,'soft',a)
 }else{
   const d=b===4?1:.1
   const answer=b===2?0:b===3?win(.03,.27,p):win(word('saving of',.62)-.045,word('six dollars',.69),p)
   const s=b===4?'1 litre':'0.1 litre'
   title('Move right by '+s,554,742,51,'blue',b===2?win(.14,.46,p):b===4?win(reset,reset+.08,p):1)
   text('Predicted saving',1082,706,35,'soft',1)
   text(answer>.45?'$'+(6*d).toFixed(2):'?',1082,780,54,'gold')
 }
 return
}
if(b===5||b===6){
 bowl(b===5?win(.05,.42,p):1)
 const a=b===5?win(.13,.39,p):1
 line(X(0),Y(9),X(1.5),Y(0),'gold',5,a)
 const x=b===5?1:1-win(.1,.32,p)
 const estimate=9-6*x
 line(X(x),Y(estimate),X(x),Y(cost(x)),'ink',6,a)
 point(X(x),Y(estimate),'gold',11,a)
 pebble(x)
 if(b===5){
  title('The bill and the forecast',560,99,57,'ink',a)
  text('Forecast',1297,256,38,'gold',a)
  text('$3',1297,333,67,'gold',a)
  text('Actual bill',1297,470,38,'mint',a)
  text('$4',1297,547,67,'mint',a)
  text('Saving   $9 − $4 = $5',565,770,48,'ink',1-win(.5,.63,p))
  text('A one-dollar gap',565,770,48,'ink',win(.64,.84,p))
 }else{
   tex('cost',565,98,59)
   tex('slope',1291,319,52,win(.16,.44,p))
   text('At zero',1291,447,37,'soft',win(.24,.45,p))
   text('−6',1291,544,75,'gold',win(.37,.59,p))
   title('What should we do with the slope?',800,780,53,'ink',win(.61,.85,p))
 }
 return
}
if(b===7){
 bowl()
 const x=1+4*win(.31,.56,p)-1.75*win(.71,.94,p)
 tangent(x)
 pebble(x)
 const d=2*(x-3)
 if(Math.abs(d)>.22)arrow(X(x),700,X(x)-d*66,700,'blue',7,smooth(Math.abs(d)))
 tex('step',563,95,55)
 text('Slope',1298,247,39,'soft')
 text(minus(d),1298,340,73,'gold')
 title(d>0?'Move left':d<0?'Move right':'Stay here',1298,511,54,'blue',smooth(Math.abs(d)*3))
 return
}
if(b===11||b===12){
 const shrink=b===11?win(word('When you halve',.24),word('cut in half',.67),p):1
 text('First move     0 L  →  1.5 L',800,176,37,'soft')
 title('The bill is the square of the miss.',800,103,54)
 const x=435,y=669,w=432
 rect(x,y-w,w,w,'mint',.11)
 for(let i=0;i<3;i++){
   line(x+i*w/2,y-w,x+i*w/2,y,'mint',4,i===1?shrink:1)
   line(x,y-i*w/2,x+w,y-i*w/2,'mint',4,i===1?shrink:1)
 }
 const side=w*(1-.5*shrink)
 rect(x,y-side,side,side,'gold',.25)
 path([[x,y],[x+side,y],[x+side,y-side],[x,y-side],[x,y]],'gold',6)
 text('Miss',248,y-w/2-48,39,'soft')
 text(num(3*side/w)+' L',248,y-w/2+35,53,'gold')
 text('Bill',1203,318,42,'soft')
 text('$'+(9*(side/w)**2).toFixed(2),1203,423,73,'gold')
 if(b===12)tex('half',1203,581,55,win(.46,.73,p))
 title(b===11?'What fraction is left?':'What if we double the setting?',800,783,53,'ink',b===11?win(.55,.88,p):win(.47,.7,p))
 return
}
function run(eta,step){
 const k=Math.floor(step),fraction=smooth(step-k)
 const value=j=>3-3*(1-2*eta)**j
 const last=value(k),next=value(k+1)
 const x=mix(last,next,fraction)
 for(let i=0;i<k;i++){
   const a=value(i),z=value(i+1)
   line(X(a),Y(cost(a)),X(z),Y(cost(z)),'blue',3,.53,9)
   dot(X(a),Y(cost(a)),7,'blue',.67)
 }
 if(fraction>.01)line(X(last),Y(cost(last)),X(x),Y(cost(x)),'blue',4,.67,7)
 if(b<11)tangent(x,.8)
 pebble(x)
 const dist=Math.abs(x-3)
 if(dist>.03){
  line(X(x),696,X(3),696,'blue',5)
  for(const z of [x,3])line(X(z),683,X(z),709,'blue',4)
 }
 return x
}
if(b>=8&&b<=16){
 // Each new reading is an iterate, not an intermediate dial position.
 const discrete=(phrase,fallback)=>p>=word(phrase,fallback)?1:0
 const step=b===8?say('we subtract',.66):b===9?1:b===10?1+discrete('Three quarters',.03)+discrete('Run it again',.16)+discrete('And again',.28):b===13?win(0,word('three.',.1),p):b===14?0:b===15?win(0,word('four and a half',.14),p):0
 const startOver=word('start over at zero',.39), jump=word('jump to six',.57), back=word('to zero.',.74)
 const reset=b===16?pulse(startOver-.035,startOver+.04,p):0
 const eta=b<11?.25:b===13?.5:b===16&&p>=startOver?1:.75
 const n=b===16?(p<startOver?1+discrete('Repeat',.03)+discrete('switch sides',.19):win(jump-.025,word('six.',.65),p)+win(back,word('zero.',.76),p)):step
 bowl()
 const x=run(eta,n)
 if(b<=10)tex('step',561,97,53)
 else title(b===13?'One step':b===14?'Past the answer?':b===15?'An overshoot':'Watch the distance.',560,99,55)
 const a=b===8||b===14?win(.07,.38,p):1
 dial(1295,317,152,eta,1,'Step size','gold')
 tex(eta===.25?'quarter':eta===.5?'half':eta===.75?'overshoot':'one',1295,547,53,a)
 text('Output',1289,687,33,'soft')
 text(minus(x)+' L',1289,767,53,'ink')
 if(b===8)tex('first',566,794,51,win(.62,.83,p))
 if(b===9)text('Slope  −3',561,792,47,'gold',win(.29,.61,p))
 if(b===10||b===15||b===16)text('Distance   '+num(Math.abs(x-3)),560,795,43,'blue')
 if(b===13)title('Exactly three litres.',560,794,49,'mint',win(.13,.35,p))
 if(reset)rect(0,0,1600,900,'bg',reset)
 return
}
if(b===17||b===18){
 const x=b===17?1+3*win(.51,.75,p):4
 const a=b===17?win(.06,.32,p):1
 tex('distance',800,110,64,a)
 const X=x=>240+x*186
 line(199,319,1400,319,'soft',3)
 for(let i=0;i<=6;i++){
  line(X(i),307,X(i),330,'soft',3)
  text(i,X(i),369,34,i===3?'mint':'soft')
 }
 if(Math.abs(x-3)>.05)arrow(X(3),255,X(x),255,'blue',6,a)
 point(X(x),319,'ink',12)
 text('Error   '+minus(x-3),800,462,44,'blue',a)
 if(b===17)tex('shift',800,673,61,win(.65,.89,p))
 if(b===18){
   const r=win(.25,.45,p),s=win(.58,.77,p)
   tex('gradient',800,610,57,1-r)
   tex('sub',800,610,57,r)
   tex('error',800,763,64,s)
 }
 return
}
if(b>=19&&b<22){
 tex('factor',800,100,67)
 const eta=b===19?.25+.5*win(word('Here’s three',.55)-.04,word('quarters.',.64),p):b===20?.75-.25*win(0,word('middle',.12),p)+.5*win(word('At the far end',.46)-.03,word('negative one',.59),p):1
 const X=d=>281+d*1038
 const condition=word('So the factor',.69)
 const a=b===21?win(condition-.055,condition+.075,p):0
 line(X(0),300,X(1),300,'soft',4)
 line(X(0),497,X(1),497,'soft',4)
 for(let i=0;i<=4;i++){
  const x=X(i/4)
  line(x,280,x,517,'soft',2,.33,8)
  text(num(i/4),x,243,35,'gold')
  text(minus(1-i/2),x,555,38,'blue')
 }
 text('Dial',119,299,35,'gold')
 text('Factor',119,496,35,'blue')
 if(b<21){
  line(X(eta),300,X(eta),497,'ink',5)
  point(X(eta),300,'gold',15)
  point(X(eta),497,'blue',15)
  text('× '+minus(1-2*eta),800,691,59,'blue')
 }else{
  for(const y of [300,497]){
   line(X(0)+17,y,X(1)-17,y,'mint',10,a)
   for(const x of [X(0),X(1)]){dot(x,y,17,'bg',a);ring(x,y,16,'mint',4,a)}
  }
  const stay=word('At a factor of one',.13), flip=word('At minus one',.26), grow=word('Beyond',.34)
  const summary=p<stay?'× 0.5     4 → 2 → 1 → 0.5':p<flip?'× 1     4 → 4 → 4 → 4':p<grow?'× −1     4 → −4 → 4 → −4':'× −2     4 → −8 → 16 → −32'
  text(summary,800,718,56,p<stay?'mint':'coral',1-a)
  tex('test',800,676,50,a)
  const range=word('For this curve',.74)
  tex('window',800,785,56,win(range-.03,range+.085,p))
 }
 return
}
bowl()
rect(X(0),Y(9),X(2)-X(0),396,'blue',.12)
line(X(2),Y(9),X(2),Y(0),'blue',4)
title('A limit of two litres',558,102,60)
pebble(2)
tangent(2,win(.26,.56,p))
text('Slope',1298,319,42,'soft')
text('−2',1298,418,72,'gold')
title('Are we done?',800,771,53,'ink',win(.61,.86,p))
