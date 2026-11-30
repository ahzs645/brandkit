// The brand site (src/engine/site.js): its pages, numbering that closes up when a brand has less to
// say, links that all lead somewhere in the kit, and nothing fetched from the network.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { brandSite, siteReferences, siteSections, sitePaths } from '../src/engine/site.js'
import { planKit } from '../src/engine/kit.js'

const northwind = JSON.parse(readFileSync(new URL('../brands/northwind/brand.json', import.meta.url), 'utf8'))
const GUIDELINE_KEYS = ['about', 'social', 'logoStory', 'colourNotes', 'imagery', 'logoMisuse', 'typeScale']
const bare = Object.fromEntries(Object.entries(northwind).filter(([key]) => !GUIDELINE_KEYS.includes(key)))
const PAGES = ['index.html', 'overview.html', 'logo.html', 'colour.html', 'typography.html', 'imagery.html', 'social.html', 'downloads.html']

const byPath = (files) => new Map(files.map((file) => [file.path, file.content]))
const html = (files) => files.filter((file) => file.path.endsWith('.html'))

test('northwind gets every page, numbered 01 to 07, with the extra files', () => {
  const files = brandSite({ brand: northwind })
  assert.deepEqual(files.map((file) => file.path), sitePaths(northwind))
  assert.deepEqual(html(files).map((file) => file.path), PAGES)
  assert.deepEqual(siteSections(northwind).map((section) => `${section.number} ${section.title}`),
    ['01 Overview', '02 Logo', '03 Colour', '04 Typography', '05 Imagery', '06 Social profiles', '07 Downloads'])
  const pages = byPath(files)
  assert.match(pages.get('logo.html'), /<span class="num">02\.1<\/span>Primary logo/)
  assert.match(pages.get('logo.html'), /How not to use/)
  assert.match(pages.get('logo.html'), /The story/)
  assert.match(pages.get('overview.html'), /Media and press/)
  assert.match(pages.get('social.html'), /id="social-search"/)
  assert.equal((pages.get('colour.html').match(/class="shade[ "]/g) ?? []).length, Object.keys(northwind.colours).length * 10, 'ten shades a colour')
  for (const page of PAGES) assert.ok(pages.get(page).includes('northwind brand kit · v1.0 · living document'), `${page} has the footer`)
  assert.match(pages.get('downloads/colours.css'), /--northwin-primary-900: #[0-9A-F]{6};/)
  assert.equal(JSON.parse(pages.get('downloads/colours.json')).colours.length, Object.keys(northwind.colours).length)
  assert.match(pages.get('downloads/type-scale.css'), /--step-5: clamp\(/)
})

test('sections with nothing to show are left out and the numbering closes up', () => {
  const sections = siteSections(bare)
  assert.deepEqual(sections.map((section) => `${section.number} ${section.title}`), ['01 Overview', '02 Logo', '03 Colour', '04 Typography', '05 Downloads'])
  const files = brandSite({ brand: bare })
  assert.deepEqual(html(files).map((file) => file.path), ['index.html', 'overview.html', 'logo.html', 'colour.html', 'typography.html', 'downloads.html'])
  const pages = byPath(files)
  assert.ok(!pages.get('index.html').includes('social.html') && !pages.get('index.html').includes('imagery.html'), 'no links to pages that do not exist')
  assert.match(pages.get('downloads.html'), /<span class="num">05<\/span><h1>Downloads/)
  assert.ok(!pages.get('logo.html').includes('The story'), 'no story without logoStory')
  assert.ok(!pages.get('overview.html').includes('Media and press'), 'no press without about.press')
  assert.match(pages.get('typography.html'), /href="downloads\.html"/, 'the last section links on to Downloads, numbered 05')
  // An empty misuse list hides that sub-section; the others close up behind it.
  const quiet = byPath(brandSite({ brand: { ...bare, logoMisuse: [] } }))
  assert.ok(!quiet.get('logo.html').includes('How not to use'))
})

test('every internal link and asset resolves to a site page or a file in the kit', () => {
  for (const brand of [northwind, bare]) {
    const plan = new Set(planKit(brand).map((entry) => entry.path))
    const files = brandSite({ brand }, { has: (path) => plan.has(path) })
    const own = new Set(files.map((file) => file.path))
    for (const file of html(files)) {
      for (const [, ref] of file.content.matchAll(/\s(?:href|src|srcset)="([^"]*)"/g)) {
        if (/^(https?:|mailto:|data:)/.test(ref)) continue
        const [target, hash] = ref.split('#')
        if (!target) {
          assert.ok(hash && file.content.includes(`id="${hash}"`), `${file.path}: #${hash} is an anchor on the page`)
          continue
        }
        if (!target.startsWith('../')) {
          assert.ok(own.has(target), `${file.path}: ${target} is a site file`)
          if (hash) assert.ok(byPath(files).get(target).includes(`id="${hash}"`), `${file.path}: ${ref} lands on an anchor`)
        }
      }
    }
    for (const path of siteReferences(files)) assert.ok(plan.has(path), `${brand.id}: ${path} is in the kit`)
    assert.ok(siteReferences(files).some((path) => path.startsWith('logos/outlined/')), 'links to the kit’s logo files')
  }
})

test('nothing is fetched from the network', () => {
  const files = brandSite({ brand: northwind }, { baseUrl: 'https://example.com/kits/' })
  for (const file of files.filter((item) => /\.(html|css)$/.test(item.path))) {
    assert.doesNotMatch(file.content, /\s(?:src|srcset)="https?:/, `${file.path} loads nothing from the web`)
    assert.doesNotMatch(file.content, /<link[^>]+href="https?:/, `${file.path} links no remote stylesheet`)
    assert.doesNotMatch(file.content, /url\(['"]?https?:/, `${file.path} has no remote url()`)
    assert.doesNotMatch(file.content, /@import/, `${file.path} imports nothing`)
    assert.doesNotMatch(file.content, /fetch\(|XMLHttpRequest/, `${file.path} makes no requests from script`)
  }
  const downloads = byPath(files).get('downloads.html')
  assert.match(downloads, /href="https:\/\/example\.com\/kits\/northwind-brand-kit\.zip"/, 'baseUrl gives the kit link')
  assert.match(downloads, /curl -L -o northwind-brand-kit\.zip https:\/\/example\.com\/kits\/northwind-brand-kit\.zip/)
})

test('without the kit around it, the site draws its logos into the page instead of linking', () => {
  const files = brandSite({ brand: northwind }, { has: () => false })
  assert.deepEqual(siteReferences(files), [], 'no links out of the site')
  assert.match(byPath(files).get('logo.html'), /src="data:image\/svg\+xml,/)
})

test('the complete kit carries the site in Guidelines; focused packs do not', () => {
  const complete = planKit(northwind)
  const site = complete.filter((entry) => entry.path.startsWith('site/'))
  assert.deepEqual(site.map((entry) => entry.path), sitePaths(northwind).map((path) => `site/${path}`))
  assert.ok(site.every((entry) => entry.group === 'Guidelines'))
  assert.equal(planKit(northwind, { pack: 'logos' }).filter((entry) => entry.path.startsWith('site/')).length, 0)
  const index = site.find((entry) => entry.path === 'site/index.html').make({ brand: northwind })
  assert.match(index, /<a href="logo\.html">/)
})
