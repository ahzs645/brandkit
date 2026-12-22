import { cells } from '../kit.js'
import { colourSpecs } from './shared.js'
/** A colour's name and values, down a column. */
export const drawColourSpecs = (p, entry, x, y, w, { size = p.s.small, nameSize = p.s.lead * 0.8, maxHeight } = {}) => {
  const name = p.para(entry.name, x, y, w, { size: nameSize, font: 'heading', line: 1.1, maxHeight: maxHeight ? maxHeight * 0.4 : undefined })
  return p.para(colourSpecs(entry).map(([key, value]) => `**${key}** ${value}`), x, name.bottom + size * 0.8, w, { size, gap: 0.12, line: 1.4, maxHeight: maxHeight ? maxHeight - name.height - size * 0.8 : undefined })
}
export default {
  id: 'palette', chapter: 'colour', label: 'Palette',
  has: (book) => book.palette.length > 0, given: () => true,
  title: () => 'Our colours',
  text: (book) => [book.guidance.palette.text ?? 'Use the values that match the job: hex and RGB on screen, CMYK or Pantone in print.'],
  notes: (book) => (book.palette.some((entry) => entry.converted) ? ['* Converted from RGB. Ask the printer for a proof.'] : []),
  items: (book) => book.groups.flatMap((group) => group.colours.map((entry) => ({ ...entry, group: group.label }))),
  figures: {
    bars: { label: 'Tall bars', capacity: 6, draw: (k, box, book, { items }) => {
      const w = box.width / items.length
      items.forEach((entry, index) => { const cell = { x: box.x + index * w, y: box.y, width: w, height: box.height }; const p = k.panel(cell, entry.hex, { radius: 0 }); const h = Math.min(190, box.height * 0.5); drawColourSpecs(p, entry, cell.x + 14, cell.y + cell.height - h, w - 24, { maxHeight: h - 14 }) })
    } },
    cards: { label: 'Cards', capacity: 12, draw: (k, box, book, { items }) => {
      cells(box, items.length, { gap: 14, aspect: 1.15 }).forEach((cell, index) => { const p = k.panel(cell, items[index].hex); drawColourSpecs(p, items[index], cell.x + 16, cell.y + 16, cell.width - 30, { maxHeight: cell.height - 30 }) })
    } },
    chips: { label: 'Swatch and values', capacity: 12, draw: (k, box, book, { items }) => {
      cells(box, items.length, { gap: 20, rowGap: 24, aspect: 0.95 }).forEach((cell, index) => { const h = cell.height * 0.5; k.panel({ ...cell, height: h }, items[index].hex); drawColourSpecs(k, items[index], cell.x, cell.y + h + 12, cell.width, { maxHeight: cell.height - h - 14 }) })
    } }
  }
}
