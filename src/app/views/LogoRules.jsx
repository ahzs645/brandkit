// What the brand's rules say about one logo, beside its artwork, and the marks with rules of their own.

import { useMemo } from 'react'
import { colour, colourName } from '../../engine/brand.js'
import { aboutMarks, clearSpaceOf, guidanceOf, minimumSizesOf, sizeInWords } from '../../engine/guidance.js'
import { markDocument } from '../../engine/marks.js'
import { Downloads, SvgImage } from '../ui.jsx'

const capital = (value) => value.charAt(0).toUpperCase() + value.slice(1)

/** The clear space and smallest size of one logo ({ key, signature?, layout? }); nothing when the brand gives neither. */
export const LogoRules = ({ brand, logo }) => {
  const guidance = useMemo(() => guidanceOf(brand), [brand])
  const space = clearSpaceOf(guidance, logo)
  const sizes = minimumSizesOf(guidance, logo)
  if (!space.given && !sizes.length) return null
  return (
    <dl className="logo-rules">
      {space.given && <div><dt>Clear space</dt><dd>{capital(space.measure)}{space.own && space.text ? `. ${space.text}` : ''}</dd></div>}
      {sizes.length > 0 && <div><dt>Smallest</dt><dd>{sizes.map((size) => (sizes.length > 1 && size.label ? `${size.label}: ${sizeInWords(size)}` : sizeInWords(size))).join('; ')}</dd></div>}
    </dl>
  )
}

export const hasMarks = (brand) => guidanceOf(brand).marks.items.length > 0

/** Each second mark on the grounds it may take, with its own space, size, do and don't. */
export const SecondMarks = ({ brand, fonts }) => {
  const marks = useMemo(() => guidanceOf(brand).marks, [brand])
  if (!marks.items.length) return null
  return (
    <section id="logo-marks" className="panel panel--anchor" aria-labelledby="logo-marks-head">
      <div className="panel__head">
        <h2 id="logo-marks-head">Second marks</h2>
        <p className="muted">{aboutMarks(marks)}</p>
      </div>
      <div className="second-marks">
        {marks.items.map((item, index) => (
          <article key={index} className="second-mark">
            <h3>{item.title}</h3>
            {item.text && <p>{item.text}</p>}
            {item.logo ? <div className="asset-grid logo-grid">
              {(item.grounds.length ? item.grounds : ['paper']).map((ground, at) => {
                const make = () => markDocument({ brand, fonts }, item.logo, { ground, colour: at ? null : item.colour })
                return (
                  <figure key={ground} className="asset-card">
                    <div className="asset-card__art" style={{ background: colour(brand, ground) }}><SvgImage svg={make()} alt={`${item.title} on ${colourName(brand, ground)}`} className={item.logo === 'app-icon' ? 'second-mark__icon' : undefined} /></div>
                    <figcaption><span>On {colourName(brand, ground)}</span><Downloads make={make} name={[brand.id, item.title.toLowerCase().replace(/[^a-z0-9]+/g, '-'), ground].join('-')} width={1024} /></figcaption>
                  </figure>
                )
              })}
            </div> : <p className="muted">The artwork is not part of this kit.</p>}
            {(item.space || item.mm || item.px) && <dl className="logo-rules">
              {item.space && <div><dt>Clear space</dt><dd>{capital(item.space.measure)}</dd></div>}
              {(item.mm || item.px) && <div><dt>Smallest</dt><dd>{sizeInWords(item)}</dd></div>}
            </dl>}
            {(item.do.length > 0 || item.dont.length > 0) && <div className="second-mark__rules">
              {item.do.length > 0 && <div><strong>Do</strong><ul>{item.do.map((line) => <li key={line}>{line}</li>)}</ul></div>}
              {item.dont.length > 0 && <div><strong>Don’t</strong><ul>{item.dont.map((line) => <li key={line}>{line}</li>)}</ul></div>}
            </div>}
          </article>
        ))}
      </div>
    </section>
  )
}
