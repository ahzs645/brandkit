import { useMemo, useState } from 'react'
import { bookFor } from '../../mockups/manual-fleet.js'
import { productDocument } from '../../engine/products.js'
import { guidePages, guideSheets } from '../../engine/guide.js'
import { componentKey, guideTargets, pageConnections, withGuideLinks } from '../guide-components.js'
import { manualsOf } from '../brand-manuals.js'
import { guideExamples } from '../guide-examples.js'
import { Select, SvgImage } from '../ui.jsx'
import { GuideLinks, OpenArrow } from './GuideLinks.jsx'
import './setup.css'

const GuideTile = ({ item, targets, open, read, save }) => {
  const { page, book, connections } = item
  const { custom, links, key } = connections
  const [choice, setChoice] = useState('')
  const [message, setMessage] = useState('')
  const change = (values) => {
    try {
      save(key, values)
      setChoice('')
      setMessage('Links saved in this browser.')
    } catch (error) {
      setMessage(error.message)
    }
  }
  const options = Array.from(targets, ([value, link]) => ({ value, label: link.label, group: link.group })).filter(
    (o) => !links.some((link) => componentKey(link) === o.value)
  )
  const svg = useMemo(() => {
    try {
      return page.render()
    } catch {
      return null
    }
  }, [page])
  return (
    <article className="setup-tile">
      <button type="button" className="setup-tile__open" onClick={() => read(book, page.id)} aria-label={'Read ' + item.label}>
        <span className="setup-tile__art">{svg ? <SvgImage svg={svg} /> : <span>Preview unavailable</span>}</span>
        <span className="setup-tile__head">
          <strong>{item.label}</strong>
          <OpenArrow />
        </span>
      </button>
      <GuideLinks links={links} open={open} compact />
      {save && (
        <details className="setup-editor">
          <summary>Link components</summary>
          <div>
            {custom.map((id) => (
              <button className="link" type="button" key={id} onClick={() => change(custom.filter((k) => k !== id))}>
                Remove {targets.get(id)?.label ?? 'unavailable link'} ×
              </button>
            ))}
            <Select
              aria-label={'Component for ' + item.label}
              value={choice}
              options={options}
              placeholder="Choose a component…"
              onChange={setChoice}
            />
            <button type="button" className="button button--quiet" disabled={!choice} onClick={() => change([...custom, choice])}>
              Add link
            </button>
            <small>
              {message || 'Links appear below the guide page. Saving also keeps your current brand edits in this browser.'}
            </small>
          </div>
        </details>
      )}
    </article>
  )
}

const ProductTile = ({ item, open }) => (
  <article className="setup-tile">
    <button
      type="button"
      className="setup-tile__open"
      onClick={() => open(item)}
      aria-label={'Open ' + item.label + ' in ' + item.group}
    >
      <span className="setup-tile__art setup-tile__product">{item.svg ? <SvgImage svg={item.svg} /> : item.label}</span>
      <span className="setup-tile__head">
        <strong>{item.label}</strong>
        <OpenArrow />
      </span>
      <span className="setup-tile__detail">{item.detail || 'Product name, logo and colours'}</span>
    </button>
  </article>
)

const ExampleTile = ({ item, open, go }) => {
  const extra = item.view === 'devices' ? 'screens' : 'artwork'
  return (
    <article className="setup-tile">
      <button
        type="button"
        className="setup-tile__open"
        onClick={() => open(item)}
        aria-label={'Open ' + item.label + ' in ' + item.group}
      >
        <span className="setup-tile__art">
          {item.preview ? <img src={item.preview} alt="" loading="lazy" /> : <span>{item.group}</span>}
        </span>
        <span className="setup-tile__head">
          <strong>{item.label}</strong>
          <OpenArrow />
        </span>
        {item.detail && <span className="setup-tile__detail">{item.detail}</span>}
      </button>
      <div className="setup-actions">
        <button type="button" className="link" onClick={() => open(item)}>
          Configure
        </button>
        <button type="button" className="link" onClick={() => open({ ...item, task: extra })}>
          {extra === 'screens' ? 'Screens' : 'Artwork'}
        </button>
        {item.view === 'vehicles' && (
          <button type="button" className="link" onClick={() => open({ ...item, task: 'review' })}>
            Exports
          </button>
        )}
        {item.sourcePage && (
          <button type="button" className="link" onClick={() => go('manuals', { guide: bookFor(item.sourcePage), page: item.sourcePage })}>
            {item.sourcePage}
          </button>
        )}
      </div>
    </article>
  )
}

export const Setup = ({ brand, fonts, entries, open, read, go, saveBrand }) => {
  const [section, setSection] = useState(() => new URLSearchParams(location.search).get('section') || 'all')
  const [search, setSearch] = useState(() => new URLSearchParams(location.search).get('find') || '')
  const update = (filter, text) => {
    setSearch(text)
    setSection(filter)
    const url = new URL(location.href)
    for (const [key, value] of [
      ['section', filter === 'all' ? '' : filter],
      ['find', text]
    ])
      if (value) url.searchParams.set(key, value)
      else url.searchParams.delete(key)
    history.replaceState(null, '', url)
  }
  const { targets, groups } = useMemo(() => {
    const examples = guideExamples(brand, fonts, entries)
    const targets = guideTargets(brand, entries, examples)
    const groups = []
    const ctx = { brand, fonts }
    if (entries.some((e) => e.id === 'guide')) {
      for (const [book, name, pages] of [
        ['guide', 'Brand guide', guidePages(ctx)],
        ['sheets', 'Reference sheets', guideSheets(ctx)]
      ]) {
        if (!pages.length) continue
        groups.push({
          id: book,
          name,
          items: pages.map((page) => ({
            page,
            book,
            label: page.name ?? page.title ?? page.id,
            connections: pageConnections(brand, book, page, targets)
          }))
        })
      }
    }
    for (const id of ['vehicles', 'clothing', 'devices']) {
      const items = examples.filter((example) => example.view === id)
      if (items.length) groups.push({ id, name: items[0].group, items })
    }
    const products = Array.from(targets.values()).filter((target) => target.view === 'products' && target.id)
    if (products.length) {
      const items = products.map((target) => {
        let svg
        try {
          svg = productDocument(ctx, { product: target.id })
        } catch {
          /* The product remains accessible without artwork. */
        }
        return { ...target, svg, detail: brand.products.items.find((entry) => entry.id === target.id)?.descriptor }
      })
      groups.push({ id: 'products', name: items[0].group, items })
    }
    return { targets, groups }
  }, [brand, fonts, entries])
  const active = groups.some((g) => g.id === section) ? section : 'all'
  const visible = groups
    .filter((g) => active === 'all' || g.id === active)
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => {
        const names = item.connections?.links.map((l) => l.label) ?? []
        const text = [group.name, item.label, item.detail, ...names].join(' ').toLowerCase()
        return search
          .trim()
          .toLowerCase()
          .split(/\s+/)
          .every((word) => text.includes(word))
      })
    }))
    .filter((g) => g.items.length)
  return (
    <div className="view setup">
      <div className="setup-intro">
        <div>
          <span className="muted">{brand.name} / Setup</span>
          <h1>Guides</h1>
          <p className="muted">
            Read a page or open the settings behind an example. Mockups open as copies so your draft stays intact.
          </p>
        </div>
        <div className="row">
          <button className="button button--quiet" type="button" onClick={() => go('brand')}>
            Brand settings
          </button>
          {manualsOf(brand).length > 0 && <button className="button button--quiet" type="button" onClick={() => go('manuals')}>
            Manual library
          </button>}
          {entries.some((e) => e.id === 'vehicles') && (
            <button className="button" type="button" onClick={() => go('vehicles')}>
              Set up a vehicle
            </button>
          )}
        </div>
      </div>
      <div className="setup-tools">
        <div role="group" aria-label="Guide category">
          {[{ id: 'all', name: 'All' }, ...groups].map((g) => (
            <button type="button" key={g.id} aria-pressed={active === g.id} onClick={() => update(g.id, '')}>
              {g.name}
            </button>
          ))}
        </div>
        <input
          type="search"
          placeholder="Search guides and components…"
          aria-label="Search guides"
          value={search}
          onChange={(e) => update(active, e.target.value)}
        />
      </div>
      {visible.map((group) => (
        <section key={group.id} className="setup-group" aria-label={group.name}>
          <header>
            <h2>{group.name}</h2>
            <span className="muted">{group.items.length}</span>
          </header>
          <div className="setup-grid">
            {group.items.map((item) =>
              item.page ? (
                <GuideTile
                  key={item.page.id}
                  {...{ item, targets, open, read }}
                  save={saveBrand && ((key, values) => saveBrand(withGuideLinks(brand, key, values)))}
                />
              ) : item.view === 'products' ? (
                <ProductTile key={componentKey(item)} item={item} open={open} />
              ) : (
                <ExampleTile key={componentKey(item)} item={item} open={open} go={go} />
              )
            )}
          </div>
        </section>
      ))}
      {!visible.length && (
        <div className="panel" role="status">
          {groups.length ? (
            <>
              <p>No guides match this search.</p>
              <button type="button" className="link" onClick={() => update('all', '')}>
                Show all guides
              </button>
            </>
          ) : (
            <p>Enable a studio in Brand settings to see its examples here.</p>
          )}
        </div>
      )}
    </div>
  )
}
