import assert from 'node:assert/strict'
import test from 'node:test'
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import { listDownloads, makeImport, openArchive } from '../wordpress/importer/assets.js'
import { makePreviewBundle } from '../wordpress/importer/prepare-previews.js'
import { sha256 } from '../src/pack/format.js'

const brand = { schema: 'brandkit/1', id: 'sample', name: 'Sample', version: '1.0' }
const json = value => strToU8(JSON.stringify(value))
const pdf = strToU8('%PDF-1.7\nSample')

test('preparing a text preview saves a numbered excerpt and preserves the complete download', async () => {
  const original = '#'.repeat(20000) + '\nBrand blue #244C9E'
  const file = new Blob([original])
  const item = { filename: 'palette.txt', kind: 'text' }
  const bundle = await makePreviewBundle(file, item, { uploadLimit: 1024 })
  const pages = unzipSync(bundle)
  assert.deepEqual(Object.keys(pages), ['1'])
  assert.equal(strFromU8(pages['1']), original.slice(0, 20000) + '\n…')
  assert.equal(await file.text(), original)
  await assert.rejects(makePreviewBundle(file, item, { uploadLimit: 1 }), /site upload limit/)
})

test('a repository ZIP isolates each brand and exports only selected asset bytes', async () => {
  const { entries, definitions } = openArchive(zipSync({
    'release/brands/sample/brand.json': json(brand),
    'release/brands/sample/files/brief.pdf': pdf,
    'release/brands/sample/files/another.pdf': pdf,
    'release/brands/other/brand.json': json({ ...brand, id: 'other' }),
    'release/brands/other/secret.pdf': pdf,
    'release/README.md': strToU8('repository notes')
  }))
  assert.equal(definitions.length, 2)
  const { pack, choices } = listDownloads(entries, definitions[0])
  assert.deepEqual(choices.map(row => row.key), ['file:files/brief.pdf', 'file:files/another.pdf'])
  const result = unzipSync(await makeImport({ pack, choices: choices.slice(0, 1) }, {}))
  assert.deepEqual(Object.keys(result).sort(), ['downloads.json', 'files/0'])
  assert.deepEqual(result['files/0'], pdf)
  const manifest = JSON.parse(strFromU8(result['downloads.json']))
  assert.equal(manifest.assets[0].sha256, await sha256(pdf))
  assert.equal(manifest.assets[0].filename, 'brief.pdf')
})

test('canonical packs expose aliased files and exported kits resolve assets beside source/', () => {
  const canonical = openArchive(zipSync({
    'brand.json': json(brand), 'artwork/proof.pdf': pdf,
    'brandkit-pack.json': json({ format: 'brandkit-pack', version: 1, id: 'sample', aliases: { 'templates/sheet.pdf': 'artwork/proof.pdf' } })
  }))
  assert.ok(listDownloads(canonical.entries, 'brand.json').choices.some(row => row.key === 'file:templates/sheet.pdf'))
  const built = openArchive(zipSync({ 'kit/source/brand.json': json(brand), 'kit/office/sample.docx': strToU8('existing file') }))
  assert.deepEqual(listDownloads(built.entries, built.definitions[0]).choices.map(row => row.key), ['file:office/sample.docx'])
})

test('an editable template can be generated from its definition without a pre-rendered file', async () => {
  const template = { id: 'memo', label: 'Memo', width: 320, height: 200, elements: [{ type: 'background', fill: '#ffffff' }] }
  const input = openArchive(zipSync({ 'brand.json': json({ ...brand, templates: [template] }) }))
  const source = listDownloads(input.entries, 'brand.json')
  const result = unzipSync(await makeImport(source, {}))
  assert.match(strFromU8(result['files/0']), /<svg\b/)
  assert.equal(JSON.parse(strFromU8(result['downloads.json'])).assets[0].filename, 'sample-memo.svg')
  await assert.rejects(makeImport({ ...source, choices: [] }, {}), /Choose between 1 and 100/)
})
