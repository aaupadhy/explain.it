const beat = Math.min(22,Math.floor(t-(p===1?.00001:0)))
const spoken=(phrase,otherwise)=>words.includes(phrase)?at(phrase):otherwise
const title=(s,x,y,size,k='ink',a=1)=>text(s,x,y,size,k,a,'center','serif')
if(beat===15) {
  title('If a squeeze is all it takes…',800,140,61)
  const w=win(.15,.63,p),d=w*91
  const top=292+d,base=600
  rect(226,top,1148,base-top,'blue',.11,5)
  line(200,top,1400,top,'ink',8)
  line(200,base,1400,base,'ink',8)
  arrow(800,189,800,top-23,'ink',6,w)
  for(let i=0;i<6;i++) {
    const x=405+i*142+((i-2.5)/2.5)*199*w
    dot(x,472+25*Math.sin(i*2),17,'blue')
  }
  arrow(375,489,105,489,'gold',6,win(.55,.8,p))
  arrow(1225,489,1495,489,'gold',6,win(.55,.8,p))
  title('…why only one way?',800,751,54,'gold',win(.61,.83,p))
  return
}

if (beat===21){
  const a=1-win(.09,.31,p)
  ring(800,462,mix(329,364,p),'gold',4,a)
  rect(0,632,1600,268,'bg',.60*win(.32,.72,p))
  title('Just past the aortic valve',800,732,56,'ink',win(.34,.65,p))
  return
}

if (beat===22) {
  const left=255,right=1345,mid=445
  const steps=[[left,'Lungs'],[618,'Left atrium'],[993,'Left ventricle'],[right,'Toe']]
  const stop=1224
  const fade=win(.32,.49,p)
  const travel=win(.56,.97,p)
  const X=mix(left,stop,travel)
  for(const [x,s] of steps){
    dot(x,mid,30,'coral',.2)
    text(s,x,548,35,'ink')
  }
  for(let i=1;i<steps.length;i++){
    const a=steps[i-1][0],b=steps[i][0]
    arrow(a+24,mid,b-24,mid,'coral',5)
  }
  for (const x of [815,1169]){
    line(x-14,mid-27,x,mid-5,'gold',4)
    line(x-14,mid+27,x,mid+5,'gold',4)
  }
  const here=1-win(.28,.48,p)
  text('Aortic valve',1169,mid-112,34,'gold',here)
  line(1169,mid-81,1169,mid-32,'gold',2,here)
  function ball(x,opacity) {
    dot(x,mid,26,'bg',opacity)
    dot(x,mid,22,'coral',opacity)
    dot(x,mid,13,'bg',.45*opacity)
    ring(x,mid,34,'gold',3,opacity)
  }
  ball(stop,1-fade)
  ball(X,fade)
  const a=win(.01,.17,p)
  rect(863,506,260,79,'gold',.13*a,19)
  title('Which pump?',800,158,65,'ink',1-fade)
  title('Where it picked up oxygen',800,158,63,'ink',fade)
  const s=win(.58,.86,p)
  ring(left,mid,54,'mint',4,s)
  text('Oxygen in',left,mid-99,35,'mint',s)
  title('One round trip. Two visits.',800,742,54,'gold',win(.77,.98,p))
  return
}

if (beat===16){
  text('Model of the left pump',274,91,35,'soft',win(0,.17,p))
  for(const [x,name,color,a] of [[276,'Left atrium','blue',.12],[800,'Left ventricle','ink',.26],[1324,'Aorta','coral',.42]])text(name,x,808,43,color,win(a,a+.1,p))
  const a=win(.55,.69,p)
  const b=win(.71,.88,p)
  for(const [x,cap] of [[586,'Inlet'],[1014,'Outlet']]) {
    const offset=x<800?-121:121
    title(cap,x+offset,198,45,'gold',a)
    path([[x+offset,239],[x+offset,322],[x,436]],'gold',3,a)
    ring(x-24,569,32,'gold',4,b)
  }
  text('Stops',800,711,36,'gold',b)
  line(742,700,583,596,'gold',2.5,b)
  line(858,700,963,596,'gold',2.5,b)
  return
}
// These are relative pressures in a teaching pump, not clinical values.
const middle=beat===17?mix(.51,.16,win(.00,.33,p)):
  beat===18?mix(.16,.47,win(.15,.55,p)):
  beat===19?mix(.47,.69,win(.18,.72,p)):mix(.69,.94,win(.14,.42,p))-.45*win(.77,.97,p)
const inlet=.34,outlet=.79
const pressure=(x,level,name,k)=>{
 const y=660
 rect(x-188,y+60,376,26,'ink',.16,13)
 rect(x-188,y+60,376*level,26,k,.95,13)
 dot(x-188+376*level,y+73,17,k)
 text(name,x,y+18,39,k)
}
pressure(308,inlet,'Left atrium','blue')
pressure(800,middle,'Left ventricle','ink')
pressure(1292,outlet,'Aorta','coral')
if(beat===19)title('Pressure rises. Volume stays the same.',800,821,44,'gold',win(.22,.56,p))
else if(beat===20&&p>.81)title('The outlet shuts again.',800,821,44,'gold',win(.84,.97,p))
else text('Relative pressure in the model',800,821,33,'soft')
const leftOpen=beat===17?win(.18,.32,p):beat===18?1-win(.32,.45,p):0
const rightOpen=beat===20?win(.26,.4,p)*(1-win(.84,.96,p)):0
function sign(label,x,a,yes){
 const color=yes?'mint':'gold'
 if(a===0)return
 const right=x>800
 const off=right?116:-116
 text(label,x+off,208,38,color,a)
 path([[x+off,249],[x+off,318],[x,436]],color,2.7,a)
}
if (beat===17){
 sign('Open',589,leftOpen,true)
 sign('Closed',1011,win(spoken('high pressure',.63)-.12,spoken('holds',.79),p),false)
}
if (beat===18){
 sign('Open',589,leftOpen,true)
 sign('Closed',589,1-leftOpen,false)
 sign('Closed',1011,1,false)
}
if (beat===19) {
 sign('Closed',589,1,false)
 sign('Closed',1011,1,false)
}
if (beat===20) {
 sign('Closed',589,1,false)
 sign('Closed',1011,1-rightOpen,false)
 sign('Open',1011,rightOpen,true)
}
