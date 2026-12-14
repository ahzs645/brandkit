// npm run build, then CHROMIUM_PATH=/usr/bin/chromium node test/browser/mockup-examples.check.mjs
// Set UPDATE_PREVIEWS=1 to regenerate catalogue WebPs with ImageMagick from actual PNG exports.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { preview } from 'vite'
import { chromium } from 'playwright'

const root = fileURLToPath(new URL('../../', import.meta.url))
const out = root + '.documentation/mockup-examples'
const target = root + 'src/mockups/examples/northwind'
mkdirSync(out, { recursive: true })
const brand = JSON.parse(readFileSync(root + 'brands/northwind/brand.json'))
const server = await preview({ root, logLevel: 'silent', preview: { port: 0, host: '127.0.0.1' } })
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox', '--disable-webgl', '--disable-dev-shm-usage'] })
const errors = []
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
  page.setDefaultTimeout(90000)
  page.on('pageerror', (error) => errors.push(error.message))
  const download = async (button, file) => {
    const pending = page.waitForEvent('download')
    await page.getByRole('button', { name: button, exact: true }).click()
    await (await pending).saveAs(file)
  }
  for (const [kind, designs] of Object.entries({ clothing: brand.apparel.designs, vehicles: brand.vehicles.liveries, devices: brand.devices.mockups })) {
    if (kind === 'clothing') {
      // Force a resize before the first mesh arrives to catch an unframed camera.
      await page.route('**/elvaerwyn-zip-hoodie.glb', async (route) => {
        await page.setViewportSize({ width: 1420, height: 980 })
        await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))
        await page.setViewportSize({ width: 1440, height: 1000 })
        await route.continue()
      }, { times: 1 })
    }
    await page.goto(server.resolvedUrls.local[0] + '?brand=northwind&view=' + kind)
    const ready = async () => {
      await page.locator({ clothing: '.apparel-stage[data-ready=true]', vehicles: '.vehicle-stage[data-preview=model]', devices: '.device-stage img' }[kind]).waitFor()
      await page.locator('.mockup__actions button:enabled').last().waitFor()
    }
    for (const design of designs) {
      await ready()
      const card = page.locator(`[data-design="${design.id}"]`)
      if (await card.getAttribute('aria-pressed') !== 'true') await card.click()
      await page.locator(`[data-design="${design.id}"][aria-pressed=true]`).waitFor()
      await ready()
      if (kind === 'clothing') {
        assert.equal(await page.locator('.apparel-stage').getAttribute('data-product'), design.product)
        assert.equal(Number(await page.locator('.apparel-stage').getAttribute('data-layers')), design.layers.length)
      }
      const name = kind + '-' + design.id
      const png = out + '/' + name + '.png'
      const json = out + '/' + name + '.json'
      await download('Save mockup', json)
      const project = JSON.parse(readFileSync(json, 'utf8'))
      assert.equal(project[{ clothing: 'design', vehicles: 'livery', devices: 'mockup' }[kind]], design.id)
      await download('Export PNG', png)
      assert.ok(readFileSync(png).length > 10000)
      if (kind === 'clothing') {
        const framed = await page.evaluate(async (base64) => {
          const image = new Image()
          image.src = 'data:image/png;base64,' + base64
          await image.decode()
          const ctx = document.createElement('canvas').getContext('2d')
          ctx.drawImage(image, 0, 0, 100, 100)
          const sample = (x, y) => [...ctx.getImageData(x, y, 1, 1).data].slice(0, 3)
          const backdrop = sample(1, 50)
          const differs = (x, y) => sample(x, y).some((v, i) => Math.abs(v - backdrop[i]) > 18)
          return differs(50, 50) && !differs(99, 50)
        }, readFileSync(png).toString('base64'))
        assert.ok(framed, name + ' should show the garment in the middle with background on either side')
      }
      if (process.env.UPDATE_PREVIEWS === '1') {
        mkdirSync(target, { recursive: true })
        execFileSync('convert', [png, '-resize', '480x300', '-quality', '90', target + '/' + name + '.webp'])
      }
      console.log('PASS', name)
      if (kind === 'vehicles' && design.placements.hood) {
        await page.locator('#vehicle-tab-review').click()
        await download('Export review sheet', out + '/van.svg')
        const svg = readFileSync(out + '/van.svg', 'utf8')
        assert.match(svg, />Above</)
        assert.equal(svg.match(/<image /g).length, 4)
        await page.locator('#vehicle-tab-product').click()
      }
      if (kind === 'clothing' && design.product === 'polo') {
        await page.locator('#apparel-tab-review').click()
        await download('Export review sheet', out + '/polo.svg')
        const svg = readFileSync(out + '/polo.svg', 'utf8')
        assert.match(svg, /Namuhekam/)
        assert.match(svg, /LEFT SLEEVE/)
        assert.match(svg, /Preview area 60 × 65 mm/)
        assert.match(svg, /5 mm on each side/)
        assert.equal(svg.match(/<image /g).length, 3)
        await page.locator('#apparel-tab-product').click()
      }
      if (kind === 'clothing' && design.product === 't-shirt') {
        await page.getByText('Garment library', { exact: true }).click()
        await page.getByRole('button', { name: 'Choose Fitted zip hoodie', exact: true }).click()
        await ready()
        assert.match(await page.locator('#apparel-tab-artwork').innerText(), /1/)
        await page.getByRole('button', { name: 'Undo', exact: true }).click()
        await ready()
        assert.equal(await page.locator('.apparel-stage').getAttribute('data-layers'), '2')
      }
    }
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
