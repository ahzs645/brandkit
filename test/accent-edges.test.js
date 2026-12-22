// No accent bar down one side of a card, a note or a quote, straight or curved round its corners:
// what is chosen or stressed has an even outline, or a ground of its own. This reads every
// stylesheet, and the styles written in the code, so that one cannot come back unnoticed. The drawn
// phones and laptops of mockups/frames/devices-css are left out: their sides are the devices' own.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('../', import.meta.url))
const files = (dir) => readdirSync(ROOT + dir, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile() && /\.(css|jsx?|mjs|html)$/.test(entry.name) && !/node_modules|devices-css/.test(entry.parentPath))
  .map((entry) => `${entry.parentPath}/${entry.name}`.replace(ROOT, '').replace(/^\//, ''))

const px = (value, unit) => Number(value) * (unit === 'px' ? 1 : unit === 'pt' ? 4 / 3 : 16)
/** The one-sided accents in a piece of style: a thick left or right border, or a shadow that draws one. */
export const accentEdges = (text) => {
  const found = []
  for (const match of text.matchAll(/border-?(?:left|right|inline-start|inline-end)(?:-width)?['"]?\s*:\s*['"`]?\s*([\d.]+)(px|r?em|pt)\b[^;,}\n]*/gi)) {
    if (px(match[1], match[2]) >= 2 && !/transparent/.test(match[0])) found.push(match[0].trim())
  }
  for (const match of text.matchAll(/inset\s+(-?[\d.]+)(px|r?em)?\s+0(?:px)?(?:\s+0(?:px)?){0,2}\s+[^;\n]*/gi)) {
    if (Math.abs(px(match[1], match[2] ?? 'px')) >= 2) found.push(match[0].trim())
  }
  return found
}

test('the scan knows an accent edge from a rule, an outline or a focus ring', () => {
  for (const bad of ['border-left: 3px solid red;', 'border-inline-start: .25rem solid var(--ink)', "borderLeft: '4px solid #000'", 'box-shadow: inset 3px 0 0 var(--ink);', 'box-shadow: inset -4px 0 red']) assert.equal(accentEdges(bad).length, 1, bad)
  for (const good of ['border-left: 1px solid var(--line);', 'border-left: 0;', 'box-shadow: inset 0 0 0 3px var(--focus);', 'border: 2px solid red;', 'border-bottom: 2px solid var(--ink);']) assert.deepEqual(accentEdges(good), [], good)
})

test('nothing in the app or in what it makes has an accent edge on one side', () => {
  const found = ['src', 'public', 'bin'].flatMap((dir) => files(dir)).flatMap((file) => accentEdges(readFileSync(ROOT + file, 'utf8')).map((style) => `${file}: ${style}`))
  assert.deepEqual(found, [])
})
