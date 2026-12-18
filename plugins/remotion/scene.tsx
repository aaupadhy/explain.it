import React from 'react'
import {AbsoluteFill, Composition, Img, interpolate, registerRoot, useCurrentFrame, useVideoConfig} from 'remotion'

type Slide = {src:string, width:number, height:number, label?:string, focus?:[number,number]}
type Scene = {width:number, height:number, fps:number, frames:number, headline:string, note?:string, palette:'midnight'|'paper'|'chalk', slides:Slide[]}
const palettes = {
  midnight:{bg:'#0a1322', accent:'#60e5c9'},
  paper:{bg:'#1c2830', accent:'#ffce75'},
  chalk:{bg:'#092720', accent:'#8fe4b0'}
}
const defaults:Scene = {width:1280,height:720,fps:30,frames:120,headline:'An explanation',palette:'midnight',slides:[]}
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n))
const ease=(n:number)=>{const t=clamp(n,0,1);return t*t*(3-2*t)}
function Artwork({slide,local,duration,fps,w,h,accent}:{slide:Slide,local:number,duration:number,fps:number,w:number,h:number,accent:string}) {
  const scale=Math.min(w/slide.width,h/slide.height)
  const iw=slide.width*scale, ih=slide.height*scale, ix=(w-iw)/2, iy=(h-ih)/2
  const progress=ease(local/Math.max(1,duration-1))
  const zoom=1+(slide.focus?.[0] !== undefined ? .025*progress : .012*progress)
  const fx=ix+iw*(slide.focus?.[0] ?? .5), fy=iy+ih*(slide.focus?.[1] ?? .5)
  const dx=clamp((w/2-fx)*.025*progress,-w*.015,w*.015), dy=clamp((h/2-fy)*.025*progress,-h*.015,h*.015)
  const reveal=ease((local-fps*.3)/Math.max(1,Math.min(fps*.8,duration*.35)))
  const size=Math.min(w,h), radius=size*.025, stroke=Math.max(1.5,size*.002)
  const pointerLength=size*.11
  const direction=fx>w*.7 ? -1 : 1
  return <AbsoluteFill style={{transform:`translate(${dx}px, ${dy}px) scale(${zoom})`,transformOrigin:'50% 50%'}}>
    <Img src={slide.src} style={{position:'absolute',left:ix,top:iy,width:iw,height:ih}} />
    {slide.focus && <svg width={w} height={h} style={{position:'absolute',inset:0,overflow:'visible',opacity:reveal}}>
      <circle cx={fx} cy={fy} r={radius} fill="none" stroke="#07151d" strokeOpacity="0.65" strokeWidth={stroke*3}/>
      <circle cx={fx} cy={fy} r={radius} fill="none" stroke={accent} strokeWidth={stroke}/>
      <path d={`M ${fx+direction*radius} ${fy} L ${fx+direction*(radius+pointerLength*reveal)} ${fy}`} stroke="#07151d" strokeOpacity="0.65" strokeWidth={stroke*3} fill="none"/>
      <path d={`M ${fx+direction*radius} ${fy} L ${fx+direction*(radius+pointerLength*reveal)} ${fy}`} stroke={accent} strokeWidth={stroke} fill="none"/>
    </svg>}
  </AbsoluteFill>
}
function Video(p:Scene) {
  const frame=useCurrentFrame(), {width:w,height:h}=useVideoConfig(), c=palettes[p.palette]
  if (!p.slides.length) return null
  const index=Math.min(p.slides.length-1,Math.floor(frame*p.slides.length/p.frames))
  const start=(i:number)=>Math.ceil(i*p.frames/p.slides.length)
  const transition=Math.max(1,Math.min(Math.round(p.fps*.4),Math.floor(p.frames/p.slides.length/3)))
  const local=frame-start(index), duration=start(index+1)-start(index)
  const mix=index ? ease(local/transition) : 1
  const slide=p.slides[index]
  const narrow=w/h<1.15
  const textWidth=w*(narrow?.88:.78)
  const headlineSize=Math.min(h*.051,w*(narrow?.065:.042),textWidth/(Math.max(12,Math.min(p.headline.length,45))*.53))
  const detailSize=Math.min(h*.025,w*(narrow?.028:.019))
  const label=slide.label
  return <AbsoluteFill style={{background:c.bg,color:'#fffaf0',fontFamily:'Arial, sans-serif',overflow:'hidden'}}>
    {index>0 && mix<1 && <Artwork slide={p.slides[index-1]} local={start(index)-start(index-1)-1} duration={start(index)-start(index-1)} fps={p.fps} w={w} h={h} accent={c.accent}/>}
    <AbsoluteFill style={{opacity:mix}}><Artwork slide={slide} local={local} duration={duration} fps={p.fps} w={w} h={h} accent={c.accent}/></AbsoluteFill>
    <AbsoluteFill style={{background:'linear-gradient(to bottom, transparent 57%, rgba(4,10,15,.08) 67%, rgba(4,10,15,.83) 100%)'}} />
    <div style={{position:'absolute',left:w*.055,right:w*.055,bottom:h*.045,display:'flex',flexDirection:'column',gap:h*.008,textShadow:'0 1px 8px rgba(0,0,0,.65)'}}>
      <div style={{fontFamily:'Georgia, serif',fontSize:headlineSize,lineHeight:1.08,letterSpacing:'-.02em',maxWidth:textWidth,overflowWrap:'anywhere'}}>{p.headline}</div>
      {(p.note || label) && <div style={{fontSize:detailSize,lineHeight:1.22,color:'#f2f0e9',maxWidth:textWidth,overflowWrap:'anywhere'}}>{p.note}{p.note && label && <span style={{color:c.accent}}> · </span>}{label}</div>}
    </div>
  </AbsoluteFill>
}
const Root=()=> <Composition id="Explain" component={Video} defaultProps={defaults} width={1280} height={720} fps={30} durationInFrames={120} calculateMetadata={({props})=>({width:props.width,height:props.height,fps:props.fps,durationInFrames:props.frames})} />
registerRoot(Root)
