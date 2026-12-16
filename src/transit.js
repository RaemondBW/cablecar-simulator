import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { group, mesh, box, cyl, plane, sign, batch } from './mesh.js'

const dark = 0x171d24,
  red = 0xc1212d,
  silver = 0xbfc5c7,
  chrome = 0xe0e5e6
function shell(p, m, x, y, z, w, h, l, r) {
  return mesh(p, new RoundedBoxGeometry(w, h, l, 1, r), m, x, y, z)
}
function panel(w, h, draw) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d'))
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return new T.MeshBasicMaterial({ map })
}

// Rows of seats, grab poles and sky reflected in the tinted glass.
function windows() {
  return panel(1024, 160, (c) => {
    const grad = c.createLinearGradient(0, 0, 0, 160)
    for (const [t, col] of [
      [0, '#1f2b36'],
      [0.24, '#577284'],
      [0.58, '#38505d'],
      [1, '#182732'],
    ])
      grad.addColorStop(t, col)
    c.fillStyle = grad
    c.fillRect(0, 0, 1024, 160)
    for (let j = 0; j < 16; j++) {
      c.fillStyle = '#172631'
      c.fillRect(j * 64, 104, 47, 56)
      if (j % 3 !== 0) {
        c.beginPath()
        c.arc(j * 64 + 25, 84 + (j % 5) * 4, 13, 0, Math.PI * 2)
        c.fill()
        c.fillRect(j * 64 + 10, 97 + (j % 5) * 4, 31, 42)
      }
      if (j % 3 === 0) {
        c.fillStyle = '#bca15a'
        c.fillRect(j * 64 + 4, 10, 3, 134)
      }
      c.fillStyle = 'rgba(199,226,239,.08)'
      c.fillRect(j * 64, 0, 13 + (j % 5) * 9, 86 + (j % 4) * 14)
    }
    c.fillStyle = '#d6d9c9'
    c.fillRect(0, 11, 1024, 3)
  })
}
function muniMark() {
  return panel(440, 120, (c) => {
    c.fillStyle = '#bd1626'
    c.fillRect(0, 0, 440, 120)
    c.font = 'italic 900 108px Arial'
    c.fillStyle = 'white'
    c.textAlign = 'center'
    c.fillText('MUNI', 220, 100, 405)
  })
}
function wheel(parent, x, r, z, width) {
  const hub = group(parent, x, r, z)
  const disc = (m, dx, radius, depth) =>
    (cyl(hub, m, dx, 0, 0, radius, depth, 24).rotation.z = Math.PI / 2)
  disc(0x151619, 0, r, width)
  for (const s of x ? [Math.sign(x)] : [-1, 1]) {
    const edge = s * width * 0.5
    disc(silver, edge, r * 0.67, 0.023)
    disc(0x484c50, edge + s * 0.014, r * 0.55, 0.019)
    disc(chrome, edge + s * 0.03, r * 0.32, 0.042)
    for (let j = 0; j < 8; j++) {
      const a = (j * Math.PI) / 4
      box(
        hub,
        silver,
        edge + s * 0.027,
        Math.cos(a) * r * 0.44,
        Math.sin(a) * r * 0.44,
        0.024,
        r * 0.32,
        0.043,
      ).rotation.x = a
    }
  }
  return batch(hub)
}

// Local -Z is forward. The wheel groups keep their own pivots through batching.
export function muniBus(parent, mats, destination) {
  const body = group(parent)
  const board = (mats[destination] ??= sign(destination, '#100e09', '#ffb236', 768, 96, 0.81))
  const mark = (mats.muni ??= muniMark())
  const glass = (mats.busWindows ??= windows())
  const fleet = (mats.fleet ??= sign('  8746  ', '#c9cdcf', '#20262d', 252, 94, 0.7))
  shell(body, silver, 0, 1.83, 0, 2.52, 2.64, 12.16, 0.18)
  box(body, dark, 0, 0.48, 0, 2.14, 0.37, 11.54)
  shell(body, 0xf5f4ea, 0, 3.13, 0.06, 2.49, 0.26, 11.92, 0.12)
  shell(body, 0x9da6ad, 0, 3.38, 1.17, 1.92, 0.32, 7.96, 0.12)
  for (const z of [-2.38, 0.73, 3.88]) box(body, 0xe4e9ec, 0, 3.546, z, 1.8, 0.046, 1.2)
  for (const s of [-1, 1]) {
    // Split the skirts around each wheel and inset the black window band.
    for (const [z, l] of [
      [-5.05, 1.77],
      [-0.08, 6.02],
      [4.99, 1.88],
    ]) {
      box(body, silver, 1.16 * s, 0.58, z, 0.215, 0.65, l)
      box(body, 0x363b3e, 1.17 * s, 0.266, z, 0.201, 0.085, l)
    }
    for (const z of [-3.63, 3.51]) {
      cyl(body, dark, s * 1.24, 0.49, z, 0.594, 0.098, 24).rotation.z = Math.PI / 2
      box(body, dark, 1.21 * s, 0.31, z + 0.55, 0.19, 0.36, 0.055)
    }
    box(body, dark, 1.245 * s, 2.14, 0, 0.068, 1.54, 11.94)
    const sidePanel = (mat, x, y, z, w, h) =>
      (plane(body, mat, s * x, y, z, w, h).rotation.y = (s * Math.PI) / 2)
    sidePanel(glass, 1.286, 2.125, 0, 11.88, 1.25)
    box(body, red, 1.269 * s, 1.257, 0, 0.035, 0.317, 12.01)
    box(body, red, 1.26 * s, 3.007, 0, 0.029, 0.154, 11.89)
    for (let i = 0; i <= 9; i++) box(body, dark, s * 1.29, 2.12, -5.93 + i * 1.315, 0.044, 1.38, 0.074)
    for (const y of [1.5, 2.55, 2.76]) box(body, dark, s * 1.295, y, 0, 0.031, 0.036, 11.91)
    for (let j = 0; j < 6; j++) box(body, 0x424b50, s * 1.283, 0.51 + j * 0.08, 5.09, 0.021, 0.046, 1.37)
    for (const z of [-5.85, -2.7, 2.62, 5.84])
      box(body, 0xffad38, s * 1.31, 1.076, z, 0.036, 0.062, 0.133)
    sidePanel(mark, 1.31, 1.256, -1.73, 1.143, 0.306)
    sidePanel(fleet, 1.292, 0.895, -2.48, 0.79, 0.281)
    sidePanel(board, 1.321, 2.426, -2.03, 2.68, 0.41)
    if (s > 0)
      for (const z of [-5, 0.87]) {
        box(body, dark, 1.31, 1.46, z, 0.07, 2.42, 1.45)
        for (const k of [-1, 1]) {
          box(body, 0x37454b, 1.351, 1.57, z + k * 0.337, 0.03, 2.071, 0.565)
          box(body, 0xdeb445, 1.373, 1.51, z + k * 0.142, 0.017, 1.83, 0.029)
          box(body, 0x131c1f, 1.369, 1.32, z + k * 0.337, 0.02, 0.075, 0.58)
        }
        box(body, 0xf2c353, 1.356, 0.34, z, 0.016, 0.053, 1.39)
      }
    box(body, dark, s * 1.335, 2.624, -5.866, 0.52, 0.052, 0.043)
    shell(body, 0x242830, s * 1.557, 2.403, -5.858, 0.165, 0.468, 0.237, 0.062)
    box(body, 0x34373c, 0, 0.45, s * 6.039, 2.546, 0.256, 0.194)
    box(body, red, 0, 1.263, s * 6.081, 2.477, 0.278, 0.038)
    for (const x of [-1.087, -0.754, 0, 0.754, 1.087])
      box(body, s < 0 ? 0xffb031 : 0xff3237, x, 3.071, s * 6.041, 0.109, 0.064, 0.098)
  }
  shell(body, dark, 0, 2.137, -6.072, 2.422, 1.636, 0.12, 0.058)
  plane(body, board, 0, 2.723, -6.146, 2.215, 0.318).rotation.y = Math.PI
  box(body, 0x344958, 0, 1.923, -6.136, 2.29, 1.133, 0.023)
  box(body, dark, 0, 1.923, -6.158, 0.051, 1.169, 0.026)
  for (const s of [-1, 1]) {
    box(body, 0x121820, s * 0.53, 1.609, -6.169, 0.031, 0.77, 0.023).rotation.z = 0.66
    box(body, dark, s * 0.966, 0.834, -6.09, 0.486, 0.283, 0.034)
    box(body, 0xffffe6, s * 0.966, 0.847, -6.119, 0.379, 0.123, 0.03)
    for (const y of [0.695, 0.975, 1.31])
      cyl(body, 0xd7282b, s * 1.031, y, 6.115, 0.086, 0.045, 12).rotation.x = Math.PI / 2
    box(body, dark, s * 0.59, 0.928, -6.196, 0.033, 0.49, 0.046)
  }
  for (const y of [0.69, 1.17]) box(body, dark, 0, y, -6.196, 1.46, 0.033, 0.046)
  plane(body, mark, 0, 1.26, -6.122, 0.89, 0.24).rotation.y = Math.PI
  plane(body, mark, 0, 1.266, 6.127, 1.008, 0.266)
  plane(body, board, 0, 2.636, 6.118, 1.87, 0.261)
  for (let j = 0; j < 9; j++) box(body, 0x34383b, 0, 1.575 + 0.093 * j, 6.09, 2.011, 0.058, 0.046)
  batch(body)
  const hubs = []
  for (const s of [-1, 1])
    for (const z of [-3.63, 3.51]) hubs.push(wheel(parent, s * 1.138, 0.5, z, 0.354))
  return (travel) => {
    for (const h of hubs) h.rotation.x = -travel / 0.5
  }
}

function bagMark() {
  return panel(512, 236, (c) => {
    c.fillStyle = '#e82619'
    c.fillRect(0, 0, 512, 236)
    c.fillStyle = 'white'
    c.beginPath()
    c.moveTo(120, 42)
    c.lineTo(305, 42)
    c.bezierCurveTo(408, 42, 397, 147, 305, 147)
    c.lineTo(223, 147)
    c.lineTo(186, 108)
    c.lineTo(304, 108)
    c.bezierCurveTo(339, 108, 339, 79, 306, 79)
    c.lineTo(156, 79)
    c.fill()
    c.font = 'bold 54px Arial'
    c.textAlign = 'center'
    c.fillText('DOORDASH', 256, 210, 460)
  })
}
function link(p, m, from, to, r) {
  const a = new T.Vector3(...from),
    b = new T.Vector3(...to)
  const mid = a.clone().lerp(b, 0.5)
  const bar = cyl(p, m, mid.x, mid.y, mid.z, r, a.distanceTo(b), 10, 0.83)
  bar.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.sub(a).normalize())
}
function oval(p, m, x, y, z, w, h, d) {
  const o = mesh(p, new T.SphereGeometry(1, 14, 10), m, x, y, z)
  o.scale.set(w, h, d)
  return o
}

export function courier(parent, mats) {
  const bike = group(parent),
    body = group(bike)
  const jacket = 0x293744,
    jeans = 0x213043,
    ruby = 0xe42617
  const badge = (mats.delivery ??= bagMark())
  shell(body, dark, 0, 0.284, 0.03, 0.435, 0.128, 1.27, 0.052)
  shell(body, ruby, 0, 0.494, 0.298, 0.493, 0.389, 0.957, 0.132)
  shell(body, dark, 0, 0.713, 0.292, 0.456, 0.138, 0.847, 0.066)
  shell(body, 0x37454c, 0, 0.264, 0.397, 0.302, 0.287, 0.68, 0.1)
  shell(body, 0x1d242b, 0.193, 0.247, 0.502, 0.132, 0.141, 0.614, 0.061)
  shell(body, ruby, 0, 0.604, -0.436, 0.479, 0.641, 0.203, 0.092).rotation.x = 0.218
  oval(body, ruby, 0, 0.436, -0.63, 0.118, 0.094, 0.275)
  shell(body, dark, 0, 0.934, -0.405, 0.463, 0.214, 0.224, 0.082)
  oval(body, 0xfff8d4, 0, 0.948, -0.514, 0.149, 0.075, 0.038)
  box(body, dark, 0, 1, -0.427, 0.761, 0.046, 0.052)
  box(body, 0xe1e0d8, 0, 0.465, 0.805, 0.197, 0.122, 0.025)
  // A seated rider leans over the bars, knees bent onto the footboard.
  oval(body, jeans, 0, 0.851, 0.091, 0.229, 0.151, 0.216)
  oval(body, jacket, 0, 1.135, 0.021, 0.254, 0.381, 0.185).rotation.x = -0.176
  cyl(body, 0x242730, 0, 1.464, -0.024, 0.103, 0.199)
  oval(body, 0x101922, 0, 1.619, -0.082, 0.18, 0.195, 0.203)
  oval(body, 0xebedec, 0, 1.676, -0.061, 0.185, 0.16, 0.196)
  oval(body, 0x203440, 0, 1.619, -0.196, 0.17, 0.096, 0.121)
  box(body, red, 0, 1.69, 0.135, 0.166, 0.039, 0.012)
  for (const s of [-1, 1]) {
    const knee = [s * 0.219, 0.669, -0.257],
      elbow = [s * 0.315, 1.088, -0.118]
    link(body, jeans, [s * 0.137, 0.858, 0.112], knee, 0.109)
    link(body, jeans, knee, [s * 0.17, 0.373, -0.155], 0.085)
    oval(body, jeans, ...knee, 0.093, 0.087, 0.094)
    shell(body, dark, s * 0.17, 0.375, -0.214, 0.127, 0.102, 0.237, 0.043)
    link(body, jacket, [s * 0.165, 1.348, -0.018], elbow, 0.086)
    link(body, jacket, elbow, [s * 0.316, 1.015, -0.423], 0.071)
    oval(body, jacket, ...elbow, 0.075, 0.073, 0.078)
    oval(body, dark, s * 0.311, 1.02, -0.416, 0.065, 0.064, 0.071)
    link(body, dark, [s * 0.242, 1, -0.433], [s * 0.39, 1.21, -0.451], 0.012)
    oval(body, 0x687a87, s * 0.394, 1.218, -0.452, 0.087, 0.053, 0.023)
    link(body, chrome, [s * 0.086, 0.248, -0.64], [s * 0.086, 0.731, -0.477], 0.022)
  }
  shell(body, ruby, 0, 1.133, 0.384, 0.571, 0.597, 0.424, 0.048)
  shell(body, 0xfc3925, 0, 1.425, 0.386, 0.603, 0.077, 0.469, 0.036)
  for (const y of [0.906, 1.371]) box(body, dark, 0, y, 0.386, 0.581, 0.027, 0.442)
  plane(body, badge, 0, 1.157, 0.599, 0.526, 0.283)
  for (const side of [-1, 1])
    plane(body, badge, side * 0.289, 1.15, 0.38, 0.374, 0.22).rotation.y = (side * Math.PI) / 2
  batch(body)
  const front = wheel(bike, 0, 0.237, -0.64, 0.129),
    rear = wheel(bike, 0, 0.237, 0.607, 0.132)
  const stop = box(bike, mats.red, 0, 0.645, 0.765, 0.295, 0.086, 0.055)
  const blinker = box(bike, mats.amber, -0.206, 0.64, 0.774, 0.11, 0.075, 0.046)
  return (car, blink) => {
    bike.rotation.z = car.lean || 0
    front.rotation.x = rear.rotation.x = -car.travel / 0.237
    stop.material = car.braking ? mats.red : mats.tail
    blinker.visible = blink && !!car.indicator
    blinker.position.x = car.indicator * 0.205
  }
}
