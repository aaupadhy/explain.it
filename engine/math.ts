import { mathjax } from '@mathjax/src/js/mathjax.js'
import { TeX } from '@mathjax/src/js/input/tex.js'
import { SVG } from '@mathjax/src/js/output/svg.js'
import { liteAdaptor } from '@mathjax/src/js/adaptors/liteAdaptor.js'
import { RegisterHTMLHandler } from '@mathjax/src/js/handlers/html.js'
import '@mathjax/src/js/util/asyncLoad/esm.js'
import '@mathjax/src/js/input/tex/ams/AmsConfiguration.js'
import { loadImage, type Image } from '@napi-rs/canvas'

const adaptor = liteAdaptor()
RegisterHTMLHandler(adaptor)
const tex = new TeX({
  packages: ['base', 'ams'],
  maxBuffer: 2048,
  formatError: (_input: unknown, error: Error) => {
    throw new Error('Check the TeX expression. ' + error.message)
  },
})
const math = mathjax.document('', { InputJax: tex, OutputJax: new SVG({ fontCache: 'none' }) })
export interface Formula {
  image: Image
  w: number
  h: number
}
export async function typeset(source: string, color: string): Promise<Formula> {
  const container = await math.convertPromise(source, { display: true })
  const svg = adaptor.tags(container, 'svg')[0]
  if (!svg || adaptor.tags(container, 'merror').length) throw new Error('Cannot typeset ' + source)
  const [, , w, h] = String(adaptor.getAttribute(svg, 'viewBox')).split(' ').map(Number)
  if (!(w > 0 && h > 0 && w < 100000 && h < 16000))
    throw new Error('The equation is empty or too large')
  const scale = Math.min(2400 / w, 600 / h, 0.18)
  adaptor.setAttribute(svg, 'width', String(Math.ceil(w * scale)))
  adaptor.setAttribute(svg, 'height', String(Math.ceil(h * scale)))
  const markup = adaptor.serializeXML(svg).replaceAll('currentColor', color)
  const image = await loadImage(Buffer.from(markup))
  return { image, w: w / 1000, h: h / 1000 }
}
