import { unzipSync, zipSync, strToU8 } from 'fflate'
import { brandDefinitions, inspectBrandFiles, packMemberPath } from '../../src/pack/host.js'
import { sha256 } from '../../src/pack/format.js'
import { logoOptions } from '../../src/engine/brand.js'
import { logoDocument } from '../../src/engine/artwork.js'
import { humanize } from '../../src/engine/format.js'
import { renderTemplate } from '../../src/engine/templates.js'
import { loadBrandFonts } from '../../src/fonts/provider.js'
import { officeFile } from '../../src/export/office.js'
import formats from '../brandkit-downloads/formats.json' with { type: 'json' }

const MiB = 1024 * 1024
export const limits = { archive: 32 * MiB, expanded: 96 * MiB, file: 8 * MiB, total: 32 * MiB, selection: 100 }
const extension = name => name.split('.').pop().toLowerCase()

export function openArchive(bytes) {
  if (!bytes.length || bytes.length > limits.archive) throw new Error('Choose a ZIP of up to 32 MB.')
  let expanded = 0
  const names = new Set()
  const files = unzipSync(bytes, { filter(entry) {
    const directory = entry.name.endsWith('/')
    const path = packMemberPath(directory ? entry.name.slice(0, -1) : entry.name)
    if (names.has(path)) throw new Error('The ZIP contains duplicate file paths.')
    names.add(path)
    expanded += entry.originalSize
    if (names.size > 4000 || expanded > limits.expanded || entry.originalSize > 16 * MiB) {
      throw new Error('This ZIP exceeds the brand kit import limits.')
    }
    return !directory && !path.split('/').some(part => ['__MACOSX', '.DS_Store', 'node_modules', '.git'].includes(part))
  } })
  const entries = new Map(Object.entries(files))
  const definitions = brandDefinitions(entries)
  if (!definitions.length) throw new Error('The ZIP needs a brand.json, either at its root or inside a brand folder.')
  return { entries, definitions }
}

export function listDownloads(entries, definitionPath) {
  const pack = inspectBrandFiles(entries, { definitionPath })
  const { brand } = pack
  const choices = []
  const add = (key, group, title, filename, make) => choices.push({ key, group, title, filename, make })
  for (const doc of brand.documents ?? []) {
    if (!['docx', 'pptx', 'html'].includes(doc.format)) continue
    add(`document:${doc.id}`, 'Office and email', doc.label || humanize(doc.id), `${brand.id}-${doc.id}.${doc.format}`,
      async (ctx, png) => (await officeFile(ctx, doc, { png })).bytes)
  }
  for (const template of brand.templates ?? []) {
    add(`template:${template.id}`, 'Editable templates', template.label || humanize(template.id), `${brand.id}-${template.id}.svg`,
      ctx => strToU8(renderTemplate({ ...ctx, outline: false }, template).svg))
  }
  for (const logo of logoOptions(brand)) {
    add(`logo:${logo.key}`, 'Logo signatures', logo.label, `${brand.id}-${logo.key}.svg`,
      ctx => strToU8(logoDocument(ctx, { ...logo, colourway: brand.defaultColourway, colourKey: brand.logoColours?.[0] ?? 'black' })))
  }
  for (const [path, bytes] of pack.files) {
    if (path === 'brand.json' || path === 'source/brand.json' || path === 'brandkit-pack.json'
      || path.split('/').some(part => part.startsWith('.')) || !formats.includes(extension(path))
      || !bytes.length || bytes.length > limits.file) continue
    add(`file:${path}`, 'Kit files', path, path.split('/').pop(), () => bytes)
  }
  return { pack, choices }
}

export async function makeImport({ pack, choices }, { png, readSharedFont, onProgress = () => {} }) {
  if (!choices.length || choices.length > limits.selection) throw new Error('Choose between 1 and 100 downloads.')
  const { brand, files, library, manifest } = pack
  let fonts
  if (choices.some(item => item.group !== 'Kit files')) {
    fonts = await loadBrandFonts(brand, async path => {
      const bytes = files.get(path)
      if (bytes) return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
      const sharedPath = library.get(path)
      if (!sharedPath || !readSharedFont) throw new Error('Missing font')
      return readSharedFont(sharedPath, manifest?.library?.[path])
    })
    if (fonts.failures.length) {
      const missing = [...new Set(fonts.failures.map(item => item.file))].join(', ')
      throw new Error(`Include the following fonts to generate downloads, or select supplied kit files only. ${missing}`)
    }
  }
  const catalog = { format: 'brandkit-downloads/1', brand: brand.id, name: brand.name, version: String(brand.displayVersion ?? brand.version ?? ''), assets: [] }
  const output = {}
  let total = 0
  for (const [index, item] of choices.entries()) {
    onProgress(index + 1, choices.length, item.title)
    const bytes = await item.make({ brand, fonts, values: {} }, png)
    total += bytes.length
    if (!bytes.length || bytes.length > limits.file) throw new Error(`${item.title} must be between 1 byte and 8 MB.`)
    if (total > limits.total) throw new Error('Choose fewer files per import. The combined download limit is 32 MB.')
    output[`files/${index}`] = bytes
    catalog.assets.push({ title: item.title, filename: item.filename, group: item.group, bytes: bytes.length, sha256: await sha256(bytes) })
  }
  output['downloads.json'] = strToU8(JSON.stringify(catalog))
  return zipSync(output, { level: 4 })
}
