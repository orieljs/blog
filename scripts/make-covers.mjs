// Draws the seed data's cover images: flat dusk landscapes (sky in bands, a moon, ridges) in the style reference's
// violets. The site shows every cover through an arched window, so the art itself is only the view; the moons sit in
// the middle 40% of the width, which a portrait (4:5) window keeps. No dependencies:
// shapes are sampled per pixel and written as PNG with node:zlib. Run once with `node scripts/make-covers.mjs`; the
// PNG files are committed under database/seeders/covers.
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { deflateSync } from 'node:zlib'

const WIDTH = 1600
const HEIGHT = 800
const OUT = join(dirname(import.meta.dirname), 'database/seeders/covers')

const hex = (value) => [1, 3, 5].map((index) => parseInt(value.slice(index, index + 2), 16))

/** Sky bands from the top down to the horizon: flat steps, no gradient. */
const SKIES = {
  dusk: ['#05050b', '#301e4f', '#4c278e', '#7047ba', '#9466e7', '#ba94ff', '#deccff'],
  late: ['#05050b', '#05050b', '#301e4f', '#4c278e', '#7047ba', '#9466e7'],
  pale: ['#301e4f', '#4c278e', '#7047ba', '#9466e7', '#ba94ff', '#deccff', '#cdd4f8'],
  cool: ['#05050b', '#301e4f', '#4c278e', '#7047ba', '#9466e7'],
}

/** A ridge across the picture: everything below its line is the ridge, back ridges first. */
const ridge = (base, amplitude, period, phase, colour) => ({
  colour: hex(colour),
  at: (px) => base - amplitude * (0.6 * Math.sin(px / period + phase) + 0.4 * Math.sin(px / (period * 0.43) + phase * 1.7)),
})

function scene({ sky, horizon, moon, ridges }) {
  const bands = sky.map(hex)
  const front = [...ridges].reverse()
  return (px, py) => {
    const hill = front.find((candidate) => py >= candidate.at(px))
    if (hill) return hill.colour
    if (moon && (px - moon.x) ** 2 + (py - moon.y) ** 2 <= moon.r ** 2) return hex(moon.colour ?? '#deccff')
    // Bands get taller towards the horizon, as light does at dusk.
    const t = Math.min(0.999, Math.max(0, py / horizon)) ** 0.85
    return bands[Math.floor(t * bands.length)]
  }
}

const COVERS = {
  'violet-hour': scene({
    sky: SKIES.dusk,
    horizon: 560,
    moon: { x: 940, y: 250, r: 64 },
    ridges: [ridge(520, 40, 140, 0.4, '#4c278e'), ridge(600, 30, 90, 1.9, '#301e4f'), ridge(690, 18, 60, 3.1, '#05050b')],
  }),
  'late-light': scene({
    sky: SKIES.late,
    horizon: 600,
    moon: { x: 660, y: 210, r: 38 },
    ridges: [ridge(560, 26, 120, 2.2, '#4c278e'), ridge(650, 22, 70, 0.7, '#301e4f')],
  }),
  'pale-ridge': scene({
    sky: SKIES.pale,
    horizon: 520,
    ridges: [ridge(470, 60, 200, 1.2, '#7047ba'), ridge(560, 40, 110, 2.8, '#4c278e'), ridge(650, 24, 70, 0.1, '#301e4f')],
  }),
  'cold-moon': scene({
    sky: SKIES.cool,
    horizon: 620,
    moon: { x: 800, y: 330, r: 120, colour: '#cdd4f8' },
    ridges: [ridge(600, 34, 160, 3.6, '#4c278e'), ridge(690, 20, 80, 1.3, '#301e4f')],
  }),
  'second-hills': scene({
    sky: SKIES.dusk,
    horizon: 640,
    ridges: [ridge(430, 70, 260, 0.9, '#9466e7'), ridge(520, 50, 150, 2.4, '#7047ba'), ridge(610, 34, 90, 4.0, '#4c278e'), ridge(700, 18, 50, 1.0, '#301e4f')],
  }),
  nightfall: scene({
    sky: SKIES.late,
    horizon: 700,
    moon: { x: 1010, y: 170, r: 30 },
    ridges: [ridge(640, 16, 100, 0.5, '#4c278e'), ridge(700, 12, 60, 2.0, '#301e4f')],
  }),
}

/** The colour at a point. */
const sample = (draw, px, py) => draw(px, py)

const CRC = new Uint32Array(256).map((_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
const crc32 = (bytes) => {
  let c = 0xffffffff
  for (const byte of bytes) c = CRC[(c ^ byte) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const out = Buffer.alloc(body.length + 8)
  out.writeUInt32BE(data.length, 0)
  body.copy(out, 4)
  out.writeUInt32BE(crc32(body), body.length + 4)
  return out
}

function png(windows) {
  const raw = Buffer.alloc((WIDTH * 3 + 1) * HEIGHT)
  const offsets = [0.25, 0.75]
  for (let y = 0; y < HEIGHT; y++) {
    const row = y * (WIDTH * 3 + 1)
    raw[row] = 0
    for (let x = 0; x < WIDTH; x++) {
      const sum = [0, 0, 0]
      for (const dy of offsets) for (const dx of offsets) sample(windows, x + dx, y + dy).forEach((channel, index) => (sum[index] += channel))
      raw.set(sum.map((channel) => Math.round(channel / 4)), row + 1 + x * 3)
    }
  }
  const header = Buffer.alloc(13)
  header.writeUInt32BE(WIDTH, 0)
  header.writeUInt32BE(HEIGHT, 4)
  header.set([8, 2, 0, 0, 0], 8)
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))])
}

mkdirSync(OUT, { recursive: true })
for (const [name, windows] of Object.entries(COVERS)) {
  const bytes = png(windows)
  writeFileSync(join(OUT, `${name}.png`), bytes)
  console.log(`${name}.png ${Math.round(bytes.length / 1024)} KiB`)
}
