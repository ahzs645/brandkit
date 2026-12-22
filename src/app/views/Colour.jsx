// A brand's colour, the way public brand guides set it out: every colour with its values for
// screen and print, the role pairs text is set in and whether they read, every text-on-ground
// pair graded against WCAG 2, tints in steps of 20%, and ten shades (50 to 900) of each colour, with
// a plain sentence on what each colour is for.

import { lazy, Suspense, useState } from 'react'
import { isDark, rgb } from '../../engine/brand.js'
import { download } from '../../export/render.js'
import { colourEntries, contrast, evenColumns, grade, paletteShades, printValues, ratioLabel, rolePairs, tintsOf } from '../colours.js'
import { COLOUR_VISION, closePairs, mergedPairs, seenAs } from '../../engine/colour-vision.js'
import { SHADE_STOPS } from '../../engine/guidelines.js'
import { ColourChips, copyText as copy, PageNav, Segmented, usePhone, useShort } from '../ui.jsx'
import { Loading } from '../../ui/Loading.jsx'
import '../guidelines.css'

const PrintColours = lazy(() => import('./PrintColours.jsx').then((module) => ({ default: module.PrintColours })))

const slug = (value) => value.toLowerCase().replace(/\s+/g, '-')
const Grade = ({ value }) => <span className={`grade grade--${slug(value)}`}>{value}</span>

/** The palette as a CSV a designer or developer can paste into a spreadsheet, each colour's shades last. */
const paletteCsv = (brand, entries) => {
  const rows = entries.map((entry) => {
    const print = printValues(brand, entry.key, entry.hex)
    const shades = entry.shades.map((shade) => shade.hex)
    return [entry.name, entry.hex, (rgb(entry.hex) ?? []).join(' '), print.cmyk + (print.converted ? ' (converted)' : ''), print.pantone ?? '', print.ral ?? '', entry.roles.join(' '), entry.note ?? '', ...SHADE_STOPS.map((_, index) => shades[index] ?? '')]
  })
  return [['Colour', 'Hex', 'RGB', 'CMYK', 'Pantone', 'RAL', 'Roles', 'Use', ...SHADE_STOPS.map(String)], ...rows].map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\n') + '\n'
}

/** One colour and its values. A phone shows the hex value and keeps the rest, which would fill the screen, behind a button. */
const ColourCard = ({ brand, entry }) => {
  const phone = usePhone()
  const [open, setOpen] = useState(false)
  const print = printValues(brand, entry.key, entry.hex)
  const values = [['Hex', entry.hex], ['RGB', (rgb(entry.hex) ?? []).join(', ')], ['CMYK', print.cmyk, print.converted && 'A rough conversion. In print… works it out for the paper'], print.pantone && ['Spot', print.pantone], print.ral && ['Paint', `RAL ${print.ral}`]].filter(Boolean)
  const short = phone && !open
  return (
    <article className="colour-card">
      <div className="colour-card__fill" style={{ background: entry.hex, color: isDark(entry.hex) ? '#fff' : '#000' }}>
        <strong>{entry.name}</strong>
        <span>{entry.roles.join(' · ')}</span>
      </div>
      {entry.note && !short && <p className="colour-card__note">{entry.note}</p>}
      <dl>
        {(short ? values.slice(0, 1) : values).map(([label, value, note]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd><button type="button" className="copyable" title={note || 'Copy'} aria-label={`Copy ${entry.name} ${label}: ${value}`} onClick={() => copy(value)}>{value}{note && <sup aria-hidden="true">≈</sup>}</button></dd>
          </div>
        ))}
      </dl>
      {phone && <button type="button" className="colour-card__more" aria-expanded={open} aria-label={`${open ? 'Less about' : 'More values of'} ${entry.name}`} onClick={() => setOpen(!open)}>{open ? 'Less' : 'More'}</button>}
    </article>
  )
}

const Palette = ({ brand, entries, onSave }) => {
  const [printing, setPrinting] = useState(false)
  const [shown, more] = useShort(entries, 12, 'colours')
  return (
    <section id="colour-palette" className="panel panel--anchor">
      <div className="panel__head panel__head--row">
        <div>
          <h2>Palette</h2>
          <p className="muted">Select a value to copy it.</p>
        </div>
        <div className="panel__buttons">
          <button type="button" className="button button--quiet" onClick={() => setPrinting(true)}>In print…</button>
          <button type="button" className="button button--quiet" onClick={() => download(paletteCsv(brand, entries), `${brand.id}-colours.csv`)}>↓ CSV</button>
        </div>
      </div>
      {printing && <Suspense fallback={<Loading shape="line" label="Opening the print colours…" />}><PrintColours brand={brand} entries={entries} onSave={onSave} onClose={() => setPrinting(false)} /></Suspense>}
      <div className="colour-cards" style={{ '--columns': evenColumns(shown.length, 7) }}>
        {shown.map((entry) => <ColourCard key={`${entry.own ? 'role' : 'colour'}-${entry.key}`} brand={brand} entry={entry} />)}
      </div>
      {more}
    </section>
  )
}

const Roles = ({ brand }) => {
  const pairs = rolePairs(brand)
  if (!pairs.length) return null
  return (
    <section id="colour-text" className="panel panel--anchor">
      <div className="panel__head">
        <h2>Text on the brand’s grounds</h2>
        <p className="muted">AA needs 4.5 : 1 for body text and 3 : 1 for large text.</p>
      </div>
      <div className="role-pairs">
        {pairs.map((pair) => (
          <div key={`${pair.text}-${pair.ground}`} className="role-pair">
            <span className="role-pair__sample" style={{ background: pair.back, color: pair.fore }}>Aa</span>
            <span className="role-pair__text"><strong>{pair.text} on {pair.ground}</strong><span>{pair.use}</span></span>
            <span className="role-pair__score"><Grade value={pair.grade} /><code>{ratioLabel(pair.ratio)}</code></span>
          </div>
        ))}
      </div>
    </section>
  )
}

const badge = (value) => (value === 'AA large' ? 'AA18' : value)

/** Every text-on-ground pair, each graded, or only the pairs that pass AA; null where a colour meets itself. */
const pairsOf = (entries, passing) => entries.map((ground) => ({
  ground,
  pairs: entries.map((text) => {
    if (text.key === ground.key && text.own === ground.own) return null
    const ratio = contrast(text.hex, ground.hex)
    return { text, ratio, value: grade(ratio), hidden: passing && ratio < 4.5 }
  })
}))

// A table of every pair is ten columns wide, which a phone shows two at a time; there one ground is
// chosen and its texts are listed beneath it, only those that pass AA unless asked for all of them.
const Matrix = ({ entries }) => {
  const phone = usePhone()
  const [passing, setPassing] = useState(phone)
  const [on, setOn] = useState(null)
  const grounds = pairsOf(entries, passing)
  const chosen = grounds.find(({ ground }) => ground.key === on) ?? grounds.find(({ ground }) => ground.roles.includes('paper')) ?? grounds[0]
  return (
    <section id="colour-pairs" className="panel panel--anchor">
      <div className="panel__head panel__head--row">
        <div>
          <h2>Every pair</h2>
          <p className="muted"><span className="contrast-intro--table">Text (rows) on grounds (columns).</span><span className="contrast-intro--list">Choose a ground to see the text that goes on it.</span></p>
        </div>
        <Segmented label="Show" value={passing ? 'passing' : 'all'} options={[{ value: 'all', label: 'All pairs' }, { value: 'passing', label: 'AA and better' }]} onChange={(value) => setPassing(value === 'passing')} />
      </div>
      <div className="contrast-scroll">
        <table className="contrast">
          <thead>
            <tr><th scope="col"><span className="visually-hidden">Text</span></th>{entries.map((ground) => <th key={ground.key} scope="col"><span className="contrast__dot" style={{ background: ground.hex }} />{ground.name}</th>)}</tr>
          </thead>
          <tbody>
            {entries.map((text, row) => (
              <tr key={text.key}>
                <th scope="row"><span className="contrast__dot" style={{ background: text.hex }} />{text.name}</th>
                {grounds.map(({ ground, pairs }) => {
                  const pair = pairs[row]
                  if (!pair) return <td key={ground.key} className="contrast__same" />
                  return (
                    <td key={ground.key} style={pair.hidden ? undefined : { background: ground.hex, color: text.hex }} className={pair.hidden ? 'contrast__hidden' : undefined} title={`${text.name} on ${ground.name}: ${ratioLabel(pair.ratio)}, ${pair.value}`}>
                      {!pair.hidden && <><b>Aa</b><span className={`contrast__badge contrast__badge--${slug(pair.value)}`}>{badge(pair.value)}</span></>}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="contrast-list">
        <ColourChips label="Ground" items={entries} value={chosen?.ground.key} onChange={setOn} />
        {(chosen ? [chosen] : []).map(({ ground, pairs }) => {
          const shown = pairs.filter((pair) => pair && !pair.hidden)
          return (
            <section key={ground.key} className="contrast-list__ground">
              <h3><span className="contrast__dot" style={{ background: ground.hex }} />On {ground.name}</h3>
              {shown.length ? <ul>
                {shown.map(({ text, ratio, value }) => (
                  <li key={text.key} title={`${text.name} on ${ground.name}: ${ratioLabel(ratio)}, ${value}`}>
                    <span className="contrast-list__sample" style={{ background: ground.hex, color: text.hex }}>Aa<span className={`contrast__badge contrast__badge--${slug(value)}`}>{badge(value)}</span></span>
                    <span className="contrast-list__name"><span className="contrast__dot" style={{ background: text.hex }} />{text.name}</span>
                  </li>
                ))}
              </ul> : <p className="muted">No text colour reaches AA on it.</p>}
            </section>
          )
        })}
      </div>
    </section>
  )
}

const Tints = ({ brand, entries }) => {
  const [key, setKey] = useState(entries.find((entry) => brand.roles?.primary === entry.key)?.key ?? entries[0]?.key)
  const entry = entries.find((item) => item.key === key) ?? entries[0]
  if (!entry) return null
  return (
    <section id="colour-tints" className="panel panel--anchor">
      <div className="panel__head">
        <h2>Tints</h2>
        <p className="muted">{entry.name} at five strengths over white. Select a tint to copy it.</p>
      </div>
      <ColourChips label="Colour to tint" items={entries.filter((item) => !item.own)} value={entry.key} onChange={setKey} />
      <div className="tints">
        {tintsOf(brand, entry.hex).map((step) => (
          <button key={step.percent} type="button" className="tint" style={{ background: step.hex, color: step.text }} onClick={() => copy(step.hex)} title="Copy hex value" aria-label={`${entry.name} ${step.percent}%, ${step.hex}: copy`}>
            <strong>{step.percent}%</strong>
            <code>{step.hex}</code>
            <span><Grade value={step.grade} /> {ratioLabel(step.ratio)}</span>
          </button>
        ))}
      </div>
    </section>
  )
}

// Ten steps from near-white to near-black around each colour, its own value at 500: the scale web
// and product teams build interface colour from.
const Shades = ({ brand, entries }) => {
  const phone = usePhone()
  const all = entries.filter((entry) => !entry.own && entry.shades.length)
  const [key, setKey] = useState(brand.roles?.primary)
  if (!all.length) return null
  // On a phone each colour's steps take two rows, so one colour is shown at a time.
  const rows = phone ? [all.find((entry) => entry.key === key) ?? all[0]] : all
  return (
    <section id="colour-shades" className="panel panel--anchor">
      <div className="panel__head">
        <h2>Shades</h2>
        <p className="muted">Ten steps of each colour, 50 to 900. The colour itself is 500. Select a shade to copy it.</p>
      </div>
      {phone && all.length > 1 && <ColourChips label="Colour to shade" items={all} value={rows[0].key} onChange={setKey} />}
      <div className="shades">
        {rows.map((entry) => (
          <div key={entry.key} className="shades__row">
            <span className="shades__name">{entry.name}<code>{entry.hex}</code></span>
            <div className="shades__steps">
              {entry.shades.map((shade) => (
                <button key={shade.stop} type="button" className="shade" data-base={shade.stop === 500 || undefined} style={{ background: shade.hex, color: shade.text }} onClick={() => copy(shade.hex)} title={`${entry.name} ${shade.stop}: copy ${shade.hex}`} aria-label={`${entry.name} ${shade.stop}${shade.stop === 500 ? ', the colour itself' : ''}, ${shade.hex}`}>
                  <strong>{shade.stop}</strong>
                  <code>{shade.hex}</code>
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}

/** The palette as people who tell fewer colours apart see it, and the colours that then look the same. */
const Vision = ({ entries }) => (
  <section id="colour-vision" className="panel panel--anchor">
    <div className="panel__head">
      <h2>Colour blindness</h2>
      <p className="muted">The palette as people who tell fewer colours apart see it. Where two colours look alike, add a label, an icon or a difference in brightness.</p>
    </div>
    <div className="vision">
      {[{ id: 'all', label: 'Most people', name: 'Full colour vision' }, ...COLOUR_VISION].map(({ id, label, name }) => {
        const alike = id === 'all' ? closePairs(entries) : mergedPairs(entries, id)
        return (
          <div key={id} className="vision__row">
            <span className="vision__name"><strong>{label}</strong><small>{name}</small></span>
            <span className="vision__colours" role="img" aria-label={`The palette, ${name}`}>{entries.map((entry) => <i key={`${entry.own}-${entry.key}`} title={entry.name} style={{ background: seenAs(entry.hex, id) }} />)}</span>
            <span className={`vision__merged${alike.length ? '' : ' vision__merged--none'}`}>{alike.length ? <><b>{id === 'all' ? 'Close for everyone:' : 'Now look alike too:'}</b> {alike.slice(0, 3).map(([a, b]) => `${a.name} and ${b.name}`).join(', ')}{alike.length > 3 ? ` and ${alike.length - 3} more` : ''}</> : id === 'all' ? 'No two are close' : 'No others run together'}</span>
          </div>
        )
      })}
    </div>
  </section>
)

export const Colour = ({ brand, onSave }) => {
  const entries = paletteShades(brand, colourEntries(brand))
  const parts = [
    { id: 'colour-palette', label: 'Palette' },
    rolePairs(brand).length > 0 && { id: 'colour-text', label: 'Text on grounds' },
    entries.length > 0 && { id: 'colour-tints', label: 'Tints' },
    entries.some((entry) => !entry.own && entry.shades.length) && { id: 'colour-shades', label: 'Shades' },
    { id: 'colour-pairs', label: 'Every pair' },
    entries.length > 1 && { id: 'colour-vision', label: 'Colour blindness' }
  ].filter(Boolean)
  return (
    <div className="view">
      <PageNav items={parts} />
      <Palette brand={brand} entries={entries} onSave={onSave} />
      <div className="split">
        <Roles brand={brand} />
        <Tints brand={brand} entries={entries} />
      </div>
      <Shades brand={brand} entries={entries} />
      <Matrix entries={entries} />
      {entries.length > 1 && <Vision entries={entries} />}
    </div>
  )
}
