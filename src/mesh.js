import { asset } from './assets.js'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export const group = (parent, x = 0, y = 0, z = 0) => {
  const obj = new T.Group()
  obj.position.set(x, y, z)
  parent.add(obj)
  return obj
}
const paints = new Map()
export function paint(color) {
  if (color?.isMaterial) return color
  if (!paints.has(color)) paints.set(color, new T.MeshStandardMaterial({ color, roughness: 0.74 }))
  return paints.get(color)
}
export function mesh(p, geo, m, x = 0, y = 0, z = 0) {
  const obj = new T.Mesh(geo, paint(m))
  obj.position.set(x, y, z)
  obj.castShadow = true
  obj.receiveShadow = true
  p.add(obj)
  return obj
}
const cube = new T.BoxGeometry(),
  cylinders = new Map()
export function box(p, m, x, y, z, w, h, l) {
  const obj = mesh(p, cube, m, x, y, z)
  obj.scale.set(w, h, l)
  return obj
}
export function cyl(p, m, x, y, z, r, h, n = 16, ratio = 1) {
  const key = n + '-' + ratio
  if (!cylinders.has(key)) cylinders.set(key, new T.CylinderGeometry(ratio, 1, 1, n))
  const obj = mesh(p, cylinders.get(key), m, x, y, z)
  obj.scale.set(r, h, r)
  return obj
}
export function plane(p, m, x, y, z, w, h, u = 0, v = 0, du = 1, dv = 1) {
  const geo = new T.PlaneGeometry(w, h)
  const uv = geo.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, u + uv.getX(i) * du, v + uv.getY(i) * dv)
  if (m.vertexColors)
    geo.setAttribute('color', new T.BufferAttribute(new Float32Array(uv.count * 3).fill(1), 3))
  return mesh(p, geo, m, x, y, z)
}
export function sign(str, bg, color, width = 512, height = 128, size = 0.67) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, width, height)
  ctx.fillStyle = color
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = 'bold ' + height * size + 'px Arial'
  ctx.fillText(str, width / 2, height * 0.53, width * 0.93)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return new T.MeshBasicMaterial({ map })
}
// Merge static scenery per block. Color-only paints share a vertex-colored batch.
const flat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 })
export function batch(root) {
  root.updateWorldMatrix(true, true)
  const inv = root.matrixWorld.clone().invert(),
    byMat = new Map()
  root.traverse((obj) => {
    if (!obj.isMesh) return
    const geo = obj.geometry.clone().applyMatrix4(new T.Matrix4().multiplyMatrices(inv, obj.matrixWorld))
    let m = obj.material
    if (paints.get(m.color?.getHex()) === m) {
      geo.deleteAttribute('uv')
      const data = new Float32Array(geo.attributes.position.count * 3)
      for (let i = 0; i < data.length; i += 3) m.color.toArray(data, i)
      geo.setAttribute('color', new T.BufferAttribute(data, 3))
      m = flat
    }
    if (!byMat.has(m)) byMat.set(m, [])
    byMat.get(m).push(geo)
  })
  root.clear()
  byMat.forEach((geos, m) => {
    // Rounded boxes are non-indexed. Keep the indexed path for scenery,
    // and expand just the mixed batches of machined parts in the cab.
    const mixed = geos.some((g) => !!g.index !== !!geos[0].index)
    const merged = mergeGeometries(mixed ? geos.map((g) => (g.index ? g.toNonIndexed() : g)) : geos)
    const o = mesh(root, merged, m)
    if (m.transparent) o.castShadow = false
  })
  return root
}
export async function textures() {
  const loader = new T.TextureLoader(),
    all = {}
  await Promise.all(
    ['road', 'bay', 'houses', 'shops', 'hill', 'districts', 'people', 'tree', 'wood'].map(
      async (name) => {
        const t = await loader.loadAsync(asset('textures/' + name + '.webp'))
        t.colorSpace = T.SRGBColorSpace
        t.anisotropy = name === 'tree' ? 1 : 8
        t.wrapS = t.wrapT = T.RepeatWrapping
        all[name] = t
      },
    ),
  )
  return all
}
