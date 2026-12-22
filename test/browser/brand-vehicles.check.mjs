// A brand's own vehicles, and turning a tractor against its trailer, in the browser.
import { mkdirSync, readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'

const dest = '.documentation/brand-vehicles/'
mkdirSync(dest, { recursive: true })
const server = await preview({ logLevel: 'silent', preview: { port: 0, host: '127.0.0.1' } })
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: JSON.parse(process.env.CHROMIUM_ARGS ?? '["--no-sandbox","--disable-webgl"]')
})
const errors = []
const open = async (viewport) => {
  const page = await browser.newPage({ viewport })
  page.setDefaultTimeout(20000)
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('dialog', (dialog) => dialog.accept())
  const button = (name) => page.getByRole('button', { name, exact: true })
  const ready = () => page.locator('.mockup__actions button:enabled').filter({ hasText: 'Export PNG' }).waitFor()
  const title = (text) => page.locator('.mockup__title strong').filter({ hasText: text }).waitFor()
  const tab = (id) => page.locator(`#vehicle-tab-${id}`).click()
  const saved = async (name) => {
    const waiting = page.waitForEvent('download')
    await button('Save mockup').click()
    await (await waiting).saveAs(dest + name)
    return JSON.parse(readFileSync(dest + name))
  }
  await page.goto(server.resolvedUrls.local[0] + '?brand=northwind&view=vehicles')
  await ready()
  return { page, button, ready, title, tab, saved }
}
const brandOf = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('brandkit:brands') ?? '{}').northwind)
const near = (a, b, message, by = 1.01) => assert.ok(Math.abs(a - b) <= by, `${message}: ${a}, not ${b}`)
const wrap = (degrees) => ((degrees + 540) % 360) - 180

const ownVehicles = async () => {
  const { page, button, ready, title, tab, saved } = await open({ width: 1440, height: 1000 })
  const form = page.locator('dialog.brand-vehicle')
  assert.equal(await page.locator('.vehicles').getByText(/BC |1977 manual|Province/).count(), 0, 'northwind shows no other brand’s manual')
  // From a shape in the library.
  await button('Add a vehicle…').click()
  await form.getByLabel('Name', { exact: true }).fill('Depot van')
  await form.getByRole('combobox', { name: 'Shape' }).click()
  await page.getByRole('option', { name: /^Sprinter/ }).click()
  await form.getByLabel('Length (m)').fill('6.6')
  await form.getByLabel('Height (m)').fill('9')
  await button('Add vehicle').click()
  assert.match(await form.getByRole('alert').innerText(), /stretched too far/)
  await form.getByLabel('Height (m)').fill('2.6')
  await button('Add vehicle').click()
  await title('Depot van')
  await ready()
  assert.deepEqual((await brandOf(page)).vehicles.models, [{ id: 'depot-van', label: 'Depot van', base: 'sprinter-144', length: 6.6, height: 2.6 }])
  assert.equal((await saved('depot-van.json')).model, 'depot-van')
  await tab('artwork')
  await button('+ Add layer').click()
  await page.waitForFunction(() => document.querySelector('.vehicle-stage')?.dataset.activeArea)
  assert.ok((await saved('depot-van-layer.json')).layers.some((layer) => layer.model === 'depot-van' && !layer.unplaced))
  // It is still there, and still open, after a reload.
  await page.reload()
  await ready()
  await title('Depot van')
  console.log('PASS a vehicle on a library shape')

  // From a 3D file.
  await tab('product')
  await button('Add a vehicle…').click()
  await form.getByRole('button', { name: /Your own 3D file/ }).click()
  await form.locator('input[type=file]').setInputFiles({ name: 'notes.glb', mimeType: 'model/gltf-binary', buffer: Buffer.from('not a model, only some words') })
  assert.match(await form.getByRole('alert').innerText(), /binary glTF/)
  await form.locator('input[type=file]').setInputFiles('src/mockups/models/suv-original.glb')
  await form.getByLabel('Length (m)').waitFor()
  assert.equal(await form.getByLabel('green: paint').isChecked(), true)
  await form.getByLabel('Name', { exact: true }).fill('Site SUV')
  await form.getByLabel('Length (m)').fill('4.4')
  await form.getByLabel('Licence', { exact: true }).fill('CC0')
  await button('Add vehicle').click()
  await title('Site SUV')
  await ready()
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('brandkit:brands')).northwind.vehicles.models[1]?.thumbnail)
  const brand = await brandOf(page)
  const suv = brand.vehicles.models[1]
  assert.equal(suv.id, 'site-suv')
  assert.deepEqual(Object.keys(brand.assets).sort(), [suv.file, suv.thumbnail].sort())
  assert.ok(await page.getByRole('button', { name: 'Choose Site SUV' }).locator('img').evaluate((image) => image.decode().then(() => image.naturalWidth > 0)))
  await page.screenshot({ path: dest + 'own.png' })
  console.log('PASS a vehicle from a 3D file')

  // Changed, then removed with its files.
  await button('Change Depot van').click()
  await form.getByLabel('Name', { exact: true }).fill('Depot van, long')
  await form.getByLabel('Length (m)').fill('7')
  await button('Save changes').click()
  await title('Depot van, long')
  await ready()
  await tab('product')
  await button('Remove Site SUV').click()
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('brandkit:brands')).northwind.vehicles.models.length === 1)
  assert.equal((await brandOf(page)).assets, undefined)
  await button('Remove Depot van, long').click()
  await page.waitForFunction(() => !JSON.parse(localStorage.getItem('brandkit:brands')).northwind.vehicles.models)
  await ready()
  assert.equal((await saved('removed.json')).model, 'sprinter-144')
  await page.close()
  console.log('PASS changing and removing')
}

const turning = async () => {
  const { page, button, ready, title, tab, saved } = await open({ width: 390, height: 844 })
  await button('Choose Tractor & trailer').click()
  await title('Tractor & trailer')
  await ready()
  await tab('configure')
  const slider = (name) => page.getByRole('slider', { name, exact: true })
  const turns = async () => [Number(await slider('Turn the front').inputValue()), Number(await slider('Turn the trailer').inputValue())]
  await page.locator('.rig-views button').filter({ hasText: 'Trailer doors to you' }).click()
  assert.deepEqual(await turns(), [0, 50])
  let pose = (await saved('doors.json')).camera
  near(pose.azimuth, 0, 'front')
  near(pose.hitch, 50, 'coupling')
  // Dragging the front leaves the trailer's turn alone.
  const plan = page.locator('.rig-plan')
  await plan.evaluate((element) => element.scrollIntoView({ block: 'end' }))
  await page.waitForTimeout(300)
  const box = await plan.boundingBox()
  const scale = Math.min(box.width / 24, box.height / 18.4)
  const at = (degrees, r) => [box.x + box.width / 2 + r * scale * Math.cos(degrees * Math.PI / 180), box.y + box.height / 2 + r * scale * Math.sin(degrees * Math.PI / 180)]
  await page.mouse.move(...at(180, 3.2))
  await page.mouse.down()
  await page.mouse.move(...at(170, 3.2))
  await page.mouse.move(...at(155, 3.2))
  await page.mouse.up()
  const [front, trailer] = await turns()
  await page.screenshot({ path: dest + 'phone-drag.png' })
  near(front, -15, 'the dragged front, as far as the coupling goes')
  assert.equal(trailer, 50)
  // The coupling stops where it should.
  await slider('Turn the trailer').fill('180')
  pose = (await saved('folded.json')).camera
  near(pose.hitch, 65, 'the coupling’s limit')
  await page.screenshot({ path: dest + 'phone.png' })
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  // The lens is a choice of its own: an arrangement keeps it and frames the rig through it.
  await page.getByRole('group', { name: 'Lens' }).getByRole('button', { name: '135 mm' }).click()
  await page.locator('.rig-views button').filter({ hasText: 'Trailer doors to you' }).click()
  assert.match(await page.locator('.camera-presets [role=status]').innerText(), /^Left, .*135 mm lens$/)
  await page.waitForTimeout(500)
  await page.locator('.vehicle-stage').screenshot({ path: dest + 'long-lens.png' })
  await page.getByRole('group', { name: 'Lens' }).getByRole('button', { name: '50 mm' }).click()
  // The other side is the mirror image; a new view keeps the fold; straightening undoes it.
  await page.locator('.rig-views button').filter({ hasText: 'Front turned away' }).click()
  await button('See the right side').click()
  assert.deepEqual((await turns()).map((turn) => wrap(turn)), [140, 180].map(wrap))
  await page.evaluate(() => scrollTo(0, 0))
  await page.waitForTimeout(300)
  await page.getByRole('group', { name: 'Camera', exact: true }).getByRole('button', { name: 'Left', exact: true }).click()
  near((await saved('kept.json')).camera.hitch, -(-40), 'the fold after a new view')
  await button('Straighten').click()
  assert.ok(!(await saved('straight.json')).camera.hitch)
  // A saved fold comes back with the mockup.
  await page.locator('.mockup input[type=file][accept*="json"]').setInputFiles(dest + 'doors.json')
  await ready()
  assert.deepEqual(await turns(), [0, 50])
  await button('2D views').click()
  await button('Turn in 3D').click()
  await slider('Turn the front').waitFor()
  await page.close()
  console.log('PASS turning the front and the trailer')
}

try {
  const results = await Promise.allSettled([ownVehicles(), turning()])
  for (const { reason } of results) if (reason) throw reason
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
