import { useMemo, useState } from 'react'
import { BC_BOOKS, BC_FAMILIES, BC_FOOTNOTE } from '../../../manuals/bc/index.js'
import { ManualLibrary, pageUrlFrom } from '../../manuals/ManualLibrary.jsx'
import { manualVehicles } from '../manual-vehicles.js'
import { GuideLinks, GuideSpots } from './GuideLinks.jsx'
import { BuiltFrom } from './Sources.jsx'

const pageUrl = pageUrlFrom(`${import.meta.env.BASE_URL}manuals/bc/`)
const builderUrl = (brand, book, page) => `?${new URLSearchParams({ brand: brand?.id ?? (book.id === 'hydro' ? 'bc-hydro-1983' : 'bc-province-1977'), view: 'guide', builder: 'manual', guide: book.id, ...(page && { page: page.id }) })}`

/** Every manual book a brand cites: the `book` of each `{ book, page }` source anywhere in it. */
const citedBooks = (brand) => {
  const books = new Set()
  const walk = (value) => {
    if (Array.isArray(value)) return value.forEach(walk)
    if (!value || typeof value !== 'object') return
    if (typeof value.book === 'string' && 'page' in value) books.add(value.book)
    Object.values(value).forEach(walk)
  }
  walk(brand)
  return books
}

/**
 * Historical manuals, rebuilt as drawings. For a brand built from them, the shelf shows that
 * brand's own manuals (every book of each family it cites), with the rest a click away; a brand
 * built from none sees the whole library.
 */
const vehicleStudy = {
  G16: ['semi', 'tractor and trailer'],
  G17: ['g17-box', 'box truck'],
  V13: ['g17-box', 'box truck'],
  V14: ['tractor', 'tractor'],
  V15: ['v15-trailer', 'trailer']
}

export const Manuals = ({ brand, fonts, openBuilt, brandIndex, openStudy, inspect }) => {
  const vehicles = openStudy && inspect ? manualVehicles(brand,fonts) : null
  const [everything, setEverything] = useState(false)
  const own = useMemo(() => {
    const cited = brand ? citedBooks(brand) : new Set()
    return BC_FAMILIES.filter((family) => family.books.some((id) => cited.has(id)))
  }, [brand])
  // A studio can open a historical example outside the current brand’s family.
  const requested = new URLSearchParams(globalThis.location?.search).get('guide')
  const filtered = own.length > 0 && !everything && (!requested || own.some((family) => family.books.includes(requested)))
  const families = filtered ? own : BC_FAMILIES
  const books = filtered ? BC_BOOKS.filter((book) => own.some((family) => family.books.includes(book.id))) : BC_BOOKS
  return (
    <div className="view">
      <ManualLibrary key={filtered ? 'own' : 'all'} books={books} families={families} pageUrl={pageUrl}
        heading={filtered ? `${brand.name} manuals` : 'Manual library'}
        intro={filtered
          ? <>The manuals {brand.name} is rebuilt from. <button type="button" className="link" onClick={() => setEverything(true)}>Show every manual</button></>
          : <>Identity manuals rebuilt page by page, 1977 to 1983.{own.length > 0 && <> <button type="button" className="link" onClick={() => setEverything(false)}>Only {brand.name}’s</button></>}</>}
        footnote={BC_FOOTNOTE} urlState={{ set: { view: 'manuals' }, book: 'guide', page: 'page' }} label="Manual library"
        bookActions={book => <a className="button" href={builderUrl(brand, book)}>Use this book as a template</a>}
        pageOverlay={vehicles && ((book, page) => <GuideSpots page={page} spots={vehicles(page).spots} open={inspect} />)}
        pageAside={(book, page) => <>
          {vehicles && vehicles(page).links.length > 0 && <div className="notice">
            <strong>Explore the vehicle drawings</strong>
            {book.id === 'hydro' ? <p>Select a drawing to try a comparable vehicle with {brand.name} markings.</p> : <p>Select a drawing to open that view with its period markings. The 3D studies use estimated dimensions. Manual artwork preserves the illustrated angle.</p>}
            <GuideLinks links={vehicles(page).links} open={inspect} compact />
          </div>}
          {openStudy && vehicleStudy[page.id] && <div className="notice">
            <button type="button" className="link" onClick={() => openStudy(vehicleStudy[page.id][0])}>
              Open {vehicleStudy[page.id][1]} in Vehicles
            </button>
            <p>Applies a 3D study with {brand.name} artwork. Undo restores the previous mockup.</p>
          </div>}
          <p className="notice"><a href={builderUrl(brand, book, page)}>Edit this page as a template</a></p>{brand?.id === 'bc-hydro-1983' && book.id === 'hydro' && ['H02', 'H16'].includes(page.id) && <p className="notice"><a href={`?brand=${encodeURIComponent(brand.id)}&view=guide&connected=${page.id === 'H02' ? 'anatomy' : 'card'}`}>Inspect the connected reconstruction and original scan</a></p>}{brand?.id === 'bc-province-1977' && book.id !== 'hydro' && <p className="notice"><a href={`?brand=${encodeURIComponent(brand.id)}&view=guide&connected=gu-card`}>Inspect connected Province applications</a></p>}<BuiltFrom book={book} page={page} openBuilt={openBuilt} index={brandIndex} /></>} />
    </div>
  )
}
