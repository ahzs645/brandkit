// The brand site: a small static website of the guidelines, made from brand.json, that reads like a
// brand book rather than a file list. Numbered sections (01 Overview, 02 Logo, …) with sub-anchors
// (02.1, 02.2, …), a home "board" that sums up each one, a left sidebar, previous and next cards,
// and a footer with the version, in the brand's own colours and faces, light and dark.
//
// It lives in the kit under site/ and links to the kit's real files (../logos/…, ../fonts/…), so a
// download from the site is the same file as the one beside it. Nothing is fetched from anywhere
// else: the only scripts are a few lines inline (copy buttons, the social search, the sidebar
// toggle). Sections with nothing to say are left out and the numbering closes up.
//
// Pure: no DOM. brandSite(ctx, options) returns [{ path, content }], paths relative to site/.

import { colour, colourName, contrast, face, fill, logoOptions, paintOptions } from './brand.js'
import { logoDocument, symbolDocument } from './artwork.js'
import { escape } from './format.js'
import {
  IMAGE_TREATMENT_LABELS, SOCIAL_KINDS, SOCIAL_KIND_LABELS, aboutOf, brandShades, colourNotesOf, imageryOf,
  misuseOf, shadesOf, socialOf, storyOf, typeScale, typeScaleCss, weightLadder
} from './guidelines.js'
// Misuse tiles, "how to use" photographs and the paint helpers, from the brand's own logo. The
// drawing calls are guarded, so the site still builds (with simpler CSS demos) if one fails.
import { hexOf, misuseExamples, paintContrast, paintHexes, placementExamples, primaryLogo } from './misuse.js'

const isHex6 = (value) => /^#[0-9a-f]{6}$/i.test(String(value ?? ''))
const slug = (value) => String(value ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'section'
const pad = (number) => String(number).padStart(2, '0')
const versionOf = (brand) => String(brand.displayVersion ?? brand.version ?? '1.0')
const svgData = (svg) => `data:image/svg+xml,${encodeURIComponent(svg)}`
const rgbText = (hex) => { const v = parseInt(hex.slice(1), 16); return `${(v >> 16) & 255}, ${(v >> 8) & 255}, ${v & 255}` }

/** Two hex colours mixed in sRGB, `amount` of the way from a to b. */
const mixHex = (a, b, amount) => {
  const parse = (hex) => [0, 2, 4].map((i) => parseInt(hex.slice(1 + i, 3 + i), 16))
  const [x, y] = [parse(a), parse(b)]
  return `#${x.map((value, i) => Math.round(value + (y[i] - value) * amount).toString(16).padStart(2, '0')).join('').toUpperCase()}`
}

/** A font stack with multi-word family names quoted, as CSS wants. */
const cssStack = (stack) => String(stack ?? 'sans-serif').split(',').map((part) => part.trim()).filter(Boolean)
  .map((part) => (/\s/.test(part) && !/^["'].*["']$/.test(part) ? `"${part}"` : part)).join(', ')

// --- What the site shows ------------------------------------------------------------------------

/** The site's colours: the brand's paper and ink, an accent that reads on each, light and dark. */
const themeOf = (brand) => {
  const paper = hexOf(brand, 'paper', '#F7F6F3')
  const ink = hexOf(brand, 'ink', '#111111')
  const primary = hexOf(brand, 'primary', ink)
  const reverse = hexOf(brand, 'reverse', '#FFFFFF')
  const shades = shadesOf(primary)
  const readable = (ground, order) => order.map((stop) => shades.find((item) => item.stop === stop)?.hex).find((hex) => hex && contrast(hex, ground) >= 4.5) ?? (contrast(ink, ground) > contrast(reverse, ground) ? ink : reverse)
  const dark = contrast(ink, '#000000') < 1.6 ? ink : (shades.find((item) => item.stop === 900)?.hex ?? '#121212')
  const fgDark = contrast(paper, dark) >= 7 ? paper : '#F5F5F5'
  const muted = hexOf(brand, 'muted', mixHex(ink, paper, 0.4))
  const accent = readable(paper, [500, 600, 700, 800, 900])
  const accentDark = readable(dark, [500, 400, 300, 200, 100, 50])
  const onAccent = contrast(reverse, accent) >= contrast(ink, accent) ? reverse : ink
  const onAccentDark = contrast(dark, accentDark) >= contrast(fgDark, accentDark) ? dark : fgDark
  return {
    light: { bg: paper, fg: ink, muted: contrast(muted, paper) >= 4.5 ? muted : mixHex(ink, paper, 0.3), line: hexOf(brand, 'line', mixHex(ink, paper, 0.85)), card: contrast(reverse, paper) < 1.04 ? mixHex(paper, ink, 0.03) : reverse, accent, onAccent, soft: hexOf(brand, 'light', mixHex(accent, paper, 0.85)), primary },
    dark: { bg: dark, fg: fgDark, muted: mixHex(fgDark, dark, 0.32), line: mixHex(fgDark, dark, 0.82), card: mixHex(dark, fgDark, 0.06), accent: accentDark, onAccent: onAccentDark, soft: mixHex(dark, accentDark, 0.16), primary }
  }
}

/** The logo the site shows first, and which paint reads on light and on dark grounds. */
const logoSet = (brand) => {
  const logos = logoOptions(brand)
  const paints = paintOptions(brand).filter((paint) => paint.raster && paintHexes(brand, paint).length)
  const chosen = (() => { try { return primaryLogo(brand) } catch { return null } })()
  const primary = chosen?.entry ?? logos[0]
  const theme = themeOf(brand)
  const best = (ground) => paints.reduce((top, paint) => (!top || paintContrast(brand, paint, ground) > paintContrast(brand, top, ground) ? paint : top), null)
  return { logos, paints, primary, onLight: chosen?.paint ?? best(theme.light.bg), onDark: best(theme.dark.bg) }
}

/** Grounds the logo is approved on: a colourway's own ground, else each brand ground with the paint that reads best on it (3 : 1 or more). */
const groundsOf = (brand, paints) => {
  const own = paints.filter((paint) => paint.ground && isHex6(colour(brand, paint.ground)))
  if (own.length) return own.map((paint) => ({ ref: paint.ground, hex: hexOf(brand, paint.ground), paint, ratio: paintContrast(brand, paint, hexOf(brand, paint.ground)) }))
  const seen = new Set()
  return ['paper', 'reverse', 'light', 'primary', 'ink'].map((ref) => ({ ref, hex: hexOf(brand, ref, null) })).filter(({ hex }) => hex && !seen.has(hex) && seen.add(hex))
    .map((ground) => {
      const paint = paints.reduce((top, item) => (!top || paintContrast(brand, item, ground.hex) > paintContrast(brand, top, ground.hex) ? item : top), null)
      return { ...ground, paint, ratio: paint ? paintContrast(brand, paint, ground.hex) : 0 }
    }).filter((ground) => ground.paint && ground.ratio >= 3)
}

const groundName = (brand, ref) => (brand.colours?.[ref] ? colourName(brand, ref) : brand.roles?.[ref] && brand.colours?.[brand.roles[ref]] ? colourName(brand, brand.roles[ref]) : colourName(brand, ref))
const logoPath = (logo, paint) => `logos/outlined/${logo.key}-${paint.id}.svg`
const symbolPath = (brand, key) => `symbol/${brand.id}-symbol-${key === 'currentColor' ? 'currentcolor' : key}.svg`

/** The faces the brand uses, one per family, with the roles and weights each covers. */
const facesOf = (brand) => {
  const families = new Map()
  for (const [role, spec] of Object.entries(brand.fonts ?? {})) {
    if (!spec || typeof spec !== 'object') continue
    const family = spec.family ?? String(spec.stack ?? 'sans-serif').split(',')[0].trim()
    const entry = families.get(family) ?? { family, stack: spec.stack ?? family, roles: [], weights: new Set() }
    entry.roles.push(role)
    entry.weights.add(Number(spec.weight ?? 400))
    families.set(family, entry)
  }
  return [...families.values()].map((entry) => ({ ...entry, weights: [...entry.weights].sort((a, b) => a - b) }))
}

// --- Sections -----------------------------------------------------------------------------------

/**
 * The sections in order, each with a test for whether the brand has anything for it. The test is
 * cheap (it draws nothing), so planKit can list the pages without making them.
 */
const SECTIONS = [
  { id: 'overview', file: 'overview.html', title: 'Overview', present: () => true },
  { id: 'logo', file: 'logo.html', title: 'Logo', present: (brand) => logoOptions(brand).length > 0 },
  { id: 'colour', file: 'colour.html', title: 'Colour', present: (brand) => Object.keys(brand.colours ?? {}).length > 0 },
  { id: 'typography', file: 'typography.html', title: 'Typography', present: (brand) => Object.keys(brand.fonts ?? {}).length > 0 },
  { id: 'imagery', file: 'imagery.html', title: 'Imagery', present: (brand) => imageryOf(brand).given },
  { id: 'social', file: 'social.html', title: 'Social profiles', present: (brand) => socialOf(brand).length > 0 },
  { id: 'downloads', file: 'downloads.html', title: 'Downloads', present: () => true }
]

/** The files that sit beside the pages: colours and the type scale as code. */
const EXTRA_FILES = ['downloads/colours.css', 'downloads/colours.json', 'downloads/type-scale.css']

/** The sections this brand has, numbered: `[{ id, file, title, number }]`. */
export const siteSections = (brand) => SECTIONS.filter((section) => section.present(brand)).map((section, index) => ({ id: section.id, file: section.file, title: section.title, number: pad(index + 1) }))

/** Every path brandSite makes, relative to site/, without making them. */
export const sitePaths = (brand) => ['index.html', ...siteSections(brand).map((section) => section.file), ...EXTRA_FILES]

// --- Building blocks --------------------------------------------------------------------------------

const copyButton = (value, label = 'Copy') => `<button type="button" class="copy" data-copy="${escape(value)}">${escape(label)}</button>`
const tag = (text) => `<span class="tag">${escape(text)}</span>`
const para = (text, cls = '') => (text ? `<p${cls ? ` class="${cls}"` : ''}>${escape(text)}</p>` : '')

/** Each section's sub-sections: `[{ title, html }]`, and what its board card says. */
const builders = {
  overview: (env) => {
    const { brand, about } = env
    const subs = []
    const lead = about.tagline ? `<p class="lead">${escape(about.tagline)}</p>` : ''
    const intro = about.mission
      ? `${lead}<div class="statement"><span class="eyebrow">Mission</span><p>${escape(about.mission)}</p></div>${para(about.audience, 'muted')}`
      : `${lead}${para(fill(brand, 'This guide shows how the {name} identity works: the logo, its colours, type and images, and the files to use.'))}${para(about.audience, 'muted')}`
    subs.push({ title: 'Introduction', html: intro })
    if (about.values.length) subs.push({ title: 'Values', html: `<div class="grid grid--3">${about.values.map((value, index) => `<div class="card"><span class="eyebrow">${pad(index + 1)}</span><h3>${escape(value.title)}</h3>${para(value.text, 'muted')}</div>`).join('')}</div>` })
    subs.push({ title: 'What this guide is for', html: `<ol class="steps">${about.purpose.map((line) => `<li>${escape(line)}</li>`).join('')}</ol>` })
    if (about.press.length) subs.push({ title: 'Media and press', html: `<div class="faq">${about.press.map((entry, index) => `<details${index === 0 ? ' open' : ''}><summary>${escape(entry.question)}</summary><p>${escape(entry.answer)}</p></details>`).join('')}</div>` })
    if (about.contact.email || about.contact.url) {
      subs.push({ title: 'Contact', html: `<div class="grid grid--2">${about.contact.email ? `<div class="card"><span class="eyebrow">Email</span><p class="big"><a href="mailto:${escape(about.contact.email)}">${escape(about.contact.email)}</a></p>${copyButton(about.contact.email, 'Copy address')}</div>` : ''}${about.contact.url ? `<div class="card"><span class="eyebrow">Website</span><p class="big"><a href="${escape(about.contact.url)}" rel="noopener">${escape(about.contact.url.replace(/^https?:\/\//, '').replace(/\/$/, ''))}</a></p>${copyButton(about.contact.url, 'Copy link')}</div>` : ''}</div>` })
    }
    return {
      intro: about.tagline ?? fill(brand, 'Who {name} is and what this guide is for.'),
      summary: [about.values.length && `${about.values.length} values`, 'what this guide is for', about.press.length && 'press questions', (about.contact.email || about.contact.url) && 'contact'].filter(Boolean).join(', ').replace(/^./, (first) => first.toUpperCase()) + '.',
      preview: `<p class="board-quote">${escape(about.mission ?? about.tagline ?? about.purpose[0])}</p>`,
      subs
    }
  },

  logo: (env) => {
    const { brand, ctx, logo, kit } = env
    const { logos, paints, primary, onLight } = logo
    const subs = []
    const grounds = groundsOf(brand, paints)
    const art = (entry, paint, alt) => kit.img(logoPath(entry, paint), () => logoDocument(ctx, { ...(entry.signature ? { signature: entry.signature } : { family: entry.family, layout: entry.layout }), colourKey: paint.colour, colour: paint.colour === 'currentColor' || entry.signature ? paint.colour : undefined, colourway: paint.colourway }), alt)
    const dl = (entry, paint, label = 'SVG') => kit.link(logoPath(entry, paint), label, () => logoDocument(ctx, { ...(entry.signature ? { signature: entry.signature } : { family: entry.family, layout: entry.layout }), colourKey: paint.colour, colour: paint.colour === 'currentColor' || entry.signature ? paint.colour : undefined, colourway: paint.colourway }), { download: true })

    subs.push({
      title: 'Primary logo',
      html: `<p>${escape(fill(brand, `The {name} ${primary.signature ? 'signature' : 'logo'} is the first thing to reach for. Use it on the grounds below, in the colour shown on each.`))}</p>`
        + `<div class="hero-logo" style="background:${onLight ? groundsOf(brand, [onLight])[0]?.hex ?? env.theme.light.bg : env.theme.light.bg}">${onLight ? art(primary, onLight, `${brand.name} logo`) : ''}</div>`
        + `<div class="grid grid--grounds">${grounds.map((ground) => `<figure class="ground"><div class="ground__art" style="background:${ground.hex}">${art(primary, ground.paint, `${brand.name} logo in ${ground.paint.label} on ${groundName(brand, ground.ref)}`)}</div><figcaption><span><strong>${escape(ground.paint.label)}</strong> on ${escape(groundName(brand, ground.ref))} <span class="muted">${ground.hex} · ${ground.ratio.toFixed(1)} : 1</span></span>${dl(primary, ground.paint, 'SVG ↓')}</figcaption></figure>`).join('')}</div>`
    })

    const symbolCards = brand.logoPolicy?.standaloneSymbol === false ? [] : (brand.logoColours ?? []).filter((key) => key !== 'currentColor').slice(0, 1).map((key) => {
      const path = symbolPath(brand, key)
      return `<figure class="variant"><div class="variant__art">${kit.img(path, () => symbolDocument(ctx, { colourKey: key }), `${brand.name} symbol`)}</div><figcaption><strong>Symbol</strong><span class="links">${(brand.logoColours ?? []).map((item) => kit.link(symbolPath(brand, item), item === 'currentColor' ? 'Inherited colour' : colourName(brand, item), () => symbolDocument(ctx, { colourKey: item }), { download: true })).join('')}</span></figcaption></figure>`
    })
    const variants = logos.map((entry) => `<figure class="variant"><div class="variant__art">${onLight ? art(entry, onLight, entry.label) : ''}</div><figcaption><strong>${escape(entry.label)}</strong><span class="links">${paintOptions(brand).map((paint) => dl(entry, paint, paint.label)).join('')}</span></figcaption></figure>`)
    if (variants.length + symbolCards.length > 1) subs.push({ title: 'Variations', html: `<p>Each version of the logo, with an SVG in every approved colour. Pick the one that fits the space: the horizontal logo where there is width, the stacked one where there is height.</p><div class="grid grid--variants">${[...variants, ...symbolCards].join('')}</div>` })

    const placements = (() => { try { return placementExamples(ctx) } catch { return [] } })().filter((item) => item?.svg)
    const pairs = grounds.map((ground) => `<tr><td><span class="dot" style="background:${ground.hex}"></span>${escape(groundName(brand, ground.ref))}</td><td>${escape(ground.paint.label)}</td><td>${ground.ratio.toFixed(1)} : 1</td></tr>`).join('')
    const placementCaption = (item) => item.good
      ? `Use the ${item.paint.label.toLowerCase()} logo where it reads clearly, in a calm corner of the picture (${item.ratio.toFixed(1)} : 1).`
      : `Avoid the ${item.paint.label.toLowerCase()} logo on a ${item.tone} picture: it sinks into it (${item.ratio.toFixed(1)} : 1).`
    subs.push({
      title: 'How to use',
      html: (placements.length ? `<p>On pictures, put the logo in a quiet corner with room around it, in the colour that reads best there.</p><div class="grid grid--3">${placements.map((item) => `<figure class="example ${item.good ? 'example--do' : 'example--dont'}"><img src="${svgData(item.svg)}" alt="${escape(item.good ? 'Do' : 'Don’t')}: ${escape(placementCaption(item))}"><figcaption><span class="mark">${item.good ? '✓ Do' : '✕ Don’t'}</span> ${escape(placementCaption(item))}</figcaption></figure>`).join('')}</div>` : '')
        + `<h3>On colour</h3><p>Each ground and the logo colour to use on it, with its contrast.</p><table class="table"><thead><tr><th scope="col">Ground</th><th scope="col">Logo colour</th><th scope="col">Contrast</th></tr></thead><tbody>${pairs}</tbody></table>`
        + (brand.logoPolicy?.note ? `<p class="note">${escape(fill(brand, brand.logoPolicy.note))}</p>` : '')
    })

    const rules = misuseOf(brand)
    if (rules.length) {
      let tiles = []
      try { tiles = misuseExamples(ctx, { ids: rules.map((rule) => rule.id) }) } catch { tiles = [] }
      const byId = new Map(tiles.filter((tile) => tile?.svg).map((tile) => [tile.id, tile]))
      const cssDemo = (rule) => {
        const demo = rule.demo ?? {}
        const style = [demo.transform && `transform:${demo.transform}`, demo.opacity != null && `opacity:${demo.opacity}`, demo.filter && `filter:${demo.filter}`, demo.keep && `clip-path:inset(0 ${Math.round((1 - demo.keep) * 100)}% 0 0)`].filter(Boolean).join(';')
        return `<div class="misuse__art misuse__art--css">${onLight ? `<span style="${escape(style)}">${art(primary, onLight, '')}</span>` : ''}</div>`
      }
      subs.push({ title: 'How not to use', html: `<p>Keep the logo as it is drawn. These are the changes to avoid.</p><div class="grid grid--3">${rules.map((rule) => `<figure class="misuse">${byId.has(rule.id) ? `<img class="misuse__art" src="${svgData(byId.get(rule.id).svg)}" alt="${escape(byId.get(rule.id).label)}">` : cssDemo(rule)}<figcaption><strong>✕ ${escape(rule.label)}</strong><span class="muted">${escape(rule.text)}</span></figcaption></figure>`).join('')}</div>` })
    }

    const story = storyOf(brand)
    if (story.given) {
      const facts = [['Designer', story.designer], ['Year', story.year], ['Key colour', story.keyHex && isHex6(story.keyHex) ? `<span class="dot" style="background:${story.keyHex}"></span>${escape(story.keyName)} <span class="muted">${escape(story.keyHex.toUpperCase())}</span>` : null, true], ['Grid', story.grid]]
        .filter(([, value]) => value).map(([label, value, html]) => `<div><dt>${label}</dt><dd>${html ? value : escape(value)}</dd></div>`).join('')
      subs.push({ title: 'The story', html: `${story.text ? `<div class="statement"><p>${escape(story.text)}</p></div>` : ''}<dl class="facts">${facts}</dl>` })
    }
    return {
      intro: fill(brand, 'The {name} logo, the grounds it sits on, its versions, and how to use it well.'),
      summary: `${logos.length} ${logos.length === 1 ? 'version' : 'versions'} in ${paintOptions(brand).length} colours, with how to use it and what to avoid.`,
      preview: onLight ? `<div class="board-logo">${art(primary, onLight, '')}</div>` : '',
      subs
    }
  },

  colour: (env) => {
    const { brand } = env
    const prefix = brand.web?.cssPrefix ?? brand.id
    const colours = colourNotesOf(brand)
    const subs = [{
      title: 'Palette',
      html: `<p>${escape(fill(brand, 'The {name} colours, and what each one is for. Click any value or shade to copy it.'))}</p><div class="palette">${colours.map((item) => `<a class="palette__chip" href="#${slug(item.name)}" style="background:${item.hex};color:${contrast('#FFFFFF', item.hex) >= contrast('#000000', item.hex) ? '#FFFFFF' : '#000000'}"><strong>${escape(item.name)}</strong><span>${escape(item.hex.toUpperCase())}</span></a>`).join('')}</div>`
    }]
    for (const item of colours) {
      const hex = item.hex.toUpperCase()
      const shades = brandShades(brand, item.key)
      const readable = contrast('#FFFFFF', hex) >= contrast('#000000', hex) ? '#FFFFFF' : '#000000'
      subs.push({
        title: item.name,
        id: slug(item.name),
        html: `<div class="colour"><div class="colour__swatch" style="background:${hex};color:${readable}"><strong>${escape(item.name)}</strong>${item.roles.length ? `<span>${item.roles.map(escape).join(' · ')}</span>` : ''}</div>`
          + `<div class="colour__info">${item.note ? `<p>${escape(item.note)}</p>` : ''}<dl class="values"><div><dt>HEX</dt><dd><code>${hex}</code>${copyButton(hex)}</dd></div><div><dt>RGB</dt><dd><code>${rgbText(hex)}</code>${copyButton(`rgb(${rgbText(hex)})`)}</dd></div><div><dt>CSS</dt><dd><code>var(--${escape(prefix)}-${escape(item.key)})</code>${copyButton(`var(--${prefix}-${item.key})`)}</dd></div></dl>${item.roles.length ? `<p class="tags">${item.roles.map((role) => tag(role)).join('')}</p>` : ''}</div></div>`
          + (shades.length ? `<div class="shades" aria-label="${escape(item.name)} shades">${shades.map((shade) => `<button type="button" class="shade${shade.stop === 500 ? ' shade--base' : ''}" data-copy="${shade.hex}" style="background:${shade.hex};color:${shade.text}" title="Copy ${shade.hex}"><span>${shade.stop}</span><code>${shade.hex}</code></button>`).join('')}</div>` : '')
      })
    }
    return {
      intro: fill(brand, 'Each {name} colour, what it is for, and its ten shades from 50 to 900.'),
      summary: `${colours.length} ${colours.length === 1 ? 'colour' : 'colours'}, each with ten shades.`,
      preview: `<div class="board-swatches">${colours.map((item) => `<span style="background:${item.hex}"></span>`).join('')}</div>`,
      subs
    }
  },

  typography: (env) => {
    const { brand } = env
    const faces = facesOf(brand)
    const ladder = weightLadder(brand)
    const scale = typeScale(brand)
    const sample = 'Sphinx of black quartz, judge my vow.'
    const subs = [{
      title: 'Typefaces',
      html: `<div class="grid grid--2">${faces.map((item) => `<div class="card face"><p class="face__aa" style="font-family:${escape(cssStack(item.stack))};font-weight:${item.weights.includes(500) ? 500 : item.weights[0]}">Aa</p><h3>${escape(item.family)}</h3><p class="muted">${item.weights.map((weight) => ladder.find((row) => row.weight === weight)?.name ?? weight).join(' · ')}</p><p class="face__set" style="font-family:${escape(cssStack(item.stack))}">ABCDEFGHIJKLMNOPQRSTUVWXYZ<br>abcdefghijklmnopqrstuvwxyz<br>0123456789 &amp; ! ? @ %</p><p class="tags">${item.roles.map((role) => tag(role)).join('')}</p></div>`).join('')}</div>`
    }]
    if (ladder.length) subs.push({ title: 'Weights', html: `<div class="ladder">${ladder.map((row) => `<div class="ladder__row"><span class="ladder__label"><strong>${escape(row.name)}</strong> <span class="muted">${row.weight} · ${escape(row.family)}</span></span><span class="ladder__sample" style="font-family:${escape(cssStack(row.stack))};font-weight:${row.weight};font-style:${escape(row.style)}">${escape(sample)}</span></div>`).join('')}</div>` })
    const css = typeScaleCss(brand)
    subs.push({
      title: 'Type scale',
      html: `<p>Seven steps that grow with the screen, from the smallest phone to a wide desktop. Use the variables rather than fixed sizes.</p><div class="scale">${scale.map((step) => { const font = face(brand, step.font); return `<div class="scale__row"><span class="scale__label"><strong>${escape(step.label)}</strong><code>${escape(step.cssVar)}</code><span class="muted">${step.minPx} to ${step.maxPx} px</span></span><span class="scale__sample" style="font-family:${escape(cssStack(font.stack))};font-weight:${font.weight ?? 400};font-size:${step.clamp};line-height:${step.lineHeight}">${escape(step.step >= 2 ? brand.name : sample)}</span></div>` }).join('')}</div>`
        + `<div class="code"><div class="code__head"><span>CSS</span>${copyButton(css)}<a href="downloads/type-scale.css" download>type-scale.css ↓</a></div><pre><code>${escape(css)}</code></pre></div>`
    })
    return {
      intro: fill(brand, 'The {name} typefaces, their weights, and a type scale that grows with the screen.'),
      summary: `${faces.map((item) => item.family).join(', ')}. ${scale.length} steps in the type scale.`,
      preview: `<p class="board-aa" style="font-family:${escape(cssStack(face(brand, 'display').stack))};font-weight:${face(brand, 'display').weight ?? 500}">Aa</p>`,
      subs
    }
  },

  imagery: (env) => {
    const { brand } = env
    const imagery = imageryOf(brand)
    const subs = []
    if (imagery.policy) subs.push({ title: 'Image policy', html: `<div class="statement"><p>${escape(imagery.policy)}</p></div>` })
    if (imagery.do.length || imagery.dont.length) subs.push({ title: 'Do and don’t', html: `<div class="grid grid--2">${imagery.do.length ? `<div class="card card--do"><h3>✓ Do</h3><ul class="checks">${imagery.do.map((line) => `<li>${escape(line)}</li>`).join('')}</ul></div>` : ''}${imagery.dont.length ? `<div class="card card--dont"><h3>✕ Don’t</h3><ul class="checks">${imagery.dont.map((line) => `<li>${escape(line)}</li>`).join('')}</ul></div>` : ''}</div>` })
    const tallest = Math.max(...imagery.formats.map((item) => item.height / item.width))
    subs.push({ title: 'Formats', html: `<p>Crop images to these shapes, so they line up wherever they are used.</p><div class="formats">${imagery.formats.map((item) => `<figure class="format"><div class="format__box" style="aspect-ratio:${item.width} / ${item.height};width:${Math.round(Math.min(100, 100 * (tallest > 1 ? Math.min(1, 1.6 / (item.height / item.width)) : 1)) * 0.9)}%"><span>${escape(item.ratio)}</span></div><figcaption><strong>${escape(item.label)}</strong><span class="muted">${item.width} × ${item.height} px</span></figcaption></figure>`).join('')}</div>` })
    subs.push({ title: 'Treatments', html: `<p>Images can be shown as they are or given one of the brand treatments. The duotone maps each picture to two brand colours.</p><p class="tags">${imagery.treatments.map((id) => tag(IMAGE_TREATMENT_LABELS[id] ?? id)).join('')}</p><div class="duotone" style="background:linear-gradient(90deg, ${imagery.duotoneHex[0]}, ${imagery.duotoneHex[1]})"><span>${escape(colourName(brand, String(imagery.duotone[0])))}</span><span>${escape(colourName(brand, String(imagery.duotone[1])))}</span></div>` })
    return {
      intro: imagery.policy ?? fill(brand, 'How {name} uses pictures.'),
      summary: imagery.policy ?? `${imagery.formats.length} formats.`,
      preview: (() => {
        // The shapes side by side, all 64 px tall at most and 230 px wide together, so they fit a phone.
        const shown = imagery.formats.slice(0, 5)
        const scale = Math.min(64 / Math.max(...shown.map((item) => item.height)), (230 - 8 * (shown.length - 1)) / shown.reduce((sum, item) => sum + item.width, 0))
        return `<div class="board-formats">${shown.map((item) => `<span style="width:${Math.round(item.width * scale)}px;height:${Math.round(item.height * scale)}px"></span>`).join('')}</div>`
      })(),
      subs
    }
  },

  social: (env) => {
    const { brand } = env
    const items = socialOf(brand)
    const kinds = SOCIAL_KINDS.filter((kind) => items.some((item) => item.kind === kind))
    const filters = [['', `All ${items.length}`], ...kinds.map((kind) => [kind, `${SOCIAL_KIND_LABELS[kind]} ${items.filter((item) => item.kind === kind).length}`])]
    return {
      intro: fill(brand, 'Every official {name} account, in one place. Search, filter by type, or copy a link.'),
      summary: `${items.length} ${items.length === 1 ? 'account' : 'accounts'}: ${kinds.map((kind) => SOCIAL_KIND_LABELS[kind].toLowerCase()).join(', ')}.`,
      preview: `<p class="board-count"><strong>${items.length}</strong> ${items.length === 1 ? 'account' : 'accounts'}</p>`,
      subs: [{
        title: 'Profiles',
        html: `<div class="social-tools"><label class="search"><span class="sr-only">Search accounts</span><input type="search" id="social-search" placeholder="Search accounts" autocomplete="off"></label><div class="filters" role="group" aria-label="Filter by type">${filters.map(([kind, label], index) => `<button type="button" class="filter" data-kind="${kind}" aria-pressed="${index === 0}">${escape(label)}</button>`).join('')}</div></div>`
          + `<ul class="social" id="social-list">${items.map((item) => `<li class="social__item" data-kind="${item.kind}" data-search="${escape(`${item.label} ${item.handle ?? ''} ${item.url} ${item.kind}`.toLowerCase())}"><span class="social__badge">${escape(item.label.slice(0, 2))}</span><span class="social__text"><strong>${escape(item.label)}</strong><span class="muted">${escape(item.handle ?? item.url.replace(/^https?:\/\//, '').replace(/\/$/, ''))}</span></span>${tag(SOCIAL_KIND_LABELS[item.kind] ?? item.kind)}<span class="social__actions">${copyButton(item.url, 'Copy link')}<a class="button" href="${escape(item.url)}" rel="noopener">Open ↗</a></span></li>`).join('')}</ul><p class="muted" id="social-empty" hidden>No accounts match.</p>`
      }]
    }
  },

  downloads: (env) => {
    const { brand, ctx, kit, options, logo } = env
    const subs = []
    const kitFile = options.kitFile ?? `${brand.id}-brand-kit.zip`
    const base = options.baseUrl ? String(options.baseUrl).replace(/\/+$/, '') : null
    const kitUrl = base ? `${base}/${kitFile}` : null
    subs.push({
      title: 'The kit',
      html: kitUrl
        ? `<div class="card card--accent"><h3>${escape(fill(brand, 'The complete {name} kit'))}</h3><p>Every logo, colour, typeface, template and this site, in one zip.</p><a class="button button--primary" href="${escape(kitUrl)}" download>Download ${escape(kitFile)} ↓</a></div>`
        : `<div class="card card--accent"><h3>${escape(fill(brand, 'The complete {name} kit'))}</h3><p>This site is part of the kit: every file it links to is in the folder around it.</p>${kit.has('index.html') ? `<a class="button button--primary" href="../index.html">Browse every file in the kit</a>` : ''}</div>`
    })
    const colourLinks = [
      ['downloads/colours.css', 'Colours as CSS', 'Custom properties for every colour and shade.', true],
      ['downloads/colours.json', 'Colours as JSON', 'Every colour with its note, roles and shades.', true],
      ['../web/brand.css', 'brand.css', 'The kit’s stylesheet: colours, fonts and type classes.'],
      ['../web/tokens.json', 'tokens.json', 'Design tokens.'],
      ['../guidelines/COLOURS.json', 'COLOURS.json', 'Colours with RGB and print notes.'],
      [`../guidelines/${brand.id}-palette.gpl`, 'GIMP and Inkscape palette', 'The palette for design tools.']
    ].filter(([path, , , own]) => own || kit.has(path.slice(3)))
    subs.push({ title: 'Colours', html: `<ul class="files">${colourLinks.map(([path, label, text]) => `<li><a href="${path}" download><strong>${escape(label)}</strong><span class="muted">${escape(text)}</span><span class="files__ext">${path.split('.').pop().toUpperCase()} ↓</span></a></li>`).join('')}</ul>` })
    const fontFiles = [...new Set(Object.values(brand.fonts ?? {}).flatMap((spec) => [spec?.file, spec?.web]).filter((path) => typeof path === 'string' && kit.has(path)))]
    subs.push({ title: 'Type', html: `<ul class="files"><li><a href="downloads/type-scale.css" download><strong>Type scale</strong><span class="muted">The fluid type scale as CSS variables.</span><span class="files__ext">CSS ↓</span></a></li>${fontFiles.map((path) => `<li><a href="../${escape(path)}" download><strong>${escape(path.split('/').pop())}</strong><span class="muted">${escape(path)}</span><span class="files__ext">${path.split('.').pop().toUpperCase()} ↓</span></a></li>`).join('')}</ul>` })
    const paints = paintOptions(brand)
    const rows = logo.logos.map((entry) => `<tr><th scope="row">${escape(entry.label)}</th><td class="links">${paints.map((paint) => kit.link(logoPath(entry, paint), paint.label, () => logoDocument(ctx, { ...(entry.signature ? { signature: entry.signature } : { family: entry.family, layout: entry.layout }), colourKey: paint.colour, colour: paint.colour === 'currentColor' || entry.signature ? paint.colour : undefined, colourway: paint.colourway }), { download: true })).join('')}</td></tr>`)
    if (brand.logoPolicy?.standaloneSymbol !== false && (brand.logoColours ?? []).length) rows.push(`<tr><th scope="row">Symbol</th><td class="links">${(brand.logoColours ?? []).map((key) => kit.link(symbolPath(brand, key), key === 'currentColor' ? 'Inherited colour' : colourName(brand, key), () => symbolDocument(ctx, { colourKey: key }), { download: true })).join('')}</td></tr>`)
    subs.push({ title: 'Logos', html: `<p>Every logo as SVG, which scales to any size. The kit also has PNG and PDF copies.</p><table class="table table--links"><tbody>${rows.join('')}</tbody></table>` })
    const target = `${brand.id}-brand-kit`
    const command = `curl -L -o ${kitFile} ${kitUrl ?? `https://example.com/${kitFile}`} && unzip ${kitFile} -d ${target}`
    subs.push({ title: 'From the command line', html: `<p>${kitUrl ? 'Fetch and unpack the whole kit in one line:' : 'Once the kit is hosted, fetch and unpack it in one line (change the address to where it lives):'}</p><div class="code"><div class="code__head"><span>Shell</span>${copyButton(command)}</div><pre><code>${escape(command)}</code></pre></div>` })
    return {
      intro: fill(brand, 'The {name} kit and the files most people need: colours as code, the type scale and every logo.'),
      summary: `The kit, colours as CSS and JSON, and ${logo.logos.length * paints.length} logo files.`,
      preview: `<p class="board-count"><strong>${logo.logos.length * paints.length}</strong> logo files</p>`,
      subs
    }
  }
}

// --- The page ---------------------------------------------------------------------------------------

const fontFaces = (brand, kit) => {
  const seen = new Set()
  return Object.values(brand.fonts ?? {}).filter((spec) => spec?.web && kit.has(spec.web) && !seen.has(spec.web) && seen.add(spec.web)).map((spec) => {
    const format = spec.web.endsWith('.woff2') ? 'woff2' : spec.web.endsWith('.woff') ? 'woff' : spec.web.endsWith('.otf') ? 'opentype' : 'truetype'
    return `@font-face{font-family:"${String(spec.family).replace(/"/g, '')}";src:url('../${spec.web}') format('${format}');font-style:${spec.style ?? 'normal'};font-weight:${spec.weight ?? 400};font-display:swap}`
  }).join('\n')
}

const tokensCss = (theme) => Object.entries(theme).map(([key, value]) => `--${key}:${value}`).join(';')

const styles = (brand, theme, kit) => {
  const body = cssStack(face(brand, 'body').stack)
  const display = face(brand, 'display')
  const label = cssStack((brand.fonts?.label ?? face(brand, 'body')).stack)
  return `${fontFaces(brand, kit)}
:root{${tokensCss(theme.light)};--body:${body};--display:${cssStack(display.stack)};--display-weight:${display.weight ?? 500};--label:${label};--radius:10px;--nav:264px;color-scheme:light dark}
@media (prefers-color-scheme:dark){:root{${tokensCss(theme.dark)}}}
*{box-sizing:border-box}html{scroll-behavior:smooth;scroll-padding-top:24px}body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.6 var(--body);-webkit-text-size-adjust:100%}
a{color:var(--accent);text-underline-offset:.2em}img{max-width:100%;height:auto;display:block}h1,h2,h3{font-family:var(--display);font-weight:var(--display-weight);line-height:1.15;letter-spacing:-.01em;margin:0 0 .5em}
h1{font-size:clamp(2rem,1.5rem + 2.4vw,3.25rem)}h2{font-size:clamp(1.4rem,1.2rem + 1vw,1.9rem)}h3{font-size:1.15rem}p{margin:0 0 1em}code,pre{font-family:var(--label);font-size:.85em}
.muted{color:var(--muted)}.sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.eyebrow,.num,.tag,.sidebar__num,.version{font-family:var(--label);font-size:.75rem;letter-spacing:.08em;text-transform:uppercase}
.layout{display:grid;grid-template-columns:var(--nav) minmax(0,1fr);min-height:100vh}
.sidebar{position:sticky;top:0;height:100vh;overflow:auto;border-right:1px solid var(--line);padding:24px 20px;display:flex;flex-direction:column;gap:20px}
.sidebar__top{display:flex;align-items:center;justify-content:space-between;gap:12px}.sidebar__logo{display:block;max-width:150px}.sidebar__logo img{max-height:40px;width:auto}
.toggle{font:inherit;font-family:var(--label);background:none;border:1px solid var(--line);color:var(--fg);border-radius:6px;padding:2px 8px;cursor:pointer}
.nav{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:2px}.nav a{display:flex;gap:10px;padding:6px 8px;border-radius:6px;color:var(--fg);text-decoration:none}.nav a:hover{background:var(--card)}.nav a[aria-current="page"]{background:var(--soft);color:var(--fg)}
.sidebar__num{color:var(--muted);padding-top:2px}.subnav{list-style:none;margin:2px 0 8px 34px;padding:0;font-size:.875rem}.subnav a{padding:3px 8px;color:var(--muted)}.subnav a:hover{color:var(--fg)}
.sidebar__foot{margin-top:auto;font-size:.8rem;color:var(--muted)}
html.nav-hidden .layout{grid-template-columns:0 minmax(0,1fr)}html.nav-hidden .sidebar{visibility:hidden}
.show-nav{position:fixed;top:16px;left:16px;z-index:2;display:none;background:var(--bg)}html.nav-hidden .show-nav{display:inline-block}
main{padding:48px clamp(20px,5vw,72px) 32px;max-width:1120px;width:100%}
.page-head{border-bottom:1px solid var(--line);padding-bottom:28px;margin-bottom:12px}.page-head .num{color:var(--accent)}.page-head p{font-size:1.15rem;color:var(--muted);max-width:44em}
.on-page{display:flex;flex-wrap:wrap;gap:8px 16px;font-size:.875rem;margin:16px 0 0;padding:0;list-style:none}.on-page a{color:var(--muted);text-decoration:none}.on-page a:hover{color:var(--fg)}
.sub{padding:40px 0;border-bottom:1px solid var(--line)}.sub>h2 .num{display:block;color:var(--accent);margin-bottom:6px}.sub>h3{margin-top:32px}
.lead{font-family:var(--display);font-size:clamp(1.4rem,1.1rem + 1.4vw,2.2rem);line-height:1.2;max-width:24em}
.statement{border-left:3px solid var(--accent);padding:4px 0 4px 20px;margin:0 0 1.2em}.statement p{font-family:var(--display);font-size:1.3rem;line-height:1.4;margin:0}
.grid{display:grid;gap:16px}.grid--2{grid-template-columns:repeat(auto-fit,minmax(260px,1fr))}.grid--3{grid-template-columns:repeat(auto-fit,minmax(220px,1fr))}
.grid--grounds{grid-template-columns:repeat(auto-fill,minmax(220px,1fr));margin-top:16px}.grid--variants{grid-template-columns:repeat(auto-fill,minmax(240px,1fr))}
.card{background:var(--card);border:1px solid var(--line);border-radius:var(--radius);padding:20px}.card h3{margin-top:4px}.card--accent{background:var(--soft)}
.big{font-size:1.15rem;overflow-wrap:anywhere}.steps{margin:0;padding-left:1.4em}.steps li{margin:0 0 .6em;padding-left:.3em}
.faq details{border-top:1px solid var(--line);padding:14px 0}.faq details:last-child{border-bottom:1px solid var(--line)}.faq summary{cursor:pointer;font-weight:600}.faq details p{margin:10px 0 0;color:var(--muted)}
.copy,.button,.filter{font:inherit;font-size:.8rem;border:1px solid var(--line);background:var(--bg);color:var(--fg);border-radius:6px;padding:4px 10px;cursor:pointer;text-decoration:none;display:inline-flex;align-items:center;gap:4px;white-space:nowrap}
.copy:hover,.button:hover,.filter:hover{border-color:var(--muted)}.copy.copied{background:var(--accent);color:var(--onAccent);border-color:var(--accent)}
.button--primary{background:var(--accent);color:var(--onAccent);border-color:var(--accent);font-size:.95rem;padding:10px 16px}
.tags{display:flex;flex-wrap:wrap;gap:6px;margin:0}.tag{border:1px solid var(--line);border-radius:99px;padding:2px 9px;color:var(--muted);font-size:.68rem}
.hero-logo{border:1px solid var(--line);border-radius:var(--radius);display:flex;align-items:center;justify-content:center;padding:clamp(32px,8vw,88px) clamp(20px,6vw,72px)}.hero-logo img{max-height:140px;width:auto}
.ground,.variant,.misuse,.example,.format{margin:0}.ground__art,.variant__art{height:150px;display:flex;align-items:center;justify-content:center;padding:28px;border:1px solid var(--line);border-radius:var(--radius)}.ground__art img,.variant__art img{max-height:72px;max-width:100%;width:auto}
.variant__art{background:${theme.light.bg}}
figcaption{display:flex;justify-content:space-between;align-items:flex-start;gap:8px;padding:10px 2px;font-size:.85rem;flex-wrap:wrap}
.links{display:flex;flex-wrap:wrap;gap:6px}.links a{font-size:.78rem;border:1px solid var(--line);border-radius:6px;padding:2px 8px;text-decoration:none;color:var(--fg)}.links a:hover{border-color:var(--muted)}
.variant figcaption{flex-direction:column}
.example img,.misuse__art{width:100%;border-radius:var(--radius);border:1px solid var(--line)}.example figcaption,.misuse figcaption{display:block}.misuse figcaption strong{display:block}.mark{font-weight:600}.example--do .mark{color:#1B7F4B}.example--dont .mark,.misuse strong{color:#C4321F}
@media (prefers-color-scheme:dark){.example--do .mark{color:#5DD39E}.example--dont .mark,.misuse strong{color:#FF8A7A}}
.misuse__art--css{height:180px;display:flex;align-items:center;justify-content:center;background:${theme.light.bg};overflow:hidden}.misuse__art--css img{max-height:60px;width:auto}
.table{width:100%;border-collapse:collapse;font-size:.9rem}.table th,.table td{text-align:left;padding:10px 8px;border-bottom:1px solid var(--line);vertical-align:middle}.table thead th{font-family:var(--label);font-size:.72rem;text-transform:uppercase;letter-spacing:.08em;color:var(--muted)}
.table--links th{width:30%;font-weight:600}
.dot{display:inline-block;width:14px;height:14px;border-radius:50%;border:1px solid var(--line);vertical-align:-2px;margin-right:8px}
.note{border:1px solid var(--line);border-radius:var(--radius);padding:12px 16px;color:var(--muted)}
.facts{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:16px;margin:0}.facts dt{font-family:var(--label);font-size:.72rem;text-transform:uppercase;letter-spacing:.08em;color:var(--muted)}.facts dd{margin:4px 0 0;font-size:1.05rem}
.palette{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));border-radius:var(--radius);overflow:hidden;border:1px solid var(--line)}.palette__chip{min-height:120px;padding:14px;display:flex;flex-direction:column;justify-content:flex-end;text-decoration:none;font-size:.85rem}.palette__chip span{font-family:var(--label);font-size:.75rem}
.colour{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.3fr);gap:20px;align-items:stretch}.colour__swatch{border-radius:var(--radius);border:1px solid var(--line);min-height:180px;padding:18px;display:flex;flex-direction:column;justify-content:flex-end}.colour__swatch strong{font-family:var(--display);font-size:1.5rem;font-weight:var(--display-weight)}.colour__swatch span{font-family:var(--label);font-size:.75rem}
.values{margin:0 0 12px;display:grid;gap:6px}.values div{display:grid;grid-template-columns:48px 1fr auto;align-items:center;gap:8px;border-bottom:1px solid var(--line);padding:4px 0}.values dt{font-family:var(--label);font-size:.72rem;color:var(--muted)}.values dd{margin:0;overflow-wrap:anywhere;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px 12px}
.shades{display:grid;grid-template-columns:repeat(10,minmax(0,1fr));margin-top:16px;border-radius:var(--radius);overflow:hidden;border:1px solid var(--line)}
.shade{font:inherit;border:0;min-height:84px;padding:8px 6px;display:flex;flex-direction:column;justify-content:space-between;align-items:flex-start;cursor:pointer;text-align:left}.shade span{font-size:.8rem;font-weight:600}.shade code{font-size:.62rem}.shade--base{box-shadow:inset 0 -4px 0 currentColor}.shade.copied code::after{content:" ✓"}
.face__aa{font-size:5rem;line-height:1;margin:0 0 12px}.face__set{font-size:1rem;line-height:1.5;overflow-wrap:anywhere}
.ladder__row,.scale__row{display:grid;grid-template-columns:200px minmax(0,1fr);gap:20px;align-items:baseline;padding:14px 0;border-bottom:1px solid var(--line)}.ladder__sample{font-size:1.5rem;line-height:1.3;overflow-wrap:anywhere}
.scale__label{display:flex;flex-direction:column;gap:2px;font-size:.85rem}.scale__label code{color:var(--accent)}.scale__sample{overflow-wrap:anywhere}
.code{border:1px solid var(--line);border-radius:var(--radius);margin-top:24px;overflow:hidden}.code__head{display:flex;gap:10px;align-items:center;padding:8px 12px;border-bottom:1px solid var(--line);background:var(--card);font-size:.8rem}.code__head span{margin-right:auto;font-family:var(--label);text-transform:uppercase;letter-spacing:.08em;color:var(--muted)}
.code pre{margin:0;padding:14px 16px;overflow:auto;background:var(--card)}
.card--do h3{color:#1B7F4B}.card--dont h3{color:#C4321F}@media (prefers-color-scheme:dark){.card--do h3{color:#5DD39E}.card--dont h3{color:#FF8A7A}}
.checks{margin:0;padding-left:1.2em}.checks li{margin-bottom:.5em}
.formats{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:20px;align-items:end}.format__box{background:var(--soft);border:1px solid var(--line);border-radius:6px;display:flex;align-items:center;justify-content:center;margin:0 auto;max-height:240px}.format__box span{font-family:var(--label);font-size:.8rem;color:var(--muted)}.format figcaption{flex-direction:column;gap:0;align-items:center;text-align:center}
.duotone{height:120px;border-radius:var(--radius);margin-top:16px;display:flex;justify-content:space-between;align-items:flex-end;padding:12px 16px;font-family:var(--label);font-size:.75rem}.duotone span:first-child{color:#FFFFFF}.duotone span:last-child{color:#000000}
.social-tools{display:flex;flex-wrap:wrap;gap:12px;align-items:center;margin-bottom:16px}.search input{font:inherit;width:min(320px,100%);padding:8px 12px;border:1px solid var(--line);border-radius:8px;background:var(--card);color:var(--fg)}.filters{display:flex;flex-wrap:wrap;gap:6px}.filter[aria-pressed="true"]{background:var(--fg);color:var(--bg);border-color:var(--fg)}
.social{list-style:none;margin:0;padding:0;display:grid;gap:8px}.social__item{display:grid;grid-template-columns:40px minmax(0,1fr) auto auto;gap:14px;align-items:center;padding:12px 14px;border:1px solid var(--line);border-radius:var(--radius);background:var(--card)}
.social__badge{width:40px;height:40px;border-radius:50%;background:var(--soft);display:flex;align-items:center;justify-content:center;font-weight:600;font-size:.85rem}.social__text{display:flex;flex-direction:column;min-width:0}.social__text span{overflow-wrap:anywhere;font-size:.85rem}.social__actions{display:flex;gap:6px}
.files{list-style:none;margin:0;padding:0;display:grid;gap:8px}.files a{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 16px;padding:12px 16px;border:1px solid var(--line);border-radius:var(--radius);text-decoration:none;color:var(--fg);background:var(--card)}.files a:hover{border-color:var(--muted)}.files .muted{grid-column:1;font-size:.85rem}.files__ext{grid-column:2;grid-row:1 / span 2;align-self:center;font-family:var(--label);font-size:.75rem;color:var(--accent)}
.pager{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin:40px 0 0}.pager a{display:flex;flex-direction:column;gap:4px;padding:18px 20px;border:1px solid var(--line);border-radius:var(--radius);text-decoration:none;color:var(--fg);background:var(--card)}.pager a:hover{border-color:var(--accent)}.pager .next{text-align:right;grid-column:2}.pager span{font-size:.8rem;color:var(--muted)}.pager strong{font-family:var(--display);font-weight:var(--display-weight);font-size:1.2rem}
.footer{margin-top:40px;padding:24px 0;border-top:1px solid var(--line);font-size:.85rem;color:var(--muted);display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px}
.home-hero{padding:24px 0 40px;border-bottom:1px solid var(--line);margin-bottom:32px;display:grid;gap:20px}.home-hero__logo img{max-height:72px;width:auto}.home-hero h1{margin:0}.home-hero .lead{color:var(--muted)}.version{display:inline-block;border:1px solid var(--line);border-radius:99px;padding:4px 12px;color:var(--muted);width:max-content}
.board{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:16px}.board a{display:flex;flex-direction:column;gap:10px;padding:20px;border:1px solid var(--line);border-radius:var(--radius);background:var(--card);color:var(--fg);text-decoration:none;min-height:240px}.board a:hover{border-color:var(--accent)}
.board .num{color:var(--accent)}.board h2{font-size:1.3rem;margin:0}.board p{margin:0;color:var(--muted);font-size:.9rem}.board__preview{margin-top:auto;min-height:80px;display:flex;align-items:flex-end}
.board-logo{background:${theme.light.bg};border-radius:8px;padding:16px;width:100%;display:flex;justify-content:center}.board-logo img{max-height:44px;width:auto}
.board-swatches{display:flex;width:100%;height:56px;border-radius:8px;overflow:hidden;border:1px solid var(--line)}.board-swatches span{flex:1}
.board .board-aa{font-size:3.5rem;line-height:1;margin:0;color:var(--fg)!important}.board-quote{font-family:var(--display);font-size:1.05rem!important;color:var(--fg)!important;line-height:1.35}
.board-formats{display:flex;gap:8px;align-items:flex-end}.board-formats span{background:var(--soft);border:1px solid var(--line);border-radius:4px}@media (prefers-color-scheme:dark){.board-formats span{background:color-mix(in srgb,var(--accent) 35%,var(--card))}}
.board-count{font-size:.95rem}.board-count strong{font-family:var(--display);font-size:2.5rem;color:var(--fg);display:block;line-height:1}
[hidden]{display:none!important}
@media (max-width:860px){.layout{grid-template-columns:minmax(0,1fr)}.sidebar{position:static;height:auto;border-right:0;border-bottom:1px solid var(--line);padding:14px 16px;gap:12px}.sidebar .nav,.sidebar__foot{display:none}html.nav-open .sidebar .nav{display:flex}
.toggle--wide{display:none}.toggle--menu{display:inline-block!important}html.nav-hidden .layout{grid-template-columns:minmax(0,1fr)}html.nav-hidden .sidebar{visibility:visible}.show-nav{display:none!important}
main{padding:28px 16px 24px}.colour{grid-template-columns:1fr}.ladder__row,.scale__row{grid-template-columns:1fr;gap:6px}.social__item{grid-template-columns:40px minmax(0,1fr)}.social__item .tag{display:none}.social__actions{grid-column:1 / -1}.pager{grid-template-columns:1fr}.pager .next{grid-column:1}
.shades{grid-template-columns:repeat(5,minmax(0,1fr))}.hero-logo img{max-height:90px}}
.toggle--menu{display:none}
`
}

const SCRIPT = `(function(){
var root=document.documentElement
try{if(localStorage.getItem('brand-site-nav')==='hidden')root.classList.add('nav-hidden')}catch(e){}
function setNav(hidden){root.classList.toggle('nav-hidden',hidden);try{localStorage.setItem('brand-site-nav',hidden?'hidden':'shown')}catch(e){}}
function copy(text,done){if(select(text))return done();if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(text).then(done,function(){})}
function select(text){var area=document.createElement('textarea'),ok=false;area.value=text;area.style.position='fixed';area.style.opacity='0';document.body.appendChild(area);area.select();try{ok=document.execCommand('copy')}catch(e){}area.remove();return ok}
document.addEventListener('click',function(event){
var button=event.target.closest('[data-copy]');if(button){copy(button.getAttribute('data-copy'),function(){var label=button.textContent;button.classList.add('copied');if(button.classList.contains('copy'))button.textContent='Copied';setTimeout(function(){button.classList.remove('copied');if(button.classList.contains('copy'))button.textContent=label},1400)});return}
var toggle=event.target.closest('[data-nav]');if(toggle){var what=toggle.getAttribute('data-nav');if(what==='menu')root.classList.toggle('nav-open');else setNav(what==='hide')}
})
var list=document.getElementById('social-list')
if(list){var search=document.getElementById('social-search'),kind='',items=[].slice.call(list.children),empty=document.getElementById('social-empty')
function filter(){var words=search.value.toLowerCase().split(/\\s+/).filter(Boolean),shown=0;items.forEach(function(item){var ok=(!kind||item.getAttribute('data-kind')===kind)&&words.every(function(word){return item.getAttribute('data-search').indexOf(word)>=0});item.hidden=!ok;if(ok)shown++});empty.hidden=shown>0}
search.addEventListener('input',filter)
document.querySelectorAll('.filter').forEach(function(button){button.addEventListener('click',function(){kind=button.getAttribute('data-kind');document.querySelectorAll('.filter').forEach(function(other){other.setAttribute('aria-pressed',String(other===button))});filter()})})}
})()`

/** A logo image for the header, with the reversed version in dark mode where both files are in the kit. */
const headerLogo = (env, cls) => {
  const { logo, kit, brand, ctx } = env
  if (!logo.onLight) return `<span class="${cls}">${escape(brand.name)}</span>`
  const entry = logo.logos.find((item) => item.layout === 'horizontal') ?? logo.primary
  const light = logoPath(entry, logo.onLight)
  const dark = logo.onDark ? logoPath(entry, logo.onDark) : null
  const make = (paint) => () => logoDocument(ctx, { ...(entry.signature ? { signature: entry.signature } : { family: entry.family, layout: entry.layout }), colourKey: paint.colour, colour: paint.colour === 'currentColor' || entry.signature ? paint.colour : undefined, colourway: paint.colourway })
  const source = dark && dark !== light && kit.has(dark) && kit.has(light) ? `<source srcset="../${dark}" media="(prefers-color-scheme: dark)">` : ''
  return `<picture class="${cls}">${source}${kit.img(light, make(logo.onLight), brand.name)}</picture>`
}

const page = (env, { file, title, current, body }) => {
  const { brand, sections, theme, kit } = env
  const nav = sections.map((section) => `<li><a href="${section.file}"${section.id === current?.id ? ' aria-current="page"' : ''}><span class="sidebar__num">${section.number}</span><span>${escape(section.title)}</span></a>${section.id === current?.id ? `<ul class="subnav">${current.subs.map((sub) => `<li><a href="#${sub.id}">${sub.number} ${escape(sub.title)}</a></li>`).join('')}</ul>` : ''}</li>`).join('')
  const footer = `${brand.name} brand kit · v${versionOf(brand)} · living document`
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escape(title)}</title>
<meta name="description" content="${escape(fill(brand, 'The {name} brand guidelines.'))}">
${kit.has('web/favicon.svg') ? '<link rel="icon" href="../web/favicon.svg" type="image/svg+xml">\n' : ''}<style>
${styles(brand, theme, kit)}</style>
</head>
<body>
<button type="button" class="toggle show-nav" data-nav="show" aria-label="Show navigation">[ ]</button>
<div class="layout">
<nav class="sidebar" aria-label="Sections">
<div class="sidebar__top"><a class="sidebar__logo" href="index.html" aria-label="${escape(brand.name)} brand guidelines, home">${headerLogo(env, '')}</a><button type="button" class="toggle toggle--wide" data-nav="hide" aria-label="Hide navigation">[ ]</button><button type="button" class="toggle toggle--menu" data-nav="menu" aria-label="Menu">Menu</button></div>
<ul class="nav"><li><a href="index.html"${file === 'index.html' ? ' aria-current="page"' : ''}><span class="sidebar__num">00</span><span>Home</span></a></li>${nav}</ul>
<p class="sidebar__foot">v${escape(versionOf(brand))} · living document</p>
</nav>
<main id="top">
${body}
<footer class="footer"><span>${escape(footer)}</span><span>Made with brandkit from brand.json</span></footer>
</main>
</div>
<script>${SCRIPT}</script>
</body>
</html>
`
}

const sectionPage = (env, section, index) => {
  const { sections, brand } = env
  const built = env.built[section.id]
  const prev = index === 0 ? { file: 'index.html', number: '00', title: 'Home' } : sections[index - 1]
  const next = sections[index + 1]
  const subs = built.subs.map((sub) => `<section class="sub" id="${sub.id}" aria-labelledby="${sub.id}-title"><h2 id="${sub.id}-title"><span class="num">${sub.number}</span>${escape(sub.title)}</h2>${sub.html}</section>`).join('\n')
  const body = `<header class="page-head"><span class="num">${section.number}</span><h1>${escape(section.title)}</h1><p>${escape(built.intro)}</p><ul class="on-page" aria-label="On this page">${built.subs.map((sub) => `<li><a href="#${sub.id}">${sub.number} ${escape(sub.title)}</a></li>`).join('')}</ul></header>
${subs}
<nav class="pager" aria-label="Previous and next">${prev ? `<a class="prev" href="${prev.file}"><span>← Previous · ${prev.number}</span><strong>${escape(prev.title)}</strong></a>` : ''}${next ? `<a class="next" href="${next.file}"><span>Next · ${next.number} →</span><strong>${escape(next.title)}</strong></a>` : ''}</nav>`
  return page(env, { file: section.file, title: `${section.number} ${section.title} · ${brand.name} brand guidelines`, current: { id: section.id, subs: built.subs }, body })
}

const homePage = (env) => {
  const { brand, sections, about } = env
  const cards = sections.map((section) => { const built = env.built[section.id]; return `<a href="${section.file}"><span class="num">${section.number}</span><h2>${escape(section.title)}</h2><p>${escape(built.summary ?? '')}</p><div class="board__preview">${built.preview ?? ''}</div></a>` }).join('')
  const body = `<header class="home-hero"><span class="eyebrow">Brand guidelines</span><h1>${escape(fill(brand, '{name} brand guidelines'))}</h1>${about.tagline ? `<p class="lead">${escape(about.tagline)}</p>` : ''}<span class="version">v${escape(versionOf(brand))} · living document</span></header>
<section class="board" aria-label="Sections">${cards}</section>`
  return page(env, { file: 'index.html', title: `${brand.name} brand guidelines`, current: null, body })
}

/** Colours as CSS: each palette colour and its shades as custom properties. */
const coloursCss = (brand) => {
  const prefix = brand.web?.cssPrefix ?? brand.id
  const lines = colourNotesOf(brand).flatMap((item) => [`  /* ${item.name}${item.note ? `: ${item.note.replace(/\*\//g, '')}` : ''} */`, `  --${prefix}-${item.key}: ${item.hex.toUpperCase()};`, ...brandShades(brand, item.key).map((shade) => `  --${prefix}-${item.key}-${shade.stop}: ${shade.hex};`)])
  return `/* ${brand.name} colours, v${versionOf(brand)}. Generated by brandkit from brand.json. */\n:root {\n${lines.join('\n')}\n}\n`
}

const coloursData = (brand) => ({
  brand: brand.name,
  version: versionOf(brand),
  colours: colourNotesOf(brand).map((item) => ({ key: item.key, name: item.name, hex: item.hex.toUpperCase(), rgb: rgbText(item.hex).split(', ').map(Number), roles: item.roles, note: item.note, shades: Object.fromEntries(brandShades(brand, item.key).map((shade) => [shade.stop, shade.hex])) }))
})

/**
 * The brand site's files, `[{ path, content }]`, paths relative to the site's folder.
 *
 * @param {object} ctx  `{ brand, fonts?, values? }`
 * @param {object} [options]
 * @param {string} [options.baseUrl]  Where the kit is hosted: gives the download link and the curl line.
 * @param {string} [options.kitFile]  The kit zip's file name (default `<id>-brand-kit.zip`).
 * @param {(path: string) => boolean} [options.has]  Whether a kit path (from the kit's root) exists.
 *   Links to kit files that do not are left out, or the file is drawn into the page instead.
 */
export const brandSite = (ctx, options = {}) => {
  const { brand } = ctx
  const has = typeof options.has === 'function' ? options.has : () => true
  const kit = {
    has,
    img: (path, make, alt) => `<img src="${has(path) ? `../${escape(path)}` : svgData(make())}" alt="${escape(alt ?? '')}" loading="lazy">`,
    link: (path, label, make, { download } = {}) => (has(path)
      ? `<a href="../${escape(path)}"${download ? ' download' : ''}>${escape(label)}</a>`
      : `<a href="${svgData(make())}" download="${escape(path.split('/').pop())}">${escape(label)}</a>`)
  }
  const sections = siteSections(brand)
  const env = { ctx, brand, options, kit, sections, theme: themeOf(brand), about: aboutOf(brand), logo: logoSet(brand), built: {} }
  for (const section of sections) {
    const built = builders[section.id](env)
    const seen = new Set()
    built.subs = built.subs.map((sub, index) => {
      let id = sub.id ?? slug(sub.title)
      for (let n = 2; seen.has(id); n++) id = `${sub.id ?? slug(sub.title)}-${n}`
      seen.add(id)
      return { ...sub, id, number: `${section.number}.${index + 1}` }
    })
    env.built[section.id] = built
  }
  return [
    { path: 'index.html', content: homePage(env) },
    ...sections.map((section, index) => ({ path: section.file, content: sectionPage(env, section, index) })),
    { path: 'downloads/colours.css', content: coloursCss(brand) },
    { path: 'downloads/colours.json', content: `${JSON.stringify(coloursData(brand), null, 2)}\n` },
    { path: 'downloads/type-scale.css', content: `/* ${brand.name} type scale, v${versionOf(brand)}. Generated by brandkit from brand.json. */\n${typeScaleCss(brand)}` }
  ]
}

/**
 * The files outside the site that its pages and styles point at, as kit paths (`logos/…`, `fonts/…`),
 * from `[{ path, content }]`. Links to other sites, mail and data: URLs are not files.
 */
export const siteReferences = (files) => {
  const refs = new Set()
  for (const file of files) {
    if (!/\.(html|css)$/.test(file.path)) continue
    for (const match of file.content.matchAll(/(?:\s(?:href|src|srcset)="([^"]*)"|url\('([^']*)'\))/g)) {
      const ref = (match[1] ?? match[2]).replace(/&amp;/g, '&')
      if (!ref || /^(#|[a-z][a-z0-9+.-]*:)/i.test(ref)) continue
      const resolved = new URL(ref.split('#')[0], `https://site.invalid/site/${file.path}`).pathname.slice(1)
      if (!resolved.startsWith('site/')) refs.add(decodeURIComponent(resolved))
    }
  }
  return [...refs].sort()
}
