import * as T from 'three'
import { group, plane, box, cyl, mesh, sign } from './mesh.js'
import { ground, ring, crowd } from './powell.js'
import { plant, tree } from './landmarks.js'

const iron = 0x26332d,
  sandstone = 0xb4a591,
  cream = 0xf0e6cf
function globe(p, x, z, h) {
  cyl(p, iron, x, h * 0.5, z, 0.068, h, 10, 0.74)
  cyl(p, iron, x, 0.36, z, 0.14, 0.72, 10, 0.81)
  cyl(p, iron, x, h, z, 0.21, 0.18, 12, 1.4)
  mesh(p, new T.SphereGeometry(0.236, 14, 10), 0xffefc4, x, h + 0.26, z)
}
function booth(p, mats, x, z) {
  const b = group(p, x, 0, z)
  box(b, cream, 0, 1.42, 0, 2.89, 2.84, 2.89)
  for (let i = 0; i < 4; i++) {
    const face = group(b)
    face.rotation.y = (i * Math.PI) / 2
    const sales = i === 0 || i === (x > 0 ? 3 : 1)
    box(face, sales ? 0x354248 : 0xc6b89f, 0, 1.61, 1.45, 2.34, 1.46, 0.06)
    for (const dx of [-1.25, -0.5, 0.5, 1.25]) box(face, cream, dx, 1.61, 1.5, 0.082, 1.62, 0.08)
    box(face, iron, 0, 0.9, 1.55, 2.64, 0.092, 0.31)
    if (sales)
      plane(
        face,
        (mats.wharfTickets ??= sign('MUNI   TICKETS', '#4e2524', '#fcf0c9', 512, 80)),
        0,
        2.59,
        1.46,
        2.39,
        0.32,
      )
    for (let j = -3; j <= 3; j++) box(face, cream, j * 0.14, 4.45, 0.51, 0.064, 0.56, 0.046)
  }
  box(b, 0x6a5343, 0, 2.91, 0, 3.77, 0.16, 3.77)
  cyl(b, 0x435047, 0, 3.57, 0, 2.73, 1.21, 4, 0.24).rotation.y = Math.PI / 4
  for (const y of [4.18, 4.74]) box(b, cream, 0, y, 0, 1.19, 0.081, 1.19)
}
function arch(p, mats) {
  const frame = group(p, -6, 0, 17.8)
  for (const side of [-1, 1]) {
    globe(frame, side * 1.62, 0, 2.81)
    mesh(frame, new T.TorusGeometry(0.34, 0.026, 6, 24), iron, side * 1.64, 3.16, 0)
  }
  const profile = new T.QuadraticBezierCurve3(
    new T.Vector3(-1.62, 2.86, 0),
    new T.Vector3(0, 4.12, 0),
    new T.Vector3(1.62, 2.86, 0),
  )
  mesh(frame, new T.TubeGeometry(profile, 24, 0.046, 8), iron)
  for (const side of [-1, 1]) {
    for (const [material, y] of [
      [(mats.memorial ??= sign('FRIEDEL  KLUSSMANN', '#172a37', '#e6ca85', 768, 115)), 3.56],
      [(mats.memorialSub ??= sign('MEMORIAL  TURNAROUND', '#172a37', '#ebcf90', 768, 91)), 3.31],
    ]) {
      const face = plane(frame, material, 0, y, side * 0.058, 2.32, 0.273)
      face.rotation.y = side < 0 ? Math.PI : 0
      const geo = (face.geometry = new T.PlaneGeometry(2.32, 0.273, 24, 1))
      const pos = geo.attributes.position
      for (let i = 0; i < pos.count; i++) pos.setY(i, pos.getY(i) - 0.217 * pos.getX(i) ** 2)
    }
  }
}
function bay(shore, mats) {
  const water = (mats.water ??= new T.MeshStandardMaterial({
    map: mats.road.map,
    color: 0x538ca1,
    emissive: 0x123250,
    roughness: 0.46,
  }))
  ground(shore, water, 0, -287, 890, 396, -2.87, 29)
  ground(shore, 0xccb692, -72, -94, 225, 17, -2.49)
  for (let i = -13; i <= 12; i++) {
    const h = 16 + 7 * Math.cos(i * 0.83) + 5 * Math.sin(i * 1.3)
    plant(shore, i * 31, h - 37, -389, 50, 35, 0x6f8186)
  }
  // The two small piers off the Aquatic Park beach.
  for (const x of [-60, -36]) {
    const pier = group(shore, x, -1.3, -94)
    pier.rotation.y = 0.48
    box(pier, 0x8b7968, 0, 0, -24, 3.85, 0.49, 48)
    for (const side of [-1, 1]) {
      box(pier, iron, side * 1.8, 1, -24, 0.043, 0.053, 48)
      for (let j = 0; j <= 12; j++) cyl(pier, 0x4c4238, side * 1.8, -0.61, -j * 4, 0.105, 3.25, 7)
    }
  }
  for (let j = 0; j < 11; j++) {
    const boat = group(shore, -177 + j * 21, -2.49, -149 - 39 * Math.cos(j * 7))
    boat.rotation.y = j * 0.81
    cyl(boat, cream, 0, 0, 0, 1.43, 1, 10, 1.4).scale.z = 5.4
    box(boat, cream, 0, 0.94, 0.33, 1.96, 0.88, 4.96)
    cyl(boat, iron, 0, 6, 0, 0.051, 12, 7)
  }
  // The clock tower and rooftop letters sit west of the park.
  const square = group(shore, -159, 0, 15)
  box(square, 0x9a5640, 0, 8, 0, 63, 17, 22)
  for (let i = -3; i <= 3; i++)
    plane(square, mats.shop, i * 9, 8.54, -11.05, 9, 16.9, 0, 0, 0.332, 1).rotation.y = Math.PI
  const tower = group(square, 23, 0, -8)
  box(tower, 0x9e5640, 0, 16, 0, 9, 32, 9)
  for (const y of [23, 25, 31, 32]) box(tower, sandstone, 0, y, 0, 9.77, 0.42, 9.77)
  cyl(tower, 0x395245, 0, 36, 0, 7.5, 8, 4, 0.08).rotation.y = Math.PI / 4
  for (const a of [Math.PI / 2, Math.PI]) {
    const face = group(tower)
    face.rotation.y = a
    cyl(face, cream, 0, 28, 4.56, 2.21, 0.16, 32).rotation.x = Math.PI / 2
    for (const angle of [-0.65, 1.87]) {
      const hand = group(face, 0, 28, 4.7)
      hand.rotation.z = angle
      box(hand, iron, 0, 0.8, 0, 0.16, 1.6, 0.06)
    }
  }
  for (let i = -5; i <= 5; i++) box(square, iron, i * 4, 19, -9, 0.12, 6, 0.13)
  plane(
    square,
    (mats.chocolate ??= sign('G H I R A R D E L L I', '#673733', '#fff0ce', 1536, 154, 0.89)),
    0,
    20,
    -9.04,
    42,
    4.8,
  ).rotation.y = Math.PI
}
// The street grid continues north to Jefferson. Only the cable cars
// turn diagonally into the landscaped corner of Victorian Park.
export function aquaticPark(shore, p, mats) {
  ground(shore, mats.walk, 0, -35, 344, 110, -0.113, 4)
  ground(shore, mats.road, 0, 0, 335, 16, -0.036, 7)
  ground(shore, mats.road, 0, -48, 16, 85, -0.037, 7)
  ground(shore, mats.walk, -87, -49, 160, 82, -0.08, 4)
  const grass = (mats.lawn ??= new T.MeshStandardMaterial({
    map: mats.road.map,
    color: 0xa0bc67,
    roughness: 1,
  }))
  ground(shore, grass, -89, -52, 151, 64, -0.055, 9)
  ground(shore, mats.walk, -86, -77, 162, 3, -0.028, 5)
  ground(shore, mats.walk, -52, -49, 3, 59, -0.027, 5)
  ground(shore, mats.road, -52, -86, 126, 10, -0.038, 6)
  for (const side of [-1, 1]) {
    for (let i = -7; i <= 7; i++) box(shore, 0xeee7da, side * 9, 0.003, i, 2.76, 0.006, 0.46)
    for (let j = 0; j < 6; j++) {
      const x = side * (18 + 13 * j)
      if (j > 0) {
        box(shore, 0xbba88c, x, 7.83, 18.24, 13, 16.45, 12.9)
        plane(shore, mats.shop, x, 8, 11.72, 13, 16, (j % 3) / 3, 0, 1 / 3, 1).rotation.y = Math.PI
      }
      if (side > 0) {
        const facade = group(shore, 11.9, 0, -17 - j * 12)
        facade.rotation.y = -Math.PI / 2
        box(facade, 0x945543, 0, 6.9, -20.09, 12, 15, 40)
        plane(facade, mats.shop, 0, 7.2, 0, 12.03, 14.4, 0, 0, 0.332, 1)
        if (j === 0)
          for (let k = 0; k < 4; k++)
            plane(facade, mats.shop, 6, 7.2, -5 - k * 10, 10, 14.4, 0, 0, 0.332, 1).rotation.y =
              Math.PI / 2
      }
    }
  }
  for (let i = 0; i < 8; i++) {
    tree(shore, mats, -78 - i * 10, 0, -66, 9 + 2 * Math.cos(i))
    tree(shore, mats, -12, 0, -36 - 5 * i, 7 + 1.5 * Math.sin(i))
  }
  for (let j = -2; j <= 2; j++) {
    plane(shore, mats.shop, j * 12, 5.7, -89, 12, 11.4, ((2 + j) % 3) / 3, 0, 1 / 3, 1)
    tree(shore, mats, 10, 0, -18 + j * 7, 8.4)
  }
  bay(shore, mats)
  // A rounded apron, pale concrete around the timber deck and a basalt band.
  const apron = mesh(p, new T.CircleGeometry(11.2, 96), mats.walk, 0, -0.019, 0)
  apron.rotation.x = -Math.PI / 2
  const uv = apron.geometry.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 5, uv.getY(i) * 5)
  ground(p, mats.walk, 0, 23, 22.4, 46, -0.018, 5)
  const cobble = (mats.cobbles ??= new T.MeshStandardMaterial({ map: mats.brick.map, color: 0x94c8ec }))
  ring(p, cobble, 6.02, 6.57, -0.008)
  for (let i = 0; i <= 36; i++) {
    const a = 0.92 + (i * (Math.PI * 2 - 1.84)) / 36
    const s = Math.sin(a),
      c = Math.cos(a)
    const station = group(p, s * 10.44, 0, c * 10.44)
    station.rotation.y = a
    box(station, 0xaa856e, 0, 0.28, 0, 1.34, 0.57, 0.6)
    box(station, sandstone, 0, 0.581, 0, 1.37, 0.085, 0.72)
    plant(station, 0, 0.74, 1, 0.97, 0.7 + 0.19 * Math.cos(i * 3))
    if (i % 6 === 0) globe(station, 0, 0.25, 3.66)
    if (i % 3 === 1) crowd(p, mats, s * 8.9, c * 8.9, i, 0.4)
    if (i % 4 === 0 && i !== 16 && i !== 20) tree(p, mats, s * 14, 0, c * 14, 7.1 + Math.cos(i))
  }
  for (const side of [-1, 1]) {
    booth(p, mats, side * 6.4, 22)
    for (let i = 0; i < 22; i++) {
      const z = 6.4 + 1.61 * i
      const x = side * (z < 15 ? 3.3 : 4.12)
      cyl(p, iron, x, 0.51, z, 0.044, 1.02, 8)
      for (const h of [0.43, 0.95]) box(p, iron, x, h, z + 0.8, 0.042, 0.038, 1.63)
      if (i < 15 && i % 3 !== 2 && i !== 9 && i !== 10)
        crowd(p, mats, x + side * 1.04, z, i + 3, 0.73 * side)
      if (i % 5 === 3 && z > 24) tree(p, mats, side * 8.42, 0, z, 8.67)
    }
    for (let i = 0; i < 12; i++) {
      const z = 10 + i * 2.31
      plant(p, side * 9.56, 0.49, z, 1.54, 1.12)
      for (let k = 0; k < 5; k++) {
        const a = 2.41 * k + z
        plant(
          p,
          side * 9.56 + Math.cos(a),
          0.81 + 0.22 * Math.sin(i * 3 + k),
          z + Math.sin(a),
          0.66,
          0.57,
          k % 2 ? 0x577c34 : 0x3f6327,
        )
      }
    }
  }
  arch(p, mats)
}
export function taylorPlaza(p, mats) {
  ground(p, mats.walk, 0, -10, 195, 110, -0.104, 6)
  // The general traffic turns clear of the pedestrian boarding area.
  ground(p, mats.road, 0, 15, 168, 9.5, -0.006, 6)
  for (const side of [-1, 1]) ground(p, mats.walk, side * 8.74, 2, 6.38, 13.6, 0.007, 4)
  for (let i = -5; i <= 5; i++) {
    plane(p, mats.districts, i * 13, 8.5, -39, 13, 17, ((i + 5) % 2) * 0.25, 0, 0.25, 1)
    if (Math.abs(i) >= 2)
      plane(p, mats.shop, i * 13, 8, -1, 13, 16, 0.333, 0, 0.333, 1).rotation.y = Math.PI
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const x = side * 5.54,
        z = 6 + i * 1.52
      cyl(p, 0x95908a, x, 0.47, z, 0.116, 0.94, 10)
      if (i < 7) box(p, iron, x, 0.66, z + 0.76, 0.047, 0.044, 1.53)
      if (i % 2 === 0) crowd(p, mats, x + side * 0.84, z, i + 1, side * 0.45)
    }
    for (let i = 0; i < 3; i++) {
      const x = side * 7.36
      tree(p, mats, x, 0.1, i * 9 - 4, 7.9)
      globe(p, x, 1 + i * 9, 4.56)
    }
  }
  const hut = group(p, -6.36, 0, -2)
  box(hut, 0x4a524c, 0, 1.3, 0, 2.26, 2.63, 2.31)
  box(hut, 0x652f27, 0, 2.74, 0, 2.72, 0.23, 2.82)
  plane(hut, (mats.taylor ??= sign('BAY & TAYLOR', '#41271f', '#ffecbf')), 0, 2.32, 1.16, 2.24, 0.44)
}
