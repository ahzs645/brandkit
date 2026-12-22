import { drawRules } from './shared.js'
export default {
  id: 'illustration', chapter: 'graphics', label: 'Illustration',
  has: (book) => book.guidance.illustration.given, given: () => true,
  title: () => 'Illustration',
  text: (book) => [book.guidance.illustration.text].filter(Boolean),
  figures: { rules: { label: 'Do and don’t', draw: (k, box, book) => { const rules = book.guidance.illustration; if (rules.do.length + rules.dont.length) drawRules(k, box, rules); else k.photo(box, { index: 2 }) } } }
}
