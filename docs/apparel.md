# Clothing

The **Clothing** tab puts a brand's own logos on an imported 3D garment: for now one, a fitted
women's zip hoodie by Elvaerwyn from MakeHuman's official `shirts02` asset pack (CC-BY). Logos
are projected onto the garment's real surface as independent layers on its chest, back and
sleeves, sized in millimetres. **3D** and **2D views** use the same loaded mesh, textures and
artwork; changing to 2D selects an orthographic camera. When WebGL is unavailable, a software 3D
renderer draws the same scene with simpler lighting.

It is laid out like [Devices](devices.md) and [Vehicles](vehicles.md): the stage with **Open…**,
**Save mockup** and **Export PNG** above it, the projection and Undo/Redo under them, the camera
views over the stage, and the **Product**, **Configure**, **Artwork** and **Review** tasks
beside it.

- [What it can do](#what-it-can-do)
- [How it fits together](#how-it-fits-together)
- [Using the tab](#using-the-tab)
- [Giving a brand its own clothing designs](#giving-a-brand-its-own-clothing-designs)
- [Adding a garment to brandkit](#adding-a-garment-to-brandkit)
- [How it works inside](#how-it-works-inside)
- [Limits, and what could come next](#limits-and-what-could-come-next)
- [Files](#files)

## What it can do

| Feature | Behaviour |
| --- | --- |
| **Garment library** | The same catalogue as the vehicles (search, category, favourites, recently used first) with a render of each garment. One garment today: the fitted zip hoodie, hood down, zip closed. |
| **Colour and fit** | Six stock blank colours plus the brand's own, or any colour. Five preview sizes (S to XXL) scale the one reference mesh; artwork keeps its size in millimetres. |
| **Artwork layers** | Up to 24 independently named layers, each with its own logo, area, method, width, offsets, rotation, visibility and lock. Add, duplicate, reorder and remove. |
| **Decoration areas** | Left and right chest (clear of the zip), back (below the hood), left and right outer sleeve. A layer too large for its area is reported as unplaced until it is resized or moved. |
| **Methods** | Screen print and DTF/DTG as flat ink; embroidery with a light relief cue; patch with a backing and edge. Appearance previews, not production files. |
| **Brand designs** | A brand's own designs in `apparel.designs` are listed under **Brand designs**; a new draft opens on the first. |
| **Backdrop** | Studio, Dark, Brand (tinted from the primary colour) or Outdoor: the same backdrops as Vehicles, drawn the same way on the stage, in the software renderer and in every export. |
| **Views** | **3D** (perspective, orbit) or **2D views** (parallel front, back, left and right sleeve) of the same mesh. |
| **Keeping work** | A draft in the browser per brand, undo/redo, named projects in the browser with revision checks (shared with Vehicles), **Save mockup** and **Open…** as JSON. |
| **Exports** | **Export PNG** of the current camera; **Export review sheet**: front and back renders of the model with each layer's size and method, as an SVG. |

## How it fits together

The same three things as [Vehicles](vehicles.md) and [Devices](devices.md):

| Owner | Data and responsibility |
| --- | --- |
| Brandkit | The garments: geometry, textures, decoration areas, sizes, the renderer and the editor |
| A brand | Its logos and colours, and optionally its own designs (`apparel.designs`) |
| A mockup | The garment, colour, size, layers and their placements: the draft, a saved project, a JSON file, an exported PNG or review sheet |

A garment is added once to brandkit and is available to every brand. A brand pack never carries
a copy of the 3D model.

## Using the tab

1. **Product:** choose a garment from the library, or start from one of the brand's designs.
2. **Configure:** set the preview size, the garment colour and the backdrop.
3. **Artwork:** select a layer or **+ Add layer**; choose its artwork, area and method, and set its
   width, offsets and rotation. **Lock** a layer to keep it from changing; hide it with ◉.
4. **Review:** save the design as a named project, reopen an alternative, or **Export review
   sheet**. **Update saved** replaces the selected revision; **Save as new** keeps a separate one.
5. **Portable files:** **Save mockup** downloads the project as JSON and **Open…** imports one;
   **Export PNG** captures the current camera. These stay above the stage on every task.

## Giving a brand its own clothing designs

A design is a few lines of `brand.json`; it needs no files, because it places the brand's own
logos. The full format is in [brand-schema.md → Clothing](brand-schema.md#clothing).

```json
"apparel": {
  "designs": [{
    "id": "staff-hoodie",
    "label": "Staff hoodie",
    "description": "Embroidered symbol on the chest, the full logo across the back.",
    "product": "zip-hoodie",
    "colour": "primary",
    "size": "M",
    "backdrop": "studio",
    "layers": [
      { "name": "Chest", "logo": "symbol/white", "area": "left-chest", "method": "embroidery", "width": 70 },
      { "name": "Back", "area": "back", "width": 240, "y": -20 }
    ]
  }]
}
```

1. **Pick the logos.** A layer's `logo` is an id as the tab's **Brand artwork** list gives it.
   Leave it out to use the brand's first logo; an id the brand no longer has falls back the same
   way.
2. **Place them in the tab.** Start with a width, open the brand, adjust the layer, and copy the
   numbers from **Artwork width**, **Horizontal offset** and **Vertical offset** back into the
   design (`width`, `x`, `y`).
3. **Check:** `brandkit check` reports an unknown garment, area, size or method, a colour the
   brand does not have, or a width outside 10 to 600 mm.

## Adding a garment to brandkit

A garment is an authored third-party mesh with a licence that allows it to ship inside brandkit
(CC0, or CC-BY with its credit kept), never a garment shape drawn for brandkit. To add one:

1. Keep the original download and its licence record under `assets/apparel/<id>/`, and its GLB
   in `public/models/apparel/` with a `NOTICES.md` entry (title, creator, source, licence,
   SHA-256).
2. Convert it reproducibly (as `scripts/convert-apparel-asset.py` does for the hoodie): units to
   metres, centred at the hem, original UVs and maps kept.
3. Add it to `APPAREL_PRODUCTS` with its label, category, creator and thumbnail, and give it
   decoration areas measured on the mesh. Test decal coverage of every area at every size, as
   `test/apparel.test.js` does for the hoodie.

Candidates found while writing this guide, with licences read on each source page:

| Garment | Source | Licence |
| --- | --- | --- |
| Polo, crude t-shirts (male, female), tucked t-shirt, fisherman sweater | MakeHuman **Shirts 01** asset pack | CC0 |
| Work suit (top and trousers in one mesh) | MakeHuman system assets | CC0 |
| Baseball cap (separate twill and stitching materials), tote bag (separate canvas) | Innerscene 3D parts library | CC0 |
| Apron (on a chef figure), hi-vis vest (on a worker figure) | Innerscene 3D parts library | CC0 |
| Work jacket, coveralls, beanies, patrol cap, logo t-shirt | MakeHuman Suits 03, Hats 03, Shirts 03 | CC-BY (credit, as for the hoodie) |

Research datasets (DeepFashion3D, BEDLAM, CLOTH3D) and store assets (Marvelous Designer,
TurboSquid, CGTrader) do not allow redistribution and cannot be used.

## How it works inside

### Asset and provenance

The original `ladieshoodiedown1.obj` contains 9,935 vertices and 9,787 quads. Its GLB contains 19,574 triangles, 13,280 exported vertices (UV seam splits), the original texture coordinates, and embedded original 1,024-pixel diffuse and normal maps. The complete 1,045,176-byte GLB lives at `public/models/apparel/elvaerwyn-zip-hoodie.glb`.

The creator is Elvaerwyn. The original `.mhclo` and official pack specify **CC-BY** without a version; Brandkit preserves that exact designation. See [the official asset catalog](https://static.makehumancommunity.org/assets/assetpacks/shirts02.html), the original metadata/source files in `assets/apparel/elvaerwyn-zip-hoodie/`, and `public/models/apparel/NOTICES.md`. The catalog card uses the creator's actual thumbnail, and the stage footer credits the model as the Vehicles footer does.

Run `blender --background --python scripts/convert-apparel-asset.py` to reproduce the conversion from the tracked source. It imports the original OBJ, converts its decimetre units to metres, centres it at the hem, smooths normals, and exports GLB. There is no new garment geometry. At runtime the dark-blue source diffuse map is desaturated and exposed to make a tintable colour preview; its original textile detail is retained. The original maps remain unchanged in the source GLB and tracked source folder.

### One scene for 3D and 2D

`apparel-garment.js` loads the real GLB through Three.js `GLTFLoader`. `apparel-studio.js` owns a single scene containing that garment and the visible artwork meshes.

The **3D** preview uses a perspective camera and OrbitControls. **2D views** use an orthographic camera looking at the exact same mesh, textures, layer visibility and physical placements. There is no separate drawn sweatshirt silhouette, photograph substitute or SVG garment fallback.

When WebGL cannot initialize, `model-preview.js` rasterizes that same Three scene to Canvas2D. It preserves geometry, depth, UV textures and projected decals and supports orbit/view changes. Its lighting is approximate; PBR environment reflections, texture normal/bump effects and cast shadows are not reproduced. Both modes render on demand, cap interactive work, and dispose geometry, materials, textures, controls and resize observers when the view closes.

### Original artwork and physical placement

The artwork selector uses `vehicleLogos(brand, fonts)`, so it receives the open brand's original approved logo variants and lockups. The logo is rasterized without changing its proportions, then `DecalGeometry` clips its projection against the imported garment triangles. No floating rectangular logo plane substitutes for the fabric.

Each layer stores an original artwork reference, name, width in millimetres, aspect ratio, offsets, rotation, decoration method, visibility and lock state. Rotated artwork and patch backing are constrained to their preview regions. Logo projection uses an outward-facing basis, so back and sleeve lettering reads correctly from outside the garment.

The five preview sizes scale the one reference mesh: S 0.96, M 1.00, L 1.04, XL 1.08 and XXL 1.12. They are visual scales, not supplier grading. The M reference model is 625.16 mm high including its hood. Changing the mesh scale preserves each artwork's millimetre dimensions and offsets.

### Persistence and recovery

`brandkit-apparel-mockup/2` includes asset ID `elvaerwyn-zip-hoodie-2018-v1`, asset version 1 and placement version 2, and optionally the `design` it was started from. Strict JSON validation rejects unsupported assets, unknown artwork references, duplicate layer IDs and invalid numeric values.

The retired v1 procedural garments are not silently remapped onto this different shape. `readMockupDraft` preserves their exact original JSON in a verified browser recovery copy, or disables draft overwrites if that copy cannot be stored. Clothing then offers **Download recovered draft** above the stage. Saved named records remain in IndexedDB, and their per-record **JSON ↓** button downloads the original project even if the current editor cannot open its old asset version.

Named project storage is shared with Vehicles. Saves are explicit and revision-checked. The Review panel remains mounted while other tasks are shown, preserving the revision binding; opening a JSON file or applying a brand design detaches that binding. Browser storage is local to the device; JSON is the portable backup.

The review sheet (`apparel-review-sheet.js`) composes front and back orthographic renders of the same scene with artwork dimensions, methods, creator and asset ID. It requires those real model images and cannot draw a substitute garment.

## Limits, and what could come next

- **One garment.** Only the zip hoodie is qualified. The CC0 and CC-BY candidates above (polo,
  t-shirts, cap, tote, apron, hi-vis vest) each need conversion, measured areas and decal tests.
- **Visual sizes.** S to XXL scale one mesh; they are not a supplier's grading or a measured blank.
- **Appearance previews.** Embroidery and patch are cues; no stitch file, digitization or cut
  pattern is made. The review sheet is an approval aid, not a production specification.
- **Local persistence.** Named projects live in this browser; JSON is the portable handoff.
- **No batch export yet.** Each PNG is one garment, one colour, one camera. Exporting every
  colour and view at once, as mockup generators do, would be a natural next step.

## Files

| File | What it is |
| --- | --- |
| [`src/app/views/Clothing.jsx`](../src/app/views/Clothing.jsx) | The tab: controls, brand designs, history, exports |
| [`src/mockups/apparel-studio.js`](../src/mockups/apparel-studio.js) | The shared scene, perspective/orthographic cameras, decals and export |
| [`src/mockups/apparel-garment.js`](../src/mockups/apparel-garment.js) | Loading, tinting and projecting onto the imported garment |
| [`src/mockups/apparel-layout.js`](../src/mockups/apparel-layout.js) | Garments, sizes, areas, methods, placement math and mockup validation |
| [`src/mockups/apparel-design.js`](../src/mockups/apparel-design.js) | Brand designs: checks (run by `validateBrand`) and design → mockup |
| [`src/mockups/apparel-review-sheet.js`](../src/mockups/apparel-review-sheet.js) | Front and back renders with layer sizes in an SVG sheet |
| [`src/mockups/ModelCatalog.jsx`](../src/mockups/ModelCatalog.jsx) | The library shared with Vehicles |
| [`src/mockups/StudioChrome.jsx`](../src/mockups/StudioChrome.jsx), [`mockup-studio.css`](../src/mockups/mockup-studio.css) | Task tabs, swatches and the stage frame shared by Devices, Vehicles and Clothing |
| [`src/mockups/MockupProjects.jsx`](../src/mockups/MockupProjects.jsx) | Named-project library shared with Vehicles |
| [`public/models/apparel/`](../public/models/apparel/) | The garment GLB, its thumbnail and `NOTICES.md` |
| [`assets/apparel/elvaerwyn-zip-hoodie/`](../assets/apparel/elvaerwyn-zip-hoodie/) | The original OBJ and MakeHuman metadata |
| [`scripts/convert-apparel-asset.py`](../scripts/convert-apparel-asset.py) | Reproducible OBJ → GLB conversion |
| [`test/apparel.test.js`](../test/apparel.test.js) | Source preservation, credits, schema round trips, decal coverage at every size, 3D and 2D renders |
| [`test/apparel-design.test.js`](../test/apparel-design.test.js) | Brand design checks and design → mockup |
| [`test/browser/apparel.check.mjs`](../test/browser/apparel.check.mjs) | Built-app interaction: layers, locking, sizes, named projects, recovery, JSON/PNG/review exports, 2D views |
