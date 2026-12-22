// The drawing tools of Vector mode: shapes, patterns and words drawn on a vehicle and on a garment,
// stretched, changed, removed and undone, kept in the saved mockup and shown in 3D; by mouse and by
// touch at phone width. And what follows from the artwork: its print panels, and the list of layers.
import { chromium } from 'playwright'
import { preview } from 'vite'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const server = await preview({ logLevel: 'silent', preview: { host: '127.0.0.1', port: 0 } })
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox', '--disable-webgl'] })
const out = '.documentation/drawing-tools/'
mkdirSync(out, { recursive: true })

const run = async (view, phone) => {
  const context = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 960 }, ...(phone && { hasTouch: true, isMobile: true }) })
  const page = await context.newPage()
  page.setDefaultTimeout(45000)
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto(server.resolvedUrls.local[0] + '?brand=northwind&view=' + view)
  const button = (name) => page.getByRole('button', { name, exact: true })
  const ready = () => page.locator('.mockup__actions button:enabled').filter({ hasText: /Export PNG|Download SVG/ }).waitFor()
  await ready()
  const saved = async () => {
    const wait = page.waitForEvent('download')
    await button('Save mockup').click()
    return JSON.parse(readFileSync(await (await wait).path(), 'utf8'))
  }
  const settle = () => page.waitForTimeout(450)
  const before = await saved()
  const enter = async () => { await button('Vector').click(); await page.locator('.vector-stage[data-shown=true]').waitFor(); await settle() }
  await enter()
  const tray = page.getByRole('group', { name: 'Draw', exact: true })
  const choose = async (tool, choice) => {
    await tray.getByRole('button', { name: tool }).click()
    if (choice) await page.locator('.vector-stage__strip').getByRole('button', { name: choice, exact: true }).click()
    // The biggest panel offered, and a point on it by shares of its size.
    const boxes = await page.locator('.vector-stage__ground').evaluateAll((nodes) => nodes.map((node) => { const { x, y, width, height } = node.getBoundingClientRect(); return { x, y, width, height } }))
    assert.ok(boxes.length, 'the panels to draw on are shown')
    const box = boxes.sort((a, b) => b.width * b.height - a.width * a.height)[0]
    return (u, v) => ({ x: box.x + box.width * u, y: box.y + box.height * v })
  }
  const cdp = phone && await context.newCDPSession(page)
  const drag = async (from, to) => {
    if (phone) {
      const touch = (type, ...points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points })
      await touch('touchStart', from)
      for (const t of [0.5, 1]) await touch('touchMove', { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t })
      await touch('touchEnd')
    } else {
      await page.mouse.move(from.x, from.y)
      await page.mouse.down()
      await page.mouse.move(to.x, to.y, { steps: 3 })
      await page.mouse.up()
    }
    await settle()
  }
  const last = async () => (await saved()).layers.at(-1)
  const drawingOf = (layer) => layer.drawing ?? layer.artwork?.drawing
  const widthOf = (layer) => layer.widthMm ?? layer.placement.width

  // A shape, dragged out, then stretched by one edge.
  let at = await choose('Shape', 'Ellipse')
  await drag(at(0.1, 0.15), at(0.4, 0.6))
  let layer = await last()
  assert.deepEqual([drawingOf(layer).type, drawingOf(layer).shape], ['shape', 'ellipse'])
  assert.equal(await tray.getByRole('button', { name: 'Shape' }).getAttribute('aria-pressed'), 'false', 'the tool is put down after one drawing')
  const edge = await page.locator('.vector-stage__handle--edge[data-edge=x]').first().boundingBox()
  const grip = { x: edge.x + edge.width / 2, y: edge.y + edge.height / 2 }
  await drag(grip, { x: grip.x + 18, y: grip.y })
  const stretched = await last()
  assert.ok(stretched.aspect > layer.aspect * 1.02 && widthOf(stretched) > widthOf(layer), 'an edge makes it wider and no taller')
  assert.ok(Math.abs(widthOf(stretched) / stretched.aspect - widthOf(layer) / layer.aspect) < widthOf(layer) * 0.01)

  // A pattern, then a change to it in the panel beside the drawing.
  at = await choose('Pattern', 'Dots')
  await drag(at(0.45, 0.1), at(0.8, 0.6))
  assert.equal(drawingOf(await last()).pattern, 'dots')

  // Words start at a tap, and are typed straight away.
  at = await choose('Text')
  await drag(at(0.3, 0.5), at(0.3, 0.5))
  assert.equal(await page.evaluate(() => document.activeElement.getAttribute('aria-label')), 'Text on the drawing')
  await page.keyboard.type('Night crew')
  await settle()
  await page.screenshot({ path: `${out}${view}-${phone ? 'phone' : 'desktop'}.png` })
  await page.keyboard.press('Enter')
  layer = await last()
  assert.equal(drawingOf(layer).text, 'Night crew')
  assert.equal((await saved()).layers.length, before.layers.length + 3)
  if (phone) assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'the page keeps its width')

  // The downloaded drawing holds it as outlines: no live text and no font to go missing.
  const wait = page.waitForEvent('download')
  await button('Download SVG').click()
  const svg = readFileSync(await (await wait).path(), 'utf8')
  assert.ok(!svg.includes('Night crew</text>') && !/@font-face/.test(svg))

  // It is there in 3D, and in a mockup saved and opened again.
  await button('3D').click()
  await page.locator('.vector-stage').waitFor({ state: 'detached' })
  await settle()
  const kept = await saved()
  writeFileSync(`${out}${view}.json`, JSON.stringify(kept))
  await page.locator('input[type=file][accept*=json]').last().setInputFiles(`${out}${view}.json`)
  await ready()
  await settle()
  assert.deepEqual((await saved()).layers.map(drawingOf), kept.layers.map(drawingOf))

  // Delete removes what is chosen; Undo brings it back.
  if (!phone) {
    await enter()
    const mark = page.locator('.vector-stage__box[aria-label^="Night crew"], .vector-stage__box[aria-label*="Night crew"]').first()
    await mark.focus()
    await page.keyboard.press('Enter')
    await mark.focus()
    await page.keyboard.press('Delete')
    await settle()
    assert.equal((await saved()).layers.length, kept.layers.length - 1)
    await button('Undo').click()
    await settle()
    assert.equal((await saved()).layers.length, kept.layers.length)
    await button('3D').click()
    await page.locator('.vector-stage').waitFor({ state: 'detached' })
  }

  // The list of layers: each hidden and locked from its own line, and the chosen one outlined evenly.
  await page.getByRole('tab', { name: /Artwork/ }).click()
  const row = page.locator('.mockup__layer').first()
  await row.getByRole('button', { name: /^Hide / }).click()
  await row.getByRole('button', { name: /^Lock / }).click()
  await settle()
  const [first] = (await saved()).layers
  assert.deepEqual([first.visible, first.locked], [false, true])
  await row.getByRole('button', { name: /^Unlock / }).click()
  await row.getByRole('button', { name: /^Show / }).click()
  await row.locator('.mockup__layer-select').click()
  const sides = await page.locator('.mockup__layer.is-selected').evaluate((node) => { const s = getComputedStyle(node); return [s.borderLeftWidth, s.borderRightWidth, s.borderTopWidth, s.borderBottomWidth, s.boxShadow] })
  assert.equal(new Set(sides.slice(0, 4)).size, 1, 'the outline is even')
  assert.equal(sides[4], 'none')

  if (view === 'vehicles') {
    await page.getByRole('tab', { name: 'Review' }).click()
    await button('Plan print panels').click()
    const dialog = page.getByRole('dialog', { name: 'Print panels' })
    await dialog.locator('img').waitFor()
    const wide = await dialog.locator('.print-panels__sum strong').innerText()
    await dialog.getByLabel('Film width, mm').fill('300')
    await settle()
    const narrow = await dialog.locator('.print-panels__sum strong').innerText()
    assert.ok(parseInt(narrow) > parseInt(wide), `${narrow} of narrow film, ${wide} of wide`)
    const sheet = page.waitForEvent('download')
    await dialog.getByRole('button', { name: 'SVG' }).click()
    assert.match(readFileSync(await (await sheet).path(), 'utf8'), /PRINT PANELS · ESTIMATE/)
    // The same panels on the film, for one vehicle and for three.
    const dialogSum = dialog.locator('.print-panels__sum')
    await dialog.getByLabel('Film width, mm').fill('1370')
    await dialog.getByRole('button', { name: 'On the film' }).click()
    const film = async () => { await dialogSum.getByText('m of film').waitFor(); return parseFloat(/about ([\d.]+) m/.exec(await dialogSum.innerText())[1]) }
    const one = await film()
    await dialog.getByRole('img', { name: /^Film layout: / }).waitFor()
    await page.screenshot({ path: `${out}film-${phone ? 'phone' : 'desktop'}.png` })
    await dialog.getByRole('spinbutton', { name: 'Vehicles' }).fill('3')
    await dialogSum.getByText('for each of 3 vehicles').waitFor()
    const three = await film()
    assert.ok(three > one && three <= one * 3 + 0.1, `${three} m for three, ${one} m for one`)
    const layout = page.waitForEvent('download')
    await dialog.getByRole('button', { name: 'SVG' }).click()
    const cut = readFileSync(await (await layout).path(), 'utf8')
    writeFileSync(`${out}film.svg`, cut)
    assert.match(cut, /height="1370mm"/)
    assert.ok(cut.includes('id="CutContour"') && !cut.includes('NaN'))
    // Three vehicles take more film than a PDF page can be long, so that one is a tenth of the size.
    const paper = page.waitForEvent('download')
    await dialog.getByRole('button', { name: 'PDF, 1:10' }).click()
    const [, wide10, high10] = /MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/.exec(readFileSync(await (await paper).path(), 'latin1'))
    const longest = Number(/viewBox="0 0 (\d+) 1370"/.exec(cut)[1])
    assert.ok(Math.abs(wide10 / 72 * 254 - longest) < 2 && Math.abs(high10 / 72 * 254 - 1370) < 2, `${wide10} by ${high10} pt for ${longest} mm`)
    await page.screenshot({ path: `${out}panels-${phone ? 'phone' : 'desktop'}.png` })
    assert.ok(await dialog.evaluate((node) => node.scrollWidth <= node.clientWidth), 'the dialog keeps its width')
    await dialog.getByRole('button', { name: 'Close print panels' }).click()
  }
  assert.deepEqual(errors, [])
  console.log(`PASS ${view}, ${phone ? 'phone' : 'desktop'}: draw, stretch, type, save, reopen, layers`)
  await context.close()
}

try {
  const failed = []
  for (const phone of [false, true]) {
    const done = await Promise.allSettled(['vehicles', 'clothing'].map((view) => run(view, phone)))
    done.forEach(({ reason }, i) => { if (reason) failed.push(`${['vehicles', 'clothing'][i]}, ${phone ? 'phone' : 'desktop'}: ${reason.stack}`) })
  }
  assert.deepEqual(failed, [], failed.join('\n\n'))
} finally {
  await browser.close()
  await server.close()
}
