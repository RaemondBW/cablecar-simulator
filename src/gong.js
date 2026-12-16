import * as T from 'three'
import { box, cyl, group, mesh, batch } from './mesh.js'

// The operator pulls a rope inside the car. The separate practice stand
// brings the roof gong and the pivoting hammer down to eye level.
export function gongRig(scene, car, clickable, fittings) {
  const { lathe, round, stud, tube, brass, bronze, iron, steel, varnish, dark, std } = fittings
  const practice = group(scene)
  const stand = group(practice, 0, 0, -1.8)
  const fixed = group(stand)
  const shade = new T.MeshBasicMaterial({
    color: 0x120d08,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  })
  mesh(practice, new T.PlaneGeometry(40, 8), shade, 0, 0, -3).renderOrder = -1
  const patina = std(0xa27b47, 0.76, 0.4)
  const cast = std(0x29262a, 0.48, 0.46)
  const rope = std(0xdcc79e, 0, 0.92)
  const hemp = std(0x997344, 0, 0.92)

  // A stationary bronze dome with a thick, turned sound bow and hollow underside.
  const bell = group(fixed, 0.082, 0.362, 0)
  lathe(bell, patina, 0, 0, 0, [
    [0, 0.132],
    [0.066, 0.128],
    [0.123, 0.112],
    [0.174, 0.087],
    [0.209, 0.052],
    [0.226, 0.009],
    [0.232, -0.009],
    [0.253, -0.009],
    [0.254, 0.007],
    [0.249, 0.012],
    [0.247, 0.024],
    [0.234, 0.058],
    [0.205, 0.096],
    [0.16, 0.128],
    [0.107, 0.15],
    [0.065, 0.159],
    [0.044, 0.16],
    [0.038, 0.168],
    [0, 0.168],
  ])
  for (const [r, y] of [
    [0.251, 0.005],
    [0.246, 0.023],
    [0.048, 0.161],
  ]) {
    mesh(bell, new T.TorusGeometry(r, 0.0032, 10, 72), brass, 0, y, 0).rotation.x = Math.PI / 2
  }
  cyl(bell, bronze, 0, 0.17, 0, 0.037, 0.012, 32)
  cyl(bell, steel, 0, 0.184, 0, 0.022, 0.022, 6)
  cyl(bell, iron, 0, -0.075, 0, 0.032, 0.465, 32)
  for (const y of [-0.276, 0.058]) cyl(bell, bronze, 0, y, 0, 0.047, 0.048, 32)
  round(fixed, cast, 0.046, 0.068, 0, 0.403, 0.044, 0.172)
  for (const x of [-0.122, 0.205])
    for (const z of [-0.067, 0.067]) cyl(fixed, steel, x, 0.1, z, 0.013, 0.023, 6)
  round(fixed, varnish, 0, 0.002, 0, 0.992, 0.088, 0.248)
  round(fixed, dark, 0, -0.037, 0, 0.997, 0.019, 0.251)
  box(fixed, brass, 0, 0.031, 0.125, 0.964, 0.005, 0.003)
  for (const x of [-0.45, 0.45]) stud(fixed, x, 0.001, 0.126, 0.012, bronze)
  round(fixed, varnish, 0.344, -0.75, 0, 0.129, 1.42, 0.166)
  round(fixed, dark, 0.344, -0.75, 0.081, 0.094, 1.42, 0.016)
  for (const y of [-0.082, -0.498]) {
    round(fixed, bronze, 0.344, y, 0, 0.144, 0.068, 0.18)
    stud(fixed, 0.344, y, 0.093)
  }
  tube(
    fixed,
    cast,
    [
      [0.005, -0.05, 0],
      [0.133, -0.108, 0],
      [0.233, -0.204, 0],
      [0.291, -0.398, 0],
    ],
    0.018,
  )
  for (const [x, y, r] of [
    [0.194, -0.118, 0.07],
    [0.094, -0.078, 0.029],
    [0.246, -0.236, 0.035],
  ]) {
    mesh(fixed, new T.TorusGeometry(r, 0.009, 10, 32), cast, x, y, 0)
  }
  // The hammer arm pivots towards the inner lip while the rope moves down.
  for (const z of [-0.042, 0.042]) {
    round(fixed, cast, -0.083, 0.146, z, 0.061, 0.145, 0.021)
    cyl(fixed, cast, -0.083, 0.21, z, 0.031, 0.026, 24).rotation.x = Math.PI / 2
  }
  const hammer = group(stand, -0.083, 0.21, 0)
  cyl(hammer, steel, 0, 0, 0, 0.018, 0.145, 24).rotation.x = Math.PI / 2
  cyl(hammer, bronze, 0, 0, 0.076, 0.021, 0.012, 6).rotation.x = Math.PI / 2
  tube(
    hammer,
    steel,
    [
      [-0.192, -0.047, 0],
      [-0.093, -0.035, 0],
      [0, 0, 0],
      [0.018, 0.079, 0],
      [-0.027, 0.141, 0],
    ],
    0.012,
  )
  mesh(hammer, new T.SphereGeometry(0.029, 28, 18), iron, -0.027, 0.141, 0)
  for (let j = 0; j < 8; j++)
    cyl(hammer, bronze, 0, 0, -0.03 + j * 0.008, 0.034, 0.0068, 24).rotation.x = Math.PI / 2
  cyl(fixed, bronze, -0.276, 0.049, 0, 0.035, 0.013, 24)
  cyl(fixed, bronze, -0.276, -0.049, 0, 0.035, 0.013, 24)
  const link = cyl(stand, rope, -0.276, 0.11, 0, 0.009, 0.14)
  batch(fixed)

  // Brass fairlead and fore-and-aft line under the operating platform roof.
  const hanger = group(car, 0, 0.853, -1.68)
  const pulley = group(hanger)
  round(pulley, bronze, 0, 0, 0, 0.148, 0.024, 0.159)
  for (const side of [-1, 1]) {
    round(pulley, iron, side * 0.026, -0.051, -0.023, 0.013, 0.104, 0.073)
    cyl(pulley, steel, side * 0.034, -0.087, -0.023, 0.013, 0.013, 6).rotation.z = Math.PI / 2
    stud(pulley, side * 0.056, 0, 0.082, 0.009)
  }
  cyl(pulley, brass, 0, -0.087, -0.023, 0.047, 0.037, 32).rotation.z = Math.PI / 2
  tube(
    pulley,
    rope,
    [
      [0, -0.08, 0.024],
      [0, -0.118, -0.002],
      [0, -0.132, -0.054],
      [0, 0.06, -0.586],
      [0, 0.45, -1.91],
    ],
    0.009,
  )
  const line = group(scene)
  const braid = group(line)
  const end = group(line)
  const handle = group(end)
  cyl(braid, hemp, 0, -0.25, 0, 0.009, 0.5)
  for (let strand = 0; strand < 3; strand++) {
    const path = new T.CatmullRomCurve3(
      Array.from({ length: 241 }, (_, i) => {
        const angle = (i / 10 + strand / 3) * Math.PI * 2
        return new T.Vector3(0.005 * Math.cos(angle), -i / 480, 0.005 * Math.sin(angle))
      }),
    )
    mesh(braid, new T.TubeGeometry(path, 288, 0.0056, 6), strand === 0 ? hemp : rope)
  }
  lathe(handle, varnish, 0, 0, 0, [
    [0, -0.188],
    [0.014, -0.187],
    [0.026, -0.177],
    [0.03, -0.165],
    [0.029, -0.157],
    [0.021, -0.141],
    [0.018, -0.103],
    [0.023, -0.061],
    [0.028, -0.042],
    [0.027, -0.033],
    [0.016, -0.019],
    [0.015, 0],
    [0, 0],
  ])
  for (const [y, r, h] of [
    [-0.008, 0.018, 0.028],
    [-0.037, 0.029, 0.012],
    [-0.157, 0.031, 0.01],
    [-0.18, 0.025, 0.009],
  ]) {
    cyl(handle, brass, 0, y, 0, r, h, 32)
  }
  for (let j = 0; j < 7; j++) cyl(handle, rope, 0, 0.004 + j * 0.005, 0, 0.014, 0.0046, 18)
  cyl(handle, bronze, 0, -0.189, 0, 0.012, 0.014, 8)
  batch(handle)
  const hitArea = new T.MeshBasicMaterial({ visible: false })
  const knob = box(end, hitArea, 0, -0.09, 0, 0.155, 0.257, 0.11)
  const string = box(braid, hitArea, 0, -0.25, 0, 0.116, 0.5, 0.076)
  line.userData.key = 'KeyB'
  clickable.push(line)
  const anchor = new T.Vector3()
  let width = 0
  return {
    resize(aspect) {
      width = aspect
      hanger.position.x = Math.min(1.015, aspect * (aspect < 0.87 ? 0.603 : 0.675))
      stand.scale.setScalar(Math.min(1.09, aspect * 1.43))
      stand.position.x = aspect < 0.86 ? 0.045 : 0.1
    },
    draw(motion, lean) {
      const { travel, sway, hit, practice: solo } = motion
      practice.visible = solo
      car.visible = !solo
      hammer.rotation.z = 0.28 * travel + 0.07 * hit
      const endpoint = new T.Vector3(-0.192, -0.047, 0).applyEuler(hammer.rotation).add(hammer.position)
      const eye = new T.Vector3(-0.276, 0.046, 0)
      link.position.lerpVectors(eye, endpoint, 0.5)
      link.scale.y = endpoint.distanceTo(eye)
      link.rotation.z = -Math.atan2(endpoint.x - eye.x, endpoint.y - eye.y)
      const scale = stand.scale.x
      if (solo) {
        anchor.set(-0.276, -0.048, 0).multiplyScalar(scale).add(stand.position)
      } else anchor.copy(hanger.position).add(new T.Vector3(0, -0.087, 0.023))
      line.position.copy(anchor)
      const size = solo ? Math.max(0.82, scale) : Math.min(1, 0.78 + width * 0.2)
      const length = (solo ? 0.306 : 0.458) + travel * (solo ? 0.177 : 0.143)
      braid.scale.y = length * 2
      end.position.y = -length
      end.scale.setScalar(size)
      line.rotation.z = sway
      line.rotation.x = lean * 2
      end.rotation.z = -sway * 0.22
      // Preserve a finger-sized target in landscape.
      knob.scale.x = Math.max(0.15, 88 / innerHeight / size)
      string.scale.x = Math.max(0.106, 76 / innerHeight)
    },
    canHit(obj) {
      return !practice.visible || obj === line
    },
  }
}
