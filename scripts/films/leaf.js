// A cross section of the lower epidermis. Return to the same pore for the final question.
const back=t>=3,age=back?t-3:t, zoom=back?0:win(2.18,2.97)
const close=back?win(3.26,3.57):0
const abate=back?win(4,4.55):0
const wt=back?1:win(.96,1.19),escape=back?1:win(1.25,1.58)
const lens=1+zoom*2.15
// Keep the selected wet edge centered in the magnifier.
const tr=([x,y])=>[(x-666)*lens+666+134*zoom,(y-327)*lens+327+110*zoom]
function cell(x,y,w,h,ang,seed,wet){
 const oval=(r,s)=>sample(a=>{
    const mod=1+.043*Math.sin(3*a+seed*7)+.066*Math.cos(5*a+seed*4)
    const dx=Math.cos(a)*r*mod,dy=Math.sin(a)*s*mod
    return tr([x+dx*Math.cos(ang)-dy*Math.sin(ang),y+dx*Math.sin(ang)+dy*Math.cos(ang)])
  },0,Math.PI*2,84)
  const wall=oval(w,h)
  area(wall,'mint',.19)
  path(wall,'mint',5*lens,.8)
  path(oval(w*.88,h*.83),'mint',2*lens,.33)
  for(let i=0;i<7;i++){
    const a=i*2*Math.PI/7+seed
    const x0=w*.69*Math.cos(a),y0=h*.61*Math.sin(a)
    dot(...tr([x+x0*Math.cos(ang)-y0*Math.sin(ang),y+x0*Math.sin(ang)+y0*Math.cos(ang)]),6*lens,'mint',.43)
  }
  if(wet)path(oval(w+7,h+7),'blue',8*lens,wt*.94)
}
for (let i=0;i<7;i++)cell(-15+i*271,40,121,78,.03,i,false)
for(const [i,args] of [[97,288,126,96,-.6],[345,243,108,106,.6],[574,239,130,89,.46],[886,204,122,77,-.28],[1140,324,145,85,-.6],[1433,261,123,98,.81]].entries())cell(...args,i+17,true)
for(const dir of [-1,1]){
 for(let i=0;i<2;i++)cell(800+dir*(470+250*i),554,119,74,0,12+i,false)
 // Guard cells bend toward one another.
 const g=sample(a=>{
   const u=Math.cos(a),v=Math.sin(a)
   return tr([800+dir*(220+119*u-95*close*(1-u)/2),545+74*v+41*(1-u*u)])
 },0,Math.PI*2,66)
 area(g,'mint',.27);path(g,'mint',5*lens)
}
const o=back?1:1-win(2.11,2.34)
const vap=u=>[666+134*win(0,.39,u),338+441*u]
for(let i=0;i<32;i++){
 const q=((i*.618034+age*1.83)%1)
 const [x,y]=vap(q)
 const drift=(Math.sin(19*i+16*q)*48+Math.cos(22*q+i)*19)*(.44+Math.abs(q-.47))
 const hide=close*win(.34,.49,q)
 dot(...tr([x+drift,y]),5*lens,'blue',escape*o*(1-hide)*Math.sin(Math.PI*q))
}
text('Air space',799,396,37,'soft',o*(back?0:win(.26,.45)*(1-win(.97,1.36))))
const on=back?0:win(.69,.91)
text('Stoma',1061,754,45,'mint',on*o)
line(996,720,825,574,'mint',3,on*o)
if(!back){
 text('Leaf cells',177,439,40,'mint',o*(1-wt))
 line(254,420,325,310,'mint',3,o*(1-wt))
 text('Wet wall',428,434,40,'blue',wt*o)
 line(535,419,647,339,'blue',3,wt*o)
 text('Drier air',339,770,47,'soft',win(1.56,1.81)*o)
 arrow(790,548,802,759,'blue',5,escape*o)
 // The highlighted water-filled gap is distinct from the stoma below.
 const gap=win(2,2.21)
 const [gx,gy]=tr([666,327])
 const surface=sample(u=>[gx+30*lens*u,gy+5*lens*(1-u*u)],-1,1)
 area([...surface,[gx+30*lens,gy+30*lens],[gx-30*lens,gy+30*lens]],'blue',.55*gap)
 path(surface,'blue',5*lens,gap)
 line(gx-30*lens,gy-18*lens,gx-30*lens,gy+30*lens,'mint',5*lens,gap)
 line(gx+30*lens,gy-18*lens,gx+30*lens,gy+30*lens,'mint',5*lens,gap)
 ring(gx,gy,48*lens,'gold',5,gap)
 text('One tiny gap',802,703,53,'gold',zoom,'center','serif')
}else{
 text(close>.9?'Closed pore':'Open pore',800,791,50,'ink',1,'center','serif')
 for(let i=0;i<5;i++){
  const x=250+246*i,y=412
  arrow(x,y+74,x,y-3-51*(1-abate),'blue',5,.9*(1-.77*abate))
 }
 // As closure settles, less evaporation allows the wet surface to relax.
 const inset=win(4.08,4.32), sag=40*(1-abate)+8
 rect(1100,610,360,170,'bg',.93*inset,10)
 for(const d of [-1,1]) line(1280+d*105,640,1280+d*105,752,'mint',6,inset)
 path(sample(u=>[1280+105*u,665+sag*(1-u*u)],-1,1),'blue',6,inset)
 text('Wet surface relaxes',1280,750,29,'blue',inset,'center')
 text('Replacement water',258,758,37,'blue',abate)
 line(230,710,244,508,'blue',3,abate)
}
