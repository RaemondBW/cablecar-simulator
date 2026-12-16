import * as T from 'three'

// Short hot streaks thrown from the front truck when it hits the pavement.
// Use the simulation clock so a pause freezes the shower with the car.
export function landingSparks(scene) {
  const count = 140
  const geometry = new T.BufferGeometry()
  const vertices = new T.BufferAttribute(new Float32Array(count * 6), 3)
  const colors = new T.BufferAttribute(new Float32Array(count * 6), 3)
  geometry.setAttribute('position', vertices)
  geometry.setAttribute('color', colors)
  const material = new T.LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  })
  const streaks = new T.LineSegments(geometry, material)
  streaks.frustumCulled = false
  scene.add(streaks)
  const particles = Array.from({ length: count }, (_, i) => {
    const side = i % 2 ? 1 : -1
    colors.setXYZ(i * 2, 1, 0.63, 0.17)
    colors.setXYZ(i * 2 + 1, 0.6, 0.095, 0.01)
    return {
      side,
      delay: Math.random() * 0.11,
      dx: side * (1 + Math.random() * 5),
      dy: 2 + Math.random() * 7.5,
      dz: Math.random() * 6,
      life: 0.19 + Math.random() * 0.43,
    }
  })
  return (run, reduced) => {
    const crash = run.crash,
      jump = crash?.jump
    const t = jump?.landed != null ? crash.age - jump.landed : -1
    streaks.visible = !reduced && t >= 0 && t < 0.75
    if (!streaks.visible) return
    const sign = crash.backwards ? -1 : 1
    const s = jump.start + run.direction * sign * jump.distance
    const p = run.line.track.point(s, run.branch)
    streaks.position.set(p.x, p.y + 0.1, p.z)
    streaks.rotation.y = run.direction > 0 ? -p.a : Math.PI - p.a
    material.opacity = Math.min(1, (0.75 - t) * 3)
    const speed = jump.distance / jump.landed
    particles.forEach(({ side, delay, dx, dy, dz, life }, i) => {
      const age = t - delay
      for (let j = 0; j < 2; j++) {
        const u = Math.max(0, age - j * 0.024)
        const x = crash.direction * jump.landed * 0.45 + side * 0.56 + dx * u
        const y = age < 0 || age > life ? -2 : dy * u - 4.905 * u * u
        vertices.setXYZ(i * 2 + j, x, y, -2.7 - sign * (speed * t + dz * u))
      }
    })
    vertices.needsUpdate = true
  }
}
