// Pieces the mockup tabs (Devices, Vehicles, Clothing) share, so they look and work alike:
// the task tabs above an inspector and a row of colour swatches. Styles: mockup-studio.css.

/**
 * Task tabs (Product, Configure, Artwork, Review…): a tablist with arrow-key, Home and End
 * movement. Each tab controls the panel `${idPrefix}-panel-${id}`; give that panel
 * `role="tabpanel"` and `aria-labelledby={`${idPrefix}-tab-${id}`}`.
 */
export const StudioTabs = ({ label, idPrefix, tabs, value, onChange }) => {
  const ids = tabs.map((tab) => tab.id)
  const key = (event, id) => {
    const index = ids.indexOf(id)
    const next = { ArrowRight: ids[(index + 1) % ids.length], ArrowLeft: ids[(index + ids.length - 1) % ids.length], Home: ids[0], End: ids.at(-1) }[event.key]
    if (!next) return
    event.preventDefault()
    onChange(next)
    document.getElementById(`${idPrefix}-tab-${next}`)?.focus()
  }
  return <div className="mockup__tabs" role="tablist" aria-label={label} style={{ '--tabs': tabs.length }}>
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
            if (event.detail && window.matchMedia('(max-width: 1000px)').matches) {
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
