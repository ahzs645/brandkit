import { useEffect, useMemo, useRef, useState } from 'react'
import { Select } from '../ui/Select.jsx'
import { Downloads, Field, Segmented } from '../app/ui.jsx'
import { brandColours } from './vehicle-artwork.js'
import { drawnArtwork } from './drawn-artwork.js'
import { TRACE_DETAIL, tracePicture } from './trace.js'
import './trace-picture.css'

export const PICTURE_TYPES = 'image/png,image/jpeg,image/webp,image/gif'
const LARGEST = 20 * 1024 * 1024

/** The pixels of a picture file, brought to a size that traces well and quickly. */
const pixelsOf = async (file) => {
  if (!PICTURE_TYPES.split(',').includes(file.type)) throw new Error('Choose a PNG, JPEG, WebP or GIF picture.')
  if (file.size > LARGEST) throw new Error('Choose a picture smaller than 20 MB.')
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode().catch(() => { throw new Error('This picture could not be read.') })
    const long = Math.max(image.naturalWidth, image.naturalHeight), scale = Math.min(1200, Math.max(600, long)) / long
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
    const context = canvas.getContext('2d', { willReadFrequently: true })
    context.imageSmoothingQuality = 'high'
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    return { pixels: context.getImageData(0, 0, canvas.width, canvas.height), url: canvas.toDataURL() }
  } finally { URL.revokeObjectURL(url) }
}
const asUrl = (svg) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`

/**
 * A picture of a logo turned into outlines, beside the picture it came from. `onUse(drawing)`, when
 * there is somewhere to put it, is offered as `useLabel`; it can always be downloaded.
 */
export const TracePicture = ({ file, brand, onUse, useLabel, onClose }) => {
  const ref = useRef(null)
  const [picture, setPicture] = useState(null)
  const [error, setError] = useState('')
  const [settings, setSettings] = useState({ colours: 0, detail: 'normal', clear: true, match: false })
  const [made, setMade] = useState(null)
  const set = (changes) => setSettings((now) => ({ ...now, ...changes }))
  const name = file.name.replace(/\.[^.]+$/, '').slice(0, 60)
  const own = useMemo(() => brandColours(brand), [brand])
  useEffect(() => {
    let live = true
    ref.current.showModal()
    pixelsOf(file).then((next) => live && setPicture(next), (problem) => live && setError(problem.message))
    return () => { live = false }
  }, [])
  useEffect(() => {
    if (!picture) return
    // After the choice has been shown: a large picture takes a moment.
    const timer = setTimeout(() => {
      try { setMade(tracePicture(picture.pixels, { ...settings, match: settings.match ? own : null, name })); setError('') } catch (problem) { setMade(null); setError(problem.message) }
    }, 20)
    return () => clearTimeout(timer)
  }, [picture, settings])
  const art = useMemo(() => made && drawnArtwork(made.drawing, { brand }), [made])
  const curves = useMemo(() => made?.drawing.shapes.reduce((sum, { d }) => sum + d.match(/[LC]/g).length, 0), [made])
  return <dialog className="share-dialog trace" ref={ref} aria-labelledby="trace-title" onClose={onClose}>
    <div className="share-dialog__body">
      <div className="share-dialog__head"><h2 id="trace-title">Turn a picture into a vector</h2>
        <button type="button" className="share-dialog__close" aria-label="Close" onClick={() => ref.current.close()}>×</button></div>
      <div className="trace__pair">
        <figure><div className="trace__art">{picture && <img src={picture.url} alt="The picture as it was" />}</div><figcaption>Picture</figcaption></figure>
        <figure><div className="trace__art" aria-busy={Boolean(picture && !made && !error)}>{art && <img src={asUrl(art.svg)} alt="The outlines traced from it" />}</div><figcaption>Vector</figcaption></figure>
      </div>
      {error ? <p className="notice notice--error" role="alert">{error}</p>
        : <p className="trace__sum" role="status">{made ? <>{made.drawing.shapes.map(({ fill }) => <i key={fill} style={{ background: fill }} title={fill.toUpperCase()} />)}{made.drawing.shapes.length} {made.drawing.shapes.length === 1 ? 'colour' : 'colours'}, {curves} lines and curves</> : 'Tracing…'}</p>}
      {picture && <div className="trace__settings">
        <Segmented label="Detail" value={settings.detail} onChange={(detail) => set({ detail })} options={Object.entries(TRACE_DETAIL).map(([value, { label }]) => ({ value, label }))} />
        <Field label="Colours"><Select aria-label="Colours" value={String(settings.colours)} onChange={(colours) => set({ colours: Number(colours) })}
          options={[{ value: '0', label: 'All it has' }, ...[1, 2, 3, 4, 5, 6].map((count) => ({ value: String(count), label: count === 1 ? 'One' : String(count) }))]} /></Field>
        <label className="trace__check"><input type="checkbox" checked={settings.clear} onChange={(event) => set({ clear: event.target.checked })} />Leave out the background</label>
        {own.length > 0 && <label className="trace__check"><input type="checkbox" checked={settings.match} onChange={(event) => set({ match: event.target.checked })} />Use {brand.name}’s nearest colours</label>}
      </div>}
      <div className="trace__foot">
        {onUse && <button type="button" className="button" disabled={!made} onClick={() => { onUse(made.drawing); ref.current.close() }}>{useLabel}</button>}
        {art && <Downloads make={() => art.svg} name={`${name}-vector`} width={2048} />}
      </div>
      <p className="field__hint">Best for logos and flat drawings. If the brand has an original vector file, use that instead.</p>
    </div>
  </dialog>
}

/** A button, or anything given as `children(choose)`, that asks for a picture and opens the tracer. */
export const PictureTracer = ({ children, ...dialog }) => {
  const input = useRef(null)
  const [file, setFile] = useState(null)
  return <>
    {children(() => input.current.click())}
    <input ref={input} type="file" hidden accept={PICTURE_TYPES} aria-label="Picture to trace" onChange={(event) => { const next = event.target.files?.[0]; event.target.value = ''; if (next) setFile(next) }} />
    {file && <TracePicture key={`${file.name}-${file.lastModified}`} file={file} {...dialog} onClose={() => setFile(null)} />}
  </>
}
