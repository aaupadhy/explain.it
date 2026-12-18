// The moving cell is red throughout. Only the path encodes oxygen content.
const beat = Math.min(14, Math.floor(t - (p === 1 ? .0001 : 0)))
const spoken=(phrase,otherwise)=>words.includes(phrase)?at(phrase):otherwise
function cell(x, y, radius, tagged = true, opacity = 1) {
  if (opacity < .001) return
  if (tagged) {
    dot(x,y,2.02*radius,'gold',.125*opacity)
    ring(x,y,1.49*radius,'gold',3.7,opacity)
  }
  dot(x,y,radius+2,'bg',opacity)
  dot(x,y,radius,'coral',opacity)
  dot(x,y,.59*radius,'bg',.51*opacity)
  path(sample(a=>[x+.79*radius*Math.cos(a),y+.79*radius*Math.sin(a)],3.3,4.76,18),'ink',2,.84*opacity)
}
function mask() {
  for(let i=0;i<40;i++) rect(766+4*i,0,4.2,900,'bg',smooth(i/40))
  rect(926,0,674,900,'bg',1)
}
function title(value,x,y,size=46,tone='ink',opacity=1) {
  text(value,x,y,size,tone,opacity,'center','serif')
}
if (beat===0) {
  const begin=spoken("little gold ring",.69)-.025,a=win(begin,begin+.19,p),r=mix(330,364,p), y=mix(467,453,p)
  path(sample(u=>[800+r*Math.cos(u),y+r*Math.sin(u)],-Math.PI/2,-Math.PI/2+.001+2*Math.PI*a,120),'gold',4,win(begin,begin+.08,p))
  return
}
if (beat===1) {
  const a=win(spoken('how many times',.71)-.1,.86,p)
  for (let i=0;i<48;i++) rect(12*i,0,12.2,900,'bg',.92*a*(1-smooth((i-18)/30)))
  title('One cell.',196,317,59,'ink',a)
  title('One trip.',196,392,59,'ink',a)
  title('How many',196,511,51,'gold',a)
  title('visits?',196,569,51,'gold',a)
  return
}
// These shots already contain the atlas and its projected labels.
if (beat===3 || beat===6) return
if (beat===8) {
 // Keep an animated cross-section in the open margin of the anatomical
 // cutaway. It tracks the cell without guessing a path on the mesh.
 const opacity=win(.09,.17,p)*(1-win(.63,.73,p))
 const squeeze=spoken('squeeze',.38)
 const leaving=spoken('pulmonary valve',.54)
 const open=win(squeeze-.035,squeeze+.055,p)
 const travel=win(squeeze,leaving+.04,p)
 const hw=98-51*travel
 rect(44,54,404,482,'bg',.88*opacity,26)
 text('To lungs',246,116,38,'ink',opacity)
 const y=368
 for(const d of [-1,1]){
   path([[246+43*d,153],[246+43*d,245],[246+hw*d,y-36],[246+hw*d,y+17],[246+37*d,y+62],[246,y+62]],'blue',6,opacity)
   line(246+43*d,245,246+37*d*open,227-24*open,'gold',7,opacity)
 }
 text('Right ventricle',246,485,36,'blue',opacity)
 cell(246,mix(366,168,travel),18,true,opacity)
 return
}

const paired=beat>=7&&beat<=12&&beat!==9
if (paired) mask()
const center=paired?1266:beat===2?1008:beat===4||beat===5?1010:beat===9?1165:803
const radius=paired?161:beat===9?185:216
const lungs=139,toe=731,mid=435,dy=296
const hypothetical=beat===2
const correction=beat<4?0:beat===4?win(spoken('bend',.23)-.045,spoken('in here',.36)+.045,p):1
const cellular=beat>=7&&beat<=14
const pointOn=q=>{
 const r=q<2?radius:radius+(1-correction)*141
 const cos=Math.cos(q*Math.PI*.5),sin=Math.sin(q*Math.PI*.5)
 const y=mid+dy*cos
 const x=center-r*sin
 if(!cellular)return [x,y]
 // A straight route through the chambers and the center of the valve.
 const through=center+(q<2?-radius:radius)
 return [mix(through,x,win(90,200,Math.abs(y-mid))),y]
}
const strand=(a,b,color,amount,opacity=1,dash=0)=>{
  if(amount<.002||opacity<.001)return
  const trace=sample(q=>pointOn(q),a,mix(a,b,amount),110)
  path(trace,color,21,.075*opacity)
  path(trace,color,5,opacity,dash)
}
let q=0
if (beat===2) q=win(.15,.385,p)*1.02+win(.385,.55,p)*.98+win(.62,.86,p)*2
if (beat===4) q=p<.60?2+win(.145,.425,p)+win(.448,.58,p):win(.60,.708,p)+win(.73,.8,p)+win(.8,.895,p)+win(.92,.996,p)
const vessels=spoken('Pressure falls',.38)
const stronger=spoken('stronger push',.86)
if (beat===5) q=1+win(.24,vessels+.13,p)+win(vessels+.16,stronger-.03,p)+.41*win(stronger,.99,p)
if (beat===7) q=win(spoken('Veins',.33)-.06,spoken('right atrium',.56),p)*.815+win(spoken('It slips',.63),spoken('colored gold',.74),p)*.185+win(spoken('into the right ventricle',.87)-.03,.96,p)*.185
if (beat===9) q=1.185+win(.025,spoken('lungs.',.2)+.035,p)*.815
if (beat===10) q=2
if (beat===11) q=2+win(.12,spoken('left atrium',.425),p)*.815+win(spoken('passes',.54),spoken('gold valve',.62),p)*.185+win(spoken('lands',.82)-.03,.94,p)*.185
if (beat===12) q=3.185+win(.15,spoken('toe.',.73),p)*.815
if (beat===13) q=1.185
if (beat===14) q=1.185+.815*win(spoken('squeeze',.31)-.05,spoken('different cells',.83),p)

const drawStart=hypothetical?win(.01,.15,p):1
const leftName=cellular?'Right':'First visit'
const rightName=cellular?'Left':'Second visit'
const boxY=cellular?274:324
const panelW=2*radius+(cellular?287:216)
const sideX=center-radius,otherX=center+radius
const corner=cellular?50:68
const pathHeight=cellular?326:222
const panelAlpha=beat===4?win(.3,.56,p):hypothetical?0:1
rect(center-panelW/2-(cellular?67:0),boxY,panelW,pathHeight,'soft',.075*panelAlpha,corner)
if ((beat===4||beat===5) && panelAlpha>.001) {
  text('One heart',center,mid,38,'ink',panelAlpha)
  // The dashed bypass remains visible while we bend the active return line.
  if(beat===4){
    const ghost=win(.10,.22,p)*(1-win(.52,.69,p))
    path(sample(n=>[center-(radius+141)*Math.sin(n*Math.PI*.5),mid+dy*Math.cos(n*Math.PI*.5)],2,4,90),'coral',3,.48*ghost,10)
    arrow(center+radius+130,mid+67,center+radius+45,mid+67,'gold',4,ghost)
  }
}
if (cellular) {
  text('One heart',center,boxY-24,26,'soft')
}
if (!hypothetical) {
  strand(0,2,'blue',1,.74)
  strand(2,4,'coral',1,.74)
} else {
  strand(0,2,'blue',1,.2,11)
  strand(2,4,'coral',1,.18,11)
}
if (q>0) {
  strand(0,2,'blue',Math.min(1,q/2),.98)
  strand(2,4,'coral',clamp((q-2)/2),.98,hypothetical?12:0)
}

function direction(a,tone,opacity=1) {
  const [x0,y0]=pointOn(a-.068),[x1,y1]=pointOn(a+.068)
  arrow(x0,y0,x1,y1,tone,4.5,opacity)
}
direction(.47,'blue',hypothetical?win(.15,.3,p):1)
direction(1.53,'blue',hypothetical?win(.43,.55,p):1)
direction(2.47,'coral',hypothetical?win(.62,.7,p):1)
direction(3.53,'coral',hypothetical?win(.75,.86,p):1)

function station(x,y,caption,color,alpha=1,active=0) {
  dot(x,y,43,'bg',alpha)
  dot(x,y,40,color,(.11+.3*active)*alpha)
  ring(x,y,39,color,3,alpha)
  if (caption) text(caption,x,y,29,'ink',alpha*clamp((Math.abs(q-(x<center?1:3))-.045)*12))
}
if (cellular) {
  function chambers(x,offset,color,name) {
    const a=offset+.815,b=a+.37
    for (const [u,kind] of [[a,'atrium'],[b,'ventricle']]) {
      const [,y0]=pointOn(u)
      const active=1-smooth(Math.abs(q-u)*6)
      rect(x-180,y0-46,223,92,'bg',1,17)
      rect(x-180,y0-46,223,92,color,.10+.16*active,17)
      rect(x-180,y0-46,5,92,color,.95,2)
      text(name,x-159,y0-18,27,color,1,'left')
      text(kind,x-159,y0+16,30,'ink',1,'left')
      line(x,y0-45,x,y0+45,color,4,.72)
    }
    dot(x,mid,13,'gold')
    dot(x,mid,7,'bg')
  }
  chambers(sideX,0,'blue',leftName)
  chambers(otherX,2,'coral',rightName)
} else {
  const visited=beat===2?win(.2,.36,p):1
  station(sideX,mid,'1','blue',visited)
  station(otherX,mid,'2','coral',correction)
  text(leftName,sideX-67,mid,32,'ink',visited,'right')
  text(rightName,otherX+67,mid,32,'ink',correction,'left')
}
const lab=(value,y)=>title(value,center,y,44,'ink',drawStart)
lab('Lungs',82)
lab('Toe',797)
for(const y of [lungs,toe]){
  dot(center,y,21,'bg',drawStart)
  ring(center,y,20,'ink',3,drawStart)
}
const marker=(q,marked=true,opacity=1)=>{
 const [xx,yy]=pointOn(q)
 cell(xx,yy,16,marked,opacity)
}
if(beat===14)marker(q+2,false)
marker(q,true,beat===2?drawStart:1)

if (beat===2){
 title('My first guess',335,304,59,'soft',win(.01,.134,p))
 title('One visit',335,414,79,'ink',win(.125,.26,p))
 text('Straight from the lungs',335,547,33,'coral',win(.56,.71,p))
 text('back to the toe?',335,591,33,'coral',win(.56,.71,p))
}
if (beat===4) {
 title('Follow the return',344,279,54)
 title('vessels.',344,344,54)
 title('Two visits.',344,503,72,'gold',win(.44,.63,p))
 for(const [index,x] of [[0,sideX],[1,otherX]]) {
   const a=pulse(.62+.18*index,.8+.18*index,p)
   ring(x,mid,43+14*a,'gold',4,a)
 }
}
if (beat===5) {
  title('Pressure here',305,159,52)
  const rise=win(.09,.24,p),first=win(vessels-.025,vessels+.23,p),second=win(stronger-.09,stronger+.02,p)
  const level=.08+.38*rise-.34*first+.76*second
  const tone=second<.35?'blue':'coral'
  const y=675-level*450
  rect(174,225,76,450,'ink',.1,20)
  rect(174,y,76,675-y,tone,.92,19)
  line(156,y,269,y,'ink',5)
  text('Higher',294,241,38,'soft',1,'left')
  text('Lower',294,661,38,'soft',1,'left')
  const firstY=675-.46*450
  line(157,firstY,278,firstY,'blue',3,first,7)
  text('First push',294,firstY,35,'blue',rise,'left')
  text('Second push',294,675-.88*450+40,35,'coral',second,'left')
  text('Relative pressure',306,765,35,'ink')
}
if (beat===7||beat===11){
 const right=beat===7
 const a=right?win(.58,.76,p):win(.39,.63,p)
 const x=right?419:402,y=right?521:473,r=right?89:85
 line(x,y+r+4,x,652,'gold',3,a)
 ring(x,y,r,'gold',3,a*.8)
 title(right?'Tricuspid valve':'Mitral valve',430,704,48,'gold',a)
}
if (beat===9) {
 title('Air sac',345,166,48)
 const exchange=win(spoken('Oxygen',.65)-.07,spoken('crosses',.695)+.035,p)
 for(let i=0;i<2;i++){
   const curve=sample(x=>[x,416+i*20+19*Math.sin(x/105)],80,690,80)
   path(curve,'ink',3,.69)
 }
 text('Thin wall',351,354,29,'soft')
 cell(377,606,82,true,.95)
 for(let i=0;i<8;i++){
   const x=111+i*70,y=243+33*Math.sin(i*2.09)
   const w=win(spoken('Oxygen',.65)-.01+.019*i,.835+.02*i,p)
   const xx=mix(x,369+49*Math.cos(i*2.4),w)
   const yy=mix(y,600+49*Math.sin(i*2.4),w)
   dot(xx,yy,9,'mint')
   dot(xx+14,yy+6,9,'mint')
 }
 title('Blood',375,785,48)
 text('Oxygen',568,174,33,'mint',exchange)
}
if (beat===10){
 const a=win(.29,.48,p)
 rect(50,62,692,117,'bg',.87,19)
 line(88,120,139,120,'blue',9)
 title('Less oxygen',280,118,43)
 line(421,120,472,120,'coral',9,a)
 title('More oxygen',608,118,43,'ink',a)
}
if (beat===12) {
 const a=win(.14,.34,p)
 title('Aorta',140,204,46,'coral',a)
 path([[140,244],[140,278],[264,278],[351,146]],'coral',3,a)
 point(351,146,'coral',8,a)
}
if (beat===13 || beat===14){
 const a=beat===13?0:win(.17,.41,p)
 title('Same beat.',214,365,50,'ink',a)
 title('Different cells.',214,434,50,'gold',a)
 const mark=beat===13?win(.46,.75,p):1
 cell(1315,416,27,true,mark)
 cell(1400,416,27,false,mark)
 text(beat===13?'One at a time?':'Together',1357,510,35,'ink',mark)
}
