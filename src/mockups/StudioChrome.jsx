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
