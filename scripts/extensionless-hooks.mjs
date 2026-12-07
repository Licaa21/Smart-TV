// Node resolver hook: a relative import without an extension, as the Vite build allows, gets .js, .jsx or /index.js.
// A path that already is a file (a name with a dot in it, an import that has its extension) is left as it is.
import { existsSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const isFile = (path) => existsSync(path) && statSync(path).isFile()

export async function resolve(specifier, context, next) {
  if (specifier.startsWith('.') && context.parentURL) {
    const base = new URL(specifier, context.parentURL)
    const path = fileURLToPath(base)
    if (!isFile(path)) {
      for (const tail of ['.js', '.jsx', '/index.js']) {
        if (isFile(path + tail)) return next(base.href + tail, context)
      }
    }
  }
  return next(specifier, context)
}
