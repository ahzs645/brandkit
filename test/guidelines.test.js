// The guideline readers (src/engine/guidelines.js): defaults for a brand that says nothing, the
// starter placeholders and the finished example, shades, the fluid type scale, and the checks.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { starterGuidelines } from '../src/engine/starter.js'
import { luminance, validateBrand } from '../src/engine/brand.js'
import {
  DEFAULT_PURPOSE, IMAGE_FORMATS, IMAGE_TREATMENTS, MISUSE_IDS, SHADE_STOPS, TYPE_STEPS,
  aboutOf, brandShades, colourNote, colourNotesOf, guidelineProblems, imageryOf, misuseOf, shadesOf,
  socialCounts, socialGroups, socialOf, storyOf, typeScale, typeScaleCss, typeScaleOf, weightLadder
} from '../src/engine/guidelines.js'

const northwind = JSON.parse(readFileSync(new URL('../brands/northwind/brand.json', import.meta.url), 'utf8'))
const GUIDELINE_KEYS = ['about', 'social', 'logoStory', 'colourNotes', 'imagery', 'logoMisuse', 'typeScale']
const bare = Object.fromEntries(Object.entries(northwind).filter(([key]) => !GUIDELINE_KEYS.includes(key)))

test('a brand without guideline keys gets defaults, marked as not given', () => {
  const about = aboutOf(bare)
  assert.equal(about.given, false)
  assert.equal(about.mission, null)
  assert.equal(about.tagline, bare.copy.tagline, 'the tagline falls back to copy.tagline')
  assert.deepEqual(about.values, [])
  assert.deepEqual(about.press, [])
  assert.deepEqual(about.contact, { email: null, url: null })
  assert.equal(about.purpose.length, DEFAULT_PURPOSE.length)
  assert.ok(about.purpose[0].includes('northwind'), 'the default purpose names the brand')
  assert.equal(about.purposeGiven, false)

  assert.deepEqual(socialOf(bare), [])
  assert.deepEqual(socialGroups(bare), [])
  assert.deepEqual(socialCounts(bare), { all: 0, social: 0, video: 0, code: 0, other: 0 })

  const story = storyOf(bare)
  assert.equal(story.given, false)
  assert.equal(story.keyColour, 'primary')
  assert.equal(story.keyHex, '#1F4E46')
  assert.equal(story.grid, '3 × 3 grid', 'the grid is described from the symbol')

  const imagery = imageryOf(bare)
  assert.equal(imagery.given, false)
  assert.deepEqual(imagery.formats.map((format) => [format.label, format.ratio]), [['Hero', '16:9'], ['Square', '1:1'], ['Portrait', '4:5'], ['Banner', '3:1'], ['Story', '9:16']])
  assert.deepEqual(imagery.treatments, IMAGE_TREATMENTS)
  assert.deepEqual(imagery.duotone, ['primary', 'light'])
  assert.deepEqual(imagery.duotoneHex, ['#1F4E46', '#CFE4DC'])

  assert.deepEqual(misuseOf(bare).map((rule) => rule.id), ['crop', 'opacity', 'recolour', 'distort', 'effects', 'rotate'])
  assert.equal(colourNote(bare, 'primary'), 'The lead brand colour, for headings, links and large areas of colour.', 'a colour without a note is described by its role')
  assert.equal(colourNote(bare, 'nothing'), null)
  assert.ok(colourNotesOf(bare).every((entry) => entry.given === false))
  assert.deepEqual(guidelineProblems(bare), [])
})

test('new brands mark unconfirmed facts as placeholders', () => {
  const starter = { ...bare, ...starterGuidelines('starter', Object.keys(bare.colours)) }
  const about = aboutOf(starter)
  assert.match(about.mission, /\[placeholder\]/)
  assert.ok(about.press.some((entry) => /\[placeholder/.test(entry.answer)))
  assert.equal(storyOf(starter).designer, '[Designer]')
})

test('the finished example identifies itself as fictional and uses example addresses', () => {
  assert.deepEqual(validateBrand(northwind), [])
  const about = aboutOf(northwind)
  assert.equal(about.given, true)
  assert.match(about.mission, /fictional/)
  assert.doesNotMatch(JSON.stringify(about), /\[placeholder/)
  assert.ok(about.values.length >= 3)
  assert.ok(about.press.length >= 3)
  assert.match(about.contact.email, /@example\.com$/)
  assert.match(about.contact.url, /^https:\/\/example\.com\//)

  const social = socialOf(northwind)
  assert.ok(social.length >= 4 && social.length <= 6)
  for (const account of social) assert.match(account.url, /^https:\/\/example\.com\//)
  assert.equal(new Set(social.map((account) => account.id)).size, social.length)
  assert.deepEqual(socialGroups(northwind).map((group) => group.kind), ['social', 'video', 'code', 'other'])
  assert.equal(socialCounts(northwind).all, social.length)

  const story = storyOf(northwind)
  assert.equal(story.designer, null)
  assert.match(story.text, /^The symbol is 7 equal shapes/, 'placeholders in copy are filled')
  assert.equal(colourNotesOf(northwind).find((entry) => entry.key === 'primary').given, true)
  assert.ok(imageryOf(northwind).policy && imageryOf(northwind).do.length && imageryOf(northwind).dont.length)
})

test('social accounts default their label, kind and id from the network', () => {
  const brand = { ...bare, social: [
    { network: 'github', url: 'https://example.com/gh' },
    { network: 'github', url: 'https://example.com/gh2', label: 'Docs' },
    { network: 'Peertube', url: 'https://example.com/pt', kind: 'video', handle: '@x' },
    { network: 'youtube', url: 'not a url' }
  ] }
  const social = socialOf(brand)
  assert.deepEqual(social.map((account) => [account.id, account.label, account.kind]), [['github', 'GitHub', 'code'], ['github-2', 'Docs', 'code'], ['peertube', 'peertube', 'video']])
  assert.equal(social[2].handle, '@x')
  assert.equal(social[0].handle, null)
  assert.deepEqual(socialGroups(brand).map((group) => [group.kind, group.count]), [['video', 1], ['code', 2]])
})

test('logo misuse follows the brand\'s list and order', () => {
  assert.deepEqual(misuseOf({ logoMisuse: ['rotate', 'crop'] }).map((rule) => rule.id), ['rotate', 'crop'])
  assert.deepEqual(misuseOf({ logoMisuse: [] }), [], 'an empty list shows none')
  for (const rule of misuseOf({})) assert.ok(rule.label && rule.text && rule.demo, `${rule.id} has a label, text and demo`)
})

test('shades run light to dark, with the colour itself at 500', () => {
  const samples = ['#1F4E46', '#1f4e46', '#FF0000', '#0000FF', '#FFFF00', '#00FF00', '#808080', '#CFE4DC', '#14171A', '#FFFFFF', '#000000', '#F5F3EE', '#E87722']
  for (const hex of samples) {
    const shades = shadesOf(hex)
    assert.deepEqual(shades.map((shade) => shade.stop), SHADE_STOPS)
    assert.equal(shades[5].hex, hex.toUpperCase(), `${hex} is its own 500`)
    for (let i = 1; i < shades.length; i++) assert.ok(luminance(shades[i].hex) <= luminance(shades[i - 1].hex) + 1e-9, `${hex}: ${shades[i].stop} is no lighter than ${shades[i - 1].stop}`)
    for (const shade of shades) assert.ok(/^#[0-9A-F]{6}$/.test(shade.hex) && shade.ratio >= 1 && ['#000000', '#FFFFFF'].includes(shade.text))
  }
  const mid = shadesOf('#1F4E46')
  assert.ok(luminance(mid[0].hex) > 0.8 && luminance(mid[9].hex) < luminance(mid[5].hex), 'a mid colour gets near-white and deeper shades')
  for (const shade of mid) assert.ok(shade.ratio >= 4.5, `text on ${shade.stop} is readable`)
  assert.equal(shadesOf('#abc')[5].hex, '#AABBCC', 'three-digit hex is accepted')
  assert.deepEqual(shadesOf('teal'), [])
  const brandText = brandShades(northwind, 'primary')
  assert.equal(brandText[5].hex, '#1F4E46')
  assert.ok(brandText.every((shade) => ['#14171A', '#FFFFFF'].includes(shade.text)), 'brand shades use the brand\'s ink and reverse')
})

test('the default type scale is seven fluid steps, Display to Caption', () => {
  const steps = typeScale(bare)
  assert.deepEqual(steps.map((entry) => entry.label), ['Display', 'H1', 'H2', 'H3', 'Lead', 'Body', 'Caption'])
  assert.deepEqual(steps.map((entry) => entry.cssVar), ['--step-5', '--step-4', '--step-3', '--step-2', '--step-1', '--step-0', '--step--1'])
  const body = steps.find((entry) => entry.id === 'body')
  assert.deepEqual([body.minPx, body.maxPx], [16, 20])
  assert.match(body.clamp, /^clamp\(1rem, [\d.]+rem \+ [\d.]+vw, 1\.25rem\)$/)
  for (let i = 1; i < steps.length; i++) assert.ok(steps[i].minPx < steps[i - 1].minPx && steps[i].maxPx < steps[i - 1].maxPx, 'each step is smaller than the one above')
  // The clamp's preferred value meets minPx at the narrow viewport and maxPx at the wide one.
  const scale = typeScaleOf(bare)
  for (const entry of steps) {
    const [, intercept, slope] = /clamp\([\d.]+rem, ([-\d.]+)rem \+ ([-\d.]+)vw/.exec(entry.clamp).map(Number)
    assert.ok(Math.abs(intercept * 16 + slope * scale.minViewport / 100 - entry.minPx) < 0.05, `${entry.id} starts at minPx`)
    assert.ok(Math.abs(intercept * 16 + slope * scale.maxViewport / 100 - entry.maxPx) < 0.05, `${entry.id} ends at maxPx`)
  }
  const css = typeScaleCss(bare)
  assert.ok(css.startsWith(':root {\n') && css.includes('--step-5: clamp(') && css.includes('--step--1: clamp('))
  assert.ok(typeScaleCss(bare, '.guide').startsWith('.guide {'))
  assert.equal(TYPE_STEPS.length, 7)
})

test('a brand\'s own type scale settings are used', () => {
  const steps = typeScale({ typeScale: { base: 18, ratio: 1.333, steps: [{ id: 'h1', step: 3 }, { id: 'small', label: 'Small', step: -2 }] } })
  assert.deepEqual(steps.map((entry) => [entry.id, entry.label, entry.cssVar]), [['h1', 'H1', '--step-3'], ['small', 'Small', '--step--2']])
  assert.equal(steps[0].minPx, Number((18 * 1.333 ** 3).toFixed(2)))
  assert.equal(steps[0].maxPx, Number((18 * 1.25 * 1.333 ** 3).toFixed(2)), 'maxBase follows base, maxRatio follows ratio')
  assert.equal(typeScaleOf({ typeScale: { ratio: 0.5 } }).ratio, 1.2, 'a bad ratio falls back')
})

test('the weight ladder lists each face\'s weight, lightest first', () => {
  const ladder = weightLadder(northwind)
  assert.deepEqual(ladder.map((row) => row.weight), [...ladder.map((row) => row.weight)].sort((a, b) => a - b))
  assert.ok(ladder.some((row) => row.weight === 600 && row.name === 'SemiBold' && row.roles.includes('bold')))
})

test('guideline problems name what is wrong, and validateBrand reports them', () => {
  const broken = {
    ...bare,
    about: { mission: 4, values: [{ text: 'no title' }], press: [{ question: 'Q?' }], contact: { email: 'nope', url: 'ftp://x' } },
    social: [{ network: 'x', url: 'example.com' }, { id: 'a', network: 'github', url: 'https://example.com', kind: 'forum' }, { id: 'a', network: 'gitlab', url: 'https://example.com' }],
    logoStory: { keyColour: 'chartreuse', year: [2020] },
    colourNotes: { mauve: 'Not a colour here.', primary: 5 },
    imagery: { formats: [{ id: 'Hero', width: 0, height: 1 }], treatments: ['sepia'], duotone: ['primary'] },
    logoMisuse: ['crop', 'crop', 'stretch'],
    typeScale: { base: 2, ratio: 1, minViewport: 1000, maxViewport: 500, steps: [{ id: 'h1', step: 1.5 }, { id: 'x', step: 1, font: 'nope' }] }
  }
  const problems = guidelineProblems(broken)
  for (const pattern of [/about\.mission/, /about\.values/, /about\.press/, /about\.contact\.email/, /about\.contact\.url/, /Social account `x`: `url`/, /kind/, /`a` is listed twice/,
    /logoStory\.keyColour/, /logoStory\.year/, /colourNotes\.mauve/, /colourNotes\.primary` must be text/, /Image format `Hero`/, /sepia/, /imagery\.duotone/,
    /`crop` is listed twice/, /`stretch` is not one of/, /typeScale\.base/, /typeScale\.ratio/, /maxViewport/, /Type step `h1`/, /font `nope`/]) {
    assert.ok(problems.some((problem) => pattern.test(problem)), `reports ${pattern}`)
  }
  const reported = validateBrand(broken)
  for (const problem of problems) assert.ok(reported.includes(problem), 'validateBrand includes every guideline problem')
  assert.deepEqual(guidelineProblems({ ...bare, about: [], imagery: 'x' }).length, 2, 'a key of the wrong type is one problem')
  assert.deepEqual(guidelineProblems({ ...bare, logoStory: { keyColour: '#123456' }, colourNotes: { reverse: 'For reversed text.' }, imagery: { duotone: ['ink', '#FFFFFF'] } }), [], 'roles and hex values are colours')
})

test('the default formats and misuse ids are what builders render', () => {
  assert.deepEqual(IMAGE_FORMATS.map((format) => format.id), ['hero', 'square', 'portrait', 'banner', 'story'])
  assert.deepEqual(MISUSE_IDS, ['crop', 'opacity', 'recolour', 'distort', 'effects', 'rotate'])
})
