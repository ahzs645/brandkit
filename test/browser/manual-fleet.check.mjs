// Check the real library links and the files supplied to a designer.
import { chromium } from 'playwright'
import { preview } from 'vite'
import { checkPickupPanels } from './pickup-panels.mjs'
import { mkdirSync, readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { MANUAL_VIEWS, bookFor } from '../../src/mockups/manual-fleet.js'
import { VEHICLE_REFERENCES } from '../../src/mockups/vehicle-references.js'
import { manualVehicles } from '../../src/app/manual-vehicles.js'
const server = await preview({ logLevel: 'silent', preview: { port: 0, host: '127.0.0.1' } })
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: JSON.parse(process.env.CHROMIUM_ARGS ?? '["--no-sandbox","--disable-webgl"]')
})
const out = process.env.FLEET_DIR ?? '.documentation/1977/'
mkdirSync(out, { recursive: true })
const page = await browser.newPage({ viewport: { width: 1520, height: 1050 } })
const errors = []
page.on('pageerror', (e) => {
  console.log(e.message.slice(0, 160))
  errors.push(e.message)
})
page.setDefaultTimeout(35000)
const ready = () => page.locator('.mockup__actions button:enabled').filter({ hasText: 'Export PNG' }).waitFor()
const btn = (name) => page.getByRole('button', { name, exact: true })
const download = async (label, file) => {
  const waiting = page.waitForEvent('download')
  await btn(label).click()
  const dl = await waiting
  await dl.saveAs(out + file)
  return readFileSync(out + file)
}
const canvas = page.locator('.vehicle-stage__canvas')
const shot = async (name) => {
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))))
  await canvas.screenshot({
    style: '.vehicle-stage button,.vehicle-stage nav,.vehicle-stage__selection{visibility:hidden!important}',
    path: out + name + '.png'
  })
}
try {
  for (const [model, views] of Object.entries(MANUAL_VIEWS)) {
    if (process.env.ONLY && !process.env.ONLY.split(',').includes(model)) continue
    let first = true
    for (const plate of views) {
      if (process.env.PRIMARY && !(plate.page.startsWith('G') || ['v15-flatbed', 'v15-trailer', 'tractor'].includes(model)))
        continue
      const name = plate.id + (model === 'tractor' ? '-cab' : '')
      console.log('Checking', name)
      const { spots } = manualVehicles()({ id: plate.page, width: 774, height: 603 })
      const selected = spots.find((s) => s.target.study === model && s.target.plate === plate.id)
      assert.ok(selected)
      await page.goto(
        server.resolvedUrls.local[0] + '?brand=northwind&view=manuals&guide=' + bookFor(plate.page) + '&page=' + plate.page
      )
      await page.locator('.guides__page').evaluate((img) => img.decode())
      await btn('Inspect ' + selected.target.label).click()
      await ready()
      const project = JSON.parse(await download('Save mockup', name + '.json'))
      assert.equal(project.model, model)
      assert.equal(project.manualView, plate.id)
      assert.deepEqual(project.camera.frame, plate.camera.frame)
      assert.equal(project.camera.projection, plate.camera.projection)
      assert.equal(project.camera.view, plate.camera.view)
      for (const key of ['azimuth', 'elevation', 'distance', 'hitch', 'fov']) {
        if (plate.camera[key] != null)
          assert.ok(Math.abs(project.camera[key] - plate.camera[key]) < 0.01, name + ' ' + key + ' ' + project.camera[key])
      }
      assert.ok(
        project.layers.length > 0 && project.layers.every((l) => l.visible && !l.unplaced && l.artwork.kind === 'upload'),
        name + ' missing artwork'
      )
      await shot(name)
      await btn('Manual artwork').click()
      const dialog = page.locator('dialog.vehicle-drawing')
      await dialog.locator('img').evaluate((img) => img.decode())
      const source = (await download('Download manual SVG', name + '.svg')).toString()
      assert.ok(source.includes('data-illustration="' + plate.id + '"'))
      assert.match(source, /data-layer="identity"/)
      assert.doesNotMatch(source, /<image |NaN|undefined|Infinity/)
      await btn('Use manual angle').click()
      await ready()
      await btn('Convert to SVG').click()
      await dialog.locator('img, [role=alert]').first().waitFor()
      assert.equal(await dialog.locator('[role=alert]').count(), 0, await dialog.innerText())
      await dialog.locator('img').evaluate((img) => img.decode())
      const camera = (await download('Download SVG', name + '-camera.svg')).toString()
      assert.doesNotMatch(camera, /NaN|undefined|Infinity/)
      assert.match(camera, /id="art-/)
      assert.doesNotMatch(camera, /<image /)
      if (model === 'g17-pickup') checkPickupPanels(camera, project)
      if (name === 'G17-pickup') {
        assert.doesNotMatch(camera, /tailgate-reflectors/)
      }
      if (name === 'V08-pickup-perspective' || name === 'V09-pickup-rear') {
        const layer = project.layers.find((layer) => layer.id === 'tailgate-reflectors')
        assert.ok(layer && layer.visible)
        const pattern = Buffer.from(layer.artwork.upload.dataUrl.split(',')[1], 'base64').toString()
        assert.equal(pattern.match(/<rect /g)?.length, 8)
        assert.match(camera, /id="art-layer-tailgate-reflectors"/)
      }
      console.log('Camera groups', camera.match(/id="art-/g)?.length, 'images', camera.match(/<image /g)?.length ?? 0)
      await btn('Close drawing').click()
      if (first) {
        await page.locator('#vehicle-tab-review').click()
        const data = await download('Download GLB', model + '.glb')
        assert.equal(data.toString('utf8', 0, 4), 'glTF')
        const gltf = JSON.parse(data.toString('utf8', 20, 20 + data.readUInt32LE(12)))
        assert.ok(gltf.images.length > 0 && gltf.images.every((image) => image.bufferView != null))
        await btn('Vector').click()
        await page.locator('.vector-stage[data-shown=true]').waitFor()
        await btn('All views').click()
        await page.locator('.vector-stage[data-view=sheet]').waitFor()
        const sheet = (await download('Download SVG', model + '-elevations.svg')).toString()
        assert.doesNotMatch(sheet, /NaN|undefined|Infinity/)
        await btn('3D').click()
        await page.locator('.vector-stage').waitFor({ state: 'detached' })
        await page.locator('#vehicle-tab-configure').click()
        const photos = VEHICLE_REFERENCES[model] ?? []
        const references = page.locator('.vehicle-photos')
        assert.equal(await references.count(), photos.length ? 1 : 0)
        if (photos.length) {
          await references.locator('summary').click()
          for (const [index, photo] of photos.entries()) {
            const figure = references.locator('figure').nth(index)
            await figure.scrollIntoViewIfNeeded()
            await figure.locator('img').evaluate((img) => img.decode())
            await btn('Use photo angle for ' + photo.name).click()
            const angle = JSON.parse(await download('Save mockup', model + '-' + photo.key + '.json'))
            assert.deepEqual(angle.layers, project.layers)
            for (const key of ['azimuth', 'elevation', 'distance', 'x', 'y', 'z', 'fov'])
              assert.ok(Math.abs(angle.camera[key] - photo.camera[key]) < 0.01, photo.key + ' ' + key)
            assert.ok(!angle.camera.hitch)
          }
          await btn(plate.page + ' angle').click()
          await ready()
        }
        first = false
      }
      assert.equal(await page.evaluate(() => localStorage.getItem('brandkit-vehicle-mockup:northwind')), null)
      console.log('PASS', name, project.layers.length)
    }
  }
  assert.deepEqual(errors, [])
} catch (e) {
  console.log((await page.locator('main').innerText()).slice(0, 410))
  await page.screenshot({ path: out + 'failed.jpg' })
  throw e
} finally {
  await browser.close()
  await server.close()
}
