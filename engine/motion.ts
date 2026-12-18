import {
  textBox,
  formulaBox,
  inspectBoxes,
  inspectStrokes,
  type Layer,
  type Bounds,
  type LayoutIssue,
} from './layout.ts'
import { createCanvas, type Image, type Canvas } from '@napi-rs/canvas'
import { toothOutline } from '../shared/gears.ts'
import { getQuickJS } from 'quickjs-emscripten'
import { z } from 'zod'
import { Color, type MotionScript, type Palette } from '../shared/schema.ts'
import { typeset, type Formula } from './math.ts'
import {
  palettes,
  alpha,
  arrow,
  clamp,
  disk,
  formula,
  label,
  line,
  mix,
  type Context,
} from './paint.ts'
import type { Speech } from './speech.ts'

const prelude = String.raw`
"use strict";
globalThis.Date = undefined;
Math.random = () => { throw Error('Use a fixed pattern instead of randomness') };
const commands=[];
function emit(...args){if(commands.length>=460)throw Error('Scene too complex');commands.push(args)}
const quantize=(x,n)=>Number(x.toFixed(n)),clamp=x=>Math.min(1,Math.max(0,x)), mix=(a,b,u)=>a+(b-a)*u,
  smooth=x=>clamp(x)**2*(3-2*clamp(x)), win=(a,b,time=t)=>smooth((time-a)/(b-a)),
  ramp=(a,b,time=t)=>clamp((time-a)/(b-a)), pulse=(a,b,time=t)=>Math.sin(Math.PI*ramp(a,b,time)),
  at=phrase=>{const i=words.indexOf(phrase);if(i<0)throw Error("Missing spoken phrase "+phrase);return timing[i]??0};
function text(value,x,y,size=36,color="ink",opacity=1,align="center",font="sans"){
  emit("text",String(value),x,y,size,color,clamp(opacity),align,font)
}
function tex(key,x,y,size=56,opacity=1){emit("tex",key,x,y,size,clamp(opacity))}
function path(points,color="ink",width=4,opacity=1,dash=0){if(points.length>1)emit("path",points,color,width,clamp(opacity),dash)}
function line(x1,y1,x2,y2,color="ink",width=4,opacity=1,dash=0){path([[x1,y1],[x2,y2]],color,width,opacity,dash)}
function arrow(x1,y1,x2,y2,color="ink",width=4,opacity=1){emit("arrow",x1,y1,x2,y2,color,width,clamp(opacity))}
function area(points,color="mint",opacity=.15){if(points.length>=3)emit("area",points,color,clamp(opacity))}
function dot(x,y,r=10,color="mint",opacity=1){emit("dot",x,y,r,color,clamp(opacity))}
function ring(x,y,r,color="mint",width=3,opacity=1){emit("ring",x,y,r,color,width,clamp(opacity))}
function rect(x,y,w,h,color="mint",opacity=.2,r=0){emit("rect",x,y,w,h,color,clamp(opacity),r)}
function spurGear(cx,cy,teeth,module,phase=0,color="blue",fill=.26,width=4,opacity=1){
  emit("gear",cx,cy,teeth,module,phase,color,clamp(fill),width,clamp(opacity))
}
function point(x,y,color="mint",size=11,opacity=1){
  dot(x,y,2.5*size,color,.13*opacity);dot(x,y,size+3,"bg",opacity);dot(x,y,size,color,opacity)
}
function sample(f,lo,hi,n=90){
  if(!Number.isInteger(n)||n<1||n>600)throw Error("Use 1 to 600 samples")
  return Array.from({length:n+1},(_,i)=>f(mix(lo,hi,i/n)))
}
`

const pos = z.number().min(-50000).max(50000),
  xy = z.tuple([pos, pos])
const size = z.number().min(16).max(240),
  unit = z.number().min(0).max(1)
const color = z.enum([...Color.options, 'bg'])
const length = z.number().min(0).max(8000),
  weight = z.number().min(0.1).max(180)
const points = z.array(xy).min(2).max(602)
const shapes = {
  text: z.tuple([
    z.literal('text'),
    z.string().max(140),
    pos,
    pos,
    size,
    color,
    unit,
    z.enum(['left', 'center', 'right']),
    z.enum(['sans', 'serif', 'mono']),
  ]),
  tex: z.tuple([z.literal('tex'), z.string().max(40), pos, pos, size, unit]),
  path: z.tuple([z.literal('path'), points, color, weight, unit, length]),
  area: z.tuple([z.literal('area'), points, color, unit]),
  arrow: z.tuple([z.literal('arrow'), pos, pos, pos, pos, color, weight, unit]),
  dot: z.tuple([z.literal('dot'), pos, pos, length, color, unit]),
  ring: z.tuple([z.literal('ring'), pos, pos, length, color, weight, unit]),
  gear: z.tuple([
    z.literal('gear'),
    pos,
    pos,
    z.number().int().min(12).max(96),
    z.number().min(0.1).max(280),
    pos,
    color,
    unit,
    weight,
    unit,
  ]),
  rect: z.tuple([z.literal('rect'), pos, pos, length, length, color, unit, length]),
}
type Primitive = z.output<(typeof shapes)[keyof typeof shapes]>
function commands(value: unknown): Primitive[] {
  if (typeof value !== 'string' || value.length > 350000)
    throw new Error('Return a bounded list of drawing operations.')
  const data: unknown = JSON.parse(value)
  if (!Array.isArray(data) || data.length > 460)
    throw new Error('A frame may contain up to 460 operations.')
  let coordinates = 0
  return data.map((item, index) => {
    if (!Array.isArray(item) || typeof item[0] !== 'string' || !Object.hasOwn(shapes, item[0]))
      throw new Error('Invalid drawing operation ' + (index + 1))
    const schema = shapes[item[0] as keyof typeof shapes]
    const parsed = schema.safeParse(item)
    if (!parsed.success)
      throw new Error(
        'Drawing operation ' +
          (index + 1) +
          ' (' +
          item[0] +
          ') at argument ' +
          parsed.error.issues[0].path.join('.') +
          ' · ' +
          parsed.error.issues[0].message,
      )
    const shape = parsed.data
    if (shape[0] === 'path' || shape[0] === 'area') coordinates += shape[1].length
    if (shape[0] === 'gear') coordinates += shape[3] * 26
    if (coordinates > 8500) throw new Error('Reduce the number of sampled points in this frame.')
    return shape
  })
}

// The diagram and the 3D renderer share the same tooth profile. Phase is
// measured in tooth spacings, so equal and opposite changes mesh exactly.
const outlines = new Map<number, [number, number][]>()
function draw(
  c: Context,
  palette: Palette,
  formulas: Map<string, Formula>,
  op: Primitive,
  boxes?: Bounds[],
) {
  const k = palettes[palette]
  switch (op[0]) {
    case 'dot':
      disk(c, [op[1], op[2]], op[3], alpha(k[op[4]], op[5]))
      break
    case 'ring':
      disk(c, [op[1], op[2]], op[3], '#00000000', alpha(k[op[4]], op[6]), op[5])
      break
    case 'path':
      line(c, op[1], alpha(k[op[2]], op[4]), op[3], op[5] ? [op[5], op[5]] : [])
      break
    case 'arrow':
      arrow(c, [op[1], op[2]], [op[3], op[4]], alpha(k[op[5]], op[7]), op[6])
      break
    case 'gear': {
      const [, x, y, n, module, phase, tone, fill, width, opacity] = op
      const pts = outlines.get(n) ?? toothOutline(n)
      outlines.set(n, pts)
      const d = (n + 2) * module
      c.save()
      c.translate(x, y)
      c.rotate((phase * 2 * Math.PI) / n)
      c.beginPath()
      c.moveTo(pts[0][0] * d, pts[0][1] * d)
      for (let j = 1; j < pts.length; j++) c.lineTo(pts[j][0] * d, pts[j][1] * d)
      c.closePath()
      c.fillStyle = alpha(k[tone], opacity * fill)
      c.fill()
      c.lineWidth = width
      c.strokeStyle = alpha(k[tone], opacity)
      c.stroke()
      c.restore()
      break
    }
    case 'area': {
      c.beginPath()
      c.moveTo(...op[1][0])
      for (const p of op[1].slice(1)) c.lineTo(...p)
      c.closePath()
      c.fillStyle = alpha(k[op[2]], op[3])
      c.fill()
      break
    }
    case 'rect': {
      c.fillStyle = alpha(k[op[5]], op[6])
      c.beginPath()
      c.roundRect(op[1], op[2], op[3], op[4], op[7])
      c.fill()
      break
    }
    case 'text': {
      const [, words, x, y, size, tone, opacity, align, font] = op
      label(
        c,
        words,
        x,
        y,
        size,
        alpha(k[tone], opacity),
        align,
        { mono: 'Mono', sans: 'Sans', serif: 'Reader' }[font],
        font === 'mono' ? 400 : 500,
      )
      if (boxes && opacity >= 0.72) boxes.push(textBox(c, words, x, y))
      break
    }
    case 'tex': {
      const [, key, x, y, size, opacity] = op,
        eq = formulas.get(key)
      if (!eq) throw new Error('Declare formula ' + key + ' in the program.')
      c.globalAlpha = opacity
      formula(c, eq, x, y, 1500, 620, size)
      if (boxes && opacity >= 0.72) boxes.push(formulaBox(key, eq, x, y, size))
      c.globalAlpha = 1
      break
    }
  }
}

function timing(say: string, seconds: number, alignment?: Speech['words']) {
  const tokens = [...say.matchAll(/\S+/gu)]
  const real = alignment?.length === tokens.length && tokens.every((m, i) => alignment[i].text === m[0])
  const positions = Array.from({ length: say.length }, (_, i) => i / Math.max(1, say.length))
  if (real)
    for (const [i, m] of tokens.entries())
      for (let j = 0; j < m[0].length; j++)
        positions[m.index + j] = clamp(alignment![i].start / seconds)
  return positions.map((n) => Number(n.toFixed(4)))
}
const typesetScenes = new Map<string, Promise<Formula>>()
function equation(source: string, color: string) {
  const key = JSON.stringify([source, color])
  const hit = typesetScenes.get(key)
  if (hit) return hit
  if (typesetScenes.size >= 90) typesetScenes.delete(typesetScenes.keys().next().value!)
  const item = typeset(source, color)
  typesetScenes.set(key, item)
  return item
}
export async function animatedStage(
  input: {
    width: number
    palette: Palette
    seconds: number
    plate?: { left?: number; top?: number; width?: number }
    program?: MotionScript
    say?: string
    words?: Speech['words']
  },
  range: [number, number],
) {
  const { width, palette, seconds, program, say = '' } = input
  if (!program) throw new Error('A motion cue requires its section program.')
  const vm = await getQuickJS()
  const formulas = new Map<string, Formula>()
  for (const [key, [source, color]] of Object.entries(program.formulas))
    formulas.set(key, await equation(source, palettes[palette][color]))
  const canvas = createCanvas(width, (width * 9) / 16),
    c = canvas.getContext('2d')
  c.scale(width / 1600, width / 1600)
  c.lineCap = 'round'
  c.lineJoin = 'round'
  const init =
    prelude +
    '\nconst words=' +
    JSON.stringify(say) +
    ',timing=' +
    JSON.stringify(timing(say, seconds, input.words)) +
    ';\n'
  const code = '\n;(function(){\n' + program.source + '\n})();\nJSON.stringify(commands)'
  // A cue owns its first story instant, never the first instant of the
  // next cue. This also holds for a long silent tail. Keep p exactly 1 so
  // local animation can settle; limit only the shared story clock.
  const [from, to] = range
  const towardStart = Math.sign(from - to)
  const end = to + towardStart * Math.max(Number.MIN_VALUE, Math.abs(to) * Number.EPSILON)
  const limit = from < to ? Math.max(from, end) : Math.min(from, end)
  const primitives = (now: number) => {
    const p = clamp(now / seconds)
    const instant = mix(from, to, p)
    const t = from < to ? Math.min(instant, limit) : Math.max(instant, limit)
    let value: unknown
    // QuickJS polls from the interpreter loop. Bound work separately from
    // wall time so a preempted, otherwise cheap frame can still finish.
    let polls = 0
    const deadline = performance.now() + 650
    try {
      value = vm.evalCode(init + 'const t=' + t + ',p=' + p + ',seconds=' + seconds + ';' + code, {
        memoryLimitBytes: 12 * 1024 * 1024,
        maxStackSizeBytes: 256 * 1024,
        shouldInterrupt: () => ++polls > 96 || performance.now() > deadline,
      })
    } catch (error) {
      const msg =
        typeof error === 'object' && error !== null && 'message' in error
          ? String(error.message)
          : 'Execution interrupted'
      throw new Error('Animation at ' + t.toFixed(2) + ' · ' + msg.slice(0, 180))
    }
    return commands(value)
  }
  const labels = (now: number) => {
    const result: string[] = []
    for (const op of primitives(now)) {
      if (op[0] !== 'text' && op[0] !== 'tex') continue
      const [, key, x, y] = op
      if (x < 0 || x > 1600 || y < 0 || y > 900) continue
      if (op[0] === 'text' && op[6] >= 0.3) result.push(key)
      if (op[0] === 'tex' && op[5] >= 0.3 && Object.hasOwn(program.formulas, key))
        result.push(program.formulas[key][0])
    }
    return [...new Set(result)].slice(0, 60)
  }
  const paint = (now: number, boxes?: Bounds[], underlay?: Image | Canvas, layers?: Layer[]) => {
    c.fillStyle = palette === 'midnight' ? '#080e18' : palettes[palette].bg
    c.fillRect(0, 0, 1600, 900)
    if (underlay && input.plate) {
      const { left = 0, top = 0, width = 1600 } = input.plate
      c.drawImage(underlay, left, top, width, (width * underlay.height) / underlay.width)
    }
    const ops = primitives(now)
    for (const op of ops) {
      draw(c, palette, formulas, op, boxes)
      if (!layers) continue
      if (op[0] === 'path' && op[4] >= 0.68 && op[3] >= 1.8 && op[2] !== 'bg')
        layers.push({ stroke: op[1], color: op[2] })
      if (op[0] === 'arrow' && op[7] >= 0.68 && op[6] >= 1.8 && op[5] !== 'bg')
        layers.push({
          stroke: [
            [op[1], op[2]],
            [op[3], op[4]],
          ],
          color: op[5],
        })
      if (op[0] === 'dot' && op[5] >= 0.82) {
        const r = op[3] / Math.SQRT2
        layers.push({
          cover: { left: op[1] - r, top: op[2] - r, width: 2 * r, height: 2 * r, label: '' },
        })
      }
      if (op[0] === 'rect' && op[6] >= 0.82)
        layers.push({ cover: { left: op[1], top: op[2], width: op[3], height: op[4], label: '' } })
    }
    return ops.length
  }
  const inspect = (now: number): LayoutIssue[] => {
    const boxes: Bounds[] = [],
      layers: Layer[] = []
    if (!paint(now, boxes, undefined, layers) && !input.plate)
      return [{ kind: 'empty', detail: 'No drawing operations were emitted.' }]
    return [...inspectBoxes(boxes), ...inspectStrokes(boxes, layers)]
  }
  const frame = (now: number, underlay?: Image | Canvas) => {
    paint(now, undefined, underlay)
    return canvas
  }
  return { canvas, frame, inspect, labels }
}
