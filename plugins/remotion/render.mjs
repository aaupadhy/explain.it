import {readFile} from 'node:fs/promises'
import {isAbsolute, resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {bundle} from '@remotion/bundler'
import {renderMedia, selectComposition} from '@remotion/renderer'

const [input, output] = process.argv.slice(2)
if (!input || !output || !isAbsolute(input) || !isAbsolute(output) || process.argv.length !== 4) throw new Error('Usage: node plugins/remotion/render.mjs <absolute scene.json> <absolute output.mp4>')
const scene = JSON.parse(await readFile(input, 'utf8'))
const keys = (value, allowed) => value && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).every(k => allowed.includes(k))
const integer = (n, min, max) => Number.isInteger(n) && n >= min && n <= max
const string = (s, max) => typeof s === 'string' && s.trim().length > 0 && s.length <= max
if (!keys(scene, ['width','height','fps','frames','headline','note','palette','slides']) || !integer(scene.width, 320, 3840) || scene.width % 2 || !integer(scene.height, 320, 3840) || scene.height % 2 || !integer(scene.fps, 1, 60) || !integer(scene.frames, 1, 36000) || !string(scene.headline, 100) || (scene.note !== undefined && !string(scene.note, 180)) || !['midnight','paper','chalk'].includes(scene.palette) || !Array.isArray(scene.slides) || scene.slides.length < 1 || scene.slides.length > 4 || scene.frames < scene.slides.length) throw new Error('Invalid scene')
scene.slides = await Promise.all(scene.slides.map(async slide => {
  if (!keys(slide, ['file','label','focus']) || typeof slide.file !== 'string' || !isAbsolute(slide.file) || (slide.label !== undefined && !string(slide.label, 60)) || (slide.focus !== undefined && (!Array.isArray(slide.focus) || slide.focus.length !== 2 || !slide.focus.every(n => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 1)))) throw new Error('Invalid slide')
  const bytes = await readFile(slide.file)
  if (bytes.length < 24 || !bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10])) || bytes.toString('ascii',12,16) !== 'IHDR') throw new Error('Slide must be a PNG')
  const width = bytes.readUInt32BE(16), height = bytes.readUInt32BE(20)
  if (!width || !height) throw new Error('Invalid PNG dimensions')
  return {src: `data:image/png;base64,${bytes.toString('base64')}`, width, height, label: slide.label, focus: slide.focus}
}))
const serveUrl = await bundle({entryPoint: fileURLToPath(new URL('./scene.tsx', import.meta.url))})
const composition = await selectComposition({serveUrl, id:'Explain', inputProps:scene})
await renderMedia({serveUrl, composition, codec:'h264', concurrency:4, outputLocation:resolve(output), inputProps:scene})
