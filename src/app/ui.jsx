// Small pieces the views share.

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { download, pdf, rasterise } from '../export/render.js'
import { physicalSize } from '../engine/templates.js'
import { aspectOf, mastheadArt } from './masthead.js'
import { Select } from '../ui/Select.jsx'

/** An object URL for an SVG string, revoked when the string changes or the component goes. */
export const useSvgUrl = (svg) => {
  // Made and revoked in one effect: a memoised URL would be revoked by StrictMode's rehearsal
  // unmount and then handed out again.
  const [url, setUrl] = useState(null)
  useEffect(() => {
    if (!svg) { setUrl(null); return undefined }
    const next = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
    setUrl(next)
    // Revoked a little later: an <img> still fetching the old URL when the art changes (switching
    // brand or revision) would otherwise fail to load it.
    return () => setTimeout(() => URL.revokeObjectURL(next), 5000)
  }, [svg])
  return url
}

export const SvgImage = ({ svg, alt = '', ...props }) => {
  const url = useSvgUrl(svg)
  return url ? <img src={url} alt={alt} draggable={false} {...props} /> : null
}

/**
 * A logo's height from its proportions: drawn to about the same area, so a long logo is not a
 * thin line and a near-square one does not tower, within a floor and a ceiling.
 */
export const logoHeight = (aspect, area, [floor, ceiling]) => `${Math.round(Math.min(ceiling, Math.max(floor, Math.sqrt(area / aspect))))}px`

const menuLogos = new Map()
const MenuArt = ({ svg, name, id }) => {
  const aspect = aspectOf(svg)
  return (
    <span className="menu-logo" data-brand={id}>
      {aspect && <span className="menu-logo__art" style={{ aspectRatio: aspect, '--logo-h': logoHeight(aspect, 3600, [20, 36]) }} dangerouslySetInnerHTML={{ __html: svg }} />}
      {(!aspect || aspect < 1.6) && <span className="menu-logo__name">{name}</span>}
    </span>
  )
}

/**
 * A brand in the brand menu, as its logo: a built-in brand's pre-drawn file (`url`), fetched once,
 * or, for a brand made or opened here, drawn from its definition. A near-square logo (a symbol)
 * has the name beside it; until the logo arrives, the name stands in.
 */
export const MenuLogo = ({ url, brand, name, id = brand?.id }) => {
  const [svg, setSvg] = useState(() => (url ? menuLogos.get(url) ?? null : null))
  useEffect(() => {
    if (!url || menuLogos.has(url)) return undefined
    let live = true
    fetch(url).then((response) => (response.ok ? response.text() : null)).then((text) => { if (text) menuLogos.set(url, text); if (live) setSvg(text) }, () => {})
    return () => { live = false }
  }, [url])
  const drawn = useMemo(() => {
    if (url || !brand) return null
    try { return mastheadArt(brand).svg?.replace(/<svg[^>]*>/, (tag) => tag.replace(/\s(width|height|role|aria-label)="[^"]*"/g, '').replace('<svg', '<svg aria-hidden="true"')) } catch { return null }
  }, [url, brand])
  const art = svg ?? drawn
  return art ? <MenuArt svg={art} name={name} id={id} /> : <span className="menu-logo" data-brand={id}><span className="menu-logo__name">{name}</span></span>
}

/** The masthead logo inherits interface ink only where permitted; fixed artwork keeps its declared ground. */
export const BrandLogo = ({ brand, fonts }) => {
  const art = useMemo(() => { try { return mastheadArt(brand, fonts) } catch { return { named: true } } }, [brand, fonts])
  const aspect = aspectOf(art.svg)
  return (
    <span className="brand-logo" data-brand={brand.id} role="img" aria-label={brand.name}>
      {aspect && <span className="brand-logo__art" style={{ aspectRatio: aspect, '--logo-h': logoHeight(aspect, 4200, [22, 38]) }} dangerouslySetInnerHTML={{ __html: art.svg.replace(/<svg[^>]*>/, (tag) => tag.replace(/\s(width|height|role|aria-label)="[^"]*"/g, '').replace('<svg', '<svg aria-hidden="true"')) }} />}
      {(art.named || !aspect) && <span className="brand-logo__name" aria-hidden="true">{brand.name}</span>}
    </span>
  )
}

// --- Copying -------------------------------------------------------------------------------------

const COPIED = 'brandkit:copied'
const HEX = /^#[0-9a-f]{3,8}$/i

/** Copies text and says so at the foot of the window (CopyStatus), or that it could not. */
export const copyText = async (text) => {
  let ok = true
  try { await navigator.clipboard.writeText(text) } catch { ok = false }
  globalThis.dispatchEvent(new CustomEvent(COPIED, { detail: { text, ok } }))
  return ok
}

/** What was last copied, for a moment: the one place that answers every value on every page. */
export const CopyStatus = () => {
  const [last, setLast] = useState(null)
  useEffect(() => {
    let timer
    const show = ({ detail }) => { clearTimeout(timer); setLast(detail); timer = setTimeout(() => setLast(null), 2000) }
    globalThis.addEventListener(COPIED, show)
    return () => { clearTimeout(timer); globalThis.removeEventListener(COPIED, show) }
  }, [])
  return (
    <div className="copy-status" role="status">
      {last && <span className="copy-status__text">
        {last.ok && HEX.test(last.text) && <span className="copy-status__dot" style={{ background: last.text }} aria-hidden="true" />}
        {last.ok ? `Copied ${last.text}` : `This browser did not allow copying. The value is ${last.text}`}
      </span>}
    </div>
  )
}

// --- On this page --------------------------------------------------------------------------------

/**
 * Links to the parts of a long page, kept under the masthead: `items` are `{ id, label }`, each id
 * an element on the page. The part being read is marked. Fewer than three parts need no list.
 */
export const PageNav = ({ items }) => {
  const row = useRef(null)
  const [current, setCurrent] = useState(null)
  const ids = items.map((item) => item.id).join(' ')
  useEffect(() => {
    const parts = () => ids.split(' ').map((id) => document.getElementById(id)).filter(Boolean)
    let frame = 0
    const read = () => {
      frame = 0
      const line = (row.current?.getBoundingClientRect().bottom ?? 0) + 40
      const end = globalThis.innerHeight + globalThis.scrollY >= document.documentElement.scrollHeight - 2
      const all = parts()
      const at = end && globalThis.scrollY > 0 ? all.at(-1) : all.filter((part) => part.getBoundingClientRect().top <= line).at(-1) ?? all[0]
      setCurrent(at?.id ?? null)
    }
    const queue = () => { if (!frame) frame = requestAnimationFrame(read) }
    read()
    globalThis.addEventListener('scroll', queue, { passive: true })
    globalThis.addEventListener('resize', queue)
    return () => { cancelAnimationFrame(frame); globalThis.removeEventListener('scroll', queue); globalThis.removeEventListener('resize', queue) }
  }, [ids])
  // Keep the marked link in the strip's view without moving the page.
  useEffect(() => {
    const strip = row.current?.firstElementChild
    const link = strip?.querySelector('[aria-current]')
    if (link) strip.scrollTo({ left: link.offsetLeft - (strip.clientWidth - link.offsetWidth) / 2 })
  }, [current])
  if (items.length < 3) return null
  const jump = (event, id) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    const part = document.getElementById(id)
    if (!part) return
    // The address keeps only the brand and the section, so a jump leaves no fragment in it.
    event.preventDefault()
    part.scrollIntoView({ block: 'start' })
    part.setAttribute('tabindex', '-1')
    part.focus({ preventScroll: true })
  }
  return (
    <nav ref={row} className="page-nav" aria-label="On this page">
      <div className="page-nav__strip">
        {items.map(({ id, label }) => <a key={id} href={`#${id}`} aria-current={current === id ? 'true' : undefined} onClick={(event) => jump(event, id)}>{label}</a>)}
      </div>
    </nav>
  )
}

/**
 * A choice among a few: buttons side by side. More than four, or labels too long to sit in one
 * row on a phone, become a dropdown instead of wrapping into ragged blocks.
 */
export const Segmented = ({ label, value, options, onChange }) => {
  const items = options.map((option) => (typeof option === 'string' ? { value: option, label: option } : option))
  // One option is nothing to choose: render a marker that hides the surrounding field.
  if (items.length <= 1) return <span data-single hidden />
  if (items.length > 4 || items.reduce((length, item) => length + String(item.label).length, 0) > 32) {
    return <Select aria-label={label} value={value} options={items} onChange={onChange} />
  }
  return <SegmentedButtons label={label} value={value} options={options} onChange={onChange} />
}

const SegmentedButtons = ({ label, value, options, onChange }) => (
  <div className="segmented" role="group" aria-label={label}>
    {options.map((option) => {
      const { value: optionValue, label: optionLabel, title } = typeof option === 'string' ? { value: option, label: option } : option
      return <button key={optionValue} type="button" title={title} aria-label={optionLabel} aria-pressed={value === optionValue} onClick={() => onChange(optionValue)}>{optionLabel}</button>
    })}
  </div>
)

const PHONE = '(max-width: 760px)'
const watchPhone = (changed) => {
  const query = globalThis.matchMedia?.(PHONE)
  query?.addEventListener('change', changed)
  return () => query?.removeEventListener('change', changed)
}
/** Whether the window is as narrow as a phone's, kept up to date as it is turned or resized. */
export const usePhone = () => useSyncExternalStore(watchPhone, () => Boolean(globalThis.matchMedia?.(PHONE).matches), () => false)

/**
 * A long list, shortened on a phone: `[shown, more]`, the entries to draw and the button that shows
 * the rest, or null when nothing is left out. A wider window has all of them. `whole` turns it off
 * (a search, say, shows every match).
 */
export const useShort = (items, few, noun, { whole = false } = {}) => {
  const phone = usePhone()
  const [open, setOpen] = useState(false)
  // One hidden entry would take as much room as the button that shows it.
  if (!phone || whole || items.length <= few + 1) return [items, null]
  return [open ? items : items.slice(0, few), <button type="button" className="button button--quiet show-more" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Show fewer' : `Show all ${items.length} ${noun}`}</button>]
}

/** A part under its own heading that a phone keeps closed until asked. A wider window shows it as ever. */
export const Fold = ({ title, children }) => {
  const phone = usePhone()
  return phone ? <details className="fold"><summary>{title}</summary>{children}</details> : <div><h3>{title}</h3>{children}</div>
}

/** One colour of several, by its swatch. */
export const ColourChips = ({ label, items, value, onChange }) => (
  <div className="chips" role="group" aria-label={label}>
    {items.map((item) => <button key={item.key} type="button" className="chip" aria-pressed={item.key === value} aria-label={item.name} title={item.name} style={{ background: item.hex }} onClick={() => onChange(item.key)} />)}
  </div>
)

export const Field = ({ label, children, hint }) => (
  <label className="field">
    <span className="field__label">{label}</span>
    {children}
    {hint && <span className="field__hint">{hint}</span>}
  </label>
)

const viewBoxSize = (svg) => {
  const match = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svg)
  return match ? { width: Number(match[1]), height: Number(match[2]) } : { width: 1000, height: 1000 }
}

/**
 * Downloads one piece of artwork in a format. `make(outline)` returns the SVG; images and PDFs ask
 * for outlined text, since neither can rely on the type being installed.
 */
export const downloadArtwork = async ({ make, name, format, width, rendered }) => {
  if (format === 'svg') return download(make(false), `${name}.svg`)
  const svg = make(true)
  if (format === 'png') return download(await rasterise(svg, width ?? Math.max(1024, viewBoxSize(svg).width)), `${name}.png`)
  if (format === 'pdf') {
    const size = rendered ? physicalSize(rendered) : { ...viewBoxSize(svg), unit: 'pt' }
    if (!rendered) { size.width *= 0.75; size.height *= 0.75 }
    return download(await pdf([{ svg, ...size }], { title: name }), `${name}.pdf`)
  }
  throw new Error(`Unknown format ${format}`)
}

/** SVG / PNG / PDF buttons, with a busy state while a file is made. */
export const Downloads = ({ make, name, width, rendered, formats = ['svg', 'png', 'pdf'], labels = {} }) => {
  const [busy, setBusy] = useState(null)
  const [error, setError] = useState(null)
  const go = async (format) => {
    setBusy(format)
    setError(null)
    try { await downloadArtwork({ make, name, format, width, rendered }) } catch (problem) { setError(problem.message) } finally { setBusy(null) }
  }
  return (
    <div className="downloads">
      {formats.map((format) => (
        <button key={format} type="button" className="button button--quiet" disabled={Boolean(busy)} onClick={() => go(format)}>
          <span className="downloads__arrow" aria-hidden="true">{busy === format ? '…' : '↓'}</span> {labels[format] ?? format.toUpperCase()}
        </button>
      ))}
      {error && <span className="downloads__error" role="alert">{error}</span>}
    </div>
  )
}

/** A value kept in localStorage under `key`. */
export const useStored = (key, initial) => {
  const [value, setValue] = useState(() => {
    try { const stored = localStorage.getItem(key); return stored == null ? initial : JSON.parse(stored) } catch { return initial }
  })
  useEffect(() => { try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* not persisted */ } }, [key, value])
  return [value, setValue]
}


export { Select }
