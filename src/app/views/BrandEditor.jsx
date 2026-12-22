import { workspaceSections } from '../../engine/workspace-sections.js'
import { workspaceEnabled } from '../sections.js'
import { useDeferredValue, useEffect, useMemo, useState } from 'react'
import { colour, colourName, validateBrand } from '../../engine/brand.js'
import { download } from '../../export/render.js'
import { colourEntries, editableRoles, ratioLabel, rolePairs } from '../colours.js'
import { Select, SvgImage } from '../ui.jsx'
import { renderTemplate } from '../../engine/templates.js'

const OWN = '#own'

const COPY_FIELDS = [['tagline', 'Tagline'], ['svgDescription', 'Artwork description'], ['templateDescription', 'Template description']]

/**
 * The brand's first few designs in the colours as they stand, above the swatches, so a colour is
 * judged on something real. Drawn a moment behind a picker being dragged.
 */
const Sample = ({ brand, fonts }) => {
  const shown = useDeferredValue(brand)
  const designs = useMemo(() => {
    const out = []
    // One of each kind of design (a card, a letterhead, a post) rather than three cards.
    const groups = new Set()
    for (const template of shown.templates ?? []) {
      if (groups.has(template.group) || out.length === 4) continue
      groups.add(template.group)
      try { out.push({ id: template.id, label: template.label ?? template.id, svg: renderTemplate({ brand: shown, fonts, outline: Boolean(fonts) }, template).svg }) } catch { /* A definition mid-edit may not draw. */ }
    }
    return out
  }, [shown, fonts])
  if (!designs.length) return null
  return <div className="editor-sample" role="group" aria-label="These colours in use">
    {designs.map((design) => <SvgImage key={design.id} svg={design.svg} alt={design.label} />)}
  </div>
}

/** Edit the definition: the common things by form, everything else as JSON. */
export const BrandEditor = ({ setup, brand, fonts, onChange, onSave, saved, onReset, canReset }) => {
  const [text, setText] = useState(() => JSON.stringify(brand, null, 2))
  const [problems, setProblems] = useState([])
  const [parseError, setParseError] = useState(null)
  useEffect(() => { setText(JSON.stringify(brand, null, 2)); setProblems(validateBrand(brand)); setParseError(null) }, [brand])

  const apply = () => {
    let next
    try { next = JSON.parse(text) } catch (error) { setParseError(error.message); return }
    const found = validateBrand(next)
    setProblems(found)
    setParseError(null)
    if (!found.length) onChange(next)
  }
  const typed = text !== JSON.stringify(brand, null, 2)
  const roles = editableRoles(brand)
  const pairs = rolePairs(brand)
  const update = (mutate) => {
    const next = structuredClone(brand)
    mutate(next)
    onChange(next)
  }

  return (
    <div className="view editor">
      <section className="panel">
        <div className="panel__head">
          <h2>Colours</h2>
          <p className="muted">Each colour lists its roles. Choose a role to move it.</p>
        </div>
        <Sample brand={brand} fonts={fonts} />
        <div className="colour-edit">
          {colourEntries(brand).map((entry) => (
            <div key={`${entry.own ? 'role' : 'colour'}-${entry.key}`} className={`colour-edit__item${entry.own ? ' colour-edit__item--own' : ''}`}>
              <label className="colour-edit__swatch" style={{ background: entry.hex }} title={`Change ${entry.name}`}>
                <input type="color" value={entry.hex.length === 7 ? entry.hex : '#000000'} aria-label={`${entry.name} colour`}
                  onChange={(event) => update((next) => { const hex = event.target.value.toUpperCase(); if (entry.own) next.roles[entry.key] = hex; else next.colours[entry.key] = hex })} />
              </label>
              <span className="colour-edit__text">
                <strong>{entry.name}</strong>
                <code>{entry.hex}</code>
                {entry.own && <span className="colour-edit__note">its own colour</span>}
              </span>
              <span className="colour-edit__roles">
                {entry.roles.length === 0 && <span className="colour-edit__none">No role</span>}
                {entry.roles.filter((role) => roles.includes(role)).map((role) => (
                  <Select key={role} className="role-chip" trigger={<span>{role}</span>} title={`Give ${role} to another colour`} aria-label={`${role} role`}
                    value={entry.own ? OWN : entry.key} onChange={(value) => update((next) => { next.roles[role] = value === OWN ? colour(brand, role).toUpperCase() : value })}
                    options={[...Object.keys(brand.colours).map((key) => ({ value: key, label: colourName(brand, key) })), { value: OWN, label: 'Its own colour' }]} />
                ))}
              </span>
            </div>
          ))}
        </div>
        <div className="role-checks" aria-live="polite">
          <span className="field__label">Text on the brand’s grounds</span>
          {pairs.map((pair) => (
            <span key={`${pair.text}-${pair.ground}`} className={`role-check${pair.ratio < 4.5 ? ' role-check--low' : ''}`} title={`${pair.use}: ${ratioLabel(pair.ratio)}, ${pair.grade}`}>
              <span className="role-check__sample" style={{ background: pair.back, color: pair.fore }}>Aa</span>
              {pair.text} on {pair.ground} <b>{pair.grade}</b>
            </span>
          ))}
          {pairs.some((pair) => pair.ratio < 4.5) && <span className="field__hint">Below AA is fine for large display type only. The Colour tab grades every pair.</span>}
        </div>
      </section>

      <section className="panel">
        <div className="panel__head"><h2>Name and copy</h2></div>
        <div className="form-grid">
          <label className="field"><span className="field__label">Name</span><input type="text" value={brand.name} onChange={(event) => update((next) => { next.name = event.target.value })} /></label>
          <label className="field"><span className="field__label">Version</span><input type="text" value={brand.version ?? ''} onChange={(event) => update((next) => { next.version = event.target.value; next.displayVersion = event.target.value.split('-')[0] })} /></label>
          {COPY_FIELDS.map(([key, label]) => (
            <label key={key} className="field field--wide"><span className="field__label">{label}</span><input type="text" value={brand.copy?.[key] ?? ''} onChange={(event) => update((next) => { next.copy = { ...next.copy, [key]: event.target.value } })} /></label>
          ))}
        </div>
      </section>

      <section className="panel">
        <div className="panel__head">
          <h2>Sections for {brand.name}</h2>
          <p className="muted">Sections appear when this brand has content or a saved draft. Enable a tool to start from scratch. Hiding it keeps your work.</p>
        </div>
        <div className="editor-sections">
          {Object.entries(workspaceSections).map(([id, label]) => <label key={id}>
            <input type="checkbox" checked={workspaceEnabled(brand, id)} onChange={(event) => update((next) => {
              next.workspaceSections = { ...next.workspaceSections, [id]: event.target.checked }
            })} />{label}
          </label>)}
        </div>
        {brand.workspaceSections && <div className="row">
          <button type="button" className="button button--quiet" onClick={() => update((next) => { delete next.workspaceSections })}>Use automatic visibility</button>
        </div>}
      </section>

      <section className="panel setup-quick">
        <div><h2>Guides</h2><p className="muted">Connect guide pages to templates, mockups and their settings.</p></div>
        <button className="button button--quiet" type="button" onClick={setup}>Open Guides in Setup</button>
      </section>

      <section className="panel">
        <div className="panel__head">
          <h2>brand.json</h2>
          <p className="muted">The whole identity. See docs/brand-schema.md.</p>
        </div>
        <textarea className="json" spellCheck={false} value={text} onChange={(event) => setText(event.target.value)} aria-label="brand.json" />
        {parseError && <p className="error" role="alert">Not valid JSON: {parseError}</p>}
        {problems.length > 0 && <ul className="error" role="alert">{problems.map((problem) => <li key={problem}>{problem}</li>)}</ul>}
        <div className="row">
          <button type="button" className="button button--quiet" disabled={!typed} onClick={apply}>Apply</button>
          <button type="button" className="button button--quiet" onClick={() => download(`${JSON.stringify(brand, null, 2)}\n`, `${brand.id}-brand.json`)}>↓ brand.json</button>
        </div>
      </section>

      {/* The page is several screens long: its one Save stays in reach from every part of it. */}
      <div className="editor-save">
        <span role="status">{typed ? 'Apply your brand.json edits before saving.' : canReset ? 'Edited. Reloading loses changes that are not saved.' : saved ? 'Saved in this browser.' : 'No changes yet.'}</span>
        <div className="row">
          {canReset && <button type="button" className="button button--quiet" onClick={onReset}>Discard changes</button>}
          <button type="button" className="button" disabled={saved || typed} onClick={onSave}>Save in this browser</button>
        </div>
      </div>
    </div>
  )
}
