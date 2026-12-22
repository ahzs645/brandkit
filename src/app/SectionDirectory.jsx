import { useRef, useState } from 'react'

// The caller passes the same filtered sections as the tabs, including their
// brand-specific labels. No workshop routes are exposed in a shared view.
const groups = {
  Identity: {
    overview: 'Try logo combinations and read the brand story.',
    revisions: 'Compare proposals with the approved identity.',
    logos: 'Find logo layouts, colour variants and usage examples.',
    products: 'See how product names and icons relate to the parent logo.',
    organization: 'Find department names and their signatures.',
    colour: 'Copy colour values and check text contrast.',
    rules: 'Read and write the rules: voice, spacing, partners, grids and more.',
    typography: 'Try the typefaces and compare sizes and weights.'
  },
  'Graphics and media': {
    patterns: 'Compare repeating tiles with fixed compositions.',
    imagery: 'Crop, treat and sign a photograph for export.',
    motion: 'Play animation studies and inspect their timing.',
    maps: 'Preview map colours, markers and data scales.',
    web: 'Preview the interface theme and get code and assets.'
  },
  Mockups: {
    vehicles: 'Place logos, fleet lettering and wraps on a 3D vehicle.',
    clothing: 'Try prints, patches and embroidery on shirts and hoodies.',
    devices: 'Frame screenshots for a presentation or social post.'
  },
  'Documents and files': {
    templates: 'Fill in cards, stationery, banners and slides.',
    documents: 'Write a document and download Word or PDF.',
    pack: 'Prepare a welcome guide and brand reference for a client.',
    printer: 'Arrange cards on sheets and check print alignment.',
    extension: 'Open the custom tool supplied with this brand.',
    guidebook: 'Set the whole guide in one of several layouts and export it.',
    guide: 'Read the brand guide or generate a new edition.',
    kit: 'Choose a set of files to download together as a ZIP.'
  },
  Workshop: {
    brands: 'Add, update or remove brand packs in this browser.',
    setup: 'Browse guides and open the components, designs and settings they show.',
    brand: 'Edit the current colours, type and brand settings.',
    new: 'Create a starter identity with a name and a colour.',
    manuals: 'Browse historical identity manuals and reuse their pages.'
  }
}

export const SectionDirectory = ({ entries, view, go }) => {
  const dialog = useRef(null)
  const search = useRef(null)
  const [query, setQuery] = useState('')
  const matches = Object.entries(groups).map(([name, descriptions]) => ({
    name, pages: entries.filter(({ id, label }) => descriptions[id] &&
      query.toLowerCase().trim().split(/\s+/).every((word) => `${name} ${label} ${descriptions[id]}`.toLowerCase().includes(word)))
      .map((entry) => ({ ...entry, description: descriptions[entry.id] }))
  })).filter(({ pages }) => pages.length)
  // On a phone, focusing the search would raise the keyboard over the list: there the section being
  // shown takes focus instead, which also brings it into view.
  const open = () => {
    dialog.current.showModal()
    const touch = globalThis.matchMedia?.('(pointer: coarse)').matches
    const first = touch && dialog.current.querySelector('.directory__groups [aria-current]')
    ;(first || (touch ? dialog.current : search.current)).focus()
  }
  return <>
    <button type="button" className="directory-toggle" aria-haspopup="dialog" onClick={open}>
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
        {[1, 9].flatMap((x) => [1, 9].map((y) => <rect key={x + '-' + y} x={x} y={y} width="6" height="6" rx="1.4" />))}
      </svg>All sections
    </button>
    <dialog ref={dialog} className="directory" tabIndex={-1} aria-labelledby="directory-title" onClose={() => setQuery('')}
      onKeyDown={(event) => { if (event.key === 'Escape') { event.preventDefault(); dialog.current.close() } }}
      onClick={(event) => { if (event.target === dialog.current) dialog.current.close() }}>
      <div>
        <header>
          <h2 id="directory-title">All sections</h2>
          <button type="button" className="button button--quiet icon-button" aria-label="Close sections" onClick={() => dialog.current.close()}>×</button>
          <input type="search" ref={search} aria-label="Search sections" placeholder="Find a section or task…" value={query} onChange={(event) => setQuery(event.target.value)} />
        </header>
        <div className="directory__groups" data-searching={query.trim() ? '' : undefined}>
          {matches.map(({ name, pages }) => <section key={name}>
            <h3>{name}</h3>
            {pages.map(({ id, label, description }) => <button key={id} type="button" aria-current={view === id ? 'page' : undefined}
              onClick={() => { dialog.current.close(); go(id) }}>
              <strong>{label}</strong><span>{description}</span>
            </button>)}
          </section>)}
          {!matches.length && <p role="status">No matching sections. Try another word.</p>}
        </div>
      </div>
    </dialog>
  </>
}
