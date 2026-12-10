import { createHash } from 'node:crypto'
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { zipSync } from 'fflate'
import { build } from 'vite'

const root = fileURLToPath(new URL('../', import.meta.url))
const slug = 'brandkit-downloads'
const output = join(root, 'dist/wordpress', slug)
const assets = join(output, 'assets')
async function files(dir) {
  const names = []
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) names.push(...await files(path))
    else if (entry.isFile() && !entry.name.startsWith('.')) names.push(path)
  }
  return names.sort()
}

await rm(output, { recursive: true, force: true })
await cp(join(root, 'wordpress', slug), output, { recursive: true })
await build({
  configFile: false, root, base: './', publicDir: false,
  build: { outDir: assets, emptyOutDir: true, target: 'es2022', modulePreload: false,
    rolldownOptions: { input: { import: join(root, 'wordpress/importer/admin.js'), 'office-preview': join(root, 'wordpress/importer/office-preview.js') },
      output: { entryFileNames: '[name].js', chunkFileNames: 'chunks/[name]-[hash].js' } } }
})
// Standard packs omit the shared open-licence fonts. Keep a verified, same-origin copy for the importer.
const library = join(root, 'library')
const fonts = {}
for (const path of await files(join(library, 'fonts'))) {
  if (!/\.(ttf|otf)$|-OFL\.txt$/i.test(path)) continue
  const key = relative(library, path).split('\\').join('/')
  const target = join(assets, 'library', key)
  await mkdir(dirname(target), { recursive: true })
  await cp(path, target)
  if (/\.(ttf|otf)$/i.test(key)) fonts[key] = createHash('sha256').update(await readFile(path)).digest('hex')
}
await writeFile(join(assets, 'fonts.json'), JSON.stringify(fonts))
const archive = {}
for (const path of await files(output)) archive[slug + '/' + relative(output, path).split('\\').join('/')] = new Uint8Array(await readFile(path))
const bytes = zipSync(archive, { level: 9, mtime: new Date(1980, 0, 1) })
await writeFile(output + '.zip', bytes)
console.log(`${output}.zip (${bytes.length.toLocaleString()} bytes)`)
