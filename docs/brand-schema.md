# brand.json

One JSON document is a whole identity. brandkit draws every file of a kit from it: logos,
symbols, patterns, icons, templates, the brand guide, logo sheets, web files. Worked examples
are in this repository:

- [`brands/northwind/brand.json`](../brands/northwind/brand.json): built with the same starter as **New brand**, then extended with maps, pattern collections and [12 mockups](examples.md) by `npm run make:example`.
- First Form (`firstform`, made in the 1stform/design-system repository and published as a pack
  with each release): its symbol is `paths` (the cube-F mark's two polygons, with `microPaths`
  that widen the channel between them), and its wordmark is two outlined lines.
- [`brands/bc-province-1977/brand.json`](../brands/bc-province-1977/brand.json) and
  [`brands/bc-hydro-1983/brand.json`](../brands/bc-hydro-1983/brand.json): two historical identity
  programs, written by `npm run make:bc` from scripts that carry each manual measurement with its
  source. They exercise composed signatures, colourways, departments, and templates in
  millimetres.
- [`brands/unbc/brand.json`](../brands/unbc/brand.json): complete supplied institutional
  artwork, permitted logo colours, minimum physical size, source resources and separate
  department/subdepartment document text. `npm run make:unbc` records the official rules and
  local application defaults separately.

Paths to files (`fonts.*.file`, `files`) are relative to the folder holding brand.json. A path the
brand does not carry itself is looked up in the built-in brands' folders, which is how a starter
brand uses the shared Inter and Space Mono files.

Copy can refer to the definition with `{placeholders}`: `{name}`, `{upperName}`,
`{displayVersion}`, `{copy.tagline}`, `{symbol.viewBox.2}`, `{lockup.iconHeight}`,
`{derived.diameter}`, `{derived.gap}`, `{derived.dotCount}`, `{derived.rows}`, `{fonts.body.label}`…
An unknown placeholder is left as written, so a typo shows on the page.

## Workspace visibility

**Edit brand → Sections** controls authoring tools for the current brand. Use **Save in this browser** to keep changes. **Use automatic visibility** removes all overrides. The settings also travel with `brand.json`.

```json
"workspaceSections": { "vehicles": true, "clothing": false }
```

Each optional entry is a boolean. A value of `true` lets someone start in an empty tool. A value of `false` hides it while preserving its data. Omit a key to follow the brand’s content.

| Key | Shown automatically for |
| --- | --- |
| `guide` | Every brand, for its guidebook. The brand guide and logo sheets join it when the brand has guide pages or reference sheets. A shared view shows the section only for those, or for a saved `guidebook` |
| `vehicles` | Vehicles, vehicle liveries or a local vehicle draft |
| `clothing` | Apparel designs or a local clothing draft |
| `devices` | Device mockups, custom frames or a local device draft |
| `products` | A product family with items |
| `documents` | Documents, a documentation profile or publications |
| `web` | Web configuration |

Client pack also needs a second available brand. Shared views ignore browser drafts, omit empty product setup and only allow their existing read-only sections. These preferences control navigation. They do not remove files or protect confidential content.

## Identity

| Key | What it is |
| --- | --- |
| `id` | Lower-case slug. Prefixes file names (`symbol/<id>-symbol-black.svg`). |
| `name`, `version`, `displayVersion` | Shown in titles, the guide's running head, the kit's index. |
| `colours` | Palette: `{ "midnight": "#0B2B4A", … }`. Six-digit hex. Keys appear in file names. |
| `colourNames` | Optional display names, when title case of the key is not right. |
| `roles` | Which colour does which job: `ink`, `paper`, `muted`, `primary`, `light`, `reverse`, `line`, `rule`. Templates and guide pages ask for roles, so a new palette re-colours them. A role may name a palette key or a literal hex. |
| `logoColours` | Colours every logo is drawn in. `currentColor` gives the inheriting variant. |
| `rasterColours` | The subset that also gets PNG and PDF files. |
| `fonts` | Faces by role: `body`, `bold`, `display`, `displayRegular`, `extra`, `label`. Each `{ family, stack, weight, style?, file, web, label, slant?, office?, consumerFamily?, officialFamily?, note? }`. `file` (TTF or OTF) is used to outline text; `web` (WOFF2 or any) goes in `@font-face`. `slant` (degrees) shears outlines for a face with no italic. See the font distinctions below. |
| `typography` | Headline, body and label settings for tokens and CSS. `labels.textTransform` accepts `none`, `uppercase`, `lowercase` or `capitalize`; omitted or unrecognized values retain the existing `uppercase` default. |
| `logoPolicy` | Optional permitted paint, standalone-symbol, physical-width and clear-space controls. |
| `organization` | Institutional name and separate document-text naming configuration. |
| `extension` | A package that adds what brand.json cannot describe, by name (`src/extensions/index.js`). It may provide `profilePictures` (shown in Departments) and a `view` (a tab of its own). UNBC's, `unbc`, draws social-media profile pictures with the UNBC logo package and adds a **Door signs** tab from the door-sign package. |
| `brandArchitecture` | Related brands with explicit relationship labels and notes. |
| `products` | A product family: named products set beside the unchanged parent logo, each with an accent and a pictogram. See [Product families](#product-families). |
| `officialResources` | Source-resource metadata and links; supplied local files must also be listed in `files`. |

### Official faces and rendering substitutes

`fonts.*.family` names the actual font program loaded by the engine. `office` names the face
requested in Office documents. Set `consumerFamily` when a downstream application's intended
body face differs from the bundled renderer; design tokens and the portable profile then use
that family. `officialFamily` records the authoritative identity face without claiming that its
font program is included. `stack` remains the CSS fallback stack, and `note` explains the choice.

For example, UNBC declares `family: "Helvetica Neue LT Pro"`, `office: "Arial"`,
`consumerFamily: "Arial"` and `officialFamily: "Helvetica Neue"`. The bundled LT Pro faces set
the artwork; Arial, the university's documented alternative, is what Office files, email and
web pages name, because the faces' licence allows preview and print embedding only. The consumer profile exposes this distinction as `family`,
`renderingFamily`, `officialFamily` and `note`; it contains no font binaries. Logo artwork stays
outlined and does not depend on any of these body-font selections.

### Fixed institutional artwork

For artwork that permits only specified variants, define one fixed `art` signature and explicit
colourways, then declare the optional controls:

```json
"logoPolicy": {
  "allowedColours": ["green", "black", "white"],
  "allowInheritedColour": false,
  "standaloneSymbol": false,
  "minimumWidthMm": 38.1,
  "clearSpaceRatio": 0.036905884246591095,
  "note": "Use the complete supplied logo and observe its permitted background rules."
},
"web": { "icons": false }
```

| Field | Behaviour |
| --- | --- |
| `allowedColours` | Required when `logoPolicy` is present. Nonempty array of keys in `colours`. Logo rendering checks the resolved paint, including every role in a colourway, against this set. A literal resolving to a permitted colour is accepted. |
| `allowInheritedColour` | `false` rejects `currentColor` and removes the inherited-colour export. The generated fixed-artwork React component selects explicit colourways and their configured backgrounds. |
| `standaloneSymbol` | `false` rejects symbol/motif rendering and standalone symbol export, and omits symbol files and corresponding previews. The required `symbol` data may hold the complete source artwork for structural compatibility; that does not make it a permitted isolated mark. |
| `minimumWidthMm` | Positive minimum width. Native templates reject complete-logo placements below this physical width. Use the same value in `lockup.minimumHorizontalWidthMm`, which the shared document profile also reads. |
| `clearSpaceRatio` | Nonnegative ratio of logo width used to calculate surrounding space. Record whether it is an official numeric rule or an implementation measurement of an official visual rule. |
| `note` | Plain-language restrictions and context, carried to consumers. Background and approval requirements must remain explicit in the source notes. |
| `web.icons` | `false` omits generated favicon/app-icon files and links. Direct favicon/app-icon render calls reject instead of shrinking the logo into a new mark. |
| `web.favicon.symbol`, `web.appIcon.symbol` | One of `symbols` to draw instead of the brand symbol, for a brand whose symbol is too wide or detailed to read at 16 pixels. It is fitted by its longer side. |

`logoDimensions(brand, widthMm)` from `brandkit/engine` validates the width and returns
`widthMm`, `minimumWidthMm`, `clearSpaceMm` and `totalWidthMm`. The reserved space is the larger
of `widthMm × clearSpaceRatio` and `documentation.logo.clearSpaceMm`. A document's spacing can
therefore exceed the identity minimum without redefining it. Preserve the artwork's aspect
ratio and distinguish its visible width from any padded canvas. UNBC's source signature has
zero intrinsic padding so 38.1 mm means 38.1 mm of visible full artwork.

The fixed-artwork React component also preserves proportional sizing and reserves the measured
clear space. Its numeric width is in CSS pixels, with the print minimum mapped at 96 px/in;
that mapping is an implementation choice, not a separately published digital standard.
Use `colourways.*.ground` for the intended preview/component background. The paint check does
not infer whether every surrounding photograph or separately authored page obeys the source's
background guidance.

For UNBC, the 38.1 mm minimum and the B-to-N clear-space definition come from the official
manual. The numeric ratio is a conservative measurement of the supplied SVG. The default
55 mm document logo, 8 mm reserved space and page-layout measurements are local decisions.
See [`brands/unbc/reference/identity-rules.json`](../brands/unbc/reference/identity-rules.json)
for the source pages and measured values. Other brands without these controls retain their
existing behaviour.

## Symbol

```json
"symbol": { "name": "dots", "viewBox": [0, 0, 256, 256], "radius": 40, "microRadius": 36,
            "centres": [[40, 40], [128, 40], …], "horizontalPitch": 88, "verticalPitch": 88, "rows": [3, 2, 1] }
```

A symbol is one of:

- **circles**: `centres` and `radius` (and `microRadius` for the favicon variant);
- **paths**: `paths` (strings or `{ d, fillRule?, fill? }`), with optional `microPaths`;
- **markup**: `markup`, an SVG fragment drawn in the viewBox (for a mark that is artwork, not
  geometry). Shapes inherit the fill the engine sets, so leave them unfilled to recolour. A
  multi-colour mark fills its parts with `{role}` placeholders (`fill="{primary}"`): one colour
  paints every role, and a brand with `colourways` also gets the symbol in each colourway
  (`symbol/<id>-symbol-<colourway>.svg`, PNG and PDF); a guide `symbol` element takes `colourway`.

A mark that has to be drawn again for dark grounds (a face that is open on paper and filled on a
dark colour, say) holds its other drawings under `colourways`, as a signature does (see
[A second drawing](#a-second-drawing-for-dark-grounds)). The same goes for each of `symbols`.

## Wordmark

```json
"wordmark": {
  "height": 82.5, "left": -0.5,
  "glyphs": { "h": "M66.5 0H48V31.7…", "b": "…", "harbour": "…" },
  "variants": {
    "harbour": { "width": 438.910343, "parts": [{ "glyph": "h", "x": 0, "attrs": { "data-letter": "h" }, "fillRule": "evenodd" }, …] },
    "hb": { "width": 203, "parts": […] }
  },
  "editable": { "hybrid": { … }, "text": { … } }
}
```

`glyphs` are outlines in wordmark units (`height` tall, baseline at the bottom). A variant places
them (`x`, `y`) and says where the artwork ends (`width`); `left` is any overhang before x = 0. A
part may instead be `{ "text": "acme", "font": "display", "size": 100, "x": 0, "y": 80 }`, set
from a face at render time; the starter outlines typed text once and stores the glyph, which is
the sturdier choice for a production logo. `editable` alternatives keep some lettering as live
`<text>` for people who need to edit it in a design tool.

## Signatures, colourways and departments

A brand whose logo is composed rather than fixed defines `signatures` instead of `families`. The
Province's 1977 ministerial signature sets any ministry's name on one cap-height grid; BC Hydro's
four signatures are fixed artwork in up to three colours. Both are described the same way:

```json
"signatures": [{
  "id": "horizontal", "label": "Flush-left, horizontal", "departmental": true, "use": "Stationery and advertising.",
  "metrics": { "font": "medium", "capHeight": 100, "baseline": 100, "logotypeX": 590 },
  "elements": [
    { "type": "symbol", "x": 0, "y": 0, "height": 390 },
    { "type": "stack", "id": "province", "x": 590, "y": 100, "items": [{ "text": "Province of", "size": 137.17, "font": "medium", "leading": 145 }, …] },
    { "type": "stack", "id": "ministry", "x": 1890, "y": 100, "items": [{ "field": "ministry", "size": 137.17, "font": "regular", "leading": 145, "wrap": 1300 }, …] },
    { "type": "rule", "x1": 590, "x2": "auto", "y1": "after:ministry,province+95", "width": 11.4, "when": "address" }
  ]
}]
```

Signature elements, in any units (the canvas is fitted to what is drawn):

| Type | What it is |
| --- | --- |
| `symbol` | A brand symbol (`brand.symbol`, or one of `brand.symbols` by `symbol`) at a height. |
| `art` | Fixed artwork with `bounds`; `{role}` placeholders in its markup take the colourway's colours. |
| `text` | A line: `text`, or a `field` filled from the values (a ministry, a branch). |
| `stack` | Lines one under another, each item with its own size, face and `leading`, `gapBefore`, `wrap`, `openers` (words such as "and" and "&" that open a wrapped line rather than end one), `caps`, `join` (set a multi-line field on one line), `when` (only if a field is filled). |
| `run` | One line in several faces: "**Province of British Columbia** Ministry of …". |
| `rule` | A rule; `y` may be `after:<stack>+gap`, `x2` may be `auto` (to the artwork's edge), `when` a field. |

`metrics` (the logotype's cap height, baseline and left edge, in signature units) let a template
place a signature the way manuals measure it: as "a 36 point signature" hanging from its cap line,
or with the left of its logotype on a column.

`colourways` say what each colour role is painted in: `{ "positive": { "label": …, "roles": {
"symbol": "brown", "type": "black" } }, "black": { "all": "black" }, … }`. `defaultColourway`
picks the one used when none is named; a colourway's `ground` is the background it is shown on.
A template `logo`'s `colourway` must be one of these (validation says so); a name the brand does
not define, such as another brand's `positive`, is drawn in the default colourway rather than in
an invalid colour.

### A second drawing for dark grounds

Recolouring is not always enough: some logos are drawn twice. A signature, `symbol` or any of
`symbols` takes its other drawings under `colourways`, each named for a colourway of the brand, or
`reverse` for every dark ground without one of its own:

```json
"symbol": { "viewBox": [0, 0, 100, 100], "markup": "…", "colourways": { "reverse": { "markup": "…", "viewBox": [0, 0, 96, 100] } } },
"signatures": [{ "id": "main", "elements": [ … ], "colourways": { "reverse": { "elements": [ … ], "padding": 0 } } }]
```

A signature's drawing needs `elements` and may set `padding` and `metrics`; a symbol's needs
`centres`, `paths` or `markup`. A symbol drawing with a `viewBox` of its own is fitted and centred
in the first one's box, so nothing that measures the symbol changes. A ground is dark when the
colourway's `ground` is, or, where it names none, when every colour in it is light; a plain colour
counts as light or dark itself. An inherited colour (`currentColor`) takes the first drawing: the
kit adds an `-on-dark` file beside it, and the React component an `on="dark"` prop. A brand with a
typeset wordmark (`families`) can do this for its symbol, not for its lettering.

`departments` are the units a signature is set for: `{ "label": "Ministry", "field": "ministry",
"items": [{ "id": "forests", "name": "Ministry of Forests", "years": "1976–1986", "values": {
"ministry": "Ministry of\nForests" } }] }`. The kit sets every `departmental` signature for every
item (`logos/<folder>/<id>/`); the app's logos view and template studio fill their fields from the
chosen one. An item may also carry a `group` (the menus list items under it), a `path` (where the
unit sits in the organization), `alternateOf` (the full name of a short form) and `matched` (the
official artwork its line breaks were matched to). Optional `departments.note` explains the list.

A brand with departmental signatures and `departments` has a **Departments** view: a sub-logo
editor for any listed unit or a typed name, whose wrapping follows the signature's `wrap` and
`openers` and which warns when a word is too long to break. UNBC's sub-logo is one `art` element
(the full logo) and one `stack` hanging the `department` field under it.

## Organizational names and relationships

Use `organization` when names should be editable document attribution beneath a fixed logo.
This differs from `departments`, which composes signatures according to an established source
construction. The **Departments** view is shown for brands with either. When a brand has both, as
UNBC does, the sub-logo chosen there also names its documents and templates.

```json
"organization": {
  "name": "University of Northern British Columbia",
  "shortName": "UNBC",
  "kind": "university",
  "naming": {
    "mode": "document-text",
    "levels": ["department", "subdepartment"],
    "note": "Department names are document text; official departmental logos are supplied separately.",
    "sourceUrl": "https://www.unbc.ca/communications-and-marketing/logos-and-graphic-standards"
  }
},
"brandArchitecture": {
  "relatedBrands": [{
    "id": "sparklab",
    "label": "SPARK Lab",
    "relationship": "UNBC lab",
    "note": "A separate identity in this kit; this relationship does not establish an approved sub-logo."
  }]
},
"officialResources": [{
  "title": "Official UNBC letterhead",
  "url": "https://www.unbc.ca/sites/default/files/sections/communications-and-marketing/lhopt1official.docx",
  "format": "docx",
  "localPath": "official-templates/lhopt1official.docx",
  "note": "Original university template retained without edits."
}]
```

`organization.name` is required and `organization.naming.mode` must be `document-text`.
The current naming workflow has two fields, `department` and `subdepartment`; `levels` describes
them and does not create arbitrary extra hierarchy levels. Names are normalized to one line
of source text, have at most 180 characters each and wrap at the available width, including
long words. A subdepartment requires a department in the naming/publication workflow. Save
through **Departments**, or edit the affiliation fields in **Documents**, to carry the names
into both publication values and the native template fields with those IDs. The sizing-preview
width is a calculator setting, not a change to `documentation.logo.widthMm`.

Publishers and CLI callers supply `values.affiliation: { department, subdepartment }`; the flat
`values.department` and `values.subdepartment` aliases are also accepted. The exported
publication stores `affiliation` separately from the logo. Importing its JSON retains the names
as editable content. Empty levels disappear. Native templates should leave their naming defaults
empty and reserve sufficient space for the supported name lengths.

`brandArchitecture.relatedBrands` records links to other brand IDs with `label`, `relationship`
and `note`; it does not inherit their artwork, merge identities or prove that an associated
organization is a department. UNBC records SPARK Lab as a university lab and Over the Edge as
an independent newspaper. Use evidence for the relationship and retain any qualification.

`officialResources` is descriptive metadata, not a download instruction. `localPath` identifies
an already-supplied file relative to the brand directory; list it in `files` to include its
bytes. For brands with `logoPolicy`, supplied files under `reference/` and
`official-templates/` are retained in task packs when asset inclusion is enabled. The source
identity/provenance JSON and notes travel with the assets. Preserve official originals and
record retrieval dates, source URLs, hashes and any transformations separately from local
application templates.

## Families and lockups

```json
"families": [{ "id": "harbour", "wordmark": "harbour", "typeHeight": 120, "label": "harbour" }, …],
"lockup": { "iconHeight": 120, "iconGap": 8, "stackedIconHeight": 128, "stackedTypeHeight": 88,
            "stackedGap": 28, "canvasPadding": 16, "wordmarkHeight": 120, … }
```

Each family is drawn in four layouts: `horizontal`, `stacked`, `wordmark`, `symbol`.

A variant may carry its own `height` (wordmark units), used in place of `wordmark.height` when that
variant is scaled: a wordmark without its subtext line, or one stacked on several lines, is a
different height from the rest. A family whose logo is its lettering alone sets `lockupSymbol:
false`: its `horizontal` layout is its wordmark at `typeHeight` with no symbol beside it, and its
`stacked` layout is the variant named by `stackedWordmark` (or its own) at `stackedTypeHeight`, with
no symbol above it. The `wordmark` and `symbol` layouts are unchanged. Over the Edge uses both
([`brands/overtheedge/brand.json`](../brands/overtheedge/brand.json)).

A family with `stackedWordmark` also supports the `wordmark-stacked` layout, which draws only that lettering in its original proportions. The kit includes separately named horizontal and stacked wordmark exports. In the overview, Layout is a dropdown and Wordmark is an independent checkbox.

## Product families

A company whose products share its identity declares them in `products`. The parent logo is a
locked asset: no lockup redraws, re-typesets or rescales it. A product varies only by its name, a
descriptor, an accent colour and a pictogram, and, where the product already has finished
artwork for its name (a publication's title), by that [logotype](#logotypes) in place of the
typeset name.

```json
"products": {
  "label": "Products", "status": "proposed",
  "note": "The logo is the fixed parent identity.",
  "parent": { "family": "hb" },
  "lockup": {
    "arrangements": ["endorsed", "label", "product-led", "compact"],
    "name": { "font": "display", "tracking": -0.04, "size": 0.6 },
    "label": { "font": "label", "tracking": 0.12, "caps": true, "size": 0.2 }
  },
  "tile": { "styles": ["symbol", "icon", "paper"] },
  "directions": [
    { "id": "a", "label": "A · Endorsed", "arrangement": "endorsed", "tile": "symbol", "summary": "The company leads." },
    { "id": "b", "label": "B · Product-led", "arrangement": "product-led", "tile": "icon" }
  ],
  "items": [
    { "id": "atlas", "name": "Atlas", "fullName": "Harbour Atlas", "descriptor": "Shared geospatial workspace",
      "role": "platform", "status": "proposed", "accent": "#7FA6BA", "accentName": "Slate blue",
      "accentText": "#56717E", "icon": "layers" }
  ]
}
```

| Key | What it is |
| --- | --- |
| `label`, `status`, `note` | The tab's name (default "Products"), a badge such as `proposed`, and a line shown at the top of the view. |
| `parent` | The logo every lockup embeds: `{ "family": id }` for a fixed family, drawn in its `horizontal` layout (default: the first family), or `{ "signature": id, "colourway": id }` for a brand that composes signatures (default: the first signature in the default colourway). |
| `lockup.arrangements` | The arrangements on offer, in order. Default all four; `compact` is left out when `logoPolicy.standaloneSymbol` is `false`. |
| `lockup.name` | How a product's name is set: `font` (a role in `fonts`, default `display`), `tracking` in ems (default `typography.headlines.trackingEm`), `size` as a fraction of the logo's height (default `0.6`), and `leadSize`, the same for the `product-led` name (default `1.05`). |
| `lockup.label` | How labels and descriptors are set: `font` (default `label`), `tracking` (default `typography.labels.trackingEm`, else `0.12`), `caps` (default `true`), `size` of the `label` arrangement's name as a fraction of the logo's height (default `0.2`). |
| `lockup.baseline` | Where the logo's lettering sits, as a fraction of its artwork height. Default: the foot of a fixed family's wordmark (`1` where the lettering is as tall as the symbol), or `1` for a signature. |
| `tile.styles` | The app-tile styles on offer. Default `symbol`, `icon`, `paper`; `symbol` is left out when the symbol may not stand alone, and no tiles are made when `web.icons` is `false`. |
| `directions` | Named pairs of an arrangement and a tile style, for comparing proposals: `{ id, label, summary?, arrangement, tile }`. |
| `direction` | The chosen direction's id. Absent while the directions are still being compared. |
| `items` | The products, in order. |

Each item:

| Key | What it is |
| --- | --- |
| `id` | Lower-case slug; names its files and its CSS variables. |
| `name` | The name set in the lockup ("Atlas"). Required. |
| `fullName`, `descriptor`, `role`, `status` | The name in running text ("Harbour Atlas"), a line set under the name when asked for, and labels the view shows. |
| `accent` | A palette key, a role or a six-digit hex. Accents are additions to the palette; they never paint the logo. |
| `accentText` | The accent for text on paper. When absent it is the accent itself if that reaches 4.5 : 1 on the `paper` role, otherwise the accent darkened towards `ink` until it does. |
| `onAccent` | What is drawn on the accent (a pictogram, the symbol). When absent: the `reverse` role if it reaches 3 : 1 on the accent, else `primary` at the same ratio, else whichever of reverse and ink reads better. |
| `accentOnDark` | The accent beside a reversed logo. A lockup painted in a light colour is on a dark ground, where a deep accent would sink, so its rule or bar takes this tone (a filled tile keeps the accent). When absent it is the accent itself if that reaches 3 : 1 on the darker of `primary` and `ink`, otherwise the accent lightened towards `reverse` until it does. |
| `icon` | Optional. The pictogram: an id in `icons.items`, or `{ content, size?, attrs? }` drawn with `icons.attrs`. A family may have none and use the brand symbol throughout. |
| `logotype` | Optional. The product's name as finished artwork, drawn where the name would be set. See [Logotypes](#logotypes). |

Any other key (`accentName`, `symbol`, `accentOnDark`…) is kept as written and ignored by the engine.

### Arrangements

`productLockup(ctx, { product, arrangement, colour, colourway, accent = true, descriptor = false })`
returns `{ width, height, art, parent }`, on a canvas with `lockup.canvasPadding` round it as
`lockup()` returns a logo. The parent is drawn by `lockup()` itself and its artwork is embedded
as it is, in `<g data-parent-logo="…" transform="translate(x y)">`: moved, never scaled.
`parent` is where its canvas sits (`{ x, y, width, height }`). Everything else is sized from the
logo: with `pad` the canvas padding, `H` the height of the logo's artwork (its canvas less the
padding) and `B = pad + H × baseline`:

| Arrangement | Geometry |
| --- | --- |
| `endorsed` | The logo at the origin. A vertical rule `0.3 H` past its artwork, from `pad` to `pad + H`, `H / 48` thick (at least 1), in the accent. The name `0.3 H` past the rule, at `0.6 H`, on `B`. A descriptor in the label face at `0.115 H`, `0.3 H` under `B`. |
| `label` | The logo at the origin. Under its lettering (past the symbol and `lockup.iconGap`, for a family that has one): an accent bar `0.5 H` wide and `H / 24` thick (at least 2) at `B + 0.2 H`, the name in the label face at `0.2 H` on `B + 0.56 H`, and a descriptor at `0.115 H`, `0.22 H` lower. |
| `product-led` | A tile `K = 1.5 H` square at (`pad`, `pad`), corners `0.16 K`, in the accent, with the pictogram at 60% of it in `onAccent` (the brand symbol, for a product with no pictogram). The name `0.35 H` past the tile at `lockup.name.leadSize` (`1.05 H`), on `pad + 0.74 K`; a descriptor at `0.14 H`, `0.3 H` lower. The logo signs off beneath, its artwork `0.3 H` under the tile. |
| `compact` | For spaces narrower than the full logo's minimum width: the symbol at height `H`, then the rule and the name as in `endorsed`. It has no parent logo (`parent` is `null`) and is refused where the symbol may not stand alone. |

Lettering takes the logo's colour; only the rule, the bar and the tile take the accent. With
`accent: false`, or an inherited colour (`currentColor`), they take the logo's colour too, and the
`product-led` tile is an outline. Lettering is outlined when the face is loaded and live text in
the face's stack when it is not, as wordmarks set from a typeface are. `productDocument(ctx,
{ product, arrangement, colourKey | colour | colourway, descriptor })` wraps a lockup as a file,
and `productTile(ctx, { product, style })` draws a 1024-unit square tile: `symbol` (the symbol
reversed on the primary colour over a band of the accent), `icon` (the pictogram on the accent,
the symbol small in the corner) or `paper` (the pictogram in `accentText` on paper). A product
without an `icon` takes the brand symbol instead: in `onAccent` on the accent for `icon`, and for
`paper` in the primary colour over a band of the accent, so an accent never paints the symbol.

### Logotypes

A product whose name already exists as artwork (a report's title, a lettered product name) can
carry it, and the lockups place that artwork instead of setting `name` in type. The parent logo
is untouched; the rule, bar or tile stays.

```json
"logotype": {
  "label": "State of the North", "source": "state-of-the-north-horizontal.svg",
  "bounds": [0, 0, 4743.52, 519.98], "markup": "<g>…</g>",
  "baseline": 519.98, "capHeight": 506.7,
  "colourways": {
    "reverse": { "source": "state-of-the-north-stacked-reverse.svg", "bounds": [0, 0, 2332.92, 1114.12], "markup": "…", "fit": "height" },
    "mono": { "markup": "<g fill=\"{ink}\">…</g>" }
  },
  "arrangements": {
    "product-led": { "bounds": [0, 0, 2332.92, 1114.12], "markup": "…", "fit": "height",
      "colourways": { "reverse": { "markup": "…" }, "mono": { "markup": "…" } } }
  }
}
```

| Key | What it is |
| --- | --- |
| `bounds`, `markup` | The artwork, as a signature's `art`: SVG markup and the box it fills, `[x1, y1, x2, y2]` in its own units. The markup is inline and outlined (no text, images, scripts or links), so lockups stay self-contained; a generator that keeps the artwork as files reads them into `markup`. `{ink}` in it becomes the logo's colour and `{accent}` the accent beside it (its dark-ground tone beside a reversed logo); paths without a fill take the logo's colour. |
| `label`, `source` | The text the artwork reads, for its `aria-label` (default the item's `name`), and the file it came from (informational). |
| `baseline`, `capHeight` | Where its first line of capitals sits, in its own units: the baseline (default the foot of `bounds`) and their height (default from the top of `bounds` to the baseline). |
| `fit` | `cap-height` (default): the capitals are as tall as the typeset name's would be (the name's `size` times its face's cap height, a fraction of `H`) and stand on the name's baseline. `height`: the artwork fills the height the name has, centred in it: `H` beside the logo in `endorsed` and `compact` (from `pad`, as the rule), and the tile's `K` in `product-led`. The `label` arrangement always fits by cap height, to its small name. |
| `size` | A factor on what `fit` gives (default `1`). |
| `colourways` | The artwork for other grounds. `reverse` is drawn beside a light logo colour (a dark ground) while the accent is on; `mono` is the one-colour artwork, drawn in the logo's colour with `accent: false` or an inherited colour, and on a dark ground when there is no `reverse`. An entry without `bounds` is the same drawing recoloured and keeps the artwork's box, baseline, cap height and fit; one with `bounds` stands alone. Where the ground needs a colourway the product lacks, the name is set in type. |
| `arrangements` | Artwork for one arrangement in place of the default (a stacked title beside the `product-led` tile, say): each a whole logotype with its own `colourways`, but no further `arrangements`. |

The name stays in `name`: the lockups' titles, the Products tab and running text use it, and a
logotype does not change with it. A descriptor hangs `0.3 H` under the artwork's foot, and in
`product-led` the parent drops to stay `0.3 H` under whatever reaches lowest. App tiles and the
family key never show a name, so they are unchanged. `productLogotype(brand, product,
{ arrangement, colourway })` returns the artwork a lockup would draw, and
`productLogotypeDocument(ctx, { product, arrangement, colourway, colour })` the artwork alone as
a file; the consumer profile carries it as `logotype`.

### Variants, naming and the rest of a family

Directions compare whole arrangements; **variants** compare ways of setting one lockup. A variant
is a few settings laid over `lockup` (deep-merged), applied to the `endorsed` and `compact`
arrangements (and the name of `product-led`):

```json
"variants": [
  { "id": "rule", "label": "A1 · Rule", "status": "chosen", "lockup": {} },
  { "id": "matched", "label": "A2 · Matched", "lockup": { "name": { "font": "displayRegular", "size": 1.353, "tracking": -0.016 } } },
  { "id": "plain", "label": "A3 · Plain", "lockup": { "separator": "space" } },
  { "id": "accent", "label": "A4 · Accent name", "lockup": { "separator": "neutral", "name": { "colour": "accent" } } },
  { "id": "mono", "label": "A5 · Mono", "lockup": { "name": { "font": "label", "caps": true, "size": 0.36, "tracking": 0.12 } } },
  { "id": "stacked", "label": "A6 · Stacked", "lockup": { "stack": true, "name": { "size": 0.8 } } }
],
"variant": "rule",
"directions": [{ "id": "a", "label": "A · Endorsed", "arrangement": "endorsed", "tile": "symbol", "variant": "rule" }]
```

| Key | What it is |
| --- | --- |
| `lockup.separator` | Between the logo and the name: `rule` (the accent, default), `neutral` (the brand's `rule` or `line` role on a light ground, the logo's colour at 32% on a dark one) or `space` (no rule; the name stands `0.42 H` off). |
| `lockup.stack` | `true` sets the name under the logo: a horizontal rule across the logo's artwork `0.2 H` below it, the name `0.2 H` under the rule, at `name.size`. |
| `lockup.name.colour` | `logo` (default) or `accent`: the accent's text tone on a light ground, its dark-ground tone on a dark one. |
| `lockup.name.caps` | `true` sets the name in capitals. |
| `variants`, `variant` | The variants, `{ id, label, summary?, status?, lockup }`, and the one in use. Without `variant`, the chosen direction's `variant` is used; without either, the family's own settings. |
| `naming.fullName` | A pattern for a product's name in running text when it has no `fullName`: `{parent}` (the parent logo's label), `{brand}` and `{name}`. |
| `positioning` | `{ line, status? }`: a line for the whole family, shown in the Products tab. |
| `decision` | `{ date?, summary? }`: what was decided, shown beside the family key. `status` on a direction or variant (`chosen`, `archived`) labels it in the tab. |
| `template` | The id of the template the family was started from (informational). |

`productFamilyKey(ctx, { bar, height, gap })` draws the **family key**: every product's accent as a
short bar, in product order, for where the whole family is meant (the back of a business card).

### Templates of a family

A family's system (lettering, variants, directions, tile styles, naming, positioning) can be kept
apart from any brand as a **template** and applied to another; the brand it is applied to supplies
the parent logo, the colours and the faces.

```json
{ "format": "brandkit-product-family-template", "version": 1, "id": "endorsed-rule", "label": "Endorsed family, decided",
  "family": { "lockup": { … }, "variants": [ … ], "variant": "rule", "directions": [ … ], "direction": "a", "naming": { "fullName": "{parent} {name}" } },
  "products": [{ "name": "Atlas", "descriptor": "Shared geospatial workspace", "accent": "#7FA6BA" }] }
```

`products` are optional starters (accents as hex). brandkit has four built in
(`BUILT_IN_PRODUCT_TEMPLATES`): *Endorsed family, compared* (directions A to C and variants A1 to
A6, undecided), *Endorsed family, decided* (A1 chosen, the rest archived), *Product-led family* and
*Modules of the company*. From `brandkit/engine`:

- `applyProductTemplate(brand, template, { items?, keepProducts = true })` returns a `products`
  object for the brand: its existing products are kept, else the template's starters, else three
  placeholders; faces the brand lacks are dropped so its defaults apply, and `compact` and the
  `symbol` tile are left out where the symbol may not stand alone.
- `productTemplateFrom(brand, { id?, label?, summary?, products? })` makes a template of a brand's family.
- `validateProductTemplate(template)` lists a template's problems.
- `withProductFamily(brand, products, { revision? })` returns the brand with the family saved in
  `products`, or in that revision's `changes.products`; `null` removes it.
  `productFamilyHome(brand, revisionId)` says which: the shown revision when it carries the family
  or the definition has none, else the definition.

### In the app and the kit

A brand with `products` has a **Products** tab: the parent logo, the directions, arrangements,
logo colours and tile styles to switch between, every product at one scale, and each product's
lockup, tile, pictogram and accents (graded against WCAG 2) with SVG, PNG and PDF downloads.

The tab also shows the endorsed variants (as a choice beside the arrangement), the family key, the
positioning line and the decision. Outside a shared view every brand has the tab: a brand with no
family is offered the templates (built in, kept in this browser, or opened from a
`.product-family.json` file) to start one. **Edit the family** opens an editor for the family's
settings, its products (names, descriptors, accents and their tones, graded as they change), its
variants, its directions and the decision; the view previews the draft. **Save with the brand**
keeps it in the brand's definition in this browser, as any edit is kept, or in the revision being
shown when the family is proposed there. The editor also keeps the family as a template in this
browser, exports it as a file, and downloads the family's JSON.

The kit carries, for every product:

- `logos/products/<product>/<arrangement>-<colour>.svg` in every logo colour (the inherited-colour
  file has no accent), with `png/<arrangement>-<colour>-2048.png` and `pdf/<arrangement>-<colour>.pdf`
  for the raster colours;
- `web/products/<product>-tile-<style>.svg`, with `-512.png` and `-1024.png`;
- `logos/products/family-key.svg`, and while no variant is chosen each endorsed variant as
  `logos/products/<product>/variants/<variant>-<colour>.svg`;
- `products` in `web/tokens.json` (`{ id: { name, fullName, descriptor, accent, accentText, onAccent, accentOnDark } }`),
  and `--<prefix>-product-<id>`, `--<prefix>-product-<id>-text`, `--<prefix>-product-<id>-on` and `--<prefix>-product-<id>-on-dark`
  in `web/brand.css`;
- `products` in `source/consumer-profile.json`: each product with its accents and its outlined
  lockup in the primary colour, and a product with a logotype its artwork alone (`logotype.primary`,
  and `logotype.reverse` where it has a reverse or one-colour version).

While no `direction` is set, every arrangement and tile style on offer is built, for comparison.
Once one is set, only its arrangement (with `compact`, where offered) and its tile style are.
A brand without `products` builds exactly the files it did before.

### Proposing a family

A family that is not yet approved belongs in a [revision](#revisions), so the approved identity
is untouched and the app's revision switcher shows the proposal everywhere:

```json
"revisions": [{ "id": "product-family", "title": "Product family", "version": "2.4-product-family",
  "status": "proposed", "summary": "…",
  "changes": { "products": { … }, "icons": { "items": { "$append": [ … ] } } } }]
```

The approved kit then carries the proposal's lockups as vector files in
`revisions/<id>/logos/products/`, beside the revision's `brand.json` and README. Choosing a
direction is setting `products.direction`; approving the family is moving `products` (and the
pictograms it appends) into the definition and recording the revision in `history`.

## Templates

A template is a canvas and a list of elements. Coordinates are in `unit` (`px` by default, or
`mm`); sizes may be written in points (`"10pt"`). See the comment at the top of
[`src/engine/templates.js`](../src/engine/templates.js) for every element type.

```json
{ "id": "business-card-back", "label": "Business card, back", "group": "Business cards",
  "width": 960, "height": 560, "physical": ["96mm", "56mm"], "raster": 1920,
  "print": { "trim": [90, 50], "bleed": 3, "unit": "mm" },
  "elements": [
    { "type": "background", "fill": "paper" },
    { "type": "text", "id": "contact-name", "text": "[Name]", "x": 90, "y": 140, "size": 44, "colour": "ink", "font": "bold" },
    { "type": "motif", "id": "card-symbol", "x": 725, "y": 327, "width": 150, "height": 128, "colour": "primary", "align": "right" },
    { "type": "printGuides", "colour": "muted", "trim": { … }, "safe": { … } }
  ] }
```

Templates in `mm` may also use:

- `symbol` (`{ x, y, height, colour }`), and `logo` with a `signature`, a `colourway`, `values`
  overriding the fields for that signature alone, and `points` / `anchorX: 'logotype'` /
  `anchorY: 'baseline' | 'cap'` to size and hang it as a manual specifies.
- `flow`: fields stacked down the page, each item's first baseline `gap` below the last baseline
  of the one before, so a longer title pushes what follows it down.
- `lines` with `align: 'bottom'` (y is the last baseline, as on a card whose address is set from
  its foot), `anchor`, `tracking`, and `fitWidth`: the lines shrink together, size and tracking
  by one factor, until the longest fits, so a longer typed masthead title stays inside its band
  (never enlarged). A line with `alignLeft: 'above'` starts where the line above it starts, as
  "Local 123" does under a telephone number set flush right. A `text` takes `fitWidth` too.
- `paragraph` with `align: 'justify'`: each line spaced out to the width, except the last of each
  paragraph; `alignLast: 'justify'` justifies that one too, for a column continued in the next.

In any unit, a stroked `rect`, `path` or `line` may take `dash` (an SVG `stroke-dasharray`, such as
`"6 5"`): Over the Edge's issue index is ruled with dashed `path`s.

Every `text` element with an `id` is a **field**: the app's template studio shows a box for it,
and the value replaces the placeholder. Fields are shared by id across templates, so a name typed
once fills the card, the letterhead and the envelope. A `lines` element is a block of fields with
fixed leading that closes up around empty lines (an address with an optional second line). A
`paragraph` is one field wrapped to a width, at the words and at any line break typed into it, up to
`maxLines` (a ministry name on a letterhead, which breaks differently in each template's column).
A `text` with `compose` (`"Phone: {telephone}"`) builds one line from other fields, and is left
out when any of them has been cleared. `brand.fields` (`{ "telephone": { "label": "Telephone",
"placeholder": "(604) 000-0000" } }`) names fields and gives composed lines their defaults.

### Layout inspection and source overlays

A template may carry a separate `guides` object: construction annotations drawn the way an
identity manual draws them, outside the trim. They are locked, never editable fields.
`renderTemplate()` writes them in `<g id="layout-guides" display="none">` on the trim-sized
canvas; with `showLayoutGuides: true` the layer is visible and the canvas grows by the margin the
annotations need (its `viewBox` starts before `0 0`, its physical size grows in proportion, and
the result's `frame` gives the margin on each side in template units). This switch is independent
of `showGuides`, which controls trim and safe-area marks. The studio exposes the switch and a
distinct **SVG with rules** download. Standard SVG/PNG/PDF downloads keep the trim-sized canvas
and do not paint the layer, and Printer packages omit it entirely.

Annotations name what they measure rather than carrying coordinates, so they follow the artwork
as its text is edited:

```json
"guides": {
  "title": "Business-card construction",
  "notes": ["Name 12 point; remaining information 8 on 9 point."],
  "elements": [
    { "type": "dimension", "axis": "x", "from": { "element": "brand-logo", "edge": "left" }, "to": "trim.right", "label": "2 1/2\"" },
    { "type": "dimension", "axis": "y", "from": "trim.top", "to": { "element": "name", "edge": "baseline" }, "label": "1 1/8\"", "side": "right" },
    { "type": "callout", "target": { "element": "name" }, "label": "12 point", "side": "right" },
    { "type": "dimension", "axis": "y", "from": { "flow": "cover-title", "edge": "lastBaseline" },
      "to": { "flow": "cover-subtitle", "edge": "top" }, "label": "1 cap-height", "ends": "none",
      "requiresFlow": ["cover-title", "cover-subtitle"] },
    { "type": "align", "axis": "x", "refs": [{ "element": "brand-logo", "edge": "left" }, { "element": "card-telephone", "edge": "right" }], "side": "bottom" },
    { "type": "note", "label": "Ruled lines 1/2 point" }
  ]
}
```

- `dimension { axis, from, to, label, side?, ends?, track?, labelAt? }`: x dimensions run above
  (`side: "top"`, the default) or below the trim, y dimensions to its `right` (default) or `left`,
  with extension lines to the edges measured. `ends` is `arrow` (default), `tick`, or `none` for a
  band of extension lines with its label between them. Nested and overlapping dimensions are
  stacked outward, shortest nearest the trim, unless `track` pins one.
- `callout { target, label, side?, at?, outline? }`: a label in the margin with a leader from the
  target's `at` edge (its baseline for text, otherwise its middle or centre); `outline` boxes the
  target lightly. Without `side`, the nearest side is used.
- `align { axis, refs, side?, label? }`: a dashed line through every element sharing an edge,
  continued into the margin on `side`.
- `note { label, side? }`: a printed rule with nothing to point at, under (or above) the drawing.

An edge is `trim.left|right|top|bottom`, `{ at: n }` (a position nothing marks, drawn dashed), or
a target with an `edge` and optional `offset` in template units. Targets are `{ element: id }`
(any element with an id; a logo without one is `brand-logo`, its SVG id), `{ flow: id }`,
`{ zone: id }` and `{ lettering: index | [first, last] }` of the template's illustration, or
`{ box: [x, y, width, height] }`. x edges are `left`, `right`, `center` and `logotype` (where a
signature's logotype starts); y edges are `top`, `cap`, `baseline`, `firstBaseline`,
`lastBaseline`, `middle` and `bottom`. Bounds are measured from the rendered layout. Labels set
fractions (`1 1/8"`) in small figures and may break lines with `\n`.

An annotation whose target or edge belongs to emptied text is omitted. `requiresFlow` also omits
a relationship when either participating flow item is empty, and `requiresEmptyFlow` draws one
only while the items it lists are empty (the closed-up gap once the item between is cleared).
Unknown IDs, types or edges are errors. `labelSize` overrides the label size, which otherwise
scales with the drawing (2.1% of its longer side).

`reference` supplies `{ src, label, note, alignment?: { x, y, width, height } }`. The studio
resolves `src` through its optional `resolveAsset(path)` callback and places the source image
in the alignment rectangle, or the entire canvas when omitted, using `object-fit: contain`.
Changing templates resets the scan and opacity. This inspection image is outside the artwork
and is never part of a download. Record crop coordinates, scan padding, nominal alignment and
any unverified dimensions in the reference notes and accompanying provenance.

Optional `fidelity: { status, label, note }` describes each template's reconstruction limits.
A brand-level `manualAudit: { title, summary, pages, checkedDate, report, limitations }` exposes
a collapsible audit panel and report link. Include the report and reference files in `files`
to carry them in the downloaded kit.

### Sets

`sets` make variants of one thing one item in the studio, with a switcher between them and a PDF
of them all:

```json
"sets": [{ "id": "business-card", "label": "Business card", "group": "Business cards",
  "variants": [{ "template": "business-card-front", "label": "Front" }, { "template": "business-card-back", "label": "Back" }] }]
```

The templates stay templates (the kit still writes each one's files); the set only groups them.

### Office documents

`documents` are the Office files made from templates:

```json
"documents": [
  { "id": "letterhead-a4", "label": "Letterhead, A4", "format": "docx", "pages": ["letterhead-a4", "letterhead-continuation"] },
  { "id": "report", "label": "Report", "format": "docx", "pages": ["report-cover", "report-page"], "continue": true },
  { "id": "presentation", "label": "Presentation", "format": "pptx", "layouts": ["presentation-cover", "presentation-section"] },
  { "id": "email-signature", "label": "Email signature", "format": "html", "template": "email-signature" }
]
```

A Word document takes its first page from the first template and later pages' header and footer
from the second (with `continue`, the second's body text follows on a new page, as a report's
first page of text follows its cover). Each page's artwork (everything but its text) is drawn
behind it. Text with a field becomes real text: in the header (above the lowest rule in the top
quarter, or a masthead band), in the body, or in the footer (below the lowest rule in the last
quarter); in the body, labels beside the fields come too, lines sharing a baseline go on tab
stops, and rules become borders. A PowerPoint template gets a slide layout per template, its
fields as placeholders (the largest worded one the title), and a sample slide of each. An email
signature is a table: the drawing left of the text as an image, then the text, line by line,
with mail, phone and web links.

For a finite sequence of different page designs, set `pageMode: "sequence"`. Each entry in
`pages` becomes its own section with its own dimensions, fixed artwork in the header and
editable positioned text. This keeps a cover, a two-column interior and a final back cover as
three distinct pages. It does not change the default first-page/continuation behavior used by
letters. Layout inspection guides are omitted from all Office artwork renders.

A face's `office` name is the font a document asks for, where it differs from the face itself:
the Province's TeX Gyre Heros stands in for Helvetica, so its documents name Helvetica. Faces with
no `office` name are embedded in Word files when they are TrueType.

### Document applications

The optional `documentation` object adjusts the shared document profiles without changing
identity artwork or adding layouts to `templates`. All brands derive useful defaults when it
is absent. `documentProfile(brand, { paper: 'letter' | 'a4' })` resolves the brand's fonts,
colours, preferred supplied logo, physical margins and source status. `publicationModel`
produces a shared editable content model for Word and printable HTML, with cover, content,
product detail, screenshot/evidence, comparison and closing page kinds.

```json
"documentation": {
  "margins": { "topMm": 20, "rightMm": 18, "bottomMm": 18, "leftMm": 20 },
  "typography": {
    "title": { "font": "display", "sizePt": 32, "lineHeight": 1.12 },
    "body": { "font": "body", "sizePt": 10.5, "lineHeight": 1.45 }
  },
  "colours": { "paper": "white", "ink": "ink" },
  "logo": { "widthMm": 60, "clearSpaceMm": 8 },
  "affiliation": {
    "mode": "document-text",
    "departmentSizePt": 12,
    "subdepartmentSizePt": 10.5,
    "lineHeight": 1.3,
    "gapAfterMm": 5,
    "maxCharacters": 180,
    "note": "Local document hierarchy; not a departmental-logo specification."
  },
  "tables": { "style": "ruled" },
  "defaultPurpose": "report",
  "publishedPurposes": ["report", "portfolio", "brief"]
}
```

Typography overrides select an existing font role and change `sizePt`, `lineHeight`,
`spaceAfterPt` or `trackingEm`; family and weight remain those of the selected brand face. A style
may also take a `colour` (a colour key or role), `caps: true`, and `ruleBelow: { widthPt, colour,
gapPt }`; Word styles and the print view both carry them. UNBC sets its title as unbc.ca sets a
page title: `{ "font": "display", "colour": "gold-text", "ruleBelow": { "widthPt": 4.5, "colour":
"line" } }`, with running heads as small tracked capitals. `colours.tableHeader` and
`colours.tableHeaderText` colour table header rows (default: ink and reverse).
`tables.style` chooses how every table in the brand's documents is drawn, in Word and HTML alike
([`src/export/table-styles.js`](../src/export/table-styles.js)):

| Style | Look |
| --- | --- |
| `grid` (default) | Every cell boxed, a filled header row (`colours.tableHeader`) and banded rows. |
| `ruled` | No boxes or fills: the header in small capitals over a 1 pt ink rule, a 0.5 pt line under each row, the first column in the brand's semibold face, columns flush with the text edges. |
| `ledger` | A specification sheet: 1.5 pt ink rules above and below, the header and the first column set as labels. |
| `panel` | The table on one tinted ground (the light role, or the line role where light is all but white), rows parted by lines of paper; rounded in HTML. |
| `accent` | A header row in the accent colour with labels in reverse (or ink, where reverse would fall below 4.5:1), ruled rows, an accent rule to close. |
| `sheet` | A drawing schedule: ink rules over the header and under the last row, a line between rows, the first column in the semibold face. |
| `banded` | A header row in the primary colour, rows banded in a light tint, no rules. |
| `card` | The table on a white card outlined in the line colour, a line between rows. |

Header labels take the label face and its tracking (at least 0.06 em).
Logo `options` may select an existing family/layout or signature/colourway; `logo.departmental`
names a departmental signature to put on the cover when the document names a department, in
place of the plain logo with the department as text (UNBC: `"sub-logo"`). Its width cannot
fall below the brand's minimum. Extra layout spacing does not replace the existing identity
clear-space rule. `header.text` and `footer.text` can set running text. Historical brands
retain explicit reconstruction and modern-layout labels.

Affiliation sizes must be 8–24 pt, with subdepartment type no larger than department type.
Line height is 1–2, spacing after the block is 0–20 mm, and the character limit is fixed at 180
per field. `defaultPurpose` selects the initial Documents starter; `publishedPurposes` selects
which purposes the release publisher emits in both paper sizes. `documentation.examples`
can provide per-purpose copy defaults, with caller-supplied values taking precedence.
`documentation.source` (`{ command, files, usageGuideCommand }`) says how a brand kept in its own
repository is regenerated: the use guide (USE.md) names those generator files and commands instead
of brandkit's defaults.

Publication content is a separate `brandkit/publication/1` source model, not part of the
identity definition. The supported purposes are `product`, `report`, `brief` and `portfolio`. Product
defaults do not imply previous client delivery and contact information is omitted unless
supplied. Figure data is embedded PNG/JPEG, with alt text and an explanatory caption;
placeholders are visibly labelled. `validatePublication` returns problems for invalid JSON
structures, unsafe image sources, inconsistent tables or unusable dimensions.

See [Documents from a brand](documentation.md) for the complete model, value fields,
source-maintenance commands and rendering guidance.

## Publication system

`publications` defines a brand's designed documents and slides: white papers, catalogs, brochures,
product sheets, briefing letters and presentations, each in one of the brand's **styles**. brandkit
writes them with document-kit ([document-kit.md](document-kit.md)): one document, from which come
the Word file, its PDF (the Word file laid out) and the print view. Slides are 16:9 landscape pages,
one a page, in the same three formats; there is no PowerPoint. The **Documents** tab shows them in
its gallery with a style switch. (The key is `publications`, not `documents`: `documents` is the list
of Office files made from templates, above.)

```json
"publications": {
  "label": "Publication system", "status": "proposed", "style": "survey",
  "home": { "name": "Prince George, British Columbia", "point": [-122.7497, 53.9171] },
  "grounds": [
    { "id": "paper", "name": "Paper", "colour": "paper" },
    { "id": "frost", "name": "Frost", "colour": "white", "tint": "ice", "amount": 10, "status": "chosen" }
  ],
  "styles": [
    { "id": "survey", "name": "Survey", "label": "P4", "status": "proposed", "ground": "frost",
      "cover": { "design": "band", "plate": { "type": "profile", "reach": 0.64 } },
      "page":  { "running": "title-block", "look": "ruled", "table": "sheet", "mark": "symbol" },
      "close": { "design": "night", "plate": { "type": "field" } } }
  ],
  "kinds": [
    { "id": "white-paper", "name": "White paper", "format": "page", "paper": "letter", "skeleton": ["cover", "content", "content", "closing"] },
    { "id": "presentation", "name": "Presentation", "format": "slide", "paper": "slide", "orientation": "landscape", "skeleton": ["cover", "content", "closing"] }
  ],
  "documents": [
    { "id": "access-whitepaper", "kind": "white-paper", "product": "access", "title": "Forestry road planning",
      "short": "Forestry road planning white paper", "edition": "November 2026", "seed": 7, "sections": ["Summary", "Workflow"],
      "pages": [
        { "layout": "cover", "kicker": "Technical white paper", "title": "Forestry road planning", "subtitle": "…" },
        { "layout": "content", "section": "Summary", "blocks": [
          { "type": "opening", "kicker": "01 · Summary", "title": "…", "lead": "…" },
          { "type": "figure", "src": "screens/03-workspace.jpg", "heightMm": 66, "position": "left top", "label": "Figure 1", "caption": "…" },
          { "type": "push", "blocks": [{ "type": "note", "label": "Scope", "text": "…" }] }
        ] },
        { "layout": "closing", "kicker": "Next step", "title": "…", "text": "…", "asks": [["Bring", "…"], ["Agree", "…"]] }
      ] }
  ]
}
```

### Styles

A style is three parts, each a design brandkit draws, and the ground its running pages sit on:

| Part | Field | Values |
| --- | --- | --- |
| `cover` | `design` | `sheet`: a drawing sheet (neatline, the plate in a ruled box, the title under it, a title block along the foot). `band`: the primary colour, the title above the plate, an accent band at the foot. `field`: the light colour, the plate across the middle, a foot strip on the ground with the date. |
| | `plate` | The cover's graphic (below). |
| `page` | `running` | `title-block`: a neatline and a title block (owner, document, section, edition, sheet). `bar`: a primary bar with the compact lockup and the section, an accent band at the foot. `dot-index`: the symbol, owner and kind, a dot for each section with this one lit, the page number in a dot. `plain`: running text and a page number. |
| | `look` | How blocks are drawn: `ruled` (ink rules, boxed callouts), `solid` (primary fills: callouts, figure mounts, table heads), `card` (white and light cards). |
| | `table` | A table design (`grid`, `ruled`, `ledger`, `panel`, `accent`, `sheet`, `banded`, `card`); by default the look's own (`sheet`, `banded`, `card`). |
| | `mark` | `symbol`: the brand symbol at the top left of every running page. |
| `close` | `design` | `sheet`, `band`, `field`, or `night` (the primary colour with the field plate, and the accent band). |
| | `plate` | The closing page's graphic. |

`ground` names a ground in `grounds` (a palette colour or role, `colour`, or a tint of it: `amount`
percent of `tint`), or a colour directly. Covers and closing pages keep their own grounds.

A **plate** is generated line work drawn from a seed (`src/engine/plates.js`), never the logo:

| `type` | Draws | Options |
| --- | --- | --- |
| `contour` | Contour lines of a height field, a chosen route in the accent and two alternatives | `routes: false` for the lines alone |
| `profile` | A road profile: the ground, a design grade, the cut and fill between | `reach` (0–1): how far down the line runs |
| `field` | The height field as a halftone of single dots, a route picked out in the accent | `step`, `fade` (`top`, `left`, `none`) |
| `dots` | The brand symbol (a `symbol` of circles) as the plate, whole and at one scale | `motif`: `symbol`, `full`, `left`, `horizon`, `tonal`, `panel`, `panel-crop`, `panel-horizon`, `panel-hang`, `panel-card`, `panel-split`, `panel-tile`, `panel-step`, `panel-echo`, `panel-grid`, `panel-halftone`, `panel-network`, `panel-chart`, `panel-blueprint`, `panel-world` (a dot map with the page's `points` and `home` lit), `night`, `tiles`, `side`, `top`, `type` |

`seed` comes from the document (a closing page adds 11). A cover or closing page may set `motif` (and
`points`) to turn a `field` or `dots` plate into that dots motif; `motif: "night"` also makes a field
cover dark.

### Kinds

A kind is a kind of document: `format` (`page` or `slide`), `paper` (`letter`, `a4`; slides are
`slide`, 20 × 11.25 in), `orientation` for pages, and `skeleton`, the pages a new one starts with
(`cover`, `content`, `sheet` a one-page sheet with a masthead, `closing`). A brand that lists no kinds
has white paper, catalog, brochure, product sheet, briefing letter and presentation. The gallery
shows a kind no document uses yet as a starter of bracketed placeholders.

### Documents

A document names its `kind`, optionally a `style` (else `publications.style`), and a `product` from
`products.items`. A **product document** carries the product lockup (parent logo, accent rule, name)
on its cover, closing page and masthead, the compact lockup in running bars, the product's accent,
and closes on `products.positioning.line`, the family key and "*Product* is part of *Platform*". A
**company document** (no `product`) carries the brand's logo, the primary and light colours in place
of an accent, and closes on `copy.tagline` and its closing page's `signoff`.

`title`, `short` (running heads), `edition`, `status` (slides' foot), `label` (what the document
calls itself, else the kind's name), `seed`, `sections` (the dot index and title block; a page names
one as `section`) and `pages`:

| `layout` | Fields |
| --- | --- |
| `cover` | `kicker`, `title`, `subtitle`, `lines` (the meta lines; else the edition), `hero: { src, caption }` (a capture in place of the plate), `motif`, `points`, `small` (slides) |
| `content` | `section`, `blocks`, `bare` (a one-page sheet: no running mark, the masthead heads it); slides add `kicker`, `title`, `subtitle` and `note` |
| `closing` | `kicker`, `title`, `text` (slides: `subtitle`), `asks` (up to four `[label, text]`), `contact`, `fine`, `signoff`, `lines` (slides), `motif`, `points` |

A closing page's `contact` is a line of text (set in the label face, as a page's contact line), or a person
to write to: `{ "name", "role", "org", "email", "phone" }`, `name` required. A person makes the page a
contact page, as a client document closes: the name large in the display face, the role and organisation
under it in the page's quieter tone, then the email and phone as plain lines, with the page's plate or
motif as usual and no cards. Leave out `asks` on such a page.

```json
{ "layout": "closing", "kicker": "Contact", "title": "Questions about *this quote*",
  "contact": { "name": "[Name]", "role": "[Role]", "org": "[Organisation]", "email": "[name@example.com]" },
  "signoff": "[Company · Document]" }
```

Text takes `**strong**`, `*second tone*` (a lighter tone in titles, italic in text), `[label](https://…)`
links and `[1,2]` or `[R1, H2]` source references (set in the label face, in the accent's text tone).

### Blocks

Content pages hold the publication block model (`src/engine/publication-blocks.js`), which the plain
publications in **Documents** take too. A figure's `src` is a file the brand carries (`screens/…`) or
an embedded PNG/JPEG data URL.

| Block | Fields | Written as |
| --- | --- | --- |
| `heading`, `paragraph`, `list` | `text`, `level`; `items` | Heading styles, paragraphs, a list |
| `table` | `headers`, `rows` (a cell may be `{ n, text, ext }`), `widths`, `tight` | A table in the style's table design |
| `figure` | `src`, `alt`, `heightMm` and `position` (cropped to that height, as CSS `object-fit: cover`), `label`, `caption`, `placeholder` | A picture (framed per look) or a labelled placeholder box |
| `opening` | `kicker`, `title`, `lead` | A kicker, Heading 1 and a lead |
| `kicker`, `lead`, `note`, `statement` | `text` (`note`: `label`) | Named paragraph styles |
| `steps` | `items: [{ n, title, text }]`, `columns`, `numbered`, `stack` | A grid of cells with ruled tops |
| `callout` | `label`, `title`, `text`, `field`, `strong` | A shaded or ruled one-cell table |
| `facts` | `items: [[label, value]]`, `columns` | A grid of label/value cells |
| `columns` | `columns: [[blocks]]`, `widths`, `ruled` | A borderless table, blocks in its cells |
| `scale` | `label`, `steps`, `items: [{ code, name, level, note, text }]` | Cells with the level as a row of filled and open dots (a picture) |
| `references`, `contents` | `items`, `columns` | Hanging-indented entries; entries with right-aligned page numbers |
| `devices`, `phones` | `src` or `items`; `srcs`; `heightMm`, `caption` | Pictures |
| `masthead`, `signoff` | `text` | The lockup and a label on one line; a ruled closing line |
| `spacer` | `heightMm` | Space |
| `push` | `blocks` | Pinned to the foot of the page (a callout or facts there are set as ruled paragraphs) |

`validateBrand` checks all of it (`publicationsProblems`), naming the document, page and block.
`scripts/brands/collateral-publications.mjs` converts the ddcnorth design system's collateral
sources into this schema (the test fixture `test/fixtures/ddcnorth/`).

## Guide

The interactive viewer links artwork to the matching component using the page's source elements.
Additional links set through **Setup → Guides → Link components** live in `guide.componentLinks`.
Keys combine a book and viewer page ID. Values hold the destination section, kind and ID.
For example, the following connects page 7 to a saved design and the tractor and trailer study.

```json
"componentLinks": {
  "guide/guide-07": ["vehicles/item/highway-fleet", "vehicles/study/semi"]
}
```

A sheet uses its own ID, such as `sheets/logo-sheet-01`. The viewer skips hidden sections and unavailable IDs.
Numbered guide page IDs follow page order. Check added links after reordering pages.
The app draws the interactive controls over the page. Its printed artwork and downloaded page files remain unchanged.

```json
"guide": {
  "width": 1440, "height": 1020,
  "frame": { "background": "paper", "logo": { "x": 62, "y": 30, "width": 165 }, "header": "…", "footer": "…" },
  "pages": [{ "title": "…", "subtitle": "…", "name": "Primary lockup", "elements": [ … ] }, …],
  "sheets": [{ "id": "logo-sheet-01", "group": "logo-sheets", "width": 1440, "height": 1020, "elements": [ … ] }]
}
```

Guide elements: `label`, `text`, `para` (wrapped), `rect`, `rule`, `path`, `logo` (scaled to
`width`, or fitted in a `width` × `height` box), `symbol` (with `colourway` for a markup symbol),
`nested` (another kit file: `"templates/social-post"`, `"patterns/repeat"`, `"web/favicon"`,
`"web/app-icon"`), and the composite blocks `symbolConstruction`, `specTable`,
`swatches` (`symbol: false` for plain bars), `swatchStrip`, `list`, and `misuse` (`{ id, x, y,
width }`: one logo misuse tile, drawn from the brand's own logo; `id` is one of the
[`logoMisuse`](#guidelines-content) rules). Text on guide pages is set
as outlines; a precomposed fraction the face lacks (TeX Gyre Termes has ¼ ½ ¾ but not ⅓ or ⅞) is
built from small figures, with the other fractions on that line, rather than drawn as nothing.

A brand that lists `logoMisuse` (and has a logo) gets one generated page after its own, "How not
to use the logo.", with its misuse tiles three to a row and the folios counting it. A brand
without the key keeps its guide exactly as written, and so does one whose own pages already place
`misuse` tiles or are named for misuse ("Logo misuse", "Incorrect usage").

## Revisions

Proposed changes are kept beside the approved identity instead of replacing it:

```json
"revisions": [{
  "id": "rising", "title": "Rising symbol", "version": "2.2-rising", "displayVersion": "2.2",
  "status": "proposed", "date": "2026-10-18",
  "summary": "…", "rationale": ["…"],
  "changes": { "symbol": { "centres": [[216, 40], …], "rows": [1, 2, 3] } }
}]
```

`changes` is merged into the definition (objects key by key; arrays and other values replace;
`null` removes). The app's revision switcher shows every page, and builds the whole kit, as the
revision would make it. The approved kit carries each revision in `revisions/<id>/`: its logos and
symbols, a `README.md` with the rationale, its own `brand.json`, and any guide sheet with
`"group": "revisions"` and a `path` there, such as a side-by-side comparison. Guide `logo` and
`symbol` elements take `"revision": "<id>"` to draw a proposal's artwork for such a sheet.
Approving a revision means moving its `changes` into the definition and removing the entry.

A revision can add to a list instead of replacing it: `{ "$append": [ … ] }` in place of an array
appends its items (or makes the array when there is none). A proposal can add templates,
patterns, icons, guide pages and files this way:

```json
"changes": { "templates": { "$append": [ … ] }, "icons": { "items": { "$append": [ … ] } }, "motion": { … } }
```

An object with `$append` and any other key, or a `$append` that is not an array, is an error, and
so is `$append` anywhere outside a revision's `changes`; items inside a `$append` are kept as
written. This changes what `mergePatch` (exported by the engine) does with such an object; every
other patch behaves as before, with one edge: an object under a key the base does not have is now
merged into an empty object, so a `null` inside it removes nothing and is dropped rather than kept. A revision whose `changes` leave the logo and symbol alone (no
`symbol`, `wordmark`, `families`, `lockup`, `colours`, `roles` or `logoColours`) carries, in the
approved kit's `revisions/<id>/`, the patterns, templates, icons and files it adds instead of copies
of the unchanged logos, and its README says what approving it appends.

## Illustrations

Drawings of what the identity goes on (a van, a cab door, a blazer, a locomotive), each with
branding zones, the places the identity goes:

```json
"illustrations": { "V13-cab-door": { "title": "…", "viewBox": [x, y, w, h], "object": "<g>…</g>", "markings": "…",
  "zones": [{ "id": "door-signature", "kind": "signature", "box": [x, y, w, h], "quad": [[x, y], …], "colour": "#ffffff", "default": "Agriculture" }] } }
```

A zone's `quad` is its corners, top left first, so a zone on a surface seen at an angle is a
parallelogram. A template places an illustration and fills its zones:

```json
{ "type": "illustration", "illustration": "V13-cab-door", "x": 0, "y": 0, "width": 1600, "fields": ["ministry"],
  "zones": { "door-signature": { "signature": "vehicle", "defaults": { "ministry": "Ministry of\nAgriculture" } },
             "unit": { "id": "unit-number", "text": "1604-2103", "font": "regular" } } }
```

An illustration may carry `lettering`, the words drawn on it (a sign's wording), each line `{ text,
x, y, size, bold, family, anchor, fill, width? }`. The template element's `lettering: { prefix,
fonts: { sans: { regular, bold }, serif: { … } } }` makes each line a field (`<prefix>-1`, …) set in
the brand's faces, narrowed to the source's set `width` if it runs longer. Those fields are local to
their drawing: a set of signs shows only the shown sign's lines.

The element's `materials` repaint the drawing by material (`{ "paint": "primary", "fabric":
"graphite" }`), so one drawing serves any brand's colours. A zone takes a signature (with fixed
`values`, or `defaults` that give way to the template's fields), a fixed `logo` (horizontal in a
long zone, stacked in a squarer one), a `symbol`, or text (an `id` makes it a field; `curve` sets it on an arc). It is drawn in
the zone's colour unless it names one, fitted inside the zone, and turned and skewed with it. The
BC brands' illustrations come from `manuals/bc/illustrations`.

## Sources

A brand rebuilt from a manual can say where each piece comes from. Templates, signatures and guide
pages take `sources`, the manual pages they are built from:

```json
"sources": [{ "book": "reproduction", "page": "R08", "manual": "Reproduction Manual", "title": "General Use stationery", "printed": "7" }]
```

`book` and `page` are ids in a manual pack, which `manuals: { "pack": "bc" }` names; the rest is
there so the citation reads on its own.

Templates and guide pages may carry an `extension` name (an application system added later
might be `"extension": "applications"`), so its script can replace it without touching the
original kit's templates. The app shows sources as links into its manual library,
and the library lists, under each page, what the built-in brands build from it (indexed in
`brands/index.json` by `scripts/brands/common.mjs`, whose `cite()` also refuses to write a brand
with anything uncited).

## Web, patterns, icons, files

- `patterns`: the symbol repeated (`repeat: { x: [from, to, step], y: […], scale, colour }`) or
  placed (`place: [{ x, y, scale, colour, symbol?, rotation? }]`) on a background, over any `dots`
  (`[{ cx, cy, r, colour, opacity? }]`) and `lines` (`[{ points: [[x, y], …], colour, width, opacity? }]`).
  A placement's optional `symbol` selects a named entry in `symbols`; otherwise it uses the
  main symbol. `rotation` is in degrees clockwise around that symbol's viewBox centre,
  after scaling. `x` and `y` locate the unrotated symbol origin.
  Templates draw the same with a `dots` element (`{ type: 'dots', dots: [[cx, cy, r], …], fill,
  opacity? }`) and a `polyline` element (`{ type: 'polyline', points, stroke, strokeWidth?, opacity? }`).
  A `{ type: 'pattern', pattern: patternId, x, y, width, height, fit?: 'cover' | 'contain', id? }`
  template element places an existing pattern in an explicitly clipped panel. Its default cover
  fit preserves proportions and crops to the panel; contain shows the complete field.
- `patternCollection`: optional discovery metadata `{ page, guide, status, patterns: [id, …],
  templates: [id, …], palettes, description }`. `page` names a self-contained explorer included
  in `files`; the Logos tab links to it. The six additional collections use
  `extension: 'pattern-explorations'` on their patterns, templates, documents, files and guide
  sheets, preserving existing identity definitions and historical material. A guide sheet may
  set `pdf: true` to export an individual PDF alongside its SVG and PNG.
- `icons`: `{ size, attrs, items: [{ id, content }] }`, drawn in `currentColor`.
- `web`: React component names, CSS variable prefix, app icon and favicon settings, and the copy
  for the kit's index.html and landing template.
- `web.page`: the brand's own website anatomy as components: `colours` (masthead gradient, call to
  action, title, rule, link, text, muted, surface, warm, accent, aside bar), `fonts` (body, bold,
  display), `logo` (the signature and colourway for the header, and for the footer), `cta`, `menu`,
  `tabs`, `breadcrumbs`, sample `content` (intro, button, aside, cards, table, note) and `footer`
  (address, acknowledgement, links, legal links). `webComponents(ctx, { department })` returns
  each component (header, tabs, title, breadcrumbs, intro, button, aside, cards, table, note,
  footer, legal bar) as `{ id, label, use, html, css }` over shared custom-property tokens;
  `webPage` composes them into a page. The app's **Web** tab previews each component and the page,
  set for a department, and the kit carries `web/page-template.html` and `web/components/`. UNBC's
  follow www.unbc.ca as the UNBC chrome and the NHHR Atlas measured it.
- `files`: supplied files copied into the kit as they are (fonts, licences, documents).
  `{ "to": "README.md", "from": "docs/README.md" }` or a bare path.
- `motion`: `{ page, css?, tokens, rules, studies }`. `page` is a self-contained HTML motion
  library in the brand's folder; when the brand's files hold it, the app shows a **Motion** tab
  with it. `tokens` (`durations` in ms, `easings`, `stagger`), `rules` (`[{ title, text }]`) and
  `studies` (`[{ id, name, kind, group, timing, use, description }]`) describe it as data. List
  the page and its CSS in `files` to carry them in the kit. See `scripts/brands/firstform-motion.mjs`.
  `motion.guardrails` (`{ do: [...], dont: [...] }`) and `motion.groups` (`[{ id, label, kinds }]`,
  the library's filters) are optional, and a study may say `loop` and its `background`. A study needs an id, name, kind,
  timing, use and description, ids are unique, and durations are positive numbers of milliseconds.
  `motion.note` is shown above the Motion tab's studies: the BC identities use it to say their
  libraries are brandkit's examples (`scripts/brands/bc-motion.mjs`), since neither manual covers motion.
- `history`: what became of earlier versions and proposals, newest last, shown on the Overview:
  `{ version, displayVersion, status: 'superseded', summary, definition }` for a version replaced
  (`definition` the path of its brand.json, kept in the brand's folder), a revision record with
  `status: 'archived'` and its `changes` kept (so it can be proposed again), or `status: 'approved'`
  once merged. A revision is approved by merging it into the definition and recording it here.
  Revisions still open stay in `revisions`.
- `print`: `{ pantone: { colourKey: "376" }, cmyk: { colourKey: "C50 Y100" }, ral: { colourKey: "5010" }, note }`, the values a
  manual gives for printing and, as RAL, for paint. The Colour tab shows them beside hex and RGB; a colour without a CMYK
  recipe gets one converted from its screen value, marked as converted.

## Maps

The **Maps** tab shows how the brand's maps look; it appears when `maps.themes` has a theme.
A map is drawn over a public vector basemap the brand does not own (OpenMapTiles schema, such as
OpenFreeMap's Positron). `maps` says how to recolour it and what the brand draws over it.
`src/engine/maps.js` is the code; `npm run setup:geo` builds the live map's
[geo-toolkit](https://github.com/ahzs645/geo-toolkit) submodule.

```json
"maps": {
  "status": "Local choices for the project atlas; not an organization-issued standard.",
  "note": "A quiet basemap keeps the markers legible.",
  "basemap": { "name": "OpenFreeMap Positron", "style": "https://tiles.openfreemap.org/styles/positron", "schema": "openmaptiles", "attribution": "© OpenMapTiles © OpenStreetMap contributors" },
  "default": "chalk",
  "fonts": { "labels": "display", "interface": "body" },
  "themes": [{
    "id": "chalk", "label": "Chalk", "use": "The default reading view.",
    "colours": { "ground": "#F3F1EA", "water": "#BFE0EE", "roadMajor": "white", "label": "charcoal" },
    "overlays": { "pitches": { "colour": "light-green", "outline": "white" } },
    "ramps": { "countries": ["#CFE7D6", "light-green", "green"] },
    "areas": { "hierarchy": "forest" }
  }],
  "overlays": [{ "id": "pitches", "label": "Sports pitches", "colour": "light-green", "opacity": 0.75, "outline": "white", "classes": ["pitch", "stadium", "track"], "minzoom": 11, "icon": "pitch" }],
  "icons": [{ "icon": "school", "label": "Schools", "colour": "amber", "use": "Schools within 1 km." }],
  "markers": [{ "id": "profile", "label": "Project with a profile", "shape": "circle", "fill": "green", "stroke": "white", "icon": "ball", "meaning": "Opens the project's page." }],
  "areas": [{ "id": "selected", "label": "Selected area", "stroke": "terracotta", "width": 3, "fill": "terracotta", "fillOpacity": 0.12, "dash": [3, 2] }],
  "ramps": [{ "id": "countries", "label": "Projects per country", "stops": ["#CFE7D6", "light-green", "green"] }],
  "preview": { "center": [-99.13, 19.43], "zoom": 12, "places": [{ "label": "A space", "at": [-99.13, 19.43], "marker": "profile" }] },
  "rules": [{ "title": "Attribution", "text": "Keep the basemap's attribution on every map." }]
}
```

Colours are palette keys, roles, `#rrggbb`, `#rrggbbaa`, `rgb()`/`rgba()` or `transparent`.

| Key | What it is |
| --- | --- |
| `status`, `note` | Shown at the top of the tab and in `maps/README.md`: whose choices these are, and why. |
| `basemap` | The vector style the themes recolour: `style` (an https address of a MapLibre style), `name`, `schema` (`openmaptiles`, the only one supported) and the `attribution` every map keeps. The live map and **↓ MapLibre style** fetch it. |
| `themes[]` | `id`, `label`, `use`, `dark` (the live map's controls go dark) and `colours`, one per kind of basemap feature: `ground`, `water`, `roadMajor` and `label` are required; `waterway`, `park`, `wood`, `residential`, `building`, `buildingLine`, `roadMinor`, `roadCasing`, `rail`, `boundary`, `labelStrong`, `halo` and `waterLabel` fall back to a related slot. A theme may change the colour of the brand's `overlays` (a colour, or `{ colour, outline, opacity }`; `outline: false` removes one), `ramps` (a list of stops) and `areas` (a stroke, or `{ stroke, fill }`) by id. |
| `default` | The theme a map opens in; otherwise the first. |
| `fonts` | Font keys for the preview's place `labels` and its `interface` text. A live map's labels use the basemap's own glyphs. |
| `overlays[]` | Land uses shaded over the basemap, above land cover and under waterways, buildings, roads and labels: `classes` of the OpenMapTiles `landuse` layer (or `sourceLayer`), `colour`, `opacity`, an `outline` (drawn from `outlineMinzoom`, default 13), `minzoom` (default 11), an `icon` for its legend and a `note`. |
| `icons[]` | Map icons: one of the brand's icons (`icon`, an id in `icons.items`) as a place symbol, in a `colour` (default `ink`), with a `label` and `use`. `id` defaults to the icon's. |
| `markers[]` | `id`, `label`, `meaning`, `shape` (`circle`, `cluster`, `pin`, `square` or `pitch`), `fill`, `stroke`, `text` (the number or icon colour), `flag` (the `pitch` marker's corner flag) and `icon` (drawn inside it in place of a number). |
| `areas[]` | Outlines a map draws: `stroke`, `width` (px), `dash` (in widths), `opacity`, `fill`, `fillOpacity` and `use`. |
| `ramps[]` | Colour ramps for data: `stops` (two or more), `label`, `use`. |
| `preview` | The live map's `center` (`[longitude, latitude]`), `zoom`, and sample `places`, each `{ label, at, marker, text? }` (`text`: the number or count the marker shows, up to four characters) or `{ label, at, icon }` (a map icon id). |
| `rules[]` | `{ title, text }`: what a map must and must not do. |

The kit's `maps/` folder (in the **Website** and **Everything** packs) holds `map-themes.json`
(every colour resolved), `maplibre-theme.js` (an ES module with no dependencies:
`themeStyle(style, theme)` recolours a fetched basemap style and adds the overlays,
`applyTheme(map, theme)` switches a loaded map in place, `addIcons(map)` adds every map icon and
marker as the images `brand-icon-<id>` and `brand-marker-<id>`, `ramp(id, input, min, max)` makes
an interpolate expression), `README.md`, `preview-<theme>.svg`, `icons/<id>.svg` and
`markers/<id>.svg`. `maps` is checked with the rest of the brand (`brandkit check`).

## Vehicles

The **Vehicles** tab puts a brand on brandkit's vehicles: a Sprinter study (`sprinter-144`), a Model 3 study (`model-3`), a crew-cab pickup (`pickup`), a
hatchback (`shc`) and two SUVs (`suv`, `compact`). Four freight studies cover a tractor, trailer, coupled rig and box truck.
The [1977 studies](vehicles.md#the-1977-vehicle-manuals) add `g16-van`, `g17-pickup`, `g17-sedan`,
`g17-box`, `v15-trailer`, `v15-flatbed`, `v16-backhoe`, `v17-compressor`, `v17-grader` and `v17-crawler`.
The period presets also use `semi` and `tractor`. A saved project can include a `manualView`
from that model’s drawing list. The camera accepts a perspective `fov` of 10–80 degrees,
a signed `hitch` of up to 65 degrees for the coupled rig, or an orthographic detail `frame`
with `x`, `y`, `width` and `height` in metres. Older projects keep their previous defaults.
**Product → Configurable work trucks** adds generic canopy and service trucks. The brand stores its
designs as **liveries** in `vehicles.liveries`. Look for them under **Brand designs**.

**Review → Save to guides** records a complete `project` on the livery with the matching model ID,
layered artwork, configuration, finish, wrap, backdrop, camera and an optional `preview` image on the livery.
The compact format below remains available for directly authored designs. A saved project takes precedence
over compact lettering and placement fields.
[vehicles.md](vehicles.md) is the full guide: making a brand's vehicle artwork, placing lettering,
and adding vehicles to brandkit.

```json
"vehicles": {
  "liveries": [{
    "id": "field-service",
    "label": "Field service",
    "description": "Pickup with fleet lettering on both doors",
    "model": "pickup",
    "paint": "#ffffff",
    "wrap": { "coverage": "rear", "graphic": "sweep", "colours": ["#1f4e46", "#cfe4dc"] },
    "lettering": { "fleet": { "logo": "northwind/horizontal/ink" } },
    "placements": {
      "left": { "u": 0, "v": 0, "width": 0.98, "rotation": 0 },
      "right": { "u": 0, "v": 0, "width": 0.98, "rotation": 0 }
    }
  }]
}
```

| Key | What it is |
| --- | --- |
| `id`, `label`, `description` | The livery's id (lower-case, digits, hyphens) and how the tab names and describes it. |
| `model` | `pickup`, `sprinter-144`, `model-3`, `shc`, `suv`, `compact`, `semi`, `tractor`, `trailer` or `box-truck`. Generic work trucks use `truck-canopy` or `truck-service`. |
| `paint` | The body colour: a colour key or role of the brand, or `#rrggbb`. Default white. |
| `backdrop` | `studio` (default), `dark`, `brand`, `outdoor`, `transparent`, a setting (`cyclorama`, `showroom`, `road`, `yard`, `evening`) or a six-digit hex colour such as `#e4ebf2`. |
| `wrap` | `coverage` (`none`, `sides`, `rear` for the rear half: the canopy or service body on a truck, `full`) and one source: `file` (the brand's own artwork), `graphic` (`sweep`, `chevrons`, `stripes`, `two-tone`) with two `colours`, or `pattern` (an id in `patterns`). Optional `scale` (1–4), `offsetU` and `offsetV` (−1 to 1), `mirror` (default true: the right side mirrors the design so it leads from the front; set it false for artwork built from a logo, which is never flipped). |
| `lettering` | What sits on top of the wrap: `file`, `logo` (a logo id as the tab lists it, such as `apex-horizontal/full-colour`) or `fleet` (`{ "logo", "tagline", "website" }`). |
| `placements` | Where the lettering goes, by area: `u` across and `v` up from the area's centre, `width`, all in metres on the vehicle as shown, and `rotation` in degrees. The pickup has `left`, `right` (the cab), `left-bed`, `right-bed`, `hood` and `rear`; the cars have `left`, `right`, `hood` and `rear`; the legacy trucks have `left` and `right` (the doors), `left-body` and `right-body` (canopy or service body), `hood` and `rear`. A placement too large for its area is made to fit. |
| `area` | The area selected when the livery opens. |

Wrap artwork is drawn for the vehicle's **left** side: its front at the artwork's left edge, its
rear at the right. It is fitted to cover each panel it wraps (cropped, never stretched); for
`rear`, draw it for the rear half alone. Glass, lights and trim stay clear. Artwork files are
SVG, PNG, JPEG or WebP inside the brand's folder, and are inspected like an upload: no scripts,
no external references. A livery is checked with the rest of the brand (`brandkit check`).

### A brand's own vehicles

`vehicles.models` lists vehicles that belong to the brand alone. Each has an `id`, a `label` and
either a `base` or a `file`. [vehicles.md](vehicles.md#giving-a-brand-its-own-vehicles) has the
how-to and an example. Distances are metres.

| Key | What it is |
| --- | --- |
| `id`, `label`, `note` | Its id (lower-case, digits, hyphens; not a library vehicle's), its name and an optional note. |
| `category` | `Car`, `SUV`, `Pickup`, `Van`, `Service vehicle`, `Freight`, `Equipment` or `Other`. |
| `colour` | The paint it starts in: a colour key or role of the brand, or `#rrggbb`. |
| `base` | A library vehicle whose shape it uses, such as `sprinter-144` or `semi`. It keeps that shape's options (a pickup's cover, a semi's turning trailer). |
| `length`, `width`, `height` | Its real size. On a `base` each is optional; `semi` takes `length` only. A `file` needs `length`. |
| `file` | A `.glb` inside the brand's folder, instead of `base`: glTF 2.0, everything inside it, uncompressed, up to 25 MB. |
| `front` | Which way the file's front points: `-x` (default), `+x`, `+z` or `-z`. |
| `materials` | `paint` (required) and `glass`: the names of the file's materials that are painted body and glass. |
| `areas` | Panels by id: `left`, `right`, `left-body`, `right-body`, `left-bed`, `right-bed`, `left-unit`, `right-unit`, `front`, `rear`, `tailgate`, `hood`, `roof`. Each is `{ "label", "x", "y", "width", "height" }`: `x` along from the middle (negative towards the front), `y` up from the road. A `file` needs at least one. On a `base` they add to or replace its own, and `false` removes one. |
| `rearFrom` | Where a rear-half wrap starts, along from the middle. |
| `thumbnail` | A WebP, PNG or JPEG for the library. The app makes one for a file added there. |
| `licence`, `licenceUrl`, `creator`, `source` | Terms and origin. A `file` needs `licence`; one that asks for credit (CC BY) with a `creator` is credited on exports. |


## Clothing

The **Clothing** tab offers a fitted zip hoodie, a polo shirt and a crew-neck T-shirt.
Brandkit supplies the garments. A brand describes what goes on them as
**designs** in `apparel.designs`, the way `vehicles.liveries` does for vehicles and
`devices.mockups` for devices. The tab lists them under **Brand designs** and opens a new
mockup on the first. [apparel.md](apparel.md) is the full guide.

```json
"apparel": {
  "designs": [{
    "id": "staff-hoodie",
    "label": "Staff hoodie",
    "description": "Embroidered symbol on the chest, the full logo across the back.",
    "product": "zip-hoodie",
    "colour": "primary",
    "size": "M",
    "layers": [
      { "name": "Chest", "logo": "symbol/white", "area": "left-chest", "method": "embroidery", "width": 70 },
      { "name": "Back", "area": "back", "width": 240, "y": -20 }
    ]
  }]
}
```

| Key | What it is |
| --- | --- |
| `id`, `label`, `description` | The design's id (lower-case, digits, hyphens) and how the tab names and describes it. |
| `product` | Choose `zip-hoodie` (default), `polo` or `t-shirt`. |
| `colour` | The garment colour: a colour key or role of the brand, or `#rrggbb`. Default navy. |
| `size` | The preview size: `S`, `M` (default), `L`, `XL` or `XXL`. A visual scale, not supplier grading. |
| `backdrop` | `studio` (default), `dark`, `brand`, `outdoor`, `transparent` or a six-digit hex colour such as `#e4ebf2`, as for a livery. The vehicle settings are accepted and show as a plain gradient. |
| `layers` | Up to 24, each with an `area` (`left-chest`, `right-chest`, `back`, `left-sleeve`, `right-sleeve`, plus `front` on the T-shirt only), a `width` in millimetres (10 to 600), optional `x` and `y` (mm from the area's centre, within 300) and `rotation` (degrees), a `logo` (a logo id as the tab lists it; the brand's first logo where it is left out or not found), a `method` (`print`, `dtf`, `embroidery`, `patch`; default `print`) and a `name`. A layer too large for its area is made to fit. |

Designs are checked with the rest of the brand (`brandkit check`).

## Devices

The **Devices** tab shows a brand's screens in device frames. The devices are brandkit's; a
brand says which to use and with which screenshots, as **mockups** in `devices.mockups`, and may
add frames of its own in `devices.frames`. The tab lists the mockups under **Brand mockups** and
opens on the first. [devices.md](devices.md) is the full guide.

```json
"devices": {
  "mockups": [{
    "id": "field-app",
    "label": "Field app",
    "description": "The same project on a desktop, a tablet and a phone.",
    "preset": "three-screens",
    "canvas": "16:9",
    "background": "primary",
    "shadow": true,
    "slots": [
      { "device": "browser", "finish": "light", "screen": { "file": "screens/desktop.png" } },
      { "device": "tablet-11", "screen": { "file": "screens/tablet.png" } },
      { "device": "phone-notch", "turned": false, "screen": { "file": "screens/phone.png", "fit": "cover" } }
    ]
  }],
  "frames": [{
    "id": "rugged-handheld", "label": "Rugged handheld", "category": "phone",
    "image": "devices/rugged-handheld.png", "size": [520, 1040],
    "screen": { "x": 60, "y": 150, "width": 400, "height": 760, "radius": 12 },
    "stature": 0.42, "rotates": true,
    "source": { "name": "Photographed in house", "licence": "Owned by the brand" }
  }]
}
```

| Key | What it is |
| --- | --- |
| `mockups[].id`, `label`, `description` | The mockup's id (lower-case, digits, hyphens) and how the tab names and describes it. |
| `preset` | The scene: `single`, `desktop-phone`, `three-screens`, `laptop-phone`, `family`, `side-by-side` or `three-phones`. |
| `canvas` | `fit`, `16:9` (default), `4:3`, `1:1` or `4:5`. |
| `background` | `transparent`, a colour key or role of the brand, or `#rrggbb`. Default white. |
| `shadow` | Whether each device has a soft shadow. Default true. |
| `clock` | `{ "time", "date" }` as text, for the status bars. Default `9:41` and no date. |
| `slots` | One per device of the scene, in order: `device` (a device id from any source, or one of the brand's frames), `finish` (one the device comes in), `turned` (a phone or tablet on its side), `status` (false to leave a phone or tablet without its status bar) and `screen` with a `file` and `fit` (`cover`, the default, or `contain`). A slot without a file shows a brand screen. |
| `frames[].image`, `size`, `screen` | A PNG or WebP inside the brand with a transparent screen opening, its size in pixels, and the opening's `x`, `y`, `width`, `height` and corner `radius`. |
| `frames[].category`, `stature`, `rotates` | `phone`, `tablet`, `laptop`, `desktop`, `browser`, `watch` or `tv`; how tall it stands beside the others (a monitor is 1); whether it can turn on its side. |
| `frames[].source` | Required: `name` and `licence` of the frame's artwork, and optionally `url`, `licenceUrl` (https) and a `credit` line drawn into exports. |

Screenshots are PNG, JPEG or WebP inside the brand's folder. A saved mockup may only name files
the brand's mockups and frames use. Devices are checked with the rest of the brand
(`brandkit check`).

## Guidelines content

The reader-facing guidance a brand gives alongside its files: what it stands for and who to ask,
where it lives online, the story of its logo, what each colour is for, how it uses images, which
logo misuses to show, and a fluid type scale. Every key is optional. A brand without them reads
sensible defaults, or the section is left out: the About, story, social and press parts of the
Overview, the Imagery tab and the site's Imagery and Social sections need the brand to write them,
while the colour notes (from each colour's role), the shades, the type scale and the misuse tiles
on the Logos tab and in the kit come from defaults for every brand.
`src/engine/guidelines.js` reads them; views, the guide and the kit go through its readers
(`aboutOf`, `socialOf`, `storyOf`, `colourNote`, `imageryOf`, `misuseOf`, `typeScale`) rather
than the raw keys. Text fields take the same `{placeholders}` as other copy (`{name}`,
`{derived.dotCount}`…). The starter leaves unknown facts in square brackets and uses example.com addresses.
Northwind adds a fictional mission, logo story and press answers to show how finished copy reads.
Use `createStarterBrand({ …, guidelines: false })` to omit the starter guidelines.

Where it shows: the Overview (about, story, social profiles, press and contact, type weights and
scale), Colour (each colour's note and its shades), Logos (how to use on photographs, how not to
use), the Imagery tab, the brand guide's misuse page, and the kit: `guidelines/misuse/<id>.svg`
and the brand site in `site/` (the Everything pack). The site's sections are numbered in order,
01 Overview to 07 Downloads; one the brand has nothing for is left out and the rest close up.

```json
"about": {
  "mission": "To help people make steady, visible progress, with clear tools and plain words.",
  "values": [{ "title": "Clarity", "text": "Say what we mean in plain words, and show our working." }],
  "purpose": ["Show how to use the logo, colours and type the same way everywhere."],
  "audience": "Our own teams, agencies, partners and press.",
  "press": [{ "question": "How do I write the name?", "answer": "As {name}, exactly as it is written here." }],
  "contact": { "email": "hello@example.com", "url": "https://example.com/" }
},
"social": [
  { "id": "linkedin", "network": "linkedin", "url": "https://example.com/linkedin/northwind", "handle": "@northwind" },
  { "network": "peertube", "label": "PeerTube", "kind": "video", "url": "https://example.com/videos" }
],
"logoStory": { "text": "The symbol is {derived.dotCount} equal shapes on a square grid.", "designer": "[Designer]", "year": 2024, "keyColour": "primary", "grid": "3 × 3 grid" },
"colourNotes": { "primary": "Our lead colour: headings, links, buttons and large fields of colour." },
"imagery": {
  "policy": "Real people and places in natural light, with room around the subject for type.",
  "do": ["Use natural light and real settings."],
  "dont": ["Use stock images that look staged."],
  "formats": [{ "id": "hero", "label": "Hero", "width": 1920, "height": 1080 }],
  "treatments": ["original", "duotone"],
  "duotone": ["primary", "light"]
},
"logoMisuse": ["crop", "opacity", "recolour", "distort", "effects", "rotate"],
"typeScale": { "base": 16, "maxBase": 20, "ratio": 1.2, "maxRatio": 1.25, "minViewport": 360, "maxViewport": 1240 }
```

| Key | What it is |
| --- | --- |
| `about.mission`, `about.audience` | One line each: what the brand is for, and who the guide is for. Default none. |
| `about.tagline` | Overrides `copy.tagline` on the overview. |
| `about.values` | `[{ title, text }]` (a plain string is a title alone). Default none. |
| `about.purpose` | Why the guide exists, a short list of text. Default three general lines about using the guide. |
| `about.press` | A press FAQ: `[{ question, answer }]`, both required. |
| `about.contact` | `{ email, url }`: an email address and an `https://` or `http://` link. |
| `social` | Every account, in order: `network` (required; `linkedin`, `instagram`, `facebook`, `x`, `threads`, `bluesky`, `mastodon`, `tiktok`, `youtube`, `vimeo`, `twitch`, `github`, `gitlab`, `codeberg`, `npm`, `dribbble`, `behance`, `medium`, `substack`, `rss`, `website` are known; any other id is allowed), `url` (required, `https://` or `http://`), optional `id` (lower-case, digits, hyphens; default the network, made unique), `label` (default the network's name), `handle` and `kind` (`social`, `video`, `code` or `other`; default by network, else `other`). |
| `logoStory` | The logo's story: `text`, `designer`, `year` (a number or text), `keyColour` (a palette key, role or `#rrggbb`; default the `primary` role) and `grid` (text, or a number n for "n × n grid"; default described from the symbol's rows and columns). |
| `colourNotes` | What each colour is for, in plain words, keyed like `colours` and `colourNames` (a role name is also accepted). A colour without a note is described by the first role it fills ("The lead brand colour, for headings, links…"), or not at all. |
| `imagery.policy` | A one-line image policy. |
| `imagery.do`, `imagery.dont` | Short checklists of text. |
| `imagery.formats` | The shapes images are cut to: `[{ id, label, width, height }]` in pixels. Default Hero 1920 × 1080 (16:9), Square 1080 × 1080, Portrait 1080 × 1350 (4:5), Banner 1500 × 500 (3:1), Story 1080 × 1920 (9:16). |
| `imagery.treatments` | Which in-browser treatments to offer, of `original`, `pixelate`, `dither`, `duotone`. Default all four. |
| `imagery.duotone` | The duotone's two colours, `[dark, light]`, each a palette key, role or `#rrggbb`. Default `["primary", "light"]`. |
| `logoMisuse` | Which "how not to use" rules to show, in order, of `crop`, `opacity`, `recolour`, `distort`, `effects`, `rotate`. A brand may also list `outline`, `gradient`, `low-contrast`, `busy`, `container`, `flip`, `rearrange` and `retype`, which are never shown by default. Default all six on the Logos tab, in the site and as kit files; `[]` shows none. The brand guide's misuse page is added only when the key is given. |
| `typeScale` | A fluid type scale (as Utopia makes one): `base` and `ratio` hold at `minViewport`, `maxBase` and `maxRatio` at `maxViewport` (all px). Defaults 16 / 1.2 at 360 and 20 / 1.25 at 1240; a brand giving only `base` gets `maxBase` = base × 1.25, only `ratio` gets `maxRatio` = ratio. `steps`: `[{ id, label?, step, font?, lineHeight? }]`, `step` a whole number from −3 to 10 and `font` a `fonts` key; default seven steps, Display (5), H1 (4), H2 (3), H3 (2), Lead (1), Body (0) and Caption (−1), published as `--step-5` … `--step--1`. |

Shades are not stored: `shadesOf(hex)` makes ten (50 to 900) for any colour, with the colour
itself at 500, lighter steps mixed toward white and darker ones toward a deeper version of the
colour (in OKLab, so the steps look even), each with the text colour that reads better on it.
These keys are checked with the rest of the brand (`brandkit check`).

## Guidance and the guidebook

`guidance` holds what a brand book says beyond the artwork: tone of voice, clear space, partner logos,
colour proportions, grids, accessibility and so on, one optional entry per topic. `guidebook` holds how
the brand's whole guide is set: the layout, the title, the order, what is hidden and any rewritten words.
Both are described in [`guidebook.md`](guidebook.md), edited in **Brand rules** and **Guide → Guidebook**, and checked by `validateBrand`.

```json
"guidance": {
  "voice": { "summary": "Direct and calm.", "use": ["Late"], "avoid": ["Experiencing delays"] },
  "clearSpace": { "ratio": 0.33, "measure": "one dot of the symbol", "items": [{ "logo": "stacked", "ratio": 0.2, "left": 0.4, "right": 0.4 }] },
  "marks": { "items": [{ "title": "App icon", "logo": "app-icon", "ratio": 0.1, "px": 16, "dont": ["Use it in place of the logo."] }] }
},
"guidebook": { "layout": "classic", "hidden": ["shades"], "sections": { "palette": { "title": "Six inks" } } }
```

## Template Printer packages and imported SVG

Native templates keep their existing `elements`. A package import adds a template
with sanitized `svg`, `elements: []` and a `printer` record containing its package
id, side/file, fields, mappings, sample data, native field-key mapping and optional
card area. Rendering handles the SVG's original geometry and fonts; its fields are
exposed through `templateFields`, just like native templates.

`brand.printer.packages` records each archive's id, name, asset path, manifest and
the template ids for its sides and variants. It also supplies the current brand's
printer presets; no brand-specific preset is hard-coded into the app. A package's
optional `sourceUrl` links to its published original (HTTP(S), with cross-origin
fetching allowed). `brand.printer.website` can select a different standalone
Template Printer website. Current edits transfer by ZIP download and upload;
the original link opens the published sample data.

`brand.assets` optionally maps relative paths to base64 bytes. Imported brands use
this for portable archives and fonts that must survive saving a JSON file or
reopening browser storage. The font provider and kit builder read these bytes
before consulting the host's asset reader. `brand.files` still names the files
that should be included in a kit. Repository generators can instead write the
returned asset Map to disk and set `embedAssets: false`.

The complete source archive retains printer-only data, including editable canvas
scenes, variant selection rules and additional manifest properties. See
[Template Printer integration](template-printer.md) for the public package,
browser bridge and Vite APIs, supported features and the runnable host example.

For a brand with an optional subtext line, `wordmark.optionalSubtext` can declare
`{ withFamily, withoutFamily, colour }`. Both fields name existing families, so
the checkbox switches to artwork with the correct dimensions rather than leaving
an empty gap. OTE uses it for “UNBC’s Student Newspaper” in both arrangements.
The wordmark colour control is independent of the main logo colour and is kept
when the line is switched off and on. `logoDocument` accepts `subtextColour` for
parts marked `data-line="subtext"`, or `wordmarkColour` for all lettering. These
options accept colour keys or CSS colours and carry through SVG, PNG and PDF
exports. `lockup({ brand }, { showWordmark: false })` renders only the symbol for
ordinary symbol-and-lettering logos.
