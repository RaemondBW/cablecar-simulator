import { readFile, writeFile, readdir } from 'node:fs/promises'
import { resolve } from 'node:path'

const root = resolve('dist')
const read = (name) => readFile(resolve(root, name), 'utf8')
const encode = async (name, mime) =>
  'data:' + mime + ';base64,' + (await readFile(resolve(root, name))).toString('base64')
const assets = {}
for (const [dir, suffix, mime] of [
  ['audio', '.mp3', 'audio/mpeg'],
  ['textures', '.webp', 'image/webp'],
]) {
  for (const file of await readdir(resolve(root, dir))) {
    if (file.endsWith(suffix)) assets[dir + '/' + file] = await encode(dir + '/' + file, mime)
  }
}
let html = await read('index.html')
const script = html.match(/<script [^>]*src="\/([^"]+)"><\/script>/)
const style = html.match(/<link rel="stylesheet" [^>]*href="\/([^"]+)">/)
const js = await read(script[1])
let css = await read(style[1])
const font = css.match(/url\(\/([^)]+woff2)\)/)
css = css.replace(font[0], 'url(' + (await encode(font[1], 'font/woff2')) + ')')
html = html
  .replaceAll('/tram.svg', await encode('tram.svg', 'image/svg+xml'))
  .replace(style[0], () => '<style>' + css + '</style>')
  .replace(
    script[0],
    () =>
      '<script>globalThis.cableCarFiles=' +
      JSON.stringify(assets) +
      '</script>\n<script type="module">' +
      js.replaceAll('</script', '<\\/script') +
      '</script>',
  )
// Retain the licensing information alongside the embedded libraries.
const notices = []
for (const file of ['three/LICENSE', 'lucide/LICENSE', '@fontsource-variable/inter/LICENSE']) {
  notices.push(await readFile('node_modules/' + file, 'utf8'))
}
html = html.replace(
  '</body>',
  () =>
    '<template id="licenses">' +
    notices.join('\n').replaceAll('&', '&amp;').replaceAll('<', '&lt;') +
    '</template></body>',
)
await writeFile(resolve(root, 'Cable Car Simulator.html'), html)
