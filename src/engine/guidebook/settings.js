// `brand.guidebook`: the brand's own choices for its book. Which layout it is set in, what it is
// called, the words of each section, which drawing a section uses, and what is left out. The same
// shape is a saved recipe, so a book can be moved between brands or browsers.
import { SECTION_IDS } from './section-ids.js'

export const GUIDEBOOK_FORMAT = 'brandkit-guidebook'
const object = (value) => value != null && typeof value === 'object' && !Array.isArray(value)
const text = (value) => typeof value === 'string'
const SETTINGS = { layout: 'text', title: 'text', edition: 'text', date: 'text', contents: 'flag', dividers: 'flag', closing: 'flag', defaults: 'flag', order: 'ids', hidden: 'ids', sections: 'sections' }

/** What is wrong with a set of guidebook choices, as sentences. Layout ids are checked when drawn. */
export const guidebookSettingProblems = (settings, where = 'guidebook') => {
  if (settings == null) return []
  if (!object(settings)) return [`\`${where}\` must be an object.`]
  const problems = []
  for (const [key, value] of Object.entries(settings)) {
    const kind = SETTINGS[key]
    if (!kind) problems.push(`\`${where}.${key}\` is not a setting; use ${Object.keys(SETTINGS).join(', ')}.`)
    else if (kind === 'text' && !(text(value) && value.length <= 300)) problems.push(`\`${where}.${key}\` must be text of at most 300 characters.`)
    else if (kind === 'flag' && typeof value !== 'boolean') problems.push(`\`${where}.${key}\` must be true or false.`)
    else if (kind === 'ids' && !(Array.isArray(value) && value.every((id) => SECTION_IDS.includes(id)) && new Set(value).size === value.length)) problems.push(`\`${where}.${key}\` must list section ids once each: ${SECTION_IDS.join(', ')}.`)
    else if (kind === 'sections') {
      if (!object(value)) { problems.push(`\`${where}.sections\` must be an object.`); continue }
      for (const [id, entry] of Object.entries(value)) {
        if (!SECTION_IDS.includes(id)) { problems.push(`\`${where}.sections.${id}\` is not a section.`); continue }
        if (!object(entry)) { problems.push(`\`${where}.sections.${id}\` must be an object.`); continue }
        for (const [field, own] of Object.entries(entry)) {
          if (!['title', 'text', 'notes', 'figure'].includes(field)) problems.push(`\`${where}.sections.${id}.${field}\` is not a field; use title, text, notes or figure.`)
          else if (['title', 'figure'].includes(field) ? !text(own) : !(text(own) || (Array.isArray(own) && own.every(text)))) problems.push(`\`${where}.sections.${id}.${field}\` must be text${['text', 'notes'].includes(field) ? ' or a list of paragraphs' : ''}.`)
        }
      }
    }
  }
  return problems
}

export const guidebookProblems = (brand) => guidebookSettingProblems(brand?.guidebook)

/** A saved choice of layout and words, without the brand it was made for. */
export const guidebookRecipe = (settings, brand) => ({ format: GUIDEBOOK_FORMAT, version: 1, ...(brand ? { madeFor: brand.id } : {}), settings: structuredClone(settings) })

export const parseGuidebookRecipe = (value) => {
  const parsed = typeof value === 'string' ? JSON.parse(value) : value
  if (!object(parsed) || parsed.format !== GUIDEBOOK_FORMAT || parsed.version !== 1) throw new Error('Expected guidebook settings saved by brandkit (brandkit-guidebook, version 1).')
  const problems = guidebookSettingProblems(parsed.settings, 'settings')
  if (problems.length) throw new Error(problems.join(' '))
  return parsed.settings ?? {}
}
