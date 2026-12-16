import * as T from 'three'
import { tree } from './landmarks.js'
import { box, cyl, group, plane, sign, mesh } from './mesh.js'

// Lots are measured in the outbound direction. Key the layout to the intersection
// so a training run and the return journey see the same buildings.
export function frontage(b, dir, span) {
  const street = !b.turn ? b.street : b.cross === 'Greenwich' ? 'Columbus' : b.cross
  const key = street + '/' + b.cross
  let seed = dir
  for (const c of key) seed = Math.imul(seed, 31) + c.charCodeAt(0)
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const lots = []
  let start = 0
  function add(kind, width, settings = {}) {
    lots.push({ kind, width, center: start + width / 2, ...settings })
    start += width
  }
  if (key === 'California/Powell' && dir > 0) add('fairmont', span)
  if (key === 'California/Mason' && dir > 0) {
    add('club', span * 0.56)
    add('huntington', span * 0.44)
  }
  if (key === 'California/Taylor' && dir > 0) add('cathedral', span)
  if (key === 'Powell/Geary') add(dir < 0 ? 'francis' : 'square', span)
  if (key === 'Hyde/Francisco' && dir < 0) add('park', span)
  if (key === 'Jackson/Mason' && dir < 0) add('barn', Math.min(51, span))
  const cafe = key === 'Hyde/North Point' && dir < 0
  const downtown =
    (street === 'Powell' && ['Market', 'Ellis', 'O’Farrell', 'Post', 'Sutter'].includes(b.cross)) ||
    (street === 'California' &&
      ['Drumm', 'Davis', 'Front', 'Battery', 'Sansome', 'Montgomery'].includes(b.cross))
  const chinatown =
    (street === 'Powell' && ['California', 'Sacramento', 'Clay', 'Washington'].includes(b.cross)) ||
    (street === 'California' && ['Kearny', 'Grant Ave', 'Stockton'].includes(b.cross)) ||
    key === 'Jackson/Jackson'
  const wharf = street === 'Hyde' && ['Bay', 'North Point', 'Beach'].includes(b.cross)
  const apartments = street === 'Jackson' || street === 'Powell' || street === 'California'
  const styles = downtown
    ? ['hotel', 'glass', 'stone', 'brick', 'store']
    : chinatown
      ? ['jade', 'brick', 'store', 'jade', 'flats', 'tenement']
      : wharf
        ? ['brick', 'flats', 'store', 'tenement', 'brick', 'stucco']
        : apartments
          ? ['tenement', 'stone', 'flats', 'brick', 'stucco', 'villa', 'victorian']
          : ['victorian', 'stucco', 'villa', 'shingle', 'modern', 'victorian', 'flats', 'tenement']
  const end = span - (cafe ? 16 : 0)
  if (end === start) return lots
  const widths = []
  let total = 0
  while (total < end - start - 4) {
    const choices = styles.filter((s) => !widths.slice(-2).some((l) => l.kind === s))
    const choice = choices[Math.floor(random() * choices.length)]
    const kind = chinatown && widths.length === 0 ? 'jade' : choice
    const width = (isHouse(kind) ? 7.2 : 12.4) * (0.91 + random() * 0.22)
    widths.push({ kind, width })
    total += width
  }
  const scale = (end - start) / total
  for (const { kind, width } of widths) {
    const extra = downtown ? Math.floor(random() * 3) : 0
    add(kind, width * scale, {
      height: isHouse(kind) ? 9.6 + random() * 2.6 : (kind === 'jade' ? 14 : 17) + random() * 2.6,
      extra,
      setback: random() * (isHouse(kind) ? 1.1 : 0.32),
      variant: Math.floor(random() * 4),
      mirror: random() < 0.5,
      tint: Math.floor(random() * 5),
      marquee: downtown && start === 0 && dir === -1 && street === 'Powell',
    })
  }
  if (cafe) add('cafe', 16)
  return lots
}

const isHouse = (k) => ['victorian', 'stucco', 'villa', 'shingle', 'modern'].includes(k)
// Atlas, column, number of columns, masonry color, height of the storefront.
const surfaces = {
  victorian: ['house', 0, 4, 0xd8cab0, 0.365],
  stucco: ['hill', 0, 4, 0xb2b4b3, 0.33],
  villa: ['hill', 1, 4, 0xdcb895, 0.31],
  shingle: ['hill', 2, 4, 0x415269, 0.34],
  modern: ['hill', 3, 4, 0xbfc4b1, 0.33],
  hotel: ['districts', 0, 4, 0xc9b79e, 0.31],
  tenement: ['districts', 1, 4, 0x975e4c, 0.3],
  jade: ['districts', 2, 4, 0xb5a182, 0.29],
  glass: ['districts', 3, 4, 0xd4cdc0, 0.31],
  brick: ['shop', 0, 3, 0x9d5441, 0.25],
  stone: ['shop', 1, 3, 0xcbb399, 0.25],
  store: ['shop', 2, 3, 0xb9ae98, 0.25],
  flats: ['districts', 0, 4, 0xb49d86, 0.31],
}
const tints = [0xffffff, 0xffe2bf, 0xd2e8eb, 0xf4d7d5, 0xe3edce]
function panel(p, mats, lot, x, y, z, w, h, u = 0, v = 0, du = 1, dv = 1) {
  const [atlas, index, n] = surfaces[lot.kind]
  const col = lot.kind === 'victorian' ? lot.variant : index
  const inset = 0.008
  const face = plane(
    p,
    mats[atlas],
    x,
    y,
    z,
    w,
    h,
    (col + inset + (lot.mirror ? 1 - u : u) * (1 - 2 * inset)) / n,
    0.006 + v * 0.988,
    ((lot.mirror ? -1 : 1) * du * (1 - 2 * inset)) / n,
    dv * 0.988,
  )
  if (lot.tint) {
    const color = new T.Color(tints[lot.tint])
    const attr = face.geometry.attributes.color
    for (let i = 0; i < attr.count; i++) attr.setXYZ(i, color.r, color.g, color.b)
  }
  return face
}
const cream = 0xeedec3,
  iron = 0x302f2e,
  brass = 0xae8547,
  red = 0x8c2023
function coping(p, w, h, color) {
  box(p, color, 0, h, -6.1, w + 0.08, 0.23, 12.8)
  box(p, 0x594d40, 0, h - 0.2, 0.07, w, 0.13, 0.36)
}
function bay(p, mats, lot, x, y, w, h, v = 0, dv = 1) {
  const blue = lot.kind === 'shingle'
  const left = blue ? 0.075 : 0.31,
    right = blue ? 0.91 : 0.93
  const flip = lot.mirror ? -1 : 1
  const edge = [0, left, left + 0.13, right - 0.13, right, 1]
  const depth = [0, 0, 0.87, 0.87, 0, 0]
  for (let i = 0; i < 5; i++) {
    const u = edge[i],
      du = edge[i + 1] - u,
      dz = depth[i + 1] - depth[i]
    panel(
      p,
      mats,
      lot,
      x + flip * (u + du / 2 - 0.5) * w,
      y,
      (depth[i] + depth[i + 1]) / 2,
      Math.hypot(w * du, dz),
      h,
      u,
      v,
      du,
      dv,
    ).rotation.y = -flip * Math.atan2(dz, w * du)
  }
  for (const f of blue ? [0.015, 0.47, 0.97] : [0.015, 0.44, 0.96]) {
    box(
      p,
      cream,
      x + flip * ((left + right) / 2 - 0.5) * w,
      y + h * (f - 0.5),
      0.44,
      w * (right - left - 0.17),
      0.125,
      1.07,
    )
  }
}
function steps(p, lot, g) {
  const x = (lot.mirror ? 1 : -1) * lot.width * 0.3
  const threshold = lot.height * 0.13
  const base = x * g
  const n = Math.max(2, Math.round((threshold - base) / 0.195))
  const rise = (threshold - base) / n
  for (let i = 0; i < n; i++)
    box(p, 0xafa496, x, base + (i * rise) / 2 - 0.08, (n - i - 0.5) * 0.275, 1.64, i * rise + 0.33, 0.29)
  for (const side of [-1, 1]) {
    const rx = x + side * 0.79
    for (const t of [0.04, 0.94])
      box(p, iron, rx, base + 0.43 + rise * n * t, (1 - t) * n * 0.275, 0.047, 1, 0.047)
    box(
      p,
      iron,
      rx,
      base + 0.92 + (rise * n) / 2,
      n * 0.1375,
      0.062,
      0.069,
      n * Math.hypot(rise, 0.275),
    ).rotation.x = Math.atan2(rise, 0.275)
  }
}
function canopy(p, x, y, z, w, color, depth = 1.46) {
  box(p, color, x, y, z + depth / 2, w, 0.105, depth + 0.12).rotation.x = 0.29
  box(p, color, x, y - depth * 0.15 - 0.125, z + depth, w, 0.29, 0.092)
  box(p, cream, x, y - depth * 0.15 - 0.25, z + depth + 0.05, w, 0.035, 0.02)
}
function balcony(p, w, y, color) {
  box(p, color, 0, y, 0.45, w, 0.15, 0.96)
  for (const h of [0.18, 0.99]) box(p, iron, 0, y + h, 0.88, w, 0.048, 0.05)
  for (let i = -4; i <= 4; i++) box(p, iron, w * i * 0.12, y + 0.52, 0.88, 0.039, 0.94, 0.04)
}
function blade(p, mat, x, y, w, h) {
  box(p, iron, x, y, 0.23, 0.11, h * 0.63, 0.46)
  box(p, brass, x, y, 0.41 + w / 2, 0.27, h + 0.13, w + 0.13)
  for (const k of [-1, 1])
    plane(p, mat, x + k * 0.141, y, 0.41 + w / 2, w, h).rotation.y = (k * Math.PI) / 2
}
function building(p, mats, cache, lot, g) {
  const { kind, width: w, height: h, extra } = lot
  const [, , , wall, v] = surfaces[kind]
  // The foundation extends below the downhill sidewalk. Step the entry up
  // to the uphill part of the lot and give it a landing on the low side.
  const lift = 0.15 + (kind === 'victorian' ? 0 : Math.abs(g) * w * 0.29)
  p.position.y += lift
  const top = h + extra * 6.6
  box(p, wall, 0, top / 2 - 1.1, -6.25, w - 0.12, top + 2.2, 12.3)
  coping(p, w, top, kind === 'jade' ? 0x395c51 : cream)
  for (const side of [-1, 1]) {
    const end = group(p, (side * w) / 2, 0, -6.2)
    end.rotation.y = (side * Math.PI) / 2
    const count = isHouse(kind) ? 2 : 1
    for (let k = 0; k < count; k++) {
      const x = 12.4 * ((k + 0.5) / count - 0.5)
      panel(end, mats, lot, x, h / 2, 0, 12.4 / count, h)
      for (let j = 0; j < extra; j++)
        panel(end, mats, lot, x, h + 3.3 + j * 6.6, 0, 12.4 / count, 6.6, 0, v, 1, 0.29)
    }
  }
  if (!isHouse(kind) && lift > 0.33) {
    const n = Math.ceil((lift - 0.15) / 0.17)
    for (let i = 0; i < n; i++)
      box(p, 0xada296, 0, -(lift + 0.16 * i) / 2, 0.14 + i * 0.28, w * 0.36, lift - 0.16 * i, 0.31)
  }
  if (isHouse(kind)) {
    // Cut only the foot of the garage and plinth to the sidewalk. Sills,
    // transoms and the rest of the elevation remain horizontal.
    const skirt = panel(p, mats, lot, 0, h * 0.05, 0, w, h * 0.1, 0, 0, 1, 0.1)
    const pos = skirt.geometry.attributes.position
    for (let i = 0; i < pos.count; i++) {
      if (pos.getY(i) < 0) pos.setY(i, pos.getY(i) + pos.getX(i) * g - lift + 0.09)
    }
    const hasBay = kind === 'victorian' || kind === 'shingle'
    const cap = hasBay ? v : 1
    panel(p, mats, lot, 0, (h * (cap + 0.1)) / 2, 0, w, h * (cap - 0.1), 0, 0.1, 1, cap - 0.1)
    if (hasBay) bay(p, mats, lot, 0, (h * (1 + v)) / 2, w, h * (1 - v), v, 1 - v)
    if (kind === 'victorian') steps(p, lot, g)
  } else {
    panel(p, mats, lot, 0, h / 2, 0, w, h)
  }
  for (let i = 0; i < extra; i++) panel(p, mats, lot, 0, h + 3.3 + i * 6.6, 0, w, 6.6, 0, v, 1, 0.29)
  if (isHouse(kind)) {
    if (lot.variant !== 1) {
      box(p, 0x835b49, w * 0.32, h + 0.44, -2.7, 0.84, 1.21, 0.76)
      box(p, 0xd2bfa8, w * 0.32, h + 1.09, -2.7, 0.94, 0.16, 0.86)
    }
    if (kind === 'villa') for (const f of [0.39, 0.66]) balcony(p, w * 0.79, h * f, 0x725644)
    if (kind === 'modern' || kind === 'stucco')
      for (const f of [0.32, 0.6, 0.86]) box(p, wall, 0, h * f, 0.124, w * 0.95, 0.14, 0.32)
    return
  }
  for (const side of [-1, 1]) box(p, wall, side * (w / 2 - 0.13), top / 2, 0.073, 0.27, top, 0.27)
  box(p, wall, 0, h * v, 0.13, w, 0.2, 0.45)
  if (kind === 'jade') {
    for (const f of [0.3, 0.47, 0.68, 0.93]) {
      canopy(p, 0, h * f, 0, w, 0x285c50, 1.06)
      for (const k of [-1, 1])
        box(p, red, k * w * 0.48, h * f + 0.05, 0.57, 0.14, 0.23, 1.28).rotation.x = 0.15
    }
    for (const k of [-1, 1]) {
      cyl(p, iron, k * w * 0.36, h * 0.264, 0.75, 0.026, 0.83, 6)
      const lantern = group(p, k * w * 0.36, h * 0.226, 0.75)
      cyl(lantern, 0xc52f1b, 0, 0, 0, 0.35, 0.36, 12)
      for (const d of [-1, 1])
        cyl(lantern, 0xce3b22, 0, d * 0.24, 0, 0.35, 0.14, 12, 0.6).rotation.z = d < 0 ? Math.PI : 0
      cyl(p, brass, k * w * 0.36, h * 0.2, 0.75, 0.18, 0.15, 8)
    }
  }
  if (['brick', 'store', 'stone', 'hotel', 'glass'].includes(kind)) {
    const color =
      kind === 'brick' ? 0x185445 : kind === 'store' ? 0x202e48 : kind === 'glass' ? 0x343135 : red
    const n = kind === 'brick' ? 3 : 1
    for (let j = 0; j < n; j++)
      canopy(
        p,
        ((j + 0.5) / n - 0.5) * w,
        h * 0.215,
        0,
        (w * (kind === 'stone' || kind === 'hotel' ? 0.38 : 0.94)) / n,
        color,
      )
  }
  if (kind === 'tenement' || kind === 'store') {
    for (let j = 0; j < 4; j++) {
      const y = h * (0.265 + j * 0.15)
      box(p, iron, 0, y, 0.42, w * 0.39, 0.076, 0.92)
      box(p, iron, 0, y + 0.85, 0.85, w * 0.39, 0.05, 0.05)
      for (const k of [-1, 0, 1]) box(p, iron, w * 0.19 * k, y + 0.42, 0.85, 0.05, 0.9, 0.05)
      if (j < 3)
        box(p, iron, 0, y + 0.075 * h, 0.52, 0.14, Math.hypot(0.21 * w, 0.15 * h), 0.48).rotation.z =
          -Math.atan2(0.21 * w, 0.15 * h)
    }
  }
  if (lot.marquee)
    blade(p, (cache.hotel ??= sign('HOTEL', '#6c201a', '#ffdb86', 448, 128)), -w * 0.36, 6, 2.74, 0.89)
}

// The hotel has three projecting wings with recessed light courts. Keep the
// roofline level while stepping the entrances up Powell.
function francis(p, mats, cache, w) {
  const stone = { kind: 'stone' },
    hotel = { kind: 'hotel', tint: 1 }
  box(p, 0x998f82, 0, 32, -41, w * 0.7, 68, 17)
  for (let i = -2; i <= 2; i++)
    for (let j = 0; j < 4; j++)
      panel(p, mats, hotel, i * w * 0.14, 10 + j * 16, -32.45, w * 0.14, 16, 0, 0.31, 1, 0.68)
  box(p, mats.walk, 0, -0.12, -5, w, 0.52, 11).rotation.z = Math.atan(0.061)
  for (let i = -2; i <= 2; i++) {
    const front = i % 2 === 0,
      z = front ? 0 : -11
    const wing = group(p, (i * w) / 5, 0, z)
    const width = w / 5,
      floor = i * 1.1
    box(wing, 0xb09571, 0, 18, -10.56, width, 46, 21)
    const faces = [wing]
    for (const side of [-1, 1]) {
      const flank = group(wing, side * (width / 2 + 0.016), 0, -10.56)
      flank.rotation.y = (side * Math.PI) / 2
      faces.push(flank)
    }
    for (const wall of faces) {
      const span = wall === wing ? width : 21
      for (const k of [-1, 1]) {
        const x = (span * k) / 4
        panel(wall, mats, stone, x, floor + (6 - floor) / 2, 0, span / 2, 6 - floor, 0, 0, 1, 0.25)
        for (let j = 0; j < 3; j++)
          panel(wall, mats, hotel, x, 11 + j * 10, 0, span / 2, 10, 0, 0.31, 1, 0.58)
        panel(wall, mats, stone, x, 38.5, 0, span / 2, 5, 0, 0.7, 1, 0.3)
      }
      for (const y of [6, 9, 35.7, 40.3, 41])
        box(wall, y >= 40 ? 0x496357 : 0xcdb597, 0, y, 0.21, span + 0.6, 0.37, 0.75)
    }
    if (!front) continue
    for (const k of [-1, 1]) {
      canopy(wing, (k * width) / 4, floor + 3.6, 0, width * 0.36, red, 2.3)
      cyl(wing, 0xb9a98c, k * width * 0.46, 21, 0.15, 0.36, 30, 8)
      cyl(wing, cream, k * width * 0.32, 44, 0, 0.06, 6, 6)
    }
    if (i === 0) {
      box(wing, 0x314e45, 0, 4.7, 1.78, width * 0.84, 0.5, 3.7)
      plane(
        wing,
        (cache.francis ??= sign('THE  ST. FRANCIS', '#274239', '#ffdd9b', 896, 80)),
        0,
        4.7,
        3.65,
        10.4,
        0.64,
      )
      for (const k of [-1, 1]) cyl(wing, brass, k * width * 0.375, 2.35, 3.27, 0.095, 4.7, 8)
    }
  }
}

// A repeating arched factory window with brick voussoirs and steel mullions.
function barnWindow() {
  const canvas = document.createElement('canvas')
  canvas.width = 384
  canvas.height = 512
  const c = canvas.getContext('2d')
  c.fillStyle = '#774338'
  c.fillRect(0, 0, 384, 512)
  for (let y = 0; y < 52; y++)
    for (let x = -1; x < 14; x++) {
      c.fillStyle = ['#934f38', '#a35a40', '#975539', '#894833'][
        (x * 3 + y * y + 7 * y + x * y + 120) % 4
      ]
      c.fillRect(x * 30 + (y % 2) * 15, y * 10, 29, 9)
    }
  c.beginPath()
  c.arc(192, 193, 129, Math.PI, Math.PI * 2)
  c.lineTo(321, 459)
  c.lineTo(63, 459)
  c.closePath()
  c.strokeStyle = '#613627'
  c.lineWidth = 22
  c.stroke()
  const glass = c.createLinearGradient(0, 95, 65, 445)
  glass.addColorStop(0, '#8297aa')
  glass.addColorStop(0.47, '#484d50')
  glass.addColorStop(1, '#24282b')
  c.fillStyle = glass
  c.fill()
  c.save()
  c.clip()
  c.fillStyle = '#222329'
  for (let x = 63; x <= 322; x += 43) c.fillRect(x - 3, 53, 6, 411)
  for (let y = 83; y <= 450; y += 54) c.fillRect(60, y, 264, 6)
  c.restore()
  c.fillStyle = '#d2bca8'
  c.fillRect(41, 459, 302, 12)
  c.fillStyle = '#5d3832'
  c.fillRect(44, 471, 296, 8)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  return new T.MeshStandardMaterial({ map })
}
function barn(p, mats, cache, w, g) {
  const brick = 0x904731
  const window = (cache.arch ??= barnWindow())
  const tower = group(p, w * 0.32, 0, -6.7)
  cyl(tower, 0x884331, 0, 18, 0, 2.14, 19, 32, 0.78)
  for (const h of [2, 6, 10, 14, 15.5]) cyl(tower, 0x693526, 0, 8.5 + h, 0, 2.07 - h * 0.022, 0.22, 32)
  // Keep the cornice level across each group of bays on the climb.
  const pitch = w / 12
  for (let section = 0; section < 3; section++) {
    const center = (section - 1) * 4 * pitch
    const wing = group(p, center, g * center, 0)
    box(wing, brick, 0, 3.6, -12.12, 4 * pitch, 13, 24)
    const walls = [wing]
    for (const side of [-1, 1]) {
      const end = group(wing, side * (2 * pitch + 0.02), 0, -12.12)
      end.rotation.y = (side * Math.PI) / 2
      walls.push(end)
    }
    for (const wall of walls) {
      const front = wall === wing,
        n = front ? 4 : 5,
        width = front ? 4 * pitch : 24
      for (let i = 0; i < n; i++) {
        const x = ((i + 0.5) / n - 0.5) * width
        plane(wall, window, x, 7.14, 0, width / n, 5.67)
        plane(wall, window, x, 1.43, 0, width / n, 5.75, 0, 0, 1, 0.67)
        box(wall, brick, x - width / (2 * n), 3.9, 0.095, 0.31, 12.1, 0.28)
      }
      for (const h of [10.1, 9.72, 4.29]) box(wall, 0x753926, 0, h, 0.17, width + 0.3, 0.26, 0.57)
    }
    if (section === 0) {
      box(wing, iron, -pitch * 1.5, 1, 0.24, 3.5, 4.96, 0.27)
      for (const k of [-1, 1]) box(wing, 0x573830, -pitch * 1.5 + k * 0.79, 0.52, 0.44, 1.51, 4, 0.19)
      plane(
        wing,
        (cache.barn ??= sign('MUNICIPAL RAILWAY', '#283430', '#efd9aa', 712, 100)),
        -pitch,
        4.26,
        0.48,
        7.5,
        0.88,
      )
    }
  }
}
function buenaVista(p, mats, cache, w) {
  const house = { kind: 'victorian', variant: 2 }
  box(p, cream, 0, 4.7, -7.06, w, 13.6, 14)
  const corner = group(p, w / 2 + 0.03, 0, -7.06)
  corner.rotation.y = Math.PI / 2
  for (const wall of [p, corner]) {
    const span = wall === p ? w : 14
    for (const k of [-1, 1]) {
      bay(wall, mats, house, (k * span) / 4 - 0.85, 7.56, span * 0.5, 7.32, 0.39, 0.61)
      panel(wall, mats, { kind: 'brick' }, (k * span) / 4, 1.89, 0.01, span / 2, 3.94, 0, 0, 1, 0.14)
    }
    for (const k of [-1, 0, 1]) box(wall, 0xcebda0, k * (span * 0.5 - 0.16), 1.95, 0.27, 0.34, 4, 0.45)
    for (const [h, color] of [
      [3.55, 0xff3b19],
      [3.76, 0x219b94],
      [4, 0x746653],
      [11.3, 0x743c35],
    ])
      box(wall, color, 0, h, 0.46, span + 0.11, h >= 4 ? 0.23 : 0.095, 1)
  }
  const x = w * 0.43
  box(p, 0x403331, x, 4.39, 1.58, 0.29, 1.96, 2.57)
  for (const [i, word] of ['The', 'Buena', 'Vista'].entries()) {
    const mat = (cache[word] ??= sign(word, '#412521', '#ff613c', 448, 134, 0.91))
    for (const k of [-1, 1])
      plane(p, mat, x + k * 0.15, 5 - i * 0.61, 1.58, 2.5, 0.62).rotation.y = (k * Math.PI) / 2
  }
}
function park(p, mats, cache, w, g) {
  const n = Math.round(w / 5)
  for (let j = 0; j < n; j++) {
    const x = w * ((j + 0.5) / n - 0.5),
      y = g * x
    const terrace = group(p, x, y, 0)
    // Match the sloped sidewalk while the deeper planted beds stay level.
    box(terrace, mats.walk, 0, -0.26, -0.68, (w / n) * 1.025, 0.84, 1.67).rotation.z = Math.atan(g)
    box(terrace, 0xb1a389, 0, -1, -20.8, w / n + 0.01, 2.15, 38.6)
    box(terrace, 0x799041, 0, 0.14, -20.8, w / n + 0.01, 0.14, 38.6)
    box(terrace, 0xd6bc91, 0, 0.32, -6, w / n + 0.01, 0.11, 2.47)
    for (const h of [0.34, 1.11])
      box(terrace, iron, 0, h, 0, (w / n) * 1.04, 0.058, 0.068).rotation.z = Math.atan(g)
    for (let i = -2; i <= 2; i++) box(terrace, iron, i, 1 + i * g - 0.34, 0, 0.07, 1.14, 0.072)
    if (j === 0 || j === n - 1) {
      for (let i = 0; i < 4; i++)
        plane(terrace, mats.tree, 0, 5, -6 - i * 8, 13, 13).rotation.y = (j === 0 ? 1 : -1) * 1.12
    }
    if (j % 3 !== 1) {
      const h = 9 + Math.sin(j) * 3
      const z = -9 - (j % 4) * 4
      plane(terrace, mats.tree, 0, h * 0.5, z, h * 1.28, h)
      plane(terrace, mats.shade, 0, 0.23, z, 5, 6).rotation.x = -Math.PI / 2
    }
    const shrub = 1.3 + Math.cos(j * 7.7) * 0.6
    plane(terrace, mats.tree, 0, 0.3, -3, 6, shrub * 2)
    if (j % 2 === 0)
      panel(
        terrace,
        mats,
        { kind: ['stucco', 'modern', 'villa', 'victorian', 'shingle'][(j / 2) % 5], variant: 1 },
        0,
        3,
        -38,
        11,
        12 + (j % 3),
      )
    if (j % 4 === 1) {
      for (const h of [0.66, 1.06, 1.3])
        box(terrace, 0x825438, 0, h, h > 0.7 ? -5.1 : -4.91, 2.6, 0.14, h > 0.7 ? 0.13 : 0.54)
      for (const k of [-1, 1]) box(terrace, iron, k, 0.8, -5.02, 0.09, 1.08, 0.09)
    }
  }
  for (const x of [-w * 0.38, w * 0.38]) {
    box(p, 0x595143, x, x * g + 1.2, 0.1, 4.3, 1.95, 0.41)
    plane(
      p,
      (cache.park ??= sign('FRANCISCO PARK', '#324c40', '#fff0cd', 700, 130)),
      x,
      x * g + 1.65,
      0.32,
      4.14,
      0.82,
    )
  }
}

export function streetscape(lots, dir, lo, anchor, line, mats, cache) {
  for (const lot of lots) {
    const s = lo + lot.center
    // Distances along the line include the vertical rise. Project each
    // frontage onto the horizontal so adjacent walls meet on steep grades.
    const a = line.at(s - lot.width / 2),
      bEnd = line.at(s + lot.width / 2)
    const width = Math.hypot(bEnd.x - a.x, bEnd.z - a.z)
    const p = anchor(s, 4.72 + (lot.setback ?? 0))
    p.rotation.y -= (dir * Math.PI) / 2
    const slope = -dir * line.at(s).g
    if (lot.setback) {
      box(p, mats.walk, 0, -0.42, lot.setback / 2, lot.width, 0.945, lot.setback + 0.22).rotation.z =
        Math.atan(slope)
    }
    switch (lot.kind) {
      case 'fairmont':
        fairmont(p, mats, width, slope)
        break
      case 'club':
        pacificClub(p, mats, width)
        break
      case 'huntington':
        huntington(p, mats, width, slope)
        break
      case 'cathedral':
        cathedral(p, mats, width)
        break
      case 'francis':
        francis(p, mats, cache, width)
        break
      case 'barn':
        barn(p, mats, cache, width, slope)
        break
      case 'park':
        park(p, mats, cache, width, slope)
        break
      case 'cafe':
        buenaVista(p, mats, cache, width)
        break
      default:
        building(group(p), mats, cache, { ...lot, width }, slope)
    }
  }
}

// Huntington Park shares the Mason–Taylor block with the Pacific-Union
// Club. The cathedral faces east across Taylor towards the fountain.
function huntington(p, mats, w, g) {
  box(p, 0x667d37, 0, -1.92, -44, w, 4.06, 88)
  for (let i = -1; i <= 1; i++) plane(p, mats.districts, (i * w) / 3, 10, -87, w / 3, 21, 0, 0, 0.25, 1)
  for (const x of [-w * 0.4, 0, w * 0.4]) box(p, mats.walk, x, 0.132, -39, 3.17, 0.04, 78)
  for (const z of [-5, -38, -73]) box(p, mats.walk, 0, 0.16, z, w, 0.043, 3.17)
  for (const dir of [-1, 1])
    for (let j = 0; j < 8; j++) {
      tree(p, mats, dir * (w * 0.5 - 3), 0.1, -5 - j * 10, 8 + 2 * Math.cos(j))
      if (j % 2) tree(p, mats, dir * j * 4, 0.1, -6, 7.8)
    }
  const fountain = group(p, 0, 0, -38)
  cyl(fountain, cream, 0, 0.44, 0, 6.8, 0.59, 28)
  cyl(fountain, 0x60808d, 0, 0.75, 0, 6.42, 0.05, 28)
  for (const [y, r, h] of [
    [1.43, 1.45, 1.43],
    [2.2, 3.18, 0.28],
    [3.06, 0.69, 1.5],
    [3.91, 1.68, 0.2],
    [4.63, 0.29, 1.39],
  ])
    cyl(fountain, 0x627c6b, 0, y, 0, r, h, 16)
  for (let i = -6; i <= 6; i++) {
    const x = (i * w) / 13.4
    box(p, 0xbfb199, x, g * x * 0.5 - 0.47, -0.27, w / 13 + 0.03, 1.58 + Math.abs(g * x), 0.75)
    box(p, iron, x, g * x + 0.8, 0, 0.054, 1.46, 0.054)
  }
  box(p, iron, 0, 1.38, 0, w, 0.069, 0.069).rotation.z = Math.atan(g)
}
function cathedral(p, mats, w) {
  const stone = 0xb9ad9c
  box(p, mats.walk, 0, -2.52, -44, w, 5, 88)
  for (let j = -4; j <= 4; j++) plane(p, mats.districts, (j * w) / 9, 10, -83, w / 9, 22, 0, 0, 0.25, 1)
  const church = group(p, 0, 0, -21)
  church.rotation.y = Math.PI / 2
  const z = w / 2 - 8
  box(church, stone, 0, 10, z - 40, 28, 26, 79)
  for (const k of [-1, 1]) {
    const tower = group(church, 14 * k, 0, z)
    box(tower, stone, 0, 17, -4, 9.5, 38, 10)
    for (const y of [9, 21, 34.4, 36]) box(tower, 0xdbcdb2, 0, y, -4, 10.5, 0.51, 11.6)
    for (const i of [-1, 1]) {
      box(tower, stone, 4.5 * i, 18, 1, 1.47, 40, 1.84)
      cyl(tower, stone, 4.5 * i, 39.8, 1, 1.26, 4.63, 4, 0.07)
    }
    for (let j = -1; j <= 1; j++) {
      box(tower, iron, j * 2.04, 28, 1.031, 1.47, 8, 0.12)
      for (let s = 0; s < 9; s++) box(tower, stone, j * 2.04, 24 + s, 1.16, 1.51, 0.137, 0.18)
    }
    for (let j = 0; j < 8; j++) {
      const side = group(church, 14.1 * k, 0, z - 13 - 8 * j)
      side.rotation.y = (k * Math.PI) / 2
      box(side, 0x4c5050, 0, 12, 0, 3.47, 14, 0.53)
      for (let i = -1; i <= 1; i++) box(side, stone, i * 0.91, 12, 0.32, 0.15, 14, 0.22)
      box(side, stone, 3, 10, 0, 1.35, 26, 3.56)
      cyl(side, stone, 3, 24, 0, 1.2, 3.6, 4, 0.05)
    }
  }
  for (let i = 0; i < 17; i++) box(church, stone, 0, i * 0.17 - 1, z + 8 - i * 0.46, 29, 2, 0.47)
  for (const k of [-1, 1]) {
    box(church, 0x696665, k * 10.16, 1.7, z + 4.5, 0.103, 0.099, 8.45).rotation.x = 0.34
    for (let i = 0; i < 5; i++)
      box(church, 0x696665, k * 10.16, 2.28 - i * 0.684, z + 0.5 + i * 2, 0.08, 1.41, 0.08)
  }
  cyl(church, 0x354149, 0, 16, z, 5.56, 1.28, 48).rotation.x = Math.PI / 2
  for (let i = 0; i < 12; i++) {
    const ribs = group(church, 0, 16, z + 0.7)
    ribs.rotation.z = (i * Math.PI) / 6
    box(ribs, stone, 0, 2.71, 0, 0.22, 5.48, 0.22)
    mesh(ribs, new T.TorusGeometry(1.02, 0.15, 5, 18), stone, 0, 4.06, 0)
  }
  for (let i = -1; i <= 1; i++) box(church, 0x533928, 5 * i, 5.3, z, 3.8, 6, 1.37)
  for (let i = 0; i < 16; i++) box(church, stone, 0, 23.22 + i * 0.56, z - 37, 28 - 1.72 * i, 0.59, 74)
}

function pacificClub(p, mats, w) {
  box(p, 0x688442, 0, -1.8, -44, w, 4, 88)
  const wall = group(p, 0, 0, -11)
  box(wall, 0x855038, 0, 8, -18, w * 0.84, 17, 36)
  for (let j = -2; j <= 2; j++) {
    const x = j * w * 0.166
    plane(wall, mats.shop, x, 8.52, 0.06, w * 0.167, 17.4, 0, 0, 0.333, 1)
    box(wall, 0x493d34, x, 17.51, -18, w * 0.168, 1, 37)
    for (const y of [5, 12.7, 16.74]) box(wall, 0xb39472, x, y, 0.24, w * 0.168, 0.31, 0.53)
  }
  for (const side of [-1, 1]) {
    const x = side * w * 0.336
    cyl(wall, 0x8c553f, x, 7.89, 0, w * 0.084, 16.74, 12)
    for (const y of [5, 12.7, 16.31]) cyl(wall, 0xc49a76, x, y, 0, w * 0.092, 0.3, 12)
    cyl(wall, 0x604735, x, 18.45, 0, w * 0.09, 4.19, 12, 0.36)
    tree(p, mats, x, 0, -5, 8)
  }
}

function fairmont(p, mats, w, g) {
  const width = w / 9
  box(p, 0xdccab7, 0, 14, -23.23, w, 42, 46)
  for (let i = -4; i <= 4; i++) {
    const x = i * width
    const bay = group(p, x, 0, i === 0 || Math.abs(i) > 2 ? 1 : 0.02)
    const base = g * x
    panel(bay, mats, { kind: 'stone' }, 0, (base + 7) / 2, 0, width, 7 - base, 0, 0, 1, 0.25)
    for (let j = 0; j < 2; j++)
      panel(bay, mats, { kind: 'hotel' }, 0, 13.9 + 13.79 * j, 0, width, 13.8, 0, 0.305, 1, 0.688)
    for (const y of [7.2, 9.2, 29.4, 33.6, 34.8]) box(bay, cream, 0, y, -0.32, width, 0.47, 2.32)
    for (const k of [-1, 1])
      cyl(bay, cream, k * width * 0.42, 4.47 + base / 2, 0.17, 0.39, 9.06 - base, 10)
    if (i % 2 === 0) tree(p, mats, x, base, -0.1, 6)
  }
  for (const dir of [-1, 1]) {
    const wall = group(p, dir * (w / 2 + 0.01), 0, -22.9)
    wall.rotation.y = (dir * Math.PI) / 2
    for (let i = -2; i <= 2; i++)
      for (let j = 0; j < 2; j++)
        panel(wall, mats, { kind: 'hotel' }, 9.17 * i, 8.89 + j * 17.21, 0, 9.18, 17.27)
  }
}
