# Clothing

The **Clothing** tab projects a brand’s logos onto three imported MakeHuman garments.
[Compare four worked examples](examples.md) or open **Product** to try them in Northwind.
Each layer has its own dimensions in millimetres, position and decoration method.

| Garment | Available areas | Example to inspect |
| --- | --- | --- |
| Fitted zip hoodie | Left and right chest clear of the zip, back below the hood, both outer sleeves | **Field service** uses a 92 mm chest logo. **Site crew** combines a back print and a chest patch. |
| Polo shirt | Left and right chest, upper back, both outer sleeves | **Client visits** pairs an 82 mm embroidered logo with a 36 mm sleeve patch. |
| Crew-neck T-shirt | The five polo areas plus centre front | **Event team** uses a 235 mm central print and a 105 mm back badge. |

**3D** and **2D views** use the same loaded mesh, textures and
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
| **Garment library** | Expand **Product → Garment library** to see all three models, most recently used first. Choose the zip hoodie, polo or crew-neck T-shirt. |
| **Colour and fit** | Six stock blank colours plus the brand's own, or any colour. Five preview sizes (S to XXL) scale the selected mesh; artwork keeps its size in millimetres. |
| **Artwork layers** | Up to 24 independently named layers, each with its own logo, area, method, width, offsets, rotation, visibility and lock. Add, duplicate, reorder and remove. |
| **Decoration areas** | Changing garment preserves layer dimensions. Unavailable or oversized layers remain in the project as **unplaced**. Return to the previous product or move or resize the layer. |
| **Methods** | Screen print and DTF/DTG as flat ink; embroidery with a light relief cue; patch with a backing and edge. Appearance previews, not production files. |
| **Brand designs** | A brand's own designs in `apparel.designs` are listed under **Brand designs**; a new draft opens on the first. |
| **Background** | Under **Configure**, choose Studio, Dark, Brand, Outdoor, Transparent or Custom. Enter a hex colour or use the colour picker. The preview and PNG share the same background. Transparent areas show a checkerboard in the editor. |
| **Views** | **3D** (perspective, orbit) or **2D views** (parallel front, back, left and right sleeve) of the same mesh. |
| **Vector** | The same garment as a flat drawing: its outline, folds and seams traced from the mesh and its texture, with artwork as vector groups, two pixels to the millimetre. Move, resize or turn artwork on it and the model follows. Draw new text, shapes and patterns on it too, combine them, or turn a picture of a logo into outlines: see [drawn artwork](vehicles.md#drawn-artwork). **Download SVG** saves one side or all four. See [the vector drawing](vehicles.md#the-vector-drawing). |
| **Keeping work** | A draft in the browser per brand, undo/redo, named projects in the browser with revision checks (shared with Vehicles), **Save mockup** and **Open…** as JSON. |
| **Exports** | **Export PNG** of the current camera; **Export review sheet**: an SVG with front, back and any decorated sleeve views. Each layer lists its dimensions, method and status. For a single decorated sleeve, the fourth panel diagrams placement and any patch border. |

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

1. Record the original archive URL, path, licence and hash or keep the source under
   `assets/apparel/<id>/`. Put the GLB
   in `public/models/apparel/` with a `NOTICES.md` entry (title, creator, source, licence,
   SHA-256).
2. Convert it reproducibly (as `scripts/convert-apparel-asset.py` does for the hoodie): units to
   metres, centred at the hem, original UVs and maps kept.
3. Add it to `APPAREL_PRODUCTS` with its label, category, creator and thumbnail, and give it
   decoration areas measured on the mesh. Test decal coverage of every area at every size, as
   `test/apparel.test.js` does for all three garments.

Candidates found while writing this guide, with licences read on each source page:

| Garment | Source | Licence |
| --- | --- | --- |
| Other T-shirt cuts, tucked T-shirt, fisherman sweater | MakeHuman **Shirts 01** asset pack | CC0 |
| Work suit (top and trousers in one mesh) | MakeHuman system assets | CC0 |
| Baseball cap (separate twill and stitching materials), tote bag (separate canvas) | Innerscene 3D parts library | CC0 |
| Apron (on a chef figure), hi-vis vest (on a worker figure) | Innerscene 3D parts library | CC0 |
| Work jacket, coveralls, beanies, patrol cap, logo t-shirt | MakeHuman Suits 03, Hats 03, Shirts 03 | CC-BY (credit, as for the hoodie) |

Check the individual asset’s redistribution terms before adding any dataset or marketplace model. Permission to make renders alone is insufficient for serving the GLB.

## How it works inside

### Assets and provenance

- The zip hoodie by Elvaerwyn comes from [Shirts 02](https://static.makehumancommunity.org/assets/assetpacks/shirts02.html) (CC-BY). Run `blender -b -P scripts/convert-apparel-asset.py` to convert the tracked source. The GLB includes its diffuse and normal maps.
- Namuhekam’s polo and the MakeHuman T-shirt edited by Elvaerwyn come from [Shirts 01](https://static.makehumancommunity.org/assets/assetpacks/shirts01.html) (CC0). Run `blender -b -P scripts/convert-shirts.py -- /path/to/shirts01_cc0.zip` with the archive in the [source and licence record](../public/models/apparel/NOTICES.md). Both GLBs retain the garment geometry, UVs and a diffuse map.
- Run `node scripts/garment-previews.mjs` to render the three catalogue cards. The stage and review sheet credit the selected asset.

### One scene for 3D and 2D

`apparel-garment.js` loads the real GLB through Three.js `GLTFLoader`. `apparel-studio.js` owns a single scene containing that garment and the visible artwork meshes.

The **3D** preview uses a perspective camera and OrbitControls. **2D views** use an orthographic camera looking at the exact same mesh, textures, layer visibility and physical placements. There is no separate drawn sweatshirt silhouette, photograph substitute or SVG garment fallback.

When WebGL cannot initialize, `model-preview.js` rasterizes that same Three scene to Canvas2D. It preserves geometry, depth, UV textures and projected decals and supports orbit/view changes. Its lighting is approximate; PBR environment reflections, texture normal/bump effects and cast shadows are not reproduced. Both modes render on demand, cap interactive work, and dispose geometry, materials, textures, controls and resize observers when the view closes.

### Original artwork and physical placement

The artwork selector uses `vehicleLogos(brand, fonts)`, so it receives the open brand's original approved logo variants and lockups. The logo is rasterized without changing its proportions, then `DecalGeometry` clips its projection against the imported garment triangles. No floating rectangular logo plane substitutes for the fabric.

Each layer stores an original artwork reference, name, width in millimetres, aspect ratio, offsets, rotation, decoration method, visibility and lock state. Rotated artwork and patch backing are constrained to their preview regions. Logo projection uses an outward-facing basis, so back and sleeve lettering reads correctly from outside the garment.

The five preview sizes scale the selected mesh: S 0.96, M 1.00, L 1.04, XL 1.08 and XXL 1.12. They are visual scales, not supplier grading. At M the hoodie is 625.16 mm high including its hood, the polo 613.8 mm and the T-shirt 526.78 mm. Changing the mesh scale preserves each artwork's millimetre dimensions and offsets.

### Persistence and recovery

`brandkit-apparel-mockup/2` uses the asset ID registered to the chosen product, asset version 1 and placement version 2, and optionally the `design` it was started from. Strict JSON validation rejects unsupported assets, unknown artwork references, duplicate layer IDs and invalid numeric values.

The retired v1 procedural garments are not silently remapped onto this different shape. `readMockupDraft` preserves their exact original JSON in a verified browser recovery copy, or disables draft overwrites if that copy cannot be stored. Clothing then offers **Download recovered draft** above the stage. Saved named records remain in IndexedDB, and their per-record **JSON ↓** button downloads the original project even if the current editor cannot open its old asset version.

Named project storage is shared with Vehicles. Saves are explicit and revision-checked. The Review panel remains mounted while other tasks are shown, preserving the revision binding; opening a JSON file or applying a brand design detaches that binding. Browser storage is local to the device; JSON is the portable backup.

The review sheet (`apparel-review-sheet.js`) composes front, back and decorated sleeve views of the same scene with artwork dimensions, methods, creator and asset ID. It requires those real model images and cannot draw a substitute garment.

## Limits, and what could come next

- **Three garments.** A work jacket, vest or cap needs its own mesh, measured areas and projection tests.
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
| [`src/mockups/apparel-review-sheet.js`](../src/mockups/apparel-review-sheet.js) | Front, back and sleeve renders with layer sizes in an SVG sheet |
| [`src/mockups/apparel-drawing.js`](../src/mockups/apparel-drawing.js) | The garment as flat vector sides, for the shared vector stage |
| [`src/mockups/ModelCatalog.jsx`](../src/mockups/ModelCatalog.jsx) | The library shared with Vehicles |
| [`src/mockups/StudioChrome.jsx`](../src/mockups/StudioChrome.jsx), [`mockup-studio.css`](../src/mockups/mockup-studio.css) | Task tabs, swatches and the stage frame shared by Devices, Vehicles and Clothing |
| [`src/mockups/MockupProjects.jsx`](../src/mockups/MockupProjects.jsx) | Named-project library shared with Vehicles |
| [`public/models/apparel/`](../public/models/apparel/) | The garment GLBs, their thumbnails and `NOTICES.md` |
| [`assets/apparel/elvaerwyn-zip-hoodie/`](../assets/apparel/elvaerwyn-zip-hoodie/) | The original OBJ and MakeHuman metadata |
| [`scripts/convert-apparel-asset.py`](../scripts/convert-apparel-asset.py) | Hoodie conversion |
| [`scripts/convert-shirts.py`](../scripts/convert-shirts.py) | Polo and T-shirt conversion |
| [`test/apparel.test.js`](../test/apparel.test.js) | Source preservation, credits, schema round trips, decal coverage at every size, 3D and 2D renders |
| [`test/apparel-design.test.js`](../test/apparel-design.test.js) | Brand design checks and design → mockup |
| [`test/browser/apparel.check.mjs`](../test/browser/apparel.check.mjs) | Built-app interaction: layers, locking, sizes, named projects, recovery, JSON/PNG/review exports, 2D views |
