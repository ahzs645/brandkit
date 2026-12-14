import { GuideTitle } from './GuideTitle.jsx'
import { useEffect, useRef, useState } from 'react'
import { MenuButton } from '../../ui/MenuButton.jsx'
import { Select } from '../../ui/Select.jsx'
import { GUIDE_LAYOUT_PRESETS } from '../../engine/guide-templates.js'

const icons = {
  previous: 'm15 6-6 6 6 6',
  next: 'm9 6 6 6-6 6',
  download: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  adaptive: 'M5 3h9l5 5v13H5zM14 3v6h5M9 13h6M9 17h4',
  authored: 'M3 4h18v16H3zM3 9h18M10 9v11',
  manual: 'M12 6Q8 3 2 5v15q6-2 10 1 4-3 10-1V5q-6-2-10 1v15',
  thumbnails: 'M3 4h18v16H3zM10 4v16M6 8h1m-1 4h1m-1 4h1',
  check: 'm5 12 4 4 10-10',
  down: 'm6 9 6 6 6-6',
  zoom: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0zm-2 5 6 6'
}
const Icon = ({ name }) => <svg className="gb-icon" width="18" height="18" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8"><path d={icons[name]} /></svg>

export const guideModes = [
  { id: 'adaptive', title: 'Document', description: 'Create a guide with editable text and tables' },
  { id: 'authored', title: 'Original layout', description: 'Edit fields in the original brand guide' },
  { id: 'manual', title: 'Manual pages', description: 'Edit pages from the historical manuals' }
]
const formats = [
  ['pdf', 'PDF', 'Ready to print or share'],
  ['docx', 'Word', 'Editable text and tables'],
  ['pptx', 'PowerPoint', 'Editable slides'],
  ['html', 'Print HTML', 'Open and print in a browser'],
  ['svg', 'SVG pages', 'Individual vector illustrations']
]

export const BuilderHeader = ({ mode, chooseMode, onClose, task, disabled, onExport }) => {
  const adaptive = mode === 'adaptive'
  const items = formats.filter(([id]) => !adaptive || id !== 'svg').map(([id, label, hint]) => ({
    label, hint: !adaptive && ['docx', 'pptx'].includes(id) ? 'Fixed page artwork' : hint,
    onSelect: () => onExport(id)
  }))
  return <>
    <header className="gb-header">
      <GuideTitle onClose={onClose}>Guide builder</GuideTitle>
      <nav className="gb-mode-picker segmented" aria-label="Guide format">{guideModes.map(entry =>
        <button key={entry.id} type="button" aria-pressed={mode === entry.id} title={entry.description} onClick={() => chooseMode(entry.id)}>
          <Icon name={entry.id} />{entry.title}
        </button>
      )}</nav>
      <MenuButton className="button" aria-label="Export" label={<><Icon name="download" />Export</>} items={items} disabled={Boolean(task?.busy || disabled || !onExport)} />
    </header>
    {task?.busy && <p role="status" className="gb-notice">{task.busy}…</p>}
    {task?.error && <p role="alert" className="gb-error">{task.error}</p>}
    {task?.message && <span role="status" className="visually-hidden">{task.message}</span>}
  </>
}

export const Settings = ({ title, busy, save, load, template, reset }) => <div className="gb-settings">
  <h3>{title}</h3>
  <MenuButton label="Settings" align="start" disabled={Boolean(busy)} className="button button--quiet button--small" items={[
    { label: 'Save settings', hint: 'Download a JSON file to use again', disabled: !save, onSelect: save },
    template && { label: 'Save template', hint: 'Include the page artwork and edits', disabled: !template.save, onSelect: template.save },
    { label: template ? 'Load template or settings' : 'Load settings', onSelect: load },
    reset && { label: reset.label, onSelect: reset.run }
  ]} />
</div>

// Small diagrams of the three layouts, drawn with the interface's own ink.
const LayoutMark = ({ id }) => <svg aria-hidden="true" width="36" height="44" viewBox="0 0 36 44" fill="currentColor">
  <rect x="2" y="1" width="32" height="42" rx="2" fill="var(--segment, white)" stroke="currentColor" strokeOpacity=".4" />
  {id === 'handbook' ? <>
    <circle cx="10" cy="9" r="3" />
    <path d="M7 17h21v3H7zm0 5h15v3H7z" />
    <path opacity=".45" d="M7 29h12v1H7zm0 8h22v1H7z" />
  </> : id === 'standards' ? <>
    <path d="M7 7h18v3H7z" />
    {[15, 21, 27, 33].map(y => <g key={y} transform={'translate(7 ' + y + ')'}><path d="M0 0h2v2H0zm19 0h2v2h-2z" /><path opacity=".45" d="M4 0h13v2H4z" /></g>)}
  </> : <>
    <path d="M7 7h16v3H7zm0 7h6v6H7z" />
    <path opacity=".55" d="M15 14h6v6h-6zm8 0h6v6h-6zM7 24h21v2H7zm0 5h21v2H7zm0 5h12v2H7z" />
  </>}
</svg>

export const LayoutPicker = ({ value, onChange }) => <fieldset aria-label="Layout" className="gb-presets">
  <div>{GUIDE_LAYOUT_PRESETS.map(preset =>
    <label key={preset.id} className={value === preset.id ? 'is-selected' : ''} title={preset.description}>
      <input type="radio" name="guide-preset" aria-label={preset.label} value={preset.id} checked={value === preset.id} onChange={() => onChange(preset.id)} />
      <LayoutMark id={preset.id} />
      {preset.id === 'standards' ? 'Standards' : preset.label}
      {value === preset.id && <Icon name="check" />}
    </label>
  )}</div>
  <p className="gb-muted">{GUIDE_LAYOUT_PRESETS.find(preset => preset.id === value)?.description}</p>
</fieldset>

export const SelectPages = ({ entries, values, onChange, label = 'Pages to export' }) => {
  const toggle = id => {
    const next = new Set(values)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    onChange(entries.filter(entry => next.has(entry.id)).map(entry => entry.id))
  }
  return <details className="gb-checklist">
    <summary>{label}<span>{values.length} of {entries.length}</span><Icon name="down" /></summary>
    <div className="gb-small-actions">
      <button className="link" type="button" onClick={() => onChange(entries.map(entry => entry.id))}>Select all</button>
      <button className="link" type="button" onClick={() => onChange([])}>Clear</button>
    </div>
    {entries.map(entry => <label key={entry.id}>
      <input type="checkbox" checked={values.includes(entry.id)} onChange={() => toggle(entry.id)} />
      <span>{entry.label ?? entry.title ?? entry.id}</span>
    </label>)}
  </details>
}

const zoomOptions = [
  { value: 'fit', label: 'Fit page' }, { value: 'width', label: 'Fit width' },
  ...[100, 125, 150, 200].map(value => ({ value, label: value + '%' }))
]
const comparisons = [
  { value: 'edited', label: 'Edited' }, { value: 'source', label: 'Original' },
  { value: 'overlay', label: 'Overlay' }, { value: 'difference', label: 'Difference' }
]

// A single viewport for the live document and the two vector editors. Fit is
// measured from the available space, so a landscape sheet fits just as well.
const Sheet = ({ size, draw, zoom, svg, title }) => {
  const host = useRef(null)
  const [room, setRoom] = useState(null)
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setRoom(entry.contentRect))
    observer.observe(host.current)
    return () => observer.disconnect()
  }, [])
  const width = zoom === 'fit' ? Math.min(room?.width, room?.height * size.widthPt / size.heightPt)
    : zoom === 'width' ? room?.width : size.widthPt * 96 / 72 * zoom / 100
  return <div ref={host} className="gb-paper" tabIndex={0} aria-label="Page preview" role="region">
    {width > 0 && (draw ? draw(width) : <img style={{ width }} src={'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)} alt={title} />)}
  </div>
}

const Thumbnails = ({ pages, index, onChange, draw }) => {
  const list = useRef(null)
  useEffect(() => {
    const box = list.current
    const active = box.children[index]
    if (!active) return
    const offset = active.offsetTop - box.scrollTop
    if (offset < 0 || offset + active.offsetHeight > box.clientHeight) box.scrollTop += offset - 12
  }, [index])
  return <nav className="gb-thumbs" aria-label="Page thumbnails" ref={list}>{pages.map((page, i) =>
    <button type="button" key={i} aria-current={i === index ? 'page' : undefined} aria-label={'Go to page ' + (i + 1)} onClick={() => onChange(i)}>
      <span aria-hidden="true">{draw(i, 68)}</span>{i + 1}
    </button>
  )}</nav>
}

export const PagePreview = ({ pages, index, onChange, draw, svg, size, comparison, compare, canCompare = true }) => {
  const [zoom, setZoom] = useState('fit')
  const [thumbs, setThumbs] = useState(true)
  const page = pages[index]
  const options = pages.map((item, i) => ({ value: i, label: item.title ? (item.code ? item.code + ' · ' : '') + item.title : 'Page ' + (i + 1) }))
  const step = (by, label, icon) => <button className="gb-icon-button" type="button" aria-label={label} title={label} disabled={!pages[index + by]} onClick={() => onChange(index + by)}><Icon name={icon} /></button>
  return <div className="gb-reader">
    <div className="gb-toolbar">
      {draw && <button type="button" className="gb-icon-button gb-show-thumbs" aria-pressed={thumbs} aria-label="Page thumbnails" title="Page thumbnails" onClick={() => setThumbs(!thumbs)}><Icon name="thumbnails" /></button>}
      <div className="gb-pagination">
        {step(-1, 'Previous page', 'previous')}
        <Select aria-label="Preview page" value={index} onChange={onChange} options={options}
          trigger={<><span className="select__value">{draw ? 'Page ' + (index + 1) + ' of ' + pages.length : options[index].label}</span><span className="select__caret" /></>} />
        {step(1, 'Next page', 'next')}
      </div>
      {compare && <Select aria-label="Compare pages" value={comparison} onChange={compare} options={comparisons.map(option => ({ ...option, disabled: !canCompare && option.value !== 'edited' }))} />}
      <Select value={zoom} aria-label="Zoom" options={zoomOptions} onChange={setZoom}
        trigger={<><Icon name="zoom" />{zoomOptions.find(option => option.value === zoom).label}<span className="select__caret" /></>} />
    </div>
    <div className={draw ? 'gb-stage pdf-pages__list' : 'gb-stage'} data-pages={pages.length}>
      {draw && thumbs && <Thumbnails pages={pages} index={index} onChange={onChange} draw={draw} />}
      {(draw || svg) && <Sheet key={page.id ?? index} size={size ?? page} draw={draw && (width => draw(index, width))} zoom={zoom} svg={svg} title={page.title + ' · ' + comparison} />}
    </div>
  </div>
}

export const DocumentPreview = ({ pages, draw }) => {
  const [index, setIndex] = useState(0)
  const current = Math.min(index, pages.length - 1)
  useEffect(() => { if (current !== index) setIndex(current) }, [current, index])
  return pages.length ? <PagePreview pages={pages} index={current} onChange={setIndex} draw={draw} /> : null
}
