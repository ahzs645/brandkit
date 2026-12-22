// Shapes joined, cut and separated again, and a picture of a logo turned into outlines, on a vehicle
// and on a garment, at desktop and phone width; and the same tracer on the Logos page.
import { chromium } from 'playwright'
import { preview } from 'vite'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { Resvg } from '@resvg/resvg-js'

const server = await preview({ logLevel: 'silent', preview: { host: '127.0.0.1', port: 0 } })
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox', '--disable-webgl'] })
const out = '.documentation/combine-picture/'
mkdirSync(out, { recursive: true })
writeFileSync(out + 'Round badge.png', new Resvg('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 200" width="600" height="400"><rect width="300" height="200" fill="#ffffff"/><circle cx="90" cy="100" r="70" fill="#c8102e"/><path d="M90 50L105 85H142L112 107L123 143L90 121L57 143L68 107L38 85H75Z" fill="#ffd100"/><rect x="180" y="60" width="90" height="80" rx="14" fill="#003da5"/></svg>').render().asPng())
const drawingOf = (layer) => layer.drawing ?? layer.artwork?.drawing

const open = async (view, phone) => {
  const context = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 960 }, ...(phone && { hasTouch: true, isMobile: true }) })
  const page = await context.newPage()
  page.setDefaultTimeout(45000)
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto(server.resolvedUrls.local[0] + '?brand=northwind&view=' + view)
  const file = async (act) => { const wait = page.waitForEvent('download'); await act(); return readFileSync(await (await wait).path(), 'utf8') }
  return { context, page, errors, file, button: (name) => page.getByRole('button', { name, exact: true }) }
}
const shot = (page, name, phone) => page.screenshot({ path: `${out}${name}-${phone ? 'phone' : 'desktop'}.png` })
const fits = async (page) => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'the page keeps its width')

const mockup = async (view, phone) => {
  const { context, page, errors, file, button } = await open(view, phone)
  await page.locator('.mockup__actions button:enabled').filter({ hasText: /Export PNG|Download SVG/ }).waitFor()
  const settle = () => page.waitForTimeout(450)
  const saved = async () => JSON.parse(await file(() => button('Save mockup').click()))
  const chosen = async () => { const project = await saved(); return project.layers.find((layer) => layer.id === project.selectedLayerId) }
  await button('Vector').click()
  await page.locator('.vector-stage[data-shown=true]').waitFor()
  await settle()
  const tray = page.getByRole('group', { name: 'Draw', exact: true })
  const put = async (choice, from, to) => {
    await tray.getByRole('button', { name: 'Shape' }).click()
    await page.locator('.vector-stage__strip').getByRole('button', { name: choice, exact: true }).click()
    const boxes = await page.locator('.vector-stage__ground').evaluateAll((nodes) => nodes.map((node) => { const { x, y, width, height } = node.getBoundingClientRect(); return { x, y, width, height } }))
    const box = boxes.sort((a, b) => b.width * b.height - a.width * a.height)[0]
    await page.mouse.move(box.x + box.width * from[0], box.y + box.height * from[1])
    await page.mouse.down()
    await page.mouse.move(box.x + box.width * to[0], box.y + box.height * to[1], { steps: 3 })
    await page.mouse.up()
    await settle()
  }
  const before = (await saved()).layers.length
  await put('Rectangle', [0.1, 0.2], [0.6, 0.7])
  await put('Ellipse', [0.4, 0.3], [0.8, 0.8])
  const ellipse = await chosen()

  // The ellipse is chosen; the rectangle is what it can be combined with.
  const ways = page.getByRole('group', { name: 'Combine shapes' })
  await ways.scrollIntoViewIfNeeded()
  await shot(page, `${view}-ways`, phone)
  await ways.getByRole('button', { name: 'Cut out' }).click()
  await settle()
  let project = await saved()
  assert.equal(project.layers.length, before + 1, 'two shapes became one')
  let made = drawingOf(await chosen())
  assert.deepEqual([made.type, made.op, made.parts.map(({ drawing }) => drawing.shape).join()], ['combined', 'cut', 'ellipse,rectangle'])
  await shot(page, `${view}-cut`, phone)
  await fits(page)

  // Another way, from the same settings; one step back; and its parts again, where they were.
  await page.getByRole('combobox', { name: 'Combined by' }).click()
  await page.getByRole('option', { name: 'Join', exact: true }).click()
  await settle()
  assert.equal(drawingOf(await chosen()).op, 'join')
  await button('Undo').click()
  await settle()
  assert.equal(drawingOf(await chosen()).op, 'cut')
  await button('Separate into 2 parts').click()
  await settle()
  project = await saved()
  assert.equal(project.layers.length, before + 2)
  const again = await chosen()
  assert.equal(drawingOf(again).shape, 'ellipse')
  const place = (layer) => (layer.placement ? [layer.placement.u, layer.placement.v, layer.placement.width] : [layer.xMm / 1000, layer.yMm / 1000, layer.widthMm / 1000])
  place(again).forEach((value, i) => assert.ok(Math.abs(value - place(ellipse)[i]) < 0.002, `${value} was ${place(ellipse)[i]}`))

  // A picture, traced and put on the panel in hand.
  const asked = page.waitForEvent('filechooser')
  await tray.getByRole('button', { name: 'Picture' }).click()
  await (await asked).setFiles(out + 'Round badge.png')
  const dialog = page.getByRole('dialog', { name: 'Turn a picture into a vector' })
  await dialog.getByText('3 colours,').waitFor()
  await shot(page, `${view}-trace`, phone)
  assert.ok(await dialog.evaluate((node) => node.scrollWidth <= node.clientWidth), 'the dialog keeps its width')
  await dialog.getByRole('button', { name: /^Add to the/ }).click()
  await dialog.waitFor({ state: 'detached' })
  await settle()
  made = drawingOf(await chosen())
  assert.deepEqual([made.type, made.name, made.shapes.length], ['traced', 'Round badge', 3])
  await page.getByRole('group', { name: 'Colours in the picture' }).getByRole('button').nth(1).click()
  await page.getByRole('group', { name: 'Picture colour' }).getByRole('button').first().click()
  await settle()
  const painted = drawingOf(await chosen())
  assert.notEqual(painted.shapes[1].fill, made.shapes[1].fill)
  assert.equal(painted.shapes[0].fill, made.shapes[0].fill)
  await shot(page, `${view}-picture`, phone)

  // All of it survives being saved and opened, and is outlines in the drawing.
  const svg = await file(() => button('Download SVG').click())
  assert.ok(svg.includes(painted.shapes[0].fill))
  const kept = await saved()
  await page.locator('input[type=file][accept*=json]').last().setInputFiles({ name: 'kept.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(kept)) })
  await settle()
  assert.deepEqual((await saved()).layers.map(drawingOf), kept.layers.map(drawingOf))
  assert.deepEqual(errors, [])
  await context.close()
  console.log(`PASS ${view}, ${phone ? 'phone' : 'desktop'}: combine, separate, trace, recolour, save`)
}

const logos = async (phone) => {
  const { context, page, errors, file, button } = await open('logos', phone)
  const asked = page.waitForEvent('filechooser')
  await button('Choose a picture…').click()
  await (await asked).setFiles(out + 'Round badge.png')
  const dialog = page.getByRole('dialog', { name: 'Turn a picture into a vector' })
  await dialog.getByText('3 colours,').waitFor()
  assert.equal(await dialog.getByRole('button', { name: /^Add to/ }).count(), 0)
  await dialog.getByLabel('Leave out the background').uncheck()
  await dialog.getByText('4 colours,').waitFor()
  await dialog.getByRole('combobox', { name: 'Colours' }).click()
  await page.getByRole('option', { name: 'One', exact: true }).click()
  await dialog.getByText('1 colour,').waitFor()
  assert.match(await file(() => dialog.getByRole('button', { name: 'SVG' }).click()), /<path fill="#/)
  await dialog.getByRole('button', { name: 'Close' }).click()
  // Something that is no picture is refused in words.
  const next = page.waitForEvent('filechooser')
  await button('Choose a picture…').click()
  await (await next).setFiles({ name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('not a picture') })
  await dialog.getByRole('alert').getByText('could not be read').waitFor()
  await dialog.getByRole('button', { name: 'Close' }).click()
  await fits(page)
  assert.deepEqual(errors, [])
  await context.close()
  console.log(`PASS logos, ${phone ? 'phone' : 'desktop'}: trace, colours, download, a broken file`)
}

try {
  const failed = []
  for (const phone of [false, true]) {
    const done = await Promise.allSettled([mockup('vehicles', phone), mockup('clothing', phone), logos(phone)])
    done.forEach(({ reason }, i) => { if (reason) failed.push(`${['vehicles', 'clothing', 'logos'][i]}, ${phone ? 'phone' : 'desktop'}: ${reason.stack}`) })
  }
  assert.deepEqual(failed, [], failed.join('\n\n'))
} finally {
  await browser.close()
  await server.close()
}
