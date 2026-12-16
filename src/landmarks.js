import * as T from 'three'
import { box, cyl, group, mesh, plane, sign } from './mesh.js'

const bronze = 0x466456,
  granite = 0xd7c7aa,
  iron = 0x353635
const shrub = new T.IcosahedronGeometry(1, 1)
export function plant(p, x, y, z, r, h, shade = 0x42602a) {
  const bush = mesh(p, shrub, shade, x, y, z)
  bush.scale.set(r, h, r)
  bush.rotation.y = x * z
}
export function tree(p, mats, x, y, z, h) {
  cyl(p, 0x584734, x, y + h * 0.21, z, 0.2, h * 0.42, 8, 0.67)
  for (const a of [-0.62, 0.91]) plane(p, mats.tree, x, y + h * 0.57, z, h * 1.12, h).rotation.y = a
}
function palm(p, x, z, h) {
  cyl(p, 0x715443, x, h / 2, z, 0.37, h, 10, 0.77)
  for (let i = 0; i < 16; i++) {
    const leaf = group(p, x, h, z)
    leaf.rotation.y = i * 2.4
    const r = i % 3
    for (let j = 0; j < 3; j++) {
      const angle = (r - 1) * 0.46 + 0.49 - j * 0.58
      const frond = mesh(
        leaf,
        shrub,
        [0x254129, 0x587039, 0x405f30][r],
        0,
        0.1 + r * 0.17 + (r - 1) * 0.5 * j + 0.34 * j - 0.29 * j * j,
        0.53 + j * 1.06,
      )
      frond.scale.set(0.45, 0.087, 0.85)
      frond.rotation.x = -angle
    }
  }
}
export function unionSquare(p, mats) {
  // Local X points east from Powell. The plaza sits above the garage,
  // level in the middle with flights of steps from the Geary end.
  box(p, 0xb7aa98, 68, -3.69, 0, 124, 7.5, 84)
  box(p, mats.walk, 3, -0.15, 0, 6.03, 0.6, 84).rotation.x = Math.atan(0.061)
  for (let k = 0; k < 24; k++) {
    const z = (k - 11.5) * 3.5
    const y = -z * 0.061
    for (let j = 0; j < 10; j++) {
      const h = y * (1 - j / 10)
      box(p, granite, 6.31 + j * 0.61, h - 1.35, z, 0.613, 3.01, 3.503)
    }
  }
  for (let i = -5; i <= 5; i++) box(p, i % 2 ? 0x807b72 : 0xe1d3bc, 65, 0.096, i * 3.6, 84, 0.064, 3.58)
  for (const side of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      const x = 17 + i * 11
      plane(
        p,
        mats.people,
        x,
        1.02,
        side * (3 + 6 * Math.sin(i)),
        1.17,
        1.84,
        (i % 4) * 0.25,
        0.07,
        0.22,
        0.79,
      ).rotation.y = -Math.PI / 2
    }
    for (let i = 0; i < 4; i++) {
      const x = 23 + i * 28
      box(p, 0xb7ad9e, x, 0.47, side * 26, 22, 0.78, 6)
      for (let j = -2; j <= 2; j++) plant(p, x + j * 4.3, 0.84, side * 26, 2.54, 0.97)
      tree(p, mats, x, 0, side * 26, 6 + (i % 2))
    }
    for (const x of [15, 113])
      for (let j = 0; j < 3; j++) palm(p, x + 1.4 * j, side * (19 + 5 * j), 8 + (j % 2) * 2)
    for (let i = 0; i < 6; i++) {
      const x = 28 + i * 14
      box(p, 0x987860, x, 0.36, side * 17, 6, 0.43, 0.87)
      if (i % 2) continue
      cyl(p, iron, x, 1.34, side * 12, 0.05, 2.62)
      cyl(p, 0xf1c559, x, 2.74, side * 12, 1.69, 0.57, 12, 0.1)
    }
  }
  const statue = group(p, 64, 0.13, 0)
  for (const [h, r, y] of [
    [1.2, 5, 0.6],
    [1.1, 3.8, 1.75],
    [2.5, 2.42, 3.55],
    [0.75, 2.69, 5.13],
    [19.6, 1.35, 15.3],
    [0.7, 1.63, 25.45],
    [0.58, 1.85, 26.09],
  ])
    cyl(statue, granite, 0, y, 0, r, h, 24, h > 10 ? 0.72 : 1)
  cyl(statue, bronze, 0, 28, 0, 0.73, 3.37, 12, 0.48)
  mesh(statue, shrub, bronze, 0, 30.12, 0).scale.setScalar(0.39)
  for (const k of [-1, 1]) {
    box(statue, bronze, 0.32, 29.42, k * 1.04, 0.38, 0.7, 2.28).rotation.x = -k * 0.58
    box(statue, bronze, -0.22, 29.12, k * 0.65, 0.21, 0.22, 1.4).rotation.x = k * 0.36
  }
  cyl(statue, bronze, -0.3, 29.1, 1.31, 0.059, 4.4)
  for (const s of [-1, 1])
    box(statue, bronze, -0.3, 30.92, 1.31 + s * 0.22, 0.09, 0.66, 0.09).rotation.x = s * 0.54
  mesh(statue, new T.TorusGeometry(0.47, 0.085, 5, 14), bronze, -0.24, 29.14, -1.5).rotation.y =
    Math.PI / 2
  for (let i = -5; i <= 5; i++)
    plane(p, mats.shop, 145, 17, i * 14, 14, 34, ((i + 5) % 3) / 3, 0, 1 / 3, 1).rotation.y =
      -Math.PI / 2
}

// Distance down Lombard from the east curb of Hyde, metres. Start north
// of the centreline on the first turn, then alternate to Leavenworth.
export function crookedStreet(s) {
  const phase = (Math.PI * s) / 15.5
  return { x: -5.25 * Math.sin(phase), y: -0.267 * s, z: -s }
}
function ribbon(p, mat, path, w, y) {
  const v = [],
    uv = [],
    indices = []
  for (let i = 0; i < path.length; i++) {
    const a = path[Math.max(0, i - 1)],
      b = path[Math.min(i + 1, path.length - 1)]
    const angle = Math.min(1, i / 6, (path.length - 1 - i) / 6) * Math.atan2(b.x - a.x, a.z - b.z)
    for (const side of [-1, 1]) {
      const x = path[i].x + side * w * 0.5 * Math.cos(angle),
        z = path[i].z + side * w * 0.5 * Math.sin(angle)
      v.push(x, y + z * 0.267, z)
      uv.push(x / 2.55, -z / 2.55)
    }
    const k = i * 2
    if (i) indices.push(k - 2, k - 1, k, k, k - 1, k + 1)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(v, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  mesh(p, geo, mat).castShadow = false
}
export function lombard(parent, mats, vehicle) {
  // Looking east, +X is south. Keep Hyde's tracks straight across the crest.
  const p = group(parent, 7.7, 0, 0)
  p.rotation.y = -Math.PI / 2
  const slope = Math.atan(0.267)
  const lawn = (mats.lawn ??= new T.MeshStandardMaterial({
    map: mats.road.map,
    color: 0xa0bc67,
    roughness: 1,
  }))
  box(p, lawn, 0, -0.23 - 0.267 * 62, -62, 30, 0.4, 124 / Math.cos(slope)).rotation.x = -slope
  // Taper the camber at the ends to meet both cross streets flush.
  const path = Array.from({ length: 249 }, (_, i) => crookedStreet(i * 0.5))
  ribbon(p, 0xab937b, path, 4.8, 0.024)
  ribbon(p, mats.brick, path, 4.24, 0.045)
  for (const [i, d] of [15.6, 44.8, 81.5, 109].entries()) {
    const { x, y, z } = crookedStreet(d)
    const car = group(p, x, y + 0.076, z)
    car.rotation.set(-slope, -Math.atan((crookedStreet(d + 0.1).x - x) * 10), 0, 'XYZ')
    vehicle(car, i % 3, [2, 5, 0, 1][i])
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 180; i++) {
      const d = ((i + 0.5) * 124) / 180
      box(p, i % 2 ? 0xc0ad95 : 0xcab699, side * 9.04, -0.267 * d - 0.02, -d, 1.65, 0.26, 0.693)
    }
    for (const h of [0.14, 0.93])
      box(p, iron, side * 8.25, h - 62 * 0.267, -62, 0.056, 0.066, 124 / Math.cos(slope)).rotation.x =
        -slope
    for (let i = 0; i < 56; i++)
      box(p, iron, side * 8.25, 0.49 - i * 2.24 * 0.267, -i * 2.24, 0.05, 0.92, 0.05)
    for (let i = 0; i < 14; i++) {
      const d = 4.6 + i * 8.88
      const h = 9.5 + 2.2 * Math.sin(i * 57 + side * 3.5)
      const lot = group(p, side * (11.35 + Math.cos(i + side) * 0.66), -d * 0.267, -d)
      lot.rotation.y = (-side * Math.PI) / 2
      box(lot, 0xd8be9c, 0, h * 0.5 - 1.49, -6.06, 8.83, h + 3, 12)
      plane(
        lot,
        i % 3 === 0 ? mats.house : mats.hill,
        0,
        h * 0.5,
        0,
        8.9,
        h,
        ((i + side + 5) % 4) / 4,
        0,
        0.25,
        1,
      )
      box(lot, granite, 0, h, -6.06, 8.99, 0.23, 12.7)
      plane(lot, mats.house, side * 4.45, h * 0.5, -6, 12, h, (i % 4) / 4, 0, 0.25, 1).rotation.y =
        (side * Math.PI) / 2
      box(lot, 0x604c40, 2.5, h + 0.59, -1.63, 0.89, 1.18, 0.72)
      box(lot, i % 2 ? 0x766e65 : 0x8a7764, 0, h + 0.16, -5.83, 8.45, 0.15, 11.41)
      if (i % 3 !== 1) {
        box(lot, granite, 0, h + 0.48, -3, 3.6, 0.68, 2.78)
        box(lot, 0x547080, 0, h + 0.85, -3, 3.28, 0.12, 2.48)
        for (const x of [-0.84, 0, 0.84]) box(lot, iron, x, h + 0.93, -3, 0.055, 0.063, 2.52)
      }
      if ((i + side) % 3 !== 0) tree(p, mats, side * 10.1, -d * 0.267, -d, 7.9 + 2 * Math.sin(i))
      if (i % 2 === 0)
        plane(
          p,
          mats.people,
          side * 9,
          0.83 - d * 0.267,
          -d,
          1.07,
          1.83,
          ((i / 2) % 4) * 0.25,
          0.07,
          0.218,
          0.79,
        )
    }
    for (let i = 0; i < 8; i++) {
      const d = i * 15.5 + 7.75
      if (Math.sign(crookedStreet(d).x) === side) continue
      for (let j = -5; j <= 5; j++) {
        const z = d + j * 1.36
        const x = side * (0.2 + Math.abs(j) * 1.19)
        const y = -z * 0.267
        plant(p, x, y + 0.11, -z, 1.06, 0.49, j % 2 ? 0x49662b : 0x355829)
        plant(p, side * 6.71, y + 0.21, -z, 1.37, 0.77)
        // Layer evergreen shrubs and hydrangea clusters into the inside bend.
        if (Math.abs(j) < 4)
          for (let k = 0; k < 3; k++) {
            const xx = side * (2.8 + k * 1.46 + 0.36 * Math.sin(z * 3 + k))
            plant(
              p,
              xx,
              y + 0.3,
              -z,
              1.09,
              0.46 + 0.28 * Math.cos(k * 5 + j),
              [0x57753b, 0x344e27, 0x587831][k],
            )
            for (let n = 0; n < 3; n++) {
              const a = z * 1.44 + n * 2
              plant(
                p,
                xx + 0.67 * Math.sin(a),
                y + 0.64,
                -z + 0.63 * Math.cos(a),
                0.34,
                0.22,
                [0x496b35, 0x627d34, 0x50632b][n],
              )
            }
          }
        for (let k = 0; k < 5; k++) {
          const a = i * 3 + j * 7 + k * 2.4
          plant(
            p,
            x + Math.cos(a) * 0.78,
            y + 0.47 + Math.sin(a) * 0.13,
            -z + Math.sin(a) * 0.67,
            0.17,
            0.153,
            [0xce92b1, 0xa2a7de, 0x8b84bc, 0xf0ded4][(i + k) % 4],
          )
        }
      }
    }
  }
  for (const side of [-1, 1]) {
    const corner = group(p, side * 8.7, 0.02, -0.53)
    for (let n = -1; n <= 1; n++) {
      const x = n * 1.32
      plane(corner, mats.people, x, 0.88, 0, 1.12, 1.75, (n + 1) * 0.25, 0.07, 0.216, 0.79)
    }
  }
  // The turnout opens onto North Beach. Telegraph Hill rises behind the rooftops.
  box(p, mats.road, 0, -33.37, -132, 100, 0.5, 17)
  box(p, 0x887d67, 0, -42, -190, 410, 14, 130)
  for (let j = 0; j < 5; j++) {
    for (let i = -14; i <= 14; i++) {
      const x = i * 9.6 + Math.sin(i * j) * 1.7
      const h = 10 + Math.sin(i * 6.7 + j * 33) * 4 + 1.5 * j
      const y = -35 - 3 * Math.sin(j) - 0.014 * Math.abs(x)
      const z = -148 - j * 23 + 3 * Math.cos(i * j)
      const height = h + Math.sin(i * 0.52) * 4
      if (i === 0 && j < 3) continue
      if (j === 0 && i % 2) tree(p, mats, x, -33, z + 3, 9 + 2 * Math.sin(i))
      box(p, 0xc7b198, x, y + height * 0.5 - 7, z - 5, 10, height + 14, 9.87)
      plane(
        p,
        (i + j) % 2 ? mats.districts : mats.house,
        x,
        y + height * 0.5,
        z,
        10,
        height,
        ((i + j + 16) % 4) / 4,
        0,
        0.25,
        1,
      )
    }
  }
  box(p, mats.road, 0, -33.33, -199, 9, 0.49, 119)
  for (let i = 0; i < 9; i++) {
    for (const side of [-1, 1])
      tree(p, mats, side * 4.16, -33.2, -147 - i * 9, 8.4 + 2 * Math.sin(i + side))
  }
  const tower = group(p, -5, -13, -294)
  for (let j = 0; j < 33; j++) {
    const x = (j - 16) * 6
    plant(tower, x, -20 - x * x * 0.002, 0, 16, 22 + 2 * Math.sin(j), j % 2 ? 0x405837 : 0x596e40)
  }
  cyl(tower, 0xe6dfcb, 0, 7, 0, 1.67, 15, 24, 0.77)
  cyl(tower, 0xb4a692, 0, 14.8, 0, 1.76, 0.48, 24)
  cyl(tower, 0xe9e0ce, 0, 16.1, 0, 1.7, 2.22, 24)
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6
    box(tower, 0x534f47, 1.67 * Math.sin(a), 16.06, 1.67 * Math.cos(a), 0.43, 1.29, 0.08).rotation.y = a
  }
  for (const side of [-1, 1]) {
    const pole = group(p, side * 8.91, 0, -0.1)
    cyl(pole, iron, 0, 1.62, 0, 0.049, 3.24)
    plane(
      pole,
      (mats.lombard ??= sign('Lombard St', '#254535', '#fff', 600, 110)),
      0,
      3.1,
      0.06,
      1.78,
      0.34,
    )
    const arrow = side > 0 ? 'ONE WAY  →' : '←  ONE WAY'
    plane(
      pole,
      (mats[arrow] ??= sign(arrow, '#f3f1e9', '#171717')),
      0,
      2.61,
      0.06,
      1.28,
      0.33,
    ).rotation.y = (-side * Math.PI) / 2
  }
}

// Octagonal Powell & California signal tower, on the southeast corner.
export function signalTower(parent, california) {
  const p = group(parent, california ? -9.43 : 9.43, 0.17, 10.47)
  const wine = 0x77241f,
    buff = 0xf2d597
  for (const [y, h, r, color] of [
    [0.32, 0.64, 1.38, iron],
    [1.17, 1.13, 1.21, wine],
    [1.8, 0.13, 1.32, buff],
    [2.48, 1.27, 1.16, 0x384248],
    [3.18, 0.22, 1.38, wine],
    [3.37, 0.15, 1.53, buff],
  ]) {
    cyl(p, color, 0, y, 0, r, h, 8).rotation.y = Math.PI / 8
  }
  for (let j = 0; j < 8; j++) {
    const face = group(p)
    face.rotation.y = (j * Math.PI) / 4
    box(face, buff, 0, 1.23, 1.13, 0.83, 0.85, 0.04)
    box(face, wine, 0, 1.23, 1.16, 0.71, 0.74, 0.046)
    box(face, buff, -0.448, 2.47, 1.088, 0.084, 1.31, 0.086)
    box(face, buff, 0, 2.46, 1.088, 0.03, 1.3, 0.04)
    box(face, buff, 0, 2.87, 1.088, 0.86, 0.04, 0.044)
    mesh(face, shrub, 0xba8858, 0.56, 3.52, 1.41).scale.setScalar(0.103)
  }
  cyl(p, 0x926143, 0, 3.91, 0, 1.67, 0.99, 8, 0.09).rotation.y = Math.PI / 8
  cyl(p, iron, 0, 4.69, 0, 0.059, 0.78, 8)
  mesh(p, shrub, 0xcda264, 0, 5.07, 0).scale.setScalar(0.13)
}
