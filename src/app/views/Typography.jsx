// The brand's type: every face as a specimen, the weights each family comes in, and a fluid type
// scale (--step-5 to --step--1) a developer can copy as CSS. The scale and weights are read through
// the engine's guidelines module, so the guide and the kit show the same numbers.

import { useEffect, useState } from 'react'
import { aboutOf, typeScale, typeScaleCss, weightLadder } from '../../engine/guidelines.js'
import { useShort } from '../ui.jsx'
import '../guidelines.css'

/** Every supplied brand face, including specialist type and its original font download. */
export const Typography = ({ brand, source, summary = false }) => {
  const [sample, setSample] = useState('')
  const seen = new Set()
  const faces = Object.entries(brand.fonts ?? {}).filter(([, face]) => {
    const id = `${face.file ?? face.web ?? face.family}:${face.weight}:${face.style ?? 'normal'}`
    // A card package brings renamed copies of the brand's own faces for the printer to draw with;
    // they are not faces to set type in.
    if (/(^|\/)printer\//.test(face.file ?? '')) return false
    if (seen.has(id)) return false
    seen.add(id)
    return true
  })
  const [shown, more] = useShort(faces, 2, 'faces', { whole: !summary })
  return <div className="specimens">
    <label className="field"><span className="visually-hidden">Try the brand’s fonts</span><input type="text" value={sample} placeholder="Type a sample to see it in every face…" onChange={(event) => setSample(event.target.value)} /></label>
    {shown.map(([role, face]) => <div key={role} className="specimen" data-font-role={role}>
      <span className="eyebrow">{role.replace(/([a-z])([A-Z])/g, '$1 $2')} · {face.label ?? `${face.family} ${face.weight ?? 400}`}</span>
      <p style={{ fontFamily: face.stack ?? face.family, fontWeight: face.weight, fontStyle: face.style, fontSize: ['display', 'hand'].includes(role) ? 36 : 20 }}>
        {sample || face.sample || brand.copy?.tagline || brand.name}
      </p>
      <div className="downloads">
        {(face.file || face.web) && source?.has(face.file ?? face.web) && <a className="link" href={source.url(face.file ?? face.web)} download={(face.file ?? face.web).split('/').at(-1)}>Download font</a>}
        {face.license && source?.has(face.license) && <a className="link" href={source.url(face.license)} target="_blank" rel="noopener noreferrer">Licence</a>}
        {face.usage && <span className="muted">{face.usage}</span>}
      </div>
    </div>)}
    {more}
  </div>
}

const roleName = (role) => role.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase()

/** The families that come in more than one weight, each with its weights lightest first. */
const familiesOf = (brand) => {
  const families = new Map()
  for (const row of weightLadder(brand)) families.set(row.family, [...(families.get(row.family) ?? []), row])
  return [...families.entries()].filter(([, rows]) => new Set(rows.map((row) => row.weight)).size > 1).map(([family, rows]) => ({ family, rows }))
}

/** Each family's weights side by side, so a reader sees the step from Regular to Bold. */
export const WeightLadder = ({ brand }) => {
  const families = familiesOf(brand)
  if (!families.length) return null
  return (
    <div className="weights">
      {families.map(({ family, rows }) => (
        <div key={family} className="weights__family">
          <h3>{family}</h3>
          <div className="weights__steps">
            {rows.map((row) => (
              <div key={`${row.weight}-${row.style}`} className="weight">
                <span className="weight__sample" style={{ fontFamily: row.stack, fontWeight: row.weight, fontStyle: row.style }} aria-hidden="true">Aa</span>
                <span className="weight__name">{row.name} {row.weight}{row.style !== 'normal' ? ` ${row.style}` : ''}</span>
                <span className="weight__roles">{row.roles.map(roleName).join(', ')}</span>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

/** The face a scale step is set in: the brand's own for that role, else its body face. */
const faceFor = (brand, role) => brand.fonts?.[role] ?? brand.fonts?.body ?? Object.values(brand.fonts ?? {})[0] ?? {}

const CopyButton = ({ text, children }) => {
  const [done, setDone] = useState(false)
  useEffect(() => { if (!done) return undefined; const timer = setTimeout(() => setDone(false), 1600); return () => clearTimeout(timer) }, [done])
  return <button type="button" className="button button--quiet button--small" onClick={() => navigator.clipboard?.writeText(text).then(() => setDone(true), () => {})}><span aria-live="polite">{done ? 'Copied' : children}</span></button>
}

/** Every step of the fluid scale, each set at its largest size in its own face. */
export const TypeScale = ({ brand }) => {
  const steps = typeScale(brand)
  const about = aboutOf(brand)
  const heading = about.tagline ?? brand.name
  const running = about.mission ?? heading
  return (
    <div>
      <div className="panel__head panel__head--row">
        <div>
          <h2>Type scale</h2>
          <p className="muted">Seven sizes that grow with the screen, phone to desktop. <span className="type-scale__wide">Each is shown at its largest.</span><span className="type-scale__phone">Each is shown at its phone size.</span></p>
        </div>
        <CopyButton text={typeScaleCss(brand)}>Copy CSS</CopyButton>
      </div>
      <ol className="type-scale">
        {steps.map((step) => {
          const face = faceFor(brand, step.font)
          return (
            <li key={step.id}>
              <div className="type-scale__meta">
                <strong>{step.label}</strong>
                <code>{step.cssVar}</code>
                <span>{Math.round(step.minPx)}–{Math.round(step.maxPx)} px</span>
              </div>
              <p className="type-scale__sample" title={step.clamp} style={{ '--sample-size': `${step.maxPx}px`, '--sample-phone': `${step.minPx}px`, lineHeight: step.lineHeight, fontFamily: face.stack ?? face.family, fontWeight: face.weight, fontStyle: face.style }}>
                {step.font === 'display' ? heading : running}
              </p>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

/** The weights and scale together, as a panel of their own. */
export const TypeDetails = ({ brand }) => {
  if (!Object.keys(brand.fonts ?? {}).length) return null
  const ladder = familiesOf(brand).length > 0
  return (
    <section className="panel type-details" aria-label="Type weights and scale">
      {ladder && <div>
        <div className="panel__head">
          <h2>Weights</h2>
          <p className="muted">The weights each family comes in, lightest first, and what each is used for.</p>
        </div>
        <WeightLadder brand={brand} />
      </div>}
      <TypeScale brand={brand} />
    </section>
  )
}

/** The Typography tab: every face as a specimen, then its weights and the fluid type scale. */
export const TypographyView = ({ brand, source }) => (
  <div className="view">
    <section className="panel">
      <h2>Typefaces</h2>
      <Typography key={brand.id} brand={brand} source={source} />
    </section>
    <TypeDetails brand={brand} />
  </div>
)
