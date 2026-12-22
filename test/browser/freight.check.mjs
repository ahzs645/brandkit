// End-to-end reference layout, artwork and export checks for G16 and G17.
import { mkdirSync, readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { FREIGHT } from '../../src/mockups/freight.js'
import { VEHICLE_MODELS } from '../../src/mockups/vehicle-models.js'

const dest = '.documentation/freight'
mkdirSync(dest, { recursive: true })
const server = await preview({ logLevel: 'silent', preview: { port: 0, host: '127.0.0.1' } })
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: JSON.parse(process.env.CHROMIUM_ARGS ?? '["--no-sandbox","--disable-webgl"]')
})
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 960 } })
  const errors = []
  page.on('pageerror', (e) => {
    console.log(e.message)
    errors.push(e.message)
  })
  page.setDefaultTimeout(45000)
  const button = (name) => page.getByRole('button', { name, exact: true })
  const download = async (name, file) => {
    const waiting = page.waitForEvent('download')
    await button(name).click()
    await (await waiting).saveAs(dest + '/' + file)
    return readFileSync(dest + '/' + file)
  }
  const ready = () => page.locator('.mockup__actions button:enabled').filter({ hasText: 'Export PNG' }).waitFor()
  await page.goto(server.resolvedUrls.local[0] + '?brand=northwind&view=vehicles')
  await ready()
  await page.locator('.mockup__more summary').filter({ hasText: 'Marked examples' }).click()
  for (const id of Object.keys(FREIGHT)) {
    await button(VEHICLE_MODELS[id].label).click()
    await ready()
    await page.locator('.mockup__title strong').filter({ hasText: VEHICLE_MODELS[id].label }).waitFor()
    const saved = JSON.parse(await download('Save mockup', id + '.json'))
    assert.equal(saved.model, id)
    assert.ok(saved.layers.every((layer) => layer.visible && !layer.unplaced))
    await download('Export PNG', id + '.png')
    await page.locator('#vehicle-tab-review').click()
    const file = await download('Download GLB', id + '.glb')
    assert.equal(file.toString('utf8', 0, 4), 'glTF')
    const gltf = JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12)))
    assert.ok(gltf.images.length > 0 && gltf.images.every((image) => image.bufferView != null))
    await page.locator('#vehicle-tab-product').click()
    console.log('3D', id, saved.layers.length)
    if (id === 'semi') await page.screenshot({ path: dest + '/desktop.jpg' })
    if (id === 'trailer') await page.setViewportSize({ width: 390, height: 844 })
    await button('Flat SVG').click()
    const dialog = page.locator('.vehicle-drawing')
    await dialog.locator('img,[role=alert]').first().waitFor()
    assert.equal(await dialog.locator('[role=alert]').count(), 0, await dialog.innerText())
    for (const [key, label] of Object.entries({
      sheet: 'All five views',
      right: 'Right side',
      left: 'Left side',
      front: 'Front',
      rear: 'Rear',
      top: 'Above'
    })) {
      if (key !== 'sheet') {
        await page.getByRole('combobox', { name: 'Drawing view' }).click()
        await page.getByRole('option', { name: label, exact: true }).click()
      }
      await dialog.locator('img').evaluate((img) => img.decode())
      const svg = (await download('Download SVG', id + '-' + key + '.svg')).toString()
      assert.doesNotMatch(svg, /<image |NaN|undefined|Infinity/)
      if (key === 'sheet') {
        assert.equal(svg.match(/id="\w+-mark-\d+"/g)?.length, saved.layers.length)
        assert.ok(!svg.includes('left-cargo') === !saved.configuration?.cargoPaint)
        assert.match(svg, /<circle /)
      }
      if (key === 'right' || key === 'sheet')
        await dialog.locator('img').screenshot({ path: dest + '/' + id + '-' + key + '.png' })
      if (id === 'trailer' && key === 'right') {
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
        await page.screenshot({ path: dest + '/mobile.jpg' })
      }
    }
    if (id === 'semi' || id === 'box-truck') {
      await page.getByRole('combobox', { name: 'Drawing view' }).click()
      await page.getByRole('option', { name: id === 'semi' ? 'Trailer in perspective' : 'Rear and side' }).click()
      await dialog.locator('img').evaluate((img) => img.decode())
      const svg = (await download('Download SVG', id + '-manual.svg')).toString()
      assert.doesNotMatch(svg, /<image |NaN|undefined|Infinity/)
      assert.equal(svg.match(/id="\w+-mark-\d+"/g).length, 6)
      await dialog.locator('img').screenshot({ path: dest + '/' + id + '-manual.png' })
    }
    await button('Close drawing').click()
    await page.setViewportSize({ width: 1440, height: 960 })
    console.log('SVG', id, 'sheet and five elevations')
  }
  // Switch to a saved model, make changes, then round-trip through JSON.
  const open = async (filename) => {
    await page.locator('.mockup input[type=file][accept*="json"]').setInputFiles(dest + '/' + filename)
    await ready()
  }
  await open('semi.json')
  await page.locator('#vehicle-tab-configure').click()
  await page.getByRole('group', { name: 'Cargo paint' }).getByRole('button', { name: 'Graphite' }).click()
  await page.getByRole('group', { name: 'Body paint' }).getByRole('button', { name: 'Black' }).click()
  await page.locator('#vehicle-tab-artwork').click()
  await page.locator('[data-layer-id="mark-6"]').click()
  const input = page.getByRole('textbox', { name: 'Unit number', exact: true })
  await input.fill('NW-042')
  await input.blur()
  await ready()
  await page.locator('[data-layer-id="mark-7"]').click()
  await page.getByRole('checkbox', { name: 'Visible', exact: true }).uncheck()
  await ready()
  const edit = JSON.parse(await download('Save mockup', 'edit.json'))
  assert.equal(edit.configuration.cargoPaint, '#4b4f56')
  assert.equal(edit.paint, '#16181c')
  assert.equal(edit.layers[5].artwork.tagline, 'NW-042')
  assert.equal(edit.layers[6].visible, false)
  await open('edit.json')
  await button('Flat SVG').click()
  const dialog = page.locator('.vehicle-drawing')
  await dialog.locator('img').evaluate((img) => img.decode())
  const sheet = await dialog.locator('img').evaluate((img) => decodeURIComponent(img.src.split(',')[1]))
  assert.match(sheet, /#4b4f56/)
  assert.match(sheet, /#16181c/)
  assert.equal(sheet.match(/id="\w+-mark-\d+"/g).length, 11)
  await button('Close drawing').click()
  await page.locator('#vehicle-tab-product').click()
  console.log('PASS edited paints, hidden layer and unit number, saved and reopened')
  assert.equal(await page.getByText(/1977 manuals|BC Hydro|Province pickups/).count(), 0, 'northwind lists no Province reference')
  await page.goto(server.resolvedUrls.local[0] + '?brand=northwind&view=manuals&guide=general&page=G17')
  await page.locator('.guides__page').evaluate((img) => img.decode())
  assert.match(page.url(), /page=G17/)
  await button('Open box truck in Vehicles').click()
  await page.locator('.mockup__title strong').filter({ hasText: '1977 box truck' }).waitFor()
  await ready()
  await button('Undo').click()
  await page.locator('.mockup__title strong').filter({ hasText: 'Tractor & trailer' }).waitFor()
  await ready()
  const restored = JSON.parse(await download('Save mockup', 'restored.json'))
  assert.equal(restored.layers[5].artwork.tagline, 'NW-042')
  assert.equal(restored.layers[6].visible, false)
  console.log('PASS open from the manual and undo to the prior draft')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
