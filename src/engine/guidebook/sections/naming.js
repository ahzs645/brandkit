import { drawRules } from './shared.js'
export default {
  id: 'naming', chapter: 'voice', label: 'Name in text',
  has: (book) => book.guidance.naming.given, given: () => true,
  title: (book) => `Writing “${book.name}”`,
  text: (book) => [book.guidance.naming.text].filter(Boolean),
  figures: { rules: { label: 'Do and don’t', draw: (k, box, book) => drawRules(k, box, book.guidance.naming) } }
}
