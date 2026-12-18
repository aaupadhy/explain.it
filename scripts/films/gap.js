// Lift the vertical differences off the cost curve and rebase them at zero.
const u=win(.7,1.56), wide=win(2.82,3.25)
const x=n=>800+(n-3)*177-149*wide
const price=n=>(n-3)**2,linePrice=n=>5-n
const bottom=n=>630-102*price(n)*(1-u)
const top=n=>bottom(n)-102*(linePrice(n)-price(n))
const h0=630
const a=1,b=4,pick=2+win(5.16,6.2)*.5
const X=x(pick),T=top(pick),h=bottom(pick)
const end=win(5,5.32)
line(x(.25),h0,x(4.91),h0,'soft',3)
for(let i=1;i<=4;i++){
  line(x(i),h0-11,x(i),h0+11,'soft',3)
  text(i,x(i),h0+48,35,'soft',i===2?1-end:1)
}
path(sample(n=>[x(n),630-102*price(n)],.69,5.31),'mint',5,.86*(1-u))
line(x(a),222,x(b),528,'gold',5,.89*(1-u))
const lift=win(.22,1.14)
for(let i=0;i<=44;i++){
 const n=1+3*i/44
 line(x(n),bottom(n),x(n),top(n),'gold',4,lift*.49*(1-end))
}
const edge=win(1.23,1.72)
path(sample(n=>[x(n),top(n)],a,b),'gold',6,edge)
for(const n of [a,b]){
 point(x(n),bottom(n),'gold',11)
 ring(x(n),bottom(n),26,'mint',3,win(2,2.26))
}
const first=win(.04,.33)*(1-win(1.79,2.18))
text('How much do you save?',804,119,56,'ink',first,'center','serif')
tex('left',x(a),740,43,win(2.31,2.56))
tex('right',x(b),740,43,win(2.44,2.77))
const word=(s,f)=>words.includes(s)?at(s):f
const expanded=win(3+word('saving is',0),3+word('saving is',0)+.12)
tex('q',799,115,53,expanded*(1-win(4.55,4.92)))
tex('quad',1198,282,50,win(3+word('negative x squared',.72),3+word('negative x squared',.72)+.12)*(1-win(4.03,4.16)))
const roots=win(4.12,4.23)*(1-win(5,5.18))
text('A quadratic with two distinct roots',1188,182,34,'soft',roots)
tex('roots',1188,275,44,roots)
text('Leading coefficient:   c = −1',1188,366,34,'gold',win(4.48,4.62)*(1-win(5,5.18)))
tex('negative',1188,469,46,win(4+word('put a minus',.7),4+word('put a minus',.7)+.12)*(1-win(5,5.18)))
tex('product',1162,242,48,end)
const areaLabel=win(6+word('one and a half',.4)-.03,6+word('one and a half',.4)+.1)
const total=win(6+word('There’s our',.8)-.02,6+word('There’s our',.8)+.08)
text('1.5 × 1.5',1191,432,48,'ink',areaLabel)
text('= $2.25',1191,522,58,'gold',total)
line(X,h,X,T,'gold',7,1)
point(X,T,'gold',12)
point(X,h,'mint',11,1-u)
if(u>.02)point(X,h,'ink',10,u)
const lengths=win(5.13,5.41)
for(const [i,n] of [a,b].entries()){
 const z=i?win(5.44,5.68):lengths,dx=i?-1:1, col=i?'blue':'mint'
 arrow(x(n)+21*dx,586,X-15*dx,586,col,5,z)
 text(i?'b − x':'x − a',(X+x(n))/2,551,34,col,z)
}
text('x',X,676,36,'ink',end)
text('$'+((pick-a)*(b-pick)).toFixed(2),X,T-62,44,'gold',total)
