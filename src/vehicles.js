import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { batch, box, cyl, mesh, plane } from './mesh.js'

// Front is local -Z. The wheelbase and bumper length stay within the
// intersection clearances used by Crossing. Dimensions are in metres.
const shapes = [
  // half-width, belt, roof, windscreen base, roof front/back, backlight base
  [0.925, 0.933, 1.46, -1.24, -0.425, 0.62, 1.65],
  [0.966, 1.045, 1.718, -1.19, -0.475, 1.51, 1.93],
  [0.894, 0.952, 1.51, -1.31, -0.403, 1.238, 1.885],
  [0.954, 1.043, 1.578, -1.27, -0.535, 1.025, 1.95],
]
const paintColors = [
  0xe3e3df, 0x354b63, 0x8d2423, 0xaaaeb3, 0x222831, 0x5a6966, 0xd4c9b4, 0x617b95, 0x575c66, 0xedece8,
  0xafc0c7, 0x323436,
]
const rubber = 0x17191d,
  trim = 0x25292d,
  chrome = 0xbac1c7
const series = (n, fn) => Array.from({ length: n + 1 }, (_, i) => fn(i / n))
const blend = (a, b, t) => a + (b - a) * t

// One shared reflection environment. The bright sky, facade bands and
// dark pavement move across curved panels as the player passes.
function streetLight(t) {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 512
  const c = canvas.getContext('2d')
  const sky = c.createLinearGradient(0, 0, 0, 512)
  for (const [y, color] of [
    [0, '#5490d9'],
    [0.37, '#bddfff'],
    [0.49, '#fcf3df'],
    [0.51, '#8c8886'],
    [0.69, '#49484b'],
    [1, '#191b20'],
  ])
    sky.addColorStop(y, color)
  c.fillStyle = sky
  c.fillRect(0, 0, 1024, 512)
  for (let i = 0; i < 4; i++) {
    const x = 256 * i,
      h = i % 2 ? 142 : 103
    c.drawImage((i % 2 ? t.shops : t.houses).image, x, 259 - h, 219, h)
    c.drawImage(t.tree.image, x + 175, 170, 79, 91)
  }
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.mapping = T.EquirectangularReflectionMapping
  return map
}

function sheet(root, mat, rows, flip = false) {
  const n = rows[0].length,
    indices = []
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(rows.flat(2), 3))
  for (let y = 1; y < rows.length; y++)
    for (let x = 1; x < n; x++) {
      const i = (y - 1) * n + x - 1
      const face = [i, i + n, i + 1, i + 1, i + n, i + n + 1]
      indices.push(...(flip ? face.reverse() : face))
    }
  if (mat.isMaterial)
    geometry.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(n * rows.length * 2), 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  mesh(root, geometry, mat)
}

function rounded(root, mat, x, y, z, w, h, l, r) {
  return mesh(root, new RoundedBoxGeometry(w, h, l, 1, r), mat, x, y, z)
}

// Original fastback and sensor shapes based on Waymo's fifth-generation
// I-PACE illustration. The lettering stays legible from the grip platform.
function waymoBadge() {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 112
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#f9fafb'
  ctx.fillRect(0, 0, 512, 112)
  ctx.lineWidth = 20
  ctx.lineCap = 'round'
  for (const [x, color] of [
    [21, '#00b681'],
    [69, '#1566fc'],
  ]) {
    ctx.strokeStyle = color
    ctx.beginPath()
    ctx.moveTo(x, 24)
    ctx.lineTo(x + 24, 87)
    ctx.lineTo(x + 48, 24)
    ctx.stroke()
  }
  ctx.font = 'bold 78px Arial'
  ctx.fillStyle = '#273946'
  ctx.fillText('WAYMO', 146, 85, 345)
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return new T.MeshBasicMaterial({ map })
}

function waymoEquipment(root, mats, distant, roof) {
  const white = 0xf2f3f5,
    dark = 0x142231
  for (const side of [-1, 1]) {
    box(root, dark, side * 0.48, roof + 0.055, 0.18, 0.105, 0.13, 1.04)
    for (const z of [-1.42, 1.915]) {
      const x = side * (z < 0 ? 0.968 : 0.898)
      rounded(root, white, x, 0.907, z, 0.255, 0.256, 0.45, 0.085)
      rounded(root, dark, x + side * 0.034, 0.91, z, 0.231, 0.18, 0.409, 0.067)
      if (!distant) {
        cyl(root, 0x36536a, x + side * 0.151, 0.918, z - 0.048, 0.049, 0.015, 12).rotation.z =
          Math.PI / 2
        cyl(root, 0x091625, x + side * 0.162, 0.918, z - 0.048, 0.033, 0.011, 12).rotation.z =
          Math.PI / 2
      }
    }
    plane(root, mats.waymo, side * 0.973, 0.708, -0.412, 0.86, 0.19).rotation.y = (side * Math.PI) / 2
  }
  rounded(root, dark, 0, roof + 0.114, 0.129, 1.36, 0.128, 1.295, 0.061)
  rounded(root, white, 0, roof + 0.17, 0.129, 1.377, 0.097, 1.307, 0.046)
  rounded(root, dark, 0, roof + 0.212, 0.129, 1.327, 0.089, 1.269, 0.04)
  for (const [y, r, h, mat, taper] of [
    [0.26, 0.601, 0.091, white, 0.83],
    [0.359, 0.398, 0.116, dark, 0.9],
    [0.418, 0.365, 0.033, white, 0.92],
    [0.51, 0.226, 0.16, mats.glass, 1],
    [0.609, 0.23, 0.043, white, 0.84],
    [0.637, 0.131, 0.02, 0xdde4e9, 0.79],
  ])
    cyl(root, mat, 0, roof + y, 0.04, r, h, distant ? 12 : 32, taper)
  if (!distant)
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6
      box(
        root,
        white,
        Math.sin(a) * 0.38,
        roof + 0.35,
        0.04 + Math.cos(a) * 0.38,
        0.038,
        0.112,
        0.031,
      ).rotation.y = a
    }
  // Rear camera bar and the graphic on the hatch glass.
  rounded(root, dark, 0, 1.035, 2.064, 1.55, 0.111, 0.165, 0.047)
  plane(root, mats.waymo, 0, 1.329, 1.676, 0.832, 0.182).rotation.x = -0.94
}

function autoBody(type, mats, distant) {
  const root = new T.Group()
  const [w, belt, roof, front, a, b, rear] = shapes[type]
  const suv = type === 1 || type === 3
  const end = 2.015,
    radius = suv ? 0.36 : 0.329
  const axle = 1.365
  const { paint, glass, lens } = mats
  // Shoulder, door scallop and rolled sill. The lower edge follows the
  // cut-outs for both wheels, including the short vertical legs of each arch.
  const top = (z) =>
    belt + 0.041 * z - 0.14 * Math.max(0, -z - 1.24) ** 2 - 0.051 * Math.max(0, z - 1.44)
  const width = (z) =>
    w - 0.098 * (Math.abs(z) / end) ** 8 + 0.016 * Math.exp(-(((Math.abs(z) - axle) / 0.45) ** 2))
  const lip = radius + 0.062
  const arch = (z) =>
    Math.abs(Math.abs(z) - axle) < lip
      ? radius + Math.sqrt(Math.max(0, lip * lip - (Math.abs(z) - axle) ** 2))
      : 0.175
  const zs = [-end, -1.975, -1.91, -1.865]
  for (const side of [-1, 1]) {
    zs.push(
      side * axle - lip - 0.005,
      ...series(distant ? 5 : 16, (u) => side * axle - lip * 0.999 * Math.cos(u * Math.PI)),
      side * axle + lip + 0.005,
    )
    if (side < 0) zs.push(-0.8, -0.42, 0, 0.43, 0.81)
  }
  zs.push(1.865, 1.91, 1.975, end)
  const bodyZ = [...zs, front, rear].sort((a, b) => a - b)
  const profile = (z, bottom) => [
    [width(z) - 0.062, bottom],
    [width(z) - 0.016, blend(bottom, top(z), 0.12)],
    [width(z) + 0.003, blend(bottom, top(z), 0.235)],
    [width(z) - 0.012, blend(bottom, top(z), 0.32)],
    [width(z) + 0.001, blend(bottom, top(z), 0.6)],
    [width(z) + 0.007, blend(bottom, top(z), 0.74)],
    [width(z) - 0.002, blend(bottom, top(z), 0.78)],
    [width(z), blend(bottom, top(z), 0.88)],
    [width(z) - 0.027, blend(bottom, top(z), 0.968)],
    [width(z) - 0.076, top(z)],
  ]
  box(root, rubber, 0, 0.265, 0, 1.55, 0.236, 4.055)
  for (const side of [-1, 1]) {
    sheet(
      root,
      paint,
      bodyZ.map((z) => {
        const section = profile(z, arch(z))
        return (distant ? [section[0], section[2], section[7], section[9]] : section).map(([x, y]) => [
          side * x,
          y,
          z,
        ])
      }),
      side === 1,
    )
    if (distant) {
      for (const z of [-axle, axle]) {
        cyl(root, rubber, side * (w - 0.103), radius, z, radius + 0.018, 0.213, 10).rotation.z =
          Math.PI / 2
        cyl(root, 0x86898d, side * (w + 0.009), radius, z, radius * 0.64, 0.009, 8).rotation.z =
          Math.PI / 2
      }
      continue
    }
    for (const z of [-axle, axle]) {
      const archRows = series(20, (u) => {
        const t = Math.PI * u
        const dz = -lip * Math.cos(t),
          y = radius + lip * Math.sin(t)
        const x = side * (width(z + dz) + 0.006)
        return [
          [side * 0.66, y, z + dz],
          [x, y, z + dz],
          [x, y + (suv ? 0.041 : 0.013) * Math.sin(t), z + dz * (suv ? 1.09 : 1.035)],
        ]
      })
      sheet(root, suv ? trim : rubber, archRows)
      cyl(root, rubber, side * (w - 0.155), radius, z, lip - 0.007, 0.14, 24).rotation.z = Math.PI / 2
    }
    box(root, suv ? trim : paint, side * (w - 0.021), 0.197, 0, 0.067, 0.102, 1.954)
    box(root, suv ? chrome : trim, side * (w + 0.014), 0.192, 0, 0.011, 0.018, 1.92)
    for (const z of [-0.96, 0.075, 0.981]) {
      const seam = profile(z, 0.196)
      sheet(
        root,
        trim,
        seam.map(([x, y], i) => {
          const dz = z + (i / (seam.length - 1) - 0.3) * (z > 0.9 ? 0.32 : -0.053)
          return [
            [side * (x + 0.007), y, dz],
            [side * (x + 0.007), y, dz + 0.01],
          ]
        }),
      )
    }
    for (const z of [-0.1, 0.956]) {
      rounded(root, trim, side * (width(z) + 0.002), top(z) - 0.132, z, 0.037, 0.041, 0.181, 0.016)
      box(root, chrome, side * (width(z) + 0.022), top(z) - 0.124, z, 0.014, 0.021, 0.157)
    }
  }
  // Curved noses and tails join the flanks at the same section.
  for (const k of [-1, 1]) {
    const tail = k > 0
    const section = profile(k * end, 0.175)
    const level = top(k * end)
    const shape = [-0.072, -0.014, 0.006, 0.008, -0.033, -0.021, -0.022, -0.015, -0.028, -0.067]
    const faceZ = (u, depth = 0) => k * (end + (0.211 + depth) * (1 - 0.24 * u * u - 0.76 * u ** 6))
    const row = (u, i) => [u * section[i][0], section[i][1], faceZ(u, shape[i])]
    // Sample the curved bumper so lamps, intakes and trim sit on the skin.
    function skin(u, y, offset) {
      const i =
        y >= level
          ? section.length - 1
          : Math.max(
              1,
              section.findIndex((pair) => pair[1] >= y),
            )
      const t = T.MathUtils.clamp((y - section[i - 1][1]) / (section[i][1] - section[i - 1][1]), 0, 1)
      return [
        u * blend(section[i - 1][0], section[i][0], t),
        y,
        faceZ(u, blend(shape[i - 1], shape[i], t)) + k * offset,
      ]
    }
    sheet(
      root,
      paint,
      (distant ? [0, 2, 7, 9] : section.map((_, i) => i)).map((i) =>
        series(distant ? 6 : 20, (t) => row(t * 2 - 1, i)),
      ),
      k > 0,
    )
    const hood = series(distant ? 2 : 9, (t) =>
      series(distant ? 6 : 20, (s) => {
        const u = s * 2 - 1,
          z = blend(k * end, tail ? rear : front, t)
        return [
          u * (width(z) - 0.076),
          top(z) + 0.048 * (1 - u * u) * Math.min(1, t * 4),
          blend(faceZ(u, shape.at(-1)), tail ? rear : front, t),
        ]
      }),
    )
    sheet(root, paint, hood, tail)
    // Trim is laid on the face in narrow strips so it wraps the corners.
    function fascia(mat, lo, hi, y, h, offset = 0.018, sweep = 0, taper = 1) {
      const band = series(10, (t) => {
        const u = blend(lo, hi, t),
          r = y + sweep * t
        return [skin(u, r, offset), skin(u, r + h * blend(1, taper, t), offset)]
      })
      sheet(root, mat, band, (hi - lo) * k < 0)
    }
    // The active lens overlays the outside end of each lamp cluster.
    for (const side of [-1, 1])
      fascia(
        side < 0 ? mats.left : mats.right,
        side * 0.67,
        side * 0.99,
        level - 0.18,
        0.092,
        0.062,
        0.056,
        0.79,
      )
    if (distant) {
      for (const side of [-1, 1])
        fascia(
          tail ? mats.brake : lens,
          side * 0.47,
          side * 0.975,
          level - 0.2,
          tail ? 0.093 : 0.062,
          0.042,
          0.067,
        )
      if (!tail) fascia(rubber, -0.496, 0.496, 0.322, level - 0.489, 0.061)
      box(root, 0xd2d2cd, 0, tail ? level - 0.4 : 0.44, k * 2.262, 0.32, 0.15, 0.045)
      continue
    }
    function outline(mat, points, offset = 0.016) {
      const rows = []
      for (let i = 1; i < points.length; i++) {
        const [u0, y0] = points[i - 1],
          [u1, y1] = points[i]
        const steps = Math.ceil((y1 - y0) / 0.042)
        for (let j = i === 1 ? 0 : 1; j <= steps; j++) {
          const u = blend(u0, u1, j / steps),
            y = blend(y0, y1, j / steps)
          rows.push(series(16, (t) => skin((2 * t - 1) * u, y, offset)))
        }
      }
      sheet(root, mat, rows, tail)
    }
    outline(trim, [
      [0.93, 0.172],
      [0.975, 0.234],
      [0.854, suv ? 0.319 : 0.259],
    ])
    fascia(chrome, -0.81, 0.81, 0.226, 0.015, 0.023)
    if (!tail) {
      const high = level - 0.126
      const grille = suv
        ? [
            [0.32, 0.412],
            [0.488, 0.474],
            [0.542, high - 0.043],
            [0.486, high],
          ]
        : type === 0
          ? [
              [0.47, 0.31],
              [0.52, 0.347],
              [0.426, 0.491],
              [0.523, high],
            ]
          : [
              [0.462, 0.298],
              [0.612, 0.39],
              [0.41, 0.526],
            ]
      outline(chrome, grille, 0.024)
      outline(
        0x10141a,
        grille.map(([u, y]) => [u - 0.026, y + (y > 0.51 ? -0.013 : 0.014)]),
        0.031,
      )
      for (let i = 1; i < grille.length; i++) {
        const [lo, y0] = grille[i - 1],
          [hi, y1] = grille[i]
        for (let y = y0 + 0.02; y < y1 - 0.012; y += 0.037) {
          const span = blend(lo, hi, (y - y0) / (y1 - y0)) - 0.038
          fascia(suv ? 0x62656a : 0x45474a, -span, span, y, 0.008, 0.038)
        }
      }
      if (suv) fascia(rubber, -0.685, 0.685, 0.334, 0.062, 0.022)
    } else {
      outline(
        0x34343a,
        [
          [0.22, level - 0.521],
          [0.45, level - 0.279],
          [0.49, level - 0.256],
        ],
        0.012,
      )
      outline(
        paint,
        [
          [0.214, level - 0.518],
          [0.437, level - 0.281],
          [0.48, level - 0.26],
        ],
        0.019,
      )
      fascia(chrome, -0.56, 0.56, level - 0.257, 0.021, 0.022)
      fascia(trim, -0.56, 0.56, level - 0.266, 0.009, 0.021)
      fascia(trim, -0.83, 0.83, 0.392, 0.011, 0.013)
      if (type === 2) fascia(0x741221, -0.57, 0.57, level - 0.135, 0.055, 0.024)
    }
    for (const side of [-1, 1]) {
      const l = tail ? level - 0.233 : level - 0.217
      fascia(trim, side * 0.466, side * 0.995, l - 0.012, 0.152, 0.024, 0.102, 0.57)
      fascia(tail ? 0x920c20 : 0x78838d, side * 0.477, side, l, 0.135, 0.031, 0.097, 0.54)
      fascia(tail ? mats.brake : lens, side * 0.485, side * 0.989, l + 0.091, 0.024, 0.041, 0.049, 0.81)
      fascia(tail ? mats.brake : chrome, side * 0.5, side * 0.947, l + 0.017, 0.015, 0.044, 0.09)
      fascia(tail ? 0xeee6db : 0xf0f6ff, side * 0.557, side * 0.735, l + 0.049, 0.037, 0.046, 0.034, 0.8)
      const corner = k * end
      for (const [mat, offset, h] of [
        [tail ? 0x990f2a : trim, 0, 0.084],
        [tail ? mats.brake : 0xf7a638, 0.042, 0.021],
      ]) {
        sheet(
          root,
          mat,
          series(6, (t) => {
            const z = corner - k * 0.241 * t
            const y = l + 0.094 + 0.082 * t + offset
            const face = skin(side, y, 0)
            const x = face[0] + side * (width(z) - width(corner) + 0.012)
            return [
              [x, y, z],
              [x, y + h * (1 - t * 0.92), z],
            ]
          }),
        )
      }
      if (tail) {
        fascia(0x9b121d, side * 0.67, side * 0.93, 0.334, 0.035, 0.019, 0.006)
        if (type !== 2) {
          const x = side * 0.51
          rounded(root, chrome, x, 0.236, 2.158, 0.227, 0.089, 0.087, 0.038)
          rounded(root, rubber, x, 0.236, 2.187, 0.194, 0.061, 0.051, 0.027)
        }
      } else {
        fascia(trim, side * 0.658, side * 0.913, 0.317, 0.127, 0.026, 0.037, 1.17)
        fascia(lens, side * 0.702, side * 0.859, 0.358, 0.019, 0.034, 0.016)
      }
    }
    const plateY = tail ? level - 0.394 : 0.444
    const plateZ = skin(0, plateY, 0.041)[2]
    box(root, rubber, 0, plateY, plateZ, 0.358, 0.182, 0.037)
    plane(root, mats.plates[type], 0, plateY, plateZ + k * 0.02, 0.322, 0.152).rotation.y = tail
      ? 0
      : Math.PI
    const badgeY = level - (tail ? 0.143 : 0.126)
    const badgeZ = skin(0, badgeY, 0.038)[2]
    for (const [r, depth, m] of [
      [0.047, 0, chrome],
      [0.036, 0.009, trim],
    ])
      cyl(root, m, 0, badgeY, badgeZ + k * depth, r, 0.015).rotation.x = Math.PI / 2
    box(root, chrome, 0, badgeY, badgeZ + k * 0.017, 0.063, 0.011, 0.01)
  }
  // A single greenhouse profile defines the roof, glass, seals and pillars.
  const sideX = (t) => w - 0.076 - 0.155 * t + 0.018 * Math.sin(t * Math.PI)
  const line = (k, t) =>
    (k < 0 ? blend(front, a, t) : blend(rear, b, t)) + k * 0.065 * Math.sin(Math.PI * t)
  const sidePoint = (side, z, t, proud = 0) => [
    side * (sideX(t) + proud + 0.024 * Math.sin(Math.PI * t) * (1 - z * z * 0.43)),
    blend(top(z), roof - 0.047, t),
    z,
  ]
  for (const k of [-1, 1]) {
    const pane = (t, u) => {
      const z = line(k, t)
      return [
        u * sideX(t),
        blend(top(z), roof - 0.047, t) + (1 - u * u) * 0.048,
        z + k * 0.053 * (1 - u * u) * Math.sin(t * Math.PI),
      ]
    }
    if (distant) {
      sheet(
        root,
        glass,
        series(3, (t) => series(6, (u) => pane(t, 2 * u - 1))),
        k > 0,
      )
      continue
    }
    for (const [start, finish, mat] of [
      [0, 0.075, trim],
      [0.075, 0.931, glass],
      [0.931, 1, trim],
    ])
      sheet(
        root,
        mat,
        series(6, (t) => series(12, (v) => pane(blend(start, finish, t), 2 * v - 1))),
        k > 0,
      )
    for (const side of [-1, 1]) {
      sheet(
        root,
        paint,
        series(8, (t) => [pane(t, side * 0.947), sidePoint(side, line(k, t), t, 0.022)]),
        k * side > 0,
      )
    }
  }
  sheet(
    root,
    paint,
    series(8, (t) =>
      series(12, (v) => {
        const u = 2 * v - 1
        return [
          u * sideX(1),
          roof - 0.047 + (1 - u * u) * 0.048 + 0.042 * Math.sin(t * Math.PI),
          blend(a, b, t),
        ]
      }),
    ),
  )
  for (const side of [-1, 1]) {
    if (distant) {
      sheet(
        root,
        glass,
        series(3, (t) => [sidePoint(side, line(-1, t), t), sidePoint(side, line(1, t), t)]),
        side < 0,
      )
      continue
    }
    // The side glass follows the curved door tops, including a dark B-pillar.
    const bands = (t) => {
      const left = line(-1, t),
        right = line(1, t)
      return [
        left,
        left + 0.055,
        left + 0.078,
        0.009 - t * 0.052,
        0.121 - t * 0.052,
        right - (suv ? 0.62 : 0.27) - 0.053,
        right - (suv ? 0.62 : 0.27),
        right - (suv ? 0.216 : 0.149),
        right,
      ]
    }
    const materials = [paint, trim, glass, rubber, glass, trim, glass, paint]
    for (const [i, m] of materials.entries()) {
      for (const [lo, hi, mat] of [
        [0, 0.056, m === paint ? paint : chrome],
        [0.056, 0.92, m],
        [0.92, 1, paint],
      ]) {
        sheet(
          root,
          mat,
          series(5, (t) => {
            const v = blend(lo, hi, t),
              xs = bands(v)
            return [sidePoint(side, xs[i], v), sidePoint(side, xs[i + 1], v)]
          }),
          side < 0,
        )
      }
    }
    if (type === 1) {
      for (const z of [-0.28, 1.31])
        rounded(root, trim, side * 0.607, roof + 0.017, z, 0.089, 0.122, 0.16, 0.027)
      rounded(root, trim, side * 0.607, roof + 0.072, 0.52, 0.06, 0.06, 1.89, 0.029)
      box(root, chrome, side * 0.638, roof + 0.078, 0.52, 0.009, 0.026, 1.73)
    }
    const z = front + 0.34,
      y = top(z) + 0.098
    box(root, trim, side * (w - 0.032), y - 0.036, z, 0.197, 0.056, 0.085)
    rounded(root, paint, side * (w + 0.067), y, z, 0.202, 0.114, 0.143, 0.049)
    rounded(root, trim, side * (w + 0.067), y, z + 0.059, 0.186, 0.106, 0.05, 0.023)
    box(root, glass, side * (w + 0.067), y, z + 0.086, 0.152, 0.071, 0.011)
    box(root, chrome, side * (w + 0.168), y - 0.015, z, 0.009, 0.014, 0.064)
  }
  if (type === 3) waymoEquipment(root, mats, distant, roof)
  if (distant) return batch(root)
  if (type !== 0) rounded(root, paint, 0, roof - 0.021, b + 0.079, 1.381, 0.062, 0.253, 0.025)
  box(root, mats.brake, 0, roof - 0.042, b + 0.092, 0.41, 0.024, 0.028)
  rounded(root, paint, 0, roof + 0.055, b - 0.27, 0.067, 0.074, 0.163, 0.03)
  // Parked wipers and the lower edge of the windscreen.
  for (const side of [-1, 1]) {
    const wiper = box(root, rubber, side * 0.357, top(front) + 0.092, front + 0.039, 0.6, 0.015, 0.021)
    wiper.rotation.y = side * 0.081
    wiper.rotation.z = -side * 0.016
  }
  return batch(root)
}

// A wheel is shared by every instance. Its axis is X, with the finished
// face pointing outward. Rotate the wheel by distance travelled / radius.
function wheel(spokes) {
  const root = new T.Group()
  const disc = (m, x, r, h) => (cyl(root, m, x, 0, 0, r, h, 24).rotation.z = Math.PI / 2)
  const tire = [
    [0.598, -0.31],
    [0.87, -0.305],
    [0.975, -0.237],
    [1, -0.159],
    [1, 0.159],
    [0.975, 0.235],
    [0.89, 0.307],
    [0.687, 0.337],
    [0.59, 0.309],
  ]
  mesh(
    root,
    new T.LatheGeometry(
      tire.map(([r, y]) => new T.Vector2(r, y)),
      28,
    ),
    rubber,
  ).rotation.z = -Math.PI / 2
  disc(0x12141a, 0.245, 0.673, 0.074)
  disc(0x64666a, 0.285, 0.462, 0.018)
  mesh(root, new T.TorusGeometry(0.637, 0.034, 4, 28), chrome, 0.32).rotation.y = Math.PI / 2
  for (let i = 0; i < spokes; i++) {
    const t = (i * 2 * Math.PI) / spokes
    box(
      root,
      spokes === 5 ? 0x949ba1 : 0xb6bdc2,
      0.324,
      0.361 * Math.cos(t),
      0.361 * Math.sin(t),
      0.05,
      0.561,
      spokes === 5 ? 0.148 : 0.093,
    ).rotation.x = t + 0.17
    box(root, 0x828d93, 0.331, 0.405 * Math.cos(t), 0.405 * Math.sin(t), 0.044, 0.49, 0.055).rotation.x =
      t - 0.22
  }
  disc(chrome, 0.341, 0.187, 0.067)
  disc(0x353941, 0.38, 0.103, 0.019)
  return batch(root).children[0].geometry
}

function plate(id) {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 128
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#e6e6df'
  ctx.fillRect(0, 0, 256, 128)
  ctx.textAlign = 'center'
  ctx.fillStyle = '#bd3534'
  ctx.font = 'italic 33px serif'
  ctx.fillText('California', 128, 36)
  ctx.fillStyle = '#173353'
  ctx.font = 'bold 61px monospace'
  ctx.fillText(id, 128, 102, 235)
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return new T.MeshStandardMaterial({ map })
}

export function fleet(parent, t) {
  const envMap = streetLight(t)
  const materials = {
    paint: new T.MeshPhysicalMaterial({
      color: 0xffffff,
      metalness: 0.56,
      roughness: 0.18,
      clearcoat: 1,
      clearcoatRoughness: 0.056,
      envMap,
      envMapIntensity: 1.92,
      side: T.DoubleSide,
    }),
    glass: new T.MeshPhongMaterial({
      color: 0x14202a,
      envMap,
      reflectivity: 0.245,
      combine: T.MixOperation,
      side: T.DoubleSide,
    }),
    left: new T.MeshBasicMaterial({ color: 0xffaa12, side: T.DoubleSide }),
    right: new T.MeshBasicMaterial({ color: 0xffaa12, side: T.DoubleSide }),
    brake: new T.MeshBasicMaterial({ side: T.DoubleSide }),
    lens: new T.MeshBasicMaterial({ color: 0xfffbe1, side: T.DoubleSide }),
    trim: new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.48,
      metalness: 0.14,
      envMap,
      side: T.DoubleSide,
    }),
    waymo: waymoBadge(),
    plates: ['8PCJ217', '7MHT405', '9HYD328', '9SF6028'].map(plate),
  }
  const batches = []
  function instances(geometry, material, capacity = 120) {
    const obj = new T.InstancedMesh(geometry, material, capacity)
    obj.count = 0
    obj.castShadow = material === materials.paint || material === materials.glass
    obj.receiveShadow = true
    obj.frustumCulled = false
    obj.instanceMatrix.setUsage(T.DynamicDrawUsage)
    if (material === materials.paint || material === materials.brake) obj.setColorAt(0, new T.Color())
    parent.add(obj)
    batches.push(obj)
    return obj
  }
  // Distant cars reuse the same profiles with fewer panel sections.
  const models = [false, true].map((distant) =>
    shapes.map((_, i) =>
      autoBody(i, materials, distant).children.map(({ geometry, material }) =>
        instances(geometry, material.vertexColors ? materials.trim : material),
      ),
    ),
  )
  const rims = [5, 7].map((n) => instances(wheel(n), materials.trim, 480))
  for (const wheels of rims) wheels.castShadow = true
  const local = new T.Object3D(),
    matrix = new T.Matrix4(),
    point = new T.Vector3(),
    sceneBounds = new T.Frustum()
  const color = new T.Color()
  return {
    begin(camera) {
      camera.updateMatrixWorld()
      sceneBounds.setFromProjectionMatrix(
        matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
      )
      for (const obj of batches) obj.count = 0
    },
    add(transform, kind, shade, eye, travel = 0, braking = false, blink = 0) {
      point.setFromMatrixPosition(transform)
      point.y += 0.85
      // Keep cars just outside the frame when their shadows can still reach it.
      if (sceneBounds.planes.some((p) => p.distanceToPoint(point) < -4.5)) return
      const distant = point.distanceToSquared(eye) > 57 ** 2
      for (const obj of models[distant ? 1 : 0][kind]) {
        if (obj.material === materials.left && blink !== -1 && blink !== 2) continue
        if (obj.material === materials.right && blink !== 1 && blink !== 2) continue
        obj.setMatrixAt(obj.count, transform)
        if (obj.instanceColor)
          obj.setColorAt(
            obj.count,
            color.setHex(
              obj.material === materials.brake ? (braking ? 0xff483b : 0xc11920) : paintColors[shade],
            ),
          )
        obj.count++
      }
      if (distant) return
      const wheels = rims[(shade + kind) % 2]
      const r = kind === 1 || kind === 3 ? 0.36 : 0.329
      for (const side of [-1, 1])
        for (const z of [-1.365, 1.365]) {
          local.position.set(side * (shapes[kind][0] - 0.105), r, z)
          local.rotation.set(-travel / r, side < 0 ? Math.PI : 0, 0, 'XYZ')
          local.scale.setScalar(r)
          local.updateMatrix()
          wheels.setMatrixAt(wheels.count++, matrix.multiplyMatrices(transform, local.matrix))
        }
    },
    commit() {
      for (const obj of batches) {
        obj.visible = obj.count > 0
        if (!obj.visible) continue
        obj.instanceMatrix.needsUpdate = true
        if (obj.instanceColor) obj.instanceColor.needsUpdate = true
      }
    },
    dispose() {
      for (const obj of batches) obj.dispose()
      for (const m of Object.values(materials).flat()) {
        m.map?.dispose()
        m.dispose()
      }
      envMap.dispose()
    },
  }
}
