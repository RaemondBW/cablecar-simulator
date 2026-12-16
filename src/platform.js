import * as T from 'three'
import { batch, box, cyl, group, mesh, plane, sign } from './mesh.js'

// Mottling and fine scratches break up specular highlights on the cast
// parts. A fixed seed keeps the wear in the same place on every run.
function wornSurface() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const ctx = canvas.getContext('2d')
  let seed = 619
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const pixels = ctx.createImageData(512, 512)
  for (let i = 0; i < pixels.data.length; i += 4) {
    const value = 172 + rand() * 76
    pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = value
    pixels.data[i + 3] = 255
  }
  ctx.putImageData(pixels, 0, 0)
  for (let i = 0; i < 1600; i++) {
    const x = rand() * 512,
      y = rand() * 512
    ctx.beginPath()
    ctx.strokeStyle = rand() > 0.45 ? '#ffffff66' : '#150f0038'
    ctx.moveTo(x, y)
    ctx.lineTo(x + (rand() - 0.5) * 16, y + rand() ** 4 * 50)
    ctx.stroke()
  }
  const texture = new T.CanvasTexture(canvas)
  texture.anisotropy = 4
  return texture
}

// The open section runs ahead of the grip person. The levers are carried
// by the floor, between the backs of two outward-facing benches.
export function platform(root, clickable, fittings) {
  const { round, stud, tube, std, iron, steel, bronze, brass, varnish, dark, wine, black } = fittings
  const aisle = group(root)
  const fixed = group(root)
  const wear = wornSurface()
  const worn = { map: wear, roughnessMap: wear, bumpMap: wear, bumpScale: 0.0012 }
  const enamel = std(0xd79a4c, 0.13, 0.56, worn)
  const slat = std(0xc58746, 0.08, 0.54, worn)
  const shadow = std(0x100f0d, 0, 0.98)
  const mat = std(0x353637, 0.1, 0.84, worn)
  const red = std(0xfb2f18, 0.26, 0.45, worn)
  const casting = std(0x303a40, 0.52, 0.52, worn)
  const blued = std(0x292f38, 0.64, 0.4, worn)
  const nickel = std(0xd5d3c7, 0.84, 0.28)
  const warmSteel = std(0x948f87, 0.73, 0.48, worn)
  const gripMetal = std(0xc8c9c3, 0.78, 0.34, { roughnessMap: wear })
  // Fine milling marks catch the light on the worn handholds.
  const stripes = new Uint8Array(128 * 4)
  for (let j = 0; j < 128; j++) {
    const v = [158, 214, 252, 233][j % 4]
    stripes.set([v, v, v, 255], j * 4)
  }
  const knurl = new T.DataTexture(stripes, 1, 128)
  knurl.needsUpdate = knurl.generateMipmaps = true
  knurl.magFilter = T.LinearFilter
  knurl.minFilter = T.LinearMipmapLinearFilter
  gripMetal.map = knurl
  gripMetal.bumpMap = knurl
  gripMetal.bumpScale = 0.0012

  // Steel deck and perimeter trim, ribbed rubber mats, treadle opening.
  box(fixed, dark, 0, -1.31, -2, 2.62, 0.08, 4.9)
  box(fixed, mat, 0, -1.26, -2, 1.31, 0.045, 4.68)
  for (const z of [-3.19, -0.19]) {
    box(fixed, black, 0, -1.23, z, 1.13, 0.026, 1.27)
    for (let i = -24; i <= 24; i++) box(fixed, mat, 0, -1.214, z + i * 0.025, 1.12, 0.008, 0.015)
  }
  for (const side of [-1, 1]) {
    box(fixed, warmSteel, side * 0.56, -1.227, -2, 0.045, 0.018, 4.48)
    for (let i = 0; i < 16; i++) cyl(fixed, steel, side * 0.56, -1.215, -i * 0.27, 0.009, 0.008, 6)
  }

  // Varnished slats and rolled top rails recede toward the front dash.
  for (const side of [-1, 1]) {
    const bench = group(fixed, side * 0.645, 0, -2.15)
    box(bench, dark, side * 0.576, -1.094, 0, 0.145, 0.355, 3.78)
    box(bench, iron, side * 0.576, -0.911, 0, 0.151, 0.039, 3.79)
    box(bench, dark, side * 0.26, -0.956, 0, 0.55, 0.091, 3.73)
    for (let i = 0; i < 6; i++) {
      round(bench, varnish, side * (0.067 + i * 0.087), -0.89, 0, 3.71, 0.058, 0.085, 0.01).rotation.y =
        Math.PI / 2
    }
    const back = group(bench, 0, -0.93, 0)
    back.rotation.z = side * 0.115
    box(back, dark, 0, 0.22, 0, 0.046, 0.485, 3.75)
    for (let j = 0; j < 6; j++) {
      round(
        back,
        j % 3 === 0 ? enamel : slat,
        -side * 0.022,
        0.03 + j * 0.077,
        0,
        3.76,
        0.076,
        0.04,
        0.007,
      ).rotation.y = Math.PI / 2
    }
    for (const z of [-1.84, -1.02, -0.16, 0.72, 1.71]) {
      box(back, bronze, -side * 0.05, 0.227, z, 0.019, 0.47, 0.037)
      for (let i = 0; i < 6; i++)
        cyl(back, brass, -side * 0.064, 0.03 + i * 0.077, z, 0.008, 0.013, 10).rotation.z = Math.PI / 2
      box(bench, casting, 0, -1.07, z, 0.041, 0.33, 0.048)
      box(bench, casting, side * 0.16, -1.07, z, 0.038, 0.398, 0.037).rotation.z = -side * 0.82
      box(bench, casting, 0, -1.223, z, 0.134, 0.024, 0.085)
    }
    round(back, dark, 0, 0.465, 0, 3.85, 0.092, 0.108, 0.04).rotation.y = Math.PI / 2
    cyl(back, varnish, 0, 0.494, 0, 0.053, 3.84, 24).rotation.x = Math.PI / 2
    for (const z of [-1.88, 1.87])
      cyl(back, bronze, 0, 0.493, z, 0.056, 0.065, 24).rotation.x = Math.PI / 2
    for (const z of [-4.12, -2.59]) {
      const post = group(fixed, side * 1.2, 0, z)
      box(post, dark, 0, -0.82, 0, 0.086, 0.84, 0.086)
      cyl(post, bronze, 0, 0.32, 0, 0.031, 2.32)
      cyl(post, brass, 0, 0.32, 0, 0.032, 1.47)
      for (const y of [-0.78, -0.45, 1.05, 1.31]) cyl(post, steel, 0, y, 0, 0.044, 0.086)
      tube(
        post,
        iron,
        [
          [0, 0.99, 0],
          [-side * 0.05, 1.136, 0],
          [-side * 0.18, 1.253, 0],
          [-side * 0.4, 1.29, 0],
        ],
        0.018,
      )
    }
    box(fixed, dark, side * 1.2, 1.345, -2.54, 0.112, 0.19, 3.44)
    box(fixed, enamel, side * 1.14, 1.296, -2.54, 0.014, 0.027, 3.44)
  }
  // Side openings, the clerestory and the bulkhead at the operator's
  // back are rigid car fittings. Only the lever spacing adapts on phones.
  box(fixed, dark, 0, 1.12, -1.76, 2.63, 0.16, 5.36)
  for (let i = -10; i <= 10; i++)
    box(fixed, i % 2 ? varnish : enamel, i * 0.122, 1.028, -1.76, 0.119, 0.03, 5.31)
  for (const z of [-4.15, -3.04, -1.83, -0.48, 0.82]) {
    box(fixed, dark, 0, 0.981, z, 2.6, 0.09, 0.117)
    box(fixed, bronze, 0, 0.931, z, 2.55, 0.014, 0.065)
  }
  for (const side of [-1, 1]) {
    const x = side * 1.2
    box(fixed, dark, x, 0.914, -1.75, 0.139, 0.218, 5.29)
    box(fixed, wine, x - side * 0.073, 0.93, -1.75, 0.015, 0.113, 5.25)
    box(fixed, brass, x - side * 0.077, 0.855, -1.75, 0.016, 0.012, 5.25)
    box(fixed, dark, x, -1.31, -1.8, 0.29, 0.08, 5.12)
    box(fixed, iron, side * 1.36, -1.32, -1.8, 0.042, 0.07, 5.12)
    for (const z of [-0.54, 0.68]) {
      cyl(fixed, bronze, x, -0.154, z, 0.036, 2.18, 24)
      cyl(fixed, brass, x, 0.012, z, 0.038, 1.52, 24)
      for (const y of [-1.14, -0.78, 0.69, 0.795]) {
        cyl(fixed, bronze, x, y, z, 0.062, 0.074, 24)
        cyl(fixed, brass, x, y + 0.03, z, 0.065, 0.015, 24)
      }
      tube(
        fixed,
        bronze,
        [
          [x, 0.57, z],
          [x - side * 0.042, 0.69, z],
          [x - side * 0.17, 0.83, z],
          [x - side * 0.32, 0.95, z],
        ],
        0.026,
      )
    }
    // Safety rail across the end of the bench and a wood panel behind the cab.
    tube(
      fixed,
      brass,
      [
        [side * 0.63, -0.49, -0.22],
        [side * 0.68, -0.333, -0.22],
        [side * 0.97, -0.36, -0.22],
        [side * 1.19, -0.51, -0.22],
        [side * 1.19, -1.21, -0.22],
      ],
      0.022,
    )
    box(fixed, wine, side * 0.85, -0.86, 0.77, 0.84, 0.86, 0.085)
    for (const xx of [0.46, 1.19]) box(fixed, dark, side * xx, -0.135, 0.77, 0.117, 2.17, 0.117)
    box(fixed, varnish, side * 0.85, -0.42, 0.77, 0.86, 0.086, 0.138)
    box(fixed, bronze, side * 0.85, 0.65, 0.77, 0.86, 0.042, 0.11)
  }
  const dash = group(fixed, 0, 0, -4.14)
  box(dash, enamel, 0, -0.931, 0, 2.47, 0.727, 0.1)
  for (let j = -9; j <= 9; j++) box(dash, bronze, 0.127 * j, -0.928, 0.051, 0.004, 0.63, 0.002)
  for (const x of [-1.13, -0.45, 0.45, 1.13]) {
    box(dash, varnish, x, -0.92, 0.051, 0.082, 0.71, 0.047)
    for (const y of [-0.65, -1.15]) stud(dash, x, y, 0.08, 0.011, bronze)
  }
  round(dash, dark, 0, -0.562, 0, 2.56, 0.079, 0.165)
  cyl(dash, brass, 0, -0.507, 0.01, 0.022, 2.47).rotation.z = Math.PI / 2
  box(dash, wine, 0, -0.956, 0.062, 0.706, 0.516, 0.036)
  box(dash, dark, 0, -0.956, 0.086, 0.653, 0.46, 0.02)
  for (const [r, z, m] of [
    [0.157, 0.101, bronze],
    [0.139, 0.113, iron],
    [0.111, 0.12, shadow],
  ]) {
    cyl(dash, m, 0, -1.014, z, r, 0.018, 32).rotation.x = Math.PI / 2
  }
  for (const side of [-1, 1]) {
    for (const y of [-0.81, -1.106]) {
      round(dash, warmSteel, side * 0.335, y, 0.105, 0.098, 0.041, 0.014, 0.004)
      stud(dash, side * 0.311, y, 0.116, 0.009, steel)
    }
  }
  for (let j = 0; j < 8; j++)
    stud(
      dash,
      Math.cos((j * Math.PI) / 4) * 0.148,
      -1.014 + Math.sin((j * Math.PI) / 4) * 0.148,
      0.12,
      0.009,
      steel,
    )
  plane(dash, sign('27', '#512317', '#ffe0a4', 144, 112, 0.82), 0, -0.778, 0.107, 0.15, 0.109)
  box(dash, wine, 0, 1.37, 0, 2.64, 0.17, 0.145)
  box(dash, varnish, 0, 1.29, 0, 2.63, 0.05, 0.153)
  box(dash, brass, 0, 1.322, 0.075, 2.6, 0.009, 0.012)
  box(fixed, dark, 0, 1.56, -2.58, 2.695, 0.042, 3.37)
  for (const z of [-3.44, -2.62, -1.76]) {
    box(fixed, varnish, 0, 1.374, z, 2.526, 0.114, 0.089)
    box(fixed, bronze, 0, 1.315, z, 2.524, 0.008, 0.079)
  }
  for (let i = -8; i <= 8; i++)
    box(fixed, i % 2 ? varnish : dark, i * 0.157, 1.492 - i * i * 0.001, -2.58, 0.156, 0.056, 3.37)

  // Steel quadrants in vertical planes, with an open center and individual
  // ratchet teeth. The pawl and adjusting rod travel with the lever.
  const deck = std(0x575856, 0.3, 0.78, worn)
  box(fixed, deck, 0, -1.24, -1.596, 1.056, 0.013, 1.54)
  for (const z of [-0.844, -2.343]) {
    box(fixed, warmSteel, 0, -1.228, z, 1.068, 0.012, 0.036)
    for (let i = -4; i <= 4; i++) cyl(fixed, steel, i * 0.122, -1.217, z, 0.009, 0.012, 6)
  }
  const floorY = -1.155
  const z0 = -1.52
  const halo = new T.MeshBasicMaterial({ visible: false })
  function pin(parent, x, y, z, r) {
    cyl(parent, blued, x, y, z, r * 1.26, 0.076, 20).rotation.z = Math.PI / 2
    cyl(parent, nickel, x, y, z, r, 0.082, 18).rotation.z = Math.PI / 2
    cyl(parent, warmSteel, x, y, z, r * 0.7, 0.096, 6).rotation.z = Math.PI / 2
  }
  function quadrant(x, radius) {
    const frame = group(fixed, x, floorY, z0)
    box(frame, shadow, 0, -0.077, 0, 0.18, 0.012, 1.19)
    for (const side of [-1, 1]) {
      box(frame, steel, side * 0.096, -0.069, 0, 0.03, 0.022, 1.22)
      for (let i = -2; i <= 2; i++) cyl(frame, nickel, side * 0.096, -0.052, i * 0.266, 0.009, 0.01, 6)
      const rail = group(frame, side * 0.046, 0, 0)
      box(rail, casting, 0, -0.025, 0, 0.047, 0.112, 0.534)
      for (const end of [-1, 1]) {
        const z = end * radius * Math.sin(0.85)
        const y = radius * Math.cos(0.85)
        const delta = z - end * 0.182
        round(
          rail,
          casting,
          0,
          y / 2 - 0.01,
          z - delta / 2,
          0.026,
          Math.hypot(delta, y) + 0.048,
          0.047,
          0.005,
        ).rotation.x = Math.atan2(delta, y)
        box(rail, iron, 0, 0.022, end * 0.181, 0.052, 0.086, 0.066)
      }
      const arc = new T.RingGeometry(radius - 0.038, radius, 60, 1, Math.PI / 2 - 0.86, 1.72)
      for (const dx of [-0.012, 0.012])
        mesh(rail, arc, casting, dx, 0, 0).rotation.y = (Math.sign(dx) * Math.PI) / 2
      for (const r of [radius - 0.038, radius]) {
        const ring = new T.CylinderGeometry(r, r, 0.024, 60, 1, true, -0.86, 1.72)
        const rim = mesh(rail, ring, steel)
        rim.rotation.set(-Math.PI / 2, 0, -Math.PI / 2, 'XZY')
      }
      for (let j = -21; j <= 21; j++) {
        const a = j * 0.04
        box(
          rail,
          warmSteel,
          0,
          (radius + 0.006) * Math.cos(a),
          (radius + 0.006) * Math.sin(a),
          0.026,
          0.014,
          0.011,
        ).rotation.x = a + 0.16
      }
    }
    pin(frame, 0, 0, 0, 0.06)
  }

  function handLever(x, key, height, radius) {
    quadrant(x, radius)
    const lever = group(aisle, x, floorY, z0)
    const arm = group(lever)
    const grip = key === 'grip'
    lever.userData.key = key
    clickable.push(lever)
    const side = grip ? 1 : -1
    const bend = height - 0.313
    // Forged flat bar, dogleg beneath the handhold, exposed release rod.
    round(arm, blued, 0, bend * 0.5, 0, 0.043, bend, 0.071, 0.005)
    box(arm, steel, -side * 0.017, bend * 0.51, 0.035, 0.005, bend * 0.95, 0.004)
    cyl(arm, warmSteel, side * 0.032, bend * 0.5, 0.016, 0.009, bend - 0.064)
    for (const y of [0.165, radius - 0.087, bend - 0.068]) {
      round(arm, casting, 0, y, 0, 0.088, 0.044, 0.086, 0.006)
      stud(arm, 0, y, 0.045, 0.012, nickel)
    }
    round(arm, casting, 0, radius + 0.04, 0, 0.146, 0.045, 0.079, 0.007)
    for (const d of [-1, 1]) box(arm, steel, d * 0.046, radius + 0.019, 0, 0.023, 0.031, 0.026)
    pin(arm, 0, radius + 0.04, 0, 0.017)
    if (grip) {
      tube(
        arm,
        nickel,
        [
          [0, radius + 0.061, 0.021],
          [0, radius + 0.058, 0.105],
          [0, radius + 0.095, 0.166],
        ],
        0.009,
      )
    }
    round(arm, blued, 0, bend + 0.019, 0.015, 0.043, 0.118, 0.055, 0.006).rotation.x = 0.41
    pin(arm, 0, bend + 0.033, 0.022, 0.024)
    const handle = group(arm, 0, bend + 0.035, 0.022)
    handle.rotation.x = grip ? 0.105 : -0.06
    round(handle, steel, 0, 0.052, 0, 0.044, 0.113, 0.046, 0.011)
    cyl(handle, gripMetal, 0, 0.17, 0, 0.023, 0.206, 36, 0.91)
    for (const y of [0.07, 0.268]) cyl(handle, nickel, 0, y, 0, 0.023, 0.01, 32)
    mesh(handle, new T.SphereGeometry(0.022, 24, 12), nickel, 0, 0.274, 0)
    const trigger = group(lever, 0, bend + 0.033, 0.022)
    const blade = group(trigger)
    round(blade, warmSteel, side * 0.022, 0.08, -0.022, 0.021, 0.171, 0.024, 0.006).rotation.z =
      -side * 0.32
    round(blade, nickel, side * 0.049, 0.202, -0.022, 0.017, 0.118, 0.03, 0.008).rotation.z =
      side * 0.043
    box(arm, halo, 0, height - 0.25, 0, 0.155, 0.563, 0.146)
    batch(arm)
    return { lever, trigger, height, side }
  }
  const grip = handLever(-0.114, 'grip', 1.012, 0.61)
  const track = handLever(0.253, 'track', 1.115, 0.654)
  const slot = group(aisle, -0.406, floorY, -1.39)
  slot.userData.key = 'KeyE'
  clickable.push(slot)
  box(fixed, shadow, -0.406, -1.223, -1.39, 0.119, 0.014, 0.494)
  round(fixed, casting, -0.406, -1.179, -1.39, 0.129, 0.107, 0.208)
  pin(slot, 0, 0, 0, 0.036)
  round(slot, red, 0, 0.263, 0, 0.039, 0.552, 0.056, 0.007)
  round(slot, red, 0, 0.667, 0.015, 0.048, 0.316, 0.055, 0.019).rotation.x = 0.129
  for (const y of [0.21, 0.438]) stud(slot, 0, y, 0.03, 0.011, steel)
  box(slot, halo, 0, 0.55, 0, 0.144, 0.58, 0.125)
  // Large front-wheel treadle extends aft of the grip.
  box(fixed, shadow, 0.183, -1.206, -0.538, 0.24, 0.018, 0.46)
  for (const x of [0.051, 0.315]) box(fixed, nickel, x, -1.197, -0.538, 0.021, 0.023, 0.48)
  const pedal = group(aisle, 0.183, -1.21, -0.545)
  for (const z of [-0.3, -0.778]) box(fixed, nickel, 0.183, -1.197, z, 0.288, 0.023, 0.021)
  box(pedal, steel, 0, 0.174, -0.057, 0.043, 0.389, 0.036).rotation.x = -0.38
  round(pedal, steel, 0, 0.358, -0.15, 0.283, 0.24, 0.041).rotation.x = -0.38
  round(pedal, mat, 0, 0.362, -0.129, 0.258, 0.217, 0.016).rotation.x = -0.38
  for (let i = -6; i <= 6; i++)
    box(pedal, iron, 0, 0.365 + i * 0.015, -0.119 - i * 0.006, 0.251, 0.008, 0.009).rotation.x = -0.38
  for (const x of [-0.107, 0.107]) {
    for (const y of [-0.09, 0.09]) stud(pedal, x, 0.362 + y, -0.116 - y * 0.38, 0.011, warmSteel)
  }
  pedal.userData.key = 'Space'
  clickable.push(pedal)
  box(pedal, halo, 0, 0.358, -0.15, 0.32, 0.274, 0.056).rotation.x = -0.38
  batch(fixed)
  const pullAngle = (pressure) => 0.44 * pressure * (1.4 - 0.4 * pressure)
  return {
    targets: { KeyW: grip.lever, KeyD: track.lever, Space: pedal },
    resize(aspect) {
      aisle.scale.x = Math.min(1, aspect * 0.96)
    },
    handle(key, camera) {
      const { height, lever } = key === 'KeyW' ? grip : track
      const pos =
        key === 'Space'
          ? new T.Vector3(0, 0.48, -0.18).applyMatrix4(pedal.matrixWorld)
          : new T.Vector3(0, height + 0.026, 0.03).applyMatrix4(lever.matrixWorld)
      pos.project(camera)
      return [((pos.x + 1) * innerWidth) / 2, ((1 - pos.y) * innerHeight) / 2]
    },
    draw(run, emergencyPull) {
      grip.lever.rotation.x = run.dropped ? -0.48 : pullAngle(run.grip)
      track.lever.rotation.x = pullAngle(run.track)
      for (const [part, travel] of [
        [grip, run.grip],
        [track, run.track],
      ]) {
        part.trigger.rotation.z = part.side * 0.1 * Math.min(1, travel * 5)
      }
      slot.rotation.x = run.slot ? 0.27 : -0.1 + 0.37 * emergencyPull
      pedal.rotation.x = -0.08 - 0.48 * run.foot
    },
  }
}
