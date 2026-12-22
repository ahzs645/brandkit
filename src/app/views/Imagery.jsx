// Imagery: how the brand uses pictures, and a bench to make one. The brand's image policy and its
// do and don't lists sit beside a stage where a picture (anyone's own, read in the browser, or a
// sample drawn in the brand's colours) is cut to one of the brand's formats, given a treatment
// (pixelate, dither or duotone in brand colours) and signed with the logo in a left corner, then
// exported as a PNG. The pixel work is in src/imagery/treatments.js; nothing is uploaded.

import { useEffect, useMemo, useRef, useState } from 'react'
import { colour, colourName } from '../../engine/brand.js'
import { IMAGE_TREATMENT_LABELS, imageryOf } from '../../engine/guidelines.js'
import { download } from '../../export/render.js'
import { applyTreatment, averageColour, cornerBox, coverCrop, logoPlacement, outputSize } from '../../imagery/treatments.js'
import { sampleSvg } from '../../imagery/sample.js'
import { brandColours, svgAspect, vehicleLogos } from '../../mockups/vehicle-artwork.js'
import { logoFor } from '../../mockups/device-artwork.js'
import { Swatches } from '../../mockups/StudioChrome.jsx'
import { Select } from '../../ui/Select.jsx'
import { Field, Segmented } from '../ui.jsx'
import '../../mockups/mockup-studio.css'
import '../imagery.css'

const PREVIEW_LONG = 1200
const MAX_IMAGE = 30 * 1024 * 1024
const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp']
const LOGO_SIZES = { small: 0.07, medium: 0.1, large: 0.14 }
const DOT_SIZES = { fine: 640, medium: 320, coarse: 160 }
const storageKey = (brand) => `brandkit-imagery:${brand.id}`
const isHex = (value) => /^#[0-9a-f]{6}$/i.test(value ?? '')

const loadImage = (url) => new Promise((resolve, reject) => {
  const image = new Image()
  image.onload = () => resolve(image)
  image.onerror = () => reject(new Error('The browser could not open that image.'))
  image.src = url
})

/** An SVG as an image the size it will be drawn, so a logo stays sharp on a large export. */
const svgImage = async (svg, width, height) => {
  const sized = svg.replace(/^(<\?xml[^>]*>\s*)?<svg\b([^>]*)>/, (match, xml = '', attributes) => `${xml}<svg${attributes.replace(/\s(width|height)="[^"]*"/g, '')} width="${Math.ceil(width)}" height="${Math.ceil(height)}">`)
  const url = URL.createObjectURL(new Blob([sized], { type: 'image/svg+xml' }))
  try { return await loadImage(url) } finally { URL.revokeObjectURL(url) }
}

/**
 * The picture at `size`: cut from the source (cover fit, centred), treated, and with the logo in
 * its corner. The logo is the one chosen, or the one that reads best on the corner's average
 * colour. Returns the canvas, that colour and the logo used.
 */
const compose = async ({ image, size, treatment, settings, logos, logo }) => {
  const canvas = document.createElement('canvas')
  canvas.width = size.width
  canvas.height = size.height
  const context = canvas.getContext('2d', { willReadFrequently: true })
  const crop = coverCrop(image.naturalWidth || image.width, image.naturalHeight || image.height, size.width, size.height)
  context.imageSmoothingQuality = 'high'
  context.drawImage(image, crop.x, crop.y, crop.width, crop.height, 0, 0, size.width, size.height)
  if (treatment !== 'original') {
    const treated = applyTreatment(context.getImageData(0, 0, size.width, size.height), treatment, settings)
    context.putImageData(new ImageData(treated.data, size.width, size.height), 0, 0)
  }
  if (logo.corner === 'none' || !logos.length) return { canvas, ground: null, used: null }
  const scale = LOGO_SIZES[logo.size] ?? LOGO_SIZES.medium
  const box = cornerBox(size, { corner: logo.corner, scale })
  const [x, y] = [Math.floor(box.x), Math.floor(box.y)]
  const [w, h] = [Math.max(1, Math.min(size.width - x, Math.ceil(box.width))), Math.max(1, Math.min(size.height - y, Math.ceil(box.height)))]
  const ground = averageColour(context.getImageData(x, y, w, h))
  const used = (logo.id !== 'auto' && logos.find((entry) => entry.id === logo.id)) || logoFor(logos, ground.toLowerCase(), true)
  if (!used) return { canvas, ground, used: null }
  const svg = used.make()
  const place = logoPlacement(size, svgAspect(svg) ?? 1, { corner: logo.corner, scale })
  context.drawImage(await svgImage(svg, place.width, place.height), place.x, place.y, place.width, place.height)
  return { canvas, ground, used }
}

const readSettings = (brand) => {
  try { return JSON.parse(localStorage.getItem(storageKey(brand)) ?? 'null') ?? {} } catch { return {} }
}

export const Imagery = ({ brand, fonts }) => {
  const imagery = useMemo(() => imageryOf(brand), [brand])
  const logos = useMemo(() => { try { return vehicleLogos(brand, fonts) } catch { return [] } }, [brand, fonts])
  const swatches = useMemo(() => brandColours(brand).map((hex) => {
    const key = Object.keys(brand.colours ?? {}).find((name) => String(colour(brand, name)).toLowerCase() === hex)
    return [hex, key ? colourName(brand, key) : hex]
  }), [brand])
  const fallbackColours = useMemo(() => imagery.duotoneHex.map((hex, index) => (isHex(hex) ? hex.toLowerCase() : ['#16181c', '#ffffff'][index])), [imagery])

  const saved = useMemo(() => readSettings(brand), [brand])
  const [formatId, setFormatId] = useState(() => (imagery.formats.some((format) => format.id === saved.format) ? saved.format : imagery.formats[0].id))
  const [treatment, setTreatment] = useState(() => (imagery.treatments.includes(saved.treatment) ? saved.treatment : imagery.treatments[0]))
  const [blocks, setBlocks] = useState(() => (Number(saved.blocks) >= 12 && Number(saved.blocks) <= 160 ? Number(saved.blocks) : 48))
  const [matrix, setMatrix] = useState(() => (saved.matrix === 8 ? 8 : 4))
  const [dots, setDots] = useState(() => (DOT_SIZES[saved.dots] ? saved.dots : 'medium'))
  const [colours, setColours] = useState(() => (Array.isArray(saved.colours) && saved.colours.length === 2 && saved.colours.every(isHex) ? saved.colours : fallbackColours))
  const [logo, setLogo] = useState(() => ({ corner: ['none', 'top-left', 'bottom-left'].includes(saved.logo?.corner) ? saved.logo.corner : 'top-left', id: saved.logo?.id ?? 'auto', size: LOGO_SIZES[saved.logo?.size] ? saved.logo.size : 'medium' }))
  const [exportSize, setExportSize] = useState(() => (['own', '2400', '3840'].includes(saved.exportSize) ? saved.exportSize : '2400'))
  const [picture, setPicture] = useState(null)
  const [sample, setSample] = useState(null)
  const [result, setResult] = useState({ ground: null, used: null })
  const [message, setMessage] = useState({ text: '', error: false })
  const [over, setOver] = useState(false)
  const [busy, setBusy] = useState(false)
  const stage = useRef(null)
  const input = useRef(null)

  const format = imagery.formats.find((entry) => entry.id === formatId) ?? imagery.formats[0]
  const settings = useMemo(() => ({ blocks, matrix, dots: DOT_SIZES[dots], colours }), [blocks, matrix, dots, colours])
  const chosenLogo = logo.id === 'auto' || logos.some((entry) => entry.id === logo.id) ? logo : { ...logo, id: 'auto' }

  useEffect(() => {
    try { localStorage.setItem(storageKey(brand), JSON.stringify({ format: formatId, treatment, blocks, matrix, dots, colours, logo, exportSize })) } catch { /* settings are a convenience */ }
  }, [brand, formatId, treatment, blocks, matrix, dots, colours, logo, exportSize])

  // The sample, drawn once for the brand (again when its fonts arrive, for its pattern).
  useEffect(() => {
    let live = true
    const url = URL.createObjectURL(new Blob([sampleSvg(brand, fonts)], { type: 'image/svg+xml' }))
    // A loaded image keeps its pixels, so its address is let go as soon as it has loaded.
    loadImage(url).then((image) => { if (live) setSample(image) }, () => { if (live) setMessage({ text: 'The sample picture could not be drawn. Choose an image of your own.', error: true }) })
      .finally(() => URL.revokeObjectURL(url))
    return () => { live = false }
  }, [brand, fonts])

  const source = picture?.image ?? sample
  // The preview: drawn off screen, then copied onto the stage, so a slow logo never leaves a half-drawn frame.
  useEffect(() => {
    if (!source) return undefined
    let live = true
    const size = outputSize(format, PREVIEW_LONG)
    compose({ image: source, size, treatment, settings, logos, logo: chosenLogo }).then(({ canvas, ground, used }) => {
      if (!live || !stage.current) return
      stage.current.width = canvas.width
      stage.current.height = canvas.height
      stage.current.getContext('2d').drawImage(canvas, 0, 0)
      setResult({ ground, used })
    }, (error) => { if (live) setMessage({ text: error.message || 'This picture could not be drawn.', error: true }) })
    return () => { live = false }
  }, [source, format, treatment, settings, logos, chosenLogo.corner, chosenLogo.id, chosenLogo.size])

  const take = async (file) => {
    if (!file) return
    if (!IMAGE_TYPES.includes(file.type)) { setMessage({ text: `${file.name} is not a PNG, JPEG or WebP image.`, error: true }); return }
    if (file.size > MAX_IMAGE) { setMessage({ text: 'That image is over 30 MB. Export it smaller and try again.', error: true }); return }
    const url = URL.createObjectURL(file)
    try {
      const image = await loadImage(url)
      setPicture({ name: file.name.slice(0, 120), image })
      setMessage({ text: `${file.name} opened (${image.naturalWidth} × ${image.naturalHeight}). It stays in this browser.`, error: false })
    } catch (error) {
      setMessage({ text: error.message, error: true })
    } finally { URL.revokeObjectURL(url) }
  }
  const chosen = (event) => { const file = event.target.files?.[0]; event.target.value = ''; take(file) }
  const dragging = (event) => [...(event.dataTransfer?.types ?? [])].includes('Files')

  const size = outputSize(format, exportSize === 'own' ? null : Number(exportSize))
  const exportPng = async () => {
    if (!source) return
    setBusy(true)
    try {
      const { canvas } = await compose({ image: source, size, treatment, settings, logos, logo: chosenLogo })
      const blob = await new Promise((resolve, reject) => canvas.toBlob((made) => (made ? resolve(made) : reject(new Error('empty'))), 'image/png'))
      const name = `${brand.id}-${format.id}-${treatment}.png`
      download(blob, name)
      setMessage({ text: `Exported ${name} at ${size.width} × ${size.height}.`, error: false })
    } catch {
      setMessage({ text: 'The image could not be exported. Try a smaller size.', error: true })
    } finally { setBusy(false) }
  }

  const coloured = treatment === 'dither' || treatment === 'duotone'
  const setColour = (index, hex) => setColours((pair) => pair.map((value, at) => (at === index ? hex.toLowerCase() : value)))
  const logoOptions = [{ value: 'auto', label: 'The one that reads best' }, ...logos.map((entry) => ({ value: entry.id, label: entry.label, group: entry.group }))]
  const exportOptions = [{ value: 'own', label: `${format.width} × ${format.height}` }, { value: '2400', label: '2400 px long side' }, { value: '3840', label: '3840 px long side' }]
  const summary = [`${format.width} × ${format.height}`, format.ratio, IMAGE_TREATMENT_LABELS[treatment], picture ? picture.name : 'Sample picture'].join(' · ')

  return (
    <div className="view mockup imagery">
      <section className="panel mockup__stage-panel" aria-label="Image">
        <div className="mockup__toolbar">
          <div className="mockup__title"><strong>{format.label}</strong><span>{summary}</span></div>
          <div className="mockup__actions">
            <button type="button" className="button button--quiet" onClick={() => input.current?.click()}>{picture ? 'Replace image…' : 'Choose image…'}</button>
            {picture && <button type="button" className="button button--quiet" onClick={() => { setPicture(null); setMessage({ text: 'Back to the sample picture.', error: false }) }}>Use the sample</button>}
            <input ref={input} type="file" hidden accept={IMAGE_TYPES.join(',')} onChange={chosen} />
            <Select value={exportSize} options={exportOptions} onChange={setExportSize} aria-label="PNG size" />
            <button type="button" className="button" onClick={exportPng} disabled={!source || busy}>{busy ? 'Exporting…' : 'Export PNG'}</button>
          </div>
        </div>
        <div className={`imagery-stage${over ? ' imagery-stage--over' : ''}`}
          onDragEnter={(event) => { if (dragging(event)) { event.preventDefault(); setOver(true) } }}
          onDragOver={(event) => { if (dragging(event)) { event.preventDefault(); event.dataTransfer.dropEffect = 'copy' } }}
          onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOver(false) }}
          onDrop={(event) => { if (!dragging(event)) return; event.preventDefault(); setOver(false); take(event.dataTransfer.files?.[0]) }}>
          <canvas ref={stage} role="img" aria-label={`${picture ? picture.name : `A sample picture in ${brand.name}’s colours`}, cut to ${format.label}, ${IMAGE_TREATMENT_LABELS[treatment].toLowerCase()}`} />
          {over && <p className="imagery-stage__drop" aria-hidden="true">Drop a PNG, JPEG or WebP</p>}
        </div>
        {message.text && <p className={`mockup__status${message.error ? ' mockup__status--error' : ''}`} role={message.error ? 'alert' : 'status'}>{message.text}</p>}
        <div className="mockup__footer">
          <span>Treated in your browser: nothing is uploaded</span>
          <span className="mockup__hint">Drop an image onto the picture to use it</span>
        </div>
      </section>

      <aside className="panel mockup__controls imagery__controls" aria-label="Image settings">
        {imagery.policy && <section className="imagery__guidance">
          <h2>Image policy</h2>
          <blockquote className="imagery__policy">{imagery.policy}</blockquote>
        </section>}
        {(imagery.do.length > 0 || imagery.dont.length > 0) && <section className="imagery__guidance">
          <h2>Do and don’t</h2>
          {imagery.do.length > 0 && <ul className="imagery__rules imagery__rules--do" aria-label="Do">{imagery.do.map((line) => <li key={line}>{line}</li>)}</ul>}
          {imagery.dont.length > 0 && <ul className="imagery__rules imagery__rules--dont" aria-label="Don’t">{imagery.dont.map((line) => <li key={line}>{line}</li>)}</ul>}
        </section>}

        <section>
          <h2>Format</h2>
          <div className="imagery__formats" role="group" aria-label="Format">
            {imagery.formats.map((entry) => {
              const box = entry.width >= entry.height ? { width: 34, height: 34 * entry.height / entry.width } : { width: 34 * entry.width / entry.height, height: 34 }
              return <button key={entry.id} type="button" className="imagery__format" aria-pressed={entry.id === format.id} title={`${entry.width} × ${entry.height}`} onClick={() => setFormatId(entry.id)}>
                <span className="imagery__shape" aria-hidden="true"><span style={{ width: box.width, height: box.height }} /></span>
                <strong>{entry.label}</strong>
                <span>{entry.ratio}</span>
              </button>
            })}
          </div>
          <p className="field__hint">The picture fills the format and is cut evenly from its centre.</p>
        </section>

        <section>
          <h2>Treatment</h2>
          <Segmented label="Treatment" value={treatment} onChange={setTreatment} options={imagery.treatments.map((id) => ({ value: id, label: IMAGE_TREATMENT_LABELS[id] }))} />
          {treatment === 'pixelate' && <Field label={`Blocks across: ${blocks}`}>
            <input type="range" min={12} max={160} step={4} value={blocks} onChange={(event) => setBlocks(Number(event.target.value))} />
          </Field>}
          {treatment === 'dither' && <>
            <Segmented label="Pattern" value={String(matrix)} onChange={(value) => setMatrix(Number(value))} options={[{ value: '4', label: 'Bayer 4 × 4' }, { value: '8', label: 'Bayer 8 × 8' }]} />
            <Segmented label="Dot size" value={dots} onChange={setDots} options={[{ value: 'fine', label: 'Fine' }, { value: 'medium', label: 'Medium' }, { value: 'coarse', label: 'Coarse' }]} />
          </>}
          {coloured && <>
            <span className="field__label">Shadows</span>
            <Swatches label="Shadows" colours={swatches} value={colours[0]} onPick={(hex) => setColour(0, hex)} />
            <span className="field__label">Highlights</span>
            <Swatches label="Highlights" colours={swatches} value={colours[1]} onPick={(hex) => setColour(1, hex)} />
            <div className="mockup__row">
              <button type="button" className="button button--quiet" onClick={() => setColours(([dark, light]) => [light, dark])}>Swap</button>
              <button type="button" className="button button--quiet" disabled={colours.join() === fallbackColours.join()} onClick={() => setColours(fallbackColours)}>Brand pair</button>
            </div>
          </>}
          <p className="field__hint">{{
            original: 'The picture as it is, cut to the format.',
            pixelate: 'Large square blocks, each the average of the picture under it.',
            dither: 'Two brand colours in an ordered dot pattern, like a print screen.',
            duotone: 'Shadows in one brand colour and highlights in the other.'
          }[treatment]}</p>
        </section>

        <section>
          <h2>Logo</h2>
          <Segmented label="Logo position" value={chosenLogo.corner} onChange={(corner) => setLogo((state) => ({ ...state, corner }))}
            options={[{ value: 'none', label: 'None' }, { value: 'top-left', label: 'Top left' }, { value: 'bottom-left', label: 'Bottom left' }]} />
          {chosenLogo.corner !== 'none' && logos.length > 0 && <>
            <Field label="Which logo">
              <Select value={chosenLogo.id} options={logoOptions} onChange={(id) => setLogo((state) => ({ ...state, id }))} />
            </Field>
            <Segmented label="Logo size" value={chosenLogo.size} onChange={(value) => setLogo((state) => ({ ...state, size: value }))}
              options={[{ value: 'small', label: 'Small' }, { value: 'medium', label: 'Medium' }, { value: 'large', label: 'Large' }]} />
            {result.used && <p className="field__hint imagery__ground">
              {result.ground && <span className="imagery__chip" style={{ '--chip': result.ground }} aria-hidden="true" />}
              {chosenLogo.id === 'auto' ? `${result.used.label}: it reads best on this corner.` : `${result.used.label}.`} The space around it is the same from both edges.
            </p>}
          </>}
          {chosenLogo.corner !== 'none' && logos.length === 0 && <p className="field__hint">{brand.name} has no logo that can be placed on a picture.</p>}
        </section>
      </aside>
    </div>
  )
}
