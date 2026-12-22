import { useEffect, useMemo, useRef, useState } from 'react'
import { SvgImage } from '../ui.jsx'

/** Drawn only once it is near the screen: a book is many pages, each a large drawing. */
export const LazyPage = ({ page, alt = page.title }) => {
  const box = useRef(null)
  const [near, setNear] = useState(false)
  useEffect(() => {
    setNear(false)
    const observer = new IntersectionObserver((entries) => { if (entries.some((entry) => entry.isIntersecting)) { setNear(true); observer.disconnect() } }, { rootMargin: '300px' })
    observer.observe(box.current)
    return () => observer.disconnect()
  }, [page])
  const svg = useMemo(() => (near ? page.render() : null), [near, page])
  return <span ref={box} className="book-page" style={{ aspectRatio: `${page.width} / ${page.height}` }}>{svg && <SvgImage svg={svg} alt={alt} />}</span>
}

const idle = (task) => (globalThis.requestIdleCallback ? requestIdleCallback(task, { timeout: 400 }) : setTimeout(task, 30))
const cancelIdle = (id) => (globalThis.cancelIdleCallback ? cancelIdleCallback(id) : clearTimeout(id))

/** Reads through a book in the background, a page at a time: the pages with something wrong. */
export const useBookIssues = (book) => {
  const [found, setFound] = useState({ done: false, issues: [] })
  useEffect(() => {
    let at = 0
    let handle
    const issues = []
    setFound({ done: false, issues: [] })
    const next = () => {
      const page = book.pages[at++]
      if (!page) { setFound({ done: true, issues }); return }
      issues.push(...page.issues.map((issue) => ({ ...issue, page: page.id, title: page.title })))
      handle = idle(next)
    }
    handle = idle(next)
    return () => cancelIdle(handle)
  }, [book])
  return found
}
