// A mark a rule names, as a drawing of its own: one of the logos, `symbol`, `symbol:<id>` or `app-icon`.
import { logoDocument, symbolDocument } from './artwork.js'
import { colour as resolveColour, logoOptions } from './brand.js'
import { namesLogo } from './guidance.js'
import { logoPaintOn } from './guidebook/kit.js'
import { appIconSvg } from './web.js'

/**
 * The named mark as an SVG document, in the paint that suits `ground` (a palette colour) or in
 * `colour` when the rule sets one.
 */
export const markDocument = (ctx, named, { ground = 'paper', colour } = {}) => {
  const { brand } = ctx
  if (named === 'app-icon') return appIconSvg(ctx)
  const chosen = colour ? null : logoPaintOn(brand, resolveColour(brand, ground))
  const symbolId = named.startsWith('symbol:') ? named.slice(7) : undefined
  if (named === 'symbol' || symbolId) return symbolDocument(ctx, { symbolId, ...(chosen?.colourway ? { colourway: chosen.colourway } : { colourKey: colour ?? chosen?.colour ?? 'ink' }) })
  const logo = logoOptions(brand).find((entry) => namesLogo(named, entry))
  if (!logo) throw new Error(`${brand.name} has no logo or mark \`${named}\`.`)
  const { family, layout, signature } = logo
  return logoDocument(ctx, { family, layout, signature, ...(chosen?.colourway ? { colourway: chosen.colourway } : signature ? { colour: resolveColour(brand, colour ?? 'ink') } : { colourKey: colour ?? chosen?.colour ?? 'ink' }) })
}
