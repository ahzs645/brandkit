import { useEffect, useRef, useState } from 'react'
import { logoDocument, symbolDocument } from '../../engine/artwork.js'
import { colour, colourName, isDark, rgb } from '../../engine/brand.js'
import { aboutOf, SOCIAL_KIND_LABELS, SOCIAL_KINDS, socialCounts, socialOf, storyOf } from '../../engine/guidelines.js'
import { clearSpaceOf, guidanceOf, minimumSizesOf, sizeInWords } from '../../engine/guidance.js'
import { changesArtwork, mergePatch } from '../../engine/revisions.js'
import { colourEntries, evenColumns } from '../colours.js'
import { copyText, Downloads, Field, Fold, Segmented, Select, SvgImage, useShort } from '../ui.jsx'
import '../guidelines.css'
import { pickupExample } from '../../mockups/province-fleet.js'
import { groundOf, SignatureStage } from './Signatures.jsx'
import { Typography } from './Typography.jsx'
import { OrganizationSources } from './Organization.jsx'

const HistoryEntry = ({ brand, fonts, logo, entry }) => {
  const archivedArt = entry.status === 'archived' && entry.changes && changesArtwork(entry)
  return (
    <article className="revision">
      <div className="revision__head">
        <h3>{entry.title ?? `v${entry.displayVersion ?? entry.version}`}</h3>
        <span className={`revision__status revision__status--${entry.status}`}>{entry.status}</span>
        <span className="muted">v{entry.displayVersion ?? entry.version}{entry.date ? ` · ${entry.date}` : ''}{entry.archived ? ` · archived ${entry.archived}` : ''}{entry.approved ? ` · approved ${entry.approved}` : ''}</span>
      </div>
      {archivedArt && (
        <figure className="history__logo"><div><SvgImage svg={logoDocument({ brand: mergePatch(brand, entry.changes), fonts }, logo)} alt={`${entry.title}, archived`} /></div></figure>
      )}
      {entry.summary && <p className="muted" style={{ margin: 0 }}>{entry.summary}</p>}
      {entry.note && entry.status !== 'approved' && <p className="caption caption--flush" style={{ paddingTop: 0 }}>{entry.note}</p>}
    </article>
  )
}

/**
 * Where the identity stands: the approved version up front, and what it replaced or set aside
 * (superseded versions, archived proposals and their logos) in an archive below it.
 */
const History = ({ brand, fonts, logo }) => {
  if (!brand.history?.length) return null
  const entries = [...brand.history].reverse()
  const current = entries.filter((entry) => entry.status === 'approved')
  const archive = entries.filter((entry) => entry.status !== 'approved')
  return (
    <section className="panel">
      <div className="panel__head">
        <h2>Current version</h2>
      </div>
      {current.map((entry) => <HistoryEntry key={entry.id ?? entry.version} brand={brand} fonts={fonts} logo={logo} entry={entry} />)}
      {archive.length > 0 && (
        <div className="history__archive">
          <h3 className="history__archive-head">Archive <span className="muted">{archive.length} earlier {archive.length === 1 ? 'version or proposal' : 'versions and proposals'}</span></h3>
          {archive.map((entry) => <HistoryEntry key={entry.id ?? entry.version} brand={brand} fonts={fonts} logo={logo} entry={entry} />)}
        </div>
      )}
    </section>
  )
}

// --- The reader-facing guidance: each section shows only when the brand has written it -----------

/** What the brand stands for and what this guide is for. */
const About = ({ brand }) => {
  const about = aboutOf(brand)
  if (!about.given) return null
  return (
    <section className="panel about" aria-labelledby="about-head">
      <div>
        <h2 id="about-head">About {brand.name}</h2>
        {about.mission && <p className="about__mission">{about.mission}</p>}
        {about.tagline && about.tagline !== about.mission && <p className="about__tagline">{about.tagline}</p>}
      </div>
      {about.values.length > 0 && <Fold title="What we value">
        <ul className="about__values">
          {about.values.map((value, index) => <li key={`${value.title}-${index}`}><strong>{value.title}</strong>{value.text && <span>{value.text}</span>}</li>)}
        </ul>
      </Fold>}
      <Fold title="What this guide is for">
        <ul className="about__list">{about.purpose.map((line, index) => <li key={index}>{line}</li>)}</ul>
        {about.audience && <p className="about__audience">{about.audience}</p>}
      </Fold>
    </section>
  )
}

/** Who drew the logo, when, in which colour and on what grid, and why. */
const LogoStory = ({ brand }) => {
  const story = storyOf(brand)
  if (!story.given) return null
  const facts = [
    story.designer && ['Designer', story.designer],
    story.year && ['Year', story.year],
    story.keyHex && ['Key colour', <span className="story__key"><span className="story__dot" style={{ background: story.keyHex }} />{story.keyName} <code>{story.keyHex}</code></span>],
    story.grid && ['Grid', story.grid]
  ].filter(Boolean)
  return (
    <section className="panel">
      <h2>The story</h2>
      <div className="story">
        {story.text && <p className="story__text">{story.text}</p>}
        {facts.length > 0 && <dl className="facts">
          {facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
        </dl>}
      </div>
    </section>
  )
}

/** A short "Copied" in place of the label after a copy. */
const useCopied = () => {
  const [copied, setCopied] = useState(null)
  useEffect(() => { if (!copied) return undefined; const timer = setTimeout(() => setCopied(null), 1600); return () => clearTimeout(timer) }, [copied])
  const copy = (id, text) => navigator.clipboard?.writeText(text).then(() => setCopied(id), () => {})
  return [copied, copy]
}

const hostOf = (url) => { try { return new URL(url).host.replace(/^www\./, '') } catch { return url } }

// Typing "/" anywhere outside a field jumps to the search box, as on most guide sites.
const useSlashFocus = (ref) => useEffect(() => {
  const onKey = (event) => {
    if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) return
    const target = event.target
    if (target?.isContentEditable || /^(input|textarea|select)$/i.test(target?.tagName ?? '')) return
    event.preventDefault()
    ref.current?.focus()
  }
  document.addEventListener('keydown', onKey)
  return () => document.removeEventListener('keydown', onKey)
}, [ref])

/** Every account the brand keeps, searchable and filtered by kind, each link ready to copy. */
const SocialProfiles = ({ brand }) => {
  const accounts = socialOf(brand)
  const [query, setQuery] = useState('')
  const [kind, setKind] = useState('all')
  const [copied, copy] = useCopied()
  const search = useRef(null)
  useSlashFocus(search)
  const words = query.trim().toLowerCase()
  const matches = accounts.filter((account) => (kind === 'all' || account.kind === kind) && (!words || [account.label, account.handle, account.url, account.network].some((value) => value?.toLowerCase().includes(words))))
  const [shown, more] = useShort(matches, 3, 'accounts', { whole: Boolean(words) || kind !== 'all' })
  if (!accounts.length) return null
  const counts = socialCounts(brand)
  const kinds = ['all', ...SOCIAL_KINDS.filter((entry) => counts[entry])]
  return (
    <section className="panel" aria-labelledby="social-head">
      <div className="panel__head">
        <h2 id="social-head">Social profiles</h2>
        <p className="muted">Every official {brand.name} account. If it is not listed here, it is not ours.</p>
      </div>
      <div className="social__controls">
        <label className="social__search">
          <span className="visually-hidden">Search accounts</span>
          <input ref={search} type="search" value={query} placeholder="Search accounts" onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => { if (event.key === 'Escape') { setQuery(''); event.currentTarget.blur() } }} />
          {!query && <kbd aria-hidden="true">/</kbd>}
        </label>
        {kinds.length > 2 && <div className="social__filters" role="group" aria-label="Filter by kind">
          {kinds.map((entry) => <button key={entry} type="button" className="button button--quiet" aria-pressed={kind === entry} onClick={() => setKind(entry)}>{entry === 'all' ? 'All' : SOCIAL_KIND_LABELS[entry]} <span className="social__count">{counts[entry]}</span></button>)}
        </div>}
      </div>
      {shown.length ? <ul className="social__list">
        {shown.map((account) => (
          <li key={account.id} className="social__item">
            <a href={account.url} target="_blank" rel="noopener noreferrer">{account.label} ↗</a>
            <span className="social__handle">{account.handle ?? hostOf(account.url)}</span>
            <span className="social__meta">
              <span>{SOCIAL_KIND_LABELS[account.kind] ?? account.kind}</span>
              <button type="button" className="social__copy" onClick={() => copy(account.id, account.url)} aria-label={`Copy link to ${account.label}`}><span aria-live="polite">{copied === account.id ? 'Copied' : 'Copy link'}</span></button>
            </span>
          </li>
        ))}
      </ul> : <p className="muted social__empty">No account matches “{query.trim()}”.</p>}
      {more}
    </section>
  )
}

/** Answers for press and partners, and who to ask for anything else. */
const Press = ({ brand }) => {
  const { press, contact } = aboutOf(brand)
  if (!press.length && !contact.email && !contact.url) return null
  return (
    <section className="panel" aria-labelledby="press-head">
      <div className="panel__head">
        <h2 id="press-head">Media and press</h2>
        {press.length > 0 && <p className="muted">Common questions, answered.</p>}
      </div>
      <div className={press.length ? 'press' : undefined}>
        {press.length > 0 && <div className="press__faq">
          {press.map((entry, index) => <details key={index}><summary>{entry.question}</summary><p>{entry.answer}</p></details>)}
        </div>}
        {(contact.email || contact.url) && <div className="press__contact">
          <h3>Contact</h3>
          {contact.email && <a href={`mailto:${contact.email}`}>{contact.email}</a>}
          {contact.url && <a href={contact.url} target="_blank" rel="noopener noreferrer">{hostOf(contact.url)} ↗</a>}
        </div>}
      </div>
    </section>
  )
}

/** A summary's title, with the way to the section that has all of it. */
const PartHead = ({ title, link, view, go }) => (
  <div className="part-head">
    <h2>{title}</h2>
    {go && <button type="button" className="link part-head__link" onClick={() => go(view)}>{link} <span aria-hidden="true">→</span></button>}
  </div>
)

const BACKGROUNDS = ['reverse', 'paper', 'light', 'primary', 'ink']

export const Overview = ({ brand, base = brand, fonts, source, revision, onRevision, openManual, openFleet, go }) => {
  const [familyId, setFamily] = useState(brand.families?.[0]?.id)
  const [layout, setLayout] = useState('horizontal')
  const optional = brand.wordmark?.optionalSubtext
  const [wordmarkEnabled, setWordmarkEnabled] = useState(true)
  const drawingFamily = optional ? (wordmarkEnabled ? optional.withFamily : optional.withoutFamily) : familyId
  const [background, setBackground] = useState('reverse')
  const colours = (brand.logoColours ?? []).filter((key) => key !== 'currentColor')
  const backgroundHex = colour(brand, background)
  const [logoColour, setLogoColour] = useState(colours[0])
  const [wordmarkColour, setWordmarkColour] = useState(optional?.colour ?? colours.find((key) => key !== colours[0] && isDark(colour(brand, key))) ?? colours[0])
  // A white logo on a white stage is invisible: when the ground changes, pick a colour that reads.
  const pickBackground = (value) => {
    setBackground(value)
    const dark = isDark(colour(brand, value))
    const readable = (key) => {
      const current = colour(brand, key)
      return dark === isDark(current) || current.toLowerCase() === colour(brand, value).toLowerCase()
        ? colours.find((entry) => isDark(colour(brand, entry)) !== dark && colour(brand, entry).toLowerCase() !== colour(brand, value).toLowerCase()) ?? colours[0]
        : key
    }
    setLogoColour(readable(logoColour))
    setWordmarkColour(readable(wordmarkColour))
  }
  const [swatches, moreSwatches] = useShort(colourEntries(brand), 9, 'colours')
  // A brand of signatures paints its symbol in a colourway; its space and sizes may be written as rules.
  const way = brand.defaultColourway ?? Object.keys(brand.colourways ?? {})[0]
  const rules = guidanceOf(brand)
  const space = clearSpaceOf(rules, { key: 'symbol' })
  const clearspace = space.given ? space.measure : brand.lockup?.clearspaceRecommendation
  const sizes = minimumSizesOf(rules, { key: 'symbol' })
  const minimum = sizes.length ? sizes.map(sizeInWords).join('; ') : [brand.lockup?.minimumHorizontalWidthPx && `${brand.lockup.minimumHorizontalWidthPx} px wide (horizontal)`, brand.lockup?.minimumSymbolHeightPx && `${brand.lockup.minimumSymbolHeightPx} px tall (symbol)`].filter(Boolean).join(', ')
  const ctx = { brand }
  const symbolOnly = layout === 'symbol' || (!optional && !wordmarkEnabled)
  const make = () => (symbolOnly ? symbolDocument(ctx, { colourKey: logoColour }) : logoDocument(ctx, {
    family: drawingFamily, layout, colourKey: logoColour,
    ...(optional ? { subtextColour: wordmarkColour } : { wordmarkColour })
  }))
  const svg = brand.families?.length ? make() : null
  const name = symbolOnly ? `${brand.id}-symbol-${logoColour}` : `${drawingFamily}-${layout}-${logoColour}${wordmarkEnabled ? `-wordmark-${wordmarkColour}` : ''}`

  return (
    <div className="view overview">
      {!brand.families?.length ? <SignatureStage brand={brand} fonts={fonts} openManual={openManual} /> : (
      <section className="panel stage-panel" aria-label="Logo preview">
        <div className="stage" style={{ background: backgroundHex }}>
          <SvgImage svg={svg} alt={`${brand.name} ${layout} logo`} className={`stage__art stage__art--${layout}`} />
        </div>
        <div className="toolbar">
          {!optional && brand.families?.length > 1 && (
            <Field label="Name">
              <Segmented label="Family" value={familyId} options={brand.families.map((entry) => ({ value: entry.id, label: entry.id }))} onChange={setFamily} />
            </Field>
          )}
          <Field label="Layout">
            <Select value={layout} onChange={setLayout} options={['horizontal', 'stacked', 'symbol'].map((value) => ({ value, label: value.charAt(0).toUpperCase() + value.slice(1) }))} />
          </Field>
          <div className="field">
            <span className="field__label">Wordmark</span>
            <label className="wordmark-toggle"><input type="checkbox" checked={wordmarkEnabled} disabled={layout === 'symbol'} onChange={(event) => setWordmarkEnabled(event.target.checked)} aria-label="Show the wordmark" /><span>Show</span></label>
          </div>
          <Field label="Colour">
            <div className="chips" role="group" aria-label="Logo colour">
              {colours.map((key) => <button key={key} type="button" className="chip" aria-label={colourName(brand, key)} aria-pressed={logoColour === key} title={colourName(brand, key)} style={{ background: colour(brand, key) }} onClick={() => setLogoColour(key)} />)}
            </div>
          </Field>
          {wordmarkEnabled && layout !== 'symbol' && <div className="field">
            <span className="field__label">Wordmark colour</span>
            <div className="chips" role="group" aria-label="Wordmark colour">
              {colours.map((key) => <button key={key} type="button" className="chip" aria-label={colourName(brand, key)} aria-pressed={wordmarkColour === key} title={colourName(brand, key)} style={{ background: colour(brand, key) }} onClick={() => setWordmarkColour(key)} />)}
            </div>
          </div>}
          <Field label="Background (preview only)">
            <div className="chips" role="group" aria-label="Background">
              {BACKGROUNDS.map((role) => <button key={role} type="button" className="chip" aria-label={colourName(brand, role)} aria-pressed={background === role} title={colourName(brand, role)} style={{ background: colour(brand, role) }} onClick={() => pickBackground(role)} />)}
            </div>
          </Field>
          <Downloads make={make} name={name} width={2048} />
        </div>
      </section>
      )}

      {go && <nav className="overview-go" aria-label="Get the files">
        <button type="button" className="button button--quiet" onClick={() => go('logos')}>All logo files</button>
        <button type="button" className="button button--quiet" onClick={() => go('kit')}>Download the kit</button>
      </nav>}

      {!revision && <History brand={brand} fonts={fonts} logo={brand.families?.length ? { family: brand.families[0].id, layout: 'horizontal', colourKey: brand.rasterColours?.[0] ?? 'black' } : { signature: brand.signatures?.[0]?.id, colourway: brand.defaultColourway }} />}

      <About brand={brand} />

      <section className="split">
        <div className="panel">
          <PartHead title="Colour" view="colour" link="Print values, tints and contrast" go={go} />
          <div className="palette" style={{ '--columns': evenColumns(swatches.length, 5) }}>
            {swatches.map(({ key, name, hex, roles, own }) => (
              <button key={`${own ? 'role' : 'colour'}-${key}`} type="button" className="swatch" onClick={() => copyText(hex)} title="Copy hex value">
                <span className="swatch__fill" style={{ background: hex, color: isDark(hex) ? '#fff' : '#000' }}>{roles.join(' · ')}</span>
                <strong>{name}</strong>
                <code>{hex}</code>
                <code>RGB {(rgb(hex) ?? []).join(', ')}</code>
              </button>
            ))}
          </div>
          {moreSwatches}
        </div>
        <div className="panel">
          <PartHead title="Typography" view="typography" link="Weights and type scale" go={go} />
          <Typography key={brand.id} brand={brand} source={source} summary />
        </div>
      </section>

      {openFleet && !revision && <section className="panel overview-fleet">
        <img src={pickupExample.preview} loading="lazy" alt="Charcoal pickup with the provincial signature and fleet number on the tailgate" />
        <div>
          <p className="muted">British Columbia · 1977 Visual Identity Program</p>
          <h2>Fleet markings</h2>
          <p>Explore the G17 pickup, compare two Chevrolet C10 models and turn your camera view into an editable SVG.</p>
          <button type="button" className="button" onClick={openFleet}>Open the G17 pickup</button>
        </div>
      </section>}

      {brand.logoPolicy?.standaloneSymbol !== false && <section className="panel">
        <h2>Symbol</h2>
        <div className="symbol-row">
          {['standard', 'micro'].filter((size) => size === 'standard' || brand.symbol.microRadius != null || brand.symbol.microPaths).map((size) => (
            <figure key={size} className="symbol-tile" style={colours.length || !way ? undefined : { background: groundOf(brand, way) }}>
              <SvgImage svg={symbolDocument({ brand }, { ...(colours.length || !way ? { colourKey: brand.rasterColours?.[0] ?? colours[0] ?? 'ink' } : { colourway: way }), micro: size === 'micro' })} alt={`${size} symbol`} />
              <figcaption>{size === 'micro' ? 'Micro, for favicons' : 'Standard'}</figcaption>
            </figure>
          ))}
          <dl className="facts">
            <div><dt>Canvas</dt><dd>{brand.symbol.viewBox[2]} × {brand.symbol.viewBox[3]} units</dd></div>
            {brand.symbol.centres && <div><dt>Elements</dt><dd>{brand.symbol.centres.length}{brand.symbol.rows ? `, rows ${brand.symbol.rows.join(' / ')}` : ''}</dd></div>}
            {brand.symbol.horizontalPitch && <div><dt>Spacing</dt><dd>{brand.symbol.horizontalPitch} units centre to centre</dd></div>}
            {clearspace && <div><dt>Clearspace</dt><dd>{clearspace}</dd></div>}
            {minimum && <div><dt>Minimum</dt><dd>{minimum}</dd></div>}
          </dl>
        </div>
      </section>}
      <LogoStory brand={brand} />
      <SocialProfiles brand={brand} />
      <Press brand={brand} />
      {brand.organization && <section className="panel">
        <h2>One institution with named departments</h2>
        <p>{brand.organization.naming?.note}</p>
        <a className="button" href={`?brand=${encodeURIComponent(brand.id)}&view=organization${new URLSearchParams(globalThis.location?.search ?? '').has('share') ? '&share=1' : ''}`}>Set department names ↗</a>
      </section>}
      <OrganizationSources brand={brand} />
    </div>
  )
}
