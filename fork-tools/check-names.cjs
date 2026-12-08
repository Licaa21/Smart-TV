// Names read with no binding in scope and no known global, which the build lets through and the TV throws on.
//   node fork-tools/check-names.cjs            every file under src
//   node fork-tools/check-names.cjs <file>...  just those
const fs = require('fs')
const path = require('path')
const req = require('module').createRequire(path.resolve('package.json'))
const { parse } = req('@babel/parser')
const traverse = req('@babel/traverse').default

const globals = new Set(('window document navigator console setTimeout clearTimeout setInterval clearInterval ' +
  'requestAnimationFrame cancelAnimationFrame fetch Promise Math Date JSON Object Array String Number Boolean ' +
  'Map Set WeakMap WeakSet Symbol RegExp Error TypeError RangeError parseInt parseFloat isNaN isFinite Infinity NaN undefined ' +
  'encodeURIComponent decodeURIComponent encodeURI decodeURI URL URLSearchParams AbortController FormData Blob File FileReader ' +
  'Image Audio Event CustomEvent KeyboardEvent MouseEvent XMLHttpRequest WebSocket Worker localStorage sessionStorage indexedDB ' +
  'location history screen performance crypto atob btoa TextDecoder TextEncoder Uint8Array Uint16Array Uint32Array Int8Array ' +
  'Int16Array Int32Array Float32Array Float64Array ArrayBuffer DataView Intl Reflect Proxy BigInt structuredClone queueMicrotask ' +
  'ResizeObserver MutationObserver IntersectionObserver createImageBitmap OffscreenCanvas HTMLElement HTMLCanvasElement HTMLVideoElement ' +
  'Node Element getComputedStyle matchMedia alert caches self globalThis process require module exports __dirname arguments ' +
  'webapis webOS PalmSystem PalmServiceBridge webOSSystem CSS DOMParser XMLSerializer Notification ImageData Path2D FontFace ' +
  'requestIdleCallback cancelIdleCallback innerWidth innerHeight devicePixelRatio addEventListener removeEventListener dispatchEvent ' +
  'escape unescape ReadableStream Response Request Headers EventTarget MessageChannel WeakRef FinalizationRegistry Windows chrome ' +
  'MediaSource MediaMetadata TextTrackCue VTTCue Range NodeFilter scrollTo visualViewport SharedArrayBuffer Atomics WebAssembly ' +
  'Uint8ClampedArray Function DOMException setImmediate __APP_VERSION__ __PLATFORM__ DecompressionStream CompressionStream WebGLRenderingContext WebGL2RenderingContext').split(' '))

const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  const p = path.join(dir, e.name)
  return e.isDirectory() ? walk(p) : /\.(js|jsx)$/.test(e.name) ? [p] : []
})
let found = 0
for (const file of process.argv.length > 2 ? process.argv.slice(2) : walk("src")) {
  if (!fs.existsSync(file)) continue
  const code = fs.readFileSync(file, 'utf8')
  // The TV global is only one where the file asks for it, since many files hold a local by that name.
  const hasTv = /platform[\\/]tizen[\\/]/.test(file) || /typeof tizen\b|window\.tizen\b|\btizen\.(application|tvinputdevice|systeminfo)\b/.test(code)
  const ast = parse(code, { sourceType: 'module', plugins: ['jsx'] })
  traverse(ast, {
    ReferencedIdentifier(p) {
      const name = p.node.name
      if (p.isJSXIdentifier() && /^[a-z]/.test(name)) return
      if (p.scope.hasBinding(name, true) || globals.has(name) || (name === "tizen" && hasTv) || /^__[A-Z_]+__$/.test(name)) return
      if (p.parentPath.isUnaryExpression({ operator: 'typeof' })) return
      found++
      console.log(`${file}:${p.node.loc.start.line} ${name}`)
    },
    AssignmentExpression(p) {
      const l = p.node.left
      if (l.type === 'Identifier' && !p.scope.hasBinding(l.name, true)) { found++; console.log(`${file}:${l.loc.start.line} assigns ${l.name}`) }
    },
  })
}
console.log(`${found} unresolved`)
process.exitCode = found ? 1 : 0
