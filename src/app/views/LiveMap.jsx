// The Maps tab's live map: the brand's basemap (maps.basemap.style), recoloured in the chosen
// theme by themeMapStyle(), drawn by geo-toolkit's Map (vendor/geo-toolkit, MapLibre GL) with the
// brand's markers and map icons at the sample places in maps.preview. Loaded only when asked for,
// so MapLibre is fetched only by someone who opens it.

import { useEffect, useMemo, useState } from 'react'
import { setWorkerUrl } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import { Map, MapMarker, MarkerContent, MarkerTooltip } from '@pgmaps/geo-toolkit/map'
import { Loading } from '../../ui/Loading.jsx'
import '@pgmaps/geo-toolkit/styles.css'
import { mapMarkerSvg, mapPoiSvg, mapTheme, themeMapStyle } from '../../engine/maps.js'

// MapLibre 6 runs its tile worker from a file the host serves (as in geo-toolkit's consumer example).
setWorkerUrl(workerUrl)

// Each basemap is fetched once per visit, whichever brand or theme asks for it.
const bases = new globalThis.Map()
const basemap = (url) => {
  if (!bases.has(url)) bases.set(url, fetch(url).then((response) => {
    if (!response.ok) throw new Error(`the basemap answered ${response.status}`)
    return response.json()
  }).catch((error) => { bases.delete(url); throw error }))
  return bases.get(url)
}

const Svg = ({ svg, label }) => <span className="map-live__symbol" role="img" aria-label={label} dangerouslySetInnerHTML={{ __html: svg }} />

export default function LiveMap({ brand, themeId }) {
  const maps = brand.maps
  const [base, setBase] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let live = true
    setError('')
    basemap(maps.basemap.style).then((style) => { if (live) setBase(style) }, (problem) => { if (live) setError(problem.message) })
    return () => { live = false }
  }, [maps.basemap.style])
  const theme = mapTheme(brand, themeId)
  const style = useMemo(() => (base ? themeMapStyle(base, brand, themeId) : null), [base, brand, themeId])
  // The toolkit swaps styles in place when the theme changes, keeping the camera.
  const styles = useMemo(() => (style ? { light: style, dark: style } : null), [style])
  const places = maps.preview?.places ?? []

  if (error) return <p className="notice notice--error" role="alert">The live map could not load {maps.basemap.name ?? 'its basemap'} ({error}). The schematic preview shows the same theme.</p>
  if (!styles) return <div className="map-live"><Loading shape="stage" label={`Loading ${maps.basemap.name ?? 'the basemap'}…`} /></div>
  return (
    <div className="map-live">
      <Map styles={styles} theme={theme.dark ? 'dark' : 'light'} center={maps.preview?.center ?? [0, 20]} zoom={maps.preview?.zoom ?? (maps.preview?.center ? 13 : 1.5)}
        loader="spinner" containerProps={{ 'aria-label': `${brand.name} map in the ${theme.label} theme` }}
        onCreateError={(problem) => setError(problem?.message ?? 'this browser cannot draw WebGL maps')}>
        {places.map((place, index) => (
          <MapMarker key={`${place.label}-${index}`} longitude={place.at[0]} latitude={place.at[1]}>
            <MarkerContent>
              {place.marker
                ? <Svg svg={mapMarkerSvg(brand, place.marker, { text: place.text })} label={place.label} />
                : <Svg svg={mapPoiSvg(brand, place.icon)} label={place.label} />}
            </MarkerContent>
            <MarkerTooltip>{place.label}</MarkerTooltip>
          </MapMarker>
        ))}
      </Map>
    </div>
  )
}
