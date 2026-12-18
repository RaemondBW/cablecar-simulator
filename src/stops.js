import { box, cyl, plane, sign } from './mesh.js'
import { plant } from './landmarks.js'
import { crowd } from './powell.js'

// Keep the corner recognizable when a block is reloaded, including the
// abbreviated Hyde run. These are scenic cues, not surveyed street furniture.
const destinations = {
  'Powell/Geary': 'UNION SQUARE',
  'Powell/California': 'NOB HILL',
  'Jackson/Mason': 'CABLE CAR MUSEUM',
  'Hyde/Lombard': 'LOMBARD STREET',
  'Hyde/North Point': 'AQUATIC PARK',
  'Mason/Columbus': 'NORTH BEACH',
  'California/Grant Ave': 'CHINATOWN',
  'California/Taylor': 'GRACE CATHEDRAL',
}

export function stopLayout(block, side) {
  const key = block.street + '/' + block.cross
  let seed = side === 1 ? 17 : 71
  for (const c of key) seed = (Math.imul(seed, 31) + c.charCodeAt(0)) >>> 0
  const destination = destinations[key]
  const busy = block.street === 'Powell' || block.street === 'California'
  const choices = busy ? ['news', 'flowers', 'bench', 'pole'] : ['flowers', 'bench', 'pole']
  const feature = destination
    ? 'guide'
    : key === 'Hyde/Bay'
      ? 'bench'
      : choices[seed % choices.length]
  const groups = destination ? 3 : busy || key === 'Hyde/Bay' ? 1 + (seed % 2) : (seed >>> 3) % 3
  return { destination, feature, groups, seed: seed % 48 }
}

function bench(p) {
  for (const z of [-0.68, 0.68]) {
    box(p, 0x2c3938, 0, 0.24, z, 0.54, 0.48, 0.085)
    box(p, 0x2c3938, 0.26, 0.67, z, 0.06, 0.68, 0.07)
  }
  for (let i = 0; i < 4; i++) {
    box(p, 0x975533, -0.22 + 0.14 * i, 0.47, 0, 0.127, 0.06, 1.86)
    box(p, 0x864829, 0.21, 0.62 + 0.119 * i, 0, 0.055, 0.102, 1.86)
  }
}

function flowers(p, seed) {
  cyl(p, 0x98573a, 0, 0.32, 0, 0.52, 0.64, 12, 0.73)
  cyl(p, 0xcc8059, 0, 0.62, 0, 0.55, 0.12, 12)
  plant(p, 0, 0.74, 0, 0.63, 0.38)
  for (let i = 0; i < 12; i++) {
    const angle = i * 2.4
    const color = [0xbb4876, 0xe89468, 0x9473bc][(seed + (i % 2)) % 3]
    plant(
      p,
      0.49 * Math.cos(angle),
      0.91 + 0.12 * Math.sin(i * 7),
      0.49 * Math.sin(angle),
      0.18,
      0.16,
      color,
    )
  }
}

function newsBoxes(p) {
  for (const [i, color] of [0x325579, 0xb8422b, 0xd59a2b].entries()) {
    const x = i * 0.55
    box(p, color, x, 0.23, 0, 0.34, 0.46, 0.33)
    box(p, color, x, 0.79, 0, 0.52, 0.74, 0.49)
    box(p, 0x222329, x, 0.74, 0.25, 0.43, 0.49, 0.02)
    box(p, 0xe1dbc6, x, 0.75, 0.263, 0.36, 0.42, 0.01)
    for (const y of [0.91, 0.8, 0.61]) box(p, 0x555256, x, y, 0.272, 0.31, 0.035, 0.008)
  }
}

// Each anchor is upright on the local sidewalk, even on a steep grade.
// Local +Z faces the approaching car and +X goes farther onto the sidewalk.
export function streetStop(anchor, block, side, mats, cache) {
  const { destination, feature, groups, seed } = stopLayout(block, side)
  const p = anchor(0.6, 0.53)
  const pole = 0x515856
  cyl(p, pole, 0, 1.86, 0, 0.052, 3.72)
  cyl(p, 0xe2b32c, 0, 1.98, 0, 0.057, 1.76)
  cyl(p, pole, 0, 0.17, 0, 0.099, 0.34)
  const street = (cache['street/' + block.name] ??= sign(block.name, '#214935', '#fff'))
  box(p, 0xe9e4d4, 0.48, 3.49, 0, 1.8, 0.45, 0.07)
  box(p, 0xf8e8c5, 0, 2.76, 0, 0.97, 0.36, 0.09)
  for (const face of [-1, 1]) {
    plane(p, street, 0.48, 3.49, face * 0.04, 1.76, 0.41).rotation.y = face < 0 ? Math.PI : 0
    plane(p, mats.stop, 0, 2.76, face * 0.052, 0.92, 0.31).rotation.y = face < 0 ? Math.PI : 0
  }
  if (feature === 'guide') {
    const board = anchor(0.84, 3.23)
    board.rotation.y -= 0.42
    const marker = (cache[destination] ??= sign(destination, '#263536', '#ffda93', 640, 112, 0.54))
    for (const x of [-0.67, 0.67]) cyl(board, pole, x, 1.15, 0, 0.046, 2.3)
    box(board, 0x273534, 0, 1.48, 0, 1.47, 1.6, 0.09)
    plane(board, marker, 0, 2.1, 0.055, 1.43, 0.26)
    box(board, 0xebe6cd, 0, 1.35, 0.048, 1.32, 1.14, 0.018)
    for (let i = -2; i <= 2; i++) {
      box(board, 0xbaac90, i * 0.23, 1.35, 0.064, 0.026, 1.09, 0.01)
      box(board, 0xbaac90, 0, 1.35 + i * 0.2, 0.064, 1.3, 0.026, 0.01)
    }
    box(board, 0xa23226, 0, 1.35, 0.076, 0.046, 1.11, 0.013)
    for (let i = -2; i <= 2; i++)
      cyl(board, 0x922920, 0, 1.35 + i * 0.2, 0.088, 0.057, 0.02).rotation.x = Math.PI / 2
  } else if (feature === 'bench') bench(anchor(1.6, 3.14))
  else if (feature === 'flowers') flowers(anchor(1, 2.99), seed)
  else if (feature === 'news') newsBoxes(anchor(0.71, 2.59))
  for (let i = 0; i < groups; i++) {
    const pair = anchor(0.58 + i * 1.37, 1.67 - (i % 2) * 0.52)
    crowd(pair, mats, 0, 0, seed + i, -0.6 - i * 0.42)
  }
}
