import { BC_FAMILIES } from '../../manuals/bc/index.js'

/** Every manual book a brand cites: the `book` of each `{ book, page }` source anywhere in it. */
const citedBooks = (brand) => {
  const books = new Set()
  const walk = (value) => {
    if (Array.isArray(value)) return value.forEach(walk)
    if (!value || typeof value !== 'object') return
    if (typeof value.book === 'string' && 'page' in value) books.add(value.book)
    Object.values(value).forEach(walk)
  }
  walk(brand)
  return books
}

/** The families of historical manuals a brand is rebuilt from. Most brands have none, and are not offered another's. */
export const manualsOf = (brand) => {
  const cited = brand ? citedBooks(brand) : new Set()
  return cited.size ? BC_FAMILIES.filter((family) => family.books.some((id) => cited.has(id))) : []
}
