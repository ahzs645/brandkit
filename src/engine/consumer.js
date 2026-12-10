// A portable, data-only handoff for applications which use a brand without embedding the
// whole logo engine. Geometry is rendered here so consumers do not have to reconstruct
// fixed wordmarks, path symbols or composed historical signatures themselves.
import { logoDocument } from './artwork.js'
import { colour, COLOUR_ROLES, logoOptions } from './brand.js'
import { identityRules } from './identity.js'
import { defaultProductArrangement, hasProducts, productDocument, productLogotypeDocument, productsOf } from './products.js'

export const CONSUMER_PROFILE_SCHEMA = 'brandkit/consumer-profile/1'

const viewBoxOf = (svg) => {
  const match = /\bviewBox="([^"]+)"/.exec(svg)
  const values = match?.[1].trim().split(/[\s,]+/).map(Number)
  if (!values || values.length !== 4 || !values.every(Number.isFinite) || values[2] <= 0 || values[3] <= 0) throw new Error('The brand logo has no usable viewBox.')
  return values
}

const typeRole = (brand, role, key) => {
  const face = brand.fonts?.[key] ?? brand.fonts?.body ?? {}
  const type = brand.typography?.[role] ?? {}
  return {
    family: face.consumerFamily ?? face.family ?? type.family ?? 'Arial',
    weight: type.weight ?? face.weight ?? 400,
    style: face.style ?? 'normal',
    fallback: face.stack ?? 'Arial, sans-serif',
    ...(face.consumerFamily ? { renderingFamily: face.family, officialFamily: face.officialFamily ?? null, note: face.note ?? '' } : {})
  }
}

/** All SVG lettering must be outlined; consumers may safely reject live text and resources. */
export const consumerProfile = (ctx) => {
  const { brand } = ctx
  const logo = logoOptions(brand)[0]
  if (!logo) throw new Error('This brand does not define a logo.')
  const make = (variant) => {
    const paint = variant === 'primary'
      ? (logo.signature ? { colourway: brand.defaultColourway ?? Object.keys(brand.colourways ?? {})[0] } : { colourKey: 'primary' })
      : { colour: variant === 'black' ? '#000000' : '#FFFFFF' }
    const svg = logoDocument({ ...ctx, outline: true }, { ...logo, ...paint })
    if (/<(?:text|image|script|foreignObject)\b/i.test(svg) || /(?:href|xlink:href)\s*=/i.test(svg)) {
      throw new Error('The consumer logo must contain self-contained vector geometry. Load the brand fonts before exporting.')
    }
    return { svg, viewBox: viewBoxOf(svg) }
  }
  // A product family: each product with its accents and its lockup, the parent logo unchanged in it.
  const products = hasProducts(brand) ? productsOf(brand).map((item) => {
    const paint = logo.signature ? { colourway: brand.defaultColourway ?? Object.keys(brand.colourways ?? {})[0] } : { colourKey: 'primary' }
    const svg = productDocument({ ...ctx, outline: true }, { product: item.id, arrangement: defaultProductArrangement(brand), ...paint })
    if (/<(?:text|image|script|foreignObject)\b/i.test(svg) || /(?:href|xlink:href)\s*=/i.test(svg)) {
      throw new Error('A consumer product logo must contain self-contained vector geometry. Load the brand fonts before exporting.')
    }
    // A product with its own logotype also hands over that artwork alone, for where the name stands
    // without the parent: positive, and for dark grounds the reverse (or one-colour) artwork.
    const logotype = Object.fromEntries([['primary', 'positive'], ['reverse', 'reverse']].flatMap(([key, colourway]) => {
      const art = productLogotypeDocument(ctx, { product: item.id, colourway })
      if (art && (/<(?:text|image|script|foreignObject)\b/i.test(art) || /(?:href|xlink:href)\s*=/i.test(art))) throw new Error('A consumer product logotype must be self-contained vector geometry.')
      return art ? [[key, { svg: art, viewBox: viewBoxOf(art) }]] : []
    }))
    return { id: item.id, name: item.name, fullName: item.fullName ?? null, descriptor: item.descriptor ?? null, accent: item.accent, accentText: item.accentText, onAccent: item.onAccent, accentOnDark: item.accentOnDark, logo: { svg, viewBox: viewBoxOf(svg) }, ...(logotype.primary && { logotype }) }
  }) : null
  return {
    schema: CONSUMER_PROFILE_SCHEMA,
    id: brand.id,
    name: brand.name,
    version: brand.version,
    sourceUrl: `https://projects.ahmadjalil.com/brandkit/?brand=${encodeURIComponent(brand.id)}&share=1`,
    colours: Object.fromEntries(COLOUR_ROLES.map((role) => [role, colour(brand, brand.roles?.[role] ?? role)])),
    typography: { body: typeRole(brand, 'body', 'body'), heading: typeRole(brand, 'headlines', 'display'), label: typeRole(brand, 'labels', 'label') },
    logos: { primary: make('primary'), black: make('black'), reverse: make('reverse') },
    ...(products ? { products } : {}),
    ...(brand.organization || brand.logoPolicy ? { identity: identityRules(brand), affiliation: structuredClone(brand.documentation?.affiliation ?? null) } : {}),
    provenance: {
      source: typeof brand.source === 'string' ? brand.source : JSON.stringify(brand.source ?? {}),
      status: typeof brand.status === 'string' ? brand.status : 'Use the source brand guidance for artwork provenance and approval status.'
    }
  }
}
