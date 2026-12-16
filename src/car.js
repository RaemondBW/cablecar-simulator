import * as T from 'three'
import { group, box, cyl, mesh, plane, batch } from './mesh.js'

// Local +Z is the front. Powell cars have an open front, a four-window
// saloon and a gated rear platform. California cars have two open ends.
// Proportions based on Market Street Railway's No. 5 side elevation.
export function cableCar(parent, mats, route, number) {
  const root = group(parent)
  const doubleEnded = route.street === 'California'
  const ink = 0x24282b,
    iron = 0x414344,
    cream = 0xf6e0ae,
    wine = 0x78231d,
    gold = 0xe4b968
  const varnish = 0xa66330,
    oak = 0xc58a45,
    bronze = 0x966326,
    roof = 0xb99762
  const length = doubleEnded ? 4.9 : 4.12
  const rear = doubleEnded ? -1.93 : -3.14
  const front = doubleEnded ? 1.93 : 0.76
  const center = (front + rear) / 2
  const windows = 4
  const marker = number === 19 ? mats.car19 : mats.car27
  function sphere(p, m, x, y, z, r) {
    return mesh(p, new T.SphereGeometry(r, 12, 9), m, x, y, z)
  }
  function across(p, m, x, y, z, r, l) {
    cyl(p, m, x, y, z, r, l).rotation.z = Math.PI / 2
  }
  function rim(p, m, y, z, r, h) {
    const disc = cyl(p, m, 0, y, z, r, h, 28)
    disc.rotation.x = Math.PI / 2
    return disc
  }
  // Outward-facing passengers sit between the stanchions, feet on the step.
  function seated(p, side, z, jacket, skin, hair) {
    const person = group(p, side * 0.785, 1.21, z)
    person.rotation.y = (side * Math.PI) / 2
    sphere(person, jacket, 0, 0.331, 0, 0.23).scale.set(0.96, 1.53, 0.7)
    cyl(person, skin, 0, 0.665, 0, 0.071, 0.145)
    const head = group(person, 0, 0.806, 0.035)
    head.rotation.y = side * (hair === 0x483329 ? 0.39 : -0.22)
    head.rotation.x = hair === 0x483329 ? 0.06 : 0.17
    sphere(head, skin, 0, 0, 0, 0.125).scale.set(0.9, 1.32, 1)
    sphere(head, hair, 0, 0.053, -0.049, 0.13).scale.set(1, 1.18, 1)
    sphere(head, hair, 0, 0.118, 0.016, 0.121).scale.set(1, 0.66, 1)
    sphere(head, skin, 0, -0.006, 0.12, 0.022).scale.set(0.85, 1.58, 1.07)
    sphere(head, 0x763d30, 0, -0.061, 0.114, 0.026).scale.set(1.05, 0.21, 0.2)
    if (hair === 0x483329) {
      sphere(head, hair, 0, 0.15, -0.1, 0.093)
      cyl(person, 0xe8d1b0, 0, 0.608, 0, 0.135, 0.086)
    } else {
      sphere(head, ink, 0, 0.141, 0, 0.141).scale.y = 0.69
      cyl(head, ink, 0, 0.099, 0.089, 0.133, 0.013)
    }
    for (const d of [-1, 1]) {
      sphere(head, skin, d * 0.111, -0.006, -0.007, 0.024).scale.set(0.7, 1.49, 1)
      sphere(head, ink, d * 0.043, 0.022, 0.113, 0.014).scale.set(1, 0.66, 0.51)
      sphere(head, hair, d * 0.043, 0.045, 0.104, 0.021).scale.set(1.2, 0.25, 0.4)
      box(person, iron, d * 0.035, 0.36, 0.156, 0.011, 0.43, 0.013)
      sphere(person, 0x314151, d * 0.105, 0.041, 0.209, 0.096).scale.set(1, 1.08, 2.84)
      cyl(person, 0x314151, d * 0.105, -0.25, 0.413, 0.081, 0.57, 10, 1.14).rotation.x = -0.1
      sphere(person, ink, d * 0.105, -0.58, 0.49, 0.097).scale.set(1, 0.81, 1.55)
      cyl(person, jacket, d * 0.21, 0.368, 0.066, 0.075, 0.383).rotation.x = -0.33
      cyl(person, jacket, d * 0.179, 0.174, 0.244, 0.068, 0.284).rotation.x = -1.318
      sphere(person, skin, d * 0.166, 0.151, 0.401, 0.063)
    }
  }
  // Trucks, axle boxes and narrow running boards.
  box(root, ink, 0, 0.53, 0, 1.91, 0.22, 2 * length - 0.19)
  box(root, varnish, 0, 0.69, 0, 2.14, 0.11, 2 * length - 0.12)
  for (const end of [-1, 1]) {
    const truck = group(root, 0, 0, end * 2.35)
    for (const z of [-0.59, 0.59]) {
      across(truck, ink, 0, 0.32, z, 0.07, 1.64)
      for (const side of [-1, 1]) {
        across(truck, iron, side * 0.54, 0.32, z, 0.32, 0.155)
        across(truck, ink, side * 0.64, 0.32, z, 0.254, 0.065)
        box(truck, ink, side * 0.8, 0.36, z, 0.135, 0.245, 0.27)
        across(truck, iron, side * 0.89, 0.34, z, 0.095, 0.077)
      }
    }
    for (const side of [-1, 1]) {
      box(truck, iron, side * 0.76, 0.335, 0, 0.11, 0.11, 1.64)
      box(truck, ink, side * 0.8, 0.22, 0, 0.09, 0.042, 1.37)
    }
  }
  // Curved roof shoulders, raised clerestory and brass gong.
  function canopy(halfWidth, halfLength, base, rise, thickness) {
    const section = new T.Shape()
    section.moveTo(-halfWidth, 0)
    section.quadraticCurveTo(0, rise * 2, halfWidth, 0)
    section.lineTo(halfWidth, -thickness)
    section.lineTo(-halfWidth, -thickness)
    section.closePath()
    const geo = new T.ExtrudeGeometry(section, {
      depth: halfLength * 2,
      bevelSegments: 2,
      bevelSize: 0.019,
      bevelThickness: 0.035,
    })
    mesh(root, geo, roof, 0, base, -halfLength)
  }
  canopy(1.29, length + 0.035, 2.736, 0.198, 0.045)
  for (const side of [-1, 1]) {
    box(root, bronze, side * 1.211, 2.716, 0, 0.07, 0.063, 2 * length + 0.12)
    box(root, oak, side * 0.789, 2.976, 0, 0.122, 0.281, 2 * length - 1.02)
    for (let j = 0; j < 9; j++) {
      const dz = (2 * length - 1.12) / 9
      box(root, 0x324a40, side * 0.856, 2.99, (j - 4) * dz, 0.018, 0.151, dz - 0.058)
    }
    box(root, gold, side * 0.875, 2.934, 0, 0.04, 0.209, 4.14)
    plane(root, mats.car, side * 0.898, 2.934, 0, 4.08, 0.174).rotation.y = (side * Math.PI) / 2
  }
  box(root, oak, 0, 3.118, 0, 1.92, 0.091, 2 * length - 0.76)
  canopy(0.988, length - 0.372, 3.16, 0.049, 0.032)
  for (const end of [-1, 1]) {
    box(root, oak, 0, 2.982, end * (length - 0.55), 1.59, 0.27, 0.1)
    box(root, 0x344a39, 0, 2.99, end * (length - 0.49), 1.36, 0.156, 0.021)
  }
  cyl(root, ink, 0, 3.263, length - 1.05, 0.033, 0.17)
  mesh(
    root,
    new T.SphereGeometry(0.176, 24, 8, 0, 2 * Math.PI, 0, Math.PI / 2),
    bronze,
    0,
    3.32,
    length - 1.05,
  )
  // Individual sashes and translucent panes let the far street show through.
  for (const side of [-1, 1]) {
    const x = side * 1.034
    const span = front - rear
    box(root, wine, x, 1.12, center, 0.13, 0.81, span)
    box(root, cream, x, 2.617, center, 0.155, 0.09, span)
    box(root, oak, x, 1.552, center, 0.18, 0.067, span)
    box(root, 0xc2d5d6, x, 0.765, center, 0.15, 0.17, span)
    plane(root, mats.sideName, side * 1.115, 0.772, center, span - 0.15, 0.175).rotation.y =
      (side * Math.PI) / 2
    plane(root, marker, side * 1.108, 1.235, center + side * (span / 2 - 0.35), 0.32, 0.225).rotation.y =
      (side * Math.PI) / 2
    for (const y of [0.91, 1.451]) box(root, gold, side * 1.107, y, center, 0.017, 0.015, span - 0.15)
    for (const edge of [-1, 1]) {
      const z = center + edge * (span / 2 - 0.075)
      box(root, gold, side * 1.107, 1.18, z, 0.017, 0.418, 0.014)
      for (const dy of [-1, 1])
        box(
          root,
          gold,
          side * 1.107,
          1.18 + dy * 0.238,
          z - edge * 0.032,
          0.019,
          0.015,
          0.094,
        ).rotation.x = dy * edge * 0.785
    }
    for (let j = 0; j <= windows; j++) {
      const z = rear + (j * span) / windows
      box(root, cream, x, 2.085, z, 0.128, 1.066, 0.087)
      box(root, bronze, side * 1.105, 2.085, z, 0.022, 1.069, 0.029)
      if (j === windows) continue
      const mid = z + span / (windows * 2)
      const frame = group(root, x, 2.08, mid)
      frame.rotation.y = (side * Math.PI) / 2
      for (const edge of [-1, 1]) {
        box(frame, oak, edge * (span / windows / 2 - 0.072), 0, 0, 0.063, 1.018, 0.095)
        box(frame, oak, 0, edge * 0.476, 0, span / windows - 0.11, 0.06, 0.094)
      }
      plane(frame, mats.glazing, 0, 0, 0, span / windows - 0.19, 0.91)
    }
    box(root, varnish, side * 0.801, 1.108, center, 0.407, 0.065, span - 0.11)
    box(root, oak, side * 0.955, 1.331, center, 0.052, 0.445, span - 0.11)
  }
  for (const end of [-1, 1]) {
    const p = group(root)
    if (end < 0) p.rotation.y = Math.PI
    const cabinEnd = end > 0 ? front : -rear
    box(p, ink, 0, 0.609, length - 0.052, 2.17, 0.17, 0.147)
    for (const side of [-1, 1]) {
      box(p, wine, side * 0.684, 1.116, cabinEnd, 0.735, 0.82, 0.094)
      plane(p, mats.glazing, side * 0.675, 2.06, cabinEnd, 0.63, 1.04)
      box(p, oak, side * 0.319, 1.677, cabinEnd, 0.081, 1.964, 0.095)
    }
    box(p, varnish, 0, 2.61, cabinEnd, 2.18, 0.14, 0.108)
    if (end < 0 && !doubleEnded) {
      // The rear destination board hangs from the end gate.
      box(p, cream, 0, 1.136, length - 0.027, 1.59, 0.77, 0.048)
      plane(p, mats.destinationBoard, 0, 1.29, length + 0.004, 1.53, 0.35)
      plane(p, mats.terminusBoard, 0, 0.953, length + 0.004, 1.53, 0.278)
      for (const x of [-0.993, 0.993]) cyl(p, bronze, x, 2.16, length - 0.091, 0.025, 1.21, 8)
      // Folding diamond gate across the rear and a conductor's handrail.
      for (let j = -5; j <= 5; j++)
        for (const d of [-1, 1]) {
          box(p, ink, j * 0.17, 1.115, length - 0.089 + d * 0.015, 0.025, 0.791, 0.028).rotation.z =
            d * 0.224
        }
      for (const side of [-1, 1]) {
        cyl(p, bronze, side * 0.994, 1.31, length - 0.089, 0.037, 1.17)
        rim(p, 0x9b1c12, 0.97, length - 0.007, 0.078, 0.07).position.x = side * 0.838
      }
      continue
    }
    const dash = length - 0.145
    const span = dash - cabinEnd
    box(p, wine, 0, 1.087, dash, 2.133, 0.797, 0.116)
    box(p, cream, 0, 1.5, dash, 2.17, 0.067, 0.156)
    box(p, cream, 0, 2.584, dash, 2.14, 0.148, 0.14)
    for (const y of [0.76, 1.427]) box(p, gold, 0, y, dash + 0.065, 2.057, 0.024, 0.02)
    for (const x of [-1.028, -0.337, 0.337, 1.028]) box(p, varnish, x, 2.03, dash, 0.068, 1.046, 0.11)
    for (const x of [-0.688, 0, 0.688]) plane(p, mats.glazing, x, 2.024, dash, 0.617, 0.995)
    plane(p, marker, 0, 1.309, dash + 0.074, 0.23, 0.15)
    plane(p, mats.car, 0, 2.581, dash + 0.074, 1.87, 0.139)
    for (const side of [-1, 1]) {
      for (const x of [0.268, 0.986]) box(p, gold, side * x, 1.094, dash + 0.067, 0.013, 0.534, 0.014)
      for (const y of [0.827, 1.36]) box(p, gold, side * 0.627, y, dash + 0.067, 0.718, 0.012, 0.014)
    }
    if (!doubleEnded)
      for (const side of [-1, 1]) {
        plane(p, mats.terminusBoard, side * 0.632, 1.12, dash + 0.082, 0.66, 0.163)
        plane(p, mats.destinationBoard, side * 0.632, 0.942, dash + 0.082, 0.66, 0.151)
      }
    rim(p, ink, 1.024, dash + 0.091, 0.176, 0.127)
    rim(p, gold, 1.024, dash + 0.162, 0.14, 0.038)
    rim(p, 0xfff5ce, 1.024, dash + 0.185, 0.111, 0.02)
    for (let j = -8; j <= 8; j++)
      box(p, iron, j * 0.112, 0.353, dash + 0.038, 0.052, 0.42, 0.056).rotation.x = -0.32
    box(p, ink, 0, 0.165, dash + 0.105, 1.96, 0.076, 0.09)
    for (const side of [-1, 1]) {
      const mid = (dash + cabinEnd) / 2
      box(p, iron, side * 1.144, 0.507, mid, 0.417, 0.097, span + 0.081)
      box(p, 0xc3bba2, side * 1.351, 0.528, mid, 0.022, 0.036, span + 0.078)
      box(p, oak, side * 0.789, 0.94, mid, 0.506, 0.437, span)
      for (let j = 0; j < 4; j++)
        box(p, varnish, side * 1.045, 0.838 + j * 0.086, mid, 0.014, 0.012, span)
      box(p, cream, side * 1.046, 0.753, mid, 0.018, 0.103, span)
      if (number === 19 && end === 1) {
        seated(p, side, mid + 0.37, side > 0 ? 0xab4c31 : 0x355c58, 0xd29976, 0x483329)
        seated(p, side, mid - 0.45, side > 0 ? 0x284459 : 0xc09453, 0x995e40, 0x211918)
      }
      for (let j = 0; j < 5; j++) {
        box(p, varnish, side * 0.559, 1.209 + j * 0.077, mid, 0.057, 0.07, span)
        box(p, oak, side * (0.637 + 0.09 * j), 1.172, mid, 0.085, 0.047, span)
      }
      for (let j = 0; j < 5; j++) {
        const z = cabinEnd + (j * span) / 4
        cyl(p, bronze, side * 1.062, 1.654, z, 0.026, 2.001)
        for (const y of [1.202, 2.439]) cyl(p, ink, side * 1.062, y, z, 0.036, 0.072)
        for (const d of [-1, 1])
          if (j + d >= 0 && j + d <= 4)
            box(p, bronze, side * 1.061, 2.523, z + d * 0.104, 0.033, 0.337, 0.029).rotation.x = d * 0.78
      }
    }
    // A grip person stands between the benches, hands at the two handles.
    if (number === 19 && end === 1) {
      const driver = group(p, 0, 0, cabinEnd + 0.52)
      const coat = 0x24384a,
        skin = 0xb67c56
      for (const side of [-1, 1]) {
        cyl(driver, ink, side * 0.116, 1.125, 0, 0.091, 0.798)
        cyl(driver, coat, side * 0.239, 1.683, 0.12, 0.074, 0.503).rotation.x = -0.5
        cyl(driver, coat, side * 0.239, 1.541, 0.432, 0.067, 0.44).rotation.x = 1.43
        sphere(driver, skin, side * 0.239, 1.573, 0.655, 0.073)
        cyl(driver, iron, side * 0.239, 1.215, 0.711, 0.027, 0.92)
      }
      sphere(driver, coat, 0, 1.725, 0, 0.278).scale.set(0.95, 1.28, 0.667)
      cyl(driver, skin, 0, 2.038, 0, 0.084, 0.17)
      sphere(driver, skin, 0, 2.216, 0.029, 0.155).scale.set(0.93, 1.23, 1)
      sphere(driver, coat, 0, 2.355, 0.019, 0.164).scale.y = 0.58
      box(driver, coat, 0, 2.353, 0.159, 0.269, 0.024, 0.163)
      box(driver, gold, 0, 2.394, 0.17, 0.058, 0.043, 0.016)
      box(driver, ink, 0, 2.25, 0.184, 0.061, 0.013, 0.013)
      sphere(driver, skin, 0, 2.207, 0.181, 0.025).scale.y = 1.44
      sphere(driver, 0x59392e, 0, 2.151, 0.172, 0.038).scale.set(1, 0.25, 0.25)
      for (const side of [-1, 1])
        sphere(driver, ink, side * 0.062, 2.247, 0.168, 0.049).scale.set(1, 0.64, 0.4)
    }
  }
  return batch(root)
}
