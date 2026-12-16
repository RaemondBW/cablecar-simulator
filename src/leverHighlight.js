import * as T from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'

// Render just the selected control into a one-channel silhouette. Keeping the
// regular cab camera makes the outline follow partial pulls and head movement.
export function leverHighlight(scene, camera, targets) {
  const layers = {}
  for (const [i, [key, control]] of Object.entries(targets).entries()) {
    layers[key] = i + 1
    control.traverse((part) => {
      // Invisible hit boxes make the handles easier to grab on touchscreens.
      if (part.isMesh && part.material.visible) part.layers.enable(layers[key])
    })
  }
  const mask = new T.WebGLRenderTarget(1, 1, {
    format: T.RedFormat,
    depthBuffer: false,
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
  })
  const white = new T.MeshBasicMaterial({ depthTest: false })
  const step = new T.Vector2()
  const outline = new FullScreenQuad(
    new T.ShaderMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
      uniforms: { silhouette: { value: mask.texture }, pixel: { value: step } },
      vertexShader: `
      varying vec2 coord;
      void main() {
        coord = uv;
        gl_Position = vec4(position.xy, 0., 1.);
      }`,
      fragmentShader: `
      varying vec2 coord;
      uniform sampler2D silhouette;
      uniform vec2 pixel;
      void main() {
        float inside = texture2D(silhouette, coord).r;
        float edge = 0.;
        for (int i=0; i<8; i++) {
          float a = float(i) * 0.785398;
          vec2 offset = vec2(cos(a),sin(a)) * pixel * 2.5;
          edge = max(edge, texture2D(silhouette, coord + offset).r);
        }
        float glow = textureLod(silhouette, coord, 4.).r;
        vec4 halo = mix(vec4(0.,0.,0.,0.17), vec4(1.,0.58,0.08,0.64), smoothstep(0.,0.48,glow));
        vec4 border = mix(halo,vec4(1.,0.86,0.42,1.),edge);
        gl_FragColor = mix(border,vec4(1.,0.7,0.2,0.19),inside);
      }`,
    }),
  )
  return (renderer, key) => {
    const layer = layers[key]
    if (!layer) return
    const { x, y } = renderer.getSize(step)
    mask.setSize(x, y)
    step.set(1 / x, 1 / y)
    const previous = camera.layers.mask
    camera.layers.set(layer)
    scene.overrideMaterial = white
    renderer.setRenderTarget(mask)
    renderer.clear()
    renderer.render(scene, camera)
    renderer.setRenderTarget(null)
    scene.overrideMaterial = null
    camera.layers.mask = previous
    outline.render(renderer)
  }
}
