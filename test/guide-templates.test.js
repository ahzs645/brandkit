import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import { unzipSync, strFromU8 } from 'fflate'
import { buildGuidePublication, createGuideTemplate, authoredGuideTemplate, renderGuideTemplate, guideRecipe, parseGuideRecipe, parseGuideTemplate, GUIDE_LAYOUT_PRESETS } from '../src/engine/guide-templates.js'
import { captureManualTemplate, renderManualTemplate, parseManualTemplate, manualTemplateBooks, manualTemplateOverlay, loadManualTemplateFonts, resolveManualTemplateSource, validateManualSvg } from '../src/engine/manual-templates.js'
import { guidePages } from '../src/engine/guide.js'
import { guidePublicationFile, guideSnapshotFiles, guidePublicationWithArtwork, guideSpecimenSvg } from '../src/export/guide-templates.js'
import { createNodeRenderer } from '../src/export/node.js'
import { loadBrandFontsFromDisk } from '../src/fonts/node.js'

const root = fileURLToPath(new URL('../', import.meta.url))
const brand = JSON.parse(readFileSync(`${root}brands/northwind/brand.json`, 'utf8'))
const context = loadBrandFontsFromDisk(brand, `${root}brands/northwind`).then((fonts) => ({ brand, fonts }))
const manualRead = (path) => readFile(`${root}manuals/bc/pages/${path}`)
const svgPage = { id: 'test-page', title: 'A small exact page', width: 100, height: 200, unit: 'pt', svg: '<svg xmlns="http://www.w3.org/2000/svg" width="100pt" height="200pt" viewBox="0 0 100 200"><rect width="100" height="200" fill="#fff"/><path d="M20 20L80 180" stroke="#000"/></svg>' }

test('adaptive recipes preserve the three recovered layouts and validate section identity', () => {
  assert.deepEqual(GUIDE_LAYOUT_PRESETS.map((entry) => entry.id), ['handbook', 'standards', 'compact'])
  for (const id of ['bc-province-1977', 'bc-hydro-1983']) {
    const captured = authoredGuideTemplate(id)
    const sourceBrand = { ...brand, id, name: captured.source.brandName, guide: captured.guide }
    assert.equal(buildGuidePublication(sourceBrand, { template: 'handbook' }).pages.length, 11)
    assert.equal(buildGuidePublication(sourceBrand, { template: 'standards' }).pages.length, 13)
    if (id === 'bc-province-1977') assert.deepEqual(buildGuidePublication(sourceBrand, { template: 'compact' }).guide.sections, ['guide-01', 'guide-03', 'guide-04', 'guide-05'])
    const recipe = guideRecipe(sourceBrand, { template: 'essential', paper: 'a4', sections: ['guide-01'], title: 'Reviewed guide', edition: 'Reference 1977' })
    assert.deepEqual(parseGuideRecipe(sourceBrand, JSON.stringify(recipe)), recipe.options)
    const changed = structuredClone(sourceBrand)
    changed.guide.pages.reverse()
    assert.throws(() => parseGuideRecipe(changed, recipe), /renamed or reordered/)
    assert.throws(() => parseGuideRecipe({ ...sourceBrand, id: 'different' }, recipe), /belong to/)
    assert.throws(() => guideRecipe(sourceBrand, { sections: ['missing'] }), /Invalid guide section/)
    assert.throws(() => guideRecipe(sourceBrand, { sections: ['guide-01', 'guide-01'] }), /unique IDs/)
    assert.throws(() => guideRecipe(sourceBrand, { paper: 'tabloid' }), /letter or a4/)
  }
  const legacy = JSON.parse(readFileSync(`${root}examples/guide-templates/bc-province-essential.json`, 'utf8'))
  assert.equal(parseGuideRecipe({ ...brand, id: legacy.brandId, guide: authoredGuideTemplate(legacy.brandId).guide }, legacy).template, 'compact')
})

test('captured authored geometry reproduces the current guide and changing fields cannot mutate its brand', async () => {
  const ctx = await context
  const template = createGuideTemplate(brand)
  const before = JSON.stringify(brand)
  const rendered = renderGuideTemplate(ctx, template, { sections: ['guide-01'], sheets: [] })
  assert.equal(rendered.valid, true)
  assert.equal(createHash('sha256').update(rendered.pages[0].svg).digest('hex'), createHash('sha256').update(guidePages(ctx)[0].render()).digest('hex'))
  assert.equal(rendered.pages[0].width, brand.guide.width * 0.75)
  const title = template.fields.find((field) => field.id === 'guide-01.title')
  const revised = renderGuideTemplate(ctx, template, { sections: ['guide-01'], sheets: [], values: { [title.id]: 'A reviewed title' } })
  assert.match(revised.pages[0].svg, /A reviewed title/)
  const nested = structuredClone(template)
  nested.fields.push({ id: 'nested-copy', kind: 'text', label: 'Nested brand copy', defaultValue: 'changed', targets: [{ op: 'brand', path: ['copy', Object.keys(brand.copy)[0]] }] })
  renderGuideTemplate(ctx, nested, { sections: ['guide-01'], sheets: [] })
  assert.equal(JSON.stringify(brand), before)
})

test('the recovered Hydro template reuses real Northwind logos and assets with explicit reviewed mappings', async () => {
  const ctx = await context
  const template = authoredGuideTemplate('bc-hydro-1983')
  assert.equal(template.fields.length, 154)
  const incomplete = renderGuideTemplate(ctx, template, { sections: ['guide-01'], sheets: [] })
  assert.equal(incomplete.valid, false)
  assert.ok(incomplete.issues.some((issue) => issue.field === 'logos.standard'))
  assert.equal(incomplete.pages.length, 0)
  const proof = JSON.parse(await readFile(`${root}examples/guide-templates/hydro-layout-northwind.json`, 'utf8'))
  const adapted = renderGuideTemplate(ctx, template, proof.options)
  assert.deepEqual(adapted.issues, [])
  assert.deepEqual(adapted.pages.map((page) => page.id), ['guide-01', 'guide-05', 'guide-07'])
  assert.equal(adapted.guide.pages[0].elements[1].family, 'northwind')
  assert.equal(adapted.guide.pages[0].elements[1].layout, 'horizontal')
  assert.equal(adapted.guide.pages[0].elements[1].signature, undefined)
  assert.ok(adapted.pages.every((page) => !/<text\b/.test(page.svg)))
  const named = renderGuideTemplate(ctx, template, { ...proof.options, values: { ...proof.options.values, 'meta.brandName': 'Reviewed Northwind', 'meta.title': 'Reviewed reusable guide' } })
  assert.equal(named.brand.name, 'Reviewed Northwind')
  assert.equal(named.guide.title, 'Reviewed reusable guide')
  assert.equal(ctx.brand.name, brand.name)
})

test('manual catalog and lazy font index cover every repository page without copying source SVGs', async () => {
  assert.equal(manualTemplateBooks('bc-province-1977').reduce((count, book) => count + book.pages.length, 0), 108)
  assert.equal(manualTemplateBooks('bc-hydro-1983')[0].pages.length, 48)
  const index = JSON.parse(await manualRead('template-fonts/index.json'))
  assert.equal(Object.keys(index.pages).length, 156)
  for (const book of manualTemplateBooks()) for (const page of book.pages) {
    const source = await manualRead(page.path)
    assert.equal(createHash('sha256').update(source).digest('hex'), index.pages[`${book.id}/${page.id}`].sourceSha256)
  }
})

test('General cover controlled edit changes exactly its two source text nodes and retains geometry', async () => {
  const source = (await manualRead('general/G01.svg')).toString()
  const template = captureManualTemplate(source, { id: 'G01', book: 'general' })
  assert.equal(renderManualTemplate(template).svg, source)
  const result = renderManualTemplate(template, { values: { manualLine1: 'Brand', edition: 'Reference 1977' } })
  const expected = source.replace('>General</text>', '>Brand</text>').replace('>September 1977</text>', '>Reference 1977</text>')
  assert.equal(createHash('sha256').update(result.svg).digest('hex'), createHash('sha256').update(expected).digest('hex'))
  const fontProvider = await loadManualTemplateFonts({ book: 'general', page: 'G01', read: manualRead })
  const outlined = renderManualTemplate(template, { values: { manualLine1: 'Brand', edition: 'Reference 1977' }, outline: true, fontProvider })
  assert.doesNotMatch(outlined.svg, /<text\b|@font-face/)
  assert.doesNotMatch(outlined.svg, /NaN|Infinity/, 'the G01 bold s at its fractional offset must keep finite curve endpoints')
  assert.match(outlined.svg, /data-manual-text="Reference 1977"/)
  assert.match(manualTemplateOverlay(source, result.svg), /opacity="0.5"/)
  assert.match(manualTemplateOverlay(source, result.svg, { mode: 'difference' }), /mix-blend-mode:difference/)
  assert.match(manualTemplateOverlay(source, result.svg), /width="100%" height="100%"/)
  assert.throws(() => renderManualTemplate(template, { values: { missing: 'x' } }), /Unknown manual field/)
})

test('Hydro fractions use available source fallback glyphs instead of being lost in outlined exports', async () => {
  const source = (await manualRead('hydro/H16.svg')).toString()
  const template = captureManualTemplate(source, { id: 'H16', book: 'hydro' })
  const fontProvider = await loadManualTemplateFonts({ book: 'hydro', page: 'H16', read: manualRead })
  const page = renderManualTemplate(template, { outline: true, fontProvider })
  assert.match(page.svg, /data-manual-text="⅝/)
  assert.doesNotMatch(page.svg, /<text\b/)
  assert.ok(page.svg.includes('translate(510 613)'))
})

test('legacy manual saved values survive import and missing book metadata resolves only against matching source bytes', async () => {
  const source = (await manualRead('general/G01.svg')).toString()
  const master = captureManualTemplate(source, { id: 'G01', book: 'general' })
  master.source = { manual: 'General Manual', page: 'G01', file: 'manuals/bc/pages/general/G01.svg' }
  master.values = { manualLine1: 'Brand', edition: 'Reference 1977' }
  const restored = parseManualTemplate(JSON.stringify(master))
  const result = renderManualTemplate(restored)
  assert.equal(result.fields.find((field) => field.id === 'edition').value, 'Reference 1977')
  assert.equal(result.fields.find((field) => field.id === 'manualLine1').value, 'Brand')
  assert.equal(renderManualTemplate(restored, { values: {} }).changed, false, 'explicit empty values reset to source')
  const resolved = await resolveManualTemplateSource(restored, { read: manualRead })
  assert.equal(resolved.book, 'general')
  assert.equal(resolved.page, 'G01')
  const fontProvider = await loadManualTemplateFonts({ template: restored, read: manualRead })
  assert.match(renderManualTemplate(restored, { fontProvider, outline: true }).svg, /data-manual-text="Reference 1977"/)
  const changedSource = { ...restored, sourceSvg: source.replace('<svg ', '<svg data-modified="yes" ') }
  assert.equal(await resolveManualTemplateSource(changedSource, { read: manualRead }), null)
  assert.throws(() => parseManualTemplate({ ...restored, values: { missing: 'value' } }), /Invalid saved manual field/)
})

test('legacy Hydro artwork ranges replace the native logo while retaining its source-registration wrapper', () => {
  const artwork = '<g id="native-logo"><path d="M0 0L10 10"/></g>'
  const source = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100pt" height="100pt"><g transform="translate(12 24)" data-role="source-registered-shared-native-artwork">${artwork}</g></svg>`
  const master = captureManualTemplate(source, { book: 'hydro', id: 'H01' })
  const start = source.indexOf(artwork)
  master.slots = [{ id: 'primaryLogo', kind: 'art', label: 'Cover logo', target: { tag: 'g', index: 0 }, defaultValue: artwork, range: { start, end: start + artwork.length } }]
  const page = renderManualTemplate(master, { values: { primaryLogo: '<g id="replacement-logo"><circle cx="5" cy="5" r="4"/></g>' } })
  const doc = validateManualSvg(page.svg)
  const wrapper = Array.from(doc.getElementsByTagName('g')).find((node) => node.getAttribute('data-role') === 'source-registered-shared-native-artwork')
  assert.equal(wrapper.getAttribute('transform'), 'translate(12 24)')
  assert.equal(wrapper.firstChild.getAttribute('id'), 'replacement-logo')
})

test('imported layouts reject active artwork, outside resources and unsafe field targets', () => {
  for (const content of ['<script>alert(1)</script>', '<foreignObject><p>HTML</p></foreignObject>', '<image href="https://example.com/x.png"/>', '<path onload="alert(1)" d="M0 0"/>', '<style>@import "https://example.com/a.css";</style>']) assert.throws(() => validateManualSvg(`<svg xmlns="http://www.w3.org/2000/svg">${content}</svg>`), /artwork/)
  assert.throws(() => validateManualSvg('<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0C1 2 3 4 NaN 5"/></svg>'), /non-finite geometry/)
  const template = createGuideTemplate(brand)
  template.fields[0].targets[0].path = ['__proto__', 'polluted']
  assert.throws(() => parseGuideTemplate(template), /Invalid binding/)
  assert.throws(() => parseManualTemplate({ format: 'brandkit-manual-template', version: 1, sourceSvg: '<svg><script/></svg>', width: 10, height: 10, unit: 'pt', slots: [] }), /unsupported element/)
  const valid = createGuideTemplate(brand)
  for (const invalid of [{ ...valid, id: undefined }, { ...valid, source: undefined }, { ...valid, source: { brandId: 'northwind' } }, { ...valid, guide: { ...valid.guide, pages: [] } }, { ...valid, sections: {} }, { ...valid, defaults: { sections: ['missing'] } }, { ...valid, fields: {} }]) assert.throws(() => parseGuideTemplate(invalid), /Guide|guide|authored|section selection/)
})

test('adaptive Office exports contain editable native words, tables and regenerated graphic specimens', async () => {
  const ctx = await context
  const renderer = await createNodeRenderer()
  const publication = buildGuidePublication(ctx, { sections: ['guide-01'], title: 'Reusable Northwind handbook' })
  publication.pages[1].blocks.push({ type: 'table', headers: ['Item', 'Value'], rows: [['Native table', 'Editable value']] })
  const illustrated = await guidePublicationWithArtwork(ctx, publication, renderer)
  assert.ok(illustrated.pages[1].blocks.some((block) => block.type === 'figure' && /^data:image\/png;base64,/.test(block.src)))
  assert.equal(publication.pages[1].blocks.some((block) => block.type === 'figure'), false, 'export does not mutate the saved model')
  const word = unzipSync(await guidePublicationFile(ctx, publication, 'docx', renderer))
  const wordXml = strFromU8(word['word/document.xml'])
  assert.match(wordXml, /Reusable Northwind handbook/)
  assert.match(wordXml, /<w:tbl>/)
  assert.match(wordXml, /Editable value/)
  assert.ok(Object.keys(word).filter((path) => path.startsWith('word/media/')).length >= 2)
  const slides = unzipSync(await guidePublicationFile(ctx, publication, 'pptx', renderer))
  const slideXml = Object.entries(slides).filter(([path]) => /^ppt\/slides\/slide\d+\.xml$/.test(path)).map(([, data]) => strFromU8(data)).join('')
  assert.match(slideXml, /<a:t>Reusable Northwind handbook<\/a:t>/)
  assert.match(slideXml, /<a:tbl>/)
  assert.match(slideXml, /asvg:svgBlip/)
  assert.ok(Object.keys(slides).some((path) => path.endsWith('.svg')))
})

test('the multirow Province ministerial specimen plate retains its aspect ratio when constrained to a document', async () => {
  const ctx = await context
  const master = authoredGuideTemplate('bc-province-1977')
  const values = { 'review.sourceCopy': true }
  for (const field of master.fields) {
    if (field.kind === 'logo') values[field.id] = 'family:northwind:horizontal'
    if (field.kind === 'paint') values[field.id] = 'colour:ink'
  }
  const applied = renderGuideTemplate(ctx, master, { values, sections: ['guide-02'], sheets: [] })
  assert.equal(applied.valid, true)
  const mapped = { ...ctx, brand: applied.brand }
  const publication = buildGuidePublication(mapped, { template: 'compact', sections: ['guide-01'] })
  const plate = guideSpecimenSvg(mapped, publication.pages[1].guideVisuals)
  assert.equal(publication.pages[1].guideVisuals.length, 5, 'the recovered ministerial page contains five actual logo slots')
  const withArtwork = await guidePublicationWithArtwork(mapped, publication, await createNodeRenderer())
  const figure = withArtwork.pages[1].blocks.find((block) => block.type === 'figure')
  assert.ok(Math.abs(figure.widthMm / figure.heightMm - plate.width / plate.height) < 1e-10)
  assert.ok(figure.heightMm <= 88)
  assert.ok(figure.widthMm < publication.profile.paper.widthMm - publication.profile.margins.leftMm - publication.profile.margins.rightMm)
})

test('exact Office exports carry SVG plus PNG, preserve physical size, and split mixed slide dimensions', async () => {
  const renderer = await createNodeRenderer()
  const word = unzipSync((await guideSnapshotFiles([svgPage], 'docx', renderer))[0].bytes)
  assert.ok(Object.keys(word).some((path) => path.endsWith('.svg')))
  assert.ok(Object.keys(word).some((path) => path.endsWith('.png')))
  assert.match(strFromU8(word['word/document.xml']), /w:w="2000" w:h="4000"/)
  const other = { ...svgPage, id: 'wide-page', width: 200, height: 100, svg: svgPage.svg.replace('100pt" height="200pt', '200pt" height="100pt').replace('0 0 100 200', '0 0 200 100') }
  const files = await guideSnapshotFiles([svgPage, other], 'pptx', { ...renderer, title: 'Mixed manual' })
  assert.equal(files.filter((file) => file.name.endsWith('.pptx')).length, 2)
  assert.deepEqual(JSON.parse(files.find((file) => file.name.endsWith('.json')).bytes).pages.map((page) => page.id), ['test-page', 'wide-page'])
  const ppt = unzipSync(files[0].bytes)
  assert.match(strFromU8(ppt['ppt/presentation.xml']), /cx="1270000" cy="2540000"/)
  assert.match(strFromU8(ppt['ppt/slides/slide1.xml']), /asvg:svgBlip/)
  assert.match(strFromU8(ppt['ppt/slides/_rels/slide1.xml.rels']), /guide-vector-1.svg/)
  await assert.rejects(() => guideSnapshotFiles([{ ...svgPage, svg: svgPage.svg.replace('</svg>', '<text x="0" y="10">Live</text></svg>') }], 'docx', renderer), /Outline the source fonts/)
})
