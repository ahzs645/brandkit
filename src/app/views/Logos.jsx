import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { icon, logoDocument, symbolDocument } from '../../engine/artwork.js'
import { colour, colourName, isDark } from '../../engine/brand.js'
import { hasMisuse, misuseExamples, placementExamples } from '../../engine/misuse.js'
import { grade, ratioLabel } from '../colours.js'
import { Downloads, PageNav, Segmented, SvgImage } from '../ui.jsx'
import { hasMarks, LogoRules, SecondMarks } from './LogoRules.jsx'
import { SignatureLogos } from './Signatures.jsx'
import '../logo-guidance.css'

const LAYOUTS = ['horizontal', 'stacked', 'wordmark']

/** A ground that shows a logo of this colour: the paper tone, or the primary colour for a light logo. */
const groundFor = (brand, key) => (isDark(colour(brand, key)) ? '#ffffff' : colour(brand, 'primary'))

const Card = ({ anchor, title, detail, make, name, ground, width = 2048, wide }) => (
  <figure id={anchor} className={`asset-card${wide ? ' asset-card--wide' : ''}`}>
    <div className="asset-card__art" style={{ background: ground }}>
      <SvgImage svg={make()} alt={title} />
    </div>
    <figcaption>
      <span>{title}{detail && <code className="asset-card__detail">{detail}</code>}</span>
      <Downloads make={make} name={name} width={width} />
    </figcaption>
  </figure>
)

const SupportingAssets = ({ brand }) => {
  const ctx = { brand }
  return <>
    {brand.icons?.items?.length > 0 && (
      <section id="logo-icons" className="panel panel--anchor">
        <h2>Supporting icons</h2>
        <div className="asset-grid asset-grid--small logo-grid">
          {brand.icons.items.map((item) => <Card key={item.id} anchor={'logo-icon/'+item.id} title={item.id} name={item.id} ground="#fff" width={256} make={() => icon(ctx, item)} />)}
        </div>
      </section>
    )}
  </>
}

const CORNERS = [{ value: 'top-left', label: 'Top left' }, { value: 'bottom-left', label: 'Bottom left' }]

/** What each placement example shows, in a line. */
const placementNote = (example) => (example.good
  ? { head: 'Do', text: `Use the ${example.paint.label.toLowerCase()} logo on a dark photograph, in a quiet corner with room around it.` }
  : example.id === 'bright'
    ? { head: 'Avoid bright on bright', text: `The ${example.paint.label.toLowerCase()} logo fades into a light photograph.` }
    : { head: 'Avoid dark on dark', text: `The ${example.paint.label.toLowerCase()} logo sinks into a dark photograph.` })

/** A tick or a cross in a small disc, drawn so it looks the same in every font. */
const Mark = ({ good }) => (
  <svg className={`logo-use__mark logo-use__mark--${good ? 'do' : 'dont'}`} viewBox="0 0 18 18" aria-hidden="true">
    <circle cx="9" cy="9" r="9" />
    <path d={good ? 'M5 9.4l2.6 2.6L13 6.6' : 'M6 6l6 6M12 6l-6 6'} fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

// A logo the engine cannot draw on its own (a symbol-only policy, say) shows no examples.
const placementsOf = (brand, corner) => { try { return placementExamples({ brand }, { corner }) } catch { return [] } }
const misuseOf = (brand) => (hasMisuse(brand) ? misuseExamples({ brand }) : [])

/** The logo on photographs made from the brand's colours: the pairing that reads, and two that do not. */
const HowToUse = ({ brand }) => {
  const [corner, setCorner] = useState('top-left')
  const examples = useMemo(() => placementsOf(brand, corner), [brand, corner])
  if (!examples.length) return null
  return (
    <section id="logo-use" className="panel panel--anchor logo-guidance">
      <div className="panel__head logo-guidance__head">
        <div className="logo-guidance__intro">
          <h2>How to use</h2>
          <p>On a photograph, put the logo in a calm corner, clear of faces and detail, in the colour that stands out most from what is behind it.</p>
        </div>
        <Segmented label="Corner" value={corner} options={CORNERS} onChange={setCorner} />
      </div>
      <div className="logo-use">
        {examples.map((example) => {
          const note = placementNote(example)
          return (
            <figure key={example.id} className={`logo-use__item logo-use__item--${example.good ? 'do' : 'dont'}`}>
              <SvgImage svg={example.svg} alt={`${note.head}: ${note.text}`} />
              <figcaption>
                <strong><Mark good={example.good} />{note.head}</strong>
                <span>{note.text}</span>
                <code title="Contrast between the logo and the photograph behind it">{ratioLabel(example.ratio)} · {grade(example.ratio) === 'Fail' ? 'too low' : grade(example.ratio)}</code>
              </figcaption>
            </figure>
          )
        })}
      </div>
    </section>
  )
}

/** The misuse tiles, drawn from the brand's own logo, each with its rule and a download. */
const HowNotToUse = ({ brand }) => {
  const tiles = useMemo(() => misuseOf(brand), [brand])
  if (!tiles.length) return null
  return (
    <section id="logo-misuse" className="panel panel--anchor logo-guidance">
      <div className="panel__head">
        <h2>How not to use</h2>
        <p>Use the logo as supplied. Each of these changes weakens it, so never make them.</p>
      </div>
      <div className="misuse-grid">
        {tiles.map((tile) => (
          <figure key={tile.id} className="misuse-card">
            <SvgImage svg={tile.svg} alt={tile.label} />
            <figcaption>
              <strong>{tile.label}</strong>
              <span>{tile.text}</span>
              <Downloads make={() => misuseExamples({ brand }, { ids: [tile.id] })[0].svg} name={`${brand.id}-misuse-${tile.id}`} width={tile.width * 2} formats={['svg', 'png']} />
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  )
}

// Reads and draws pictures, so it is fetched only where it is used.
const PictureTracer = lazy(() => import('../../mockups/TracePicture.jsx').then((module) => ({ default: module.PictureTracer })))
/** For a logo that exists only as a picture. */
const TraceEntry = ({ brand }) => (
  <section id="logo-trace" className="panel panel--anchor trace-entry">
    <div>
      <h2>Only have a picture of a logo?</h2>
      <p className="muted">Turn a PNG or JPEG into clean vector outlines, and download it as SVG or PDF.</p>
    </div>
    <Suspense fallback={<button type="button" className="button button--quiet" disabled>Choose a picture…</button>}><PictureTracer brand={brand}>{(choose) => <button type="button" className="button button--quiet" onClick={choose}>Choose a picture…</button>}</PictureTracer></Suspense>
  </section>
)

export const Logos = ({ brand, fonts, source, openManual, initialLogo, trace = true }) => {
  useEffect(() => {
    if (initialLogo) document.getElementById('logo-' + initialLogo)?.scrollIntoView({ block: 'center' })
  }, [initialLogo])
  // What follows the logos themselves, for the list of parts at the top.
  const rest = useMemo(() => [
    hasMarks(brand) && { id: 'logo-marks', label: 'Second marks' },
    brand.icons?.items?.length > 0 && { id: 'logo-icons', label: 'Icons' },
    placementsOf(brand, 'top-left').length > 0 && { id: 'logo-use', label: 'How to use' },
    misuseOf(brand).length > 0 && { id: 'logo-misuse', label: 'How not to use' },
    trace && { id: 'logo-trace', label: 'Picture to vector' }
  ].filter(Boolean), [brand])
  if (!brand.families?.length) return <SignatureLogos brand={brand} fonts={fonts} openManual={openManual} parts={rest} after={<><SecondMarks brand={brand} fonts={fonts} /><SupportingAssets brand={brand} /><HowToUse brand={brand} /><HowNotToUse brand={brand} />{trace && <TraceEntry brand={brand} />}</>} />
  const ctx = { brand }
  const colours = (brand.logoColours ?? ['black']).filter((key) => key !== 'currentColor')
  return (
    <div className="view">
      <PageNav items={[...brand.families.map((entry) => ({ id: `logo-family-${entry.id}`, label: entry.label ?? entry.id })), { id: 'logo-symbols', label: 'Symbol' }, ...rest]} />
      {brand.families.map((entry) => (
        <section key={entry.id} id={`logo-family-${entry.id}`} className="panel panel--anchor">
          <h2>{entry.label ?? entry.id}</h2>
          {[...LAYOUTS, ...(entry.stackedWordmark ? ['wordmark-stacked'] : [])].map((layout) => (
            <div key={layout} id={'logo-'+entry.id+'/'+layout} className="asset-row">
              <h3>{layout.replaceAll('-', ' ')}</h3>
              <LogoRules brand={brand} logo={{ key: `${entry.id}-${layout}`, layout }} />
              <div className="asset-grid logo-grid">
                {colours.map((key) => (
                  <Card key={key} title={colourName(brand, key)} detail={colour(brand, key).toUpperCase()} name={`${entry.id}-${layout}-${key}`} ground={groundFor(brand, key)}
                    make={() => logoDocument(ctx, { family: entry.id, layout, colourKey: key })} />
                ))}
              </div>
            </div>
          ))}
        </section>
      ))}
      <section id="logo-symbols" className="panel panel--anchor">
        <h2 id="logo-symbol">Symbol</h2>
        <LogoRules brand={brand} logo={{ key: 'symbol' }} />
        <div className="asset-grid logo-grid">
          {colours.map((key) => (
            <Card key={key} title={colourName(brand, key)} detail={colour(brand, key).toUpperCase()} name={`${brand.id}-symbol-${key}`} ground={groundFor(brand, key)} width={1024} make={() => symbolDocument(ctx, { colourKey: key })} />
          ))}
          {(brand.symbol.microRadius != null || brand.symbol.microPaths) && <Card title="Micro" name={`${brand.id}-symbol-micro`} ground="#fff" width={256} make={() => symbolDocument(ctx, { micro: true })} />}
        </div>
      </section>
      <SecondMarks brand={brand} fonts={fonts} />
      <SupportingAssets brand={brand} />
      <HowToUse brand={brand} />
      <HowNotToUse brand={brand} />{trace && <TraceEntry brand={brand} />}
    </div>
  )
}
