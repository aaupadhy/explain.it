const W=win, A=(a,b,c,d)=>W(a,b)*(1-W(c,d))
const info=(s,a)=>{if(a>0)text(s,800,103,57,'ink',a,'center','serif')}
info('Are you allowed to take that step?',1-W(2,2.18))
info('Two machines, one fraction',A(2.22,2.48,3.16,3.43))
info('The choices form a convex set',A(3.46,3.7,4.15,4.39))
const diagram=1-W(8.44,8.64), pair=W(1.99,2.73), shrink=W(4.12,4.77)
const collapse=W(4.92,5.50), clock=1-W(9.2,9.39)
const x1=mix(mix(343,443,pair),206,collapse),y1=mix(mix(437,570.5,pair),333,collapse)
const x2=mix(mix(1260,1157,pair),630,collapse),y2=mix(mix(437,327.5,pair),202,collapse)
const f=mix(.5,.10,shrink)
const x=mix(x1,x2,f),y=mix(y1,y2,f)
if(diagram>0){
  const d=diagram
  const s=pair*(1-collapse)
  if(s>0){
    const L=205,R=1395,T=206,B=692
    rect(L,T,R-L,B-T,'mint',.055*s,1)
    for(let i=0;i<=10;i++){
      const v=mix(L,R,i/10)
      line(v,T,v,B,'soft',1,s*.18)
    }
    for(let i=0;i<=4;i++)line(L,mix(T,B,i/4),R,mix(T,B,i/4),'soft',1,s*.18)
    line(L,T,R,T,'mint',3,s*.64);line(R,T,R,B,'mint',3,s*.64)
    line(L,B,R,B,'mint',3,s*.64);line(L,T,L,B,'mint',3,s*.64)
    text('hours on machine A',R,745,29,'soft',s,'right')
    text('B',L-34,T,36,'soft',s)
    const coords=A(2.16,2.56,3.67,3.93)
    text('(2, 1)',x1-91,y1+53,35,'coral',coords,'center','mono')
    text('(8, 3)',x2+90,y2+60,35,'blue',coords,'center','mono')
    text('(5, 2)',x+99,y+67,38,'mint',coords*W(2.76,2.94),'center','mono')
    const trace=A(2.32,2.64,3.15,3.49)*s
    if(trace>0){
      for(const [a,b] of [[x1,y1],[x2,y2],[x,y]]){
        line(L,b,a,b,'mint',2.4,.73*trace,10)
        line(a,b,a,B,'mint',2.4,.73*trace,10)
      }
    }
  }
  const illegal=A(.4,.8,2.03,2.38)
  const travel=W(2.5,2.86)
  if(illegal>0){
    line(x1+23,y1,x2-23,y2,'soft',3,illegal*.38,11)
    ring(x,y,18,'coral',3,illegal)
    line(x-24,y-24,x+24,y+24,'coral',5,illegal)
    text('no split orders',x,y+90,34,'coral',illegal)
  }
  const far=1-W(1.87,2.18)
  if(far>0){
    text('Supplier A',x1,y1-108,35,'soft',far)
    text('Supplier B',x2,y2-108,35,'soft',far)
    text('$10',x1,y1+100,56,'coral',far,'center','mono')
    text('$6',x2,y2+100,56,'blue',far,'center','mono')
  }
  const ball=W(4.23,4.52)*d, radius=mix(121,91,collapse)
  if(ball>0){
    dot(x1,y1,radius,'coral',ball*.063)
    ring(x1,y1,radius,'coral',2.3,.67*ball)
    const a=ball*(1-collapse)
    line(x1,y1,x1-radius,y1,'coral',3,a)
    text('r',x1-radius/2,y1+33,39,'coral',a,'center','serif')
  }
  line(x1,y1,mix(x1,x2,travel),mix(y1,y2,travel),'soft',4,travel*d)
  line(x1,y1,x,y,'mint',6,d*travel)
  point(x1,y1,'coral',14,d)
  point(x2,y2,'blue',14,d)
  point(x,y,'mint',13,travel*d)
  tex('x',x1-43,y1-43,47,pair*d)
  tex('y',x2+43,y2-42,47,pair*d)
  tex('z',x+12,y-55,47,travel*d)
  tex('mix',mix(800,400,collapse),mix(789,466,collapse),47,A(3.66,4.14,7.02,7.45)*d)
  tex('along',450,111,44,A(4.2,4.36,4.94,5.06))
  tex('tiny',1127,111,44,A(4.52,4.77,5,5.16))
  const linked=W(5.40,5.63)*d
  if(linked>0){
    const a=linked, L=913,R=1444, top=221,low=416
    text('PLANS',401,90,30,'soft',a,'center','mono')
    text('PRICES',1178,90,30,'soft',a,'center','mono')
    line(785,105,785,463,'soft',1.5,.28*a)
    line(L,top,R,top,'mint',3,.65*a,8)
    line(L,top,R,low,'gold',4,a)
    point(L,top,'coral',12,a);point(R,low,'blue',12,a)
    point(mix(L,R,f),mix(top,low,f),'gold',10,a)
    text('$10',L,163,35,'coral',a,'center','mono')
    text('$6',R,359,35,'blue',a,'center','mono')
    text('t = 0.1',389,172,35,'mint',a)
    text('$9.60',L+53,327,38,'gold',a*W(6.19,6.47),'center','mono')
    line(mix(L,R,f),top+38,mix(L,R,f),281,'gold',2.2,W(6.15,6.42)*a)
    tex('rival',1176,479,41,a*W(7.15,7.45))
  }
}
const proof=W(5.24,5.55)*clock
if(proof>0){
  const extend=W(6.02,6.29),discount=W(7.22,7.46),end=W(8,8.31),pull=W(8.42,8.96)
  const Y=mix(615,456,pull)
  const xl=mix(mix(670,222,extend)-64*end,568,pull)
  const xz=xl+240
  const bound=944-64*end
  const a=proof*(1-W(8.37,8.56))
  const expand=W(6.29,6.5)
  const heading=(s,x,o,c)=>text(s,x,745,34,c,a*o)
  tex('xdef',xl,Y,56,proof)
  tex('le',xl+120,Y,51,a)
  tex('zdef',xz,Y,56,a)
  tex('le',xz+120,Y,51,a*expand)
  tex('ch',bound,Y,51,a*expand*(1-W(7.08,7.22)))
  tex('short',bound,Y,49,a*discount)
  tex('lt',mix(1228,800,pull),Y,54,end*proof)
  tex('same',mix(1370,1050,pull),Y,56,end*proof)
  heading('local test',xl+120,1,'coral')
  heading('convexity',bound,expand*(1-W(7.08,7.22)),'gold')
  heading('positive discount',bound+27,discount,'gold')
  if(discount>0&&pull<1){
    line(bound-72,Y+69,bound+236,Y+69,'gold',3,discount*a)
  }
  if(pull>0)text('Impossible',800,310,47,'gold',pull*proof,'center','serif')
}
const theorem=A(9.40,9.74,10.00,10.21)
if(theorem>0){
  text('Convex cost. Convex set.',800,283,38,'soft',theorem)
  text('Every local minimum is global.',800,463,91,'ink',theorem,'center','serif')
}
if(t>10.06){
  const tie=W(10.18,10.42),l=319,r=1281,h=481
  info('What if the two best prices tie?',tie*(1-W(11.46,11.65)))
  info('Every mixture ties for the minimum',W(11.69,11.86))
  line(l,h,mix(l,r,W(10.35,10.57)),h,'gold',4,tie)
  point(l,h,'coral',14,tie);point(r,h,'blue',14,tie)
  text('minimum',l,h+78,36,'coral',tie);text('minimum',r,h+78,36,'blue',tie)
  if(t>10.55)text('?',800,h-72,84,'ink',A(10.56,10.76,11,11.1),'center','serif')
  if(t>=11){
    const low=W(11,11.15),high=W(11.21,11.36)
    rect(l,h,r-l,233,'coral',.08*low)
    rect(l,h-233,r-l,233,'mint',.08*high)
    text('lower would beat the minimum',800,639,36,'coral',low)
    text('higher would break convexity',800,338,36,'mint',high)
    for(let i=1;i<20;i++)point(mix(l,r,i/20),h,'gold',8,W(11.45+.016*i,11.58+.016*i))
  }
}
