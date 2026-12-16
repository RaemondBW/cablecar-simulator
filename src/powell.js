// At Powell & Market local +Z runs up Powell and +X is west. The deck centre is
// the origin, with the approach block beginning at z = deckDistance.
import * as T from 'three'
import { group, plane, box, cyl, mesh, sign, batch } from './mesh.js'
import { deckDistance } from './track.js'

const iron = 0x474344,
  bronze = 0x79604b,
  stone = 0xdecfb5,
  dark = 0x35302d
const radius = 4.55
function surface(timber = false) {
  const c = document.createElement('canvas')
  c.width = c.height = 512
  const ctx = c.getContext('2d')
  let seed = 53
  function rand() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  ctx.fillStyle = timber ? '#392e27' : '#80675b'
  ctx.fillRect(0, 0, 512, 512)
  const rows = timber ? 12 : 24
  const h = 512 / rows
  for (let j = 0; j < rows; j++) {
    const y = j * h
    for (let i = 0; i < (timber ? 1 : 12); i++) {
      const w = timber ? 512 : 512 / 12
      const x = timber ? 0 : (i + 0.5 * (j % 2)) * w
      const shade = rand() * 29
      const base = timber ? [100, 85, 72] : [149, 86, 66]
      const color = 'rgb(' + base.map((v) => v + shade).join(',') + ')'
      for (const dx of [0, -512]) {
        ctx.fillStyle = color
        ctx.fillRect(x + dx, y, w - 0.95, h - 1.35)
        ctx.fillStyle = 'rgba(255,239,202,.38)'
        ctx.fillRect(x + dx, y, w - 0.95, 1)
        ctx.fillStyle = 'rgba(38,22,14,.37)'
        ctx.fillRect(x + dx, y + h - 2.4, w - 0.95, 1)
        if (x + w <= 512) break
      }
    }
    if (timber)
      for (let i = 0; i < 155; i++) {
        ctx.fillStyle = i % 2 ? 'rgba(36,21,14,.13)' : 'rgba(245,221,184,.13)'
        ctx.fillRect(rand() * 512, y + rand() * h, rand() * 170, 0.35 + rand())
      }
  }
  const image = ctx.getImageData(0, 0, 512, 512)
  for (let i = 0; i < image.data.length; i += 4) {
    const d = rand() * 30 - 15
    for (let k = 0; k < 3; k++) image.data[i + k] += d
  }
  ctx.putImageData(image, 0, 0)
  const map = new T.CanvasTexture(c)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  return new T.MeshStandardMaterial({ map, roughness: 0.88 })
}
export function paving(mats) {
  mats.brick ??= surface()
  mats.paver ??= new T.MeshStandardMaterial({ map: mats.brick.map, color: 0xcae8f6 })
}
export function ground(p, mat, x, z, w, d, y = 0, repeat = 3.15) {
  const face = plane(p, mat, x, y, z, w, d, 0, 0, w / repeat, d / repeat)
  face.rotation.x = -Math.PI / 2
  face.castShadow = false
}
export function ring(p, mat, r1, r2, y) {
  const disc = mesh(p, new T.RingGeometry(r1, r2, 128), mat, 0, y, 0)
  disc.rotation.x = -Math.PI / 2
  return disc
}
function rope(p, a, b) {
  const [x, z] = a,
    [xx, zz] = b
  const curve = new T.QuadraticBezierCurve3(
    new T.Vector3(x, 0.79, z),
    new T.Vector3((x + xx) / 2, 0.34, (z + zz) / 2),
    new T.Vector3(xx, 0.79, zz),
  )
  mesh(p, new T.TubeGeometry(curve, 8, 0.027, 5), iron)
}
function bollard(p, x, z) {
  cyl(p, 0x5e5956, x, 0.52, z, 0.126, 1.04, 10, 0.95)
  cyl(p, 0x837d72, x, 1.05, z, 0.121, 0.035, 10)
}
export function crowd(p, mats, x, z, i, yaw) {
  const bounds = [
    [0, 0.216],
    [0.23, 0.497],
    [0.519, 0.73],
    [0.741, 0.997],
  ]
  const [u, v] = bounds[(i * 3 + 1 + Math.floor(i / 4)) % 4]
  const h = 1.83 + 0.13 * Math.sin(8 * i)
  const pair = plane(p, mats.people, x, h * 0.49, z, (v - u) * h * 2.38, h, u, 0.07, v - u, 0.79)
  const tint = new T.Color([0xffffff, 0xecc9ad, 0x9cc7e4, 0xf6d4d0, 0xabcab4, 0xd3c3e8][i % 6])
  const colors = pair.geometry.attributes.color
  for (let n = 0; n < colors.count; n++) colors.setXYZ(n, tint.r, tint.g, tint.b)
  pair.rotation.y = yaw * 0.56
  if (i % 3 === 0) pair.scale.x = -1
  plane(p, mats.shade, x, 0.042, z, 1.63, 0.66).rotation.x = -Math.PI / 2
}

function kiosk(p, mats) {
  const hut = group(p, 8.32, -0.01, -3.4)
  hut.rotation.y = -0.86
  box(hut, bronze, 0, 1.45, 0, 2.67, 2.9, 2.4)
  for (const k of [0, 1, -1, 2]) {
    const wall = group(hut)
    wall.rotation.y = (k * Math.PI) / 2
    const z = k % 2 ? 1.35 : 1.21,
      w = k % 2 ? 2.36 : 2.62
    box(wall, 0x374349, 0, 1.67, z, w - 0.24, 1.36, 0.09)
    for (const side of [-1, 1]) box(wall, 0xb0a48e, side * w * 0.25, 1.72, z + 0.07, 0.036, 1.27, 0.06)
    box(wall, iron, 0, 1.02, z + 0.12, w - 0.12, 0.075, 0.42)
    plane(
      wall,
      (mats.ticket ??= sign('muni  ticket sales', '#503b2c', '#fff7df', 512, 86, 0.66)),
      0,
      2.62,
      z + 0.06,
      w,
      0.4,
    )
    plane(
      wall,
      (mats.ticketLine ??= sign('Powell & Market', '#4c3931', '#ecd5a1')),
      0,
      0.57,
      z + 0.02,
      w - 0.16,
      0.47,
    )
  }
  box(hut, dark, 0, 2.94, 0, 3.22, 0.14, 2.93)
  for (const s of [-1, 1])
    box(hut, 0x584738, s * 0.65, 3.16, 0, 1.51, 0.115, 2.74).rotation.z = -s * 0.22
}

function departmentStore(p, mats) {
  // The monumental arched entrance and window bays across diagonal Market.
  const facade = group(p, -14, 0, -18)
  const width = 7.6
  box(facade, 0xd4c7af, 0, 12, -6.2, 9 * width, 25, 12)
  for (let i = -4; i <= 4; i++) {
    const bay = group(facade, i * width, 0, 0)
    plane(bay, mats.districts, 0, 2.55, 0.02, width, 5.1, 0.752, 0.01, 0.244, 0.297)
    box(bay, 0x394548, 0, 12, -0.06, 6.36, 12, 0.26)
    for (const side of [-1, 1]) {
      box(bay, stone, side * 3.51, 12, 0.21, 0.86, 15, 0.84)
      box(bay, 0xc0ae93, side * 3.51, 18.76, 0.31, 1.35, 0.66, 1.15)
    }
    if (i === 0) {
      box(bay, 0xa8967c, 0, 11, 0.08, 6.4, 11, 0.24)
      mesh(bay, new T.TorusGeometry(2.87, 0.25, 8, 40), stone, 0, 12, 0.48)
      cyl(bay, 0x806c50, 0, 12, 0.43, 2.54, 0.32, 48).rotation.x = Math.PI / 2
      for (let k = 0; k < 24; k++) {
        const spoke = group(bay, 0, 12, 0.67)
        spoke.rotation.z = (k * Math.PI) / 12
        box(spoke, 0xe0c594, 0, 1.8, 0, 0.17, 1.3, 0.1)
      }
      cyl(bay, 0xb4c5bd, 0, 12, 0.73, 1.18, 0.08, 40).rotation.x = Math.PI / 2
    } else {
      for (let j = -2; j <= 2; j++) box(bay, stone, j * 1.22, 12, 0.16, 0.135, 12, 0.24)
      for (let j = 0; j <= 4; j++) box(bay, stone, 0, 6 + j * 3, 0.16, 6.3, 0.21, 0.3)
    }
    for (const y of [5.4, 18.25, 19.6, 21.6, 22.3, 24.2])
      box(bay, y === 22.3 ? 0xad936e : stone, 0, y, 0.23, width, 0.43, 1.04)
  }
  for (const side of [-1, 1])
    for (let j = 0; j < 5; j++) {
      const x = side * (41 + 14 * j)
      plane(facade, mats.shop, x, 14, 0, 14, 28, (j % 3) / 3, 0, 1 / 3, 1)
    }
  for (let j = -2; j <= 2; j++) {
    const x = j * 7.8
    cyl(facade, iron, x, 7.65, 5, 0.092, 15.3, 10)
    box(facade, iron, x, 15.4, 5, 1.36, 0.25, 0.35)
    for (const k of [-1, 1])
      box(facade, 0x695d50, x + k * 0.48, 15.51, 5, 0.44, 0.45, 0.5).rotation.x = -0.4
    const banner = plane(
      facade,
      (mats.banner ??= sign('SAN FRANCISCO', '#782136', '#ffead0', 896, 128)),
      x + 0.87,
      10.9,
      5,
      7.54,
      1.48,
    )
    banner.rotation.z = -Math.PI / 2
  }
}

function market(p, mats) {
  const street = group(p, 0, -0.035, -30)
  street.rotation.y = -0.64
  ground(street, mats.brick, 0, 20, 170, 30, -0.06, 3.15)
  for (const k of [-1, 1])
    ground(
      street,
      (mats.transitLane ??= new T.MeshStandardMaterial({ map: mats.road.map, color: 0xbd5349 })),
      0,
      k * 5.41,
      158,
      3.41,
      0.022,
      6,
    )
  ground(street, mats.road, 0, 0, 170, 21, 0.014, 7)
  ground(street, mats.walk, 0, -15, 170, 9, 0, 5)
  for (const s of [-1, 1]) {
    for (const dz of [-0.72, 0.72]) {
      box(street, iron, 0, 0.029, s * 1.8 + dz, 161, 0.022, 0.16)
      box(street, mats.rail, 0, 0.04, s * 1.8 + dz, 161, 0.015, 0.063)
    }
    box(street, iron, 0, 6.3, s * 1.8, 168, 0.024, 0.023)
    for (let j = -3; j <= 3; j++) {
      const x = j * 18
      cyl(street, iron, x, 4.7, s * 11.3, 0.113, 9.4, 10, 0.71)
      box(street, iron, x, 6.52, 0, 0.028, 0.027, 23)
      box(street, iron, x, 7.37, s * 10.15, 0.063, 0.096, 2.38)
      box(street, 0x6c685c, x, 7.34, s * 9.24, 0.35, 0.19, 0.73)
      plane(street, mats.tree, x + 2, 4.6, s * 13.4, 8, 9.35)
    }
  }
  for (let j = -7; j <= 7; j++) box(street, 0xdfd9cc, 13 + j * 0.77, 0.04, 0, 0.36, 0.012, 19.8)
  departmentStore(street, mats)
}

// Rounded granite shopfront on the east and the hotel storefront on the west.
function corner(p, mats, side) {
  const wall = group(p, side * 11.7, 0, side < 0 ? 8 : 5)
  wall.rotation.y = (-side * Math.PI) / 2
  const count = side < 0 ? 2 : 3
  for (let j = 0; j < count; j++) {
    const x = side * j * 9
    box(wall, 0xa29385, x, 13, -5.06, 9, 27, 10)
    plane(wall, mats.districts, x, 13.5, 0, 9, 27, side < 0 ? 0.751 : 0.003, 0.001, 0.245, 0.998)
    for (const h of [4.8, 8.3, 24.8, 27]) box(wall, stone, x, h, 0.18, 9, 0.32, 0.68)
    if (side > 0) {
      box(wall, 0x861920, x, 4, 0.89, 8.46, 0.18, 1.89).rotation.x = 0.29
      box(wall, 0x851e27, x, 3.64, 1.8, 8.48, 0.37, 0.12)
    }
  }
  if (side < 0) {
    const corner = group(wall, -13.5, 0, -3.15)
    for (let i = 0; i < 7; i++) {
      const arc = group(corner)
      arc.rotation.y = (-(i + 0.5) * Math.PI) / 14
      plane(arc, mats.districts, 0, 13.5, 3.15, 0.73, 27, 0.751 + (i % 3) * 0.08, 0, 0.079, 1)
      for (const h of [4.8, 8.3, 24.8, 27]) box(arc, stone, 0, h, 3.26, 0.79, 0.32, 0.44)
    }
  }
}

export function powellPlaza(p, mats) {
  ground(p, mats.brick, 0, -1.5, 40, 25, -0.012)
  ground(p, mats.brick, 9, -15.1, 19, 8, -0.015)
  ground(p, mats.paver, 0, 0.5, 6.46, 21, 0)
  // Concentric brick courses around the stationary steel rim.
  const apron = ring(p, mats.brick, radius + 0.1, 6.19, 0.009)
  const uv = apron.geometry.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, ((i % 129) * 11) / 128, Math.floor(i / 129) * 0.47)
  for (const side of [-1, 1]) {
    corner(p, mats, side)
    let prev
    for (let i = 0; i <= 10; i++) {
      const angle = 0.49 + i * 0.224
      const point = [side * 6.52 * Math.sin(angle), 6.52 * Math.cos(angle)]
      bollard(p, ...point)
      if (prev) rope(p, prev, point)
      prev = point
      if (i % 2 === 1 && !(side === 1 && i === 7))
        crowd(
          p,
          mats,
          point[0] * 1.19,
          point[1] * 1.19,
          Math.floor(i / 2) + (side > 0 ? 1 : 0),
          -side * angle * 0.51,
        )
    }
    for (let i = 0; i < 4; i++) {
      const a = 0.55 + i * 0.58
      if (side > 0 && i === 3) continue
      crowd(p, mats, side * 8.91 * Math.sin(a), 8.91 * Math.cos(a), i + 10, side * 0.45)
    }
    for (let i = 0; i < 3; i++) {
      const z = 6.64 + i * 1.45
      bollard(p, side * 3.23, z)
      rope(p, [side * 3.23, z], [side * 3.23, z + 1.45])
      crowd(p, mats, side * (4.08 + 0.36 * (i % 2)), z, i + (side < 0 ? 2 : 0), -side * 0.69)
    }
  }
  market(p, mats)
  kiosk(p, mats)
  // Axiom marquee on the west and a rounded stone corner on the east.
  const hotel = group(p, 10.78, 8.42, 6.21)
  box(hotel, 0x262322, 0, 0, 0, 1.03, 6.12, 0.3)
  for (const k of [-1, 1]) {
    const face = plane(
      hotel,
      (mats.axiom ??= sign('A X I O M', '#262322', '#f9efdf', 512, 96)),
      0,
      0,
      k * 0.16,
      5.68,
      0.91,
    )
    face.rotation.set(0, k > 0 ? 0 : Math.PI, -Math.PI / 2, 'YXZ')
  }
  for (const side of [-1, 1]) {
    const cone = group(p, side * 2.31, 0, 6.46)
    box(cone, dark, 0, 0.03, 0, 0.44, 0.049, 0.44)
    cyl(cone, 0xe45427, 0, 0.36, 0, 0.194, 0.64, 12, 0.17)
    cyl(cone, 0xf3efdd, 0, 0.42, 0, 0.108, 0.125, 12, 0.73)
  }
}

export function boardingLine(anchor, side, end, mats) {
  for (let s = 0; s < end - 2; s += 2) {
    const rail = anchor(s, side * 3.23)
    bollard(rail, 0, 0)
    if (s < end - 4) rope(rail, [0, 0], [0, -2])
    const i = s / 2
    if (s < 28 && (side === 1 ? i % 4 !== 1 : i % 3 === 1)) {
      const line = anchor(s, side * (4.15 + 0.39 * Math.sin(i * 5)))
      line.rotation.x = 0
      crowd(line, mats, 0, 0, i + (side === 1 ? 1 : 2), -side * (0.62 + 0.42 * Math.sin(i * 9)))
    }
  }
  for (let s = 17; s < end - 5; s += 10) {
    const tree = anchor(s, side * 6.74)
    tree.rotation.x = 0
    cyl(tree, 0x4b382b, 0, 1.41, 0, 0.197, 2.82, 9, 0.78)
    for (const a of [-0.78, 0.78]) plane(tree, mats.tree, 0, 5.71, 0, 9, 9.1).rotation.y = a
    const pole = anchor(s - 4, side * 5.17)
    pole.rotation.x = 0
    cyl(pole, iron, 0, 2.18, 0, 0.075, 4.36, 10)
    cyl(pole, bronze, 0, 4.34, 0, 0.23, 0.11, 10)
    cyl(pole, 0xffe9bb, 0, 4.67, 0, 0.186, 0.59, 10, 1.19)
    cyl(pole, bronze, 0, 5.05, 0, 0.35, 0.17, 10, 0.45)
  }
}

export function turntableDeck(base, mats, market) {
  const rotor = group(base),
    deck = group(rotor),
    groundParts = group(base)
  const wood = (mats.deckOak ??= surface(true))
  const timber = mesh(deck, new T.CircleGeometry(radius, 128), wood, 0, 0.013, 0)
  timber.rotation.x = -Math.PI / 2
  const uv = timber.geometry.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i) * 1.7, uv.getX(i) * 3.6)
  ring(groundParts, iron, radius - 0.02, radius + 0.18, 0.012)
  ring(groundParts, market ? 0xe8e1cd : 0x90887c, radius + 0.046, radius + 0.14, 0.015)
  ring(deck, 0x251f1c, radius - 0.022, radius + 0.025, 0.016)
  for (let j = 0; j < 76; j++) {
    const a = (Math.PI * 2 * j) / 76
    cyl(
      deck,
      0x45392f,
      (radius - 0.11) * Math.sin(a),
      0.021,
      (radius - 0.11) * Math.cos(a),
      0.024,
      0.012,
      6,
    )
  }
  for (const side of [-1, 1]) {
    const start = Math.sqrt(radius * radius - 0.562 ** 2)
    for (const [x, w, h, mat] of [
      [0.54, 0.146, 0.018, 0x332a25],
      [0.562, 0.07, 0.024, mats.rail],
      [0.062, 0.084, 0.02, iron],
    ]) {
      box(deck, mat, x * side, h, 0, w, 0.009, start * 2)
      box(groundParts, mat, x * side, h, (start + deckDistance) / 2, w, 0.009, deckDistance - start)
    }
    box(deck, 0xf1e7cc, 0.196 * side, 0.02, 0, 0.16, 0.009, 2 * start)
    box(groundParts, 0xe4ac3d, 0.54 * side, 0.027, radius + 0.32, 0.141, 0.007, 0.45)
    // The crew pushes against two tubular frames on the rotating deck.
    const bar = group(deck, side * 3.91, 0, 0)
    if (side < 0) bar.rotation.y = Math.PI
    for (const x of [-0.55, 0.55]) {
      cyl(bar, 0x928e83, x, 0.56, 0, 0.031, 1.09, 10)
      cyl(bar, iron, x, 0.055, 0, 0.082, 0.067, 10)
    }
    for (const h of [0.45, 1.09]) cyl(bar, 0xa69e8e, 0, h, 0, 0.032, 1.19, 10).rotation.z = Math.PI / 2
    if (market) {
      box(bar, 0xada694, 0, 0.61, 0, 0.74, 0.89, 0.052)
      for (const k of [-1, 1]) {
        plane(
          bar,
          (mats.caution ??= sign('CABLE CAR', '#c78a42', '#382515', 512, 135)),
          0,
          0.94,
          k * 0.032,
          0.72,
          0.17,
        ).rotation.y = k < 0 ? Math.PI : 0
        for (const x of [-0.163, 0.163])
          for (const y of [0.36, 0.66]) box(bar, 0x3e3939, x, y, k * 0.032, 0.28, 0.25, 0.008)
      }
    }
    for (let j = -2; j <= 2; j++) {
      const angle = j * 0.56 + (side > 0 ? 0 : Math.PI)
      const latch = group(groundParts, Math.sin(angle) * 4.81, 0.036, -Math.cos(angle) * 4.81)
      latch.rotation.y = -angle
      box(latch, 0xd89924, 0, 0, 0, 0.19, 0.07, 0.21)
      for (const k of [-1, 1]) cyl(latch, iron, 0.06 * k, 0.04, 0, 0.017, 0.02, 6)
    }
  }
  box(deck, dark, 0, 0.02, 0, 0.053, 0.011, 2 * radius)
  box(groundParts, dark, 0, 0.021, (radius + deckDistance) / 2, 0.053, 0.011, deckDistance - radius)
  batch(groundParts)
  batch(deck)
  return rotor
}

// A ground crew walks with the rear platform or pushes tangentially at
// the outside end of each bar. Tie the stride to travel, including coasting.
export function turntableCrew(base) {
  const uniform = 0x283343,
    boots = 0x292526
  const people = [-1, 1].map((side) => {
    const pivot = group(base)
    const person = group(pivot)
    const coat = group(person, 0, 0.86, 0)
    const skin = side === 1 ? 0x94583d : 0xce9065
    const vest = side === 1 ? 0xf87020 : 0xe1eb4e
    const ball = (p, color, x, y, z, r) => mesh(p, new T.SphereGeometry(r, 12, 8), color, x, y, z)
    cyl(coat, vest, 0, 0.29, 0, 0.211, 0.56, 12, 1.12).scale.z = 0.157
    for (const h of [0.12, 0.2]) cyl(coat, 0xe9ebd6, 0, h, 0, 0.23, 0.044, 12).scale.z = 0.168
    for (const k of [-1, 1]) {
      box(coat, 0xd5dece, k * 0.112, 0.383, -0.134, 0.047, 0.345, 0.032)
      cyl(coat, uniform, k * 0.226, 0.405, 0.135, 0.078, 0.347, 10).rotation.x = -0.96
      cyl(coat, uniform, k * 0.225, 0.337, 0.406, 0.066, 0.318, 10).rotation.x = 1.26
      ball(coat, boots, k * 0.225, 0.38, 0.576, 0.073)
    }
    cyl(coat, skin, 0, 0.604, 0.04, 0.081, 0.154, 10)
    ball(coat, skin, 0, 0.75, 0.071, 0.145).scale.set(0.9, 1.16, 0.96)
    ball(coat, boots, 0, 0.764, -0.002, 0.134)
    ball(coat, uniform, 0, 0.873, 0.064, 0.151).scale.y = 0.59
    box(coat, uniform, 0, 0.864, 0.201, 0.237, 0.025, 0.173)
    box(coat, boots, 0, 0.781, 0.191, 0.223, 0.043, 0.047)
    batch(coat)
    const legs = [-1, 1].map((k) => {
      const leg = group(person, k * 0.115, 0.91, 0)
      cyl(leg, uniform, 0, -0.415, 0, 0.098, 0.84, 10, 1.11)
      box(leg, boots, 0, -0.852, 0.047, 0.174, 0.123, 0.315)
      return batch(leg)
    })
    return { side, pivot, person, coat, legs }
  })
  return (turn) => {
    for (const { side, pivot, person, coat, legs } of people) {
      pivot.visible = !!turn && turn.phase !== 'done'
      if (!pivot.visible) continue
      const spin = turn.phase === 'spin'
      const dir = spin ? side * turn.spinSign : turn.phase === 'load' ? -1 : 1
      const angle = (turn.angle * Math.PI) / 180
      pivot.rotation.y = spin ? -turn.spinSign * angle : 0
      person.position.set(
        side * (spin ? 4.51 : 0.66),
        0.019,
        spin ? -dir * 0.61 : Math.abs(turn.offset) - dir * 4.78,
      )
      person.rotation.y = (dir < 0 ? Math.PI : 0) - (spin ? side * dir * 0.52 : 0)
      const walk = (spin ? angle * 4.51 : Math.abs(turn.offset)) * 4.96
      const stride = Math.sin(walk + side * 0.5) * 0.34
      for (let i = 0; i < 2; i++) legs[i].rotation.x = (i ? 1 : -1) * stride
      coat.position.y = 0.85 - 0.052 * Math.abs(stride)
      coat.rotation.x = (spin ? 0.22 : 0.08) + turn.speed * 0.11
    }
  }
}

export function turntableCamera(eye, focus, aspect, offset) {
  const travel = Math.abs(offset)
  const mobile = aspect < 0.9
  const distance = mobile ? Math.max(1, 0.54 / aspect) : 1
  // Keep the eye inside the two lines of trees when following a push.
  eye.set(mobile ? 3.6 : 6.42, mobile ? 9.4 : 6.64, mobile ? 11.5 : 9.53)
  eye.x *= 1 - 0.34 * Math.min(1, travel / deckDistance)
  eye.y *= distance
  eye.z *= distance
  focus.set(0, mobile ? 0.64 : -0.25, travel * (mobile ? 0.89 : 1.01))
}
