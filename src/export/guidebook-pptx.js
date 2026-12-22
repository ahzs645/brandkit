// The guidebook as an editable PowerPoint file. The pages are drawn again with live text and
// document-kit writes them as slides: words as text boxes, shapes as shapes, the brand's colours and
// typefaces in the theme, its fonts embedded where their licence allows. Templates, patterns and
// photographs stay pictures.
import { writePptx } from 'document-kit/pptx'
import { colour } from '../engine/brand.js'
import { slugify } from '../engine/format.js'
import { guideBook } from '../engine/guidebook/index.js'
import { officeFont, withOwnFaces } from '../engine/office.js'
import { brandFaces } from './brand-faces.js'

const HEX = /^#[0-9a-f]{6}$/i

/** The brand as a PowerPoint theme: ink and paper, then its own colours, the strongest first. */
const themeOf = ({ brand }, book) => {
  const hex = (value) => { const found = colour(brand, value); return HEX.test(found) ? found.toUpperCase() : undefined }
  const [dark, light] = [hex('ink'), hex('paper')]
  const accents = [...new Set([hex('primary'), ...[...book.palette].sort((a, b) => b.chroma - a.chroma).map((entry) => hex(entry.hex))])].filter((value) => value && value !== dark && value !== light)
  const key = (...roles) => roles.find((role) => brand.fonts?.[role]) ?? Object.keys(brand.fonts ?? {})[0]
  return { name: brand.name, dark, light, dark2: hex('muted'), light2: hex('light'), accents: accents.slice(0, 6), headingFont: officeFont(brand, key('display', 'heading', 'bold', 'body')).name, bodyFont: officeFont(brand, key('body', 'regular')).name }
}

/** `{ name, bytes, notices }`. `only` keeps the pages with those ids. */
export const guidebookPptx = async (ctx, settings, { png, only } = {}) => {
  // The guidebook shows the brand's own typefaces, so it carries them even where documents use Arial.
  const own = { ...ctx, brand: withOwnFaces(ctx) }
  const live = { ...ctx, liveText: true }
  const book = guideBook(live, settings)
  const chapters = Object.fromEntries(book.contents.map((chapter) => [chapter.id, chapter]))
  const pages = book.pages.filter((page) => !only || only.includes(page.id)).map((page) => ({
    title: page.title, section: chapters[page.chapter]?.label ?? (page.kind === 'closing' ? 'Closing' : 'Start'),
    heading: page.kind === 'cover' ? book.title : page.section ? chapters[page.chapter].sections.find((entry) => entry.id === page.section).title : page.title,
    width: page.width * 0.75, height: page.height * 0.75, svg: page.render()
  }))
  const title = `${ctx.brand.name} ${book.title}`
  const { bytes, notices } = await writePptx(pages, { title, author: ctx.brand.name, theme: themeOf(own, book.model), fonts: brandFaces(own), png })
  return { name: `${slugify(title)}.pptx`, bytes, notices }
}
