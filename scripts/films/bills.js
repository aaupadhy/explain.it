// The row of settings stays where it was. Each bill now becomes a height.
const x=n=>800+(n-3)*177,y=n=>630-102*n,cost=n=>(n-3)**2
const chart=win(.06,.73), chord=win(1.28,1.61),tilt=win(2.19,2.55)
const a=1,b=5-tilt
const q=win(3.02,3.42)/2-win(6.08,6.47)/6
const input=mix(a,b,q),avg=mix(cost(a),cost(b),q)
const pick=win(3,3.24), reveal=win(4.34,4.61),under=win(4.62,4.92)
const definition=win(7,7.53)
const gold=y(avg),green=y(cost(input)), u=x(input)
line(x(0),y(0),x(6),y(0),'soft',4)
for(let i=0;i<=6;i++){
  line(x(i),630-10,x(i),630+10,'soft',3)
  text(i,x(i),684,38,'soft')
}
text('litres',1445,683,34,'soft')
arrow(x(0),630,x(0),103,'soft',4,chart)
for(let i=1;i<=5;i++){
  text('$'+i,x(0)-28,y(i),36,'soft',chart,'right')
  line(x(0),y(i),x(6),y(i),'soft',2,chart*.134)
}
for(let i=1;i<=5;i++){
  const v=win(.04+i*.063,.19+i*.068)
  const h=mix(y(0),y(cost(i)),v)
  line(x(i),630,x(i),h,'mint',3,(1-chord)*.64)
  point(x(i),h,'mint',11,(1-chord)*(i%2?1:v))
}
path(sample(n=>[x(n),y(cost(n))],.69,mix(.69,5.31,win(.24,.86)),148),'mint',6,win(.22,.41))
tex('formula',800,107,50,chart*(1-win(1.06,1.41)))
const A=[x(a),y(cost(a))],B=[x(b),y(cost(b))]
point(...A,'gold',12,win(1,1.33));point(...B,'gold',12,win(1,1.34))
line(...A,mix(A[0],B[0],chord),mix(A[1],B[1],chord),'gold',5,chord)
const jumping=win(1.12,1.25)*(1-win(1.42,1.69))
for(let i=0;i<2;i++){
 const [X,Y]=i?B:A
 ring(X,Y,28,'gold',5,jumping*(.5+(i-.5)*Math.sin(t*29)))
}
const intro=win(1.64,1.85)*(1-win(2,2.24))
text('What does this line measure?',800,113,52,'gold',intro,'center','serif')
text('$4',A[0]+43,A[1]-55,42,'gold',tilt)
text('$1',B[0]+68,B[1]-21,42,'gold',win(2.51,2.78),'left')
const during=pick*(1-definition)
line(u,630,u,gold,'soft',3,pick*.82,10)
line(x(0),gold,u,gold,'gold',3,pick*.54,10)
line(u,green,u,gold,'gold',8,win(5.09,5.44))
const extra=win(5.21,5.48)*(1-win(6,6.19))
text('Save $2.25',1079,750,40,'ink',extra,'left')
line(1047,724,u+12,mix(gold,green,.51),'ink',2.3,extra*.69)
point(u,gold,'gold',14,pick)
point(u,green,'mint',14,under)
text('$'+avg.toFixed(2),u+31,gold-46,42,'gold',pick,'left')
text('$'+cost(input).toFixed(2),u-135,green-41,42,'mint',under,'right')
text('Your setting',u,771,39,'mint',reveal*(1-win(4.55,4.83)))
const half=1-win(6.04,6.27)
text('Half the time',849,111,45,'ink',during*half,'center','serif')
text('t = 1/3',806,111,52,'ink',(1-half)*(1-definition),'center','serif')
for(const [hi,dir] of [[x(a),-1],[x(b),1]]){
  const z=win(3.28,3.46)*(1-definition)
  arrow(u+dir*11,728,hi,728,'soft',3,z)
}
text(input.toFixed(1)+' L',u,780,40,'mint',win(4.56,4.89)*(1-definition))
tex('setting',681,103,50,definition)
tex('label',1047,113,35,definition)
tex('test',800,790,53,definition)
const side=win(8.18,8.82)
line(401,834,743,834,'mint',5,side)
line(835,834,1190,834,'gold',5,side)
