# Province of BC guide coverage and source evidence

The Province work has three distinct inputs: the published manual reconstructions, the authored nine-page Brandkit guide, and the 113 application templates in the 1977 brand pack. Their relationships are recorded in [`manuals/bc/province-coverage.json`](../manuals/bc/province-coverage.json). The manifest inventories every reconstructed Province manual page, hashes its SVG, and maps every application and authored guide page to its cited manual pages.

The available originals for this review are the published **reconstructed SVGs**. No original Province manual PDF was recovered for a new archival comparison. An unchanged reconstruction can be exported exactly while still retaining a difference from the historical printing. The interface and reports must preserve that distinction.

## Coverage

| Book | Available reconstructed pages | Role |
| --- | ---: | --- |
| General Manual, 1977 | 19 | General identity rules, stationery, publications, vehicles and signs; the recovered exact template covers all 19 pages. |
| Reproduction Manual | 36 | Letterforms, signatures, stationery dimensions, reproduction sheets and colour specifications. |
| Sign Manual | 27 | Grid, signature formats, sign specimens, construction and materials. |
| Vehicle Manual, 1977 | 19 | Signatures, numerals, striping, placement and installation. |
| 1982 Policy Companion | 7 | Later policy reference; not declared among the four manual books of the 1977 brand pack. |
| **Total** | **108** | BC Hydro's separate 48-page manual is outside this Province inventory. |

All **113 application templates** carry manual page references: **235 references to 52 distinct pages**. The authored guide contributes nine pages and 29 source references. A page reference identifies the material used by the pack author; it does not certify exact historical reproduction. A linked diagram's measurements must identify whether they are calculated from current artwork, transcribed from a printed rule, or measured from an undimensioned drawing.

The manifest also records 73 pre-existing Province illustration revision records: 24 associated with General Manual pages, 20 with Sign Manual pages and 29 with Vehicle Manual pages. These records contain prior source identities and selected PDF page numbers. This audit inventories that evidence without repeating or recertifying its earlier visual review.

## What was checked again

The 19 `sourceSvg` payloads in the recovered `BC_1977_Exact_Guide_Templates.zip` General Manual template are byte-identical to the current `manuals/bc/pages/general/*.svg` files. SHA-256 was recomputed for both sides. The recovered template is therefore still tied to the current reconstruction, including the different G02 and G19 page boxes. The manifest also checks that every page referenced by all 113 applications and all nine authored guide pages exists in the current catalogue.

The recovered earlier overlay report compares the native published reconstruction SVG to an outlined export of the same template. It records 1, 5, 13, 14 and 12 changed pixels for G01, G06, G07, G08 and G12 respectively, at 1548 × 1206 pixels, using a maximum RGB-channel difference greater than 8/255. Those values are preserved as **prior evidence**, not presented as a new render run. They do not compare against an original scan. Office rendering has different rasterization and is not covered by a claim of pixel identity.

## Original-source availability

| Book | Identity recorded by earlier illustration work | Status in this review |
| --- | --- | --- |
| General | `Visual Identity Program General Manual.pdf`; SHA-256 `70aacdc433e2b27e71b99699663d92d4798d52e3783eb15ead84f1567f9b247b` | Original PDF bytes unavailable; identity inherited from revision records. |
| Sign | `sign_manual.pdf`; SHA-256 `3473aa4a0dad5542cb42c6ad1508e9253342db7ac0fd3cb63051044618816a4e` | Original PDF bytes unavailable; identity inherited from revision records. |
| Vehicle | `vehicle_manual.pdf`; SHA-256 `aa5c43656e9911ea85b444ce237f543c4af107044c3b21d863632d88be53c802` | Original PDF bytes unavailable; identity inherited from revision records. |
| Reproduction | No original-file identity recovered from the inspected pack and repository. | Original PDF unavailable. |
| 1982 Policy Companion | No original-file identity recovered from the inspected pack and repository. | Original PDF unavailable. |

[`scripts/import_visual_guides.py`](../scripts/import_visual_guides.py) explains the source boundary: it imports ManualKit's native SVG reconstructions, excludes the original scans/PDFs, and removes editor metadata except `data-role`. It replaces source photographs or signatures on D82-01, D82-03, D82-04 and D82-05 with labelled placeholders. No page in this manifest contains an embedded `<image>` element.

When original PDFs become available, first verify their hashes, page numbering and media boxes. Keep each original rendering separate from its reconstructed page; register them using documented scale/rotation/crop transforms; then report differences and unverified regions. Matching a recovered template to a reconstruction is a separate check and cannot replace that comparison.

## Useful rule and application links

These are transcriptions already declared in the supplied brand pack. They have been checked against the pack's descriptions and citations, **not independently checked against an original scan in this review**. The manifest retains the full statements.

| Application | Cited manual pages | Declared rule or limitation |
| --- | --- | --- |
| General Use letterhead | R08, printed 7; R03, printed 2; G12, printed 10 | Horizontal grid 9 / 18 / 9 / 55 / 55 / 70 mm; type hang 9 mm from the top; rule at 29 mm. |
| General Use envelope | R08; R03; G12 | Grid 8 / 15 / 8 / 34 / 34 mm; type hang 8 mm; rule at 24 mm. |
| General Use card | R08; R03; G12 | Grid 4 / 12 / 4 / 30 / 39 mm; 9 point above the rule, 7 point below; address leading 3 mm. |
| Premier letterhead | R04, printed 3; R03, printed 2 | Centred grid 99 / 18 / 99 mm; symbol 14 mm from the top; address 15 mm from the foot. |
| Vehicle door | V05–V07, printed 3–5; G17, printed 15 | 5-inch symbol, ½-inch logotype, 1-inch ministry name; centred on the door, 2 inches below the upper panel edge. |
| Van-truck side | V12–V13, printed 10–11; V05; G17 | 16-inch provincial signature; 16 inches from the rear edge and 8 inches from the top; 4-inch unit number with 8-inch top/side offsets. |
| Memorandum | G14, printed 12; R14, printed 13 | The pack explicitly says there are no printed dimensions; positions were measured from the drawing. |

Typeface substitutions, uncalibrated screen colour and the unreconstructed historical reverse symbol remain material limits. The pack uses compatible TeX Gyre faces for Helvetica/Courier; Medium and Ultra Light weights are approximated. Its Pantone 462 screen value is not a calibrated swatch. A white positive Provincial Symbol is an approximation of the separate historical reverse artwork. These limits follow the [pack author's source notes](https://github.com/ahzs645/PofBC/blob/d64021f50ff305599c439ca9fabe2cd8e71365c4/brandkit/sources/bc-province-1977/docs/README.md).

## PofBC integration boundary

At PofBC commit `d64021f50ff305599c439ca9fabe2cd8e71365c4`, the `vendor/brandkit` submodule points to `133be66a624cecc8d2e7a336dba795c68d53f8a0`. `src/guides/GuidesView.jsx` renders Brandkit's `ManualLibrary` with the BC books plus PofBC's own park-symbol page. `vite.config.js` uses `manualPages({ pack: 'bc', mount: 'visual-guides' })` to serve/copy reconstructed page assets.

Changing the Brandkit repository alone does not update that host. A companion PofBC change must update the submodule and mount the shared guide builder with its loaded pack/fonts and the host's `visual-guides/` page base. `ManualLibrary` already provides `bookActions(book)` and `pageAside(book, page)` hooks for starting a guide from the selected book or page while preserving the existing manual URLs.

### Evidence inputs

- [Current Province coverage manifest](../manuals/bc/province-coverage.json): checksums, all 108 pages, 113 applications, nine guide-page mappings and inherited source identities.
- [Manual catalogue](../manuals/bc/books.js) and [manual importer](../scripts/import_visual_guides.py): available page geometry, reconstruction notes and media policy.
- [Prior illustration notes](../manuals/bc/illustrations/MANUALKIT-README.md) and each illustration's `revision.json`: earlier provenance and review limits.
- [Supplied 1977 brand pack](https://projects.ahmadjalil.com/builds/configs/brandkit/bc-province-1977.zip): application descriptions, source-page citations and authored guide.
- Recovered `BC_1977_Exact_Guide_Templates.zip`: exact-template payloads and earlier reconstruction-to-template measurements, with package/template hashes in the manifest.
- [PofBC guide host](https://github.com/ahzs645/PofBC/blob/d64021f50ff305599c439ca9fabe2cd8e71365c4/src/guides/GuidesView.jsx) and [Vite configuration](https://github.com/ahzs645/PofBC/blob/d64021f50ff305599c439ca9fabe2cd8e71365c4/vite.config.js): host integration reviewed for the companion change.
