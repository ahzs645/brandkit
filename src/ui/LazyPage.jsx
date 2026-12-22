import { useEffect, useMemo, useRef, useState } from 'react'
import { soon } from './draw-queue.js'
import { useSvgUrl } from './svg-url.js'

/** Whether an element has come near the screen; once it has, it stays so. */
export const useNear = (margin = '400px') => {
  const box = useRef(null)
  const [near, setNear] = useState(typeof IntersectionObserver === 'undefined')
  useEffect(() => {
    if (near) return undefined
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) { setNear(true); observer.disconnect() }
    }, { rootMargin: margin })
    observer.observe(box.current)
    return () => observer.disconnect()
  }, [near, margin])
  return [box, near]
}

/** What `draw` gives, once `ready` and its turn has come; the last result stays until the next. */
export const useDrawn = (draw, ready = true) => {
  const [drawn, setDrawn] = useState(null)
  useEffect(() => (ready ? soon(() => setDrawn({ draw, value: draw() })) : undefined), [draw, ready])
  return drawn?.value ?? null
}

/** The picture of a page ({ render, width, height, title }), drawn once it is near the screen. */
export const LazyImage = ({ page, alt = '', near, ...props }) => {
  const draw = useMemo(() => () => page.render(), [page])
  const url = useSvgUrl(useDrawn(draw, near))
  return url ? <img src={url} alt={alt} decoding="async" draggable={false} {...props} /> : null
}

export const LazyPage = ({ page, alt = page.title }) => {
  const [box, near] = useNear()
  return <span ref={box} className="book-page" style={{ aspectRatio: `${page.width} / ${page.height}` }}><LazyImage page={page} alt={alt} near={near} /></span>
}
