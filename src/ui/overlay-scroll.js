// Scrollbars that lie over the content and take no width, for the page and everything that scrolls
// in it, with no markup of its own: one listener finds what is being scrolled or pointed at, and one
// thumb per direction is placed over its edge.
//
// Only the bar is replaced. Scrolling itself stays the browser's, by wheel, touch, keyboard and
// everything else. Nothing is done where the system's bars take no width already (phones, most
// Macs) or where the person has asked for high contrast, whose own bars are easier to see.
import './overlay-scroll.css'

const THUMB_MIN = 36
const REST = 900      // how long a bar stays after the last movement
const REACH = 18      // how near the edge a pointer wakes the bar

const systemWidth = () => {
  const box = document.createElement('div')
  box.style.cssText = 'position:absolute;visibility:hidden;overflow:scroll;width:60px;height:60px'
  document.body.append(box)
  const width = box.offsetWidth - box.clientWidth
  box.remove()
  return width
}

/** Where a thumb sits: its length and offset on a rail, both in pixels. Null when all is in view. */
export const thumbOf = ({ view, content, offset, rail }) => {
  if (content - view < 2 || rail < THUMB_MIN) return null
  const length = Math.max(THUMB_MIN, Math.min(rail, rail * view / content))
  const at = Math.min(1, Math.max(0, offset / (content - view)))
  return { length, start: (rail - length) * at }
}
/** The scroll offset for a thumb dragged `moved` pixels from where the content was at `from`. */
export const offsetFor = ({ view, content, rail, length, from, moved }) =>
  rail > length ? from + moved * (content - view) / (rail - length) : from

const root = () => document.scrollingElement ?? document.documentElement
const scrolls = (element, axis) => {
  const [size, seen, rule] = axis === 'y' ? ['scrollHeight', 'clientHeight', 'overflowY'] : ['scrollWidth', 'clientWidth', 'overflowX']
  if (element[seen] < THUMB_MIN * 1.5 || element[size] - element[seen] < 2) return false
  if (element === root()) return true
  // A strip of tabs or buttons is too low for a bar: it fades at its edges instead.
  if (axis === 'x' && element.clientHeight < 90) return false
  return /auto|scroll/.test(getComputedStyle(element)[rule])
}
/** The nearest scrolling box around `element`, along `axis`; the page is the last. */
const holder = (element, axis) => {
  for (let at = element; at && at !== document.body && at !== document.documentElement; at = at.parentElement) {
    if (at.matches?.('[data-plain-scroll]')) return null
    if (scrolls(at, axis)) return at
    // Inside a dialog the page behind it does not scroll.
    if (at.matches?.('dialog:modal')) return null
  }
  return scrolls(root(), axis) ? root() : null
}

const createBar = (axis) => {
  const thumb = document.createElement('div')
  thumb.className = `overlay-thumb overlay-thumb--${axis}`
  thumb.setAttribute('aria-hidden', 'true')
  const [size, seen, place, point] = axis === 'y' ? ['scrollHeight', 'clientHeight', 'scrollTop', 'clientY'] : ['scrollWidth', 'clientWidth', 'scrollLeft', 'clientX']
  let target = null
  let rest = 0
  let frame = 0
  let drag = null
  let hovered = false

  const measure = () => {
    if (!target?.isConnected) return null
    const page = target === root()
    const box = page ? { left: 0, top: 0, right: innerWidth, bottom: innerHeight } : target.getBoundingClientRect()
    const view = page ? (axis === 'y' ? innerHeight : innerWidth) : target[seen]
    // Only the part of the box that is on the screen carries the bar.
    const [start, end] = axis === 'y' ? [Math.max(0, box.top), Math.min(innerHeight, box.bottom)] : [Math.max(0, box.left), Math.min(innerWidth, box.right)]
    const rail = end - start - 4
    const sized = { view, content: target[size], rail, offset: target[place] }
    const found = thumbOf(sized)
    if (!found) return null
    const across = axis === 'y' ? Math.min(innerWidth, box.right) : Math.min(innerHeight, box.bottom)
    return { ...sized, ...found, along: start + 2 + found.start, across }
  }
  const draw = () => {
    frame = 0
    const now = measure()
    if (!now) { hide(); return }
    // A dialog is above everything else on the page: its bars belong inside it.
    const home = target.closest?.('dialog[open], [popover]') ?? document.body
    if (thumb.parentElement !== home) { thumb.style.translate = ''; home.append(thumb) }
    thumb.style.setProperty('--length', `${now.length}px`)
    const [x, y] = axis === 'y' ? [now.across - 14, now.along] : [now.along, now.across - 14]
    // `fixed` is measured from the window unless an ancestor is transformed: correct for that once placed.
    const from = home === document.body ? { left: 0, top: 0 } : (() => {
      thumb.style.translate = '0 0'
      return thumb.getBoundingClientRect()
    })()
    thumb.style.translate = `${x - from.left}px ${y - from.top}px`
    thumb.dataset.on = ''
  }
  const hide = () => { delete thumb.dataset.on }
  const settle = () => {
    clearTimeout(rest)
    rest = setTimeout(() => { if (!drag && !hovered) hide() }, REST)
  }
  const wake = (element) => {
    if (drag) return
    if (element) target = element
    if (!frame) frame = requestAnimationFrame(draw)
    settle()
  }

  thumb.addEventListener('pointerenter', () => { hovered = true; wake() })
  thumb.addEventListener('pointerleave', () => { hovered = false; settle() })
  thumb.addEventListener('pointerdown', (event) => {
    const now = event.button === 0 && measure()
    if (!now) return
    // Nothing underneath is pressed, and the text being read is not selected.
    event.preventDefault()
    event.stopPropagation()
    thumb.setPointerCapture(event.pointerId)
    drag = { ...now, from: target[place], point: event[point] }
    thumb.dataset.held = ''
  })
  thumb.addEventListener('pointermove', (event) => {
    if (!drag) return
    target.scrollTo({ [axis === 'y' ? 'top' : 'left']: offsetFor({ ...drag, moved: event[point] - drag.point }), behavior: 'instant' })
    if (!frame) frame = requestAnimationFrame(draw)
  })
  const release = () => { drag = null; delete thumb.dataset.held; settle() }
  thumb.addEventListener('pointerup', release)
  thumb.addEventListener('pointercancel', release)
  thumb.addEventListener('click', (event) => event.stopPropagation())
  // Turning the wheel over the thumb scrolls what the thumb belongs to.
  thumb.addEventListener('wheel', (event) => { if (target && target !== root()) target.scrollBy(event.deltaX, event.deltaY) }, { passive: true })
  return { wake, measure, thumb, get target() { return target }, remove: () => { clearTimeout(rest); cancelAnimationFrame(frame); thumb.remove() } }
}

/** Starts it for the document; returns a function that puts the system's bars back. */
export const overlayScroll = () => {
  if (typeof document === 'undefined' || matchMedia('(forced-colors: active)').matches || !systemWidth()) return () => {}
  document.documentElement.classList.add('overlay-scroll')
  const bars = { y: createBar('y'), x: createBar('x') }
  const last = { x: new WeakMap(), y: new WeakMap() }

  const onScroll = (event) => {
    const element = event.target === document ? root() : event.target
    if (!(element instanceof Element)) return
    for (const axis of ['x', 'y']) {
      const at = axis === 'y' ? element.scrollTop : element.scrollLeft
      const was = last[axis].get(element) ?? 0
      last[axis].set(element, at)
      if (at !== was && scrolls(element, axis)) bars[axis].wake(element)
    }
  }
  // What the pointer is over shows that it scrolls, as it is entered and near its edge.
  let over = null
  let found = { x: null, y: null }
  const onOver = (event) => {
    if (event.pointerType === 'touch' || event.target === over || event.target.closest?.('.overlay-thumb')) return
    over = event.target
    for (const axis of ['x', 'y']) {
      const next = holder(over, axis)
      if (next && next !== found[axis] && next !== root()) bars[axis].wake(next)
      found[axis] = next
    }
  }
  const onMove = (event) => {
    if (event.pointerType === 'touch' || event.buttons) return
    for (const axis of ['x', 'y']) {
      const element = found[axis]
      if (!element?.isConnected) continue
      const edge = element === root() ? (axis === 'y' ? innerWidth : innerHeight) : element.getBoundingClientRect()[axis === 'y' ? 'right' : 'bottom']
      const away = edge - (axis === 'y' ? event.clientX : event.clientY)
      if (away >= 0 && away < REACH) bars[axis].wake(element)
    }
  }
  const onResize = () => { for (const bar of Object.values(bars)) if ('on' in bar.thumb.dataset) bar.wake() }
  document.addEventListener('scroll', onScroll, { capture: true, passive: true })
  document.addEventListener('pointerover', onOver, { passive: true })
  document.addEventListener('pointermove', onMove, { passive: true })
  addEventListener('resize', onResize)
  return () => {
    document.documentElement.classList.remove('overlay-scroll')
    document.removeEventListener('scroll', onScroll, { capture: true })
    document.removeEventListener('pointerover', onOver)
    document.removeEventListener('pointermove', onMove)
    removeEventListener('resize', onResize)
    for (const bar of Object.values(bars)) bar.remove()
  }
}
