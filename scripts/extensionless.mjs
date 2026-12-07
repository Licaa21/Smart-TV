// Import this first in a check that loads app modules which write `from './x'` without the extension.
import { register } from 'node:module'

register('./extensionless-hooks.mjs', import.meta.url)
