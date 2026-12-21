// Compile the exact Git pins and install their tools from their own lockfiles.
// For a local iteration after editing a kit, run npm run setup:kits again.
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'

for (const name of ['graph-kit', 'document-kit']) {
  const cwd = fileURLToPath(new URL('../vendor/' + name + '/', import.meta.url))
  if (!existsSync(join(cwd, 'package-lock.json'))) {
    // The WordPress-only checkout intentionally omits all submodules.
    if (process.env.npm_lifecycle_event === 'postinstall') {
      console.warn('Skipping missing ' + name + '. Initialize both kit submodules before installing the document tools.')
      continue
    }
    throw new Error('Missing ' + name + '. Run git submodule update --init vendor/document-kit vendor/graph-kit before npm ci.')
  }
  const run = args => execFileSync(process.execPath, [process.env.npm_execpath, ...args], { cwd, stdio: 'inherit' })
  run(['ci', '--include=dev', '--ignore-scripts', '--no-audit', '--no-fund'])
  run(['run', 'build'])
}
