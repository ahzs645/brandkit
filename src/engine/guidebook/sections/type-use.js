import { drawRules } from './shared.js'
export default {
  id: 'type-use', chapter: 'type', label: 'Setting type',
  has: () => true, given: (book) => book.guidance.type.given,
  title: () => 'Setting type well',
  text: (book) => (book.guidance.type.fallback ? [`When the brand face is not available, use **${book.guidance.type.fallback.family}**.${book.guidance.type.fallback.text ? ` ${book.guidance.type.fallback.text}` : ''}`] : []),
  figures: { rules: { label: 'Do and don’t', draw: (k, box, book) => drawRules(k, box, book.guidance.type) } }
}
