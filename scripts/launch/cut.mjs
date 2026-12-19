// Four cents — launch film for explain.it. Edit points are in beats.
// Run e.g. node scripts/launch/cut.mjs --stills 6.5,40,99 --width 960
import { exportFilm } from './render.mjs'
import { parseArgs } from 'node:util'
import {
  graphics,
  base,
  shell,
  stock,
  screenshot,
  ink,
  clear,
  acid,
  red,
  lilac,
  warm,
  W,
  H,
  X,
  Y,
  fade,
  tau,
  rand,
  mod,
  mix,
  lin,
  win,
  exp,
  clamp,
  out,
  pulse,
  pad,
} from './graphics.mjs'

const { values } = parseArgs({
  options: {
    stills: { type: 'string' },
    remix: { type: 'boolean' },
    width: { type: 'string', default: '1920' },
    start: { type: 'string', default: '0' },
    end: { type: 'string', default: '148' },
    out: { type: 'string', default: '.local/release/explain-it-recut.mp4' },
  },
})
if (values.remix && !process.argv.includes('--out')) values.out = '.local/launch/remix/explain-it.mp4'
const width = Number(values.width)
if (![640, 960, 1280, 1920].includes(width)) throw Error('Use 640, 960, 1280 or 1920')
const {
  canvas,
  c,
  wrap,
  transform,
  rect,
  bg,
  line,
  circle,
  cross,
  crop,
  aperture,
  fill,
  view,
  type,
  mono,
  texture,
  tick,
  barcode,
  guides,
  flare,
  lenses,
  ripple,
  cursor,
} = graphics(width)
const seconds = (b) => b * 0.4
const printed = (heading, x, y, sz, color = clear, back = ink) => {
  c.font = '700 ' + sz + 'px Grotesk'
  const w = c.measureText(heading).width + sz * 0.88
  rect(x - w / 2, y - sz * 0.77, w, sz * 1.52, back)
  mono(heading, x, y, sz, color, 'center', 'Grotesk', 700)
}
const glow = (x, y, d, color, amount = 0.42) => {
  const g = c.createRadialGradient(x, y, 0, x, y, d)
  g.addColorStop(0, fade(color, amount))
  g.addColorStop(1, fade(color, 0))
  c.fillStyle = g
  c.fillRect(x - d, y - d, 2 * d, 2 * d)
}
const drawUi = (plate, x = 0.5, y = 0.5, z = 1, px, py, amount = 0) => {
  const yScale = plate.height / plate.width
  const u = W * z,
    v = u * yScale
  x = clamp(Math.max(0.5 / z, Math.min(1 - 0.5 / z, x)))
  y = clamp(Math.max(H / 2 / v, Math.min(1 - H / 2 / v, y)))
  view(plate, x, y, z)
  if (px !== undefined) cursor(X + (px - x) * u, Y + (py - y) * v, 0.74 + 0.18 * z, amount)
}
const target = (x, y, r, t, color = red) => {
  circle(x, y, r, color, 2.5)
  for (let i = 0; i < 4; i++) {
    const a = t * 0.12 + (i * tau) / 4,
      dx = Math.cos(a),
      dy = Math.sin(a)
    line(x + (r - 16) * dx, y + (r - 16) * dy, x + (r + 17) * dx, y + (r + 17) * dy, color, 3)
  }
}
const bgBand = (text, color) => {
  const g = c.createLinearGradient(0, 0, 0, 240)
  g.addColorStop(0, ink)
  g.addColorStop(0.62, fade(ink, 0.92))
  g.addColorStop(1, fade(ink, 0))
  rect(0, 0, W, 240, g)
  mono(text, 94, 98, 77, color, 'left', 'Grotesk', 660)
}
const caption = (text, y = 968) => {
  c.font = '600 55px Grotesk'
  const w = c.measureText(text).width
  rect(X - w / 2 - 27, y - 45, w + 54, 90, fade(ink, 0.86))
  mono(text, X, y, 55, clear, 'center', 'Grotesk', 600)
}
const strike = (x, y, w, a, color = acid) =>
  transform(x, y, a, 1, () => {
    for (let j = 0; j < 3; j++) {
      c.beginPath()
      c.moveTo(-w * 0.5, j * 18 - 16)
      c.bezierCurveTo(-0.35 * w, 9 + j * 12, 0.28 * w, -63 + j * 15, w * 0.52, j * 4 + 3)
      c.strokeStyle = color
      c.lineWidth = 5 + j * 1.6
      c.stroke()
    }
  })
function title(x, y, w, h, color, opts = {}) {
  type('explain.it', x, y, w, h, color, 'Wide', { tracking: -1, weight: 800, ...opts })
}
const titleBand = (label, x, y, w, h, color, labelInk = ink, angle = -0.032) =>
  transform(x, y, angle, 1, () => {
    rect(-w / 2, -h / 2, w, h, color)
    type(label, 0, -1, w - 0.51 * h, h * 0.646, labelInk, 'Display', { tracking: -3 })
  })
const proofFrame = (sec) => stock('cents', (sec - 6) / 15)
const marks = [0.5, 0.25, 0.75, 0.38, 0.63, 0.88, 0.14, 0.44]
// Keep the prompt, the resulting playlist, and the actual teaching in
// consecutive shots. This is a worked example of what the tool is for.
function wordline(
  label,
  x,
  y,
  size,
  color,
  { weight = 650, tracking = -0.04, font = 'Grotesk', align = 'left' } = {},
) {
  wrap(() => {
    c.font = weight + ' ' + size + 'px ' + font
    c.letterSpacing = tracking * size + 'px'
    c.textAlign = align
    c.textBaseline = 'middle'
    c.fillStyle = color
    c.fillText(label, x, y)
  })
}
// A radial print screen wrapped around the moving shell. The rings travel
// out with the sub. Each radius samples the same pressure wave a little later.
function membrane(b, x, y, strength, radius = 1) {
  if (!values.remix || strength <= 0) return
  transform(x, y, 0, radius, () => {
    c.globalAlpha = strength
    for (let j = 0; j < 29; j++) {
      const phase = b - j / 21
      const wave = Math.cos(tau * phase)
      const r = 149 + j * 28 + 15 * wave + 23 * Math.exp(-6 * mod(phase, 1))
      c.beginPath()
      const count = 42 + 5 * j
      for (let k = 0; k < count; k++) {
        const a = (tau * k) / count + b * 0.19 + 0.015 * wave + j * 0.015
        const z = Math.cos(a * 7 + j * 0.39 - b * 2.4)
        const d = r * (1 + 0.079 * z)
        const size = (4.9 + 3.4 * z + 1.1 * wave) * Math.min(1, (29 - j) / 5)
        const dx = Math.cos(a) * d,
          dy = Math.sin(a) * d
        c.moveTo(dx + size, dy)
        c.arc(dx, dy, size, 0, tau)
      }
      c.fillStyle = j % 8 === 0 ? red : j % 8 < 4 ? acid : lilac
      c.fill()
    }
  })
}

// A coin becomes a speaker cone. The perspective flip lands on the snare.
async function coinDrop(b, f) {
  bg('#120d1e')
  const t = b - 84
  const impact = Math.exp(-5 * mod(t, 1))
  const size = 290 + 46 * impact + 18 * Math.sin(t * tau)
  const eye = await shell(42 + 51 * t)
  fill(eye, X, Y, 2280 + 450 * impact)
  bg(fade(ink, 0.53))
  membrane(t, X, Y, 0.95, 1.17)
  transform(X, Y, -0.19 + t * 0.19, 1, () => {
    const turn = Math.cos(Math.PI * win(t, 0.24, 1.3))
    const scale = 0.055 + 0.945 * Math.abs(turn)
    for (let i = 12; i >= 0; i--) {
      wrap(() => {
        c.translate(i * 4 * (1 - scale), i * 1.3)
        c.scale(scale, 1)
        circle(0, 0, size, i === 0 ? acid : i % 2 ? red : ink)
      })
    }
    c.scale(scale, 1)
    circle(0, 0, size - 15, ink, 6)
    tick(0, 0, size - 30, ink, -b * 0.18, 94, 1, 1.25)
    if (turn > 0) type('4¢', 0, 0, size * 1.41, size * 0.93, ink, 'Wide')
    else {
      circle(0, 0, size * 0.83, ink)
      aperture(0, 0, size * 0.79, () => fill(eye, 0, 0, size * 4.7))
      circle(0, 0, size * 0.25 + 26 * impact, ink)
      circle(0, 0, size * 0.25 + 26 * impact, lilac, 5)
    }
  })
  guides(b, 'FOUR CENTS', '150 BPM    /    REPLAY', clear)
  lenses(b, 27 * win(t, 1.25, 1.6), false, 13)
  texture(f, 0.5)
}

async function introduction(b, f) {
  if (b < 4) {
    const u = lin(b, 0, 4)
    const enter = exp(b, 0, 0.82)
    const a = await shell(35 + 60 * u)
    bg('#130f1c')
    glow(1616, 347, 895, lilac, 0.28)
    glow(27, 736, 851, red, 0.52)
    fill(a, 1504 - u * 502, Y, mix(4050, 2156, enter) + 130 * pulse(b))
    wrap(() => {
      c.globalCompositeOperation = 'multiply'
      bg('#8e768c')
    })
    membrane(b, 1504 - u * 502, Y, 0.38)
    tick(1504 - u * 502, Y, 430 + 33 * pulse(b), lilac, -0.52 * u, 169, 1, 0.94)
    guides(b, 'OPEN SOURCE', '01   /   EXPLAIN.IT', clear)
    const w = 1630 + 96 * (1 - enter) + 15 * pulse(b)
    title(X + 9, 494, w, 353, red)
    title(X, 477, w, 353, ink)
    title(X, 468, w, 353, clear)
    printed(
      values.remix ? 'Deep dives made by your AI agent' : 'Video courses made by your AI agent',
      X,
      835,
      73,
      ink,
      acid,
    )
    flare(1540, 314 - 79 * u, 194, acid, 0.22 + 0.62 * u, 0.75)
    lenses(b, 10 * (1 - enter) * Math.sin(2.8 * b) + 26 * win(b, 3.55, 4), true, 18)
    texture(f, 0.58)
    return
  }
  if (b < 10.12) {
    const cut = exp(b, 4, 5.4),
      freeze = exp(b, 7.3, 7.66)
    const t = lin(Math.min(b, 7.4), 4, 7.4)
    const movie = await stock('gear', 0.09 + 0.64 * t)
    view(movie, 0.534, 0.548, 1.53 + 0.21 * t)
    wrap(() => {
      c.globalCompositeOperation = 'multiply'
      bg('#59515c')
    })
    const slide = win(b, 5.02, 5.5),
      answer = exp(b, 7.17, 7.64)
    const x = 100 - 187 * (1 - cut)
    mono('PROMPT', 104, 115, 32, acid)
    line(252, 113, 322, 113, acid, 3)
    line(310, 103, 322, 113, acid, 3)
    line(310, 123, 322, 113, acid, 3)
    mono('PLAYLIST', 354, 115, 32, acid)
    wordline('A video course', x, 340 + (1 - cut) * 70, 206, clear, { weight: 800, tracking: -0.033 })
    wrap(() => {
      c.globalAlpha = slide
      wordline('you can', x, 551 + (1 - slide) * 107, 206, clear, { weight: 800, tracking: -0.033 })
    })
    if (answer) {
      const s = mix(0.63, 1, answer)
      transform(104, 816, -0.044, s, () => {
        rect(0, -118, 1166, 245, acid)
        wordline('interrupt.', 44, -12, 202, ink, { font: 'Wide', weight: 800, tracking: -0.019 })
      })
    }
    // The mechanism and its timecode both freeze on "interrupt".
    const cx = 1595,
      cy = 632,
      r = 146 + 12 * pulse(b) * (1 - freeze) + 33 * freeze
    circle(cx, cy, r, fade(ink, 0.84))
    circle(cx, cy, r, acid, 4)
    if (!freeze) {
      c.beginPath()
      for (const [a, y] of [
        [-0.34, -0.45],
        [0.46, 0],
        [-0.34, 0.45],
      ])
        c.lineTo(cx + a * r, cy + y * r)
      c.closePath()
      c.fillStyle = acid
      c.fill()
    } else for (const j of [-1, 1]) rect(cx + j * 38 - 21, cy - 80, 42, 160, acid)
    const end = 446 + 820 * t
    line(108, 981, 1813, 981, fade(clear, 0.56), 6)
    line(108, 981, end, 981, acid, 7)
    circle(end, 981, 14, acid)
    lenses(b, 33 * (1 - cut) + 39 * win(b, 9.59, 10.12), false, 19)
    texture(f, 0.46)
    return
  }
  if (b < 24.65) {
    const u = lin(b, 10.12, 24.65),
      intro = exp(b, 10.12, 11.23)
    const a = await shell(13 + 113 * u)
    bg('#0f0f13')
    glow(1757, 865, 899, red, 0.37)
    glow(247, 66, 1054, lilac, 0.14)
    const cx = 1665 - 87 * u
    fill(a, cx, Y + 36, 2180 + 275 * (1 - intro) + 155 * Math.sin(u * 4))
    tick(cx, Y + 36, 442, fade(lilac, 0.68), -0.81 * u, 157, 0.99, 0.86)
    wrap(() => {
      const shade = c.createLinearGradient(628, 0, 1605, 0)
      shade.addColorStop(0, '#100f14')
      shade.addColorStop(0.5, fade('#100f14', 0.887))
      shade.addColorStop(1, fade('#100f14', 0.02))
      bg(shade)
    })
    guides(b, 'EXAMPLE PROMPT', 'LOCAL   /   01', clear)
    const left = 115 + (1 - intro) * 118
    rect(left, 153, 508, 78, acid)
    mono('YOU   /   TO YOUR AGENT', left + 23, 194, 34, ink, 'left', 'Mono', 700)
    const messages = [
      ['Teach me convex', 393, 12.93, 142, clear],
      ['optimization.', 535, 15.32, 142, clear],
      ['I know calculus.', 737, 19.15, 118, lilac],
      ['Show me the proofs.', 866, 21.98, 118, acid],
    ]
    let y = 392
    for (const [lineText, pos, time, sz, col] of messages) {
      const a = exp(b, time, time + 0.49)
      if (!a) continue
      wrap(() => {
        c.globalAlpha = a
        wordline(lineText, left - 5, pos + (1 - a) * 42, sz, col, { weight: 700, tracking: -0.032 })
      })
      y = pos
    }
    if (b < 12.93) {
      const q = exp(b, 11.37, 12.92)
      crop(left - 16, 262, q * 656 + 16, 236, () =>
        wordline('Teach me', left - 5, 393, 142, clear, { weight: 700, tracking: -0.032 }),
      )
      rect(left + q * 667, 331, 11, 110, clear)
    } else if (b < 24.15) rect(71, y - 35, 10, 73, acid)
    if (b > 23.38) {
      const s = exp(b, 23.38, 24.24)
      circle(1611, 854, 74 * s, acid)
      if (s > 0.71) {
        line(1611, 889, 1611, 817, ink, 9)
        line(1611, 817, 1578, 854, ink, 9)
        line(1611, 817, 1644, 854, ink, 9)
      }
      cursor(1688 - 44 * s, 953 - 70 * s, 1.33, win(b, 24.14, 24.45))
    }
    lenses(b, 55 * (1 - intro) + 81 * win(b, 24.36, 24.65), true, 24)
    texture(f, 0.38)
    return
  }
  const screen = await screenshot('playlist')
  if (b < 29.4) {
    const enter = exp(b, 24.65, 25.81)
    const du = lin(b, 24.65, 29.4)
    drawUi(screen, mix(0.507, 0.7, enter), mix(0.48, 0.5, du), 1.04 + 0.63 * enter + 0.043 * du)
    transform(482 - (1 - enter) * 624, 521, -0.031, 1, () => {
      rect(-410, -301, 816, 592, ink)
      type('06', 0, -96, 397, 289, acid, 'Wide', { tracking: -10 })
      wordline('short lessons', 0, 155, 108, clear, { weight: 700, align: 'center', tracking: -0.057 })
    })
    if (!enter || enter < 0.97) lenses(b, 65 * (1 - enter), false, 22)
    texture(f, 0.11)
    return
  }
  if (b < 33.05) {
    const q = exp(b, 29.4, 30.74)
    drawUi(screen, 0.792, 0.387 + (1 - q) * 0.1, mix(1.65, 3.37, q), 0.859, 0.397)
    printed('Lesson 02 / 06', X, 912, 64, ink, acid)
    texture(f, 0.075)
    return
  }
  const u = win(b, 33.05, 35.73)
  const zoom = 1.24 + 0.93 * (1 - u)
  drawUi(screen, mix(0.793, 0.369, u), mix(0.388, 0.447, u), zoom)
  const t = exp(b, 33.05, 33.62)
  titleBand('I GOT LOST.', X, mix(1045, 819, t), 1333, 244, red, ink, -0.039)
  lenses(b, 21 * (1 - t) + 32 * win(b, 35.75, 36), true, 12)
  texture(f, 0.123)
}

async function response(b, f) {
  const screen = await screenshot('answer')
  const u = win(b, 52.7, 56.72)
  const x = mix(0.811, 0.756, u),
    y = mix(0.385, 0.523, u)
  const z = mix(2.89, 4.44, u) + 0.06 * win(b, 56.42, 58.08)
  const move = exp(b, 53.49, 56.45)
  const pressed = win(b, 57.6, 58.22)
  drawUi(screen, x, y, z)
  if (u > 0) {
    const h = (W * z * screen.height) / screen.width
    const px = X + (0.683 - x) * W * z,
      py = Y + (0.494 - y) * h
    const w = 0.146 * W * z,
      v = 0.059 * h
    wrap(() => {
      // Isolate the actual button while keeping the rendered content intact.
      c.globalAlpha = 0.979 * u
      c.beginPath()
      c.rect(0, 0, W, H)
      c.roundRect(px - 5, py - 5, w + 10, v + 10, 18 + 24 * u)
      c.clip('evenodd')
      bg(ink)
    })
    wrap(() => {
      c.globalAlpha = win(u, 0.74, 1)
      wordline('Put the answer in the lesson', X, 221, 86, clear, {
        weight: 700,
        align: 'center',
        tracking: -0.022,
      })
      line(813, 328, 1107, 328, acid, 4)
      mono('02   /   06      02:35', X, 883, 41, acid, 'center')
    })
  }
  cursor(
    X + (mix(0.931, 0.8, move) - x) * W * z,
    Y + ((mix(0.587, 0.534, move) - y) * W * z * screen.height) / screen.width,
    1.32,
    pressed,
  )
  if (pressed) {
    circle(
      X + (0.803 - x) * W * z,
      Y + ((0.533 - y) * W * z * screen.height) / screen.width,
      43 + 143 * pressed,
      fade(red, 1 - pressed),
      9,
    )
    const v = win(b, 58.06, 58.94)
    aperture(1154, 572, v * 1500, () => bg(ink))
  }
  texture(f, 0.091)
}

async function timeline(b, f) {
  const u = lin(b, 58.89, 64)
  const q = exp(b, 58.89, 60.54)
  const clips = await Promise.all([proofFrame(7.86), proofFrame(18.56), proofFrame(12.04)])
  bg(ink)
  glow(969, 360, 823, lilac, 0.16)
  guides(b, '02   /   WHERE COULD THE DOT GO?', 'ONE LESSON', clear)
  const x = 960,
    cy = 584
  const space = 484 * q
  const visible = 953 * q
  for (const i of [-1, 1]) {
    const cx = x + i * (space + 494)
    fill(clips[i + 1], cx, cy, 966)
    rect(cx - 483, cy - 272, 966, 545, fade(ink, 0.36 + 0.31 * q))
  }
  if (visible > 1) {
    crop(x - visible / 2, cy - 270, visible, 540, () => fill(clips[1], x, cy, 974))
    for (const j of [-1, 1]) {
      rect(x + (visible / 2) * j - 4, cy - 276, 8, 552, acid)
      rect(x - visible / 2, cy + 275 * j, visible, 8, acid)
    }
  }
  const head = exp(b, 59.06, 60.39)
  wrap(() => {
    c.globalAlpha = head
    wordline('Add the missing step', 960, 173 + (1 - head) * 53, 108, clear, {
      weight: 700,
      tracking: -0.05,
      align: 'center',
    })
    printed('+ 7 seconds', 960, 915, 63, ink, acid)
  })
  const scrub = x - visible / 2 + visible * lin(b, 60.76, 63.82)
  if (b > 60.76) {
    line(scrub, 280, scrub, 860, fade(clear, 0.8), 3)
    circle(scrub, 277, 11, clear)
  }
  const zoom = win(b, 63.12, 64)
  if (zoom) {
    const next = await proofFrame(13.47)
    wrap(() => {
      c.globalAlpha = zoom
      fill(next, X, Y, mix(953, 1990, zoom))
    })
  }
  lenses(b, 22 * win(b, 63.44, 64), true, 14)
  texture(f, 0.13)
}

async function opening(b, f) {
  if (b < 6) {
    const x = win(b, 0.08, 4.6),
      snap = win(b, 5.38, 6.14)
    const lens = mix(1.18, 2.21, x) * (1 + snap * 1.9)
    const plate = await proofFrame(6.46 + seconds(b))
    view(plate, mix(0.479, 0.465, x), mix(0.482, 0.468, x), lens)
    const cx = X + (0.449 - mix(0.479, 0.465, x)) * lens * W
    const cy = Y + (0.474 - mix(0.482, 0.468, x)) * lens * H
    const open = exp(b, 2.3, 3.7)
    if (open)
      wrap(() => {
        c.globalAlpha = 1 - win(b, 5.52, 5.87)
        circle(cx, cy, 100 * open, fade(warm, 0.05))
        c.beginPath()
        c.ellipse(cx, cy, 104, 92, -0.21, 0, tau * open)
        c.strokeStyle = warm
        c.lineWidth = 4
        c.stroke()
        c.beginPath()
        c.ellipse(cx + 7, cy + 3, 102, 91, -0.25, 0.46, 0.46 + tau * open * 0.87)
        c.strokeStyle = warm
        c.lineWidth = 1.8
        c.stroke()
      })
    if (b < 5.62) caption('This time it’s just four cents.')
    if (b < 5.5) {
      bgBand('1% of the way from $10 to $6', warm)
      printed('02:35', 1660, 100, 51, acid, ink)
    }
    lenses(b, snap * 102, false, 9)
    texture(f, 0.12)
  } else if (b < 7.93) {
    const fast = lin(b, 6, 7.93)
    bg(ink)
    glow(586, 844, 800, red, 0.36)
    const lens = await shell((b - 6) * 12)
    const flipped = b >= 6.97
    const w = 2620 + fast * 860
    if (!flipped) fill(lens, 1372, 551, w)
    else {
      wrap(() => {
        c.globalAlpha = 0.75
        fill(lens, 407, 501, w * 0.86)
      })
      c.save()
      c.globalCompositeOperation = 'multiply'
      bg(red)
      c.restore()
    }
    const at = flipped ? 1170 : 687
    rect(0, 271, W, 515, fade(ink, 0.58))
    ripple(
      'WAIT.',
      at,
      535,
      1165 + 97 * pulse(b),
      367,
      flipped ? acid : clear,
      'Wide',
      b,
      54 * pulse(b),
      { skew: -0.044, tracking: -4 },
    )
    if (flipped) strike(1268, 717, 1100, -0.22, red)
    guides(b, 'INTERRUPTION     01', 'LESSON  02', clear)
    lenses(b, 20 * pulse(b), true, 27)
    texture(f, 0.87)
  } else if (b < 12.82) {
    const n = [8.09, 8.45, 8.77, 9.05, 9.65, 10.2, 10.62, 11.6].filter((x) => b >= x).length - 1
    const plate = await screenshot(n < 0 ? 'pinned' : n === 7 ? 'type-send' : 'type' + n)
    const push = exp(b, 7.96, 9.42)
    const z = mix(1.18, 3.29, push) + 0.045 * (b - 9)
    const m = win(b, 10.55, 12.35)
    const x = mix(0.564, 0.812, push),
      y = mix(0.536, 0.837, push)
    drawUi(plate, x, y, z, mix(0.959, 0.925, m), mix(0.953, 0.89, m), lin(b, 12.34, 12.81))
    texture(f, 0.063)
  } else if (b < 33.2) {
    const video = await proofFrame(13.47 + seconds(b - 16))
    const start = exp(b, 16, 19.3),
      slide = win(b, 20.8, 24.05)
    const move = win(b, 29.83, 33.2)
    bg('#090f16')
    view(
      video,
      mix(mix(0.475, 0.507, start), 0.5, slide) + move * 0.126,
      mix(0.44, 0.482, start) + slide * 0.059 + move * 0.004,
      mix(1.14, 1.02, start) - 0.107 * slide + move * 0.165,
    )
    if (b < 25.9) printed('+ Inserted', 232, 102, 54, ink, acid)
    if (b < 21.7)
      wrap(() => {
        const t = exp(b, 16.01, 17.16)
        c.globalAlpha = t * (1 - win(b, 20.61, 21.44))
        const ax = 724,
          ay = 514 + 10 * (1 - start)
        const x = mix(548, ax, t),
          y = mix(656, ay, t)
        mono('Straight line', 298, 669, 49, warm, 'left', 'Grotesk', 630)
        line(588, 658, x, y, warm, 3.8)
        if (t > 0.8) {
          line(x, y, x - 26, y + 8, warm, 3.8)
          line(x, y, x - 5, y + 26, warm, 3.8)
        }
      })
    if (b < 21.86) caption('Well, from ten down to six,', 993)
    else if (b < 26.09) caption('we save four dollars.', 1011)
    else if (b < 29.9) caption('Take one percent of that.', 995)
    texture(f, 0.082)
  } else {
    const u = lin(b, 33.2, 40),
      swipe = exp(b, 33.2, 35.55)
    const x = 1095,
      y = 538
    const z = mix(1.078, 7.54, win(b, 33.22, 35))
    const video = await proofFrame(20.39)
    view(video, 0.6925, 0.541, z, x, y)
    const eye = await shell(mix(4, 66, u))
    const r = swipe * 1488
    aperture(x, y, r, () => {
      bg(ink)
      glow(1335, 597, 820, lilac, 0.32)
      const l = mix(3940, 1780, win(b, 33.2, 37.61))
      fill(eye, mix(x, 960, swipe), 539, l)
    })
    if (b < 35.66) tick(x, y, r, acid, b, 80, 1, 1)
    if (b < 35.06) printed('Just that part.', X, 917, 69, ink, acid)
    if (b > 35.07) {
      bg(fade(ink, 0.42 * win(b, 35.07, 35.6)))
      membrane(b, X, Y, 0.47)
      const cut = exp(b, 35.07, 36.1)
      wrap(() => {
        c.globalAlpha = cut
        guides(b, 'REPLAY    /    02 OF 06', 'A NEW CUT', clear)
        const y = 335 + (1 - cut) * 140
        ripple('REMAKE', 950, y + 44, 1630, 296, clear, 'Wide', b, (1 - cut) * 56, {
          skew: -0.039,
          tracking: -4,
        })
      })
    }
    if (b > 36.48)
      titleBand('ANY MOMENT.', X, 723, 1590, 253, acid, ink, -0.038 + win(b, 36.48, 38) * 0.023)
    if (b > 38.55) {
      const p = lin(b, 38.55, 40)
      lenses(b, Math.pow(p, 2) * 137, false, 16)
    }
    texture(f, 0.75)
  }
}

async function wall(b, f) {
  if (b < 56) {
    const u = lin(b, 52.62, 56),
      p = out(u * 1.39)
    const plate = await screenshot('library-full')
    drawUi(plate, 0.5, mix(0.36, 0.58, u), mix(1.42, 1, p))
    const n = 64 + 1.64 * pulse(b)
    printed('Saved to your library.', X, 856, n, ink, acid)
    texture(f, 0.19)
  } else {
    const start = exp(b, 56, 57.12)
    bg(ink)
    const a = await shell(54 + lin(b, 56, 60) * 33)
    fill(a, X, Y, mix(3150, 2270, start))
    wrap(() => {
      c.globalCompositeOperation = 'multiply'
      bg('#6881a6')
    })
    tick(X, Y, 456, lilac, b * 0.34, 141, 1, 1.2)
    const z = win(b, 58.0, 58.86)
    ripple('SAME QUESTION.', X, 475 - z * 87, 1720, 195, clear, 'Display', b, 52 * (1 - start), {
      tracking: -4,
      skew: -0.04,
    })
    if (b > 58.03) titleBand('DIFFERENT DEPTH.', X, 681, mix(1207, 1517, z), 204, lilac, ink, 0.016)
    guides(b, 'TWO KNOBS     /     ONE COST', '05     ×     PhD', clear)
    lenses(b, 23 * win(b, 59.7, 60.02), true, 11)
    texture(f, 0.77)
  }
}
function profile(b, name, label, color, words, index, isGrad = false) {
  rect(54, 34, 942, 102, fade(ink, 0.93))
  mono('How do we score two knobs?', 82, 86, 63, clear, 'left', 'Grotesk', 710)
  line(86, 153, 606, 153, fade(color, 0.64), 2.1)
  mono(label, 84, 209, 35, color)
  type(name, 353, 401, 536, isGrad ? 106 : 124, color, 'Wide', { tracking: -2 })
  const start = isGrad ? 71.25 : 61.55
  const dw = win(b, start, start + 0.73)
  wrap(() => {
    c.globalAlpha = 0.77 + 0.23 * dw
    for (let i = 0; i < words.length; i++) {
      mono(words[i], 82, 613 + 73 * i, 56, clear, 'left', 'Grotesk', 500)
    }
  })
  const result = isGrad ? 'f(x, y) = 2x + y' : 'Score = 2 × blue + orange'
  const inkWidth = isGrad ? 73 : 69
  printed(result, 1263, 953, inkWidth, ink, color)
  for (let j = 0; j < 2; j++) {
    line(83 + 273 * j, 968, 336 + 273 * j, 968, j === index ? color : fade(clear, 0.29), 6)
  }
}
async function levels(b, f) {
  if (b < 69.28) {
    const u = lin(b, 60, 69.28)
    const plate = await stock('begin', u)
    const entry = exp(b, 60, 60.99)
    bg('#0a111e')
    glow(206, 322, 1086, acid, 0.071)
    const w = 1240 + 124 * (1 - entry) + 18 * u
    const x = 1261 + 80 * (1 - entry)
    fill(plate, x, 540, w)
    for (const r of [-1, 1])
      for (const t of [-1, 1]) cross(x + r * (w / 2 + 5), 540 + t * (w * 0.28125 + 8), 13, acid)
    const words = b < 65.24 ? ['The blue knob', 'counts double.'] : ['What’s my', 'score?']
    profile(b, 'Grade 5', '01     /     INTUITIVE', acid, words, 0)
    if (b > 60.72)
      target(x + (0.551 - 0.5) * w, 540 + (0.269 - 0.5) * w * 0.5625, 41 + 18 * pulse(b), b, acid)
    if (b > 65.24)
      target(x + (0.551 - 0.5) * w, 540 + (0.581 - 0.5) * w * 0.5625, 41 + 18 * pulse(b), b, acid)
    if (b > 68.48) lenses(b, 26 * win(b, 68.48, 69.28), true, 28)
    texture(f, 0.15)
  } else if (b < 86.71) {
    const u = lin(b, 69.28, 86.71)
    const move = exp(b, 69.28, 70.37)
    const t = clamp(u * 0.709)
    const plate = await stock('grad', t)
    bg('#0b1321')
    glow(230, 393, 752, lilac, 0.13)
    crop(718, 40, W - 718, H - 80, () => view(plate, 0.699, 0.488, 1.36 + 0.015 * move, 1274, 540))
    line(718, 0, 718, H, fade(lilac, 0.25), 2)
    const words = b < 74.44 ? ['Cost is twice', 'the first', 'coordinate…'] : ['…plus the', 'second.']
    profile(b, 'Math PhD', '02     /     TECHNICAL', lilac, words, 1, true)
    if (b < 70.9) lenses(b, 36 * (1 - move), true, 26)
    const intoEye = win(b, 76.24, 77.28)
    if (intoEye) {
      const disc = await stock('cell', 0)
      aperture(1290, 518, 1650 * intoEye, () => fill(disc, 1265 - intoEye * 305, 526, 2220))
    }
    texture(f, 0.15)
  } else {
    const t = lin(b, 86.71, 96)
    const plate = await stock('cell', 0.021 + t * 0.47)
    view(plate, 0.5, 0.5, 1.135 - 0.121 * t)
    if (b < 94.29) printed('Your agent picks the tools.', X, 924, 71, ink, acid)
    const ring = exp(b, 91.2, 94.1)
    if (ring) {
      const x = 1025 + ring * 32,
        y = 529
      tick(x, y, 361 * ring + 35 * pulse(b), clear, -b * 0.29, 87, ring, 0.54)
      target(x, y, 336 * ring, b, acid)
    }
    if (b > 94.29) {
      const r = exp(b, 94.29, 95.98)
      const s = await shell(137 - r * 28)
      aperture(1056, 540, 0.2 + 1290 * r, () => {
        bg(ink)
        fill(s, X, Y, 2040)
      })
      lenses(b, r * 27, false, 10)
    }
    texture(f, 0.16)
  }
}
const panels = [
  'cell',
  'gear',
  'beam',
  'cents',
  'forest',
  'cut',
  'begin',
  'leaf',
  'turn',
  'chest',
  'pump',
  'grad',
]
async function atlas(b) {
  const q = lin(b, 120, 124)
  const u = exp(b, 120, 123)
  const w = mix(1350, 345, u) + 124 * pulse(b)
  const h = (w * 9) / 16
  const sx = w * 1.03,
    sy = h * 1.045
  const cards = await Promise.all(
    panels.map((p, i) =>
      stock(p, mod(marks[i % marks.length] + Math.floor(b * 2) * 0.034 * 0.5, 0.96)),
    ),
  )
  transform(X, Y, 0.13 - 0.28 * q, 1, () => {
    for (let i = -5; i <= 5; i++)
      for (let j = -5; j <= 5; j++) {
        const x = sx * (i + q * 0.52),
          y = sy * j
        if (Math.abs(x) > 1200 + w / 2 || Math.abs(y) > 850 + h / 2) continue
        const k = mod(i + j * 5, 12)
        fill(cards[k], x, y, w, h)
      }
  })
  const organism = await shell(63 - q * 59)
  const s = 142 + 1230 * win(b, 120, 122.48) + pulse(b) * 96
  fill(organism, X, Y, s)
  lenses(b, pulse(b) * 35, true, 14)
}
function route(b, name, small, index) {
  const cut = lin(b, 96, 112)
  rect(69, 73, 51, 46, acid)
  mono('0' + index, 94, 97, 31, ink, 'center', 'Grotesk', 800)
  rect(120, 73, 389, 46, ink)
  mono(small, 144, 96, 25, clear)
  const w = 826
  line(1028, 96, 1028 + w, 96, fade(clear, 0.45), 1.9)
  line(1028, 96, 1028 + w * cut, 96, acid, 3)
  for (let i = 0; i < 9; i++) line(1028 + (w * i) / 8, 88, 1028 + (w * i) / 8, 104, clear, 2)
  mono(name, 83, 963, 71, clear, 'left', 'Grotesk', 720)
}
async function drop(b, f) {
  if (b < 100.04) {
    const u = lin(b, 96, 100.04)
    const plate = await stock('chest', u)
    view(plate, 0.5, 0.5, 1.14 + 0.14 * pulse(b) + u * 0.23)
    for (let i of [-1, 1]) {
      const x = X + 522 * i
      line(x, 319, x, 706, fade(lilac, 0.62), 1.3)
      for (let j = 0; j <= 30; j++) {
        const y = 319 + ((706 - 319) * j) / 30
        line(x, y, x - i * (j % 5 === 0 ? 25 : 10), y, lilac, 1.5)
      }
    }
    membrane(b, X, Y, 0.5 * (1 - u), 1.9)
    route(b, 'Blender', 'ANATOMY', 1)
    texture(f, 0.21)
  } else if (b < 102.96) {
    const u = lin(b, 100.04, 102.96)
    const plate = await stock('cut', u)
    view(plate, 0.5, mix(0.438, 0.564, u), 1.32 + 0.31 * pulse(b))
    target(988, 548, 434 + 32 * Math.sin(u * tau), b, lilac)
    route(b, 'Blender', 'CROSS SECTION', 2)
    texture(f, 0.21)
  } else if (b < 104) {
    const plate = await stock('pump', lin(b, 102.96, 104))
    view(plate, 0.5, 0.45, 1.55)
    printed('Mechanical model', X, 115, 78, ink, acid)
    lenses(b, 32 * pulse(b), false, 10)
    texture(f, 0.29)
  } else if (b < 106.75) {
    const u = lin(b, 104, 106.75)
    const plate = await stock('gear', u)
    view(plate, 0.492, 0.488, 1.0 + 0.013 * pulse(b) + 0.27 * win(b, 106.5, 106.75))
    route(b, 'Blender', 'MECHANICS', 3)
    if (u > 0.86) lenses(b, 23 * win(u, 0.86, 1), false, 17)
    texture(f, 0.17)
  } else if (b < 108.5) {
    const u = lin(b, 106.75, 108.5)
    const plate = await stock('beam', 0.23 + 0.64 * u)
    view(plate, 0.5, 0.5, 1 + 0.07 * win(u, 0.47, 1))
    route(b, 'Blender', 'MECHANICS', 3)
    texture(f, 0.17)
  } else if (b < 110.58) {
    const u = lin(b, 108.5, 110.58)
    const plate = await stock('forest', u)
    view(plate, 0.5, mix(0.435, 0.318, u), 1.59 + 0.56 * u)
    const curtain = c.createLinearGradient(0, 704, 0, H)
    curtain.addColorStop(0, fade(ink, 0))
    curtain.addColorStop(1, fade(ink, 0.85))
    bg(curtain)
    route(b, 'Veo', 'VIDEO     /     TREG', 4)
    texture(f, 0.19)
  } else if (b < 112.34) {
    const u = lin(b, 110.58, 112.34)
    const plate = await stock('leaf', u)
    view(plate, 0.391, 0.38, 1.54 + 0.37 * u)
    const curtain = c.createLinearGradient(0, 704, 0, H)
    curtain.addColorStop(0, fade(ink, 0))
    curtain.addColorStop(1, fade(ink, 0.85))
    bg(curtain)
    route(b, 'GPT Image 2', 'IMAGES    /     TREG', 5)
    if (b > 112) lenses(b, 55 * lin(b, 112, 112.34), true, 34)
    texture(f, 0.19)
  } else if (b < 120) {
    const u = lin(b, 112.34, 120)
    const eye = await shell(mix(66, 135, u))
    const bgColor = '#1d1024'
    bg(bgColor)
    glow(678, 682, 1000, red, 0.56)
    glow(1588, 276, 620, lilac, 0.29)
    fill(eye, 126, Y, 2456 + 184 * pulse(b))
    wrap(() => {
      c.globalCompositeOperation = 'multiply'
      bg('#927d83')
    })
    membrane(b, 126, Y, 0.58)
    const x = 596
    type('Bring', x - 78, 287, 819, 242, clear, 'Wide', { tracking: -4 })
    if (b >= 113) type('your own', x, 559, 974, 199, clear, 'Display', { tracking: -5 })
    if (b >= 113.46) type('keys.', x - 72, 821, 843, 245, acid, 'Wide', { tracking: -3 })
    guides(b, 'SWAP EACH PROVIDER', 'LOCAL RENDERING', clear)
    const rows = [
      ['Treg', 'IMAGES   /   VIDEO'],
      ['ElevenLabs', 'NARRATION'],
      ['Blender', '3D'],
      ['ManimGL', 'MATH'],
    ]
    for (const [i, [name, job]] of rows.entries()) {
      const t = exp(b, 112.45 + i * 0.47, 113.3 + i * 0.47)
      const top = [200, 378, 654, 832][i]
      const w = 677
      const x = 1150 + (1 - t) * 780
      const hue = i >= 2 ? lilac : acid
      if (!(i % 2)) {
        rect(x, top - 95, w, 82, hue)
        mono(
          i ? 'Local   /   no key' : 'Connected accounts',
          x + 30,
          top - 51,
          56,
          ink,
          'left',
          'Grotesk',
          750,
        )
      }
      rect(x, top, w, 160, fade(ink, 0.93))
      mono(job, x + 28, top + 38, 29, hue)
      mono(name, x + 26, top + 104, 77, clear, 'left', 'Grotesk', 720)
      const v = exp(b, 114.4 + i * 0.9, 114.76 + i * 0.9)
      rect(x + 540, top + 56, 103, 50, v > 0.7 ? hue : '#4b4455')
      circle(x + 566 + v * 51, top + 81, 18, v > 0.7 ? ink : clear)
    }
    if (b > 119.75) lenses(b, 46 * lin(b, 119.75, 120), false, 11)
    texture(f, 0.48)
  } else if (b < 124) {
    await atlas(b)
    texture(f, 0.48)
  } else {
    const q = lin(b, 124, 128)
    const eye = await shell(80 + q * 64)
    bg(ink)
    fill(eye, X, Y, 1770 + 655 * q)
    wrap(() => {
      c.globalCompositeOperation = 'multiply'
      bg('#7c3968')
    })
    const r = 470 - 77 * pulse(b)
    tick(X, Y, r, acid, q * 1.12, 104, 1, 1.14)
    const s = lin(b, 124, 124.43)
    const m = lin(b, 126.88, 127.55)
    const d = (1 - out(s)) * 96 + m * 74
    ripple('OPEN', 950, 381, 1164, 266, clear, 'Wide', b, d, { skew: -0.024, tracking: 0 })
    ripple('SOURCE', 951, 717, 1700, 311, acid, 'Wide', b, d, { skew: -0.024, tracking: 0 })
    guides(b, 'explain.it', 'MIT LICENSE', clear)
    if (b > 127.42) bg(fade(ink, win(b, 127.42, 127.99)))
    texture(f, 0.5)
  }
}
async function endcard(b, f) {
  bg('#0e0b12')
  const open = exp(b, 128, 129.32)
  const eye = await shell(16 + lin(b, 128, 131) * 39 + lin(b, 131, 136) * 25)
  const w = 3336 - 3059 * open
  const eyeX = mix(X, 1463, open),
    eyeY = mix(Y, 350, open)
  glow(1333, 395, 1102, lilac, 0.1)
  glow(403, 992, 913, red, 0.105)
  const d = mix(1644, 1395, open)
  membrane(b, eyeX, eyeY, 0.42 * (1 - open) + 0.12, 1.14 - open * 0.61)
  title(X, 485, d, 307, clear)
  fill(eye, eyeX, eyeY, w)
  if (open > 0.91) flare(1519, 292, 136, acid, b * 0.15, 0.69)
  const t = exp(b, 128.53, 129.81)
  if (t) {
    wrap(() => {
      c.globalAlpha = t
      printed(
        values.remix ? 'Give your agent the repo' : 'Give your agent SKILL.md',
        X,
        828 + (1 - t) * 73,
        76,
        ink,
        acid,
      )
      mono(
        values.remix ? 'github.com/aaupadhy/explain.it' : '“Set up explain.it and teach me…”',
        X,
        959,
        61,
        lilac,
        'center',
        'Grotesk',
        620,
      )
    })
  }
  guides(
    b,
    values.remix ? 'TECHNICAL EXPLAINERS' : 'PERSONAL VIDEO COURSES',
    'MIT     /     OPEN SOURCE',
    clear,
  )
  lenses(b, 53 * (1 - open), false, 16)
  texture(f, 0.31)
}
// Time is in beats. The proof and its new insert retain their original
// reading pace. In the breakdown the lecture frame becomes a contact sheet.
async function draw(b, f) {
  c.save()
  try {
    bg(ink)
    if (b < 36) await introduction(b, f)
    else if (b < 49.43) await opening(Math.min(12.81, b - 36), f)
    else if (b < 58.89) await response(b, f)
    else if (b < 64) await timeline(b, f)
    else if (b < 81.19) await opening(16 + (b - 64), f)
    else if (values.remix && b >= 84 && b < 85.5) await coinDrop(b, f)
    else if (b < 87.88) await opening(33.2 + (b - 81.19), f)
    else if (b < 92) await wall(52.62 + 3.38 * lin(b, 87.88, 92), f)
    else if (b < 96) await wall(56 + b - 92, f)
    else if (b < 105) await levels(60 + ((b - 96) * 9.28) / 9, f)
    else if (b < 113) await levels(69.28 + (b - 105), f)
    else if (b < 120) await levels(mix(86.71, 96, lin(b, 113, 120)), f)
    else if (b < 129.52) await drop(mix(96, 112.34, lin(b, 120, 129.52)), f)
    else if (b < 136) await drop(mix(112.34, 120, lin(b, 129.52, 136)), f)
    else if (b < 137.45) await drop(mix(120, 124, lin(b, 136, 137.45)), f)
    else if (b < 141) await drop(mix(124, 128, lin(b, 137.45, 141)), f)
    else await endcard(mix(128, 136, lin(b, 141, 148)), f)
  } finally {
    c.restore()
  }
}
await exportFilm(canvas, values, draw)
