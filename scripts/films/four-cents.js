const time=(s,d)=>words.includes(s)?at(s):d
const start=time('six,',.23),four=time('four dollars',.39),split=time('one percent',.63),finish=time('Four cents',.87)
const compare=win(start-.19,start+.07,p)
const price=win(four-.16,four+.05,p)
const group=win(split-.18,split+.05,p)
const focus=win(split-.015,finish-.03,p)
const solved=win(finish-.025,finish+.075,p)
const big=(s,x,y,z,k,a=1)=>text(s,x,y,z,k,a,'center','serif')
const Y=144
big('$10',506,Y,89,'coral',win(.06,.19,p))
big('−',665,Y,79,'ink',compare)
big('$6',817,Y,89,'blue',compare)
big('=',956,Y,71,'ink',price)
big('$4',1102,Y,89,'gold',price)
// The gold string from the previous shot is straight. Move the same
// fraction of the way down as you move across, however short the step.
const guide=1-win(four-.2,four-.104,p)
if(guide>0){
  const x=300, y=333, dx=990, dy=274
  const step=win(.02,.17,p)
  line(x,y,x+dx,y+dy,'gold',4,guide)
  line(x,y,x+dx,y,'soft',2,guide,8)
  line(x+dx,y,x+dx,y+dy,'blue',4,guide)
  point(x,y,'coral',14,guide)
  point(x+dx,y+dy,'blue',14,guide)
  dot(x+dx*.01*step,y+dy*.01*step,8,'gold',guide)
  text('$10',x-22,y-47,54,'coral',guide)
  text('$6',x+56+dx,y+dy,54,'blue',guide)
  text('1% along the line = 1% of the drop',800,700,71,'ink',guide,'center','serif')
}
const dots=win(four-.13,four+.025,p)
for(let j=0;j<10;j++)for(let i=0;i<10;i++)for(let d=0;d<4;d++){
  const a=d%2,r=Math.floor(d/2)
  const marked=i===9&&j===4
  const u=marked?focus:0
  const x=mix(352+(i%5*2+a)*21+Math.floor(i/5)*242,248+i*53+a*18,group)
  const y=mix(309+(j%5*2+r)*21+Math.floor(j/5)*242,299+j*53+r*18,group)
  const g=win(.08*i+.016*j,.08*i+.016*j+.135,dots)
  dot(mix(x,1108+(a-.5)*84,u),mix(y,487+(r-.5)*84,u),mix(7.6,28,u),marked?'gold':group>.55?'ink':'gold',g*(marked?1:1-.56*focus))
}
const picked=win(.08,.43,focus)
text('400 cents',1108,510,92,'ink',dots*(1-group),'center','serif')
text('400¢ ÷ 100',1108,298,72,'ink',group,'center','serif')
ring(1108,487,126,'gold',3,picked)
line(756,522,974,489,'gold',2.3,picked,8)
rect(248+9*53-11,299+4*53-11,40,40,'gold',.32*picked,4)
big('4 cents',1108,727,107,'gold',solved)
