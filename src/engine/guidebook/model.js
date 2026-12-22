// Everything a guidebook says, read once from the brand: the same facts whichever layout sets them.
import { lockup } from '../artwork.js'
import { colour, colourName, contrast, fill, logoOptions, luminance, paintOptions, rgb } from '../brand.js'
import { printValues } from '../colour-values.js'
import { clearSpaceOf, guidanceOf } from '../guidance.js'
import { aboutOf, colourNote, imageryOf, misuseOf, socialOf, storyOf, typeScaleOf, weightLadder } from '../guidelines.js'
import { hasMisuse } from '../misuse.js'
import { hasProducts, productsOf } from '../products.js'

const HEX = /^#[0-9a-f]{6}$/i
/** How colourful a hex is, 0 (grey) to 1. */
export const chroma = (hex) => { const channels = rgb(hex); return channels ? (Math.max(...channels) - Math.min(...channels)) / 255 : 0 }

const paletteOf = (brand, guidance) => {
  const seen = new Set()
  const entries = Object.entries(brand.colours ?? {}).filter(([, hex]) => HEX.test(hex)).filter(([, hex]) => !seen.has(hex.toUpperCase()) && seen.add(hex.toUpperCase())).map(([key, hex]) => {
    const print = printValues(brand, key, hex)
    return { key, name: colourName(brand, key), hex: hex.toUpperCase(), rgb: rgb(hex).join(' '), cmyk: print.cmyk, converted: print.converted, pantone: print.pantone, ral: print.ral, note: colourNote(brand, key), chroma: chroma(hex), light: luminance(hex) }
  })
  const shares = new Map(guidance.proportions.items.map((item) => [item.hex.toUpperCase(), item.share]))
  return entries.map((entry) => ({ ...entry, share: shares.get(entry.hex) ?? null }))
}

const groupsOf = (palette, guidance) => {
  if (guidance.palette.groups.length) {
    const used = new Set()
    const groups = guidance.palette.groups.map((group) => ({ ...group, colours: group.colours.map((key) => palette.find((entry) => entry.key === key)).filter((entry) => entry && !used.has(entry.key) && used.add(entry.key)) })).filter((group) => group.colours.length)
    const rest = palette.filter((entry) => !used.has(entry.key))
    return rest.length ? [...groups, { label: 'Other colours', text: null, colours: rest }] : groups
  }
  return [{ label: 'Palette', text: null, colours: palette }]
}

const sharesOf = (palette, guidance) => {
  if (guidance.proportions.items.length) return guidance.proportions.items.map((item) => ({ ...(palette.find((entry) => entry.hex === item.hex.toUpperCase()) ?? { name: item.colour, hex: item.hex }), share: item.share }))
  return []
}

const pairsOf = (brand, palette, guidance) => {
  const make = (ground, text, note) => ({ ground: colour(brand, ground), text: colour(brand, text), groundName: palette.find((entry) => entry.hex === colour(brand, ground)?.toUpperCase())?.name ?? colourName(brand, ground), textName: palette.find((entry) => entry.hex === colour(brand, text)?.toUpperCase())?.name ?? colourName(brand, text), note, ratio: contrast(colour(brand, ground), colour(brand, text)) })
  if (guidance.pairs.items.length) return guidance.pairs.items.flatMap((item) => item.text.map((entry) => make(item.ground, entry, item.note)))
  // Every palette ground with the text colours that read on it, the strongest first.
  return palette.flatMap((ground) => palette.filter((text) => text.hex !== ground.hex && contrast(text.hex, ground.hex) >= 4.5).sort((a, b) => contrast(b.hex, ground.hex) - contrast(a.hex, ground.hex)).slice(0, 2).map((text) => make(ground.key, text.key, null)))
}

/** Every logo a brand defines that can be drawn, with its own size (padding removed). */
const logosOf = (ctx) => {
  const { brand } = ctx
  const paint = paintOptions(brand).find((entry) => entry.raster)
  return logoOptions(brand).map((entry) => {
    const options = entry.signature ? { signature: entry.signature } : { family: entry.family, layout: entry.layout }
    try {
      const art = lockup({ ...ctx, brand: { ...brand, logoPolicy: undefined } }, { ...options, ...(paint?.colourway ? { colourway: paint.colourway } : { colour: '#000000' }) })
      const pad = entry.signature ? brand.signatures.find((item) => item.id === entry.signature)?.padding ?? brand.lockup?.canvasPadding ?? 0 : brand.lockup?.canvasPadding ?? 0
      return { key: entry.key, label: entry.label, options, pad, width: art.width - 2 * pad, height: art.height - 2 * pad }
    } catch { return null }
  }).filter((entry) => entry && entry.width > 0 && entry.height > 0)
}

const facesOf = (brand) => {
  const families = new Map()
  for (const entry of weightLadder(brand)) {
    if (!families.has(entry.family)) families.set(entry.family, { family: entry.family, weights: [], note: null })
    const family = families.get(entry.family)
    family.weights.push({ weight: entry.weight, name: `${entry.name}${entry.style === 'italic' ? ' Italic' : ''}`, role: entry.roles[0], roles: entry.roles, style: entry.style })
    family.note ??= brand.fonts[entry.roles[0]]?.usage ?? null
  }
  // The family the headlines are set in comes first.
  const lead = brand.fonts?.display?.family
  return [...families.values()].sort((a, b) => (b.family === lead) - (a.family === lead))
}

export const bookOf = (ctx, settings = {}) => {
  const { brand } = ctx
  const written = guidanceOf(brand)
  const logos = logosOf(ctx)
  // The clear space a book shows first is the main logo's, which may differ from the general rule.
  const main = logos[0] && clearSpaceOf(written, logos[0])
  const guidance = { ...written, clearSpace: { ...written.clearSpace, ...main, text: written.clearSpace.text ?? main?.text ?? null, given: written.clearSpace.given || Boolean(main?.given) } }
  const palette = paletteOf(brand, guidance)
  const say = (value) => fill(brand, value)
  return {
    brand, guidance, palette, logos, logo: logos[0] ?? null,
    name: brand.name,
    title: say(settings.title ?? 'Brand guidelines'),
    edition: say(settings.edition ?? `Version ${brand.displayVersion ?? String(brand.version ?? '1.0').split('-')[0]}`),
    date: settings.date ? say(settings.date) : null,
    about: aboutOf(brand), social: socialOf(brand), story: storyOf(brand), imagery: imageryOf(brand),
    misuse: hasMisuse(brand) ? misuseOf(brand) : [],
    groups: groupsOf(palette, guidance), proportions: sharesOf(palette, guidance), pairs: pairsOf(brand, palette, guidance),
    faces: facesOf(brand), scale: typeScaleOf(brand),
    symbol: brand.symbol && brand.logoPolicy?.standaloneSymbol !== false ? brand.symbol : null,
    products: hasProducts(brand) ? productsOf(brand) : null,
    templates: brand.templates ?? [], patterns: brand.patterns ?? [], icons: brand.icons?.items ?? [],
    motion: brand.motion?.studies ?? [], pictures: ctx.images?.length ?? 0
  }
}
