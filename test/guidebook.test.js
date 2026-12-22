// Guidebooks: every layout set for several brands, with the kit's own checks (text cut off, overlapping
// or hard to read) empty, and the settings, recipes and page plan that hold a book together.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DOMParser } from '@xmldom/xmldom'
import { validateBrand } from '../src/engine/brand.js'
import { GUIDANCE_TOPICS, guidanceOf } from '../src/engine/guidance.js'
import { SECTION_IDS, guideBook, guidebookFigures, guidebookLayout, guidebookLayouts, guidebookRecipe, parseGuidebookRecipe } from '../src/engine/guidebook/index.js'
import { createBookKit } from '../src/engine/guidebook/kit.js'
import { bookOf } from '../src/engine/guidebook/model.js'
import { planKit } from '../src/engine/kit.js'
import { SECTIONS } from '../src/engine/guidebook/sections/index.js'
import { createStarterBrand, STARTER_FONTS } from '../src/engine/starter.js'
import { loadBrandFontsFromDisk } from '../src/fonts/node.js'
import { FULL_GUIDANCE } from './fixtures/guidance.js'

const folder = new URL('../brands/northwind/', import.meta.url).pathname
const northwind = JSON.parse(readFileSync(`${folder}brand.json`, 'utf8'))
const fonts = await loadBrandFontsFromDisk(northwind, folder)

// The same drawings under conditions a layout must also survive.
const full = { ...northwind, id: 'full', guidance: FULL_GUIDANCE, logoMisuse: ['crop', 'opacity', 'recolour', 'distort', 'effects', 'rotate', 'outline', 'gradient', 'low-contrast', 'busy', 'container', 'flip', 'rearrange', 'retype'] }
const bare = { schema: northwind.schema, id: 'bare', name: 'The Long Name Co-operative of Northern Communities', version: '1.0', colours: { yellow: '#FFD400', black: '#111111', white: '#FFFFFF' }, roles: { ink: 'black', paper: 'white', muted: '#555555', primary: 'yellow', light: '#FFF3B0', reverse: 'white', line: '#DDDDDD' }, fonts: northwind.fonts, symbol: northwind.symbol, wordmark: northwind.wordmark, lockup: northwind.lockup, families: northwind.families, layouts: northwind.layouts, logoColours: ['black', 'white'], rasterColours: ['black', 'white'] }
const dark = { ...full, id: 'dark', colours: { ...northwind.colours, ink: '#F4F1EA', paper: '#101418', primary: '#FF5A36', light: '#2A3038', white: '#0B0D10', night: '#FFFFFF' }, logoColours: ['ink', 'night'], rasterColours: ['ink', 'night'] }
const BRANDS = { northwind, full, bare, dark }

test('the brands used here are valid', () => {
  for (const [id, brand] of Object.entries(BRANDS)) assert.deepEqual(validateBrand(brand), [], id)
})

for (const { id } of guidebookLayouts()) {
  test(`${id}: every page draws cleanly for every brand`, () => {
    for (const [name, brand] of Object.entries(BRANDS)) {
      const book = guideBook({ brand, fonts }, { layout: id })
      assert.deepEqual(book.issues.map((issue) => `${issue.page} ${issue.title}: ${issue.message}`), [], name)
      for (const page of book.pages) {
        const svg = page.render()
        assert.doesNotMatch(svg, /undefined|NaN|\[object/, `${name} ${page.id} ${page.title}`)
        const doc = new DOMParser().parseFromString(svg, 'image/svg+xml')
        const ids = Array.from(doc.getElementsByTagName('*')).map((node) => node.getAttribute('id')).filter(Boolean)
        assert.equal(new Set(ids).size, ids.length, `${name} ${page.id}: ids are unique`)
        for (const [, ref] of svg.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.includes(ref), `${name} ${page.id}: #${ref} exists`)
      }
    }
  })
}

test('a layout has no brand colours of its own', () => {
  for (const { id } of guidebookLayouts()) {
    const source = readFileSync(new URL(`../src/engine/guidebook/layouts/${id}.js`, import.meta.url), 'utf8')
    const hexes = [...source.matchAll(/#[0-9a-fA-F]{6}\b/g)].map(([hex]) => hex.toUpperCase()).filter((hex) => !['#000000', '#FFFFFF', '#111111', '#1A7F4B', '#D92D20'].includes(hex))
    assert.deepEqual(hexes, [], id)
  }
})

test('every figure draws in the classic layout, and ids do not clash', () => {
  const seen = new Set()
  for (const { id } of guidebookLayouts()) for (const [section, figures] of Object.entries(guidebookLayout(id).own ?? {})) for (const key of Object.keys(figures)) {
    assert.ok(SECTIONS[section], `${id} draws a section that exists: ${section}`)
    assert.ok(!SECTIONS[section].figures[key] && !seen.has(`${section}/${key}`), `${section}/${key} is used once`)
    seen.add(`${section}/${key}`)
  }
  for (const section of SECTION_IDS) for (const figure of guidebookFigures(section)) {
    const book = guideBook({ brand: full, fonts }, { layout: 'classic', dividers: false, contents: false, closing: false, hidden: SECTION_IDS.filter((id) => id !== section), sections: { [section]: { figure: figure.id } } })
    assert.deepEqual(book.issues.map((issue) => issue.message), [], `${section}/${figure.id}`)
  }
})

test('settings choose, order, hide and reword sections', () => {
  const settings = { layout: 'classic', title: 'The book', dividers: false, order: ['palette'], hidden: ['faq'], sections: { palette: { title: 'Seven inks', text: 'One.\nTwo.', figure: 'cards' } } }
  const book = guideBook({ brand: northwind, fonts }, settings)
  const first = book.pages.find((page) => page.kind === 'section')
  assert.equal(first.section, 'palette')
  assert.equal(first.title, 'Seven inks')
  assert.equal(book.sections.find((entry) => entry.id === 'palette').figure, 'cards')
  assert.ok(!book.pages.some((page) => page.kind === 'chapter' || page.section === 'faq'))
  assert.throws(() => guideBook({ brand: northwind, fonts }, { layout: 'nope' }), /There is no guidebook layout/)
  assert.throws(() => guideBook({ brand: northwind, fonts }, { hidden: ['nope'] }), /must list section ids/)
  const own = guideBook({ brand: { ...northwind, guidebook: { hidden: ['faq'], sections: { palette: { title: 'Own' } } } }, fonts }, { sections: { palette: { title: 'Mine' } } })
  assert.equal(own.pages.find((page) => page.section === 'palette').title, 'Mine')
  assert.deepEqual(own.settings.hidden, ['faq'])
  const written = guideBook({ brand: northwind, fonts }, { defaults: false })
  assert.equal(written.sections.find((entry) => entry.id === 'checklist').state, 'default-left-out')
})

test('contents give the right page numbers, and long sections carry over', () => {
  const book = guideBook({ brand: full, fonts })
  for (const chapter of book.contents) for (const section of chapter.sections) assert.equal(book.pages[section.page - 1].section, section.id)
  const misuse = book.pages.filter((page) => page.section === 'misuse')
  assert.equal(misuse.length, 2)
  assert.match(misuse[1].title, /\(2 of 2\)$/)
})

test('a page draws the same each time', () => {
  const [a, b] = [0, 1].map(() => guideBook({ brand: full, fonts }).pages.map((page) => page.render()).join(''))
  assert.equal(a, b)
})

test('the kit reports text that is cut off, overlapping, outside its box or hard to read', () => {
  const { kit, issues } = createBookKit({ brand: northwind, fonts }, bookOf({ brand: northwind, fonts }), { width: 400, height: 300 })
  const kinds = () => issues.splice(0).map((issue) => issue.kind)
  kit.text('Good', 20, 40)
  assert.deepEqual(kinds(), [])
  kit.text('Over it', 22, 42)
  assert.deepEqual(kinds(), ['overlap'])
  kit.text('Off the edge of the page', 330, 90)
  assert.deepEqual(kinds(), ['page'])
  kit.text('Pale', 20, 120, { colour: 'light' })
  assert.deepEqual(kinds(), ['contrast'])
  kit.text('Far too long for so little room', 20, 150, { maxWidth: 40 })
  assert.deepEqual(kinds(), ['fit'])
  kit.para('Several lines of text that cannot be made to fit in a box this low.', 20, 170, 80, { maxHeight: 12 })
  assert.ok(kinds().includes('fit'))
  kit.within({ x: 200, y: 200, width: 20, height: 20 }).text('Outside', 200, 214)
  assert.deepEqual(kinds(), ['box'])
})

test('a recipe carries the choices to another brand', () => {
  const settings = { layout: 'classic', hidden: ['faq'] }
  const recipe = guidebookRecipe(settings, northwind)
  assert.deepEqual(parseGuidebookRecipe(JSON.stringify(recipe)), settings)
  assert.throws(() => parseGuidebookRecipe({ format: 'other' }), /Expected guidebook settings/)
})

test('guidance is checked with the brand, and every topic has a default', () => {
  const empty = guidanceOf({ colours: {} })
  for (const topic of GUIDANCE_TOPICS) assert.equal(empty[topic.id].given, false, topic.id)
  const problems = (guidance) => validateBrand({ ...northwind, guidance }).join(' ')
  assert.equal(problems(FULL_GUIDANCE), '')
  assert.match(problems({ tone: {} }), /`guidance.tone` is not a topic/)
  assert.match(problems({ voice: { use: 'friendly' } }), /must be a list/)
  assert.match(problems({ palette: { groups: [{ label: 'Lead', colours: ['nope'] }] } }), /colours from the palette/)
  assert.match(problems({ placement: { positions: ['middle'] } }), /is not one of/)
  assert.match(validateBrand({ ...northwind, guidebook: { pages: 3 } }).join(' '), /is not a setting/)
})

test('a brand made with the starter has a complete book', async () => {
  const brand = createStarterBrand({ name: 'Harbour & Co', parent: 'H&C', symbol: { grid: 2, cells: [[0, 0], [1, 1]], shape: 'square' } }, await loadBrandFontsFromDisk({ fonts: STARTER_FONTS }, folder))
  const book = guideBook({ brand, fonts })
  assert.deepEqual(book.issues, [])
  assert.ok(book.pages.length > 25)
})

test('the kit carries the guidebook once the brand has settings for one', () => {
  const paths = (brand) => planKit(brand).filter((entry) => /guidebook/.test(entry.path)).map((entry) => entry.path)
  assert.deepEqual(paths(northwind), [])
  const brand = { ...northwind, guidebook: { layout: 'classic' } }
  const made = paths(brand)
  assert.equal(made.filter((path) => path.startsWith('guidelines/guidebook/p')).length, guideBook({ brand, fonts }).pages.length)
  assert.ok(made.includes('guidelines/northwind-guidebook.pdf'))
})

test('the PowerPoint guidebook has editable text, titles, a brand theme and embedded fonts', async () => {
  const { guidebookPptx } = await import('../src/export/guidebook-pptx.js')
  const { createNodeRenderer } = await import('../src/export/node.js')
  const { unzipSync, strFromU8 } = await import('fflate')
  const ctx = { brand: northwind, fonts }
  const drawn = []
  const { png } = await createNodeRenderer()
  const deck = await guidebookPptx(ctx, { layout: 'classic' }, { png: (svg, width) => { drawn.push(svg); return png(svg, width) } })
  const book = guideBook(ctx, { layout: 'classic' })
  const parts = unzipSync(deck.bytes)
  const slides = book.pages.map((_, index) => strFromU8(parts[`ppt/slides/slide${index + 1}.xml`]))
  assert.equal(Object.keys(parts).filter((path) => /^ppt\/slides\/[^/]+\.xml$/.test(path)).length, book.pages.length)
  assert.deepEqual(deck.notices, [])
  const words = (slide) => [...slide.matchAll(/<a:t>([^<]*)<\/a:t>/g)].map((match) => match[1]).join(' ')
  const voice = book.pages.findIndex((page) => page.section === 'voice')
  assert.match(words(slides[voice]), /Start with what the reader needs to do\./)
  const titled = slides.filter((slide) => slide.includes('type="title"')).length
  assert.ok(titled >= book.pages.length - 2, `${titled} of ${slides.length} slides have a title`)
  assert.ok(slides.every((slide, index) => (slide.match(/<p:pic>/g) ?? []).length <= 6 || assert.fail(`${book.pages[index].title} is mostly pictures`)))
  assert.ok(!drawn.some((svg) => /<text\b/.test(svg)), 'a picture never needs a font')
  assert.match(strFromU8(parts['ppt/theme/theme1.xml']), /<a:accent1><a:srgbClr val="[0-9A-F]{6}"\/>/)
  assert.ok(Object.keys(parts).some((path) => path.endsWith('.fntdata')))
  // The page people see on screen keeps its outlined text.
  assert.ok(!book.pages[voice].render().includes('<text'))
  const one = await guidebookPptx(ctx, { layout: 'classic' }, { png, only: [book.pages[voice].id] })
  assert.equal(Object.keys(unzipSync(one.bytes)).filter((path) => /^ppt\/slides\/[^/]+\.xml$/.test(path)).length, 1)
})
