// Node resolver hook: a relative import without an extension, as the Vite build allows, gets .js, .jsx or /index.js.
import { existsSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

export async function resolve(specifier, context, next) {
  if (specifier.startsWith('.') && !/\.[a-z]+$/i.test(specifier) && context.parentURL) {
    const base = new URL(specifier, context.parentURL)
    for (const tail of ['.js', '.jsx', '/index.js']) {
      const path = fileURLToPath(base) + tail
      if (existsSync(path) && statSync(path).isFile()) return next(base.href + tail, context)
    }
  }
  return next(specifier, context)
}
