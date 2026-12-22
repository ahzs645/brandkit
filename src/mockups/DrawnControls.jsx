import { Select } from '../ui/Select.jsx'
import { Field, Segmented } from '../app/ui.jsx'
import { DRAWN_LABELS, DRAWN_PATTERNS, DRAWN_SHAPES, TEXT_LIMIT, drawnArtwork, holdRatio, newDrawing } from './drawn-artwork.js'
import { Swatches } from './StudioChrome.jsx'

const ICONS = {
  logo: 'M2.5 3.5h13v11h-13zM2.5 12l3.6-3.6 3 3 2.4-2.4 4 4M11.7 6.6h.1',
  text: 'M3 5V3h12v2M9 3v12M6.5 15h5',
  shape: 'M2.5 6.5h8v8h-8zM8 4.6A4 4 0 1 1 13 10',
  pattern: 'M2.5 2.5h13v13h-13zM2.5 9 9 2.5M2.5 15.5l13-13M9 15.5 15.5 9'
}
export const DrawnIcon = ({ type }) => <svg aria-hidden="true" width="17" height="17" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round"><path d={ICONS[type]} /></svg>

/** The choices each drawing tool offers: shapes, and patterns with the brand's own after them. */
export const drawingTools = (patterns = []) => ({
  shape: Object.entries(DRAWN_SHAPES).map(([value, label]) => ({ value, label })),
  pattern: [...Object.entries(DRAWN_PATTERNS).map(([value, label]) => ({ value, label })), ...patterns.slice(0, 3).map(({ id, label }) => ({ value: `brand:${id}`, label }))]
})

/** The drawing a tool starts with, in a colour that shows on the product. */
export const drawingFor = ({ type, choice, aspect }, fill) => newDrawing(type, {
  fill, ...(type === 'shape' && { shape: choice, ...(choice !== 'line' && aspect && { ratio: holdRatio(aspect) }) }),
  ...(type === 'pattern' && { pattern: choice, ...(aspect && { ratio: holdRatio(aspect) }) })
})

/** Where a drawing sits after a change: words keep the size of their letters and the end they are aligned to. */
export const drawingChange = (drawing, changes, placement, context) => {
  const next = { ...drawing, ...changes }
  const [was, is] = [drawing, next].map((item) => drawnArtwork(item, context))
  const longer = next.type === 'text' ? is.width / was.width : 1
  const width = placement.width * longer, turn = placement.rotation * Math.PI / 180
  const moved = (width - placement.width) / 2 * { left: 1, centre: 0, right: -1 }[next.align ?? 'centre']
  return { drawing: next, placement: { ...placement, width, u: placement.u + Math.cos(turn) * moved, v: placement.v + Math.sin(turn) * moved }, aspect: is.width / is.height }
}

/** Buttons that add artwork of each kind to the panel in hand. */
export const DrawButtons = ({ disabled, onDraw }) => <div className="drawn-add" role="group" aria-label="Draw new artwork">
  {Object.entries(DRAWN_LABELS).map(([type, label]) => <button key={type} type="button" className="button button--quiet" disabled={disabled} onClick={() => onDraw(type)}><DrawnIcon type={type} />{label}</button>)}
</div>

const Slider = ({ label, value, min, max, step = 0.01, shown, disabled, onLive, onCommit }) => <label className="field">
  <span className="field__label vehicles__value"><span>{label}</span><output>{shown}</output></span>
  <input type="range" aria-label={label} aria-valuetext={shown} min={min} max={max} step={step} value={value} disabled={disabled} onChange={(event) => onLive(Number(event.target.value))} onPointerUp={onCommit} onKeyUp={onCommit} onBlur={onCommit} />
</label>
const percent = (value) => `${Math.round(value * 100)}%`

/** The settings of drawn artwork. `change(changes, { live })` is kept by `commit()`. */
export const DrawnControls = ({ drawing, brand, fonts, patterns = [], colours, disabled, change, commit }) => {
  const slider = (key, label, min, max, step, shown = percent) => <Slider key={key} label={label} value={drawing[key]} min={min} max={max} step={step} shown={shown(drawing[key])} disabled={disabled} onLive={(value) => change({ [key]: value }, { live: true })} onCommit={commit} />
  const degrees = (value) => `${Math.round(value)}°`
  const faces = Object.entries(brand.fonts ?? {}).filter(([key, face], i, all) => fonts?.has?.(key) && i === all.findIndex(([, other]) => other.file === face.file))
  const face = brand.fonts?.[drawing.face]
  const ownPattern = drawing.type === 'pattern' && drawing.pattern.startsWith('brand:')
  return <div className="drawn-controls">
    {drawing.type === 'text' && <>
      <Field label="Text"><textarea rows={Math.min(4, drawing.text.split('\n').length)} maxLength={TEXT_LIMIT} aria-label="Text" value={drawing.text} disabled={disabled} onChange={(event) => change({ text: event.target.value }, { live: true })} onBlur={commit} /></Field>
      {faces.length > 1 && <Field label="Typeface"><Select value={faces.find(([key, item]) => key === drawing.face || item.file === face?.file)?.[0] ?? faces[0][0]} aria-label="Typeface" disabled={disabled} options={faces.map(([value, item]) => ({ value, label: item.label ?? item.family }))} onChange={(value) => change({ face: value })} /></Field>}
      {drawing.text.includes('\n') ? <Segmented label="Align" value={drawing.align} onChange={(align) => change({ align })} options={[{ value: 'left', label: 'Left' }, { value: 'centre', label: 'Centre' }, { value: 'right', label: 'Right' }]} />
        : slider('curve', 'Curve', -300, 300, 5, degrees)}
      {slider('tracking', 'Letter spacing', -0.1, 0.6, 0.01)}
    </>}
    {drawing.type === 'shape' && <>
      <Field label="Shape"><Select value={drawing.shape} aria-label="Shape" disabled={disabled} options={Object.entries(DRAWN_SHAPES).map(([value, label]) => ({ value, label }))} onChange={(shape) => change({ shape })} /></Field>
      {drawing.shape !== 'line' && <Segmented label="Fill" value={drawing.outline ? 'outline' : 'solid'} onChange={(value) => change({ outline: value === 'outline' })} options={[{ value: 'solid', label: 'Solid' }, { value: 'outline', label: 'Outline' }]} />}
      {(drawing.outline || drawing.shape === 'line') && slider('weight', 'Thickness', 0.02, 1, 0.01)}
      {drawing.shape === 'rectangle' && slider('corner', 'Corner radius', 0, 0.5, 0.01)}
      {['stripe', 'chevron'].includes(drawing.shape) && slider('slant', 'Slant', 0, 1, 0.01)}
    </>}
    {drawing.type === 'pattern' && <>
      <Field label="Pattern"><Select value={drawing.pattern} aria-label="Pattern" disabled={disabled} options={[...Object.entries(DRAWN_PATTERNS).map(([value, label]) => ({ value, label })), ...patterns.map((item) => ({ value: `brand:${item.id}`, label: item.label, group: brand.name }))]} onChange={(pattern) => change({ pattern })} /></Field>
      {ownPattern ? <p className="field__hint">Drawn as the brand sets it, in its own colours.</p> : <>
        {slider('density', drawing.pattern === 'stripes' || drawing.pattern === 'chevrons' ? 'Number of stripes' : 'Fineness', 2, 40, 1, String)}
        {slider('weight', drawing.pattern === 'grid' ? 'Line thickness' : drawing.pattern === 'dots' ? 'Dot size' : drawing.pattern === 'halftone' ? 'Strength' : 'Stripe width', 0.05, 0.95, 0.01)}
        {['stripes', 'halftone'].includes(drawing.pattern) && slider('angle', drawing.pattern === 'halftone' ? 'Fades towards' : 'Angle', -180, 180, 5, degrees)}
      </>}
    </>}
    {!ownPattern && <><span className="field__label">Colour <code>{drawing.fill.toUpperCase()}</code></span>
      <Swatches label="Drawing colour" colours={colours} value={drawing.fill} onPick={(fill) => change({ fill })} onLive={(fill) => change({ fill }, { live: true })} onCommit={commit} /></>}
    {drawing.type === 'pattern' && !ownPattern && <><span className="field__label">Behind it</span>
      <Swatches label="Colour behind the pattern" none colours={colours} value={drawing.ground} onPick={(ground) => change({ ground })} onLive={(ground) => change({ ground }, { live: true })} onCommit={commit} /></>}
  </div>
}
