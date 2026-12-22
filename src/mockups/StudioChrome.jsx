import { useEffect, useRef, useState } from 'react'

// Pieces the mockup tabs (Devices, Vehicles, Clothing) share, so they look and work alike:
// the task tabs above an inspector and a row of colour swatches. Styles: mockup-studio.css.

const mastheadHeight = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--masthead-h')) || 0

const PEEK = 132
/**
 * The stage, which on a phone is above the settings rather than beside them. Once its task tabs
 * have reached the top of the page, a small copy-in-place of the stage stays under them, so a colour
 * or a position can be seen as it is chosen. The stage itself is scaled down, never resized: a 3D
 * scene keeps its camera. Pressing it returns to the full stage.
 */
export const StagePeek = ({ children }) => {
  const slot = useRef(null)
  const stage = useRef(null)
  const [peek, setPeek] = useState(null)
  useEffect(() => {
    const phone = matchMedia('(max-width: 760px)')
    let frame = 0
    const check = () => {
      frame = 0
      const root = slot.current?.closest('.mockup')
      const tabs = root?.querySelector('.mockup__tabs')
      if (!tabs) return
      const top = mastheadHeight()
      const at = tabs.getBoundingClientRect()
      const away = phone.matches && at.top <= top + 1 && slot.current.getBoundingClientRect().bottom < at.bottom
      setPeek((now) => {
        if (!away) return null
        if (now && now.viewport === innerWidth) return now
        const width = now ? now.width : slot.current.clientWidth
        const height = now ? now.height : slot.current.clientHeight
        const scale = Math.min(PEEK / height, (at.width - 24) / width)
        return { viewport: innerWidth, width, height, scale, top: top + at.height, left: (innerWidth - width * scale) / 2 }
      })
    }
    const soon = () => { frame ||= requestAnimationFrame(check) }
    addEventListener('scroll', soon, { passive: true })
    addEventListener('resize', soon)
    return () => { cancelAnimationFrame(frame); removeEventListener('scroll', soon); removeEventListener('resize', soon) }
  }, [])
  const away = Boolean(peek)
  useEffect(() => {
    slot.current.closest('.mockup')?.toggleAttribute('data-peek', away)
    stage.current.inert = away
  }, [away])
  return <div ref={slot} className="mockup__slot" style={peek ? { height: peek.height } : undefined}>
    <div ref={stage} className="mockup__peek-stage" style={peek ? { position: 'fixed', zIndex: 5, top: peek.top, left: peek.left, width: peek.width, height: peek.height, transform: `scale(${peek.scale})`, transformOrigin: '0 0' } : undefined}>{children}</div>
    {peek && <button type="button" className="mockup__peek" style={{ top: peek.top, height: PEEK }} aria-label="Back to the full preview"
      onClick={() => slot.current.closest('.mockup__stage-panel')?.scrollIntoView({ block: 'start' })} />}
  </div>
}

/**
 * Task tabs (Product, Configure, Artwork, Review…): a tablist with arrow-key, Home and End
 * movement. Each tab controls the panel `${idPrefix}-panel-${id}`; give that panel
 * `role="tabpanel"` and `aria-labelledby={`${idPrefix}-tab-${id}`}`.
 */
export const StudioTabs = ({ label, idPrefix, tabs, value, onChange: choose }) => {
  const ids = tabs.map((tab) => tab.id)
  const list = useRef(null)
  // Where the tabs stay at the top of the page, another tab opens at its start rather than as far
  // down as the last one had been scrolled.
  const onChange = (id) => {
    choose(id)
    const box = list.current?.parentElement?.getBoundingClientRect()
    if (box && matchMedia('(max-width: 1000px)').matches && box.top < mastheadHeight()) globalThis.scrollBy({ top: box.top - mastheadHeight(), behavior: 'instant' })
  }
  const key = (event, id) => {
    const index = ids.indexOf(id)
    const next = { ArrowRight: ids[(index + 1) % ids.length], ArrowLeft: ids[(index + ids.length - 1) % ids.length], Home: ids[0], End: ids.at(-1) }[event.key]
    if (!next) return
    event.preventDefault()
    onChange(next)
    document.getElementById(`${idPrefix}-tab-${next}`)?.focus()
  }
  return <div ref={list} className="mockup__tabs" role="tablist" aria-label={label} style={{ '--tabs': tabs.length }}>
    {tabs.map((tab) => <button key={tab.id} type="button" role="tab" id={`${idPrefix}-tab-${tab.id}`} aria-controls={`${idPrefix}-panel-${tab.id}`}
      aria-selected={value === tab.id} tabIndex={value === tab.id ? 0 : -1} onKeyDown={(event) => key(event, tab.id)} onClick={() => onChange(tab.id)}>
      {tab.label}{Boolean(tab.count) && <span className="mockup__count">{tab.count}</span>}
    </button>)}
  </div>
}

/**
 * A row of colour swatches. `none` adds a transparent swatch first; `custom` (default true) adds
 * a picker for any other colour. `onLive`/`onCommit` let a caller preview while the picker is
 * dragged and record one undo step when it is let go; without them the picker calls `onPick`.
 */
export const Swatches = ({ label, colours, value, onPick, onLive, onCommit, none = false, custom = true }) => (
  <div className="mockup__swatches" role="group" aria-label={label}>
    {none && <button type="button" className="mockup__swatch mockup__swatch--none" aria-label="Transparent" title="Transparent" aria-pressed={value == null} onClick={() => onPick(null)} />}
    {colours.map(([hex, name]) => <button key={`${hex}-${name}`} type="button" className="mockup__swatch" style={{ '--swatch': hex }} aria-label={name} title={name} aria-pressed={value === hex} onClick={() => onPick(hex)} />)}
    {custom && <label className="mockup__swatch mockup__swatch--custom" title="Another colour">
      <input type="color" aria-label={`${label}: another colour`} value={value ?? '#ffffff'} onChange={(event) => (onLive ?? onPick)(event.target.value)} onBlur={onCommit} />
    </label>}
  </div>
)

// The bundled example thumbnails are captured from the three working studios.
// Packs need no preview files and can describe their own designs in plain JSON.
const previews = import.meta.glob('./examples/*/*.webp', { eager: true, import: 'default' })
export const designPreview = (brand, kind, item) => {
  if (brand.revision) return null
  if (item.project && typeof item.preview === 'string' && /^data:image\/(?:webp|png|jpeg);base64,/.test(item.preview)) return item.preview
  return previews[`./examples/${brand.id}/${kind}-${item.id}.webp`]
}

export const DesignLibrary = ({ brand, kind, designs, examples, value, disabled, onChoose, title }) => {
  const items = designs.length ? designs : examples
  if (!items.length) return null
  return <section className="mockup__library">
    <div className="mockup__heading">
      <h2>{title ?? (designs.length ? kind === 'devices' ? 'Brand mockups' : 'Brand designs' : 'Example layouts')}</h2>
      <span className="field__hint">{items.length} {items.length === 1 ? 'design' : 'designs'}</span>
    </div>
    <p className="field__hint">{kind === 'devices'
      ? 'Choosing a layout replaces the current screens. Save mockup keeps an editable JSON copy.'
      : 'Choose a complete design to replace the current mockup. Undo restores your previous work.'}</p>
    <div className="mockup__designs">
      {items.map((item) => {
        const preview = designs.length ? designPreview(brand, kind, item) : item.preview
        return <button key={item.id} type="button" className="mockup__design" disabled={disabled} data-design={item.id}
          aria-pressed={value === item.id} onClick={(event) => {
            onChoose(item)
            // On a phone the small stage under the tabs already shows it (StagePeek).
            if (event.detail && !event.currentTarget.closest('[data-peek]') && window.matchMedia('(max-width: 1000px)').matches) {
              event.currentTarget.closest('.mockup')?.querySelector('.mockup__stage-panel')?.scrollIntoView({ block: 'nearest' })
            }
          }}>
          {preview ? <img src={preview} alt="" /> : null}
          <strong>{item.label ?? item.id}</strong>
          {item.description && <span>{item.description}</span>}
        </button>
      })}
    </div>
  </section>
}

// Keep the handoff fields and the distinction between retained and visible
// artwork consistent even though the two editors store placement differently.
export const ReviewSummary = ({ details, layers, unplaced, onArtwork }) => {
  const placed = layers.filter((layer) => !unplaced.includes(layer) && layer.artwork?.kind !== 'none')
  const visible = placed.filter((layer) => layer.visible).length
  const hidden = placed.length - visible
  return <>
    <dl className="mockup__spec">
      {details.filter(([, value]) => value).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      <div><dt>Artwork</dt><dd>{visible} visible{hidden > 0 && ` · ${hidden} hidden`}</dd></div>
    </dl>
    {unplaced.length > 0 && <div className="mockup__warning">
      <strong>{unplaced.length} unplaced</strong>
      <p>These layers stay in the JSON but won’t appear on the model. {unplaced.map((layer) => layer.name).join(', ')}</p>
      <button type="button" className="button button--quiet" onClick={onArtwork}>Review unplaced artwork</button>
    </div>}
    <p className="field__hint">Save mockup downloads editable JSON. Export PNG captures the current view.</p>
  </>
}
