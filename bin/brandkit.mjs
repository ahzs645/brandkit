#!/usr/bin/env node
// Portable brand assets and complete documentation packs from the same brand definition.
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join, resolve, sep, basename } from 'node:path'
import { buildKit, groupOf } from '../src/engine/kit.js'
import { validateBrand } from '../src/engine/brand.js'
import { assetRecord } from '../src/engine/catalog.js'
import { indexHtml } from '../src/engine/web.js'
import { loadBrandFontsFromDisk, readAssetFromDisk } from '../src/fonts/node.js'

const [command, file, ...rest] = process.argv.slice(2)
const option = (name) => {
  const index = rest.indexOf(name)
  if (index < 0) return undefined
  const value = rest[index + 1]
  if (!value || value.startsWith('--')) throw new Error(`${name} needs a value.`)
  return value
}
const has = (name) => rest.includes(name)
const validateOptions = () => {
  const valued = new Set(command === 'recipe' ? ['--input', '--out'] : command === 'pdf' ? ['--out', '--brand', '--pdf-engine'] : command === 'check' ? [] : command === 'guidebook' ? ['--layout', '--settings', '--out'] : ['--out', '--pack', '--paper', '--purpose', '--values', '--content', '--source-revision'])
  const flags = new Set(command === 'recipe' ? ['--pdf'] : command === 'guidebook' ? ['--html', '--pptx'] : ['build', 'documents'].includes(command) ? ['--office', '--pdf', '--zip'] : [])
  for (let i = 0; i < rest.length; i++) {
    if (valued.has(rest[i])) { option(rest[i]); i++; continue }
    if (!flags.has(rest[i])) throw new Error(`Unknown option: ${rest[i]}`)
  }
}
const encoder = new TextEncoder()
const json = (value) => encoder.encode(`${JSON.stringify(value, null, 2)}\n`)
const usage = `usage: brandkit check <brand.json>
       brandkit build <brand.json> [--out folder] [--pack complete|logos|documents|web|print] [--office]
       brandkit documents <brand.json> [--out folder] [--paper letter|a4|both] [--purpose product|report|brief|portfolio] [--values values.json | --content publication.json] [--pdf] [--zip]
       brandkit guidebook <brand.json> [--layout id] [--settings settings.json] [--html | --pptx] [--out folder]
       brandkit recipe <brand.json> --input <recipe-job.json> --out <folder> [--pdf]
       brandkit pdf <master.docx> [--out folder] [--brand brand.json] [--pdf-engine document-kit|libreoffice]
       brandkit handover <record.json> --provider <brand.json> --client <brand.json> --out <folder> [--paper letter|a4] [--provider-logo <original.png>] [--cover] [--cover-variant <id>] [--pdf] [--issue]
       brandkit catalog <pack.zip or folder>… [--out catalog.json] [--name "Catalog name"] [--check]
       brandkit pack <brand folder or folder of brands>… [--out folder] [--name "Catalog name"] [--base-url url] [--bundle [file.zip]]
       brandkit dev [brand folder or folder of brands]… [--build "command"] [--watch path]… [--ignore path]… [--site folder] [--port n] [--app folder] [--app-port n] [--no-app]

The documents command creates native Word files, printable HTML, editable content JSON and brand assets.
--pdf lays each Word master out as its PDF with document-kit, as the app's preview shows it.
The pdf command refreshes a PDF after a Word master has been edited. --brand supplies its fonts.
--pdf-engine libreoffice converts with LibreOffice instead (set SOFFICE_PATH when soffice is not on
PATH), for a Word file edited in Word whose features the layout does not draw.
The guidebook command writes the brand's whole guide as SVG pages, or with --html as one page that
prints to PDF, or with --pptx as PowerPoint slides with editable text and shapes. --settings takes the file the app's Guidebook view saves. Without a layout it lists them.
The build command keeps its vector/text default; --office enables generated Office files in Node.
The pack command makes brand packs (one zip per brand) and a catalog.json listing them; --bundle
also writes every pack into one brand bundle that adds all of its brands at once.
The dev command rebuilds and repacks on every save and runs brandkit against the packs, reloading
it as they change; settings can live in brandkit.dev.json.`

const load = async (path) => {
  const absolute = resolve(path)
  // Downloaded kits put their definition in source/ and their assets beside that folder.
  const definitionFolder = dirname(absolute)
  const folder = basename(definitionFolder) === 'source' && basename(absolute) === 'brand.json' ? dirname(definitionFolder) : definitionFolder
  const brand = JSON.parse(await readFile(absolute, 'utf8'))
  const problems = validateBrand(brand)
  if (problems.length) throw new Error(problems.join('\n'))
  const fonts = await loadBrandFontsFromDisk(brand, folder)
  return { brand, fonts, folder }
}

const main = async () => {
  if (!command || command === '--help' || command === 'help') { console.log(usage); return }
  if (command === 'catalog') { const { catalog } = await import('../src/pack/catalog-cli.js'); catalog(process.argv.slice(3)); return }
  if (command === 'dev') { const { dev } = await import('../src/dev/cli.js'); await dev(process.argv.slice(3)); return }
  if (command === 'pack') { const { pack } = await import('../src/pack/cli.js'); pack(process.argv.slice(3)); return }
  if (command === 'handover') { const { handover } = await import('../src/handover/cli.js'); await handover(process.argv.slice(3)); return }
  if (!file || !['build', 'check', 'documents', 'guidebook', 'pdf', 'recipe'].includes(command)) throw new Error(usage)
  validateOptions()
  if (command === 'pdf') {
    const { pdfFromDocx } = await import('../src/export/node.js')
    const brandPath = option('--brand')
    const ctx = brandPath ? await load(brandPath) : undefined
    const result = await pdfFromDocx(file, { outDir: option('--out') ?? dirname(resolve(file)), ctx, engine: option('--pdf-engine') ?? 'document-kit', onNotice: (notice) => console.warn(notice) })
    console.log(`PDF exported from the Word master: ${result}`)
    return
  }
  if (command === 'check') {
    const brand = JSON.parse(await readFile(resolve(file), 'utf8'))
    const problems = validateBrand(brand)
    if (problems.length) throw new Error(problems.join('\n'))
    console.log(`${brand.name}: no problems found`)
    return
  }
  const { brand, fonts, folder } = await load(file)
  if (fonts.failures.length) throw new Error(`Required brand fonts could not be loaded: ${fonts.failures.map(({ key, error }) => `${key}: ${error.message}`).join('; ')}`)
  if (command === 'guidebook') {
    const { guideBook, guidebookLayouts, guidebookSnapshot, parseGuidebookRecipe } = await import('../src/engine/guidebook/index.js')
    const settings = { ...brand.guidebook, ...(option('--settings') ? parseGuidebookRecipe(await readFile(resolve(option('--settings')), 'utf8')) : {}), ...(option('--layout') ? { layout: option('--layout') } : {}) }
    if (!settings.layout) { console.log(guidebookLayouts().map((layout) => `${layout.id.padEnd(18)}${layout.description}`).join('\n')); return }
    const book = guideBook({ brand, fonts }, settings)
    const { guideSnapshotFiles } = await import('../src/export/guide-templates.js')
    const out = resolve(option('--out') ?? `${brand.id}-guidebook`)
    await mkdir(out, { recursive: true })
    if (has('--pptx')) {
      const { guidebookPptx } = await import('../src/export/guidebook-pptx.js')
      const { createNodeRenderer } = await import('../src/export/node.js')
      const deck = await guidebookPptx({ brand, fonts }, settings, { png: (await createNodeRenderer()).png })
      await writeFile(join(out, deck.name), deck.bytes)
      for (const notice of deck.notices) console.warn(notice)
    } else for (const file of await guideSnapshotFiles(guidebookSnapshot(book), has('--html') ? 'html' : 'svg', { title: `${brand.name} ${book.title}` })) await writeFile(join(out, file.name), file.bytes)
    for (const issue of book.issues) console.warn(`${issue.page} ${issue.title}: ${issue.message}`)
    console.log(`${book.pages.length} pages written to ${out}`)
    return
  }
  if (command === 'recipe') {
    if (!option('--input') || !option('--out')) throw new Error('recipe requires --input and --out.')
    const { exportRecipe } = await import('../src/recipes/node.js')
    const input = resolve(option('--input'))
    const job = JSON.parse(await readFile(input, 'utf8'))
    const outDir = resolve(option('--out'))
    const names = await exportRecipe({ brand, fonts }, job, { outDir, pdf: has('--pdf'), baseDir: dirname(input) })
    console.log(brand.name + ': ' + names.join(', ') + ' written to ' + outDir)
    return
  }
  const valuesPath = option('--values')
  const contentPath = option('--content')
  if (valuesPath && contentPath) throw new Error('Choose either --values or --content.')
  const values = valuesPath ? JSON.parse(await readFile(resolve(valuesPath), 'utf8')) : undefined
  const ctx = { brand, fonts, values, sourceRevision: option('--source-revision') }
  const out = resolve(option('--out') ?? `${brand.id}-${command === 'documents' ? 'documents' : 'kit'}`)
  const paper = option('--paper') ?? 'both'
  const purpose = option('--purpose')
  const purposes = purpose?.split(',')
  if (!['both', 'letter', 'a4'].includes(paper)) throw new Error('--paper must be letter, a4 or both.')
  if (purposes?.some((entry) => !['product', 'report', 'brief', 'portfolio'].includes(entry))) throw new Error('--purpose must be product, report, brief or portfolio, or a comma-separated list of these.')
  const withOffice = command === 'documents' || has('--office')
  if ((contentPath || has('--pdf')) && !withOffice) throw new Error('--content and --pdf require documents or build --office.')
  // The PNG renderer draws the logo in Word masters and print views alike; Word masters' PDFs (--pdf)
  // are each master laid out by document-kit, in the brand's faces.
  const nodeExport = await import('../src/export/node.js')
  const renderer = { ...await nodeExport.createNodeRenderer(), layout: (docx, { namedFonts }) => nodeExport.layoutPdf(docx, { faces: namedFonts }) }
  const filter = (entry) => {
    if (entry.document) {
      if (contentPath) return false
      if ((paper !== 'both' || purpose) && !entry.document.publication) return false
      if (entry.document.publication && ((paper !== 'both' && entry.document.paper !== paper) || (purposes && !purposes.includes(entry.document.purpose)))) return false
    }
    if (paper !== 'both' && /^source\/document-profile-/.test(entry.path)) return entry.path.endsWith(`-${paper}.json`)
    return true
  }
  const result = await buildKit(ctx, {
    renderer, readAsset: (src) => readAssetFromDisk(folder, src), rasters: false, pdfs: false,
    office: withOffice, officePdfs: withOffice && has('--pdf'), documentation: true, pack: command === 'documents' ? 'documents' : option('--pack') ?? 'complete',
    sourceRevision: option('--source-revision'), filter
  })
  if (result.skipped.length) throw new Error(`Export incomplete: ${result.skipped.map(({ path, error }) => `${path}: ${error.message}`).join('; ')}`)
  const files = result.files
  const publicationMetadata = new Map(JSON.parse(new TextDecoder().decode(files.get('web/asset-catalog.json'))).assets
    .filter((record) => record.purpose).map((record) => [record.path, { publication: true, purpose: record.purpose, paper: record.paper, profileVersion: record.profileVersion }]))
  if (contentPath) {
    const { validatePublication } = await import('../src/engine/documentation.js')
    const { publicationDocx, publicationPrintHtml } = await import('../src/export/publication.js')
    const publication = JSON.parse(await readFile(resolve(contentPath), 'utf8'))
    const problems = validatePublication(publication)
    if (problems.length) throw new Error(problems.join('\n'))
    if (publication.profile.brandId !== brand.id) throw new Error('The publication and brand definition must have the same brand id.')
    const stem = `${brand.id}-${String(publication.id).replace(/[^a-z0-9_-]/gi, '-')}`
    files.set(`documents/${stem}.docx`, await publicationDocx(ctx, publication, { png: renderer.png }))
    files.set(`documents/${stem}.html`, encoder.encode(await publicationPrintHtml(ctx, publication, { png: renderer.png })))
    files.set(`documents/${stem}.json`, json(publication))
    for (const extension of ['docx', 'html', 'json']) publicationMetadata.set(`documents/${stem}.${extension}`, {
      publication: true, purpose: publication.purpose, paper: publication.paper, profileVersion: publication.profile.status.documentationVersion
    })
  }
  await mkdir(out, { recursive: true })
  for (const [relative, bytes] of files) {
    const target = resolve(out, relative)
    if (!target.startsWith(out + sep)) throw new Error(`An export path escapes the output folder: ${relative}`)
    await mkdir(dirname(target), { recursive: true })
    await writeFile(target, bytes)
  }
  if (has('--pdf')) {
    // A master the kit did not lay out (a --content publication) is laid out here, as the kit's are.
    for (const path of [...files.keys()].filter((path) => path.endsWith('.docx') && !files.has(path.replace(/\.docx$/, '.pdf')))) {
      const pdf = await nodeExport.layoutPdf(files.get(path), { ctx })
      for (const notice of pdf.notices) console.warn(`${path}: ${notice}`)
      await writeFile(join(out, path.replace(/\.docx$/, '.pdf')), pdf.bytes)
      files.set(path.replace(/\.docx$/, '.pdf'), pdf.bytes)
    }
  }
  // Refresh the catalog/index after custom content or canonical PDF conversion.
  const records = await Promise.all([...files].filter(([path]) => !['index.html', 'web/asset-catalog.json'].includes(path))
    .map(async ([path, bytes]) => {
      const document = publicationMetadata.get(path) ?? (path.endsWith('.pdf') ? publicationMetadata.get(path.replace(/\.pdf$/, '.docx')) : undefined)
      const record = await assetRecord(brand, path, bytes, groupOf(path), { document })
      if (path.endsWith('.pdf') && files.has(path.replace(/\.pdf$/, '.docx'))) record.derivedFrom = path.replace(/\.pdf$/, '.docx')
      return record
    }))
  files.set('web/asset-catalog.json', json({ schema: 'brandkit/asset-catalog/2', brand: brand.name, brandId: brand.id, version: brand.version, sourceRevision: option('--source-revision') ?? null, pathBase: 'Package root, one folder above this catalog', assetCount: records.length, assets: records }))
  files.set('index.html', encoder.encode(indexHtml(ctx, records)))
  await mkdir(join(out, 'web'), { recursive: true })
  await writeFile(join(out, 'web/asset-catalog.json'), files.get('web/asset-catalog.json'))
  await writeFile(join(out, 'index.html'), files.get('index.html'))
  if (has('--zip')) {
    const { zip } = await import('../src/export/render.js')
    await writeFile(`${out}.zip`, await zip(files, basename(out)))
  }
  console.log(`${brand.name}: ${files.size} files written to ${out}${has('--zip') ? ` and ${out}.zip` : ''}`)
}

main().catch((error) => { console.error(error.message); process.exitCode = 1 })
