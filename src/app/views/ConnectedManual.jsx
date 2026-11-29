import { useMemo, useRef, useState } from 'react'
import { connectedManualDiagram, CONNECTED_MANUAL_DIAGRAMS } from '../../engine/connected-manual.js'
import { download, pdf } from '../../export/render.js'
import './connected-manual.css'

const BASE = `${import.meta.env.BASE_URL ?? '/'}manuals/bc/connected/hydro/`
const CROPS = { anatomy: [280, 630, 550, 733], letterhead: [308, 0, 612, 114], envelope: [244, 232, 603, 568], card: [239, 563, 612, 735] }
// Fixed source-page registration. These are never fitted again when a user moves an object.
const PLACEMENTS = { anatomy: { x: 292, y: 697.25, scale: 1 }, letterhead: { x: -6, y: 9, scale: 1 }, envelope: { x: 282.5, y: 261.25, scale: 1 }, card: { x: 245.6, y: 585.125, scale: 1 } }
const DEFAULT_ASSETS = Object.fromEntries(Object.keys(CROPS).map(id => [id, { src: `${BASE}source-${id}.png`, beforeSrc: `${BASE}before-${id}.png`, crop: CROPS[id], page: id === 'anatomy' ? 2 : 16, label: `Original PDF page ${id === 'anatomy' ? '2 · printed page 1' : '16 · printed page 15'}` }]))
const number = value => Number(value.toFixed(4))
const label = value => String(value).replaceAll('-', ' ').replace(/^./, s => s.toUpperCase())
const optionsOf = model => {
  const options = { values: {} }
  for (const control of model.controls ?? []) {
    if (control.coupledTo) continue
    if (control.key.startsWith('values.')) options.values[control.key.slice(7)] = control.value
    else options[control.key] = control.value
  }
  return options
}
const validateConfig = (data, brand) => {
  if (data?.schema !== 'brandkit.connected-manual@1' || !CONNECTED_MANUAL_DIAGRAMS.some(d => d.id === data.diagram)) throw new Error('Choose a connected-manual settings JSON exported by this inspector.')
  if (data.brandId && data.brandId !== brand.id) throw new Error('These settings belong to a different brand. Open that brand before loading them.')
  const input = data.options
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('The settings need an options object.')
  const options = {}
  const numeric = new Set(['logoWidthPt', 'logoXPt', 'logoBaselinePt', 'nameSizePt', 'bodySizePt', 'leadingPt', 'formNumberSizePt', 'returnSizePt', 'typeSizePt'])
  for (const [key, value] of Object.entries(input)) {
    if (numeric.has(key)) {
      if (!Number.isFinite(value) || Math.abs(value) > 10000 || (!['logoXPt', 'logoBaselinePt'].includes(key) && value <= 0)) throw new Error(`Invalid ${key} in settings.`)
      options[key] = value
    } else if (key === 'values') {
      if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).length > 64) throw new Error('Invalid text fields in settings.')
      options.values = {}
      for (const [field, text] of Object.entries(value)) {
        if (['__proto__', 'constructor', 'prototype'].includes(field) || typeof text !== 'string' || text.length > 4000) throw new Error('Invalid text field in settings.')
        options.values[field] = text
      }
    } else if (key === 'signature') {
      if (!brand.signatures?.some(s => s.id === value)) throw new Error('The saved signature is not available in this brand.')
      options.signature = value
    } else if (key === 'fontRole') {
      if (!Object.hasOwn(brand.fonts ?? {}, value)) throw new Error('The saved typeface role is not available in this brand.')
      options.fontRole = value
    } else if (key === 'showAnnotations' && typeof value === 'boolean') options[key] = value
    else throw new Error(`Unsupported settings property: ${key}`)
  }
  return { diagram: data.diagram, options }
}

const highlights = (model, selected) => {
  if (!selected) return ''
  const annotation = model.annotations.find(a => a.id === selected)
  const ids = annotation?.targetIds ?? [selected]
  return model.elements.filter(e => ids.includes(e.id) && e.bounds && e.visible !== false).map(e => {
    const b = e.bounds
    if (![b.left, b.top, b.right, b.bottom].every(Number.isFinite)) return ''
    const { left, top, right, bottom } = b
    return `<rect x="${number(left - 1)}" y="${number(top - 1)}" width="${number(right - left + 2)}" height="${number(bottom - top + 2)}" fill="#25834d" fill-opacity=".06" stroke="#25834d" stroke-width=".55" stroke-dasharray="2 1" pointer-events="none"/>`
  }).join('')
}

const registeredSvg = (diagram, asset, selected) => {
  const crop = asset?.crop ?? CROPS[diagram.model.id]
  const p = diagram.model.source.placement ?? diagram.sourcePlacement ?? PLACEMENTS[diagram.model.id]
  const placement = Array.isArray(p) ? { x: p[0], y: p[1], scale: p[2] ?? 1 } : p
  const [x, y, right, bottom] = crop
  // Tint ink only. White label knockouts stay white and therefore transparent under multiply;
  // recolouring the whole SVG with a CSS filter would turn those blanks into coloured blocks.
  const ink = diagram.contentSvg.replace(/(fill|stroke)="(?:#111111|#111|#000000|#000|black|#B3261E)"/gi, '$1="#9A2455"')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${right - x} ${bottom - y}" role="img" aria-label="Connected diagram registered to original page"><g transform="translate(${placement.x} ${placement.y}) scale(${placement.scale ?? 1})">${ink}${highlights(diagram.model, selected)}</g></svg>`
}

const connectionText = annotation => {
  if (!annotation) return ''
  const target = ref => typeof ref === 'string' ? ref : ref?.element ? `${ref.element}.${ref.edge ?? annotation.measurement?.connections?.target?.metric ?? 'bounds'}` : JSON.stringify(ref)
  const rows = []
  if (annotation.from) rows.push(`From  ${target(annotation.from)}`)
  if (annotation.to) rows.push(`To    ${target(annotation.to)}`)
  if (annotation.target) rows.push(`Target  ${target(annotation.target)}`)
  if (annotation.refs) rows.push(`Edges  ${annotation.refs.map(target).join(' = ')}`)
  const m = annotation.measurement
  if (m) {
    rows.push(`Measured  ${number(m.value)} ${m.unit}`)
    if (m.required) rows.push(`Required  ${m.required.value} ${m.required.unit}`)
    if (m.delta != null) rows.push(`Difference  ${number(m.delta)} ${m.unit}`)
    rows.push(`Status  ${m.status}`)
  }
  rows.push(`Source  ${annotation.source.page}, printed page ${annotation.source.printed}`)
  return rows.join('\n')
}

/** Shared by the app and the self-contained proof. Every edit reruns the real model. */
export const ConnectedManual = ({ brand, fonts, sourceAssets = DEFAULT_ASSETS, openManual }) => {
  const [id, setId] = useState(() => {
    const requested = new URLSearchParams(globalThis.location?.search).get('connected')
    return CONNECTED_MANUAL_DIAGRAMS.some(d => d.id === requested) ? requested : 'card'
  })
  const [settings, setSettings] = useState({})
  const [mode, setMode] = useState('connected')
  const [selected, setSelected] = useState(null)
  const [opacity, setOpacity] = useState(55)
  const [busy, setBusy] = useState(null)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const upload = useRef(null)
  const result = useMemo(() => {
    if (!fonts?.has('body')) return { loading: true }
    try { return { diagram: connectedManualDiagram({ brand, fonts }, id, settings[id] ?? {}) } }
    catch (error) { return { error: error.message } }
  }, [brand, fonts, id, settings])
  const diagram = result.diagram
  const model = diagram?.model
  const asset = sourceAssets[id]
  const layoutFailures = model?.layoutChecks?.filter(check => check.status === 'fail') ?? []
  const failures = [...(model?.measurements.filter(m => m.status === 'fail') ?? []), ...layoutFailures]
  const checked = (model?.measurements.filter(m => m.required).length ?? 0) + (model?.layoutChecks?.length ?? 0)
  const selectedAnnotation = model?.annotations.find(a => a.id === selected)
  const selectedElement = model?.elements.find(e => e.id === selected)
  const change = (key, value, target) => {
    setSettings(all => {
      const current = all[id] ?? {}
      const next = key.startsWith('values.') ? { ...current, values: { ...current.values, [key.slice(7)]: value } } : { ...current, [key]: value }
      if (key === 'logoWidthPt') delete next.typeSizePt
      if (key === 'typeSizePt') delete next.logoWidthPt
      return { ...all, [id]: next }
    })
    if (target) setSelected(target.element)
    setMessage('')
  }
  const reset = () => { setSettings(all => ({ ...all, [id]: {} })); setSelected(null); setError(''); setMessage('Restored the source-based defaults.'); }
  const pick = next => {
    setId(next); setSelected(null); setError(''); setMessage('')
    const url = new URL(location.href)
    if (url.searchParams.has('connected')) { url.searchParams.set('connected', next); history.replaceState(null, '', url) }
  }
  const run = async (name, task) => { setBusy(name); setError(''); try { await task() } catch (error) { setError(error.message) } finally { setBusy(null) } }
  const config = () => {
    const options = { ...optionsOf(model), ...settings[id], values: { ...model.values, ...settings[id]?.values } }
    if (options.typeSizePt != null) delete options.logoWidthPt
    return { schema: 'brandkit.connected-manual@1', brandId: brand.id, brandVersion: brand.version, diagram: id, options, source: model.source }
  }
  const importConfig = event => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    run('load', async () => {
      if (file.size > 1000000) throw new Error('Choose a settings JSON smaller than 1 MB.')
      const data = validateConfig(JSON.parse(await file.text()), brand)
      // Resolve immediately so invalid inputs cannot replace a working diagram.
      connectedManualDiagram({ brand, fonts }, data.diagram, data.options)
      setSettings(all => ({ ...all, [data.diagram]: data.options })); pick(data.diagram); setMessage('Loaded the settings and recomputed every connection.')
    })
  }
  const inspect = event => {
    const target = event.target.closest('[data-annotation-id], [data-element-id]')
    if (target) setSelected(target.dataset.annotationId ?? target.dataset.elementId)
  }

  if (result.loading) return <section className="connected-manual"><p className="cm-load">Loading the actual brand fonts and connected elements…</p></section>
  if (result.error) return <section className="connected-manual"><div className="cm-error">{result.error} <button type="button" className="cm-button" onClick={reset}>Reset diagram</button></div></section>
  const displaySvg = diagram.svg.replace('</svg>', `${highlights(model, selected)}</svg>`)
  return (
    <section className="connected-manual" aria-label="Connected manual inspector">
      <header className="cm-header">
        <div><div className="cm-eyebrow">{brand.name} · Graphic Standards Manual · 1983</div><h2>The manual, connected to its elements</h2><p>Edit a signature, text or type size. Its rules and measured labels update from the same objects. Select an annotation to inspect the connection.</p></div>
        <div className={`cm-status${failures.length ? ' cm-status--fail' : ''}`} role="status">{failures.length ? `${failures.length} ${failures.length === 1 ? 'check needs' : 'checks need'} attention` : checked ? `${checked} checks passed` : `${model.measurements.length} connected measurements`}</div>
      </header>
      <nav className="cm-nav" aria-label="Manual diagram">{CONNECTED_MANUAL_DIAGRAMS.map(item => <button type="button" key={item.id} aria-pressed={id === item.id} onClick={() => pick(item.id)}>{item.label}</button>)}</nav>
      <div className="cm-layout">
        <main className="cm-main">
          <div className="cm-toolbar"><div className="cm-modes" aria-label="Comparison mode">{[['connected', 'Connected'], ['source', 'Source scan'], ['overlay', 'Overlay'], ['before', 'Before']].map(([value, text]) => <button type="button" key={value} aria-pressed={mode === value} onClick={() => { setMode(value); setSelected(null) }} disabled={value !== 'connected' && !asset?.src}>{text}</button>)}</div><span className="cm-muted">Printed page {model.source.printed} · {model.source.page}</span></div>
          <div className="cm-canvas">
            <div className="cm-paper" onClick={inspect}>
              {mode === 'connected' && <div dangerouslySetInnerHTML={{ __html: displaySvg }} />}
              {mode === 'source' && <img className="cm-source" src={asset.src} alt={asset.label} />}
              {mode === 'before' && <img className="cm-source" src={asset.beforeSrc} alt="Previous reconstruction at the same PDF coordinates" />}
              {mode === 'overlay' && <><img className="cm-source" src={asset.src} alt={asset.label} /><div className="cm-overlay cm-overlay--pink" style={{ opacity: opacity / 100 }} dangerouslySetInnerHTML={{ __html: registeredSvg(diagram, asset, selected) }} /></>}
            </div>
          </div>
          {mode === 'overlay' && <label className="cm-opacity">Generated layer <input type="range" min="0" max="100" value={opacity} onChange={event => setOpacity(Number(event.target.value))} />{opacity}%</label>}
          <p className="cm-caption">{mode === 'connected' ? 'Live physical geometry. Click the artwork or a measurement. The drawing uses the supplied brand outlines and font files.' : mode === 'source' ? `${asset.label}. This is the original scanned artwork, with its printed witness lines.` : mode === 'before' ? 'Previous reconstructed SVG, rendered at the original PDF coordinates. This is the version being corrected.' : 'Black: original scan. Coloured layer: current connected drawing. Fixed page registration, uniform 1:1 scale; changing an object does not realign the overlay.'}</p>
          <div className="cm-actions">
            <button type="button" className="cm-button cm-button--primary" disabled={Boolean(busy)} onClick={() => run('pdf', async () => download(await pdf([{ svg: diagram.svg, width: diagram.width, height: diagram.height, unit: 'pt' }], { title: `${brand.name} — ${model.label}`, subject: 'Connected manual diagram; current model measurements and source provenance' }), `${brand.id}-${id}-connected.pdf`))}>{busy === 'pdf' ? 'Creating PDF…' : 'Export PDF'}</button>
            <button type="button" className="cm-button" onClick={() => download(diagram.svg, `${brand.id}-${id}-connected.svg`, 'image/svg+xml')}>Export SVG</button>
            <button type="button" className="cm-button" onClick={() => download(JSON.stringify(config(), null, 2), `${id}.options.json`, 'application/json')}>Save settings</button>
            <button type="button" className="cm-button" disabled={Boolean(busy)} onClick={() => upload.current?.click()}>Load settings</button>
            <button type="button" className="cm-button cm-button--link" onClick={() => download(JSON.stringify({ schema: 'brandkit.connected-manual-model@1', ...model }, null, 2), `${id}.model.json`, 'application/json')}>Inspect model JSON</button>
            <input ref={upload} type="file" accept=".json,application/json" onChange={importConfig} hidden />
          </div>
          {message && <p className="cm-muted" role="status">{message}</p>}{error && <p className="cm-error" role="alert">{error}</p>}
          {failures.length > 0 && <p className="cm-notice" role="status">The current edits fail {failures.length} {failures.length === 1 ? 'check' : 'checks'} for source dimensions, alignment or fit. The labels report actual measurements. Reset restores the defaults.</p>}
          {layoutFailures.map(check => <p className="cm-notice" key={check.id}><button type="button" className="cm-button cm-button--link" onClick={() => setSelected(check.elementId)}>{label(check.elementId)} extends beyond the trim</button>{Object.entries(check.overflow).filter(([, value]) => value > check.tolerance).map(([edge, value]) => `${edge}: ${number(value)} pt`).join(', ')}.</p>)}
          <details className="cm-details"><summary>What is connected in this diagram?</summary>{model.bindings.map((binding, i) => <p className="cm-muted" key={i}><strong>{binding.target.element}.{binding.target.property}</strong> follows {typeof binding.source === 'string' ? binding.source : `${binding.source.element}.${binding.source.edge}`}{binding.offset ? ` + ${binding.offset} pt` : ''}.</p>)}{!model.bindings.length && <p className="cm-muted">Signature, symbol, logotype, cap line, x-height and baseline refer to the actual master artwork and its glyph metrics.</p>}</details>
        </main>
        <aside className="cm-aside" aria-label="Element controls and connections">
          <div className="cm-controls"><h3>Edit the actual elements</h3>{model.controls.map(control => control.type === 'number' ? <label className={`cm-field${control.min != null && control.max != null ? ' cm-field--range' : ''}`} key={control.key}><span>{control.label} · {control.unit}</span>{control.min != null && control.max != null && <input aria-label={`${control.label} slider`} type="range" min={control.min} max={control.max} step={control.step ?? 1} value={control.value} onChange={event => change(control.key, Number(event.target.value), control.target)} />}<input aria-label={control.label} type="number" step={control.step ?? 1} value={number(control.value)} onChange={event => { if (event.target.value !== '' && Number.isFinite(Number(event.target.value))) change(control.key, Number(event.target.value), control.target) }} /></label> : <label className="cm-field" key={control.key}><span>{label(control.label)}</span><input aria-label={label(control.label)} type="text" value={control.value} onChange={event => change(control.key, event.target.value, control.target)} /></label>)}
            <div className="cm-actions"><button type="button" className="cm-button" onClick={reset}>Reset</button><button type="button" className="cm-button" onClick={() => { change('logoWidthPt', id === 'anatomy' ? 200 : 126, { element: 'brand-logo' }); setMode('connected'); setMessage('Signature width changed. Its annotation and aligned text were recomputed.') }}>Try a wider signature</button></div>
          </div>
          <div className="cm-inspector"><h3>Connected measurements</h3><p className="cm-muted">Select a rule to reveal its targets.</p><div className="cm-annotation-list">{model.annotations.filter(a => a.measurement || a.targetIds.length).map(annotation => <button type="button" className="cm-annotation" key={annotation.id} aria-pressed={selected === annotation.id} data-status={annotation.measurement?.status} onClick={() => setSelected(annotation.id)}><strong>{annotation.measurement?.label ?? annotation.label ?? label(annotation.id)}</strong><span>{annotation.targetIds.join(' ↔ ')}</span></button>)}</div>
            {selectedAnnotation && <pre aria-label="Selected connection">{connectionText(selectedAnnotation)}</pre>}
            {selectedElement && <><h3>{label(selectedElement.id)}</h3><pre aria-label="Selected element">{JSON.stringify({ bounds: selectedElement.bounds, metrics: selectedElement.metrics, source: selectedElement.templatePath }, null, 2)}</pre></>}
          </div>
        </aside>
      </div>
      <footer className="cm-evidence"><div><h3>Checked against the original</h3><p><strong>{model.source.document}</strong>, printed page {model.source.printed} (PDF page {model.source.pdfPage}). The supplied PDF is the comparison source.</p><p>Measurements are computed from element bounds, baselines and real font metrics. The source image stays at a fixed page position during edits.</p>{openManual && <button type="button" className="cm-button" onClick={() => openManual('hydro', model.source.page)}>Open manual page</button>}</div><div><h3>Fidelity notes</h3><ul>{model.warnings.map(warning => <li key={warning}>{warning}</li>)}</ul><p>These four diagrams are connected. Other pages in the 48-page reconstruction have not been converted in this pass.</p></div></footer>
    </section>
  )
}
