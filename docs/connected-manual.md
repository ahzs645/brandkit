# Connected manual diagrams

The BC Hydro source inspection connects four manual diagrams to the brand elements they describe. The shared engine generates both artwork and annotations. The same model drives the application inspector and the portable HTML proof.

## Audited scope

| Diagram | Original PDF | Printed page | Application model |
| --- | --- | --- | --- |
| Signature anatomy | H02 | 1 | Standard signature and its actual glyph and symbol bounds |
| Letterhead | H16 | 15 | `letterhead-standard` |
| Envelope | H16 | 15 | `envelope-standard` |
| Business card | H16 | 15 | `card-standard` |

The original source is the supplied 48-page **BC Hydro Graphic Standards Manual, 1983**. Its SHA-256 is `ca5e1bc22d8908d69b7f56e75ff84bbfbe7e7e2a4f45260d44bc7372ff775b18`. Source crops and measured evidence are under `manuals/bc/pages/connected/hydro/`. The PDF contains scanned visible artwork and an invisible OCR layer. OCR font names are not evidence for the printed face.

## The data connection

`connectedManualDiagram({ brand, fonts }, diagramId, options)` returns the SVG, application template and inspectable model. It requires the supplied brand fonts to be loaded. It does not use independent dimension strings as measurements.

```js
import { connectedManualDiagram } from 'brandkit'

const card = connectedManualDiagram({ brand, fonts }, 'card', {
  logoWidthPt: 126,
  nameSizePt: 14,
  values: { name: 'Alex Morgan' }
})

// The width is 1.75 inches; the required source width remains 1.5 inches.
// The rendered measurement, its endpoints, and the inspector use this same result.
const width = card.model.measurements.find(m => m.id === 'signature-width')
console.log(width.value, width.required.value, width.status)
```

The model exposes actual elements, bounds, text metrics, alignment bindings, annotations, unrounded measurements, requirements, source references and available controls. SVG groups carry `data-element-id`, `data-annotation-id` and `data-target-ids`. Selecting a rule in the inspector highlights its real target objects.

Text alignment is derived from the current signature geometry. The address and return statement follow the logotype anchor. Card name and details follow a separately recorded optical inset from the B ink. The telephone ends at the symbol's left edge and shares the last address baseline. Empty text removes dependent measurements. Nominal font size, visible ink height, cap height and baseline are separate values.

The lower-level `resolveGuideMeasurement` and `layoutGuides` APIs accept `measurement` and `constraint` properties on dimensions, metric callouts and alignments. The sources must declare a coordinate `unit`. An explicit `modelScale` describes reduced reproduction without changing physical measurements. Existing literal guides remain unchanged unless they opt into calculated labels.

## Exact source and measured templates

Two source letterhead witness spans conflict with their printed production dimensions. The scan's 4-inch span measures approximately 273.25 points, whereas 4 inches equals 288 points. Its 1-inch span measures approximately 60.75 points, whereas 1 inch equals 72 points. The live template follows the printed physical requirements. The original scan remains available as its own view. The overlay uses a fixed, declared page translation and uniform scale; it never fits individual objects after an edit.

The stationery reconstruction previously applied unequal horizontal and vertical scales to its signatures. The resulting circle was approximately 19.5635 by 17.1035 points. Uniform scaling restores it to approximately 19.3833 by 19.3833 points, close to the scan's approximately 19.5-point circle. The previous card telephone and address baselines differed by 6 points; the connected model places both on the same baseline.

Remaining differences are visible and documented. TeX Gyre Termes is the supplied substitute face. It is not a recovered original Times font. Source raster measurements carry approximately half a point of uncertainty. Some text widths, ink heights and absolute placements differ. The full No. 10 envelope size is an adopted format because the source shows only the left portion. Blind embossing is process metadata; a black diagram is not a black-ink production specification.

These findings do not certify the other 46 reconstructed manual pages or every other brand.

## Full page composition

`composeConnectedManualPage(ctx, 'H02' | 'H16', sourceSvg, optionsByDiagram)` replaces the specifically audited diagram objects in the previous reconstructed vector page. It preserves the other objects and embeds provenance. It rejects unknown page structures. The surrounding prose and artwork retain the previous reconstruction's fidelity; they are not newly certified against the scan.

## Portable proof

```sh
node scripts/build-connected-manual-proof.mjs \
  --brand /absolute/path/to/bc-hydro-1983 \
  --sources /absolute/path/to/source-assets.json \
  --out /absolute/path/to/BC_Hydro_Connected_Manual.html
```

The source-assets JSON is keyed by `anatomy`, `letterhead`, `envelope`, and `card`. Each entry supplies `src`, optional `beforeSrc`, a PDF-coordinate crop `[left, top, right, bottom]`, and a source label. Images can be local paths or data URLs.

The builder embeds the brand, fonts, source images, React inspector and engine in one offline file. It also exports SVGs, measured models and replayable option JSON. It verifies that default settings reproduce the original generated SVGs. Coupled controls persist one controlling value to avoid forward/inverse rounding drift.

Settings use `brandkit.connected-manual@1`. The inspector can save and reload them. PDF and SVG exports are snapshots of the current generated model. Their annotations do not recalculate independently inside a PDF or an Office application; the saved model is the editable source.

## Extending to another brand or page

Map the brand's actual signature parts, text roles and application templates first. Declare the page's physical constraints and presentation routes separately. Make optional rules depend on available target elements. Retain source provenance and identify inferred dimensions. Then verify changes to width, placement, content and typography before accepting the template.

A brand without measurable signature anchors or the required application template fails explicitly. It does not silently substitute Hydro's artwork. The generic measurement engine is reusable; the four audited page definitions are specifically the Hydro manual's definitions.

## Province of British Columbia applications

The Province adapter connects **all 113 applications in the supplied `bc-province-1977` pack**: 38 physical stationery, publication, advertising, uniform, vehicle and sign layouts; 73 illustrated applications; and two explorations. It renders the selected existing template, including its source citations, instead of using renamed Hydro diagrams. This scope is distinct from the 108 reconstructed Province manual pages and the recovered guide-page templates; see [Province source coverage](province-source-audit.md).

Use the shared registry for either brand:

```js
import {
  connectedDiagramChoices,
  renderConnectedDiagram,
  connectedOptionsFrom,
  readConnectedSettings
} from 'brandkit/connected-manual/engine'

const choices = connectedDiagramChoices(brand)
const card = renderConnectedDiagram({ brand, fonts }, 'gu-card', {
  elementOverrides: { name: { sizePt: 10 } },
  values: { name: 'Alex Morgan' }
})
```

Province diagrams keep each template's coordinate system. Physical layouts use **millimetres**; illustrations and explorations use **drawing pixels**. Geometric controls, bounds and overflow distances identify those units. `sizePt`, `leadingPt` and signature `points` controls explicitly use points. Width/height limits on fitted signatures and illustrations preserve the existing renderer's aspect-ratio fitting. A pixel illustration does not establish fabrication dimensions.

Visible SVG objects carry `data-element-id`; their measured rules carry `data-annotation-id` and `data-target-ids`. Symbol paths, signature lettering and illustration branding zones remain actual visible targets. Font metrics come from loaded font outlines; nested signature metrics capture the same font calls and transforms that draw the lettering. Logical placement boxes and actual ink bounds remain distinct. Paragraph checks report content that `maxLines` would omit, and containment checks report ink outside the trim. Empty application text removes its dependent measurements. Illustration fields follow the existing renderer's different empty-input behavior: they restore each zone's authored defaults.

The returned `referenceSvg`, `referenceViewBox`, `referenceLabel` and fixed `sourcePlacement` compare current edits with the **unchanged authored application reconstruction**. They are not original scans. `model.source.referenceKind` is `reconstructed-template`; every application retains its manual-page references. Checks identify their evidence in `measurement.provenance` and `requirementKind`:

- **`template-baseline`** checks compare with authored defaults and label deviations “template baseline.”
- **`manual-transcription`** checks use explicit statements already recorded in the supplied pack, such as the 29 mm letterhead rule, the card's 9/7 point sizes and the vehicle's 5-inch symbol. Labels identify these as transcriptions, and `independentlyVerifiedAgainstOriginalScan` remains `false`.

Ambiguous grid numbers and positions measured from undimensioned drawings are not promoted into newly verified historical requirements. Substitute fonts and the unreconstructed historical reverse symbol remain documented limitations.

`connectedOptionsFrom(model)` produces replayable settings; `readConnectedSettings(ctx, data)` validates imported values against the selected brand and diagram's actual controls. Fixed signature fields and unused illustration fields are excluded. Saving defaults preserves distinct illustration-zone text instead of replacing it with a generic brand placeholder.

Focused checks run without downloading historical brand packs:

```sh
node --test test/connected-province.test.js test/connected-manual-registry.test.js
```

They cover actual geometry and type changes, source/baseline labels, visible targets, empty and truncated text, native units, SVG curve parsing, settings round trips and rejected unknown controls. A separate integration run against the supplied Province pack checked all 113 default models, every visible measurement target, all 305 exposed text controls and unchanged source data. The baseline retained identical visible shape attributes and nested transforms to each native application. That vector comparison does not claim original-scan fidelity or identical rasterization in every renderer.
