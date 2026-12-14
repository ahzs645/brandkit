# Reusable guides and exact manual pages

The guide builder supports three related workflows. They share brand data, but their editing and export capabilities differ.

| Workflow | Master | What changes | Office output |
| --- | --- | --- | --- |
| Adaptive handbook, standards reference, or essential guide | A `brandkit/publication/1` model generated from the active brand guide | Title, edition, sections, Letter/A4, and source references | Native editable text and tables, with regenerated graphic specimens |
| Original authored guide | A `brandkit-guide-template` v1 geometry and binding model | Named text, colour, font, logo, and asset fields; selected sections and sheets | Exact-layout SVG page artwork with PNG fallbacks |
| Reconstructed manual | A `brandkit-manual-template` v1 page master | Explicit text fragments and selected cover artwork slots | Exact-layout SVG page artwork with PNG fallbacks |

PDF and print HTML are available for both publication and page workflows. The adaptive PDF is laid out from the same generated Word document. Exact pages use the vector SVG PDF renderer. For exact pages, edit the master fields and regenerate: the Word and PowerPoint page pictures are not native paragraphs or independent application objects.

## Preview and export

Open **Guide → Guide builder** or choose **Edit page** while reading a guide to edit that page in its original layout. The back arrow returns to the guide you opened. Each mode keeps its own edits while the builder stays open. Use **Settings → Save settings** to download them before leaving.

On a phone, switch between **Edit** and **Preview**. Use the page arrows or choose a page by name or number. Larger screens also show a strip of thumbnails for the generated document. **Fit page** shows the whole sheet, **Fit width** makes small text easier to read, and the zoom menu goes up to 200%. Use **Export** for the file formats available in the current mode. The **Topics** and **Pages to export** controls show how many items are selected. In Manual pages you can preview a page without including it in the export.

| Tool | Page production | Preview |
| --- | --- | --- |
| Document | Document Kit writes Word and print HTML. Its layout worker makes the PDF from the Word file. PptxGenJS writes editable slides. | The same PDF pages as the download, rendered with PDF.js |
| Documents and Client pack publications | Document Kit writes the publication and lays out its Word file | The same PDF viewer and document cache |
| Original layout and Manual pages | Brandkit draws SVG pages. jsPDF and svg2pdf.js make the PDF. The docx library and PptxGenJS place the pages in Office files. | Edited, original, overlay and difference views |
| Connected diagrams | Brandkit redraws the measured SVG from the current settings. The vector renderer makes the PDF. | Live diagram, source and overlay |
| Template Printer | The embedded Template Printer handles card imposition and PDF output. | Front and back card previews |

The adaptive builder, Documents and Client pack share the [document snapshot](../src/export/document-source.js). The preview and downloads reuse the same generated files until an edit changes that snapshot. The [PDF viewer](../src/ui/PdfPages.jsx) renders only nearby pages. Print HTML has its own browser pagination.

After building the site, run `npm run test:guide-builder:browser` to check the BC handbook, editable text, downloads, connected diagrams and mobile controls. Set `BC_FLEET_PACK` to a local copy of the catalog ZIP to check an older installation.

## Recovered work

`src/engine/guide-template-profiles` preserves the earlier Province of British Columbia and B.C. Hydro authored geometry/configuration. The Province guide has nine pages; its explicit fields are derived from its element paths. The recovered Hydro profile preserves its 154 named fields, nine sections, two sheets, and semantic asset mappings.

The three adaptive layouts restore the earlier `handbook`, `standards`, and `compact` settings. The UI calls compact **Essential**; the legacy `essential` alias is also accepted. Handbook includes a cover, selected topics, and production notes. Standards adds numbered topics, contents, and a source register. Essential defaults to identity, spacing, colour and typography topics where present. The Province defaults reproduce the earlier nine-topic handbook/standards selection and four-topic essential selection.

The complete manual catalog is referenced directly from `manuals/bc`: 108 Province pages in five books and 48 Hydro pages. No second copy of these SVG pages is embedded in a template pack. The earlier verified General Manual scope remains 19 pages. Expanding selection to the other books means those reconstructed pages are available as editable-fragment page masters; it does not mean all their dimensions have been converted into connected engineering constraints. The connected manual views have their own explicit coverage records.

The saved example recipes are in `examples/guide-templates`. `hydro-layout-northwind.json` is the recovered cross-brand reuse proof: three Hydro layout sections mapped to actual Northwind logo arrangements, fonts and stationery assets, with revised wording. The engine refuses unmapped brand-specific artwork and unreviewed historical copy when applying a layout to another brand.

## Adaptive generation

```js
import { buildGuidePublication, guideRecipe, parseGuideRecipe } from 'brandkit/guide-templates'
import { guidePublicationFile } from 'brandkit/guide-export'

const settings = { template: 'standards', paper: 'a4', sections: ['guide-01', 'guide-05'] }
const publication = buildGuidePublication(ctx, settings)
const recipe = guideRecipe(ctx.brand, settings)
const restored = parseGuideRecipe(ctx.brand, JSON.stringify(recipe))
const word = await guidePublicationFile(ctx, publication, 'docx', { png })
```

`png(svg, widthPixels)` returns PNG bytes. `ctx` is the normal `{ brand, fonts }` renderer context. Supported formats are `docx`, `pptx`, `html`, and `pdf`. The return is a `Uint8Array`, or a string for HTML. Browser PDF uses the existing layout worker; Node callers may pass `layout: (docx, options) => layoutPdf(docx, { ctx, title: options.title })` from `brandkit/documents/node`.

`guidePublicationWithArtwork` exposes the native publication with embedded specimen figures for hosts that already use the publication renderer. It regenerates those figures from actual guide logo, symbol, swatch and nested-asset elements. It does not modify the saved source model. Native PowerPoint content is paginated into text/table slides and separate specimen slides. PowerPoint faces use the brand's declared Office mapping; users need the named fonts for local edits.

New recipes record both section IDs and titles. Import rejects a different brand or renamed/reordered topics. Legacy v1 recipes without a topic catalog are accepted and their selected IDs or exact titles are validated against the loaded guide; that older format cannot prove whether a topic moved after the recipe was saved.

## Authored layout bindings

```js
import { authoredGuideTemplate, renderGuideTemplate, guideTemplateChoices } from 'brandkit/guide-templates'

const master = authoredGuideTemplate('bc-hydro-1983')
const availableLogos = guideTemplateChoices(ctx.brand, 'logo')
const result = renderGuideTemplate(ctx, master, {
  sections: ['guide-01'], sheets: [],
  values: { /* explicit field IDs and values */ }
})
if (!result.valid) console.log(result.issues)
```

`createGuideTemplate(brand)` captures the current brand's own guide; `authoredGuideTemplate` selects a recovered source layout. `parseGuideTemplate` accepts their saved v1 JSON. The render result contains `pages`, `fields`, `sections`, `sheets`, `guide`, `brand`, `issues`, `valid`, and versioned `settings`. The active brand is copied, so previewing a template cannot change the host's brand state.

Text is escaped, asset choices resolve to real brand objects, and rendered SVG is checked before preview. Selecting a subset preserves the original authored page folios. Binding text to a different brand is a copy-review task: historical minimum sizes and usage rules are not silently approved for the target brand.

## Exact manual capture and export

```js
import { captureManualTemplate, renderManualTemplate, loadManualTemplateFonts } from 'brandkit/manual-templates'
import { guideSnapshotFiles } from 'brandkit/guide-export'

const master = captureManualTemplate(sourceSvg, { book: 'general', id: 'G01', label: 'General Manual cover' })
const values = { manualLine1: 'Brand', edition: 'Reference 1977' }
const preview = renderManualTemplate(master, { values })
const fontProvider = await loadManualTemplateFonts({ book: 'general', page: 'G01', read })
const page = renderManualTemplate(master, { values, fontProvider, outline: true })
const files = await guideSnapshotFiles([page], 'docx', { png, title: 'Reviewed manual' })
```

`read(relativePath)` returns manual asset bytes relative to the same page base the manual library uses. It loads `template-fonts/index.json` and the needed decoded source font files. The Brandkit Vite plugin serves these with the existing manual folder.

Legacy per-page `values` are validated and used when no explicit values object is passed to the renderer. Passing `{ values: {} }` resets to the source. Older General masters identify their source with `manual`, `file` and `page` instead of a book ID. `resolveManualTemplateSource(master, { read })` matches the actual SVG fingerprint against the trusted repository index and returns `{ book, page, sourceFingerprint, sourceSha256 }`, or `null`. Supplying `template: master` to `loadManualTemplateFonts` performs that lookup automatically when `book` is absent; it does not guess a font set from the displayed title.

A default render returns the original SVG string byte-for-byte. Text edits keep the existing baseline, font attributes, transforms and any `textLength` constraint. They do not reflow paragraphs. The General cover's `manualLine1` and `edition` edits are tested against exactly those two text-node replacements; all other bytes stay unchanged. Other fragments have stable indexed slots. Cover logo slots only affect the selected cover group; they do not imply that every historical illustration is linked to that logo.

`manualTemplateOverlay(source, candidate, { mode: 'overlay', opacity: 0.5 })` registers both pages to one viewBox. `mode: 'difference'` uses a difference blend. These compare the reconstruction to its edited master. They do not establish an exact match to the original printed manual or scans.

Exact exports accept pages in physical points. Word keeps a section per source size. PowerPoint supports one slide size per file, so mixed-size selections produce several decks plus a page-order manifest. It never silently stretches a source page to a common size. SVG downloads can keep source text; other exact exports require source font outlines to prevent missing or substituted text.

## Fonts, provenance and checks

`scripts/build-manual-template-fonts.py` decodes the font subsets already embedded in all 156 SVG pages. It needs Python with `fontTools[woff]` and Brotli. It writes 302 deduplicated SFNT font files and a source-hash index; it does not change the source SVGs. Existing font notices remain in `pages/font-licences`. Loading each page's subset first, followed by same-face coverage from other pages, allows new wording without changing the family. A glyph absent from that coverage stops the export with a specific error.

Some Hydro dimension fractions request italic Symbols while the embedded Symbols face is regular. Outlining makes that CSS fallback explicit with a 14-degree oblique. Browser antialiasing and synthetic-style rendering can differ; raw-source preservation and source-text geometry are separate from pixel-identical rasterization. These manuals remain reconstructions set with the documented open-font stand-ins.

Manual glyphs are serialized directly from finite scaled path commands. This avoids an `opentype.js` optimized-serialization edge case that emitted `NaN` from a valid bold glyph at a fractional horizontal position on the General cover. Non-finite path, coordinate or transform values now stop the preview/export instead of silently clipping a name or dropping a text line.

The focused regression suite is `node --test test/guide-templates.test.js`. It covers recovered selections, recipe topic identity, unchanged authored geometry, cross-brand real-element mappings, immutability, all 156 page/font source hashes, exact two-field manual editing, fractional glyph coverage, unsafe import rejection, native Office words/tables/specimens, SVG+PNG Office fallbacks, and physical page/deck sizes.
