// What a guidebook page is drawn with. A kit collects SVG as it is called and knows the ground it is
// on, so ink, muted text, hairlines, accents and the logo's colour are always chosen for that
// ground: a layout made for one palette stays readable in another.
//
// It also checks its own work. Text that leaves the page or its box, lands on other text, or reads
// poorly on its ground is recorded in `issues`; a page with none has been measured, not assumed.
//
//   text(s, x, y, o)        one line; y is the BASELINE
//   para(s, x, y, w, o)     wrapped; y is the TOP. Takes **bold** and ==highlight==. Returns { bottom, height, size, lines }
//   panel(box, ground, o)   fills a box and returns a kit for that ground
//   on(ground)              a kit for a ground already drawn
//   group(o, fn)            fn(kit) inside a transform, clip or opacity
//   logo / symbol / nested / photo / pattern   brand artwork fitted in a box
//
// A box is { x, y, width, height } in page pixels.
//
// Text is set as outlines, so a page looks the same anywhere. With `ctx.liveText` it stays text, for
// document-kit's PowerPoint writer: a wrapped paragraph is one <text> that says where it wraps, and
// the templates, patterns and photographs on a page are marked as pictures.

import { lockup, mark } from '../artwork.js'
import { colour as resolveColour, contrast, face as faceOf, fill, luminance, paintOptions, rgb } from '../brand.js'
import { escape, n } from '../format.js'
import { createGuideKit } from '../guide.js'
import { officeFont, withOwnFaces } from '../office.js'
import { shadesOf } from '../guidelines.js'
import { namesLogo } from '../guidance.js'
import { paintFor } from '../signatures.js'
import { appIconSvg } from '../web.js'

const HEX = /^#[0-9a-f]{6}$/i
export const toHex = (channels) => `#${channels.map((value) => Math.round(Math.min(255, Math.max(0, value))).toString(16).padStart(2, '0')).join('').toUpperCase()}`
/** `amount` of `b` mixed into `a`. */
export const mix = (a, b, amount) => { const [p, q] = [rgb(a), rgb(b)]; return p && q ? toHex(p.map((value, index) => value + (q[index] - value) * amount)) : a }

/** Which of the brand's faces plays each part. A layout may put its own order first. */
export const FACE_ORDER = {
  title: ['display', 'heading', 'bold', 'body'],
  heading: ['heading', 'bold', 'display', 'body'],
  body: ['body', 'regular', 'text'],
  strong: ['bold', 'semibold', 'medium', 'display', 'body'],
  light: ['light', 'regular', 'body'],
  italic: ['italic', 'body'],
  label: ['label', 'mono', 'bold', 'body'],
  mono: ['mono', 'label', 'body']
}

export const DEFAULT_SIZES = { cover: 96, title: 56, heading: 30, lead: 26, body: 17, small: 13.5, label: 12 }

const words = (source) => {
  // "**bold** and ==highlight==" → [{ text, style, glue }], one per word; glue joins to the previous.
  const out = []
  let glue = false
  for (const part of String(source).split(/(\*\*[^*]+\*\*|==[^=]+==)/)) {
    if (!part) continue
    const style = /^\*\*/.test(part) ? 'bold' : /^==/.test(part) ? 'mark' : null
    const content = style ? part.slice(2, -2) : part
    const pieces = content.split(/\s+/)
    pieces.forEach((piece, index) => {
      if (index > 0) glue = false
      if (piece) { out.push({ text: piece, style, glue }); glue = true }
    })
    if (/\s$/.test(content)) glue = false
  }
  return out
}

/** The logo's paint for a ground: one made for it, else the first that reads well, else the best. */
export const logoPaintOn = (brand, ground, { prefer } = {}) => {
  const hexes = (paint) => {
    if (!paint.colourway) return [resolveColour(brand, paint.colour)]
    const spec = brand.colourways[paint.colourway]
    return (spec.all ? [spec.all] : Object.values(spec.roles ?? {})).map((value) => resolveColour(brand, value))
  }
  const paints = paintOptions(brand).filter((paint) => paint.raster && hexes(paint).every((hex) => HEX.test(hex)))
  const reads = (paint) => Math.min(...hexes(paint).map((hex) => contrast(hex, ground)))
  const dark = luminance(ground) < 0.3
  const made = (paint) => {
    const own = paint.ground ? resolveColour(brand, paint.ground) : null
    if (!own || !HEX.test(own)) return false
    if (own.toLowerCase() === ground.toLowerCase()) return true
    // A layered logo carries its own light and dark versions: match by lightness, so a pale part
    // that is meant to be there does not rule the version out.
    return hexes(paint).length > 1 && (luminance(own) < 0.3) === dark && (luminance(ground) > 0.8 || luminance(ground) < 0.06) && Math.max(...hexes(paint).map((hex) => contrast(hex, ground))) >= 4.5
  }
  const wanted = prefer && paints.find((paint) => paint.id === prefer || paint.colour === prefer || paint.colourway === prefer)
  if (wanted && (made(wanted) || reads(wanted) >= 3)) return wanted
  return paints.find((paint) => paint.ground && resolveColour(brand, paint.ground)?.toLowerCase() === ground.toLowerCase())
    ?? paints.find(made)
    ?? paints.find((paint) => reads(paint) >= 4.5)
    ?? paints.reduce((best, paint) => (reads(paint) > reads(best) ? paint : best), paints[0])
}

const cutTo = (a, b) => {
  if (!a) return b
  const x = Math.max(a.x, b.x), y = Math.max(a.y, b.y)
  return { x, y, width: Math.max(0, Math.min(a.x + a.width, b.x + b.width) - x), height: Math.max(0, Math.min(a.y + a.height, b.y + b.height) - y) }
}

export const createBookKit = (ctx, book, { theme = {}, width, height, id = 'page' }) => {
  const { brand, fonts } = ctx
  const guide = createGuideKit(ctx)
  const sizes = { ...DEFAULT_SIZES, ...theme.sizes }
  const issues = []
  const placed = []
  let serial = 0
  // While a paragraph is being set for a live page, its lines are gathered here.
  let gather = null
  const order = Object.fromEntries(Object.keys({ ...FACE_ORDER, ...theme.faces }).map((key) => [key, [...(theme.faces?.[key] ?? []), ...(FACE_ORDER[key] ?? FACE_ORDER.body)]]))
  const faceKey = (role) => {
    if (brand.fonts?.[role] && !order[role]) return role
    return (order[role] ?? [role, 'body']).find((key) => brand.fonts?.[key]) ?? 'body'
  }
  const measure = (value, { font = 'body', size = sizes.body, tracking = 0 } = {}) => {
    const key = faceKey(font)
    return fonts?.has(key) ? fonts.width(String(value), key, size, tracking) : Array.from(String(value)).length * size * (0.54 + tracking)
  }
  const c = (value) => resolveColour(brand, value)
  const liveBrand = ctx.liveText ? withOwnFaces(ctx) : brand
  const liveFont = (key, size, hex, tracking) => {
    const face = officeFont(liveBrand, key)
    return `font-family="${escape(face.name)}" font-size="${n(size)}"${face.bold ? ' font-weight="700"' : ''}${face.italic ? ' font-style="italic"' : ''}${tracking ? ` letter-spacing="${n(tracking * size)}"` : ''} fill="${hex}"`
  }
  /** Whether text in this box stays text on a live page: not when it is turned, slanted or cut by a clip. */
  const staysText = (frame, box) => {
    if (!ctx.liveText || frame.free) return false
    const cut = frame.cut
    if (!cut) return true
    const x = frame.x + box.x * frame.scale, y = frame.y + box.y * frame.scale
    return x >= cut.x - 1 && y >= cut.y - 1 && x + box.width * frame.scale <= cut.x + cut.width + 1 && y + box.height * frame.scale <= cut.y + cut.height + 1
  }
  /** Everything `draw` adds is one picture on a live page. */
  const asPicture = (add, name, draw) => { if (ctx.liveText) add(`<g data-name="${escape(name)}" data-role="picture">`); draw(); if (ctx.liveText) add('</g>') }
  const artOf = (name, svg, picture) => (ctx.liveText ? `<g data-name="${escape(name)}"${picture ? ' data-role="picture"' : ''}>${svg}</g>` : svg)
  const uid = (name) => `${id}-${name}-${(serial += 1).toString(36)}`
  const problem = (kind, message) => { if (!issues.some((entry) => entry.message === message)) issues.push({ kind, page: id, message }) }

  const make = (ground, out, frame) => {
    const inkOn = () => {
      const options = ['ink', 'reverse', 'paper'].map(c).filter((hex) => HEX.test(hex))
      const strongest = (list) => list.reduce((best, hex) => (contrast(hex, ground) > contrast(best, ground) ? hex : best), list[0])
      const own = options.find((hex) => contrast(hex, ground) >= 7) ?? strongest(options)
      return own && contrast(own, ground) >= 4.5 ? own : strongest([...options, '#000000', '#FFFFFF'])
    }
    const ink = inkOn()
    let muted = mix(ink, ground, 0.34)
    for (let step = 0.34; step > 0 && contrast(muted, ground) < 4.6; step -= 0.06) muted = mix(ink, ground, step)
    if (contrast(muted, ground) < 4.5) muted = ink
    const line = mix(ink, ground, 0.78)
    const accentOn = (least = 3) => [c('primary'), ...book.palette.filter((entry) => entry.chroma > 0.12).map((entry) => entry.hex)].find((hex) => HEX.test(hex) && contrast(hex, ground) >= least) ?? ink
    const accent = accentOn()

    const add = (svg) => { out.push(svg) }
    const record = (box, content, decor) => {
      if (decor || frame.free) return
      const real = { x: frame.x + box.x * frame.scale, y: frame.y + box.y * frame.scale, width: box.width * frame.scale, height: box.height * frame.scale }
      const slack = 1.5
      if (real.x < -slack || real.y < -slack || real.x + real.width > width + slack || real.y + real.height > height + slack) problem('page', `“${content.slice(0, 48)}” leaves the page`)
      else if (frame.bounds && (real.x < frame.bounds.x - slack || real.x + real.width > frame.bounds.x + frame.bounds.width + slack || real.y + real.height > frame.bounds.y + frame.bounds.height + slack * 2 || real.y < frame.bounds.y - slack * 2)) problem('box', `“${content.slice(0, 48)}” leaves its box`)
      for (const other of placed) {
        const across = Math.min(real.x + real.width, other.x + other.width) - Math.max(real.x, other.x)
        const down = Math.min(real.y + real.height, other.y + other.height) - Math.max(real.y, other.y)
        if (across > 2 && down > Math.min(real.height, other.height) * 0.3) problem('overlap', `“${content.slice(0, 32)}” overlaps “${other.content.slice(0, 32)}”`)
      }
      placed.push({ ...real, content })
    }

    const kit = {
      ctx, brand, book, theme, W: width, H: height, ground, ink, muted, line, accent, accentOn, s: sizes, c, contrast, mix, measure, uid, issues,
      shades: (hex) => shadesOf(hex),
      fill: (value) => fill(brand, value),
      raw: add,
      on: (value) => make(HEX.test(c(value)) ? c(value) : ground, out, frame),
      /** Text drawn by this kit is checked against `box`. */
      within: (box) => make(ground, out, { ...frame, bounds: { x: frame.x + box.x * frame.scale, y: frame.y + box.y * frame.scale, width: box.width * frame.scale, height: box.height * frame.scale } }),

      rect: (x, y, w, h, { fill: paint = 'none', stroke, width: strokeWidth = 1, radius = 0, dash, opacity } = {}) => {
        add(`<rect x="${n(x)}" y="${n(y)}" width="${n(Math.max(0, w))}" height="${n(Math.max(0, h))}"${radius ? ` rx="${n(Math.min(radius, w / 2, h / 2))}"` : ''} fill="${paint === 'none' ? 'none' : c(paint)}"${stroke ? ` stroke="${c(stroke)}" stroke-width="${n(strokeWidth)}"` : ''}${dash ? ` stroke-dasharray="${dash}"` : ''}${opacity != null ? ` opacity="${n(opacity)}"` : ''}/>`)
      },
      rule: (x1, y1, x2, y2, { stroke = line, width: strokeWidth = 1, dash } = {}) => add(`<path d="M${n(x1)} ${n(y1)}L${n(x2)} ${n(y2)}" fill="none" stroke="${c(stroke)}" stroke-width="${n(strokeWidth)}"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`),
      path: (d, { fill: paint = 'none', stroke, width: strokeWidth = 1, dash, opacity, rule, cap } = {}) => add(`<path d="${d}" fill="${paint === 'none' ? 'none' : c(paint)}"${rule ? ` fill-rule="${rule}"` : ''}${stroke ? ` stroke="${c(stroke)}" stroke-width="${n(strokeWidth)}"` : ''}${cap ? ` stroke-linecap="${cap}" stroke-linejoin="${cap}"` : ''}${dash ? ` stroke-dasharray="${dash}"` : ''}${opacity != null ? ` opacity="${n(opacity)}"` : ''}/>`),
      circle: (cx, cy, r, { fill: paint = 'none', stroke, width: strokeWidth = 1, dash, opacity } = {}) => add(`<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(r)}" fill="${paint === 'none' ? 'none' : c(paint)}"${stroke ? ` stroke="${c(stroke)}" stroke-width="${n(strokeWidth)}"` : ''}${dash ? ` stroke-dasharray="${dash}"` : ''}${opacity != null ? ` opacity="${n(opacity)}"` : ''}/>`),

      panel: (box, value, { radius = theme.radius ?? 0, stroke } = {}) => {
        const hex = HEX.test(c(value)) ? c(value) : ground
        // A panel the colour of the page behind it needs an edge to be seen at all.
        const edge = stroke ?? (contrast(hex, ground) < 1.06 ? line : null)
        kit.rect(box.x, box.y, box.width, box.height, { fill: hex, radius, stroke: edge })
        return make(hex, out, frame)
      },

      /** One line. `maxWidth` shrinks it to fit, never below `min`. */
      text: (value, x, y, { size = sizes.body, font = 'body', colour: paint = ink, anchor = 'start', tracking = 0, caps = false, maxWidth, min = Math.min(size, sizes.label * 0.85), decor = false, opacity } = {}) => {
        const content = caps ? fill(brand, value ?? '').toUpperCase() : fill(brand, value ?? '')
        if (!content.trim()) return { x, y, width: 0, size, bottom: y }
        let used = size
        let w = measure(content, { font, size, tracking })
        if (maxWidth && w > maxWidth) {
          used = Math.max(min, size * maxWidth / w)
          w = measure(content, { font, size: used, tracking })
          if (w > maxWidth + 1) problem('fit', `“${content.slice(0, 48)}” is too long for its line`)
        }
        const hex = c(paint)
        const least = used >= 24 ? 3 : 4.5
        if (!decor && HEX.test(hex) && contrast(hex, ground) < least - 0.05) problem('contrast', `“${content.slice(0, 32)}” reads ${contrast(hex, ground).toFixed(1)} : 1 on its ground`)
        const left = anchor === 'end' ? x - w : anchor === 'middle' ? x - w / 2 : x
        record({ x: left, y: y - used * 0.74, width: w, height: used * 0.78 }, content, decor)
        if (gather) { gather.push({ content, x: left, end: left + w, y, font: liveFont(faceKey(font), used, hex, tracking) }); return { x: left, y, width: w, size: used, bottom: y + used * 0.24 } }
        // Turned, slanted and cut text is part of a drawing, so it stays outlined.
        const art = staysText(frame, { x: left, y: y - used * 0.74, width: w, height: used * 0.74 })
          ? `<text x="${n(x)}" y="${n(y)}" ${liveFont(faceKey(font), used, hex, tracking)}${anchor === 'start' ? '' : ` text-anchor="${anchor}"`} data-width="${n(w)}"${/\s\s/.test(content) ? ' xml:space="preserve"' : ''}>${escape(content)}</text>`
          : guide.text(content.replace(/\{/g, '{'), x, y, used, faceKey(font), hex, tracking, anchor)
        add(opacity != null ? `<g opacity="${n(opacity)}">${art}</g>` : art)
        return { x: left, y, width: w, size: used, bottom: y + used * 0.24 }
      },

      /** Wrapped text from its top edge. `maxHeight` shrinks it to fit, never below `min`. */
      para: (value, x, y, w, { size = sizes.body, font = 'body', bold = 'strong', colour: paint = ink, line: leading = 1.45, gap = 0.6, maxHeight, min = Math.min(size, sizes.small * 0.8), anchor = 'start', caps = false, tracking = 0, markFill, decor = false, dry = false } = {}) => {
        const blocks = (Array.isArray(value) ? value : [value]).filter((entry) => entry != null && String(entry).trim()).flatMap((entry) => fill(brand, entry).split('\n'))
        const layout = (at) => {
          const space = measure(' ', { font, size: at, tracking }) + (tracking * at)
          const lines = []
          blocks.forEach((block, index) => {
            let current = []
            let used = 0
            for (const word of words(caps ? block.toUpperCase() : block)) {
              const run = { ...word, width: measure(word.text, { font: word.style === 'bold' ? bold : font, size: at, tracking }) }
              const lead = current.length && !word.glue ? space : 0
              if (current.length && !word.glue && used + lead + run.width > w) { lines.push({ runs: current, width: used }); current = [{ ...run, lead: 0 }]; used = run.width } else { current.push({ ...run, lead }); used += lead + run.width }
            }
            lines.push({ runs: current, width: used, last: index < blocks.length - 1 })
          })
          const breaks = lines.filter((entry) => entry.last).length
          const wide = lines.reduce((most, entry) => Math.max(most, entry.width), 0)
          return { lines, wide, height: lines.length ? (lines.length - 1) * at * leading + at * 1.02 + breaks * at * gap : 0 }
        }
        let used = size
        let set = layout(used)
        while ((maxHeight && set.height > maxHeight || set.wide > w + 1) && used > min + 0.01) { used = Math.max(min, used * 0.95); set = layout(used) }
        const preview = String(blocks[0] ?? '').slice(0, 48)
        if (!dry && maxHeight && set.height > maxHeight + 2) problem('fit', `“${preview}…” needs ${Math.ceil(set.height)} px and has ${Math.floor(maxHeight)}`)
        if (!dry && set.wide > w + 2) problem('fit', `“${preview}” has a word wider than its column`)
        let top = y
        const live = !dry && staysText(frame, { x: anchor === 'end' ? x + w - set.wide : anchor === 'middle' ? x + (w - set.wide) / 2 : x, y, width: set.wide, height: set.height })
        const rows = []
        if (!dry) for (const [index, entry] of set.lines.entries()) {
          if (live) gather = []
          const base = top + used * 0.8
          let cursor = anchor === 'end' ? x + w - entry.width : anchor === 'middle' ? x + (w - entry.width) / 2 : x
          // Neighbouring words of one style are drawn together.
          const runs = []
          for (const run of entry.runs) {
            const previous = runs.at(-1)
            if (previous && previous.style === run.style) { previous.text += (run.lead ? ' ' : '') + run.text; previous.width += run.lead + run.width } else runs.push({ ...run })
          }
          for (const run of runs) {
            cursor += run.lead ?? 0
            let writer = kit
            let tone = paint
            if (run.style === 'mark') {
              const paper = c(markFill ?? theme.mark ?? 'light')
              if (!live) kit.rect(cursor - used * 0.1, base - used * 0.86, run.width + used * 0.2, used * 1.12, { fill: paper })
              writer = make(HEX.test(paper) ? paper : ground, out, frame)
              tone = contrast(c(paint), writer.ground) >= 4.5 ? paint : writer.ink
            }
            writer.text(run.text.replace(/[{}]/g, ''), cursor, base, { size: used, font: run.style === 'bold' ? bold : font, colour: tone, tracking, decor })
            if (live && run.style === 'mark' && gather.length) gather.at(-1).mark = writer.ground
            cursor += run.width
          }
          if (live) { rows.push({ parts: gather, y: base, soft: index > 0 && !set.lines[index - 1].last }); gather = null }
          top += used * leading + (entry.last ? used * gap : 0)
        }
        const said = rows.filter((row) => row.parts.length)
        if (said.length) {
          const left = anchor === 'end' ? x + w : anchor === 'middle' ? x + w / 2 : x
          add(`<text ${said[0].parts[0].font}${anchor === 'start' ? '' : ` text-anchor="${anchor}"`} data-wrap-width="${n(w)}" data-leading="${n(used * leading)}">${said.map((row) => `<tspan x="${n(left)}" y="${n(row.y)}"${row.soft ? ' data-wrap="soft"' : ''}>${row.parts.map((part, index) => `<tspan ${part.font}${part.mark ? ` data-highlight="${part.mark}"` : ''}>${escape(`${index && part.x > row.parts[index - 1].end + 0.5 ? ' ' : ''}${part.content}`)}</tspan>`).join('')}</tspan>`).join('')}</text>`)
        }
        return { bottom: y + set.height, height: set.height, size: used, lines: set.lines.length }
      },

      /** Bulleted lines, each wrapped with a hanging indent. */
      list: (items, x, y, w, { size = sizes.body, bullet = '–', gap = 0.55, maxHeight, min = sizes.small * 0.8, colour: paint = ink, bulletColour = accentOn(4.5), font = 'body', line: leading = 1.4, rules = false } = {}) => {
        const indent = bullet ? size * 1.15 : 0
        const total = (at) => items.reduce((sum, item) => sum + kit.para(item, x + indent, 0, w - indent, { size: at, font, line: leading, min: at, dry: true }).height + at * gap * (rules ? 2 : 1), 0)
        let used = size
        while (maxHeight && total(used) > maxHeight && used > min) used *= 0.95
        if (maxHeight && total(used) > maxHeight + 2) problem('fit', `A list starting “${String(items[0]).slice(0, 32)}” is too long for its box`)
        let top = y
        items.forEach((item, index) => {
          if (rules) { kit.rule(x, top, x + w, top); top += used * gap }
          if (bullet) kit.text(typeof bullet === 'function' ? bullet(index) : bullet, x, top + used * 0.8, { size: used, colour: bulletColour, font: 'strong' })
          top = kit.para(item, x + indent, top, w - indent, { size: used, font, line: leading, colour: paint, min: used }).bottom + used * gap
        })
        return { bottom: top, height: top - y, size: used }
      },

      group: ({ x = 0, y = 0, scale = 1, rotate = 0, skewX = 0, stretch = 1, opacity, clip, clipPath, radius = 0, blend } = {}, draw) => {
        const inner = []
        const moved = { ...frame, x: frame.x + x * frame.scale, y: frame.y + y * frame.scale, scale: frame.scale * scale, free: frame.free || rotate !== 0 || skewX !== 0 || stretch !== 1 || Boolean(clipPath) }
        if (clip) moved.cut = cutTo(frame.cut, { x: frame.x + clip.x * frame.scale, y: frame.y + clip.y * frame.scale, width: clip.width * frame.scale, height: clip.height * frame.scale })
        draw(make(ground, inner, moved))
        const turn = [x || y ? `translate(${n(x)} ${n(y)})` : '', rotate ? `rotate(${n(rotate)})` : '', skewX ? `skewX(${n(skewX)})` : '', scale !== 1 || stretch !== 1 ? `scale(${n(scale * stretch)} ${n(scale)})` : ''].filter(Boolean).join(' ')
        let body = `<g${turn ? ` transform="${turn}"` : ''}${opacity != null ? ` opacity="${n(opacity)}"` : ''}${blend ? ` style="mix-blend-mode:${blend}"` : ''}>${inner.join('')}</g>`
        if (clip || clipPath) {
          const key = uid('clip')
          const shape = clipPath ? `<path d="${clipPath}"/>` : `<rect x="${n(clip.x)}" y="${n(clip.y)}" width="${n(clip.width)}" height="${n(clip.height)}"${radius ? ` rx="${n(radius)}"` : ''}/>`
          body = `<defs><clipPath id="${key}" clipPathUnits="userSpaceOnUse">${shape}</clipPath></defs><g clip-path="url(#${key})">${body}</g>`
        }
        add(body)
      },

      /** The size a logo takes in a box, without its canvas padding: { width, height, scale }. */
      logoSize: (box, { logo = book.logo } = {}) => {
        const scale = Math.min(box.width / logo.width, box.height / logo.height)
        return { width: logo.width * scale, height: logo.height * scale, scale }
      },
      /** A logo fitted in a box, trimmed of its canvas padding, in a paint that suits the ground. */
      logo: (box, { logo = book.logo, align = 'center', valign = 'middle', paint, colour: forced, opacity } = {}) => {
        if (!logo) return { x: box.x, y: box.y, width: 0, height: 0, scale: 1 }
        const size = kit.logoSize(box, { logo })
        const x = align === 'start' ? box.x : align === 'end' ? box.x + box.width - size.width : box.x + (box.width - size.width) / 2
        const y = valign === 'top' ? box.y : valign === 'bottom' ? box.y + box.height - size.height : box.y + (box.height - size.height) / 2
        const chosen = forced ? { colour: c(forced) } : logoPaintOn(brand, ground, { prefer: paint })
        const source = forced ? { ...ctx, brand: { ...brand, logoPolicy: undefined } } : ctx
        const art = lockup(source, { ...logo.options, ...(chosen?.colourway ? { colourway: chosen.colourway } : { colour: c(chosen?.colour ?? ink) }) })
        // A drawing made for this ground may have a shape of its own: it is centred in the place of the first.
        const pad = art.pad ?? logo.pad
        const [w, h] = [art.width - 2 * pad, art.height - 2 * pad]
        const same = Math.abs(w - logo.width) < 0.01 && Math.abs(h - logo.height) < 0.01
        const scale = same ? size.scale : Math.min(size.width / w, size.height / h)
        const [dx, dy] = same ? [0, 0] : [(size.width - w * scale) / 2, (size.height - h * scale) / 2]
        add(artOf(`${brand.name} logo`, `<g transform="translate(${n(x + dx)} ${n(y + dy)}) scale(${n(scale)}) translate(${n(-pad)} ${n(-pad)})"${opacity != null ? ` opacity="${n(opacity)}"` : ''}>${art.art}</g>`))
        return { x, y, ...size, paint: chosen }
      },
      /** The symbol fitted in a box; the whole logo for a brand that has no separate symbol. */
      symbol: (box, { colour: forced, paint, align = 'center', valign = 'middle', opacity } = {}) => {
        if (!book.symbol) return kit.logo(box, { colour: forced, paint, align, valign, opacity })
        const [vx, vy, vw, vh] = brand.symbol.viewBox
        const scale = Math.min(box.width / vw, box.height / vh)
        const size = { width: vw * scale, height: vh * scale, scale }
        const x = align === 'start' ? box.x : align === 'end' ? box.x + box.width - size.width : box.x + (box.width - size.width) / 2
        const y = valign === 'top' ? box.y : valign === 'bottom' ? box.y + box.height - size.height : box.y + (box.height - size.height) / 2
        const chosen = forced ? null : logoPaintOn(brand, ground, { prefer: paint })
        const tone = forced ? c(forced) : chosen?.colourway ? paintFor(brand, chosen.colourway) : c(chosen?.colour ?? ink)
        add(artOf(`${brand.name} symbol`, `<g transform="translate(${n(x)} ${n(y)}) scale(${n(scale)}) translate(${n(-vx)} ${n(-vy)})"${opacity != null ? ` opacity="${n(opacity)}"` : ''}>${mark(ctx, tone)}</g>`))
        return { x, y, ...size }
      },
      /** The proportions of a mark a rule names: a logo, `symbol`, `symbol:<id>` or `app-icon`. */
      markSize: (named) => {
        if (!named || named === 'app-icon') return { width: 1, height: 1 }
        const symbol = named === 'symbol' ? book.symbol : named?.startsWith('symbol:') ? brand.symbols?.[named.slice(7)] : null
        if (symbol) return { width: symbol.viewBox[2], height: symbol.viewBox[3] }
        const logo = book.logos.find((entry) => namesLogo(named, entry)) ?? book.logo
        return { width: logo?.width ?? 1, height: logo?.height ?? 1 }
      },
      /** That mark fitted in a box, in a paint that suits the ground, or in `colour`. */
      mark: (named, box, { colour: forced, ...options } = {}) => {
        const { width: w, height: h } = kit.markSize(named)
        const scale = Math.min(box.width / w, box.height / h)
        const at = { x: box.x + (box.width - w * scale) / 2, y: box.y + (box.height - h * scale) / 2, width: w * scale, height: h * scale, scale }
        // Rules may stand for artwork the brand does not hold: an empty frame says so.
        if (!named) {
          kit.rect(at.x, at.y, at.width, at.height, { stroke: kit.line, dash: '3 3' })
          if (at.width > 90) kit.para('Artwork supplied separately', at.x + at.width * 0.12, at.y + at.height / 2 - kit.s.label * 1.3, at.width * 0.76, { size: kit.s.label, anchor: 'middle', maxHeight: at.height / 2 })
          return at
        }
        if (named === 'app-icon') {
          const icon = appIconSvg({ ...ctx, brand: { ...brand, logoPolicy: undefined } })
          const art = icon.slice(icon.indexOf('</desc>') + 7, icon.lastIndexOf('</svg>'))
          kit.group({ clip: at, radius: at.width * 0.22 }, (inner) => inner.raw(artOf(`${brand.name} app icon`, `<g transform="translate(${n(at.x)} ${n(at.y)}) scale(${n(at.width / 1024)})">${art}</g>`, true)))
          return at
        }
        if (named?.startsWith('symbol:') && brand.symbols?.[named.slice(7)]) {
          const id = named.slice(7)
          const [vx, vy] = brand.symbols[id].viewBox
          const chosen = forced ? null : logoPaintOn(brand, ground, options)
          const tone = forced ? c(forced) : chosen?.colourway ? paintFor(brand, chosen.colourway) : c(chosen?.colour ?? ink)
          add(artOf(brand.symbols[id].name ?? id, `<g transform="translate(${n(at.x)} ${n(at.y)}) scale(${n(scale)}) translate(${n(-vx)} ${n(-vy)})">${mark({ ...ctx, brand: { ...brand, logoPolicy: undefined } }, tone, false, id)}</g>`))
          return at
        }
        if (named === 'symbol') return kit.symbol(at, { colour: forced, ...options })
        return kit.logo(at, { logo: book.logos.find((entry) => namesLogo(named, entry)) ?? book.logo, colour: forced, ...options })
      },
      /** Another file of the kit ("templates/poster", "patterns/repeat", "icons/x") fitted in a box. */
      nested: (src, box, { width: w, height: h, align = 'center', frame: edge = true } = {}) => {
        const spec = src.startsWith('templates/') ? brand.templates?.find((entry) => `templates/${entry.id}` === src) : src.startsWith('patterns/') ? brand.patterns?.find((entry) => `patterns/${entry.id}` === src) : null
        const [sw, sh] = [w ?? spec?.width ?? 1, h ?? spec?.height ?? 1]
        const scale = Math.min(box.width / sw, box.height / sh)
        const size = { width: sw * scale, height: sh * scale }
        const x = align === 'start' ? box.x : box.x + (box.width - size.width) / 2
        const y = box.y + (box.height - size.height) / 2
        // Nested ids are numbered per guide kit, and every page has its own; make them the page's.
        const art = guide.nested(src, x, y, size.width, size.height).replace(/\b(clip-)?n(\d+)-/g, (match, clip) => `${clip ?? ''}${id}-${match.slice((clip ?? '').length)}`)
        add(artOf(spec?.label ?? spec?.id ?? src.split('/')[1], art, !src.startsWith('icons/')))
        if (edge) kit.rect(x, y, size.width, size.height, { stroke: line })
        return { x, y, ...size, scale }
      },
      /** A supporting pattern filling a box; repeats the symbol when the brand has no patterns. */
      pattern: (box, { index = 0, colour: tone, opacity, radius = 0, cell } = {}) => {
        const spec = brand.patterns?.length && tone == null ? brand.patterns[index % brand.patterns.length] : null
        asPicture(add, spec?.title ? fill(brand, spec.title) : 'Pattern', () => kit.group({ clip: box, radius, opacity }, (inner) => {
          if (spec) {
            const scale = Math.max(box.width / spec.width, box.height / spec.height)
            inner.nested(`patterns/${spec.id}`, { x: box.x + (box.width - spec.width * scale) / 2, y: box.y + (box.height - spec.height * scale) / 2, width: spec.width * scale, height: spec.height * scale }, { frame: false })
          } else {
            const step = cell ?? Math.max(28, Math.min(box.width, box.height) / 5)
            for (let row = 0; row * step < box.height; row++) for (let col = 0; col * step < box.width; col++) inner.symbol({ x: box.x + (col + 0.18) * step, y: box.y + (row + 0.18) * step, width: step * 0.64, height: step * 0.64 }, { colour: tone ?? accent })
          }
        }))
      },
      /**
       * A picture. The brand's own (`ctx.images`: [{ href }], as data URIs) when it has some, else a
       * scene drawn from its palette, which is plainly a stand-in and never a real photograph.
       */
      photo: (box, { index = 0, radius = theme.radius ?? 0, tone } = {}) => {
        const images = ctx.images ?? []
        if (images.length) {
          kit.group({ clip: box, radius }, (inner) => inner.raw(`<image${ctx.liveText ? ' data-name="Photograph"' : ''} href="${escape(images[index % images.length].href)}" x="${n(box.x)}" y="${n(box.y)}" width="${n(box.width)}" height="${n(box.height)}" preserveAspectRatio="xMidYMid slice"/>`))
          return
        }
        const hues = book.palette.filter((entry) => entry.chroma > 0.12)
        const base = tone ? c(tone) : hues.length ? hues[index % hues.length].hex : c('muted')
        const set = shadesOf(base)
        const at = (stop) => set.find((entry) => entry.stop === stop)?.hex ?? base
        const { x, y, width: w, height: h } = box
        asPicture(add, 'Stand-in photograph', () => kit.group({ clip: box, radius }, (inner) => {
          inner.rect(x, y, w, h, { fill: at(200) })
          const scene = index % 4
          if (scene === 0) {
            inner.circle(x + w * 0.7, y + h * 0.34, Math.min(w, h) * 0.16, { fill: at(50) })
            inner.path(`M${n(x)} ${n(y + h * 0.62)}C${n(x + w * 0.2)} ${n(y + h * 0.42)} ${n(x + w * 0.38)} ${n(y + h * 0.7)} ${n(x + w * 0.6)} ${n(y + h * 0.52)}S${n(x + w * 0.9)} ${n(y + h * 0.5)} ${n(x + w)} ${n(y + h * 0.58)}V${n(y + h)}H${n(x)}Z`, { fill: at(500) })
            inner.path(`M${n(x)} ${n(y + h * 0.8)}C${n(x + w * 0.3)} ${n(y + h * 0.66)} ${n(x + w * 0.6)} ${n(y + h * 0.9)} ${n(x + w)} ${n(y + h * 0.74)}V${n(y + h)}H${n(x)}Z`, { fill: at(800) })
          } else if (scene === 1) {
            const steps = [0.52, 0.34, 0.62, 0.28, 0.46, 0.7, 0.4]
            steps.forEach((top, i) => inner.rect(x + (w / steps.length) * i, y + h * top, w / steps.length + 1, h * (1 - top), { fill: at([700, 500, 800, 600, 900, 500, 700][i]) }))
          } else if (scene === 2) {
            for (let i = 6; i > 0; i--) inner.circle(x + w * 0.32, y + h * 0.7, Math.max(w, h) * 0.17 * i, { fill: at([50, 100, 300, 500, 600, 800][i - 1]) })
          } else {
            inner.path(`M${n(x)} ${n(y + h)}L${n(x + w * 0.42)} ${n(y + h * 0.24)}L${n(x + w * 0.66)} ${n(y + h * 0.62)}L${n(x + w * 0.8)} ${n(y + h * 0.42)}L${n(x + w)} ${n(y + h * 0.7)}V${n(y + h)}Z`, { fill: at(600) })
            inner.path(`M${n(x + w * 0.42)} ${n(y + h * 0.24)}L${n(x + w * 0.66)} ${n(y + h * 0.62)}L${n(x + w * 0.5)} ${n(y + h)}H${n(x + w * 0.3)}Z`, { fill: at(800) })
          }
        }))
      },

      /** A dimension line with end ticks and an optional label. */
      dimension: (x1, y1, x2, y2, value, { stroke = accent, size = sizes.label, offset = 8 } = {}) => {
        const across = Math.abs(y2 - y1) < Math.abs(x2 - x1)
        kit.rule(x1, y1, x2, y2, { stroke })
        for (const [x, y] of [[x1, y1], [x2, y2]]) across ? kit.rule(x, y - 5, x, y + 5, { stroke }) : kit.rule(x - 5, y, x + 5, y, { stroke })
        if (value) across ? kit.text(value, (x1 + x2) / 2, y1 - offset, { size, anchor: 'middle', font: 'label' }) : kit.text(value, x1 + offset, (y1 + y2) / 2 + size * 0.35, { size, font: 'label' })
      },
      tick: (cx, cy, r, { fill: paint = '#1A7F4B' } = {}) => { kit.circle(cx, cy, r, { fill: paint }); kit.path(`M${n(cx - r * 0.42)} ${n(cy + r * 0.04)}L${n(cx - r * 0.1)} ${n(cy + r * 0.36)}L${n(cx + r * 0.46)} ${n(cy - r * 0.32)}`, { stroke: '#FFFFFF', width: r * 0.22, cap: 'round' }) },
      cross: (cx, cy, r, { fill: paint = '#D92D20' } = {}) => { kit.circle(cx, cy, r, { fill: paint }); kit.path(`M${n(cx - r * 0.34)} ${n(cy - r * 0.34)}L${n(cx + r * 0.34)} ${n(cy + r * 0.34)}M${n(cx + r * 0.34)} ${n(cy - r * 0.34)}L${n(cx - r * 0.34)} ${n(cy + r * 0.34)}`, { stroke: '#FFFFFF', width: r * 0.22, cap: 'round' }) },
      /** The family name a face is shown under. */
      faceName: (role) => { const face = faceOf(brand, faceKey(role)); return face.family ?? String(face.stack ?? 'Sans').split(',')[0] },
      faceKey
    }
    return kit
  }
  const out = []
  const base = make(c(theme.ground ?? 'paper'), out, { x: 0, y: 0, scale: 1, free: false, bounds: null })
  return { kit: base, out, issues }
}

/** Splits a box into `count` cells, `columns` to a row (chosen from the shape when not given). */
export const cells = (box, count, { columns, gap = 20, rowGap = gap, aspect = 1.6, maxRows } = {}) => {
  if (!count) return []
  let across = columns
  if (!across) {
    let best = -1
    for (let tryColumns = 1; tryColumns <= count; tryColumns++) {
      const rows = Math.ceil(count / tryColumns)
      if (maxRows && rows > maxRows) continue
      const w = (box.width - gap * (tryColumns - 1)) / tryColumns
      const h = (box.height - rowGap * (rows - 1)) / rows
      const used = Math.min(w, h * aspect) - (rows * tryColumns - count) * 0.01
      if (used > best) { best = used; across = tryColumns }
    }
  }
  const rows = Math.ceil(count / across)
  const w = (box.width - gap * (across - 1)) / across
  const h = (box.height - rowGap * (rows - 1)) / rows
  return Array.from({ length: count }, (_, index) => ({ x: box.x + (index % across) * (w + gap), y: box.y + Math.floor(index / across) * (h + rowGap), width: w, height: h, column: index % across, row: Math.floor(index / across), columns: across, rows }))
}
export const inset = (box, x, y = x) => ({ x: box.x + x, y: box.y + y, width: box.width - 2 * x, height: box.height - 2 * y })
