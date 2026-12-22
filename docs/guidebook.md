# Guidebooks

A guidebook is a brand's whole guide, drawn from its `brand.json`. It is made of three kinds of part
that know nothing about each other, so any of them can be changed or reused alone:

| Part | Where | What it is |
| --- | --- | --- |
| Section | `src/engine/guidebook/sections/<id>.js` | One subject (clear space, palette, tone of voice…): its words, and one or more **figures**, the drawings that show it |
| Layout | `src/engine/guidebook/layouts/<id>.js` | A page system: size, margins, type sizes, cover, contents, chapter pages, the running page and the back cover. It never names a brand |
| Settings | `brand.guidebook`, or a saved recipe | The choices for one book: layout, title, order, what is hidden, rewritten words, which figure a section uses |

Any brand works in any layout, and any figure works in any layout, including the ones a layout
brought with it.

```js
import { guideBook, guidebookSnapshot } from 'brandkit/guidebook'
const book = guideBook({ brand, fonts, images }, { layout: 'classic' })
book.pages[0].render()     // one page as an SVG document
book.issues                // text cut off, overlapping or hard to read; empty when all is well
book.sections              // every section and whether it is shown, hidden or empty
guidebookSnapshot(book)    // pages for the PDF, Word and HTML exporters
```

`images` is optional: `[{ href }]` data URIs used where a layout shows a photograph. Without it the
pictures are plain scenes drawn from the palette.

On the command line:

```sh
node bin/brandkit.mjs guidebook brand.json --layout classic --out guide     # SVG pages; --html for one printable page, --pptx for editable slides
node scripts/guidebook-proof.mjs brands/northwind classic out    # contact sheets, and the issues
```

### PowerPoint

`guidebookPptx(ctx, settings, { png })` in `src/export/guidebook-pptx.js` draws the pages with
`ctx.liveText` and hands them to document-kit's `writePptx`. The result is a deck people can edit:

- words are text boxes, a wrapped paragraph is one box, and each page's heading is the slide's title;
- panels, rules, swatches and logos are PowerPoint shapes, and a logo is one named group;
- the brand's colours and typefaces are the theme, so changing the theme changes the slides;
- chapters are PowerPoint sections, and *Title and text*, *Title only* and *Blank* layouts are ready
  for new slides;
- fonts are embedded when their licence allows it, and any that are not are named after the download.

Templates, patterns and photographs stay pictures. Photographs keep their crop, so *Change Picture*
works. In a figure, draw text with `k.text` and `k.para`; text drawn with `k.raw` as outlines, or
inside a turned group, reaches PowerPoint as shapes.

## Settings (`brand.guidebook`)

| Key | Meaning |
| --- | --- |
| `layout` | A layout id |
| `title`, `edition`, `date` | Cover text |
| `contents`, `dividers`, `closing` | `false` leaves those pages out |
| `defaults` | `false` leaves out sections the brand has not written anything for |
| `order` | Section ids to put first; the rest follow in the usual order. Chapters stay together |
| `hidden` | Section ids to leave out |
| `sections` | Per section: `title`, `text` and `notes` (text or a list of paragraphs) and `figure` (a figure id) |

A recipe (`guidebookRecipe`, `parseGuidebookRecipe`) is the same object in a file, to use on another brand.

## Guidance (`brand.guidance`)

What a brand book says beyond the identity itself. Every topic is optional; most sections have a
sensible default. `GUIDANCE_TOPICS` in `src/engine/guidance.js` lists each topic with its fields.

| Topic | Fields |
| --- | --- |
| `strategy` | `vision`, `positioning`, `idea`, `personality` [{title, text}] |
| `voice` | `summary`, `principles` [{title, text, do[], dont[]}], `messages[]`, `use[]`, `avoid[]` |
| `naming` | `text`, `do[]`, `dont[]` |
| `clearSpace` | `text`, `ratio` (share of the logo's height), `measure` (in words), `items` [{logo, ratio, top, right, bottom, left, measure, text}]: the versions whose space differs. A side left out takes `ratio`, and `ratio` left out takes the general one |
| `minimumSizes` | `text`, `items` [{label, logo, mm, px, by: width or height}]; `logo` is a signature id, layout or `symbol` |
| `marks` | `text`, `items` [{title, logo, text, ratio, top, right, bottom, left, measure, mm, px, by, colour, grounds[], do[], dont[]}]: a mark with rules of its own. `logo` is a logo, `symbol`, `symbol:<id>` or `app-icon`; leave it out when the brand does not hold the artwork |
| `placement` | `text`, `positions[]` (`top-left`, `top-right`, `bottom-left`, `bottom-right`, `top-center`, `bottom-center`, `center`) |
| `partners` | `text`, `separator` (`rule`, `times`, `plus`, `space`), `names[]`, `rules[]` |
| `files` | `text`, `items` [{label, use, formats[], logo, paint}] |
| `palette` | `text`, `groups` [{label, text, colours[]}] |
| `proportions` | `text`, `items` [{colour, share}] |
| `pairs` | `text`, `items` [{ground, text (key or list), note}] |
| `type` | `text`, `do[]`, `dont[]`, `hierarchy` [{label, font, size, line, tracking, caps, sample, use}], `fallback` {family, text} |
| `grids` | `text`, `items` [{id, label, width, height, columns, rows, margin, gutter, logo, note}] in mm |
| `device`, `icons`, `illustration` | `text`, `do[]`, `dont[]` |
| `photography` | `text`, `categories` [{title, text}] |
| `motion` | `text`, `principles` [{title, text}] |
| `accessibility` | `text`, `rules[]` |
| `decision` | `text`, `steps` [{question, yes, no, logo}] |
| `faq` | `items` [{question, answer}] |
| `checklist` | `items[]` |
| `more` | `text`, `items` [{title, text, do[], dont[]}]: any subject without a topic of its own |
| `legal` | `text`, `lines[]`, `approval` |

Text may use `{name}` and other brand placeholders, `**bold**` and `==highlight==`.

## Writing a section

```js
export default {
  id: 'naming', chapter: 'voice', label: 'Name in text',
  has: (book) => …,          // is there anything to say or show for this brand?
  given: (book) => …,        // did the brand write it, or is it the default?
  title: (book) => '…',      // the heading, in sentence case
  text: (book) => ['…'],     // paragraphs
  notes: (book) => ['…'],    // optional small print
  items: (book) => […],      // optional: what is shared out over pages
  suits: (book, figure) => …, // optional: can this drawing show this brand? If not, the section's first is used
  figures: { rules: { label: 'Do and don’t', capacity: 6, draw: (k, box, book, { items }) => … } }
}
```

The first figure is the default. `capacity` is how many `items` fit on one page; more items make more
pages. Add the id to `section-ids.js` and the file to `sections/index.js`. `book` is described in
`model.js`.

## Writing a layout

`layouts/classic.js` is the example. A layout is:

```js
export default {
  id, label, description, width, height,       // page size in px; 1 px prints as 0.75 pt
  theme: { sizes, faces, ground, mark, radius }, // or (book) => theme
  figures: { palette: 'cards' },               // the figure each section uses here
  capacity: { palette: 8 },                    // when this page fits more or fewer than the figure says
  own: { palette: { 'folio-table': { label, capacity, draw } } },  // figures this layout brings
  cover(k, page), contents(k, page), chapter(k, page), section(k, page), closing(k, page)
}
```

- `theme.sizes`: `cover, title, heading, lead, body, small, label`. `theme.faces` puts a layout's own
  order of brand font roles first (`{ title: ['black', 'display'] }`); a role the brand lacks is skipped.
  `theme.ground` is a colour role or hex. `theme.radius` rounds panels. `theme.mark` colours `==highlights==`.
- `page` has `kind, number, total, chapter {id, label, number}, section {id, label, title, number, text[], notes[]}, part, parts, items, contents, book` and `figure(box, { k, variant })`. Pass the `k` of a panel when the figure sits on a coloured panel.
- `own` figure ids must be unique across layouts: start them with the layout's id.
- Leave out `chapter`, `contents` or `closing` if the page system has none.

### The kit (`k`)

`kit.js` documents each call at the top and beside its definition. The ones to know: `text` (y is the
baseline), `para` (y is the top; give `maxHeight` and it shrinks to fit), `list`, `rect`, `rule`, `path`,
`circle`, `panel(box, ground)` and `on(ground)`, which return a kit whose ink, muted text, lines,
accent and logo suit that ground, `group` for transforms and clips, `logo`, `symbol`, `nested`,
`photo`, `pattern`, `dimension`, `tick`, `cross`, `measure`, and `cells(box, count, …)` to share out a box.

Rules that keep a layout usable for every brand:

1. No brand names, slogans, colours or shapes copied from anywhere. Use roles (`primary`, `ink`,
   `light`, `paper`, `reverse`) and `book.palette`, never a hex value. Black, white and the red and green of ticks and
   crosses are the exception.
2. Take text colour from the kit of the panel it sits on. Never assume a role is dark or light.
3. Give every `text` a `maxWidth` and every `para` a `maxHeight`: names and headings vary in length,
   and a brand may have wide type, one colour, no symbol, no patterns or no templates.
4. Body text is at least 12 px on a 1280 px page, in proportion on others.
5. `book.issues` must be empty for every brand it is tried on. `test/guidebook.test.js` checks all
   layouts against several brands.

## Topics and pages in the app

**Guide → Guidebook** (`?view=guide&book=guidebook`; the older `?view=guidebook` still opens it) picks the layout, sections, figures and words and exports the book. The
**Brand rules** view shows and edits `brand.guidance`.
