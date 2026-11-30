#!/usr/bin/env node
// Package the same connected-manual component and engine as the app into one offline HTML.
// Every published number is resolved from the supplied brand and the loaded font outlines.
import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, extname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'
import react from '@vitejs/plugin-react'
import { loadBrandFontsFromDisk, findAsset } from '../src/fonts/node.js'
import { connectedDiagramChoices, renderConnectedDiagram, connectedOptionsFrom } from '../src/engine/connected-manual-registry.js'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const usage = `Usage: node scripts/build-connected-manual-proof.mjs --brand BRAND_FOLDER --out OUTPUT_HTML [--sources SOURCE_ASSETS_JSON] [--diagrams IDS]

--brand    Folder containing brand.json and the fonts it names.
--sources  Required for Hydro original-scan comparisons. JSON keyed by diagram ID: {src, crop, page, label, beforeSrc?}.
           Image paths may be absolute or relative to this JSON; data URLs also work.
--diagrams Optional comma-separated IDs to export; the HTML still contains every application.
--out      Self-contained HTML. SVGs, measured models and reusable options are written beside it.
`
const arguments_ = process.argv.slice(2)
const options = {}
for (let index = 0; index < arguments_.length; index++) {
  const argument = arguments_[index]
  if (argument === '--help' || argument === '-h') { console.log(usage); process.exit(0) }
  if (!['--brand', '--sources', '--out', '--diagrams'].includes(argument)) throw new Error(`Unknown option: ${argument}\n${usage}`)
  const value = arguments_[++index]
  if (!value || value.startsWith('--')) throw new Error(`${argument} needs a value.`)
  options[argument.slice(2)] = argument === '--diagrams' ? value : resolve(value)
}
for (const name of ['brand', 'out']) if (!options[name]) throw new Error(`--${name} is required.\n${usage}`)
if (!/\.html?$/i.test(options.out)) throw new Error('--out must name an .html file.')

const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const htmlEscape = value => String(value).replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]))
const json = value => `${JSON.stringify(value, null, 2)}\n`
const inlineJson = value => JSON.stringify(value).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029')
const mimeTypes = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.gif': 'image/gif', '.avif': 'image/avif' }
const assetManifest = []
const embedImage = async (value, label) => {
  if (typeof value !== 'string' || !value) throw new Error(`${label} must be a local image path or data URL.`)
  if (/^data:image\//i.test(value)) return value
  if (/^[a-z][a-z\d+.-]*:/i.test(value) && !value.startsWith('file:')) throw new Error(`${label} must be local. Download its source image before building the portable proof.`)
  const filename = value.startsWith('file:') ? fileURLToPath(value) : resolve(dirname(options.sources), value)
  const mime = mimeTypes[extname(filename).toLowerCase()]
  if (!mime) throw new Error(`${label} has an unsupported image format: ${filename}`)
  const bytes = await readFile(filename)
  assetManifest.push({ kind: 'source-image', id: label, mime, bytes: bytes.length, sha256: hash(bytes) })
  return `data:${mime};base64,${bytes.toString('base64')}`
}

const brandBytes = await readFile(join(options.brand, 'brand.json'))
const brand = JSON.parse(brandBytes)
const descriptors = connectedDiagramChoices(brand)
if (!descriptors.length) throw new Error('This brand has no connected manual adapter.')
if (brand.id === 'bc-hydro-1983' && !options.sources) throw new Error('--sources is required for the Hydro source comparisons.')
const sourceInput = options.sources ? JSON.parse(await readFile(options.sources, 'utf8')) : {}
const sourceAssets = {}
for (const descriptor of brand.id === 'bc-hydro-1983' ? descriptors : descriptors.filter(item => sourceInput[item.id])) {
  const source = sourceInput[descriptor.id]
  if (!source || typeof source !== 'object') throw new Error(`The source assets JSON has no ${descriptor.id} entry.`)
  sourceAssets[descriptor.id] = {
    ...source,
    src: await embedImage(source.src, `${descriptor.id}.src`),
    ...(source.beforeSrc ? { beforeSrc: await embedImage(source.beforeSrc, `${descriptor.id}.beforeSrc`) } : {})
  }
}

const fontFiles = {}
for (const file of new Set(Object.values(brand.fonts ?? {}).map(spec => spec.file).filter(Boolean))) {
  const bytes = brand.assets?.[file] == null ? await readFile(findAsset(options.brand, file)) : Buffer.from(brand.assets[file], 'base64')
  fontFiles[file] = bytes.toString('base64')
  assetManifest.push({ kind: 'font', id: file, bytes: bytes.length, sha256: hash(bytes) })
}
const fonts = await loadBrandFontsFromDisk(brand, options.brand)
if (fonts.failures.length) throw new Error(`Font loading failed: ${fonts.failures.map(failure => `${failure.key}: ${failure.error.message}`).join('; ')}`)
if (!fonts.has('body')) throw new Error('The source brand must supply a loadable body font.')

// The saved options come from actual controls, and replay through the same public engine.
// They are not separately maintained diagram presets or pre-rendered demonstration states.
const selectedIds = options.diagrams?.split(',').filter(Boolean)
if (selectedIds?.some(id => !descriptors.some(item => item.id === id))) throw new Error('Unknown diagram requested by --diagrams.')
const diagrams = descriptors.filter(item => !selectedIds || selectedIds.includes(item.id)).map(descriptor => {
  const rendered = renderConnectedDiagram({ brand, fonts }, descriptor.id)
  const defaults = connectedOptionsFrom(rendered.model)
  const replay = renderConnectedDiagram({ brand, fonts }, descriptor.id, defaults)
  if (replay.svg !== rendered.svg) throw new Error(`${descriptor.id}: exported source options do not reproduce the default diagram.`)
  return { ...descriptor, rendered, config: { schema: 'brandkit.connected-manual@1', brandId: brand.id, diagram: descriptor.id, options: defaults } }
})

// Ignore the site's Vite config: this build has one entry, one inlined CSS sheet, and no
// runtime imports. The PDF exporter is bundled here too, including its lazy dependencies.
const built = await build({
  root,
  configFile: false,
  plugins: [react()],
  resolve: { dedupe: ['react', 'react-dom'] },
  logLevel: 'warn',
  define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  build: {
    write: false,
    target: 'es2020',
    minify: true,
    sourcemap: false,
    cssCodeSplit: false,
    assetsInlineLimit: Number.MAX_SAFE_INTEGER,
    lib: { entry: join(root, 'src/standalone/connected-manual.jsx'), name: 'BrandkitConnectedManualProof', formats: ['iife'], fileName: () => 'connected-manual.js' },
    rolldownOptions: { output: { codeSplitting: false } }
  }
})
const outputs = (Array.isArray(built) ? built : [built]).flatMap(result => result.output)
const chunks = outputs.filter(output => output.type === 'chunk')
const styles = outputs.filter(output => output.type === 'asset' && output.fileName.endsWith('.css'))
const extraAssets = outputs.filter(output => output.type === 'asset' && !output.fileName.endsWith('.css'))
// Rolldown lists an inlined dynamic import as a reference to this same chunk. Only a
// different file (or a surviving import expression) represents a runtime dependency.
const externalDynamicImports = chunks.flatMap(chunk => chunk.dynamicImports.filter(name => name !== chunk.fileName))
if (chunks.length !== 1 || chunks[0].imports.length || externalDynamicImports.length || extraAssets.length || /\bimport\s*\(/.test(chunks[0].code)) throw new Error(`Portable build has external pieces: ${JSON.stringify(outputs.map(output => ({ file: output.fileName, type: output.type, imports: output.imports, dynamicImports: output.dynamicImports })))}`)
const css = styles.map(output => String(output.source)).join('\n')
if (/url\(\s*['"]?(?!data:|#)[^'"\s)]/i.test(css)) throw new Error('The portable stylesheet still references an external asset.')
const script = chunks[0].code.replace(/<\/script/gi, '<\\/script')
const payload = { schema: 'brandkit.connected-manual-proof@1', brand, fontFiles, sourceAssets }
const title = `${brand.name ?? brand.id} — connected manual proof`
const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; connect-src 'none'; worker-src blob:; base-uri 'none'; form-action 'none'; object-src 'none'">
<title>${htmlEscape(title)}</title>
<style>html{color-scheme:light}body{margin:0;background:#f5f5f2;color:#202925;font-family:system-ui,sans-serif}.proof-loading,.proof-failure{max-width:720px;margin:60px auto;padding:28px;line-height:1.5}.proof-failure{background:white;border:1px solid #d2d8d3;border-radius:12px}.proof-failure h1{font-size:24px}${css.replace(/<\/style/gi, '<\\/style')}</style>
</head>
<body>
<div id="connected-manual-root" data-proof-status="loading"><p class="proof-loading">Opening the connected manual and its embedded fonts…</p></div>
<noscript><p class="proof-failure">Enable JavaScript to edit the actual diagram elements and recalculate their measurements. The accompanying SVG files can be opened without JavaScript.</p></noscript>
<script type="application/json" id="connected-manual-data">${inlineJson(payload)}</script>
<script>${script}</script>
</body>
</html>
`

const destination = dirname(options.out)
await mkdir(destination, { recursive: true })
const files = new Map([[options.out, html]])
for (const { id, rendered, config } of diagrams) {
  files.set(join(destination, `${id}.svg`), rendered.svg)
  files.set(join(destination, `${id}.model.json`), json(rendered.model))
  files.set(join(destination, `${id}.options.json`), json(config))
}
files.set(join(destination, 'connected-manual-options.json'), json({ schema: 'brandkit.connected-manual-options@1', brand: brand.id, diagrams: Object.fromEntries(diagrams.map(diagram => [diagram.id, diagram.config])) }))
files.set(join(destination, 'connected-manual-models.json'), json({ schema: 'brandkit.connected-manual-models@1', brand: brand.id, diagrams: Object.fromEntries(diagrams.map(diagram => [diagram.id, diagram.rendered.model])) }))
for (const [filename, content] of files) await writeFile(filename, content)
const manifest = {
  schema: 'brandkit.connected-manual-proof-build@1',
  brand: brand.id,
  brandSourceSha256: hash(brandBytes),
  sourcePdfSha256: [...new Set(diagrams.map(diagram => diagram.rendered.model.source.pdfSha256).filter(Boolean))],
  offline: true,
  sourceOptionsReplay: 'Exact SVG equality checked for each exported default option document',
  assets: assetManifest,
  diagrams: diagrams.map(({ id, rendered }) => ({ id, valid: rendered.model.valid, measurements: rendered.model.measurements.length, failed: rendered.model.measurements.filter(measurement => measurement.status === 'fail').map(measurement => measurement.id) })),
  files: [...files].map(([filename, content]) => ({ name: filename.slice(destination.length + 1), bytes: Buffer.byteLength(content), sha256: hash(content) }))
}
await writeFile(join(destination, 'connected-manual-proof-build.json'), json(manifest))
console.log(json({ html: options.out, bytes: Buffer.byteLength(html), embeddedFontFiles: Object.keys(fontFiles).length, diagrams: manifest.diagrams, exportedFiles: files.size + 1 }))
