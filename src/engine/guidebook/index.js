// The guidebook: a brand's whole guide, set in any of several layouts.
//
//   sections   what is said. One file per part in `sections/`; each reads the brand and offers one
//              or more drawings (its figures).
//   layouts    how it looks. One file per page system in `layouts/`; none knows a brand.
//   settings   the choices for one book (`brand.guidebook`): layout, words, order, what is hidden.
//
// Any section goes in any layout and any brand goes in both. Pure strings, no DOM.
//
//   const book = guideBook(ctx, { layout: 'classic' })
//   book.pages[0].render()   // an SVG document
import { escape } from '../format.js'
import { createBookKit } from './kit.js'
import { LAYOUTS } from './layouts/index.js'
import { bookOf } from './model.js'
import { CHAPTERS, SECTION_IDS } from './section-ids.js'
import { SECTIONS } from './sections/index.js'
import { guidebookSettingProblems } from './settings.js'

export { CHAPTERS, SECTION_IDS } from './section-ids.js'
export { GUIDEBOOK_FORMAT, guidebookProblems, guidebookRecipe, guidebookSettingProblems, parseGuidebookRecipe } from './settings.js'

export const DEFAULT_GUIDEBOOK_LAYOUT = 'classic'
/** The layouts to choose from: { id, label, description, width, height }. */
export const guidebookLayouts = () => LAYOUTS.map(({ id, label, description, width, height }) => ({ id, label, description, width, height }))
export const guidebookLayout = (id) => LAYOUTS.find((layout) => layout.id === id)

const figuresOf = (sectionId) => ({ ...SECTIONS[sectionId].figures, ...Object.assign({}, ...LAYOUTS.map((layout) => layout.own?.[sectionId] ?? {})) })
/** Every drawing a section can use, whichever layout it came from: [{ id, label }]. */
export const guidebookFigures = (sectionId) => Object.entries(figuresOf(sectionId)).map(([id, figure]) => ({ id, label: figure.label }))

/** The sections in a book's order: the chosen ones first, the rest in the usual order, by chapter. */
const orderOf = (order = []) => {
  const ids = [...order, ...SECTION_IDS.filter((id) => !order.includes(id))]
  const chapters = [...new Set(ids.map((id) => SECTIONS[id].chapter))]
  return chapters.map((id) => ({ ...CHAPTERS.find((chapter) => chapter.id === id), sections: ids.filter((entry) => SECTIONS[entry].chapter === id) }))
}
const lines = (value) => (value == null ? null : [value].flat().flatMap((entry) => String(entry).split(/\n+/)).filter((entry) => entry.trim()))

/**
 * Plans a book: which pages it has and what is on each. Nothing is drawn until `render()`.
 * `settings` are laid over the brand's own (`brand.guidebook`).
 */
export const guideBook = (ctx, settings = {}) => {
  const own = ctx.brand.guidebook ?? {}
  const chosen = { ...own, ...settings, sections: { ...own.sections, ...settings.sections } }
  const problems = guidebookSettingProblems(chosen)
  if (problems.length) throw new Error(problems.join(' '))
  const layout = guidebookLayout(chosen.layout ?? DEFAULT_GUIDEBOOK_LAYOUT)
  if (!layout) throw new Error(`There is no guidebook layout \`${chosen.layout}\`; use ${LAYOUTS.map((entry) => entry.id).join(', ')}.`)
  const model = bookOf(ctx, chosen)
  const theme = typeof layout.theme === 'function' ? layout.theme(model) : layout.theme ?? {}

  // What each section has to say, and whether it is in this book.
  const status = []
  const chapters = []
  for (const chapter of orderOf(chosen.order)) {
    const kept = []
    for (const id of chapter.sections) {
      const section = SECTIONS[id]
      const words = chosen.sections[id] ?? {}
      const has = Boolean(section.has(model))
      const given = has && Boolean(section.given(model) || Object.keys(words).length)
      const state = !has ? 'empty' : chosen.hidden?.includes(id) ? 'hidden' : !given && chosen.defaults === false ? 'default-left-out' : 'shown'
      const figures = figuresOf(id)
      const wanted = [words.figure, layout.figures?.[id]].find((key) => key && figures[key] && (section.suits?.(model, figures[key]) ?? true)) ?? Object.keys(section.figures)[0]
      status.push({ id, chapter: chapter.id, label: section.label, state, given, figure: wanted })
      if (state !== 'shown') continue
      kept.push({
        id, label: section.label, figure: figures[wanted], figureId: wanted,
        title: model.brand && words.title ? words.title : section.title(model),
        text: lines(words.text) ?? section.text(model), notes: lines(words.notes) ?? section.notes?.(model) ?? [],
        items: section.items?.(model) ?? null
      })
    }
    if (kept.length) chapters.push({ id: chapter.id, label: chapter.label, number: chapters.length + 1, sections: kept.map((section, index) => ({ ...section, number: `${chapters.length + 1}.${index + 1}` })) })
  }

  // Page order, with long sections carried over.
  const plan = []
  const add = (kind, rest = {}) => plan.push({ kind, ...rest })
  add('cover')
  if (chosen.contents !== false && layout.contents) add('contents')
  for (const chapter of chapters) {
    if (chosen.dividers !== false && layout.chapter) add('chapter', { chapter })
    for (const section of chapter.sections) {
      const capacity = section.items ? layout.capacity?.[section.id] ?? section.figure.capacity ?? Infinity : Infinity
      const parts = section.items ? Math.max(1, Math.ceil(section.items.length / capacity)) : 1
      // Spread the items evenly, so the last page is not left with one.
      const per = section.items ? Math.ceil(section.items.length / parts) : 0
      for (let part = 0; part < parts; part++) add('section', { chapter, section, part: part + 1, parts, items: section.items?.slice(part * per, (part + 1) * per) ?? null })
    }
  }
  if (chosen.closing !== false && layout.closing) add('closing')

  const pageOf = (test) => plan.findIndex(test) + 1
  const contents = chapters.map((chapter) => ({ id: chapter.id, label: chapter.label, number: chapter.number, page: pageOf((page) => page.chapter === chapter), sections: chapter.sections.map((section) => ({ id: section.id, label: section.label, title: section.title, number: section.number, page: pageOf((page) => page.section === section) })) }))

  const pages = plan.map((entry, index) => {
    const id = `p${String(index + 1).padStart(3, '0')}`
    const base = { kind: entry.kind, number: index + 1, total: plan.length, chapter: entry.chapter ?? null, section: entry.section ?? null, part: entry.part ?? 1, parts: entry.parts ?? 1, items: entry.items ?? null, contents, book: model }
    let drawn = null
    const title = entry.section ? `${entry.section.title}${entry.parts > 1 ? ` (${entry.part} of ${entry.parts})` : ''}` : entry.chapter?.label ?? (entry.kind === 'cover' ? model.title : entry.kind === 'contents' ? 'Contents' : 'Closing page')
    const page = {
      id, kind: entry.kind, title, width: layout.width, height: layout.height, section: entry.section?.id ?? null, chapter: entry.chapter?.id ?? null,
      render: () => {
        if (drawn) return drawn.svg
        const { kit, out, issues } = createBookKit(ctx, model, { theme, width: layout.width, height: layout.height, id })
        /** Draws the section's figure in a box, on `k` (the page itself unless given). */
        const figure = (box, { k = kit, variant } = {}) => {
          const spec = (variant && figuresOf(entry.section.id)[variant]) || entry.section.figure
          return spec.draw(k.within(box), box, model, { items: entry.items ?? [], part: base.part, parts: base.parts, page: base, layout })
        }
        layout[entry.kind](kit, { ...base, figure })
        const description = [title, ...(entry.section?.text ?? [])].join('. ')
        drawn = { issues, svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${layout.width}" height="${layout.height}" viewBox="0 0 ${layout.width} ${layout.height}"><title>${escape(title)}</title><desc>${escape(description.replace(/\*\*|==/g, ''))}</desc><rect width="${layout.width}" height="${layout.height}" fill="${kit.ground}"/>${out.join('')}</svg>` }
        return drawn.svg
      },
      /** What the kit found wrong while drawing: text cut off, overlapping or hard to read. */
      get issues() { page.render(); return drawn.issues }
    }
    return page
  })
  return { layout: guidebookLayout(layout.id), title: model.title, model, settings: chosen, sections: status, contents, pages, get issues() { return pages.flatMap((page) => page.issues.map((issue) => ({ ...issue, page: page.id, title: page.title }))) } }
}

/** Pages as the exporters take them: sizes in points, SVG drawn. */
export const guidebookSnapshot = (book) => book.pages.map((page) => ({ id: page.id, title: page.title, width: page.width * 0.75, height: page.height * 0.75, unit: 'pt', svg: page.render() }))
