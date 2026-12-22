import { Select } from '../ui/Select.jsx'
// The library a 3D mockup chooses its model from: search, a category filter, favourites and
// recently used first, each model a card with a render of its own source mesh. Vehicles and
// Clothing both use it, so a garment or a vehicle added to brandkit appears the same way.
//
//   items: [{ id, label, category, detail, creator, thumbnail, keywords? }]

import { useMemo, useState } from 'react'

const readPreferences = (key) => {
  try { return JSON.parse(localStorage.getItem(key)) ?? {} } catch { return {} }
}
const known = (items, value) => (Array.isArray(value) ? [...new Set(value)].filter((id) => items.some((item) => item.id === id)).slice(0, 20) : [])

export const ModelCatalog = ({ items, value, disabled, onChange, preferenceKey, noun = ['model', 'models'], all = 'All models', placeholder = 'Search…', label = 'Model library' }) => {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState(all)
  const [favouritesOnly, setFavouritesOnly] = useState(false)
  const [favourites, setFavourites] = useState(() => known(items, readPreferences(preferenceKey).favourites))
  const [recent, setRecent] = useState(() => known(items, readPreferences(preferenceKey).recent))
  const categories = useMemo(() => [all, ...new Set(items.map((item) => item.category))], [items, all])
  const persist = (nextFavourites, nextRecent) => { try { localStorage.setItem(preferenceKey, JSON.stringify({ favourites: nextFavourites, recent: nextRecent })) } catch { /* Optional preferences; project saving reports its own errors. */ } }
  const order = (id) => (recent.includes(id) ? recent.indexOf(id) : 99)
  const matches = useMemo(() => items.filter((item) => {
    const text = `${item.label} ${item.detail ?? ''} ${item.category} ${item.creator ?? ''} ${item.keywords ?? ''}`.toLowerCase()
    return (!query.trim() || query.toLowerCase().trim().split(/\s+/).every((word) => text.includes(word)))
      && (category === all || item.category === category) && (!favouritesOnly || favourites.includes(item.id))
  }).sort((a, b) => order(a.id) - order(b.id)), [items, query, category, favourites, recent, favouritesOnly, all]) // eslint-disable-line react-hooks/exhaustive-deps
  const choose = (id) => { const next = [id, ...recent.filter((other) => other !== id)].slice(0, 10); setRecent(next); persist(favourites, next); onChange(id) }
  const toggle = (id) => { const next = favourites.includes(id) ? favourites.filter((other) => other !== id) : [...favourites, id]; setFavourites(next); persist(next, recent) }
  const [one, many] = noun
  return <div className="model-catalog" aria-label={label}>
    {items.length > 4 && <>
      <label className="field"><span className="field__label">Search {many}</span><input type="search" value={query} placeholder={placeholder} onChange={(event) => setQuery(event.target.value)} /></label>
      <div className="model-catalog__filters">
        {categories.length > 2 ? <Select aria-label={`${one[0].toUpperCase()}${one.slice(1)} category`} value={category} onChange={setCategory} options={categories} /> : <span />}
        <button type="button" className="button button--quiet" aria-pressed={favouritesOnly} onClick={() => setFavouritesOnly(!favouritesOnly)}>★ Favourites</button>
      </div>
    </>}
    <p className="field__hint">{matches.length} {matches.length === 1 ? one : many}{items.length > 4 ? ' · recently used first' : ''}</p>
    <div className="model-catalog__cards">{matches.map((item) => <div key={item.id} className="model-catalog__card" data-selected={value === item.id}>
      <button type="button" disabled={disabled} className="model-catalog__choose" aria-label={`Choose ${item.label}`} aria-pressed={value === item.id} onClick={() => choose(item.id)}>
        {item.thumbnail ? <img src={item.thumbnail} alt={`${item.label}, rendered from its original 3D model`} loading="lazy" /> : <span className="model-catalog__blank">No preview yet</span>}<strong>{item.label}</strong>{item.detail && <span>{item.detail}</span>}<small>{item.origin ?? `${item.reference ? 'Reference study' : 'Imported 3D'} · ${item.creator}`}</small>
      </button>
      {items.length > 4 && <button type="button" className="model-catalog__favourite" aria-pressed={favourites.includes(item.id)} aria-label={`Favourite ${item.label}`} onClick={() => toggle(item.id)}>{favourites.includes(item.id) ? '★' : '☆'}</button>}
    </div>)}</div>
    {!matches.length && <p className="field__hint">No {many} match. Try another search or category.</p>}
  </div>
}
