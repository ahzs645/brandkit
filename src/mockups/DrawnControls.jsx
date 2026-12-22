import { useState } from 'react'
import { Select } from '../ui/Select.jsx'
import { Field, Segmented } from '../app/ui.jsx'
import { DRAWN_LABELS, DRAWN_PATTERNS, DRAWN_SHAPES, TEXT_LIMIT, combineDrawings, combines, drawnArtwork, holdRatio, newDrawing, recombined, separateDrawing } from './drawn-artwork.js'
import { COMBINE } from './path-combine.js'
import { Swatches } from './StudioChrome.jsx'

const ICONS = {
  logo: 'M2.5 3.5h13v11h-13zM2.5 12l3.6-3.6 3 3 2.4-2.4 4 4M11.7 6.6h.1',
  text: 'M3 5V3h12v2M9 3v12M6.5 15h5',
  shape: 'M2.5 6.5h8v8h-8zM8 4.6A4 4 0 1 1 13 10',
  pattern: 'M2.5 2.5h13v13h-13zM2.5 9 9 2.5M2.5 15.5l13-13M9 15.5 15.5 9',
  combined: 'M2.5 2.5h8v5h5v8h-8v-5h-5z',
  traced: 'M3 14.5C5 6 9 12 10 8s3-5 5-4.5M1.5 13h3v3h-3zM13.5 2h3v3h-3z',
  picture: 'M2.5 3.5h13v11h-13zM2.5 12l3.6-3.6 3 3 2.4-2.4 4 4M11.7 6.6h.1',
  join: 'M2.5 2.5h8v5h5v8h-8v-5h-5z',
  cut: 'M10.5 7.5v-5h-8v8h5v-3zM10.5 7.5h5v8h-8v-5',
  overlap: 'M7.5 7.5h3v3h-3zM7.5 10.5h-5v-8h8v5M10.5 7.5h5v8h-8v-5',
  knock: 'M10.5 7.5v-5h-8v8h5v-3zM7.5 10.5v5h8v-8h-5v3z'
}
/** The part of each sign that is filled: what is left. */
const FILLED = { join: ICONS.join, cut: 'M10.5 7.5v-5h-8v8h5v-3z', overlap: 'M7.5 7.5h3v3h-3z', knock: ICONS.knock }
export const DrawnIcon = ({ type }) => <svg aria-hidden="true" width="17" height="17" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round">{FILLED[type] && <path d={FILLED[type]} fill="currentColor" stroke="none" opacity=".35" />}<path d={ICONS[type]} /></svg>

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
  if (next.type === 'combined') {
    const made = recombined(drawing, next, placement, context)
    return made && { drawing: next, ...made }
  }
  const [was, is] = [drawing, next].map((item) => drawnArtwork(item, context))
  const longer = next.type === 'text' ? is.width / was.width : 1
  const width = placement.width * longer, turn = placement.rotation * Math.PI / 180
  const moved = (width - placement.width) / 2 * { left: 1, centre: 0, right: -1 }[next.align ?? 'centre']
  return { drawing: next, placement: { ...placement, width, u: placement.u + Math.cos(turn) * moved, v: placement.v + Math.sin(turn) * moved }, aspect: is.width / is.height }
}

/** Buttons that add artwork of each kind to the panel in hand. */
export const DrawButtons = ({ disabled, onDraw, onPicture }) => <div className="drawn-add" role="group" aria-label="Draw new artwork">
  {Object.entries(DRAWN_LABELS).map(([type, label]) => <button key={type} type="button" className="button button--quiet" disabled={disabled} onClick={() => onDraw(type)}><DrawnIcon type={type} />{label}</button>)}
  {onPicture && <button type="button" className="button button--quiet" disabled={disabled} title="Turn a picture of a logo into outlines" onClick={onPicture}><DrawnIcon type="picture" />Picture</button>}
</div>

const Slider = ({ label, value, min, max, step = 0.01, shown, disabled, onLive, onCommit }) => <label className="field">
  <span className="field__label vehicles__value"><span>{label}</span><output>{shown}</output></span>
  <input type="range" aria-label={label} aria-valuetext={shown} min={min} max={max} step={step} value={value} disabled={disabled} onChange={(event) => onLive(Number(event.target.value))} onPointerUp={onCommit} onKeyUp={onCommit} onBlur={onCommit} />
</label>
const percent = (value) => `${Math.round(value * 100)}%`

/**
 * Joining the chosen drawing to another on its panel, or cutting one from the other. `others` are
 * `[{ id, name, drawing, placement }]`; `exchange(ids, items, message)` puts the result in their place.
 */
export const CombineControls = ({ layer, others, context, disabled, exchange, onError }) => {
  const [withId, setWith] = useState(null)
  const partners = others.filter((other) => combines(other.drawing, context))
  if (layer.drawing.type === 'combined') return <button type="button" className="button button--quiet mockup__wide" disabled={disabled}
    onClick={() => exchange([layer.id], separateDrawing(layer.drawing, layer.placement, context), 'Separated into its parts again.')}>Separate into {layer.drawing.parts.length} parts</button>
  if (!partners.length || !combines(layer.drawing, context)) return null
  const other = partners.find(({ id }) => id === withId) ?? partners.at(-1)
  const combine = (op) => {
    try {
      const made = combineDrawings(op, [layer, other], context)
      if (!made) { onError(op === 'overlap' ? 'These two do not overlap. Move one over the other first.' : 'Nothing would be left of this shape.'); return }
      exchange([layer.id, other.id], [made], { join: `${other.name} joined to ${layer.name}.`, cut: `${other.name} cut out of ${layer.name}.`, overlap: 'Only the overlap is left.', knock: 'The overlap is left out.' }[op])
    } catch (error) { onError(error.message) }
  }
  return <div className="drawn-combine" role="group" aria-label="Combine shapes">
    {partners.length > 1 ? <Field label="Combine with"><Select aria-label="Combine with" value={other.id} disabled={disabled} options={partners.map(({ id, name }) => ({ value: id, label: name }))} onChange={setWith} /></Field>
      : <span className="field__label">Combine with {other.name}</span>}
    <div className="drawn-combine__ways">{Object.entries(COMBINE).map(([op, { label }]) => <button key={op} type="button" className="button button--quiet" disabled={disabled} onClick={() => combine(op)}
      title={{ join: `One shape from ${layer.name} and ${other.name}`, cut: `Cut ${other.name} out of ${layer.name}`, overlap: 'Keep only where they overlap', knock: 'Keep both, without where they overlap' }[op]}><DrawnIcon type={op} />{label}</button>)}</div>
  </div>
}

/** Each colour of a traced picture, one at a time. */
const PictureColours = ({ drawing, colours, disabled, change, commit }) => {
  const [chosen, setChosen] = useState(0)
  const at = Math.min(chosen, drawing.shapes.length - 1)
  const paint = (fill, options) => change({ shapes: drawing.shapes.map((shape, i) => (i === at ? { ...shape, fill } : shape)) }, options)
  return <>
    {drawing.shapes.length > 1 && <><span className="field__label">Colours in the picture</span>
      <div className="mockup__swatches" role="group" aria-label="Colours in the picture">{drawing.shapes.map((shape, i) => <button key={i} type="button" className="mockup__swatch" style={{ '--swatch': shape.fill }} aria-label={`Colour ${i + 1}, ${shape.fill.toUpperCase()}`} aria-pressed={i === at} disabled={disabled} onClick={() => setChosen(i)} />)}</div></>}
    <span className="field__label">{drawing.shapes.length > 1 ? 'Change it to' : 'Colour'} <code>{drawing.shapes[at].fill.toUpperCase()}</code></span>
    <Swatches label="Picture colour" colours={colours} value={drawing.shapes[at].fill} onPick={(fill) => paint(fill)} onLive={(fill) => paint(fill, { live: true })} onCommit={commit} />
  </>
}

/** The settings of drawn artwork. `change(changes, { live })` is kept by `commit()`. */
export const DrawnControls = ({ children, drawing, brand, fonts, patterns = [], colours, disabled, change, commit }) => {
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
    {drawing.type === 'combined' && <Field label="Combined by"><Select value={drawing.op} aria-label="Combined by" disabled={disabled} options={Object.entries(COMBINE).map(([value, { label }]) => ({ value, label }))} onChange={(op) => change({ op })} /></Field>}
    {drawing.type === 'traced' && <PictureColours drawing={drawing} colours={colours} disabled={disabled} change={change} commit={commit} />}
    {!ownPattern && drawing.type !== 'traced' && <><span className="field__label">Colour <code>{drawing.fill?.toUpperCase() ?? 'As in the picture'}</code></span>
      <Swatches label="Drawing colour" colours={colours} value={drawing.fill} onPick={(fill) => change({ fill })} onLive={(fill) => change({ fill }, { live: true })} onCommit={commit} /></>}
    {drawing.type === 'pattern' && !ownPattern && <><span className="field__label">Behind it</span>
      <Swatches label="Colour behind the pattern" none colours={colours} value={drawing.ground} onPick={(ground) => change({ ground })} onLive={(ground) => change({ ground }, { live: true })} onCommit={commit} /></>}
    {children}
  </div>
}
