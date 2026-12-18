import * as T from 'three'
import { textures } from './mesh.js'
import { landingSparks } from './sparks.js'
import { city } from './city.js'
import { cabin } from './cab.js'

export async function view(canvas) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.autoClear = false
  const t = await textures(),
    cab = cabin(t)
  const scene = new T.Scene(),
    // The cab has its own camera. Reserve depth precision here for the
    // street, especially the wall relief seen across several blocks.
    camera = new T.PerspectiveCamera(56, 1, 0.8, 780)
  scene.background = new T.Color(0xcce2f5)
  scene.fog = new T.FogExp2(0xb6cde1, 0.0041)
  const sun = new T.DirectionalLight(0xffeed2, 2.83)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  const reach = 46
  Object.assign(sun.shadow.camera, {
    left: -reach,
    right: reach,
    top: reach,
    bottom: -reach,
    near: 1,
    far: 180,
  })
  // Keep static shadows on a fixed light-space texel grid as the cab moves.
  // A single southwest sun. All world shadows point northeast regardless
  // of travel direction, the turntable angle, or where the driver looks.
  const sunlight = new T.Vector3()
  const right = new T.Vector3()
  const up = new T.Vector3()
  const texel = (2 * reach) / sun.shadow.mapSize.x
  sun.shadow.normalBias = 0.028
  sun.shadow.bias = -0.00007
  sun.shadow.radius = 2
  scene.add(sun, sun.target, new T.HemisphereLight(0xd7e6ff, 0xffe0cb, 1.73))
  function resize() {
    const w = innerWidth,
      h = innerHeight
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6, Math.sqrt(3100000 / (w * h))))
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.fov = Math.max(54, Math.min(73, (2 * Math.atan(0.91 / camera.aspect) * 180) / Math.PI))
    camera.updateProjectionMatrix()
    cab.resize(w, h)
  }
  resize()
  window.addEventListener('resize', resize)
  const sparks = landingSparks(scene)
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  let world, line
  return {
    hit: cab.hit,
    deckRing: () => world.deckRing(camera),
    deckPoint: (x, y) => world?.deckPoint(camera, x, y),
    handle: cab.handle,
    draw(run, pull, yaw, pitch, emergencyPull, turn, lessonKey, overlook) {
      if (line !== run.line) {
        world?.dispose()
        line = run.line
        // The California route starts westbound. Its local -Z axis is west.
        sunlight.set(-22, 57, 37).multiplyScalar(1.25)
        if (line.route.street === 'California') sunlight.applyAxisAngle(sun.up, -Math.PI / 2)
        right.crossVectors(sun.up, sunlight).normalize()
        up.crossVectors(sunlight, right).normalize()
        world = city(scene, line, t)
      }
      const p = line.track.point(run.s, run.branch),
        heading = p.a + (run.direction < 0 ? Math.PI : 0),
        front = line.track.point(run.s + run.direction * 2.7, run.branch),
        rear = line.track.point(run.s - run.direction * 2.7, run.branch)
      const bounce = Math.sin(run.s * 2.7) * Math.min(0.007, Math.abs(run.v) * 0.002)
      const lean = reducedMotion.matches || run.crash || pull.practice ? 0 : run.ride.lean
      camera.position.set(
        p.x + Math.sin(heading) * lean,
        p.y + 2.35 + bounce,
        p.z - Math.cos(heading) * lean,
      )
      const slope = Math.atan((front.y - rear.y) / 5.4)
      let tilt = slope,
        roll = Math.sin(run.s * 0.58) * bounce * 0.46,
        spin = 0
      let jolt = 0,
        head = 0
      if (run.crash) {
        const { age, direction, jump, backwards } = run.crash
        const motion = reducedMotion.matches ? 0 : 1
        const sliding = jump ? age - (jump.landed ?? age) : age
        const skid = 1 - Math.exp(-sliding * 3)
        const shake = motion * Math.exp(-sliding * 3)
        const side = direction * (skid * 1.55 + (jump ? Math.min(age, jump.landed ?? age) * 0.45 : 0))
        camera.position.x += side * Math.cos(heading)
        camera.position.z += side * Math.sin(heading)
        if (jump) {
          camera.position.y += jump.height
          // The body kicks nose-up and pitches forward as it falls. Blend
          // into the landing without snapping to the changing street slope.
          const flight = jump.landed ?? age
          const speedY = jump.rise - 9.81 * flight
          const kick = Math.min(1, flight / 0.18) * Math.exp(-sliding * 6) * motion
          const pitchInFlight = (backwards ? -1 : 1) * (0.037 * speedY - 0.052)
          tilt += (pitchInFlight - slope) * kick
          roll += direction * kick * Math.min(0.115, flight * 0.115)
          head =
            motion *
            (0.087 * Math.sin(flight * 18) * Math.exp(-flight * 6) +
              0.24 * Math.sin(sliding * 19) * Math.exp(-sliding * 5))
          camera.position.y -= head
        }
        jolt = shake * (0.09 * Math.sin(sliding * 33) + 0.04 * Math.sin(81 * sliding))
        camera.position.y -= 0.36 * skid + jolt
        tilt -= 0.105 * skid
        spin = direction * 0.31 * skid
        roll += direction * (0.245 * skid + jolt * 1.15)
      }
      camera.rotation.set(tilt, -heading - spin, roll, 'YXZ')
      // Head inertia moves both the view through the windows and the cab.
      const look = yaw - jolt * 0.33
      // Bring the floor pedal into view only for its parked preview.
      const pedalView = lessonKey === 'Space' && !pull.practice
      const nod = (pedalView ? -0.68 : pitch) - lean - head * 0.6 + jolt * 0.65
      camera.rotateY(look)
      camera.rotateX(nod - 0.067)
      const target = line.track.point(
        turn ? (run.direction > 0 ? line.end : 0) : run.s + run.direction * 25,
        run.branch,
      )
      if (overlook) {
        // A parked look down the crooked block from above the eastern curb.
        const east = (d, h) => {
          const q = line.at(overlook.d, d)
          return new T.Vector3(q.x, q.y + h, q.z)
        }
        const portrait = camera.aspect < 0.95
        camera.position.copy(east(portrait ? -1 : -4, portrait ? 21 : 18))
        camera.lookAt(east(47, portrait ? -15 : -14))
        sun.target.position.copy(east(33, -6))
      } else sun.target.position.set(target.x, target.y, target.z)
      for (const axis of [right, up]) {
        const d = sun.target.position.dot(axis)
        sun.target.position.addScaledVector(axis, Math.round(d / texel) * texel - d)
      }
      sun.position.copy(sun.target.position).add(sunlight)
      world.draw(run, camera, turn)
      sparks(run, reducedMotion.matches)
      renderer.clear()
      renderer.render(scene, camera)
      if (turn || overlook) return
      cab.draw(renderer, run, pull, look, nod, emergencyPull, lean, head, lessonKey)
    },
  }
}
