// Geometry on a level beam. Only a turn around its center is allowed.
const beat=Math.min(16,Math.floor(t-(p===1?.00001:0)))
const title=(s,x,y,size=51,k='ink',alpha=1)=>text(s,x,y,size,k,alpha,'center','serif')
const spoken=(phrase,otherwise)=>words.includes(phrase)?at(phrase):otherwise
const close=[5,6,7,10].includes(beat)
const zoom=close?1.75:1, center=close?550:800, unit=140.53*zoom, mid=424.7*zoom-(close?304:0)
const toX=distance=>center+distance*unit
function interval(left,right,y,color,name,a=1){
 const l=toX(left),r=toX(right)
 line(l,y,r,y,color,3,a)
 line(l,y-12,l,y+12,color,4,a)
 line(r,y-12,r,y+12,color,4,a)
 text(name,(l+r)/2,y-44,31,color,a)
}
if(beat===0){
  title('Can one lift three?',800,116,67,'ink',win(spoken('Do you think',.72)-.12,.89,p))
  return
}
if(beat===1){
 const a=win(.06,.28,p)
 text('Pivot',800,631,36,'gold',a)
 line(800,458,800,592,'gold',3,a)
 interval(0,1,280,'coral','1 space',win(.44,.62,p))
 interval(-1,0,280,'blue','1 space',win(.74,.94,p))
 return
}
if(beat===2){
 title('Equal distances',800,108,54,'ink',1-win(.22,.42,p))
 return
}
if(beat===3 || beat===4 || beat===11 || beat===12){
 const d=beat===3?1+2*win(.1,.68,p):beat===12?3+win(.1,.68,p):3
 if(beat===3||beat===12){
  for(let i=1;i<=4;i++){
    const x=toX(i)
    const on=1-smooth(Math.abs(d-i)*2)
    dot(x,274,29,'gold',.15*on)
    text(i,x,274,36,on>.45?'gold':'soft')
    line(x,316,x,341,'soft',2,.7)
  }
  ring(toX(d),mid,65,'gold',3,.87)
  title(beat===3?'Try the third mark':'One more space',800,102,54)
 }
 if(beat===4){
   interval(-1,0,268,'blue','1 space')
   interval(0,3,268,'coral','3 spaces')
   title('Balanced',800,106,66,'gold',win(.14,.4,p))
 }
 if(beat===11){
   interval(-1,0,285,'blue','1 space')
   interval(0,3,285,'coral','3 spaces')
   const h=win(.12,.27,p)
   for(let i=-1;i<=1;i++)ring(toX(-1+.365*i),mid,18,'blue',4,h*(i===0?1:.75))
   ring(toX(-1),mid,33,'gold',5,h)
   line(toX(-1),mid+36,toX(-1),553,'gold',3,h)
   text('Group center',toX(-1),593,40,'gold',h)
   // An inset compares the three rises for the same illustrative turn.
   const v=win(.11,.21,p)*(1-win(.68,.76,p))
   rect(509,621,582,269,'bg',.95*v,17)
   text('For the same turn',800,660,34,'ink',v)
   line(605,815,995,815,'soft',2,v)
   line(605,755,995,755,'gold',2,v,8)
   for(const [x,height] of [[675,82],[800,60],[925,38]]){
     rect(x-16,815-height,32,height,'blue',v,3)
   }
   text('more',675,855,30,'blue',v)
   text('middle',800,855,30,'gold',v)
   text('less',925,855,30,'blue',v)
   title('3  ×  1  =  3',465,125,59,'blue',win(.39,.6,p))
   title('1  ×  3  =  3',1135,125,59,'coral',win(.62,.8,p))
 }
 return
}
if(beat===13){
 title('You lifted all three.',800,95,58,'gold',win(spoken('There.',.67),.89,p))
 return
}
if(beat===5||beat===6||beat===7||beat===10){
 const angle=Math.PI/12*(beat===5?win(.22,.77,p):1)
 const drop=unit*Math.sin(angle), arm=unit*Math.cos(angle)
 const x1=center-arm,x2=center+3*arm,y1=mid-drop,y2=mid+3*drop
 const a=beat===5?win(.2,.41,p):1
 const both=beat===5?win(.68,.84,p):1
 const tint=beat===7?win(.15,.35,p)*.75:.33*both
 rect(0,0,1600,900,'bg',tint)
 line(x1-65,mid,x2+65,mid,'ink',3,.8*a,10)
 if(beat===7){
   for(const [x,y,color] of [[x1,y1,'blue'],[x2,y2,'coral']]){
    const v=win(.18,.38,p)
    area([[x,y],[x,mid],[center,mid]],color,.23*v)
    path([[center,mid],[x,y],[x,mid],[center,mid]],color,5,v)
   }
   const r=win(.46,.87,p)
   const xx=center+(1+2*r)*arm,yy=mid+(1+2*r)*drop
   path([[center,mid],[xx,yy],[xx,mid],[center,mid]],'gold',4,pulse(.38,.98,p))
   title('One turn',800,103,59)
   text('1 space',x1-42,mid-211,46,'blue')
   text('3 spaces',x2-140,mid-211,46,'coral')
 }
 for(const [x,y,shade,opacity] of [[x1,y1,'blue',both],[x2,y2,'coral',a]]){
   point(x,y,shade,12,opacity)
   if(beat===5)ring(x,y,30,shade,5,opacity)
   if(beat!==7){
     const side=x<800?-1:1
     const bx=x+side*122
     line(x,mid,bx,mid,shade,2,opacity)
     line(x,y,bx,y,shade,2,opacity)
     line(bx,y,bx,mid,shade,6,opacity)
     for (const l of [y,mid])line(bx-11,l,bx+11,l,shade,4,opacity)
   }
 }
 if(beat===5){
   const push=pulse(.06,.48,p)
   arrow(x2,y2-204,x2,y2-103,'gold',9,push)
   title('One push',800,102,59,'gold',1-win(.31,.42,p))
   title('Compare the changes in height',800,102,54,'ink',win(.43,.54,p))
   text('Rise',x1-81,mid-222,45,'blue',both)
   text('Drop',x2+122,mid-79,43,'coral',a)
 }
 if(beat===6||beat===10){
   const oldTitle=beat===6?1:1-win(spoken('That three',.46)-.065,spoken('That three',.46),p)
   title(beat===6?'How many copies fit?':'The same energy',800,108,58,'ink',oldTitle)
   for(let i=0;i<3;i++){
     const f=beat===6?win(.13+.104*i,.38+.104*i,p):1
     const x=mix(x1-162,x2+81,f),y=mix(y1,mid+drop*i,f)
     rect(x-11,y+2,22,Math.max(1,drop-4),'blue',.97,2)
   }
   const yes=beat===6?win(.67,.83,p):1
   text(beat===6?'Up 1':'3 blocks  ×  1 step',450,206,39,'blue',yes)
   text(beat===6?'Down 3':'1 block  ×  3 steps',1170,206,39,'coral',yes)
 }
 if(beat===10){
   const start=spoken('That three',.46),end=spoken('but if I',.82)
   const alpha=win(start-.03,start+.055,p)
   // Follow the three real screw positions through the same rigid turn.
   // Heights on the left sum to the descent on the right at every angle.
   const sweep=win(start+.04,end-.08,p),settle=win(end-.08,end+.04,p)
   const phi=Math.PI/12*(1-1.68*sweep+.68*settle)
   const dx=unit*Math.cos(phi),dy=unit*Math.sin(phi)
   rect(0,0,1600,900,'bg',alpha)
   title('The same energy at every angle',800,107,56,'ink',alpha)
   line(86,mid,1514,mid,'soft',3,.6*alpha,11)
   line(center-1.62*dx,mid-1.62*dy,center+3.39*dx,mid+3.39*dy,'soft',16,alpha)
   for(const d of [-1.365,-1,-.635,3]){
     const x=center+d*dx,y=mid+d*dy,color=d<0?'blue':'coral'
     line(x,mid,x,y,color,7,alpha)
     ring(x,mid,10,color,3,alpha)
     point(x,y,color,33,alpha)
     point(x,y,'bg',8,alpha)
   }
   area([[center,mid],[center-48,mid+89],[center+48,mid+89]],'gold',alpha)
   point(center,mid,'gold',15,alpha)
   text('3 blocks  ×  1 space',403,750,41,'blue',alpha)
   text('1 block  ×  3 spaces',1197,750,41,'coral',alpha)
   text('=',800,750,50,'gold',alpha)
 }
 return
}
if(beat===8||beat===9){
 title(beat===8?'Which lift costs more energy?':'Three small lifts either way.',800,114,55)
 const ready=beat===8?win(.12,.44,p):1
 const other=beat===8?win(.40,.76,p):1
 for(let i=0;i<4;i++){
   const z=674-i*103
   line(145,z,687,z,'soft',2,i<=1?.53:.18,8)
   line(912,z,1454,z,'soft',2,.53,8)
 }
 function brick(x,y,k){
   rect(x-32,y-70,64,70,k,1,6)
   dot(x,y-35,12,'bg')
   dot(x,y-35,7,'gold')
 }
 for(let i=0;i<3;i++)brick(300+91*i,674-ready*103,'blue')
 brick(1180,674-other*309,'blue')
 arrow(588,666,588,584,'blue',4,ready)
 arrow(1335,666,1335,377,'blue',4,other)
 text('3 blocks up 1 step',410,769,42,'blue',ready)
 text('1 block up 3 steps',1180,769,42,'blue',other)
 if(beat===9){
  for(let i=0;i<3;i++){
   const a=win(.16+.19*i,.36+.19*i,p)
   ring(300+91*i,536,49,'gold',3,a)
   text(i+1,1396,621-i*103,33,'gold',a)
  }
 }
 return
}
if(beat===14){
 title('Turning effect',800,105,54,'ink',1-win(.65,.75,p))
 title('Torque',800,105,71,'gold',win(.76,.95,p))
 return
}
if(beat===15||beat===16){
 const answer=beat===16, left=252,right=1348
 const x=answer?mix(800,526,win(0,.34,p)):800
 const turn=answer?win(.42,.9,p)*.188:0
 const up=pos=>444+(pos-x)*Math.sin(turn)
 const X=pos=>x+(pos-x)*Math.cos(turn)
 const base=up(left)
 title(answer?'Less force, more travel':'Where would you put the support?',800,112,59)
 area([[x-81,650],[x,444],[x+81,650]],'gold',1)
 line(117,657,1475,657,'soft',4,.49)
 line(X(left)-90,base-90*Math.sin(turn),X(right)+90,up(right)+90*Math.sin(turn),'ink',22)
 dot(x,444,14,'gold')
 // The crate rests on a small round saddle. It stays level as the bar tips.
 dot(X(left),base-17,21,'gold')
 rect(X(left)-106,base-186,212,150,'blue',1,6)
 for(const side of [-1,1]){
   line(X(left)+side*88,base-180,X(left)+side*88,base-44,'bg',7,.52)
   line(X(left)-100,base-110+side*57,X(left)+100,base-110+side*57,'bg',6,.52)
 }
 text('Crate',X(left),base-110,39,'bg')
 arrow(X(right),up(right)-145,X(right),up(right)-20,'coral',9)
 text('Push here',X(right),up(right)-224,39,'coral')
 if(!answer){
  for(const xx of [526,1074]){
    path([[xx-65,649],[xx,461],[xx+65,649]],'gold',3,.7,8)
    text('?',xx,699,55,'gold')
  }
 }else{
  line(99,444,1514,444,'soft',3,.58,9)
  line(126,base,126,444,'blue',8)
  line(1479,444,1479,up(right),'coral',7)
  text('Short lift',266,733,38,'blue',win(.49,.81,p))
  text('Long push',1338,733,38,'coral',win(.49,.81,p))
 }
}
