import { cablePlan } from './cable.js'
import { paving, powellPlaza, boardingLine, marketDeck, marketCrew, marketCamera } from './powell.js'
import { frontage, streetscape } from './architecture.js'
import { curbActivity, streetPose } from './streetTraffic.js'
import { muniBus, courier } from './transit.js'
import { fleet } from './vehicles.js'
import { middle, split, toe, deckDistance, passingPosition } from './track.js'
import { cableCar } from './car.js'
import * as T from 'three'
import { group, box, cyl, mesh, plane, sign, batch } from './mesh.js'

function place(parent, line, s, x, follow = true) {
  const p = line.at(s, x),
    o = group(parent, p.x, p.y, p.z)
  o.rotation.set(follow ? Math.atan(p.g) : 0, -p.a, 0, 'YXZ')
  return o
}

function strip(parent, line, mat, start, end, x, w, y, repeat = 6) {
  const v = [],
    uv = [],
    index = []
  for (let d = start, i = 0; d <= end; d++, i += 2) {
    const center = typeof x === 'function' ? x(d) : x
    for (const k of [-1, 1]) {
      const p = line.at(d, center + (k * w) / 2)
      v.push(p.x, p.y + y, p.z)
      uv.push((k * w) / 2 / repeat, d / repeat)
    }
    if (d > start) index.push(i - 2, i - 1, i, i, i - 1, i + 1)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(v, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(index)
  geo.computeVertexNormals()
  mesh(parent, geo, mat).castShadow = false
}
function shadowMaterial() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')
  ctx.filter = 'blur(9px)'
  ctx.fillRect(18, 18, 92, 92)
  const m = new T.MeshBasicMaterial({
    map: new T.CanvasTexture(canvas),
    transparent: true,
    depthWrite: false,
    opacity: 0.77,
  })
  return m
}
function shadow(p, m, w, l, y = 0.045) {
  const sh = plane(p, m, 0, y, 0, w, l)
  sh.rotation.x = -Math.PI / 2
}
const metal = 0x354039
function lamp(p, dir) {
  cyl(p, metal, 0, 2.65, 0, 0.069, 5.3, 10, 0.7)
  cyl(p, metal, 0, 0.36, 0, 0.165, 0.72, 10, 0.72)
  for (const y of [0.1, 0.72, 3.8, 5.2]) cyl(p, metal, 0, y, 0, 0.11, 0.096)
  const curve = new T.QuadraticBezierCurve3(
    new T.Vector3(0, 5.1, 0),
    new T.Vector3(0, 6, 0),
    new T.Vector3(-dir * 1.65, 5.95, 0),
  )
  mesh(p, new T.TubeGeometry(curve, 12, 0.042, 7), metal)
  cyl(p, metal, -dir * 1.65, 5.89, 0, 0.28, 0.16, 14, 0.33)
  cyl(p, 0xfff9ce, -dir * 1.65, 5.775, 0, 0.21, 0.09, 14, 1.2)
}
function backdrop(scene, t) {
  const mat = new T.ShaderMaterial({
    uniforms: { sky: { value: t.bay }, bay: { value: 1 } },
    depthWrite: false,
    side: T.BackSide,
    vertexShader: `varying vec3 ray;
   void main(){ray=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform sampler2D sky;uniform float bay;varying vec3 ray;
   void main(){
    vec3 d=normalize(ray);
    float h=d.y/length(d.xz);
    float a=atan(d.x,-d.z);
    vec2 uv=vec2(.485+a*1.54, .285+(h+.001)*(h>0.?3.55:2.45));
    vec3 c=texture2D(sky,clamp(uv,.002,.998)).rgb;
    vec3 upper=vec3(.067,.278,.655);
    c=mix(vec3(.17,.36,.52),c,smoothstep(-.05,.065,uv.y));
    c=mix(c,upper,smoothstep(.88,1.02,uv.y));
    vec3 haze=mix(vec3(.62,.78,.93),upper,smoothstep(.0,.25,h));
    c=mix(haze,c, (1.-smoothstep(.2,.34,abs(a)))*bay);
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
   }`,
  })
  const sphere = new T.Mesh(new T.SphereGeometry(660, 48, 32), mat)
  scene.add(sphere)
  sphere.renderOrder = -1
  return sphere
}
export function city(scene, line, t) {
  const sky = backdrop(scene, t)
  const root = group(scene)
  const autos = fleet(root, t)
  // Draw only outward-facing panels. Party walls share a boundary, and
  // the masonry behind the panels supplies their solid shadow.
  const facade = (map) => new T.MeshStandardMaterial({ map, vertexColors: true })
  const mats = {
    shade: shadowMaterial(),

    glazing: new T.MeshStandardMaterial({
      color: 0x557484,
      transparent: true,
      opacity: 0.27,
      side: T.DoubleSide,
      depthWrite: false,
      roughness: 0.18,
    }),
    sideName: sign('SAN FRANCISCO MUNICIPAL RAILWAY', '#e1e9e6', '#293d43', 900, 75, 0.64),
    car19: sign('19', '#78231d', '#ffdc8c', 128, 88, 0.86),
    car27: sign('27', '#78231d', '#ffdc8c', 128, 88, 0.86),
    road: new T.MeshStandardMaterial({ map: t.road, color: 0x9e9faa }),
    track: new T.MeshStandardMaterial({ map: t.road, color: 0xdad6cc }),
    walk: new T.MeshStandardMaterial({ map: t.road, color: 0xfff8ea, emissive: 0x262624 }),
    rail: new T.MeshStandardMaterial({ color: 0xf3eee5, metalness: 0.23, roughness: 0.32 }),
    hill: facade(t.hill),
    districts: facade(t.districts),
    house: facade(t.houses),
    shop: facade(t.shops),
    tree: new T.MeshStandardMaterial({
      map: t.tree,
      alphaTest: 0.5,
      alphaToCoverage: true,
      side: T.DoubleSide,
    }),
    people: new T.MeshStandardMaterial({
      map: t.people,
      vertexColors: true,
      alphaTest: 0.55,
      side: T.DoubleSide,
    }),
    stop: sign('CABLE CAR', '#793129', '#ffebb2', 320, 102, 0.48),
    letgo: sign('LET GO', '#312d2b', '#ffd93d'),
    terminal: sign(line.route.from.toUpperCase(), '#25473b', '#fff2c8', 670, 105, 0.57),
    car: sign(line.route.name.replace('–', ' & ').toUpperCase(), '#501918', '#ffe6a5', 720, 80, 0.73),
  }
  const signCache = {}
  const markers = [1, -1].flatMap((dir) => {
    if (dir < 0 && (line.route.short || line.route.practice)) return []
    return cablePlan(line, dir).zones.map((zone) => ({ dir, s: zone.mark }))
  })
  const blocks = new Map()
  // Side streets continue past the rail corridor. Fill the far side of
  // turning intersections with the two unused arms of the street grid.
  function junction(block, b, i) {
    const p = place(block, line, b.d, 0, false)
    if (b.turn) {
      const before = line.at(b.d - 16)
      p.position.set(
        before.x + 20 * Math.sin(before.a),
        p.position.y - 0.09,
        before.z - 20 * Math.cos(before.a),
      )
      p.rotation.y = -before.a
    }
    const downtown = b.street === 'Powell' || b.street === 'Jackson' || b.street === 'California'
    function avenue(angle) {
      const street = group(p)
      street.rotation.y = angle
      box(street, mats.road, 0, -0.181, -66, 23, 0.302, 132)
      box(street, 0xcba952, 0, -0.026, -73, 0.095, 0.006, 122)
      for (const side of [-1, 1]) {
        box(street, mats.walk, side * 10.3, -0.028, -67.6, 4.66, 0.26, 112)
        for (let j = b.turn ? 0 : 1; j < 7; j++) {
          const h = (downtown ? 17 : 9) + ((i * 7 + j * 3 + side) % 6)
          const wall = group(street, side * 12.54, 0, -19 - j * 13)
          wall.rotation.y = (-side * Math.PI) / 2
          box(wall, 0xb3a28e, 0, h / 2 - 1, -6.58, 12.86, h + 2, 13)
          const alternate = (j + b.cross.length) % 2 === 0
          const mat = downtown
              ? alternate
                ? mats.districts
                : mats.shop
              : alternate
                ? mats.hill
                : mats.house,
            count = mat === mats.shop ? 3 : 4
          for (let k = 0; k < 2; k++) {
            const face = plane(
              wall,
              mat,
              k * side * 6.5,
              h * 0.5,
              k * -6.53,
              13,
              h,
              ((b.cross.length + j + side + 5 + k) % count) / count,
              0,
              1 / count,
              1,
            )
            if (k) face.rotation.y = (side * Math.PI) / 2
          }
          box(wall, 0xe2d6b5, 0, h, -6.46, 13.13, 0.21, 13.31)
        }
        if (b.turn) {
          lamp(group(street, side * 8.6, 0, -12), side)
          plane(street, mats.tree, side * 9.28, 4.45, -26, 10, 9)
        }
      }
      for (let j = -1; j <= 1; j++)
        plane(street, mats.shop, j * 14, 9, -127, 14, 18, (j + 1) / 3, 0, 1 / 3, 1)
    }
    if (b.turn) {
      box(p, mats.road, 0, -0.248, 0, 44, 0.382, 44)
      avenue(0)
      avenue((Math.sign(b.turn) * Math.PI) / 2)
    } else {
      avenue(Math.PI / 2)
      avenue(-Math.PI / 2)
    }
  }
  // Fill the view beyond the first stop when returning. Market ends in
  // a paved turnaround plaza. At Lombard the rails continue up the hill.
  function originView(block) {
    if (line.track.market) {
      const p = group(block, middle, 0, deckDistance)
      p.rotation.y = Math.PI
      powellPlaza(p, mats)
      return
    }
    const p = group(block)
    p.rotation.y = Math.PI
    box(p, mats.road, 1.6, -0.125, -45, 172, 0.23, 90)
    for (const x of [0, 3.2]) {
      for (const dx of [-0.54, 0, 0.54])
        box(p, dx === 0 ? 0x201f1c : mats.rail, x + dx, 0.013, -41, 0.077, 0.02, 82)
    }
    for (const side of [-1, 1]) {
      for (let j = 0; j < 6; j++) {
        const front = group(p, 1.6 + side * 12.5, 0, -8 - j * 13)
        front.rotation.y = (-side * Math.PI) / 2
        box(front, 0xb0a292, 0, 9, -5.01, 13, 19, 10)
        plane(front, mats.shop, 0, 9, 0, 13, 18, (j % 3) / 3, 0, 1 / 3, 1)
      }
    }
    const z = -78
    for (let j = -5; j <= 5; j++) {
      const h = 20 + ((j + 5) % 3) * 5
      plane(p, mats.shop, j * 15, h / 2, z, 15, h, ((j + 6) % 3) / 3, 0, 1 / 3, 1)
      box(p, 0xc7bcab, j * 15, h, z, 15, 0.29, 1)
    }
    const signX = 4
    cyl(p, 0x413e38, signX, 1.95, -4, 0.063, 3.9)
    plane(p, mats.terminal, signX, 3.71, -3.93, 2.77, 0.44)
  }
  function build(i) {
    const b = line.blocks[i],
      end = line.blocks[i + 1]?.d ?? line.end + 76,
      start = b.d
    const block = group(root)
    block.parked = []
    let seed = 137 + Math.round(b.grade * 60)
    for (const c of b.street + b.cross) seed = Math.imul(seed, 31) + c.charCodeAt(0)
    function random() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      return seed / 4294967296
    }
    const railEnd = start === line.end ? start + 6 : end
    const road = (mat, x, w, h, r = 6) =>
      strip(block, line, mat, start, mat === mats.road ? end : railEnd, x, w, h, r)
    const mall = i === 0 && line.track.market
    if (mall) {
      paving(mats)
      strip(block, line, mats.brick, 0, end - 9, middle, 25, 0, 3.15)
      strip(block, line, mats.paver, 0, end - 9, middle, 6.46, 0.003, 3.15)
      strip(block, line, mats.road, end - 9, end, middle, 15.6, 0, 7)
    } else road(mats.road, middle, 15.6, 0, 7)
    // The common lead has just one pair of stock rails. Beyond the points
    // the rails, slot and hardware follow the same paths as the wheelsets.
    const cuts = [start, railEnd]
    if (line.track.market && start < toe && railEnd > toe) cuts.push(toe)
    if (line.track.terminal && start < line.end - toe && railEnd > line.end - toe)
      cuts.push(line.end - toe)
    cuts.sort((a, b) => a - b)
    for (let k = 1; k < cuts.length; k++) {
      const lo = cuts[k - 1],
        hi = cuts[k]
      const common = line.track.clearance((lo + hi) / 2) < toe
      for (const branch of common ? [1] : [-1, 1]) {
        const center = (s) => line.track.offset(s, branch)
        const railStrip = (mat, dx, w, h, r = 6) =>
          strip(block, line, mat, lo, hi, (s) => center(s) + dx, w, h, r)
        if (!mall) railStrip(mats.track, 0, 1.84, 0.009, 3.7)
        for (const dir of [-1, 1]) {
          railStrip(0x343235, dir * 0.54, 0.151, 0.016)
          railStrip(mats.rail, dir * 0.562, 0.066, 0.022)
          railStrip(0x6d6861, dir * 0.06, 0.082, 0.021)
          railStrip(0x595453, dir * 0.932, 0.022, 0.011)
          for (let s = lo + 1; s < hi; s += 4) {
            const p = place(block, line, s, center(s) + dir * 0.15)
            box(p, 0x494343, 0, 0.017, 0, 0.055, 0.009, 0.124)
          }
        }
        railStrip(0x151417, 0, 0.056, 0.024)
      }
    }
    const yellowStart = line.track.market ? Math.max(start, split) : start
    const yellowEnd = line.track.terminal ? Math.min(railEnd, line.end - split) : railEnd
    if (!mall && yellowStart < yellowEnd)
      for (const dir of [-1, 1])
        strip(block, line, 0xeaba4b, yellowStart, yellowEnd, middle + dir * 0.095, 0.074, 0.008)
    const cityCenter = b.street === 'California' || b.street === 'Powell' || b.street === 'Jackson'
    for (const dir of [-1, 1]) {
      const edge = -1.6 + dir * 7.65
      const lo = start + (b.turn ? 24 : 10),
        hi = end - (line.blocks[i + 1]?.turn ? 24 : 10)
      if (!mall)
        for (let s = lo; s < hi; s += 2) {
          const p = place(block, line, s + 1, edge)
          box(p, mats.walk, dir * 2.38, 0.044, 0, 4.72, 0.251, 1.988)
          box(
            p,
            s < lo + 6 || s > hi - 6 ? 0xb43829 : 0xb8afa0,
            dir * 0.055,
            0.079,
            0,
            0.16,
            0.206,
            1.994,
          )
        }
      // The east side of Powell opens into Union Square between Geary and Post.
      const lots = frontage(b, dir, hi - lo)
      if (lots[0].kind === 'square') {
        const square = place(block, line, (lo + hi) / 2, edge, false)
        box(square, mats.walk, 41, -3.8, 0, 82, 8, hi - lo)
        for (let k = 0; k < 5; k++)
          box(square, 0xd3c5af, 20, 0.31 + k * 0.22, 0, 17 - k * 1.3, 0.29, 17 - k * 1.3)
        for (const [h, r, y] of [
          [3, 2.5, 2.8],
          [1, 2.9, 4.55],
          [18, 1.15, 14],
          [0.7, 1.62, 23.2],
          [0.58, 1.35, 23.84],
        ])
          cyl(square, 0xd0c8b3, 20, y, 0, r, h, 24)
        cyl(square, 0x536c5b, 20, 25.7, 0, 0.67, 3.4, 12, 0.45)
        mesh(square, new T.SphereGeometry(0.42), 0x536c5b, 20, 27.68, 0)
        for (const k of [-1, 1]) {
          const wing = box(square, 0x536c5b, 20, 27.18, k * 0.99, 0.32, 0.57, 2.29)
          wing.rotation.x = -k * 0.43
        }
        for (let j = -3; j <= 3; j++) {
          plane(square, mats.tree, 9, 6, j * 11, 12, 12).rotation.y = -Math.PI / 2
          plane(square, mats.shop, 65, 14, j * 16, 16, 28, ((j + 3) % 3) / 3, 0, 1 / 3, 1).rotation.y =
            -Math.PI / 2
        }
        continue
      }
      streetscape(
        lots,
        dir,
        lo,
        (s, offset) => place(block, line, s, edge + dir * offset, false),
        line,
        mats,
        signCache,
      )
      if (mall) {
        boardingLine((s, x) => place(block, line, s, middle + x), dir, hi, mats)
        continue
      }
      const spot = curbActivity(line, i, dir)
      function parked(s, kind, shade) {
        const p = place(block, line, s, edge - dir * 1.35)
        shadow(p, mats.shade, 3.45, 6.11)
        if (dir < 0) p.rotateY(Math.PI)
        p.updateMatrix()
        block.parked.push({ matrix: p.matrix, kind, shade })
      }
      // Keep a clear exit in front of a departing driver. A second row
      // always has an occupied space beside it, even on a sparse block.
      if (spot?.double) parked(spot.s, 2, 9)
      for (let s = lo + 5; s < hi - 4; s += 7 + random() * 3) {
        if (random() < 0.31 || (s > line.end && s < line.end + 21)) continue
        const kind = Math.floor(random() * 3),
          shade = Math.floor(random() * 12)
        if (spot) {
          const gap = (s - spot.s) * dir
          if (spot.delivery && gap > -6.5 && gap < 12) continue
          if (!spot.delivery && gap > -6.4 && gap < (spot.double ? 6.4 : 14)) continue
        }
        parked(s, kind, shade)
      }
      for (let s = lo + 6 + random() * 6; s < hi; s += 14 + random() * 12) {
        // Leave clear sight lines to the corner sign and the two marquees.
        if (lots.at(-1).kind === 'cafe' && s > hi - 13) continue
        if (lots[0].kind === 'francis' && Math.abs(s - (lo + hi) / 2) < 10) continue
        if (lots[0].kind === 'barn' && s < lo + 12) continue
        const p = place(block, line, s, edge + dir * (1.1 + random()), false)
        const h = 5.4 + random() * 4.8
        const base = place(block, line, s, edge + dir * 1.46)
        shadow(base, mats.shade, 2.5, 2.5, 0.18)
        cyl(p, 0x554336, 0, 0.96, 0, 0.155, 2.05, 9, 0.81)
        for (const angle of [-0.52, 0.83]) {
          const tree = plane(p, mats.tree, 0, h * 0.48 + 0.98, 0, h * 1.06, h)
          tree.rotation.y = angle
        }
      }

      for (let s = lo + 1; s < hi; s += 38) lamp(place(block, line, s, edge + dir * 0.57, false), dir)
      if (!cityCenter && dir === 1 && start < line.end) {
        for (let s = lo + 16; s < hi && s + 41 < line.end; s += 41) {
          const post = place(block, line, s, edge + dir * 0.61, false)
          cyl(post, 0x604533, 0, 4.5, 0, 0.145, 9, 10, 0.64)
          box(post, 0x47352c, 0, 8.4, 0, 2.43, 0.125, 0.14)
          for (let k = -1; k <= 1; k++) {
            cyl(post, 0x283133, k, 8.54, 0, 0.068, 0.23, 9)
            const next = line.at(s + 41)
            const wire = new T.QuadraticBezierCurve3(
              new T.Vector3(k, 8.64, 0),
              new T.Vector3(k, 7.04 + (next.y - post.position.y) / 2, -20.5),
              new T.Vector3(k, 8.64 + next.y - post.position.y, -41),
            )
            mesh(post, new T.TubeGeometry(wire, 16, 0.013, 4), 0x241f19)
          }
        }
      }
      if (b.stop) {
        const p = place(block, line, start + 4, edge - dir * 0.14, false)
        cyl(p, 0x5c5547, 0, 1.89, 0, 0.046, 3.78)
        cyl(p, 0xe2b32c, 0, 2.16, 0, 0.051, 1.48)
        if (!signCache[i]) signCache[i] = sign(b.name, '#284631', '#fff')
        plane(p, signCache[i], -dir * 0.48, 3.54, 0, 1.42, 0.37)
        plane(p, mats.stop, 0, 2.79, 0.055, 0.75, 0.265)
        plane(p, signCache[i], -dir * 0.48, 3.54, -0.025, 1.42, 0.37).rotation.y = Math.PI
        plane(p, mats.stop, 0, 2.79, -0.055, 0.75, 0.265).rotation.y = Math.PI
      }
      if (i > 0 || dir === -1 || line.route.short) {
        const s = lo + 2 + random() * 2,
          p = place(block, line, s, edge + dir * 1.25, false)
        const k = Math.floor(random() * 4),
          ranges = [
            [0, 0.22],
            [0.23, 0.5],
            [0.52, 0.733],
            [0.743, 0.999],
          ]
        const [u, v] = ranges[k]
        plane(p, mats.people, 0, 1.016, 0, (v - u) * 4.52, 1.82, u, 0.07, v - u, 0.79)
      }
    }
    if (i === 0) originView(block)
    else junction(block, b, i)
    if (i > 0 && !b.turn) {
      const p = place(block, line, start, -1.6, false)
      box(p, mats.road, 0, -0.081, 0, 165, 0.15, 17)
      for (const side of [-1, 1]) {
        for (let j = -7; j <= 7; j++) box(p, 0xdad8ca, j, 0.029, side * 6.5, 0.46, 0.005, 2.55)
        box(p, 0xe5e0d3, 0, 0.031, side * 8.11, 15, 0.006, 0.175)
      }
      if (start === line.drop || (b.street === 'California' && b.cross === 'Powell')) {
        for (const k of [-1.55, 1.55])
          for (const z of [-0.54, 0, 0.54]) box(p, 0x474446, 0, 0.03, k + z, 85, 0.017, 0.09)
      }
    }
    for (const { dir, s } of markers) {
      if (s < start || s >= end) continue
      const marker = place(block, line, s, line.track.offset(s, dir))
      if (dir < 0) marker.rotateY(Math.PI)
      plane(marker, mats.letgo, 0, 0.068, 0, 1.95, 0.74).rotation.x = -Math.PI / 2
      for (const k of [-1, 1]) box(marker, 0xffce53, k * 1.39, 0.063, 0, 0.79, 0.012, 0.14)
    }
    return batch(block)
  }
  // Moving traffic is separate from the merged street geometry. Share
  // vehicle meshes and lamp materials between the visible intersections.
  const trafficViews = new Map()
  for (const [name, color] of Object.entries({
    red: 0xff3024,
    amber: 0xffbf12,
    green: 0x20ff9a,
    off: 0x202729,
    tail: 0x84121b,
  }))
    mats[name] = new T.MeshBasicMaterial({ color })
  function makeCrossing({ block, cars: traffic }) {
    const base = place(root, line, block.d, 0, false)
    const poles = group(base),
      heads = []
    for (const side of [-1, 1]) {
      const post = group(poles, -1.6 + side * 7.95, 0, -side * 8.55)
      cyl(post, 0x474e4b, 0, 2.65, 0, 0.086, 5.3)
      cyl(post, 0x343736, 0, 0.45, 0, 0.17, 0.9)
      box(post, 0x444945, -side * 2.85, 5.18, 0, 5.76, 0.11, 0.1)
      for (const offset of [0, 5.45]) {
        const x = post.position.x - side * offset
        const y = offset ? 4.65 : 3.32
        box(poles, 0x222321, x, y, post.position.z, 0.51, 1.39, 0.31)
        box(poles, 0xe6b34a, x, y, post.position.z + side * 0.16, 0.475, 1.35, 0.036)
        for (const [i, name] of ['red', 'amber', 'green'].entries()) {
          const yy = y + 0.425 * (1 - i)
          cyl(poles, 0x141a1a, x, yy, post.position.z + side * 0.233, 0.2, 0.16, 20).rotation.x =
            Math.PI / 2
          box(poles, 0x1b1f20, x, yy + 0.18, post.position.z + side * 0.32, 0.395, 0.044, 0.31)
          const bulb = cyl(base, mats.off, x, yy, post.position.z + side * 0.32, 0.155, 0.04, 22)
          bulb.rotation.x = Math.PI / 2
          heads.push({ name, bulb })
        }
      }
    }
    batch(poles)
    const cars = traffic.map(({ bus }) => {
      const o = group(base)
      if (bus) {
        shadow(o, mats.shade, 4.29, 15.95)
        o.roll = muniBus(o, mats, bus)
      } else shadow(o, mats.shade, 3.45, 6.11)
      return o
    })
    return { base, heads, cars }
  }
  const couriers = []
  function riderView() {
    const o = group(root)
    shadow(o, mats.shade, 1.53, 2.85)
    o.ride = courier(o, mats)
    return o
  }
  const roadCar = new T.Object3D()
  const tireShadows = new T.InstancedMesh(
    new T.PlaneGeometry(3.45, 6.11).rotateX(-Math.PI / 2).translate(0, 0.044, 0),
    mats.shade,
    120,
  )
  tireShadows.frustumCulled = false
  root.add(tireShadows)
  function drawTraffic(run, turn, eye) {
    tireShadows.count = 0
    let riders = 0
    for (const lane of run.street.lanes) {
      for (const group of [lane.cars, lane.waiting, lane.doubles, lane.turning]) {
        for (const car of group) {
          if (Math.abs(run.s - car.s) > 300) continue
          const p = streetPose(line, car)
          roadCar.position.set(p.x, p.y + 0.014, p.z)
          roadCar.rotation.set(Math.atan(p.g), -p.a, 0, 'YXZ')
          roadCar.rotateY((car.dir < 0 ? Math.PI : 0) + p.steer)
          roadCar.updateMatrix()
          const blink = (run.street.clock + car.shade * 0.17) % 0.78 < 0.39
          if (car.delivery) {
            if (roadCar.position.distanceToSquared(eye) > 120 ** 2) continue
            const model = (couriers[riders++] ??= riderView())
            model.visible = true
            model.position.copy(roadCar.position)
            model.quaternion.copy(roadCar.quaternion)
            model.ride(car, blink)
            continue
          }
          autos.add(
            roadCar.matrix,
            car.kind,
            car.shade,
            eye,
            car.travel,
            car.braking,
            blink ? car.indicator : 0,
          )
          if (roadCar.position.distanceToSquared(eye) < 110 ** 2)
            tireShadows.setMatrixAt(tireShadows.count++, roadCar.matrix)
        }
      }
    }
    for (; riders < couriers.length; riders++) couriers[riders].visible = false
    tireShadows.instanceMatrix.needsUpdate = true
    for (const crossing of run.traffic) {
      const { block, light, cars } = crossing
      let view = trafficViews.get(block)
      const visible = !turn && Math.abs(run.s - block.d) < 195
      if (!view && !visible) continue
      if (!view) trafficViews.set(block, (view = makeCrossing(crossing)))
      view.base.visible = visible
      if (!visible) continue
      for (const { name, bulb } of view.heads) bulb.material = mats[name === light ? name : 'off']
      cars.forEach(({ x, side, along, braking }, i) => {
        const o = view.cars[i]
        o.position.set(x, 0.036, -along)
        o.rotation.y = (-side * Math.PI) / 2
        o.updateWorldMatrix(true, false)
        if (o.roll) return o.roll(side * x)
        const variant = Math.floor(block.d / 10)
        autos.add(o.matrixWorld, (i + variant) % 3, (i * 5 + variant) % 12, eye, side * x, braking)
      })
    }
  }
  const tables = new Map()
  let activeDeck
  function deck(base) {
    const rotor = group(base),
      planks = group(rotor)
    const wood = (mats.tableWood ??= new T.MeshStandardMaterial({ map: t.wood, roughness: 0.78 }))
    cyl(base, 0x252427, 0, 0.035, 0, 5.23, 0.055, 108)
    cyl(base, 0xaf9c7e, 0, 0.067, 0, 5.19, 0.021, 108)
    cyl(base, 0x27211e, 0, 0.083, 0, 5.07, 0.026, 108)
    for (let i = -22; i <= 22; i++) {
      const z = i * 0.218
      const w = 2 * Math.sqrt(25 - z * z)
      box(planks, wood, 0, 0.105, z, w, 0.05, 0.198)
      for (const side of [-1, 1]) cyl(planks, 0x524b46, side * (w / 2 - 0.12), 0.135, z, 0.026, 0.012, 8)
    }
    for (const x of [-0.54, 0.54]) {
      const l = 2 * Math.sqrt(25 - x * x)
      box(planks, 0x282624, x, 0.136, 0, 0.161, 0.016, l)
      box(planks, mats.rail, x, 0.15, 0, 0.076, 0.024, l)
      box(base, mats.rail, x, 0.091, 7.81, 0.076, 0.024, 6.55).rotation.x = 0.019
    }
    box(planks, 0x171717, 0, 0.132, 0, 0.075, 0.011, 9.42)
    for (const side of [-1, 1]) {
      box(base, 0xffcb49, side * 1.6, 0.106, 5.3, 0.22, 0.064, 0.44)
      for (let j = 0; j < 8; j++) {
        const a = (0.26 + j * 0.285) * side
        const gate = group(base, Math.sin(a) * 5.65, 0, -Math.cos(a) * 5.65)
        gate.rotation.y = -a
        cyl(gate, 0x373b34, 0, 0.49, 0, 0.047, 0.99)
        cyl(gate, 0xe3aa50, 0, 1, 0, 0.066, 0.074)
        if (j < 7)
          for (const y of [0.46, 0.9])
            box(gate, 0x414843, side * 0.799, y, 0.115, 1.645, 0.043, 0.047).rotation.y = -side * 0.143
      }
    }
    for (let i = 0; i < 52; i++) {
      const a = (i * 2 * Math.PI) / 52
      cyl(planks, 0xa69c8a, 4.83 * Math.sin(a), 0.135, 4.83 * Math.cos(a), 0.034, 0.016, 6)
    }
    batch(planks)
    return rotor
  }
  function turntable(terminal) {
    const base = place(root, line, terminal, middle, false)
    if (terminal === 0) base.rotateY(Math.PI)
    base.translateZ(-deckDistance)
    const rotor = terminal === 0 ? marketDeck(base, mats) : deck(base)
    const tram = cableCar(rotor, mats, line.route, 27)
    tram.rotation.y = Math.PI
    shadow(tram, mats.shade, 3.9, 10.5)
    return { base, rotor, tram, crew: terminal === 0 ? marketCrew(base) : null }
  }
  const other = cableCar(root, mats, line.route, 19)
  shadow(other, mats.shade, 3.8, 10.1)
  // A switch target and steel tongues move together. The selected
  // branch stays latched while travelling, including during rollback.
  const switches = []
  function addSwitch(origin, sign) {
    const s = origin + sign * toe
    const base = place(root, line, s, middle)
    base.rotation.x = Math.atan((line.at(s + sign * 3).y - line.at(s).y) / (3 * sign))
    const post = group(base, -sign * 2.35, 0, 0)
    box(post, 0x2d302e, 0, 0.12, 0, 0.32, 0.23, 0.34)
    cyl(post, 0x383b39, 0, 0.53, 0, 0.045, 0.92)
    const flag = group(post, 0, 0.96, 0)
    box(flag, 0xefad35, 0, 0, 0, 0.5, 0.12, 0.1)
    box(flag, 0xfff2cc, 0.23, 0, 0, 0.1, 0.15, 0.115)
    const blades = []
    for (const side of [-1, 1]) {
      const tongue = group(base, side * 0.51, 0.034, 0)
      box(tongue, mats.rail, 0, 0, -sign * 1.4, 0.055, 0.02, 2.8)
      blades.push(tongue)
    }
    switches.push({ base, s, flag, blades, sign })
  }
  if (line.track.market) addSwitch(0, 1)
  if (line.track.terminal) addSwitch(line.end, -1)
  const guides = []
  if (switches.length) {
    mats.guide = new T.MeshBasicMaterial({ color: 0x92ffbf })
    for (const { sign } of switches) {
      const terminal = sign === 1 ? 0 : line.end
      const a = terminal + sign * toe,
        b = terminal + sign * (split + 8)
      for (const branch of [-1, 1]) {
        const guide = group(root)
        for (const side of [-1, 1])
          strip(
            guide,
            line,
            mats.guide,
            Math.min(a, b),
            Math.max(a, b),
            (s) => line.track.offset(s, branch) + side * 0.53,
            0.115,
            0.065,
          )
        guides.push({ guide, terminal, branch })
      }
    }
  }
  const clearBlock = (o) => {
    o.traverse((c) => c.geometry?.dispose())
    root.remove(o)
  }
  return {
    deckRing(camera) {
      const y = activeDeck === tables.get(0)?.base ? 0.013 : 0.15
      return Array.from({ length: 96 }, (_, i) => {
        const a = (i * Math.PI) / 48
        const p = new T.Vector3(5.05 * Math.cos(a), y, 5.05 * Math.sin(a))
          .applyMatrix4(activeDeck.matrixWorld)
          .project(camera)
        return [((1 + p.x) * innerWidth) / 2, ((1 - p.y) * innerHeight) / 2]
      })
    },
    deckPoint(camera, x, y) {
      if (!activeDeck) return
      const ray = new T.Raycaster()
      ray.setFromCamera(new T.Vector2((2 * x) / innerWidth - 1, 1 - (2 * y) / innerHeight), camera)
      const plane = new T.Plane(
        new T.Vector3(0, 1, 0),
        -activeDeck.position.y - (activeDeck === tables.get(0)?.base ? 0.013 : 0.15),
      )
      const point = ray.ray.intersectPlane(plane, new T.Vector3())
      return point && activeDeck.worldToLocal(point)
    },
    draw(run, camera, turn) {
      const branch = turn?.branch ?? run.branch
      const terminal = run.direction > 0 ? line.end : 0
      const center = turn ? terminal : run.s
      for (const entry of guides)
        entry.guide.visible =
          turn?.phase === 'done' && branch === entry.branch && entry.terminal === terminal
      for (const target of switches) {
        target.base.visible = Math.abs(center - target.s) < 125
        target.flag.rotation.z = branch * 0.63
        for (const blade of target.blades) blade.rotation.y = -target.sign * branch * 0.028
      }
      for (const { sign } of switches) {
        const end = sign === 1 ? 0 : line.end
        const near = Math.abs(center - end) < 155
        if (near && !tables.has(end)) tables.set(end, turntable(end))
        const table = tables.get(end)
        if (table) {
          table.base.visible = near
          table.tram.visible = !!turn && end === terminal
          table.crew?.(table.tram.visible ? turn : null)
        }
      }
      activeDeck = turn ? tables.get(terminal).base : null
      if (turn) {
        const { base, rotor, tram } = tables.get(terminal)
        rotor.rotation.y = (-turn.spinSign * turn.angle * Math.PI) / 180
        tram.position.set(
          0,
          0.026 + (terminal === 0 ? 0 : Math.min(1, turn.position * 1.75) * 0.129),
          turn.offset,
        )
        const distance = Math.max(1, 1.23 / camera.aspect)
        const eye = new T.Vector3(8.5, 9.3, 12.5).multiplyScalar(distance)
        if (camera.aspect < 0.89) eye.set(5.8, 10, 14).multiplyScalar(0.76 / camera.aspect)
        const focus = new T.Vector3(0, 0.65, Math.abs(turn.offset) * 0.8)
        if (terminal === 0) marketCamera(eye, focus, camera.aspect, turn.offset)
        if (turn.phase === 'spin') {
          // Expose the entire rim above the controls, even on narrow phones.
          const span = Math.min(0.83 * camera.aspect, innerHeight < 550 ? 0.57 : 0.64)
          eye.set(4, 15, 7).setLength(5.2 / (span * Math.tan((camera.fov * Math.PI) / 360)))
          focus.set(0, -1.9, 0)
        }
        if (turn.phase === 'done') {
          // Look over the car toward the points in the driving direction.
          focus.set(0, 0, 21)
          eye.set(0, 13, -19)
        }
        eye.applyQuaternion(base.quaternion)
        focus.applyQuaternion(base.quaternion).add(base.position)
        camera.position.copy(focus).add(eye)
        camera.lookAt(focus)
      }
      sky.position.copy(camera.position)
      sky.material.uniforms.bay.value =
        line.route.street === 'California' || line.route.practice
          ? 0
          : line.route.short
            ? 1
            : Math.min(1, Math.max(0, (run.s - line.end + 900) / 250))
      line.blocks.forEach((b, i) => {
        const visible =
          b.d < center + (turn ? 180 : run.direction > 0 ? 360 : 60) &&
          (line.blocks[i + 1]?.d ?? Infinity) > center - (turn ? 180 : run.direction > 0 ? 60 : 360)
        if (visible && !blocks.has(i)) blocks.set(i, build(i))
        if (!visible && blocks.has(i)) {
          clearBlock(blocks.get(i))
          blocks.delete(i)
        }
      })
      autos.begin(camera)
      for (const block of blocks.values()) {
        for (const car of block.parked) autos.add(car.matrix, car.kind, car.shade, camera.position)
      }
      drawTraffic(run, turn, camera.position)
      autos.commit()
      // Keep approaching cars on the opposite rail pair and clear of
      // both single-track leads. Orient the body through its two trucks.
      const direction = run.direction
      const s = turn ? null : passingPosition(run)
      other.visible = s !== null
      if (other.visible) {
        const a = line.track.point(s - 2.35, -run.branch)
        const b = line.track.point(s + 2.35, -run.branch)
        const heading = Math.atan2(b.x - a.x, a.z - b.z)
        const pitch = Math.atan2(b.y - a.y, Math.hypot(b.x - a.x, b.z - a.z))
        other.position.set((a.x + b.x) / 2, (a.y + b.y) / 2 + 0.025, (a.z + b.z) / 2)
        other.rotation.set(direction * pitch, -heading + (direction < 0 ? Math.PI : 0), 0, 'YXZ')
      }
    },
    dispose() {
      tireShadows.dispose()
      autos.dispose()
      root.traverse((o) => o.geometry?.dispose())
      scene.remove(root, sky)
      sky.geometry.dispose()
      sky.material.dispose()
      for (const m of [...Object.values(mats), ...Object.values(signCache)]) {
        if (m.map?.isCanvasTexture) m.map.dispose()
        m.dispose()
      }
    },
  }
}
