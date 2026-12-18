// A sliding control and a literal square. Keep the blue target fixed.
const dial=win(.93,1.15),table=win(4.03,4.52),question=win(4.54,4.87),answer=win(5.02,5.48)
const x=n=>800+(n-3)*177, y=591
const word=(s,f)=>words.includes(s)?at(s):f
const lead=(1-dial), coin=win(word('eighteen litres',.26),word('eighteen litres',.26)+.1,p)
text('Six days',800,150,62,'ink',lead,'center','serif')
function stamp(x,y,side,value,c,a){
  rect(x-side/2,y-side/2,side,side,c,a*.19,6)
  for(const s of [-1,1]){line(x+s*side/2,y-side/2,x+s*side/2,y+side/2,c,3,a);line(x-side/2,y+s*side/2,x+side/2,y+s*side/2,c,3,a)}
  text(value,x,y,39,c,a)
}
const fill=win(word('Over six days',.12),word('Over six days',.12)+.12,p)
path([[379,217],[379,374],[1312,374],[1312,217]],'blue',5,lead)
rect(379,374-fill*119,933,119*fill,'blue',.26*lead)
line(379,374-fill*119,1312,374-fill*119,'blue',5,lead)
for(let i=0;i<6;i++){
 const X=435+i*164
 line(X,363,X,374,'blue',3,lead)
 stamp(X,518,108,'$4','gold',lead*win(word('I pay',.44)+i*.012,word('I pay',.44)+.07+i*.012,p))
 stamp(X,693,108,'$0','mint',lead*win(word('you pay',.69)+i*.012,word('you pay',.69)+.07+i*.012,p))
}
text('My bills',293,518,44,'gold',lead*coin,'right')
text('Yours',293,693,44,'mint',lead*coin,'right')
text('18 L total',293,311,42,'blue',lead*coin,'right')
if(dial>0){
  const shift=win(6.75,7.42)
  const k=win(1.57,1.8), turn=win(3,3+word('five?',.23)+.012), swap=win(4.78,5.21)
  const position=3-2*k+4*turn-2*swap,Y=y+39*table
  const low=1-table
  text('Three litres a day',800,92,55,'ink',low*dial,'center','serif')
  line(x(0),Y,x(6),Y,'soft',5,dial)
  for(let i=0;i<=6;i++){
    const c=i===3?'blue':'soft'
    line(x(i),Y-13,x(i),Y+13,c,4,dial)
    text(i,x(i),Y+57,41,c,dial)
  }
  text('litres',1445,Y+51,34,'soft',dial)
  const sq=win(2.14,2.64)
  const width=Math.abs(position-3)*177
  const cx=(x(3)+x(position))/2, tint=position>3?'gold':'coral'
  const h=Y-23
  if(sq>0&&low>0){
    rect(cx-width/2,h-width*sq,width,width*sq,tint,.17*low,1)
    for(let i=-1;i<=1;i++){
      line(cx+i*width/2,h,cx+i*width/2,h-width*sq,tint,4,low*sq)
      line(cx-width/2,h-(i+1)*width*sq/2,cx+width/2,h-(i+1)*width*sq/2,tint,4,low*sq)
    }
    for(let i=0;i<4;i++)text('$1',cx+width*(i%2-.5)/2,h-width*sq*(Math.floor(i/2)+.5)/2,48,tint,low*win(2.61+i*.055,2.76+i*.055)*win(95,176,width))
  }
  line(x(3),168,x(3),Y,'blue',3,low*dial,12)
  const miss=win(1.49,1.99)*low
  line(x(3),Y-23,x(position),Y-23,tint,7,miss)
  point(x(position),Y,'ink',15,dial)
  const mark=win(1.47,1.67)*(1-win(2.01,2.14))
  for(const [i,key] of [[1,'coral'],[5,'gold']]){
    ring(x(i),Y,25,key,5,mark)
    text(i+' L',x(i),Y-166,46,key,mark)
  }
  text('2 L short',x(2),Y-80,45,'coral',win(1.62,1.91)*(1-win(2.01,2.21)))
  text('2 L over',x(4),173,43,'gold',win(3.33,3.59)*low)
  tex('cost',1171-729*turn,379,52,win(2.48,2.97)*low*(1-pulse(3,3.42)))
  if(table>0){
    const full=1-shift*.42
    for(let i=0;i<6;i++){
      const X=401+i*164, appear=win(4.02+i*.073,4.15+i*.075)
      const q=appear*full
      text(i%2?'5 L':'1 L',X,157,43,'ink',q)
      text('$4',X,226,42,'gold',q)
      text('3 L',X,345,43,'ink',answer*full)
      text('$0',X,414,42,'mint',answer*full)
    }
    line(297,285,1315,285,'soft',2,.46*table)
    text('Me',236,190,44,'gold',table,'right')
    text('You',236,371,44,'mint',question,'right')
    text('?',800,372,64,'mint',question*(1-answer))
    text('$4 / day',1430,192,38,'gold',win(6.11,6.49))
    text('$0 / day',1430,375,38,'mint',win(6.54,6.87))
    point(x(1),Y,'gold',12,table)
    point(x(5),Y,'gold',12,table)
    point(x(3),Y,'mint',15,answer)
    text('Was that just luck?',800,514,53,'ink',shift,'center','serif')
  }
}
