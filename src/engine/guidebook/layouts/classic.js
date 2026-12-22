// The plain one: a heading and its words in a left column, the drawing on the right. It is also the
// example to read before writing another layout; docs/guidebook.md describes every part.

const M = 72
const W = 1280
const H = 720
const COLUMN = 320
const figureBox = { x: M + COLUMN + 64, y: 112, width: W - 2 * M - COLUMN - 64, height: H - 112 - 96 }

const footer = (k, page) => {
  k.text(page.book.name, M, H - 40, { size: k.s.label, colour: k.muted, maxWidth: 300 })
  if (page.chapter) k.text(page.chapter.label, M + COLUMN + 64, H - 40, { size: k.s.label, colour: k.muted })
  k.text(String(page.number), W - M, H - 40, { size: k.s.label, colour: k.muted, anchor: 'end' })
}

export default {
  id: 'classic',
  label: 'Classic',
  description: 'Heading and words on the left, the drawing on the right.',
  width: W,
  height: H,
  theme: { sizes: { cover: 84, title: 44, heading: 26, lead: 22, body: 16, small: 13, label: 11.5 }, radius: 4 },
  cover: (k, page) => {
    const p = k.panel({ x: 0, y: 0, width: W, height: H }, 'primary', { radius: 0 })
    p.logo({ x: M, y: M, width: 300, height: 90 }, { align: 'start', valign: 'top' })
    p.para(page.book.title, M, 380, 900, { size: k.s.cover, font: 'title', line: 1.02, maxHeight: 200 })
    p.text([page.book.edition, page.book.date].filter(Boolean).join('  ·  '), M, H - M, { size: k.s.body, maxWidth: 900 })
  },
  contents: (k, page) => {
    k.text('Contents', M, 112 + k.s.title * 0.74, { size: k.s.title, font: 'title' })
    const rows = page.contents.flatMap((chapter) => [{ chapter }, ...chapter.sections.map((section) => ({ section }))])
    const columns = rows.length > 30 ? 3 : 2
    const per = Math.ceil(rows.length / columns)
    const step = Math.min(30, figureBox.height / per)
    const w = (figureBox.width - 36 * (columns - 1)) / columns
    rows.forEach((row, index) => {
      const x = figureBox.x + Math.floor(index / per) * (w + 36)
      const y = figureBox.y + (index % per) * step + step * 0.7
      const entry = row.chapter ?? row.section
      const size = Math.min(k.s.body, step * 0.62)
      k.text(row.chapter ? row.chapter.label : row.section.label, x, y, { size, font: row.chapter ? 'strong' : 'body', maxWidth: w - 34 })
      k.text(String(entry.page), x + w, y, { size, anchor: 'end', colour: k.muted })
    })
    footer(k, page)
  },
  chapter: (k, page) => {
    const p = k.panel({ x: 0, y: 0, width: W, height: H }, 'ink', { radius: 0 })
    p.text(String(page.chapter.number), M, M + k.s.title, { size: k.s.title, font: 'title' })
    p.text(page.chapter.label, M, H - M, { size: k.s.cover, font: 'title', maxWidth: W - 2 * M })
  },
  section: (k, page) => {
    const { section } = page
    const head = k.para(section.title, M, 112, COLUMN, { size: k.s.title, font: 'title', line: 1.08, maxHeight: 190 })
    const words = k.para(section.text, M, head.bottom + 24, COLUMN, { maxHeight: 300 - head.height / 2 })
    if (section.notes.length) k.para(section.notes, M, words.bottom + 28, COLUMN, { size: k.s.small, colour: k.muted, maxHeight: H - 110 - words.bottom - 28 })
    page.figure(figureBox)
    footer(k, page)
  },
  closing: (k, page) => {
    const p = k.panel({ x: 0, y: 0, width: W, height: H }, 'primary', { radius: 0 })
    p.logo({ x: W * 0.3, y: H * 0.38, width: W * 0.4, height: H * 0.24 })
  }
}
