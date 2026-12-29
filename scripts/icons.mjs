#!/usr/bin/env node
// Generates the PWA icons in icons/. Zero dependencies: zlib and a little geometry.
//
//   node scripts/icons.mjs
//
// The mark is the wordmark: a "b" (a bar and a ring) followed by two more rings, "booo".
import { deflateSync } from 'node:zlib'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const OUT = join(fileURLToPath(new URL('..', import.meta.url)), 'icons')
const BG = [5, 5, 5] // #050505, the dark theme background
const INK = [243, 185, 77] // --c-accent

// ---- geometry, in units of one ring radius ----
const STROKE = 0.42
const OUTER = 1 + STROKE / 2
const RINGS = [0, 2.9, 5.8]
const BAR = {
  x0: -OUTER - 2 * STROKE,
  x1: -OUTER,
  y0: -2 - STROKE / 2,
  y1: OUTER,
}
const MARK = { x0: BAR.x0, x1: RINGS[2] + OUTER, y0: BAR.y0, y1: BAR.y1 }

const inMark = (x, y) => {
  if (x >= BAR.x0 && x <= BAR.x1 && y >= BAR.y0 && y <= BAR.y1) return true
  return RINGS.some((cx) => Math.abs(Math.hypot(x - cx, y) - 1) <= STROKE / 2)
}

/** rounded square in unit coordinates, radius 0 means a full square */
const inTile = (x, y, r) => {
  if (!r) return true
  const qx = Math.abs(x - 0.5) - (0.5 - r)
  const qy = Math.abs(y - 0.5) - (0.5 - r)
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) <= r
}

// ---- rasterizer: 4x4 supersampling ----
const SS = 4
function render(size, { radius, markWidth }) {
  const px = Buffer.alloc(size * size * 4)
  const scale = markWidth / (MARK.x1 - MARK.x0)
  const ox = 0.5 - (scale * (MARK.x0 + MARK.x1)) / 2
  const oy = 0.5 - (scale * (MARK.y0 + MARK.y1)) / 2
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      let bg = 0
      let ink = 0
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const x = (i + (sx + 0.5) / SS) / size
          const y = (j + (sy + 0.5) / SS) / size
          if (!inTile(x, y, radius)) continue
          bg++
          if (inMark((x - ox) / scale, (y - oy) / scale)) ink++
        }
      }
      const o = (j * size + i) * 4
      const t = bg ? ink / bg : 0
      for (let c = 0; c < 3; c++)
        px[o + c] = Math.round(BG[c] * (1 - t) + INK[c] * t)
      px[o + 3] = Math.round((255 * bg) / (SS * SS))
    }
  }
  return png(size, px)
}

// ---- minimal png encoder ----
const CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
const crc32 = (buf) => {
  let c = ~0
  for (const b of buf) c = CRC[(c ^ b) & 255] ^ (c >>> 8)
  return ~c >>> 0
}
function chunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body))
  return Buffer.concat([len, body, crc])
}
function png(size, px) {
  const stride = size * 4
  const raw = Buffer.alloc((stride + 1) * size)
  for (let y = 0; y < size; y++) {
    raw[y * (stride + 1)] = 0 // filter: none
    px.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride)
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 6 // color type: rgba
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

// ---- outputs ----
// "any" icons keep their own rounded corners; "maskable" ones are full bleed with
// the mark inside the safe zone, since the launcher crops them itself.
mkdirSync(OUT, { recursive: true })
const write = (name, size, opts) =>
  writeFileSync(join(OUT, name), render(size, opts))
write('icon-512.png', 512, { radius: 0.22, markWidth: 0.76 })
write('icon-192.png', 192, { radius: 0.22, markWidth: 0.76 })
write('icon-maskable-512.png', 512, { radius: 0, markWidth: 0.58 })
write('icon-maskable-192.png', 192, { radius: 0, markWidth: 0.58 })
write('apple-touch-icon.png', 180, { radius: 0, markWidth: 0.72 })
write('favicon-32.png', 32, { radius: 0.2, markWidth: 0.84 })
console.log(`icons written to ${OUT}`)
