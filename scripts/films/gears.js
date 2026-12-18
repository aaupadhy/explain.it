// p is the fraction of this exact spoken line. Pick the cue at its left
// boundary even during a hold, when t is the next integer.
const cue=Math.round(t-p), pi=Math.PI, tau=2*pi
const when=(s,f)=>words.includes(s)?at(s):f
const reveal=(s,f)=>win(when(s,f)-.025,when(s,f)+.055,p)
const spin=(d,atSec)=>clamp((p*seconds-Math.max(0,Math.min(atSec,seconds-d-.18)))/Math.max(.1,Math.min(seconds-.12,d)))
const disc=(x,y,r,c,a)=>{ dot(x,y,r+5,'bg',a); dot(x,y,r,c,a) }
if(cue===0){
  const hint=win(.07,.19,p)*(1-win(.82,1,p))
  const a=win(.15,.24,p)*(1-win(.79,1,p))
  ring(425,303,27+10*Math.sin(p*14), 'ink',4,hint)
  ring(877,182,27+10*Math.sin(p*14), 'ink',4,a)
  const ask=reveal('where will',.72)
  text('Where will it stop?',1366,412,39,'ink',ask)
  line(1258,460,1474,460,'gold',3,ask)
  return
}
const third=cue>=13, N=third?36:24
const appear=cue===2?win(.14,.43,p):1
if(cue===2)rect(-2,-2,1604,904,'bg',appear)
const inset=cue===5?win(.015,.28,p):cue===6?1:cue===7?1-win(.54,.77,p):0
const module=(third?17.8:25.4)*mix(1,4.1,inset)
const cx=mix(third?480:580,800,inset), cy=450
const rb=6*module, ro=N*module/2, bx=cx-rb, ox=cx+ro
const slow=spin(6,1.7), fast=spin(3,.45)
// Each spoken total gets a separate shot. Finish the turn just before
// naming the count and hold it until the next instruction.
const group=(n,phrase)=>12*(n-1+win(0,Math.max(.09,when(phrase,.38)-.035),p))
const step=[
  0,0,12,12*(1-win(.005,.205,p)),
  win(.015,.285,p),1,
  1+win(when('Watch what',.47),when('to meet it',.94),p),
  2*(1-win(.76,.97,p)),12*slow,12,12*(1-win(0,.24,p)),
  12*fast,12+12*spin(3,.32),0,
  group(1,'Twelve teeth'),group(2,'Twenty-four'),group(3,'Thirty-six')
][cue]
const turn=Math.floor(step+1e-6), angleB=step*tau/12, angleO=-step*tau/N
const pol=(x,r,a)=>[x+r*Math.cos(a),cy+r*Math.sin(a)]
const arc=(x,r,start,end,c,width,a=1)=>{
  if(Math.abs(start-end)>.0001)path(sample(q=>pol(x,r,q),start,end,90),c,width,a)
}
const curvedArrow=(x,r,lo,hi,c,a)=>{
  arc(x,r,lo,hi,c,6,a)
  arrow(...pol(x,r,mix(lo,hi,.955)),...pol(x,r,hi),c,7,a)
}
const counting=cue>=8?1:0
const on=appear
const draw=(x,r,n,phase,color,home,ang)=>{
  const z=module/25.4
  // A sunken hub, turned rim, notches machined at the angular tooth pitch.
  spurGear(x,cy+7*z,n,module,phase,color,.18,4,.42*on)
  spurGear(x,cy,n,module,phase,color,.38,4,on)
  ring(x,cy,r-1.7*module,color,6*z,.82*on)
  ring(x,cy,r-1.96*module,'bg',3*z,.84*on)
  dot(x,cy,r-2.06*module,'bg',.78*on)
  for(let j=0;j<6;j++){
    const theta=ang+j*pi/3
    line(...pol(x,1.35*module,theta),...pol(x,r-2.12*module,theta),color,.58*module,.13*on)
    dot(...pol(x,r-2.68*module,theta),.16*module,color,.61*on)
  }
  dot(x,cy,1.45*module,color,.34*on)
  ring(x,cy,1.45*module,color,3*z,.9*on)
  ring(x,cy,.7*module,'bg',5*z,on)
  disc(x,cy,.57*module,'ink',on)
  const rTrack=r-1.13*module
  const sign=x===bx?1:-1
  if(counting){
    // The ticks are fixed to the frame. A completed tooth interval lights
    // exactly one tick on each rim. The tracks begin at the two white marks.
    const fill=step>n ? (step%n || n):step
    const count=Math.floor(fill+.00001)
    arc(x,rTrack,home,home+sign*fill*tau/n,color,5,.7)
    for(let j=1;j<=n;j++){
      const pos=pol(x,rTrack,home+sign*j*tau/n)
      dot(...pos,10,'bg',1)
      ring(...pos,8,color,2.8,.96)
      if(j<=count)dot(...pos,7,'mint',1)
    }
  }
  const start=pol(x,r+1.62*module,home)
  line(...start,...pol(x,r+2.1*module,home),'ink',5,on)
  const end=pol(x,r+.06*module,home+ang)
  disc(...end,Math.max(12,12*z),'ink',on)
  // A fine pointer ties the paint mark to the axle, even at the contact.
  line(...pol(x,1.76*module,home+ang),...pol(x,r-2.2*module,home+ang),color,5,.95*on)
  return end
}
const m1=draw(bx,rb,12,step,'blue',-pi/2,angleB)
const m2=draw(ox,ro,N,.5-step,'gold',-pi/2+pi/N,angleO)
const pair=appear*(1-inset)
if(cue<=7){
  text('12 teeth',bx,cy+rb+100,38,'blue',pair)
  text('24 teeth',ox,cy+ro+85,38,'gold',pair)
  const focus=(cue===2?reveal('right here',.68):1)*(1-inset)
  ring(cx,cy,51,'mint',4,.95*focus)
  if(cue===2){
    text('Contact',212,108,44,'mint',focus)
    path([[311,108],[466,108],[cx-12,cy-52]],'mint',3,focus)
  }
  if(cue===3){
    text('Rewind',1370,431,42,'ink',1-win(.22,.33,p))
    text('Which way?',1370,431,44,'ink',reveal('which way',.82))
  }
  if(cue===4 || cue===5) {
    const s=(cue===4?win(.015,.12,p):1)*(1-inset)
    arrow(cx-15,cy-81,cx-15,cy+92,'blue',7,s)
    arrow(cx+15,cy-81,cx+15,cy+92,'gold',7,s)
    const ra=cue===4?reveal('Trace',.15):1-inset
    curvedArrow(bx,rb+62,pi+.18,1.49*pi,'blue',ra)
    curvedArrow(ox,ro+56,-.23,-1.23,'gold',ra)
    text('Clockwise',bx,123,38,'blue',ra)
    text('Counterclockwise',1329,99,32,'gold',ra)
  }
  if(cue>=5){
    // Reuse the identical engaged pair at higher magnification. A ring
    // tracks the next tooth until it reaches the fixed point of contact.
    const q=(step-1)*tau/12
    const cur=pol(bx,rb,q), next=pol(bx,rb,q-tau/12)
    const gap=pol(ox,ro-.74*module,pi-(step-2)*tau/24)
    const source=inset*(cue===5?reveal('white ring',.25):0)
    const moving=inset*(cue===5?reveal('next blue',.78):1)
    ring(...cur,38,'ink',5,source)
    ring(...next,38,'mint',5,moving)
    ring(...gap,33,'gold',5,moving)
    const plate=(txt,x,y,w,col,opacity)=>{
      rect(x-w/2,y-40,w,80,'bg',.98*opacity,12)
      text(txt,x,y,37,col,opacity)
    }
    const movingLabel=moving*(cue===6?1-win(.63,.82,p):cue===7?0:1)
    plate('Next tooth',306,101,308,'mint',movingLabel)
    line(462,101,next[0]-41,next[1],'mint',3,movingLabel)
    plate('Next gap',1312,167,261,'gold',movingLabel)
    line(1175,167,gap[0]+42,gap[1],'gold',3,movingLabel)
    if(cue===5){
      plate('Tooth in a gap',400,644,370,'ink',source)
      line(554,597,cur[0]-28,cur[1]+29,'ink',3,source)
    }
    if(cue===7){
      const barrier=pol(ox,ro+.14*module,pi+pi/24)
      const alpha=win(.10,.22,p)*(1-win(.47,.58,p))
      ring(...barrier,43,'gold',5,alpha)
      plate('This tooth blocks it',1232,149,435,'gold',alpha)
      line(1010,179,barrier[0]+30,barrier[1]-35,'gold',3,alpha)
      text('Rewind',1380,444,43,'ink',win(.77,.84,p)*(1-win(.94,1,p)))
    }
  }
  return
}
const rx=1368
text('12 teeth',bx,cy+rb+98,38,'blue')
text(N+' teeth',ox,cy+ro+81,38,'gold')
const readout=(label,value,y,c)=>{
  text(label,rx,y,33,c)
  text(value,rx,y+78,63,'ink',1,'center','mono')
}
if(cue===8||cue===9||cue===11||cue===12){
  readout('Teeth passed',String(turn),232,'mint')
  if(cue===9){
    const light=reveal('empty marks',.35)
    arc(ox,ro-3.6*module,-pi/2+pi/N,pi/2+pi/N,'gold',6,light)
    text('12 more',ox+133,cy,35,'gold',light)
    const split=reveal('half',.68)
    text('12 of 24',rx,500,38,'gold',split)
    text('Half a turn',rx,566,42,'ink',split)
  }else if(cue===12){
    text('Two blue turns',rx,503,36,'blue',win(.36,.5,p))
    text('One orange turn',rx,562,34,'gold',win(.43,.53,p))
  }else{
    const elapsed=cue===8?6*slow:3*fast
    readout('Elapsed',elapsed.toFixed(1)+' s',503,'soft')
  }
  ring(cx,cy,45,'mint',3,.5)
}
if(cue===10){
  const rewind=1-win(.25,.34,p)
  text('Rewind',rx,430,43,'ink',rewind)
  text('Twice as fast',rx,394,37,'mint',1-rewind)
  text('3 seconds',rx,455,42,'ink',1-rewind)
}
if(cue===13) {
  text('How many',rx,397,39,'ink',reveal('How many',.54))
  text('blue turns?',rx,451,39,'blue',reveal('How many',.54))
}
if(cue>=14) {
  readout('Teeth passed',String(turn),226,'mint')
  const n=Math.floor((step+.001)/12)
  readout('Blue turns',String(n),503,'blue')
}
