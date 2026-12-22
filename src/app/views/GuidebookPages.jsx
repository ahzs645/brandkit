import { useEffect, useState } from 'react'
import { later } from '../../ui/draw-queue.js'

export { LazyPage } from '../../ui/LazyPage.jsx'

/** Reads through a book while the browser is idle, a page at a time: the pages with something wrong. */
export const useBookIssues = (book, wanted = true) => {
  const [found, setFound] = useState({ done: false, issues: [] })
  useEffect(() => {
    if (!wanted) return undefined
    let at = 0
    let stop
    const issues = []
    const next = () => {
      const page = book.pages[at++]
      if (!page) { setFound({ done: true, issues }); return }
      issues.push(...page.issues.map((issue) => ({ ...issue, page: page.id, title: page.title })))
      stop = later(next)
    }
    stop = later(next)
    return () => stop()
  }, [book, wanted])
  return found
}
