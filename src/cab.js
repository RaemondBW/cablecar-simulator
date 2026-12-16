import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { gongRig } from './gong.js'
import { leverHighlight } from './leverHighlight.js'
import { platform } from './platform.js'
import { box, cyl, group, mesh } from './mesh.js'

// Light cards, sky, woodwork and windows reflected in the polished fittings.
function environment() {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 512
  const c = canvas.getContext('2d'),
    gradient = c.createLinearGradient(0, 0, 0, 512)
  for (const [at, color] of [
    [0, '#322114'],
    [0.24, '#69442b'],
    [0.25, '#86b7ee'],
    [0.5, '#fff9df'],
    [0.53, '#301c11'],
    [0.78, '#84442b'],
    [1, '#22160d'],
  ])
    gradient.addColorStop(at, color)
  c.fillStyle = gradient
  c.fillRect(0, 0, 1024, 512)
  for (let i = 0; i < 10; i++) {
    c.fillStyle = '#291d14'
    c.fillRect(102 * i, 84, 22, 380)
    c.fillStyle = '#fff'
    c.fillRect(102 * i + 24, 126, 6, 134)
    c.fillStyle = '#c8955c'
    c.fillRect(102 * i + 37, 304, 42, 57)
  }
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.mapping = T.EquirectangularReflectionMapping
  return map
}
export function cabin(t) {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(58, 1, 0.02, 12)
  scene.environment = environment()
  scene.add(new T.HemisphereLight(0xfff5db, 0xff9773, 1.15))
  const sun = new T.DirectionalLight(0xffefd6, 2.5)
  sun.position.set(-4, 5, 2)
  scene.add(sun)
  const rim = new T.DirectionalLight(0xfff3da, 3.6)
  rim.position.set(2, 1, -3)
  scene.add(rim)
  const std = (color, metalness, roughness, opts = {}) =>
    new T.MeshStandardMaterial({ color, metalness, roughness, ...opts })
  const brass = std(0xffc767, 0.88, 0.205),
    bronze = std(0xb0742d, 0.8, 0.32),
    iron = std(0x252427, 0.68, 0.36),
    steel = std(0x727071, 0.88, 0.24),
    black = std(0x151417, 0.22, 0.29),
    varnish = std(0xf7c998, 0.1, 0.35, { map: t.wood, bumpMap: t.wood, bumpScale: 0.004 }),
    dark = std(0x915b42, 0.15, 0.32, { map: t.wood }),
    wine = std(0x631d14, 0.13, 0.38)
  const root = group(scene),
    clickable = []
  function round(p, m, x, y, z, w, h, l, r = 0.012) {
    return mesh(p, new RoundedBoxGeometry(w, h, l, 3, r), m, x, y, z)
  }
  function stud(p, x, y, z, r = 0.017, m = brass) {
    cyl(p, m, x, y, z, r, 0.018, 16, 0.82).rotation.x = Math.PI / 2
    box(p, iron, x, y, z + 0.009, r * 1.3, 0.003, 0.002).rotation.z = x * 11 + y * 3
  }
  function lathe(p, m, x, y, z, profile) {
    return mesh(
      p,
      new T.LatheGeometry(
        profile.map(([a, b]) => new T.Vector2(a, b)),
        48,
      ),
      m,
      x,
      y,
      z,
    )
  }
  function tube(p, m, coords, r) {
    const path = new T.CatmullRomCurve3(coords.map((a) => new T.Vector3(...a)))
    return mesh(p, new T.TubeGeometry(path, 36, r, 10), m)
  }

  for (const side of [-1, 1]) {
    const p = group(root, side * 1.2, 0, -1.83)
    round(p, dark, 0, 0, 0, 2.5, 0.161, 0.18, 0.022).rotation.z = Math.PI / 2
    round(p, varnish, 0, 0, 0.091, 2.45, 0.127, 0.04).rotation.z = Math.PI / 2
    for (const d of [-1, 1]) cyl(p, brass, d * 0.064, 0, 0.119, 0.005, 2.25)
    for (let y of [-0.625, 0.82]) {
      round(p, bronze, 0, y, 0.126, 0.153, 0.182, 0.027)
      for (let h of [-0.08, 0.08]) round(p, brass, 0, y + h, 0.144, 0.169, 0.018, 0.021, 0.005)
      for (let k of [-1, 1]) stud(p, k * 0.046, y, 0.146)
    }
    const x = -side * 0.113
    cyl(p, brass, x, 0.092, 0.056, 0.018, 1.55, 24)
    for (let y of [-0.49, 0.686]) {
      cyl(p, brass, x, y, 0.056, 0.032, 0.093)
      box(p, bronze, x * 0.69, y, 0.058, 0.089, 0.043, 0.041)
      stud(p, x, y, 0.085, 0.019)
    }
    tube(
      p,
      bronze,
      [
        [0, 0.55, 0],
        [-side * 0.06, 0.719, 0],
        [-side * 0.22, 0.86, 0],
        [-side * 0.52, 0.947, 0],
      ],
      0.036,
    )
    tube(
      p,
      brass,
      [
        [0, 0.55, 0.03],
        [-side * 0.06, 0.719, 0.03],
        [-side * 0.22, 0.86, 0.03],
        [-side * 0.52, 0.947, 0.03],
      ],
      0.011,
    )
  }
  const frame = group(root, 0, 0, -1.876)
  round(frame, dark, 0, 1.024, 0, 2.58, 0.31, 0.26)
  round(frame, varnish, 0, 0.893, 0, 2.58, 0.109, 0.27)
  round(frame, brass, 0, 0.842, 0.134, 2.56, 0.013, 0.014)
  round(frame, wine, 0, 0.95, 0.135, 2.56, 0.058, 0.012)
  const fittings = {
    lathe,
    round,
    stud,
    tube,
    std,
    iron,
    steel,
    bronze,
    brass,
    varnish,
    dark,
    wine,
    black,
  }
  const gong = gongRig(scene, root, clickable, fittings)
  const controls = platform(root, clickable, fittings)
  const highlight = leverHighlight(scene, camera, controls.targets)
  const ray = new T.Raycaster()
  const pos = new T.Vector2()

  return {
    resize(w, h) {
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      const a = camera.aspect
      gong.resize(a)
      controls.resize(a)
    },
    handle(key) {
      return controls.handle(key, camera)
    },
    hit(x, y) {
      pos.set((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2)
      ray.setFromCamera(pos, camera)
      let obj = ray.intersectObjects(clickable.filter(gong.canHit), true)[0]?.object
      while (obj && !obj.userData.key) obj = obj.parent
      return obj?.userData.key
    },
    draw(renderer, run, pull, yaw, pitch, emergencyPull, lean, head, lessonKey) {
      controls.draw(run, emergencyPull)
      camera.position.set(0, -head, -lean)
      gong.draw(pull, lean)
      camera.rotation.set(pitch, yaw, 0, 'YXZ')
      renderer.clearDepth()
      renderer.render(scene, camera)
      if (lessonKey && !pull.practice) highlight(renderer, lessonKey)
    },
  }
}
