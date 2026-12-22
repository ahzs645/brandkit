// Maps: how the brand's maps look (brand.maps). Each basemap theme as a schematic map, with the
// colour of every kind of feature in it, then the overlays, markers, areas and ramps a map draws
// over the basemap, and the rules. Downloads: a theme's preview, the themes as JSON and as a
// MapLibre module, and the basemap's own style recoloured in a theme (fetched from its host).

import { Suspense, lazy, useMemo, useState } from 'react'
import { MAP_SLOTS, defaultMapTheme, mapColour, mapIconMarkup, mapIconSvg, mapIcons, mapMarkerSvg, mapPreviewSvg, mapThemeModule, mapThemes, mapTokens, themeMapStyle } from '../../engine/maps.js'
import { download } from '../../export/render.js'
import { copyText as copy, Segmented } from '../ui.jsx'
import { Loading } from '../../ui/Loading.jsx'
import './maps.css'

// geo-toolkit's MapLibre map, fetched only when the live map is opened.
const LiveMap = lazy(() => import('./LiveMap.jsx'))

const json = (value) => `${JSON.stringify(value, null, 2)}\n`

const Swatch = ({ value, label, note }) => (
  <div className="map-swatch">
    <span className="map-swatch__chip" style={{ background: value }} aria-hidden="true" />
    <span className="map-swatch__text">
      <strong>{label}</strong>
      {note && <span className="muted">{note}</span>}
    </span>
    <button type="button" className="copyable" title="Copy" onClick={() => copy(value)}>{value}</button>
  </div>
)

const Icon = ({ brand, icon, colour, size = 22 }) => <svg className="map-icon" viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" dangerouslySetInnerHTML={{ __html: mapIconMarkup(brand, icon, { colour }) }} />

const Ramp = ({ stops }) => <span className="map-ramp" style={{ background: `linear-gradient(90deg, ${stops.join(', ')})` }} aria-hidden="true" />

export const Maps = ({ brand }) => {
  const maps = brand.maps
  const themes = useMemo(() => mapThemes(brand), [brand])
  const [selected, setSelected] = useState(() => defaultMapTheme(brand))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [shown, setShown] = useState('schematic')
  const icons = useMemo(() => mapIcons(brand), [brand])
  const theme = themes.find((entry) => entry.id === selected) ?? themes[0]
  const svg = useMemo(() => mapPreviewSvg(brand, theme.id), [brand, theme.id])

  const styleFile = async () => {
    setBusy(true); setError('')
    try {
      const response = await fetch(maps.basemap.style)
      if (!response.ok) throw new Error(`${maps.basemap.name ?? 'The basemap'} answered ${response.status}.`)
      download(json(themeMapStyle(await response.json(), brand, theme.id)), `${brand.id}-map-${theme.id}.style.json`)
    } catch (problem) {
      setError(`The basemap's style could not be fetched (${problem.message}). The MapLibre module does the same in your own site.`)
    } finally { setBusy(false) }
  }

  const swatches = <div className="map-swatches">
    {MAP_SLOTS.map((slot) => <Swatch key={slot.key} value={theme.colours[slot.key]} label={slot.label} note={theme.colours[slot.key] === undefined ? 'Not set' : slot.use} />)}
  </div>

  return (
    <div className="view maps-view">
      <section className="panel">
        <div className="panel__head panel__head--row">
          <div>
            <h2>Map styling</h2>
            <p className="muted">
              {maps.basemap?.name ? <>Themes recolour {maps.basemap.name}{maps.basemap.schema ? ` (${maps.basemap.schema} schema)` : ''}. </> : null}
              {maps.note}
            </p>
          </div>
        </div>
      </section>

      <section className="panel" aria-labelledby="map-theme-shown">
        <div className="panel__head panel__head--row">
          <div>
            <h2 id="map-theme-shown">{theme.label}</h2>
            {theme.use && <p className="muted">{theme.use}</p>}
          </div>
          <div className="documents-actions">
            {themes.length > 1 && <Segmented label="Map theme" value={theme.id} onChange={setSelected} options={themes.map((entry) => ({ value: entry.id, label: entry.label }))} />}
            <button type="button" className="button button--quiet" onClick={() => download(svg, `${brand.id}-map-${theme.id}.svg`)}>↓ Preview SVG</button>
            {maps.basemap?.style && <button type="button" className="button" disabled={busy} onClick={styleFile}>{busy ? '…' : '↓ MapLibre style'}</button>}
          </div>
        </div>
        {error && <p className="notice notice--error" role="alert">{error}</p>}
        {maps.basemap?.style && <div className="map-view-switch">
          <Segmented label="Preview" value={shown} onChange={setShown} options={[
            { value: 'schematic', label: 'Schematic', title: 'A made-up town in the theme, drawn here' },
            { value: 'live', label: 'Live map', title: `${maps.basemap.name ?? 'The basemap'} in the theme, drawn with geo-toolkit and MapLibre` }
          ]} />
        </div>}
        {shown === 'live' && maps.basemap?.style
          ? <Suspense fallback={<div className="map-live"><Loading shape="stage" label="Loading the map…" /></div>}><LiveMap brand={brand} themeId={theme.id} /></Suspense>
          : <div className="map-theme">
        {/* Drawn inline so the preview's labels are set in the brand's faces the app has loaded. */}
        <div className="map-preview" dangerouslySetInnerHTML={{ __html: svg }} />
        {swatches}
        </div>}
        {shown === 'live' && maps.basemap?.style && swatches}
      </section>

      {icons.length > 0 && <section className="panel">
        <div className="panel__head"><h2>Map icons</h2><p className="muted">The brand’s icons as places on a map, each in its colour. Pair each with a visible label.</p></div>
        <div className="map-icons">
          {icons.map((entry) => (
            <article key={entry.id} className="map-icon-card">
              <span className="map-icon-card__sample" style={{ background: theme.colours.ground }}>
                <span className="map-icon-card__disc" style={{ background: '#FFFFFF', borderColor: entry.colour }}><Icon brand={brand} icon={entry.icon} colour={entry.colour} /></span>
              </span>
              <div>
                <h3>{entry.label ?? entry.id}</h3>
                {entry.use && <p>{entry.use}</p>}
                <p className="muted"><code>{entry.colour}</code> · <button type="button" className="link" onClick={() => download(mapIconSvg(brand, entry.id), `${brand.id}-map-icon-${entry.id}.svg`)}>SVG</button></p>
              </div>
            </article>
          ))}
        </div>
      </section>}

      {maps.overlays?.length > 0 && <section className="panel">
        <div className="panel__head"><h2>Overlays</h2><p className="muted">Land uses the brand shades over the basemap, under roads and labels.</p></div>
        <div className="map-list">
          {maps.overlays.map((overlay) => {
            const own = theme.overlays[overlay.id]
            return (
              <article key={overlay.id} className="map-item">
                <span className="map-item__sample" style={{ background: theme.colours.ground }}>
                  <span style={{ background: own.colour, opacity: own.opacity, outline: own.outline ? `2px solid ${own.outline}` : undefined, outlineOffset: -5 }} />
                  {overlay.icon && <span className="map-item__badge" style={{ background: '#FFFFFF', borderColor: own.colour }}><Icon brand={brand} icon={overlay.icon} colour={own.colour} size={14} /></span>}
                </span>
                <div>
                  <h3>{overlay.label ?? overlay.id}</h3>
                  <p className="muted"><code>{own.colour}</code> at {Math.round(own.opacity * 100)}%{own.outline ? <>, outlined <code>{own.outline}</code></> : null} · {overlay.classes.join(', ')} from zoom {overlay.minzoom ?? 11}</p>
                  {overlay.note && <p>{overlay.note}</p>}
                </div>
              </article>
            )
          })}
        </div>
      </section>}

      {maps.markers?.length > 0 && <section className="panel">
        <div className="panel__head"><h2>Markers</h2></div>
        <div className="map-list">
          {maps.markers.map((marker) => {
            const fill = mapColour(brand, marker.fill)
            const stroke = mapColour(brand, marker.stroke) ?? '#FFFFFF'
            return (
              <article key={marker.id} className="map-item">
                <span className="map-item__sample map-item__sample--marker" style={{ background: theme.colours.ground }} dangerouslySetInnerHTML={{ __html: mapMarkerSvg(brand, marker.id) }} />
                <div>
                  <h3>{marker.label}</h3>
                  {marker.meaning && <p>{marker.meaning}</p>}
                  <p className="muted"><code>{fill}</code>{marker.icon ? <>, icon <em>{marker.icon}</em></> : null}{marker.stroke ? <> with a <code>{stroke}</code> edge</> : null}{marker.flag ? <>, flag <code>{mapColour(brand, marker.flag)}</code></> : null}</p>
                </div>
              </article>
            )
          })}
        </div>
      </section>}

      {(maps.areas?.length > 0 || maps.ramps?.length > 0) && <section className="panel">
        <div className="panel__head"><h2>Areas and data</h2></div>
        <div className="map-list">
          {(maps.areas ?? []).map((area) => {
            const own = theme.areas[area.id]
            return (
              <article key={area.id} className="map-item">
                <span className="map-item__sample" style={{ background: theme.colours.ground }}>
                  <svg viewBox="0 0 60 40" aria-hidden="true"><path d="M8 8L50 6L54 30L10 34Z" fill={own.fill ?? 'none'} fillOpacity={own.fill ? area.fillOpacity ?? 0.12 : 0} stroke={own.stroke} strokeWidth={area.width ?? 2} strokeOpacity={area.opacity ?? 1} strokeDasharray={area.dash?.map((value) => value * (area.width ?? 2)).join(' ')} /></svg>
                </span>
                <div>
                  <h3>{area.label ?? area.id}</h3>
                  {area.use && <p>{area.use}</p>}
                  <p className="muted"><code>{own.stroke}</code>, {area.width ?? 2} px{area.dash ? `, dashed ${area.dash.join('/')}` : ''}{own.fill ? <>, filled <code>{own.fill}</code> at {Math.round((area.fillOpacity ?? 0.12) * 100)}%</> : null}</p>
                </div>
              </article>
            )
          })}
          {(maps.ramps ?? []).map((ramp) => (
            <article key={ramp.id} className="map-item">
              <span className="map-item__sample"><Ramp stops={theme.ramps[ramp.id]} /></span>
              <div>
                <h3>{ramp.label ?? ramp.id}</h3>
                {ramp.use && <p>{ramp.use}</p>}
                <p className="muted">{theme.ramps[ramp.id].map((stop, index) => <span key={index}>{index > 0 && ' → '}<code>{stop}</code></span>)}</p>
              </div>
            </article>
          ))}
        </div>
      </section>}

      {maps.rules?.length > 0 && <section className="panel">
        <div className="panel__head"><h2>Rules</h2></div>
        <dl className="map-rules">
          {maps.rules.map((rule) => <div key={rule.title}><dt>{rule.title}</dt><dd>{rule.text}</dd></div>)}
        </dl>
      </section>}

      <section className="panel">
        <div className="panel__head"><h2>Every theme, for a website or a map tool</h2><p className="muted">All the themes above in one file: as plain values, or as a module that recolours a MapLibre map.</p></div>
        <div className="documents-actions">
          <button type="button" className="button button--quiet" onClick={() => download(json(mapTokens({ brand })), `${brand.id}-map-themes.json`)}>↓ Themes JSON</button>
          <button type="button" className="button button--quiet" onClick={() => download(mapThemeModule({ brand }), `${brand.id}-maplibre-theme.js`)}>↓ MapLibre module</button>
        </div>
        {maps.status && <p className="notice">{maps.status}</p>}
      </section>

      {maps.basemap?.attribution && <p className="muted footnote">Basemap: {maps.basemap.attribution}</p>}
    </div>
  )
}
