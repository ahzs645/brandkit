import { hasProvinceFleet } from '../engine/workspace-sections.js'
import { pickupExample, studyForTemplate } from '../mockups/province-fleet.js'
import { fill } from '../engine/brand.js'

// A guide refers to stable component IDs. Resolve these against the active
// brand and its visible sections before exposing any destination.
export const componentKey = ({ view, id, study }) => [view, study ? 'study' : 'item', study || id || ''].join('/')
const title = (item) => item.label ?? item.name ?? item.title ?? item.id

export const guideTargets = (brand, entries, examples = []) => {
  const targets = new Map()
  const add = (target) => targets.set(componentKey(target), target)
  for (const { id: view, label } of entries) {
    if (['guide', 'pack', 'printer', 'extension'].includes(view)) continue
    add({ view, label })
    const items = { templates: brand.templates, patterns: brand.patterns, products: brand.products?.items }[view]
    for (const item of items ?? []) add({ view, id: item.id, label: fill(brand, title(item)), group: label })
    if (view === 'logos') {
      for (const family of brand.families ?? []) {
        for (const layout of [
          'horizontal',
          'stacked',
          'wordmark',
          ...(family.stackedWordmark ? ['wordmark-stacked'] : [])
        ]) {
          add({
            view,
            id: family.id + '/' + layout,
            label: (family.label ?? family.id) + ' · ' + layout.replaceAll('-', ' '),
            group: label
          })
        }
      }
      if (brand.families?.length) add({ view, id: 'symbol', label: 'Symbol', group: label })
      for (const item of brand.icons?.items ?? [])
        add({ view, id: 'icon/' + item.id, label: title(item), group: 'Supporting icons' })
    }
    for (const example of examples) if (example.view === view) add({ ...example, group: label })
  }
  return targets
}

const bounds = (brand, e) => {
  if (e.transform) return
  const width =
    e.type === 'symbol' && brand.symbol?.viewBox
      ? (e.height * brand.symbol.viewBox[2]) / brand.symbol.viewBox[3]
      : e.type === 'swatches'
        ? e.width + ((e.colours?.length ?? 1) - 1) * e.step
        : e.width
  const height = e.height ?? (e.type === 'misuse' ? width * 0.6 : null)
  if ([e.x, e.y, width, height].every(Number.isFinite) && width > 0 && height > 0)
    return { x: e.x, y: e.y, width, height }
}

export const pageConnections = (brand, book, page, targets) => {
  const links = new Map(),
    spots = []
  const connect = (view, id, element) => {
    const target = targets.get(componentKey({ view, id })) ?? targets.get(componentKey({ view }))
    if (!target) return
    links.set(componentKey(target), target)
    const rect = element && bounds(brand, element)
    if (rect) spots.push({ ...rect, target })
  }
  for (const e of page.elements ?? []) {
    if (e.type === 'nested' && typeof e.src === 'string') {
      const [view, ...parts] = e.src.split('/')
      const study =
        view === 'templates' && hasProvinceFleet(brand) && targets.has(componentKey({ view: 'vehicles' }))
          ? studyForTemplate(brand.templates?.find((template) => template.id === parts.join('/')))
          : null
      if (study) {
        // Retain the 2D template link. Clicking the drawing opens the exact
        // camera, including when two illustrations use the same vehicle.
        connect(view, parts.join('/'))
        links.set(componentKey(study), study)
        const rect = bounds(brand, e)
        if (rect) spots.push({ ...rect, target: study })
      } else if (view === 'icons') connect('logos', 'icon/' + parts.join('/'), e)
      else if (
        ['templates', 'patterns', 'products', 'logos', 'imagery', 'vehicles', 'clothing', 'devices', 'web'].includes(
          view
        )
      )
        connect(view, parts.join('/'), e)
    } else if (e.type === 'logo')
      connect('logos', (e.family ?? brand.families?.[0]?.id) + '/' + (e.layout ?? 'horizontal'), e)
    else if (['symbol', 'symbolConstruction'].includes(e.type)) connect('logos', 'symbol', e)
    else if (e.type === 'misuse') connect('logos', null, e)
    else if (e.type === 'swatches') connect('colour', null, e)
  }
  const name = page.name ?? page.title ?? ''
  if (/typograph|typeface|type scale|fonts/i.test(name)) connect('typography')
  if (/colou?r|palette/i.test(name)) connect('colour')
  if (/imagery|photograph/i.test(name)) connect('imagery')
  if (/^(files|downloads)/i.test(name)) connect('kit')
  if (/logo|lockup|clear ?space|signature/i.test(name) && ![...links.values()].some((t) => t.view === 'logos'))
    connect('logos')
  if (hasProvinceFleet(brand) && page.sources?.some((source) => source.book === 'general' && source.page === 'G17')) {
    const pickup = targets.get('vehicles/study/g17-pickup') ?? targets.get('vehicles/item/bc-g17-pickup')
    if (pickup && !links.has(componentKey(pickup))) links.set(componentKey(pickup), { ...pickupExample, group: pickup.group, sourcePage: 'G17' })
  }
  const key = book + '/' + page.id
  const selected = brand.guide?.componentLinks?.[key]
  const custom = Array.isArray(selected) ? selected.filter((id) => typeof id === 'string') : []
  for (const id of custom) if (targets.has(id)) links.set(id, targets.get(id))
  return { key, links: [...links.values()], spots, custom }
}

export const withGuideLinks = (brand, key, values) => {
  const componentLinks = { ...brand.guide?.componentLinks }
  if (values.length) componentLinks[key] = [...new Set(values)]
  else delete componentLinks[key]
  return { ...brand, guide: { ...brand.guide, componentLinks } }
}
