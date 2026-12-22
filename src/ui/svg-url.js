// An SVG as an address an <img> can show. The address is ready in the same render as the drawing,
// so nothing appears empty first, and the same drawing keeps one address wherever it is shown.
import { useEffect, useReducer } from 'react'

const LINGER = 5000
const open = new Map()

// An address nobody shows is given back a little later: an <img> may still be reading it, and a
// drawing that has just left the page is often back a moment after.
const linger = (svg, entry) => {
  clearTimeout(entry.timer)
  entry.timer = setTimeout(() => {
    if (entry.uses) return
    URL.revokeObjectURL(entry.url)
    if (open.get(svg) === entry) open.delete(svg)
  }, LINGER)
  entry.timer.unref?.()
}

const addressOf = (svg) => {
  let entry = open.get(svg)
  if (!entry) {
    entry = { url: URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })), uses: 0, timer: null }
    open.set(svg, entry)
    linger(svg, entry)
  }
  return entry
}

/** The address of a drawing while the component shows it; null without one. */
export const useSvgUrl = (svg) => {
  const [, again] = useReducer((count) => count + 1, 0)
  const shown = svg ? addressOf(svg).url : null
  useEffect(() => {
    if (!svg) return undefined
    const entry = addressOf(svg)
    entry.uses += 1
    clearTimeout(entry.timer)
    // Rendered long before it was put on the page: its first address has been given back.
    if (entry.url !== shown) again()
    return () => {
      entry.uses -= 1
      if (!entry.uses) linger(svg, entry)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [svg])
  return shown
}
