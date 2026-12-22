import { drawRules } from './shared.js'
export default {
  id: 'image-rules', chapter: 'imagery', label: 'Choosing pictures',
  has: (book) => book.imagery.do.length + book.imagery.dont.length > 0, given: () => true,
  title: () => 'Choosing pictures', text: () => [],
  figures: { rules: { label: 'Do and don’t', draw: (k, box, book) => drawRules(k, box, book.imagery) } }
}
