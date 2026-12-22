# brandkit

Brand kits from one `brand.json`, made in the browser.

**All sections** lists what the selected brand uses. To start an optional tool or hide it,
open **Edit brand → Sections** and save in this browser. See [workspace visibility](docs/brand-schema.md#workspace-visibility).
Vehicles and Clothing share **Configure → Background** with colour and transparency controls.
In Vehicles, rotate and zoom the model, then select [Convert to SVG](docs/vehicles.md#convert-the-current-camera-view-to-svg) for an editable drawing from that viewpoint.
In Vehicles and Clothing, [Vector](docs/vehicles.md#the-vector-drawing) shows the same mockup as a flat vector drawing: move artwork on it and it moves in 3D, or draw new text, shapes and patterns straight onto it, combine them, or turn a PNG of a logo into outlines. Vehicles can also be
cut into [print panels](docs/vehicles.md#print-panels) with an estimate of the film and a cutting layout that fits them closely together.

[Explore the BC government fleet](https://projects.ahmadjalil.com/brandkit/?brand=bc-province-1977&view=vehicles).
Its examples appear only while that brand is selected. The [1977 fleet guide](docs/vehicles.md#province-of-british-columbia-fleet-example)
covers 12 vehicles and pieces of equipment, 33 views, model comparisons and editable exports.

A brand is one JSON document: its colours and their roles, the symbol's geometry, the wordmark's
outlines, lockup proportions, typefaces, and every template and guide page as a list of elements.
brandkit draws the whole kit from it:

- **Guidelines for readers**: what a brand guide says in words, beside the files. The Overview
  shows the brand's mission, values, what the guide is for and who it is for, the story of the
  logo (designer, year, key colour, grid), every social profile (searchable, filtered by type,
  with a copy-link button), press questions and contact details, and the type's weights and a
  seven-step fluid type scale (Display to Caption, as `--step-5` to `--step--1` CSS to copy).
  Each part is shown only when the brand writes it; see
  [Guidelines content](docs/brand-schema.md#guidelines-content).
- **Logos**: every family in horizontal, stacked, wordmark and symbol layouts, in each colour, as
  SVG, PNG and PDF, plus editable-text alternatives. Or, for an identity that composes its
  signatures, every signature in every colourway, set for every department (a ministry, a
  division) it defines. A brand with a motion library also has its logo animations here, playing
  in place, each downloadable as an animated SVG. Below them, **How to use** puts the logo on
  photographs in the brand's colours (the pairing that reads and two that do not, with their
  contrast) and **How not to use** draws each misuse (crop, fade, recolour, distort, effects,
  rotate) from the brand's real logo, each as SVG and PNG.
- **Products**: for a brand with a product family (`products`), every product's name set beside
  the parent logo, which is embedded exactly as it is and never redrawn. A product differs only by
  its name (or the product's own logotype artwork, in positive, reverse and one-colour versions),
  descriptor, accent and pictogram; the lockup arrangement (endorsed, label, product-led,
  compact) and the app-tile style are chosen once for the whole family, with named directions to
  compare while it is still a proposal, and endorsed variants (rule, matched, plain, accent name,
  mono, stacked) for how the name is set. Lockups, tiles and the family key download as SVG, PNG
  and PDF, and the accents travel in the CSS, the tokens and the consumer profile. Any brand can
  start a family from a template (four built in, or one saved from another brand's family), edit
  it in the tab, and save it with the brand or into the revision that proposes it. See
  [Product families](docs/brand-schema.md#product-families).
- **Colour**: every colour with hex, RGB, CMYK and Pantone (the manual's recipe where it gives
  one, otherwise converted and marked so), the role pairs text is set in graded against WCAG 2,
  every text-on-ground pair, and tints in 20% steps. Each colour says in plain words what it is
  for, and has ten shades, 50 to 900, to copy. Edit brand warns as a role change drops a pair
  below AA. The palette is also shown as colour-blind people see it, with the colours that then look alike.
  **In print…** mixes each colour for the paper it goes on (coated, uncoated, newsprint, or the printer's own ICC
  profile), shows about how it prints, and says which colours need a spot ink. A brand's own recipes always come first.
- **Motion**: for a brand with a motion library (`motion.page`), its studies in a list like the
  templates', the chosen one playing on a stage with Replay, Pause and repeat, beside its timing
  and use, then the shared tokens (copied as CSS or W3C design tokens), rules and guardrails.
  Studies drawn in SVG export as MP4 or WebM (in four frame shapes) and GIF, made in the browser;
  a motion pack zips the tokens, rules, animated SVGs and library page. The two BC identities
  carry example libraries (`scripts/brands/bc-motion.mjs`), made from their own artwork.
- **Brand rules**: what a brand book says beyond the artwork, one topic at a time: tone of voice,
  how to write the name, clear space and smallest size for each logo, second marks such as an app
  icon, partner logos, colour proportions, hierarchy, grids,
  accessibility, legal lines and more. Each topic is a short form beside the guide page it makes,
  and can start from standard advice.
- **Guide**: everything there is to read about the brand, in one section. A switch at the top picks the
  book: the **brand guide** it designed itself, its **logo sheets**, or the **guidebook**. Pages are drawn
  as they come near the screen, and `?book=` and `?page=` link to any of them.
- **Guidebook** (in Guide): the whole guide as a book, set in one of sixteen layouts. Every layout takes every
  brand, so a brand can change its book without rewriting it. Choose the sections, their order,
  words and drawings, then download PDF, PowerPoint, Word, a web page or SVG, or save the choices
  as a settings file for another brand. The PowerPoint is made of text boxes and shapes, with the
  brand's colours and typefaces as its theme, so people can go on editing it. See [The guidebook](docs/guidebook.md).
- **Imagery**: for a brand that says how it uses pictures (`imagery`), its image policy and do
  and don't lists beside a bench: choose a picture (or use a sample drawn in the brand's colours),
  cut it to one of the brand's formats (hero, square, portrait, banner, story), give it a
  treatment (pixelate, dither or duotone in brand colours), sign it with the logo that reads best
  in a left corner, and export a PNG. The picture is read in the browser and never uploaded.
- **Templates**: business cards (front and back, with trim and safe area), letterhead, envelopes,
  social posts and banners, presentation covers. Fill in the fields once and download SVG (text
  still editable), PNG or PDF, or all of them zipped. Variants of one thing are one item: a card's
  fronts and back, a letterhead in each size or rank, with a PDF of every variant.
- **Client packs**: under Documents, a welcome guide, quick-start sheet and brand reference for a
  client, set in a provider's brand (First Form) and the client's. Tick which documents and
  sections go in, choose the cover and table style, fill in the facts, and the preview rebuilds
  as you go; **Download pack** zips Word, print HTML and sources. The command line (`brandkit
  handover`) builds the same pack from the same record. See
  [docs/managed-site-handover.md](docs/managed-site-handover.md).
- **Office documents**: the documents people type, as Word templates (letterheads with their
  continuation sheet, memoranda, releases, invoices, reports, envelopes), the slides as a
  PowerPoint template with a layout for each slide type, and the email signature as HTML ready to
  paste into a mail program. They are made from the same templates: the artwork drawn behind,
  the fields as real text in the brand's faces (embedded in the Word files where their licence
  allows), lines that share a baseline on tab stops.
- **Maps**: how the brand's maps look, from `maps` in brand.json: basemap themes that recolour an
  OpenMapTiles vector style (ground, water, parks, roads, labels…), the land uses the brand shades
  over it, markers, map icons drawn from the brand's own icons, outlined areas and colour ramps.
  Each theme is previewed as a schematic map and, on demand, as a live map drawn with
  [geo-toolkit](https://github.com/ahzs645/geo-toolkit) (the `vendor/geo-toolkit` submodule,
  MapLibre GL). The kit's `maps/` folder carries the themes as JSON and as a MapLibre module
  (`themeStyle`, `applyTheme`, `addIcons`, `ramp`), with each icon, marker and preview as SVG.
- **Template Printer**: the full [Template Printer](https://github.com/ahzs645/template-printer),
  rendered in its own tab as a component from the Git submodule at `vendor/template-printer`:
  the same component the printer's website renders, inside this page rather than a frame. It
  offers card design, people, exports, calibration and settings, with the linked **Staff Card**
  package ready to open, and keeps its records in browser storage. **Edit & print** in Templates
  opens a filled brand template, with its fonts, sides and variants, in the printer; a package the
  printer saves (Share → Download package) can be added back to the brand's templates in one
  click. SVG, PNG and PDF exports stay in Templates. The package API is documented in
  [docs/template-printer.md](docs/template-printer.md).
- **The brand guide**: eight framed pages, logo reference sheets and a one-page overview, as SVG
  and as one PDF, read in the same viewer as the manual library. A brand that lists its logo
  misuses (`logoMisuse`) gains a last page, "How not to use the logo", drawn from its own logo.
- **The brand site**: a small static website of the guidelines in the kit's `site/` folder:
  numbered sections (01 Overview, 02 Logo, 03 Colour, 04 Typography, 05 Imagery, 06 Social
  profiles, 07 Downloads) with sub-anchors, a home board that sums each one up, previous and next
  cards, light and dark, in the brand's own colours and faces. Its logos and fonts link to the
  kit's own files and nothing is fetched from elsewhere. Sections the brand has nothing for are
  left out and the numbering closes up. The **Download kit** tab previews it and downloads it on
  its own as a zip.
- **Motion**: for a brand that defines it, a motion library (timing tokens, rules and animated
  studies of the logo, loading states and interface) shown in the app's **Motion** tab and carried
  in the kit as `motion/`, with a reusable `motion.css`. First Form has one.
- **Web files**: CSS variables, design tokens, a typed React component, a landing-page starter,
  favicon (SVG and multi-size `.ico`) and app icons. Every brand's **Web** tab also exports an
  [Astryx theme](docs/astryx-integration.md): light/dark interface colours and consumer typography,
  a JSON definition, setup instructions and a report of derived shades and contrast checks.
  These files travel in Website and Everything kit downloads. A brand that describes its own website
  (`web.page`) also has a **Web** tab: each page component (header, audience tabs, title,
  breadcrumbs, introduction, button, aside, cards, table, note, footer, legal bar) previewed on
  its own with its HTML and CSS to copy or download, and the page they compose, set for a
  department. UNBC's follow www.unbc.ca, with the department's sub-logo in the header.
- **Vehicles** lets a brand [define vehicles of its own](docs/vehicles.md#giving-a-brand-its-own-vehicles), and offers 20 shared models, including 12 [1977 manual studies](docs/vehicles.md#the-1977-vehicle-manuals).
  A tractor and its trailer [turn separately](docs/vehicles.md#turning-a-tractor-against-its-trailer).
  Open a drawing in **Setup → Vehicles** or the manual library for period markings. Use **Product → Marked examples** for the selected brand. Original Brandkit studies also export decorated GLBs. The pickup's **Open bed**
  and **Tonneau cover** choices hide or show its original cover components. **3D** and **2D
  views** share the same meshes and artwork; the latter uses an orthographic camera. When
  WebGL is unavailable, a software 3D renderer draws that same scene with simpler lighting.
  Independent artwork layers support original brand logos, fleet lettering, brand files and
  uploads, with placement, rotation, visibility and locking. A **wrap** covers the painted body
  using brand graphics, patterns or artwork; glass, lights and trim remain outside decal targets.
  The Product, Configure, Artwork and Review tasks include undo/redo, retained artwork when
  changing vehicles, named browser projects with revision checks, portable JSON, a 2400 × 1500
  PNG and a four-view review sheet. Sources, licences and checksums are recorded in
  [`src/mockups/models/NOTICES.md`](src/mockups/models/NOTICES.md); pickup tests check actual mesh
  surfaces with raycasts and preserve geometry through cover changes. Older procedural canopy
  and service trucks remain readable in saved projects but are excluded from new selection.
  These are generic visualization assets, with no qualified F-150, Tacoma or canopy SKU and no
  production cutting template. A brand can carry `vehicles.liveries`; see
  [docs/vehicles.md](docs/vehicles.md) for the workflow, compatibility and asset intake.
- **Clothing**: three imported MakeHuman garments (zip hoodie, polo and T-shirt)
  with the brand’s logos projected as independent layers. Try chest, back, sleeve and
  T-shirt centre placements sized in millimetres, print, DTF, embroidery and patch previews, colour and preview
  size, 3D, 2D and vector views of the same mesh, named browser projects, JSON, PNG and a review sheet
  with front, back and decorated sleeve views. A brand can carry its own designs in `apparel.designs`; see
  [docs/apparel.md](docs/apparel.md). [Compare 12 Northwind mockups](docs/examples.md)
  across Vehicles, Clothing and Devices. Choose **All sections** to find a tool by task.
- **Devices**: the brand's screens in device frames: 102 to choose from. 21 are brandkit's own
  (phones, tablets, laptops, monitors, windows, watches and a television, drawn in code so a
  scene can mix them freely, in five finishes and two orientations); the rest are named devices
  from Open Device Frame, Devices.css and React MockFrame. Phones and tablets get a status bar,
  with the screenshot set below it, clear of the camera. Choose a scene (one device, desktop with tablet and phone, a
  laptop with a phone in front, three phones), put a screenshot or a brand screen on each, and
  export a PNG or SVG. Drawn in the browser; nothing is uploaded. A brand can carry its own
  mockups and frames (`devices.mockups`, `devices.frames`); see [docs/devices.md](docs/devices.md).
- **The kit itself**: every file in one zip (several hundred for a full identity) with an offline `index.html` to browse them,
  the brand site, the misuse tiles as `guidelines/misuse/*.svg`, and `source/brand.json` so the
  kit can be rebuilt.

Nothing is uploaded: the drawing, the PNGs (canvas), the PDFs (jsPDF and svg2pdf) and the zip
(fflate) are all made in the page.

**[Open brandkit](https://projects.ahmadjalil.com/brandkit/)**

## WordPress downloads

Run `npm run build:wordpress` from this checkout to create `dist/wordpress/brandkit-downloads.zip`.
The Pages workflow includes the installable ZIP in its **brandkit-wordpress-plugin** artifact. The **WordPress plugin release** workflow builds the release tag and attaches `brandkit-downloads.zip` directly to the GitHub release. To attach it before publishing an immutable release, push the tag, create the draft release, and run the workflow manually with that tag. Re-running it verifies an existing asset against the newly built ZIP.
In WordPress, use **Plugins → Add Plugin → Upload Plugin** to install and activate it.
The plugin requires WordPress 6.5+, PHP 8.1+ with ZIP, and HTTPS (or localhost) for browser-side file verification.

1. Open **Media → Brand kits** as an administrator and choose a pack, an exported kit ZIP, or a source ZIP containing a brand folder. If the ZIP contains several brand definitions, choose the one to import.
2. Select the downloads to prepare. Brandkit renders the kit’s Office documents, HTML email signatures, editable SVG templates and logo arrangements. You can also select supplied files such as PDFs and artwork. Only the selection is uploaded to WordPress.
3. In the block editor, insert **Brand kit download**, pick the kit and file, and use the block settings to change its display name, description or link text. Set **Preview** to show a button or expand it when the page opens. Images, signatures, text, PDFs and supported Office files have previews. Visitors can page through a document or slide deck. Enable the **Copy** button to offer a formatted signature, a PNG of artwork, or plain text on browsers with clipboard support. Add a block for each download you want on the page.
4. Publish the page with the appropriate WordPress visibility. Downloads follow the post or page’s public, private or password-protected access. Removing a block withdraws its download link from that page. Archiving a kit under Media disables all its downloads until restored.

The plugin prepares previews automatically after import. Keep the Brand kits tab open while it renders. For a previously imported kit, **Media → Brand kits → Generate missing previews** prepares the existing files and resumes an interrupted batch. WordPress stores each finished preview privately with its file. Visitors load individual PNG pages for documents, slides and artwork, a formatted table for signatures, or an excerpt for text. A preview follows the access rules of the page and appears when its block has previews enabled. Copy and Download use the original file.

Each import is a separate edition. Existing blocks keep the edition they reference. The importer accepts source ZIPs up to 32 MB and selections of up to 100 files, 8 MB each and 32 MB combined, subject to the site's upload limit. Selected files live in the site's WordPress database. The plugin uses the local Brandkit engine and bundled open-licence fonts during import.

## Managed website welcome packs

Generate a provider-branded welcome guide and quick-start sheet alongside a client-branded
reference, using the existing editable publication engine. Each client has a separate operational
record for access instructions, responsibilities, renewals and support; identity stays in the two
brand definitions. No password or setup token belongs in that record.

```sh
node bin/brandkit.mjs handover examples/managed-site/northwind.json \
  --provider /path/to/firstform/dist/brand.json --client brands/northwind/brand.json \
  --out /path/to/new-delivery --cover --pdf
```

The output includes editable Word, print HTML, publication JSON, optional PDF, a local document
index, logo assets and versioned source snapshots. Builds remain drafts unless `--issue` passes
the explicit client-record completeness gate. Review the facts and final pagination before issue.
The optional designed cover (`--cover`, or `--cover-variant hero`, `blocks`, `grid` or `index`)
is a full page in the provider's design system with every word editable in Word, and adds
standalone `front-cover` exports. A record's optional `cover` object sets its wording and design.
The example uses First Form identity 2.0 from the uploaded source's built `dist/brand.json`
or the extracted pack root; `source/kit/brand.json` is the archived 1.0 identity.
See [managed-site handover](docs/managed-site-handover.md) for the CLI and integration API, and
[the examples](examples/managed-site/README.md) for a blank template and the labelled First Form /
Northwind example. Keep operational packs private; public brand sharing is not access control.

## Brands are packs

brandkit is the engine; a brand is data. One brand ships with it, **northwind**, an example made
by the starter. Every other brand is a **brand pack**: one zip with the brand's `brand.json` and
every file it uses (fonts, artwork, references, documents, its website), plus a small manifest.
brandkit opens a pack from:

- **a link**: `?url=https://…/brand.zip` downloads it, keeps it in the browser and opens it;
- **a catalog**: a `catalog.json` listing packs. A site built with `VITE_BRANDKIT_CATALOGS`
  offers its catalog's brands in the brand menu (**Available to add**), and `?brand=<id>`
  installs one on the way; `?catalog=<url>` adds another catalog in one browser;
- **a file**: drag it onto the page, or choose it with **⋯ → Open a brand…** (or **Brands → choose a
  file**): a pack, a brand folder or a whole kit zipped, or a `brand.json`.

A brand opened from a pack is kept in IndexedDB, so it opens again after a reload, offline,
without being downloaded. Files are stored once by their SHA-256, however many brands (or
versions of one brand) hold them: an update stores only what changed, and removing a brand frees
only the files no other brand uses. A revisit to the same link asks the host whether the pack
changed, and a catalog entry with a new SHA-256 is offered (and taken) as an update. A pack's own
pages (brand details, its website, its motion library) open at real addresses,
`/brandkit/packs/<id>/…`, served from the browser by a service worker, so the images, styles,
fonts and pages they link to load as they do in a downloaded kit.
**Brands** in the masthead lists what is kept, what it takes and what sharing saves, the
catalogs, and what they offer.

Hosts such as Zoer can call the [data-only host API](docs/zoer-integration.md)
for bounded ZIP intake, brand selection, alias/dependency handling and catalog
validation, without embedding the renderer. Existing ZIPs can be indexed with
`brandkit catalog path/to/packs --out catalog.json --check` (omit `--check` to
write it). These tools and the general brand-packs skill live here; each host
keeps its own users, storage and chat workflow.

Packs are made with `node scripts/pack.mjs <brand folders or a folder of brands> --out dist/packs`
(or `brandkit pack`), which writes `<id>.zip`, `<id>.logo.svg` for the menu, and `catalog.json`.
`--bundle` also writes a **brand bundle**: every pack in one zip, which adds all of its brands at
once when it is dropped, chosen or linked (`?url=`), for handing over a client's or an agency's
brands as one file.
A pack leaves out what it need not carry: files byte for byte the same as brandkit's own
`library/` (the open-licence Inter and Space Mono every starter brand uses), a second copy of a
file the brand keeps at two paths (an alias), and the brand's `history/`. Compressed formats are
stored and text deflated, and packs come out byte for byte the same from the same folder, so an
unchanged brand keeps its hash. A brand can keep source material (scans, research) out of its
pack with a `.packignore`. [docs/brand-packs.md](docs/brand-packs.md) documents the format, every
way of opening a pack, what happens to it afterwards, catalogs, hosting and the error messages.

The brands made with brandkit so far (First Form, Over the Edge, SPARK Lab, UNBC,
love.fútbol, and the 1977 Province of British Columbia and 1983 BC Hydro reconstructions) are
kept, generated and tested outside this repository and published as packs; the features below
are described with them as examples.

**Share** in the header gives a link for the people who use a brand rather than make it
(`?brand=<id>&share=1`, optionally with `&view=templates` and so on). It opens the brand as its
own brand centre: the approved identity's overview, logos, templates, guide and kit, under the
brand's own logo, without revisions, editing, other brands, the manual library or the
manual pages templates cite. A brand from a pack that is not in the site's catalog travels with
its pack's address (`&url=`), so the link opens it for anyone. It is a presentation, not access
control: the full app is the same address without `share`.

**New brand** in the app makes a starting point from a name, a palette, a symbol drawn on a grid
and a typed wordmark (outlined, so the logo needs no font). **Edit brand** changes colours, roles
and copy by form and anything else as JSON. Brands made or edited are kept in the browser until
downloaded; **Download kit → Build sources** and `brandkit pack` turn one into a pack to share.

The definition is documented in [docs/brand-schema.md](docs/brand-schema.md).

## Organizational names and identity rules

A brand can declare an `organization` with separate department and subdepartment names. The
**Departments** view shows the complete logo, its minimum width and surrounding space, and the
document text hierarchy. Save the names once to use them in **Documents** and native
**Templates**. Names remain editable, wrap without condensing and allow up to 180 characters
per level; a subdepartment requires its parent department. The width control is a sizing
calculator. It does not change a document's configured print profile.

A brand can also name an `extension`: a package of its own that adds what brand.json cannot
describe (`src/extensions/`). UNBC's adds the unit's social-media profile pictures to Departments,
drawn by the UNBC logo package, and a **Door signs** tab with the editor from the
[door-sign](https://github.com/ahzs645/door-sign) package (the `vendor/door-sign` submodule, which
the UNBCDoor app also uses), opened on the department chosen here.

A brand that composes department sub-logos (departmental `signatures` and a `departments`
list) gets a sub-logo editor in the same view: pick a listed unit or type a name, see it in each
colourway and download it.

Optional `logoPolicy` controls restrict logo paint, disable standalone symbols and enforce a
minimum physical size in native templates. `web.icons: false` omits favicons and app icons.
These rules also travel in the portable consumer profile. See [the schema](docs/brand-schema.md) and
[consumer contract](docs/consuming-brandkit.md) for the data fields and integration rules.

## Pattern library

Every brand has a **Patterns** tab, with a searchable gallery of its registered patterns,
individual SVG/PNG downloads, source and motif notes, and previews of the actual templates that
use them. Direct links retain the selected pattern, including in shared mode. The library
shows existing artwork and documented relationships without changing the identity definition.

Links from this section also open the existing interactive explorers, including SPARK Lab's
arrow/spark studies and its pattern/application comparison board. These show additional ways
to arrange the iconography and adjust scale, density and colour. A brand can carry a pattern
collection (supporting studies, editable applications, reference sheets and PowerPoint layouts);
northwind's is rebuilt with `npm run make:patterns`.

## Guides in Setup

Open **All sections → Setup** or **Edit brand → Open Guides in Setup**. Search by a page title, example or linked component.
Choose an illustration on a page to open the matching template, pattern or logo. **Link components** adds a destination
to the page, including a particular product, garment, device layout or vehicle. An example opens as a working copy,
and **Back to Guides** restores the filtered list. Sections hidden for this brand stay hidden in Setup.

For a reusable vehicle example, choose **Vehicles → Review → Save to guides**. The [vehicle guide](docs/vehicles.md#saving-a-vehicle-guide)
covers the model, parts, camera, artwork and export controls. Run `npm run build` and `npm run test:setup:browser` to check this workflow.

## Manual library

Identity manuals rebuilt page by page as drawings, from the ManualKit reconstruction project:
the Province of British Columbia's **Visual Identity Program** (the General, Reproduction, Sign
and Vehicle manuals of 1977, and the 1982 policy memo) and **BC Hydro's Graphic Standards Manual**
of 1983, 156 pages in all, in [`manuals/bc`](manuals/bc). Only the rebuilt pages are here, not the
reference scans: the pages are live text in open-licence stand-ins (TeX Gyre and Noto, licences in
`manuals/bc/pages/font-licences/`) and drawn geometry. Four pages of the 1982 memo carried cropped
pieces of the scan, two photographs and two handwritten signatures; each is replaced by a labelled
placeholder. `scripts/import_visual_guides.py` copies the pages from a ManualKit checkout and
writes `manuals/bc/books.js`; `scripts/render-guide-thumbnails.mjs` renders the grid images.

## Using it from another project

For applications that only need artwork and brand roles, import the generated
`source/consumer-profile.json`. It includes three outlined logo variants, resolved colours,
font metadata and provenance for every configured brand. See [the consumer contract](docs/consuming-brandkit.md).
This avoids rebuilding logo geometry in each application.

For the engine, document exporter, manual library or template studio, Brandkit can be a pinned
git submodule. The [PofBC](https://github.com/ahzs645/PofBC) integration on its historical
`brandkit-submodule` branch is an adoption example; it is not present on PofBC's current main.
The example below shows the source aliases needed by a host application.

```sh
git submodule add https://github.com/ahzs645/brandkit vendor/brandkit
```

```js
// vite.config.js: alias the entry points to the submodule's source (as package.json's
// `exports` maps them), keep one copy of React, and serve a manual pack's pages.
import { manualPages } from './vendor/brandkit/src/vite.js'
const brandkit = (path) => fileURLToPath(new URL(`./vendor/brandkit/${path}`, import.meta.url))

resolve: {
  alias: [
    { find: /^brandkit\/studio$/, replacement: brandkit('src/studio/TemplateStudio.jsx') },
    { find: /^brandkit\/manuals$/, replacement: brandkit('src/manuals/index.js') },
    { find: /^brandkit\/manuals\/bc$/, replacement: brandkit('manuals/bc/index.js') },
    { find: /^brandkit$/, replacement: brandkit('src/engine/index.js') }
  ],
  dedupe: ['react', 'react-dom']
},
plugins: [manualPages({ pack: 'bc', mount: 'visual-guides' })]
```

The host installs the dependencies the parts it uses need (`jspdf`, `svg2pdf.js` and `fflate` for
exports; `opentype.js` for `brandkit/fonts`; `@xmldom/xmldom` and `bwip-js` for the
engine's imported SVG and barcode support). Installing brandkit as a package installs these
dependencies automatically; a source submodule host installs them itself.

| Import | What it is |
| --- | --- |
| `brandkit` / `brandkit/engine` | The engine: `renderTemplate`, `lockup`, `guidePages`, `planKit`, `buildKit`, `createStarterBrand`, the guideline readers (`aboutOf`, `socialOf`, `typeScale`…), `misuseExamples` and `brandSite`… Plain functions over strings; no DOM, runs in Node. |
| `brandkit/fonts` | `loadBrandFonts`, `createFontProvider`: opentype.js faces as the measure-and-outline provider the engine takes. A host may pass its own provider instead. |
| `brandkit/export` | `rasterise`, `pdf`, `ico`, `zip`, `download`, `createBrowserRenderer`. |
| `brandkit/studio` | `<TemplateStudio brand fonts />`: the template list, preview, fields and downloads. |
| `brandkit/manuals` | `<ManualLibrary books families pageUrl />`: families of books, a page grid, one page at a time. A page is a file, or has `render()` and is drawn when it is near. |
| `brandkit/manuals/bc` | The BC pack's books and families. |
| `brandkit/vite` | `manualPages()`, the Vite plugin that serves and copies a pack's page files. |
| `brandkit/printer` | Portable package import/export for native templates and imported card designs, in browsers and Node. |
| `brandkit/printer/bridge` | Links to a standalone Template Printer website, with a published package. |
| `brandkit/pack/host` | Typed data-only brand inspection, summaries, aliases and catalog validation. |
| `brandkit/pack/host-node` | Bounded Node/Bun ZIP intake with CRC, path and expansion checks. |
| `brandkit/pack/catalog-cli` | Canonical catalog generation/checking for existing pack ZIPs. |
| `brandkit/astryx` | Optional data-only theme configuration, ES module, contrast report and setup-guide exporters for Astryx 0.7.11. |

The library components read the host page's custom properties (`--surface`, `--ink`,
`--radius`…) with neutral fallbacks, so they take on the host's theme.

## Development

Rules for loading states, drawing and scrolling in the app are in [docs/interface.md](docs/interface.md).

```sh
git submodule update --init --recursive
npm install
npm run setup:printer                          # install the Template Printer component's dependencies
npm run setup:geo                              # build geo-toolkit (vendor/geo-toolkit) for the Maps tab's live map
npm run dev                                    # the app
npm test                                       # the engine, packs and manual pack, on northwind
npm run build && npm run test:packs:browser    # packs in Chromium: link, reload, catalog, update, remove
node bin/brandkit.mjs build brands/northwind/brand.json --out northwind-kit   # vector and text files from a terminal
node bin/brandkit.mjs check path/to/brand.json # validate a definition
node scripts/pack.mjs path/to/brands --out dist/packs   # brand packs and a catalog
node bin/brandkit.mjs dev path/to/brands       # a brand's own repository, live: rebuilt, repacked and reloaded on save
npm run make:documentation -- --check           # the built-in brand's use guide matches its definition
npm run build:documentation -- --pdf            # Word masters + PDFs for the built-in brand
```

`VITE_BRANDKIT_CATALOGS=http://…/catalog.json npm run dev` offers a catalog's brands, as the site
does. Set `CHROMIUM_PATH` to use a Chromium you already have.

A brand that lives in its own repository installs brandkit as a development dependency
(`npm i -D github:ahzs645/brandkit`) and runs `npx brandkit dev` there (settings in its
`brandkit.dev.json`). It rebuilds and repacks on every save and serves brandkit and the packs from
one address, reloading as they change. See [Working on a brand live](docs/brand-packs.md#working-on-a-brand-live).

Tools that read brands from disk (the CLI, `src/fonts/node.js`) look for a file a brand does not
hold in `library/`, then in other brand folders: the built-in ones and any in `BRANDKIT_BRANDS`
(a folder of brands kept elsewhere). The brands made with brandkit are tested that way, against
this engine, where they are kept. `build` keeps its vector/text default. `build --office` and
`documents` also render the artwork needed by Office documents in Node. Graphic PDF collections
use the browser renderer; `documents --pdf` lays each Word master out as its PDF with
document-kit, as the app's preview does ([docs/document-kit.md](docs/document-kit.md)).

GitHub Pages builds from `main` (`.github/workflows/pages.yml`). Set the repository variable
`BRANDKIT_CATALOGS` to the catalogs the site should offer.

### Borrowed code and data

| Used for | Project | Licence |
| --- | --- | --- |
| Combining drawn shapes | [PathBool](https://www.npmjs.com/package/path-bool) | MIT |
| Turning a picture into outlines | [imagetracerjs](https://github.com/jankovicsandras/imagetracerjs) | Unlicense |
| Fitting pieces on film | [clipper-lib](https://www.npmjs.com/package/clipper-lib); the method follows [SVGnest](https://github.com/Jack000/SVGnest) | BSL-1.0; MIT |
| Colours in print | [lcms-wasm](https://github.com/mattdesl/lcms-wasm) and profiles from [colord](https://github.com/hughsie/colord), copied into `src/print` with [their notices](src/print/NOTICES.md) | MIT; CC0 |

## Write, review and share documents

Brands with **Documents** enabled have US Letter and A4 profiles, and four editable
starters: product overview, project report, decision brief and brand portfolio. Six page layouts cover a title
page, explanatory content, product/workstream detail, screenshot with caption, comparison table
and closing page. Add your copy and an actual PNG/JPEG capture, then download Word, PDF, printable
HTML or the editable publication JSON. Source JSON can be opened again for export. The preview is
the PDF itself: the Word master laid out page for page by document-kit, the same file **Download
PDF** saves and **Print or save PDF** prints. Word, PDF and print view come from one document in
document-kit's block model, in the brand's own faces ([docs/document-kit.md](docs/document-kit.md)).

Headings, lists, tables, captions and running text remain native Word content. The logo uses
the selected brand's complete artwork, and the document uses its actual type weights. Font
requirements and permitted embedding are recorded in the document. Historical BC identities
retain their reconstruction notices; the new page layouts are identified as modern extensions.

**Download kit** offers task packs for documents, presentations, websites and print, plus the
complete kit. Office output has its own toggle. Focused packs include an offline index and a
versioned asset catalog with MIME types, byte sizes and SHA-256 checksums. Each brand also has a
generated `USE.md` in its folder with artwork provenance and physical specifications.

```sh
# Build one report in both paper sizes; each Word master is laid out as its PDF.
node bin/brandkit.mjs documents brands/northwind/brand.json --purpose report --paper both --pdf --zip --out .documentation/northwind

# Supply content values, or use --content for a complete exported publication model.
node bin/brandkit.mjs documents path/to/brand.json --purpose product --paper a4 --values my-content.json --out .documentation/my-brand

# Refresh the PDF after editing the maintained Word master.
node bin/brandkit.mjs pdf .documentation/northwind/documents/northwind-publication-report-letter.docx --brand brands/northwind/brand.json

# Publish versioned report examples for every brand in brands/index.json.
npm run build:documentation -- --pdf --out dist/documentation
```

PDFs need no office suite. `brandkit pdf <master.docx> --pdf-engine libreoffice` converts with
LibreOffice instead (set `SOFFICE_PATH` when `soffice` is not on the path), for a Word master
edited in Word whose features the layout does not draw.
Release publishing requires a clean committed checkout and records that exact commit in the
release folder, download filename and manifest. Use the `documents` command for working drafts.
The browser's print view is useful for review; its pages are the browser's, approximately. The
PDF has the Word master's pagination. Editing a Word file does not update its
original JSON; choose Word or the content model as the source for that publication.

CI checks the built-in brand's guide, runs the engine and pack tests and the pack workflow in
Chromium, and builds northwind's Word masters for review (add `--pdf` for their PDFs). On main, the
[published starters](https://projects.ahmadjalil.com/brandkit/documentation/) ship with the site.
PR runs attach them as an artifact without deploying. See
[the document model and editing rules](docs/documentation.md) for custom pages, screenshot
provenance, copy conventions and font details.

## Document Kit recipes

Use **Templates → Documents → Open → Generate Word from recipe** to generate a Word master with the open brand. The CLI accepts the same JSON job and can also export PDF and Mermaid source files. [Setup, job format and example](docs/recipes.md)
