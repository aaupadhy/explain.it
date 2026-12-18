const W=win, A=(a,b,c,d)=>W(a,b)*(1-W(c,d))
const center=800, X0=mix(800,406,W(2.01,2.58)), scale=mix(1910,900,W(2.01,2.58))
const X=u=>X0+u*scale, Y=v=>445+(10-v)*62
const label=(s,x,y,size,c='ink',a=1,align='center')=>text(s,x,y,size,c,a,align,'serif')
const money=(n,x,y,c,a=1)=>text('$'+n,x,y,42,c,a,'center','mono')
const col='mint', rival='blue', me='coral'
const change=W(3.11,3.61), shroud=W(7.37,7.95), region=W(9.06,9.54)
const exposure=W(2.04,2.67), end=.2+.915*exposure
const F=u=>mix(10+8*u*u,6+10*(1-u)**2,change*smooth((u-.20)/.58))
const H=u=>10-4*u
const strip=.2*Math.pow(.1,W(13.48,13.94)+2*W(15.36,15.86))
const L=X(-strip), R=X(strip)
const y=Y(10), by=Y(6)
const mag=A(9.55,9.77,13.02,13.22)+A(14.16,14.54,15.07,15.28)
const header=(s,a)=>{if(a>0)label(s,center+mag*110,96,mag>.01?49:59,'ink',a)}
header('Is ten dollars the best you can do?',A(.06,.3,2.02,2.25))
header('One possible curve',A(2.31,2.6,3.07,3.25))
header('Same neighborhood. A very different answer.',A(3.32,3.61,4.15,4.42))
header('A local minimum',A(4.44,4.60,5.02,5.26))
header('Could this curve be convex?',A(5.08,5.25,6.12,6.36))
header('This curve breaks the promise',A(6.38,6.58,7.04,7.25))
header('Can any curve fit?',A(7.28,7.51,8.07,8.23))
header('How much of the discount have we earned?',A(9.28,9.52,10.08,10.29))
header('Where can the dot go?',A(10.35,10.6,12.96,13.2))
header('What if we shrink the neighborhood?',A(13.24,13.5,14.03,14.35))
header('Still nowhere to put it.',A(14.42,14.65,15.02,15.22))
header('The gap survives every zoom',W(15.3,15.6))
const sceneAlpha=1-smooth(mag*2.5)
if(sceneAlpha>.001){
  const a=sceneAlpha
  const gloss=1-W(2,2.48)
  rect(L,220,2*strip*scale,535,'blue',a*(.065+.04*gloss),3)
  for(const xx of [L,R])line(xx,220,xx,773,'blue',2,a*.47,9)
  const u0=X(-.29)
  line(u0,755,X(1.115),755,'soft',2,a*.65)
  line(X0,747,X0,765,me,4,a)
  tex('x',X0,806,53,a)
  const under=A(.5,.76,4.82,5.15)*a
  if(under>0){line(L,209,R,209,'blue',2,under*.65);text('your neighborhood',X0,174,35,'blue',under)}
  const priceGuide=W(.18,.5)
  line(X(-.27),y,mix(X0,X(1.1),exposure),y,'soft',2,a*priceGuide*.48,10)
  const left=-.20-.09*exposure
  const curve=a*(1-shroud)
  if(curve>0){
    for(const [lo,hi,o] of [[left,-.2,exposure],[-.2,.2,1],[.2,end,exposure]]){
      if(hi<=lo)continue
      const ps=sample(u=>[X(u),Y(F(u))],lo,hi,130)
      path(ps,col,18,curve*o*.065);path(ps,col,5,curve*o)
    }
    const run=A(1.03,1.14,1.57,1.74)
    const move=-.168*W(1.01,1.16)+.339*W(1.18,1.42)-.171*W(1.44,1.67)
    if(run>0)point(X(move),Y(F(move)),col,11,run)
  }
  const b=W(3.52,3.8)*a
  const through=W(5.28,5.55)
  const spoiler=A(6.05,6.34,7.1,7.5)
  if(spoiler>0){
    const top=sample(u=>[X(u),Y(F(u))],.001,.512,100).filter((p,i)=>p[1]<=Y(H(.001+.511*i/100)))
    const last=(top.at(-1)[0]-X0)/scale
    area([...top,[X(last),Y(H(last))],[X0,y]],'coral',spoiler*.17)
    const x=X(.305),yy=Y(F(.305))
    line(x,yy-14,x,yy-89,'coral',2.6,spoiler)
    text('above the string',x,yy-123,35,'coral',spoiler)
  }
  if(through>0){
    line(X0,y,X(through),Y(H(through)),'gold',12,a*.09)
    line(X0,y,X(through),Y(H(through)),'gold',4,a)
    const down=A(8.07,8.52,9.03,9.31)
    if(down>0){
      area([[X0,y],[X(1),y],[X(1),by]],'gold',.09*a*down)
      text('four dollars',X(.82),y+69,34,'gold',a*down)
      arrow(X(1),y+7,X(1),by-21,'gold',3,a*down)
    }
  }
  if(b>0){
    line(X(1),by,X(1),750,rival,2,b*.8,8)
    point(X(1),by,rival,14,b)
    money('6',X(1)+64,by-49,rival,b)
    tex('y',X(1),804,53,b)
  }
  if(region>0){
    const f=.5*strip*region
    line(X(f),Y(H(f)),X(f),755,'gold',2,a*.7,7)
    point(X(f),Y(H(f)),'gold',11,a)
    const hint=A(9.3,9.48,13,13.38)
    if(hint>0)text('10%',X(f)+35,801,33,'gold',hint*a,'center','mono')
    if(t>13){
      const n=W(13.76,13.92)
      text('1%',X0+59,801,33,'gold',n*a*(1-W(15,15.29)),'left','mono')
    }
  }
  point(X0,y,me,15,a)
  money('10',X0,y-83,me,a)
  const disc=W(15.32,15.7)
  if(disc>0){
    const f=strip/2
    const tx=1053
    text('fraction of the trip',tx,216,35,'soft',disc)
    text('t = '+f.toFixed(5),tx,272,42,'ink',disc,'center','mono')
    text('discount',tx,350,35,'soft',disc)
    text('4t = '+(4*f).toFixed(5),tx,398,42,'gold',disc,'center','mono')
    tex('positive',686,303,63,disc)
  }
}
if(mag>.001){
  const a=mag, left=mix(X0,270,a),right=mix(R,1318,a), top=mix(445,329,a), bottom=mix(Y(H(strip)),713,a)
  const x=(left+right)/2,y=(top+bottom)/2, show=W(.76,1,a)
  const first=t<13.5,amt=first?'9.60':'9.96'
  rect(left,186,right-left,566,'blue',.043*a)
  line(left,179,left,760,me,2,a*.35,10)
  line(right,179,right,760,'blue',2,a*.55,8)
  const ceil=first?W(10.02,10.43):1, floor=first?W(11.33,11.72):1
  area([[left,top],[right,bottom],[right,751],[left,751]],'gold',.075*show*ceil)
  rect(left,186,right-left,top-186,'mint',a*.09*floor)
  line(left,top,right,top,'mint',4,a*(.23+.77*floor),10)
  line(left,top,right,bottom,'gold',5,smooth(3*mag))
  line(x,200,x,765,'soft',2.2,.57*a,9)
  const gap=W(11.53,11.97)*W(.82,1,a)
  if(gap>0){
    rect(x-13,top,26,y-top,'coral',.18*gap,4)
    line(x,top,x,y,'coral',4,gap)
    line(x-18,top,x+18,top,'coral',4,gap)
    line(x-18,y,x+18,y,'coral',4,gap)
    const z=first?'40¢':'4¢'
    text(z,x-48,(top+y)/2,42,'coral',gap,'right','mono')
  }
  point(left,top,me,14,smooth(4*mag));money('10',left-92,top,me,show)
  point(x,y,'gold',12,a)
  if(show>0){
  text(first?'one tenth':'one hundredth',x,806,38,'ink',show)
  text('starting plan',left,806,34,'soft',show)
  text('edge of the strip',right,806,34,'soft',show)
  text('at most $'+amt,x+49,y-39,38,'gold',show*ceil,'left')
  text('at least $10',x+49,top-47,38,'mint',show*floor,'left')
  }
  if(show>0){
    const u=first?1:10
    text('×'+u+' view',1250,251,30,'ink',show,'right','mono')
    const x0=101,y0=118,x1=314,y1=173
    line(x0,y0,x1,y1,'gold',2.5,show)
    point(x0,y0,me,7,show);point(x1,y1,'blue',7,show)
    const fraction=first?.2:.02
    const w=(x1-x0)*fraction
    rect(x0-3,y0-8,w+6,28,'blue',.22*show)
    line(x0+w,y0-11,x0+w,y0+19,'blue',2.8,show)
    text(first?'20% of trip':'2% of trip',106,72,30,'blue',show,'left')
  }
  if(first){
    const test=A(10.59,10.89,12.82,13.07)
    const yy=mix(622,top,W(12.04,12.46))
    ring(x,yy,31,'ink',2.4,a*test)
    point(x,yy,'ink',12,a*test)
    text('?',x-55,yy-4,48,'ink',test*a*(1-W(11.39,11.8)),'right','serif')
    const bad=A(11.08,11.27,12,12.22)+W(12.45,12.71)
    if(bad>0){
      const by=t<12.4?yy:top
      line(x-20,by-20,x+20,by+20,'coral',7,a*test*bad)
      line(x-20,by+20,x+20,by-20,'coral',7,a*test*bad)
    }
  }
}
