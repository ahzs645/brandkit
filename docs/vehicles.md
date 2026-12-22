# Vehicles

The **Vehicle library** offers 20 models. Twelve represent the vehicles and equipment in BC’s 1977 manuals. A long trailer and a rigid box truck remain available for earlier projects. Two Brandkit studies depict a high-roof Sprinter and a Model 3.
The other four are a crew-cab pickup, a hatchback and two SUVs. Their catalogue thumbnails are rendered from the source GLBs. **3D**
and **2D views** use the same loaded meshes, configuration, original artwork and decal
geometry; changing to elevations selects an orthographic camera. When WebGL is unavailable,
a software 3D renderer draws the same scene with simpler lighting.

The pickup supports its original **Open bed** and **Tonneau cover** configurations. Independent
logos, contact details and other artwork can sit on its cab, bed sides, hood and tailgate, over
an optional body wrap. Export the current view as a PNG or create a four-view review sheet with
configuration and layer sizes.

The studies follow [published dimensions and reference drawings](../src/mockups/models/NOTICES.md#brandkit-vehicle-studies).
Treat all models as placement previews.
No Ford F-150, Toyota Tacoma or compatible canopy SKU has been qualified. **Product → Configurable work trucks** offers two additional generic vehicles
for trying canopy sides, racks and service bodies. The [asset intake guide](vehicle-asset-intake.md) describes the additional
evidence needed for a named vehicle and fitted accessory.

- [What it can do](#what-it-can-do)
- [How it fits together](#how-it-fits-together)
- [Using the tab](#using-the-tab)
- [Saving a vehicle guide](#saving-a-vehicle-guide)
- [Reconstructing the trucks and trailer](#reconstructing-the-trucks-and-trailer)
- [From the 3D design to a manual illustration](#from-the-3d-design-to-a-manual-illustration)\n- [Giving a brand its own vehicle designs](#giving-a-brand-its-own-vehicle-designs)
- [Adding a vehicle to brandkit](#adding-a-vehicle-to-brandkit)
- [How it works inside](#how-it-works-inside)
- [Limits, and what could come next](#limits-and-what-could-come-next)
- [Files](#files)

## What it can do

| Feature | Behavior |
| --- | --- |
| **Vehicle library** | Search, category filters, favourites and recently used entries for 20 models. Expand **Product → Vehicle library** to change the vehicle while keeping your layers. Each card uses a render of its source model. |
| **Pickup configuration** | Open bed or the original retractable tonneau. The adapter hides or shows exactly 19 existing source nodes; it does not generate a bed, canopy, rack or alternative body. |
| **Paint** | Body colour with neutral and brand swatches. The imported tonneau retains its original dark cover and metal slats. Generic canopy and service trucks support separate component finishes. |
| **Artwork layers** | Up to 32 independently named layers, each with its own artwork, surface, dimensions, rotation, visibility and lock. Add, duplicate, reorder, remove, centre, fit, and copy to the other side without reversing lettering. |
| **Artwork recovery** | Layers retain their original model, component configuration and placement. Changing vehicle or removing a legacy surface moves affected layers into **Unplaced artwork**. Restoring the same surface restores them; explicit remapping places them on a different surface. Open/tonneau uses the same six painted pickup areas. |
| **Wrap** | **Sides**, **Rear half** or **Full body** coverage, using brand graphics, patterns, brand files or uploads. Scale, offsets and mirroring remain separate from the independent lettering layers. |
| **Brand designs** | Current imported-model liveries can start a new design. Existing `brand.vehicles.liveries` definitions remain compatible, and shared lettering migrates into independently editable layers, one per saved placement. Legacy procedural liveries are excluded from the new-design picker. |
| **Viewpoint** | Drag the [view cube](#choosing-the-viewpoint) on the 3D stage, or press one of its faces, edges or corners. **Configure → Viewpoint** combines a direction, a height and a lens. |
| **Setting** | **Configure → Setting** stands the vehicle in a [photo studio, showroom, road, depot yard or evening scene](#choosing-the-setting) with its own ground and light. |
| **Scene and interaction** | Choose **Configure → Background** for Studio, Dark, Brand, Outdoor, Transparent or a custom hex colour. The checkerboard indicates transparency in PNGs. Choose **3D** for perspective/orbit or **2D views** for parallel left, right, front, rear and above views of the same model, or [**Vector**](#the-vector-drawing) for the flat drawing. Drag artwork, use resize/rotation handles, nudge with arrow keys or enter numbers. |
| **Renderer fallback** | WebGL and the software 3D renderer share the loaded scene, camera, mesh transforms, depth, texture coordinates and decals. The software renderer uses simpler lighting without environment reflections or shadow maps. |
| **Saved projects** | Named projects in the browser, explicit **Save as new** and **Update saved**, revision checks against stale updates, undo/redo, per-brand draft recovery, and portable JSON import/export. |
| **[Vector](#the-vector-drawing)** | The flat drawing of the same mockup, as real vector paths. Move artwork on it and it moves in 3D. Download a five-view sheet or a single transparent illustration with the visible, placed artwork. |\n| **Review exports** | A 2400 × 1500 PNG without editor guides, or an SVG sheet containing four rendered PNGs and layer dimensions. Left, right and rear are always included. For hood or roof artwork the fourth view is from above. Otherwise it shows perspective in 3D or the front in 2D. Required model credit remains in exported renders. |
| **Artwork handling** | SVG, PNG, JPEG and WebP uploads. SVGs are checked for scripts, event handlers and external references before image loading. Brand files must be declared by the open brand. |

Dimensions describe the source model at its declared display length. They help judge proportion
and placement; they do not establish a production cutting template. The imported pickup's six
prepared rectangles are raycast-checked against its original painted meshes, clear of glazing,
door handles and the rear number plate recess.

## How it fits together

| Owner | Data and responsibility |
| --- | --- |
| Brandkit | Vehicle geometry, material roles, catalogue metadata, component configurations, prepared surfaces, renderer and editor |
| A brand | Original logos, approved variants, fonts, colours, patterns and optional livery artwork files |
| A mockup project | Selected vehicle/configuration, asset references, layer collection, placements, wrap, paint and scene settings |

A vehicle is added once to Brandkit and becomes available to every brand. Brand packs contain
artwork and designs, not their own copies of the 3D models. The vehicle editor uses the original
brand artwork; supporting wording can be a separate layer without rebuilding the brand lockup.

Named vehicle and clothing projects share the same transactional storage component, with brand
and product-category isolation. Their geometry and physical placement rules remain specific to
the product adapter.

## Using the tab

1. **Product:** expand the vehicle library, choose a vehicle, or start from one of the brand's
   imported-model liveries. New drafts use the first eligible livery, otherwise the imported
   pickup with an open bed and fleet lettering. Favourites and recently used vehicles help find
   it again. Use **3D** or **2D views** above the stage to choose the projection.
2. **Configure:** choose **Open bed** or **Tonneau cover** for the pickup, then set body paint,
   the viewpoint, any wrap, and a setting or a plain background (the same backgrounds as Clothing). Both cover choices use the same
   source asset; its existing bed floor, walls and tailgate stay in place. Choose **Product → Configurable work trucks** to try canopy sides, racks and separate component paint.
3. **Artwork:** choose a layer or select **Add layer**. Set its source, name, visibility and lock;
   choose its surface and adjust the placement. A layer can use a brand logo, the fleet layout,
   a declared brand file, an upload or no lettering. **Duplicate** creates another independent
   layer. **Move up/down** changes overlap order. Copying to the other side creates readable,
   independently editable artwork there.
4. **Unplaced artwork:** restore the original vehicle/configuration to recover an existing layer
   at its original placement, or choose **New surface → Place on selected surface** to remap it.
   A different surface is reviewed explicitly before changing an existing placement. Locked
   layers cannot be repositioned until unlocked.
5. **Review:** name and save the design, reopen an alternative, or export a
   review sheet. **Update saved** replaces the selected saved revision; **Save as new** keeps a
   separate alternative. A stale update from another tab is rejected, with instructions to
   reopen or save a new project.
6. **Portable files:** **Save mockup** downloads the project; **Open…** imports it. **Export PNG**
   captures the current camera. These toolbar actions are available without leaving the stage.

The saved-project list is local to the browser. Download JSON to move work to another browser or
device. A named project is opened only by an explicit action; it is not automatically reopened
on the next page load in place of the current draft.

## Choosing the viewpoint

The **view cube** on the 3D stage turns with the vehicle and names its sides: **Front**, **Rear**,
**Left**, **Right** and **Above**. Left and right are the vehicle's own, as seen from the driver's
seat.

- **Drag the cube** to orbit. It also works while editing artwork, when dragging the stage moves
  the logo.
- **Press a face** to look at that side at eye level, an upright edge for a corner of the vehicle, or
  the top edges and corners to look from high up. The top face looks straight down.
- **From the keyboard**, Tab to the cube. The left and right arrows go round the vehicle; up and
  down move between eye level, high and above.

**Configure → Viewpoint** sets the same thing in three independent choices:

| Choice | Options |
| --- | --- |
| **Direction** | Eight directions, laid out around a vehicle facing left as seen from above, and **Above** in the middle |
| **Height** | **Eye level** (4°), **Raised** (18°), **High** (40°) |
| **Lens** | 24, 35, 50, 85 and 135 mm, as on a full-frame camera. 24 mm exaggerates depth from close by; 135 mm is almost parallel, like a photo taken from far away |

Changing one keeps the other two. The vehicle keeps its size in the picture: the camera moves back
for a longer lens and closer for a wider one. If you have zoomed in past the vehicle's edges, the
detail in the middle keeps its size instead. The camera target, trailer angle and artwork do not
change. For any other angle, expand **Camera angle and zoom** and enter exact values. The
**Perspective**, **Left**, **Right**, **Front**, **Rear** and **Above** buttons on the stage start
again: they also reset the lens and target. A turned trailer stays turned; **Straighten** undoes it.

## Choosing the setting

**Configure → Setting** stands the vehicle somewhere it would really be photographed:

| Setting | What it shows |
| --- | --- |
| **Photo studio** | A white cyclorama: floor and wall meet in a soft curve |
| **Showroom** | A tiled floor and a wall of tall windows |
| **Road** | A two-lane road through open country, in sun |
| **Depot yard** | Concrete slabs in front of warehouses with dock doors, under cloud |
| **Evening** | An empty car park at dusk, with low, slightly warm light |

The ground and horizon follow the camera, the lens and the exported PNG. Both sides of the vehicle
stay well lit and the light is tinted only slightly, so brand colours stay close to their values; use
**Background → Studio** to compare them. **2D views** and Clothing show a setting as a plain
gradient. Choose **Transparent** under **Background** for a PNG without a scene. Every setting is
drawn by brandkit, with no photographs or other downloaded files.

## Saving a vehicle guide

1. Open **All sections → Setup → Vehicles**. Choose a card to inspect a copy. The **Artwork** and **Exports** shortcuts go straight to those tasks. You can also start from your current Vehicles draft.
2. Use **Product** to pick the model and **Configure** to set compatible components, colours, wrap and background. In **3D**, choose a [viewpoint](#choosing-the-viewpoint), or expand **Camera angle and zoom** to enter a turn, elevation, distance and target. In **2D views**, select an elevation. In [**Vector**](#the-vector-drawing), place artwork on the flat drawing.
3. Use **Artwork** for independent logos, unit numbers, text and uploads. **Body area** selects a panel or copies artwork to an empty one. **Move this layer to** relocates the selected layer. Enter width in millimetres, rotation in degrees and offsets in metres. Press Enter or leave the field to apply.
4. Under **Review → Vehicle guides**, enter a name and optional description and press **Save to guides**. The new example appears in **Setup → Vehicles** and **Product → Brand designs**. Choose **Update vehicle guide** to keep existing links when revising it.
5. In Setup, expand **Link components** on a guide page. Pick your design and press **Add link**. It will appear beneath the page. The illustrated manual pages, including G16 and G17, also let you open independent vehicle studies directly from their drawings.

These actions save the brand definition in this browser, including any pending brand edits. Download the brand definition to take the links and examples with you. **Save mockup** downloads just the editable vehicle project with its camera. Review sheets and SVGs are separate exports. Camera angles, positions and distance are retained on smaller screens, with wider framing when needed.

## The 1977 vehicle manuals

In **Setup → Vehicles**, select a period illustration. In **Manuals**, click an individual drawing to open that exact reference, including the side and rear on the same page. Both routes open an independent study so your draft stays available. The manual tools below appear in the Province’s own brand, and in a study opened from **Manuals**. Every other brand finds the same shapes in the **Vehicle library**, without the manual’s pages or markings; **Vehicles → Product → Marked examples** places that brand’s logo and sample unit numbers on them.

| Manual page | Vehicle | Views |
| --- | --- | --- |
| [G16](https://projects.ahmadjalil.com/PofBC/?view=guides&guide=general&page=G16), V10, V11 | Panel van | Right side, rear doors, rear three-quarter |
| G16, V03, V14 | Tractor and trailer | Right-facing and left-facing articulated views |
| [G17](https://projects.ahmadjalil.com/PofBC/?view=guides&guide=general&page=G17), V08, V09 | Single-cab pickup | Rear three-quarter, side detail and tailgate |
| G17, V06, V07 | Sedan with vinyl roof | Rear three-quarter, side detail and rear |
| G17, V12, V13 | Forward-control box truck | Right side, rear, rear three-quarter and opposite cab detail |
| V14 | Tractor | Cab and chassis isolated from the coupled drawing |
| V15 | Enclosed trailer and flatbed | Sides and rears, plus enclosed front |
| V16, V17 | Backhoe, compressor, grader and crawler | Illustrated views including the crawler’s front and the cropped grader |

**Manual artwork** opens the reconstructed page paths with the vehicle and identity in separate groups. Choose a drawing and **Download manual SVG** to keep the hand-drawn proportions. **Use manual angle** changes the camera on your design. **Apply period markings** loads the corresponding paint, signatures and numbers. Undo restores the previous design. **Use brand markings** replaces them with a design using the active brand.

For the panel van, tractor, tractor and trailer, box truck and pickup, open **Configure → 1977 manual → Photo references**. Choose **Use photo angle** to rotate your existing design. The Kenworth angle focuses on the cab. The International angle frames the combination. Select the page angle on the stage to restore the illustration’s camera. The photos show comparable vehicles. The [credits and licence links](../src/mockups/models/NOTICES.md#photo-references) identify the sources.

G16 and G17 use neutral charcoal for the body paint. Scans retain the colour of the original paper. The C-Series study models the split screen, visor, mirror brackets, lights, wheel lips and ribbed cargo body. The G17 pickup uses the manual’s divided window, step bumper, broad corner lamps and rolled upper bed rail. The 1970 rear photographs show narrower lights. The later C10 photos provide a closer reference for the lamp posts. [1518vladimir’s 1970 C10](https://sketchfab.com/3d-models/1970-chevrolet-c10-pickup-60298384cf42465fa0878a30d4b2916a) is a customized comparison for the side profile. V08 and V09 include an editable lower tailgate layer with the eight reflective strips from V09. G17 keeps the lower panel plain. Only the right side of the panel van has a sliding door. The **Convert to SVG** export includes a separate `vehicle-outline` path that follows the silhouette.

The pickup uses one perspective camera for the complete body. Its axle spacing is about 60% of bumper-to-bumper length, using a 1967 C10 long bed as the proportion reference. The 1970 short bed serves as a comparison for the turned bed corners and cab seams. The supplied models are reference material only. The generated model and its panel dimensions share [one set of measurements](../src/mockups/c10.js).

The preset rear signature and fleet number share the upper panel’s vertical centre, with 5% of its usable width left clear at either end. The door signature centres between the jambs and the side unit number sits above the front axle. Changing the camera projects these placements with the rest of the body. The licence recess, blank plate and step have separate SVG paths, even when all three print in the same ink. Parts hidden behind the closer bumper wing stay hidden.

After a production build, run `ONLY=g17-pickup node test/browser/manual-fleet.check.mjs` to verify [panel margins and visible paths](../test/browser/pickup-panels.mjs) in G17, V08 and both V09 views. The manual drawing remains available separately for its original perspective and linework.

The van, pickup and box truck omit the mirrors in the manual rear elevations. The 3D models retain the hardware for other angles and export. The coupled G16 trailer follows the proportions in that drawing. Its estimated height differs from the standalone 40-foot model.

The period signatures and numbers are outlined artwork. Move, hide, resize or replace any layer in **Artwork**. To type a new number, choose **Unit number** as its artwork type. **Save mockup** keeps the editable project, source reference and current camera. **Review → Download GLB** exports the painted geometry with embedded textures. Confirm the scale and panel dimensions before installation.

## Reconstructing the trucks and trailer

G16 combines a cab in profile with a trailer in perspective. Its tractor carries 2265-2008 and the trailer carries 7502-2005. The Vehicle Manual uses 2280-2008 on the trailer. In **Configure → Camera angle and zoom**, adjust **Trailer angle** to rotate about the fifth wheel, and **Field of view** to adjust the lens. The trailer straightens during panel editing and for the five elevation drawings.

The manuals show only selected faces. The 3D studies estimate depth, the hidden faces, wheelbase and trim. The models are illustrative reconstructions. The exact make, year and dimensions cannot be established from these pages. For the original illustrated angle and linework, use **Manual artwork**. For a new camera position or changed markings, use **Convert to SVG**.

Run `npm run models:1977` to rebuild the period body and equipment assets. The [drawing list](../src/mockups/manual-fleet.js) pairs each illustration with its camera. Run `node --test test/manual-fleet.test.js` to check paint surfaces and project validation. After `npm run build`, run `npm run test:manual-fleet:browser` to follow all 33 links and verify both SVG exports, the marked GLBs and the elevation sheets.

The [shared profiles](../src/mockups/freight.js) use millimetres measured from the nose and the road. The [mesh builder](../scripts/build-freight.mjs) extrudes the cab outline and adds the frame, glass, axles, fuel tank and cargo body. The [vector drawing](../src/mockups/freight-drawing.js) uses the same profiles, dimensions and axle centres. It retains curves and circles and groups the artwork separately. The perspective illustration uses the page’s visual landmarks. Use the straight views for comparing positions.

Run `npm run models:freight` with ImageMagick to rebuild the GLBs and thumbnails. After a deliberate model change review the dimensions, surface tests, asset versions and hashes. Test with `node --test test/freight.test.js` and, after a build, `npm run test:freight:browser`.

## Convert the current camera view to SVG

1. Start in **Vehicles → 3D**. Try **Product → Marked examples → Tractor & trailer**. In **Artwork**, choose **Rotate** to move the camera while keeping a mark selected.
2. Drag to orbit and scroll or pinch to zoom. Leave room around anything you want in the drawing. A close-up crops at the edges of the stage.
3. Select **Convert to SVG** on the 3D stage. The preview keeps the angle, camera position, zoom and framing. Choose **Download SVG** or **Back to 3D**. Each conversion takes a new snapshot.

Open the file in a vector editor. The `vehicle` group contains editable paths for the visible paint, glass, tyres, trim and other materials. The `markings` group contains the wrap and individual artwork layers, clipped to the visible surfaces. Hidden, unplaced and fully occluded marks are omitted. The background is transparent. The SHC hatchback keeps its required model credit.

The exporter reads the live model and camera. It samples material boundaries at up to 3,200 pixels on the long edge, uses depth to resolve overlaps and fits simplified closed paths. Small details can merge at a distance. Zoom in for a closer illustration. The paths show how the design looks from that viewpoint. For physical installation, use measured panel templates.

For editable lettering, use filled SVG outlines. The exporter projects those paths through the same texture coordinates used by the 3D model, including on curved panels. Raster images and complex SVGs such as live text, strokes, gradients or masks stay as embedded images. The preview flags these. Save the mockup to keep the original source files, text and placements editable in the studio.

Choose **Vector** for five straight elevations. A camera export uses one physical viewpoint, even for the articulated truck.

To verify camera alignment, run `node --test test/camera-drawing.test.js` and, after `npm run build`, `npm run test:camera:browser`. The browser check compares the rendered silhouettes after orbiting and zooming, checks a projected asymmetric logo and verifies the downloaded file against the preview.

## The vector drawing

**3D**, **2D views** and **Vector** above the stage are three views of one mockup. **2D views** are
renders of the model from straight ahead. **Vector** is the drawing: closed paths for the body,
glass, tyres and trim, with the logos and lettering as vector groups on top.

- **Opening it** turns the vehicle square to the side you were looking at and lays the drawing
  over it; going back does the reverse, to the camera you left. This is skipped when the system
  asks for reduced motion, and in the software renderer.
- **Moving artwork** on the drawing moves it on the vehicle: drag it, pull a corner to resize it or
  the round handle to turn it (Shift: 15° steps), or nudge it a centimetre with the arrow keys
  (Shift: 10 cm). The green outline is the panel it stays on. Each drag is one step of undo, and
  Escape puts it back. Choosing a layer in **Artwork** shows the side it is on.
- **Drawing new artwork**: choose **Text**, **Shape** or **Pattern** below the drawing. The panels that
  take artwork are outlined; drag on one, or tap it for a usual size. Shift keeps a shape even and a
  line at 15° steps, and Escape puts the tool down. Text can be typed straight away. The bars on the edges of a shape
  or a plain pattern stretch it one way, as far as the panel goes. Delete removes what is chosen.
- **Looking around**: drag the paper to pan, scroll or pinch to zoom, **Fit** or `0` to see it all.
  **All views** has the five sides and the artwork sizes on one sheet.
- **Outlines** shows the paths without their fills: the body in blue, artwork in red.
- **Download SVG** saves the view on screen.

The drawing and the model read the same placement, in metres on a panel, so neither is a copy of
the other. `vehicle-drawing.js` returns each side's scale and axes with its SVG, and
`vector-view.js` turns a drag on paper into metres on the vehicle. The body is traced once for each
shape of the vehicle; paint and artwork are drawn again around it as they change. Clothing has the
same mode, drawn by `apparel-drawing.js`.

### Drawn artwork

Something drawn is an ordinary layer, so moving, locking, undo, saving, 3D and every export treat it
like a logo. What it holds is a short description, not a picture:

| Kind | What it can be | Settings |
| --- | --- | --- |
| Text | Up to 120 characters, in any of the brand's typefaces | Alignment, curve, letter spacing |
| Shape | Rectangle, ellipse, line, slanted stripe, chevron, triangle, arrow, star | Solid or outline, thickness, corner radius, slant |
| Pattern | Stripes, dots, halftone fade, grid, chevrons, or one of the brand's own patterns | Fineness, weight, angle |
| Combined | Two drawings on one panel joined, cut, kept where they overlap or without the overlap | How they are combined, colour, **Separate** |
| Picture | A PNG, JPEG or WebP of a logo turned into outlines, up to eight colours | Each colour |

`drawnArtwork()` in `drawn-artwork.js` turns the description into filled outlines: no strokes, clipping or
live text, so a cutter, a print shop and the 3D view get the same shapes and no font is needed. A new
drawing takes the first brand colour that shows on the paint, and on the wrap where there is one.

**Combining.** With a drawing chosen, **Combine with** offers the nearest other drawing on the same panel.
The one chosen is what is cut into. The parts are kept in the description, so another way of combining
them can be chosen later and **Separate** puts them back where they were. `path-combine.js` does the
geometry with [PathBool](https://www.npmjs.com/package/path-bool).

**Pictures.** **Picture** opens a PNG, JPEG or WebP, finds its flat colours and shows the outlines beside it.
**Smooth**, **Normal** and **Fine** say how closely they follow it; the background can be left out, the
colours made fewer, or each one changed to the nearest of the brand's. `trace.js` finds the areas with
[imagetracerjs](https://github.com/jankovicsandras/imagetracerjs), reads the true edge from the soft pixels along
it, and `fit-curves.js` draws lines and curves through that. It suits logos and flat drawings, not photographs,
and an original vector file is always better. Nothing is uploaded. The Logos page has the same tool.

## Print panels

**Review → Plan print panels** cuts the design to the width of the film. A wrapped side becomes even
strips that lap over one another, with bleed round the outside; a mark goes on in one piece if it fits
the roll either way round. The sheet numbers every panel on the flat drawing, lists its size with bleed,
estimates the film and has a line each for who checked it, who approved it and when. Film width, overlap, bleed and the edge
round a mark can be changed; the values it opens with are starting points for the print shop to correct.

**On the film** lays the pieces on the roll itself, for one vehicle or up to twelve, with the space
between cuts that the cutter needs. Marks are cut round their artwork, so they fit into one another; the
strips of a wrap stay rectangles, and their bleed is the artwork mirrored at its edge. The downloaded SVG is in real millimetres, with the
artwork, the cut lines (`CutContour`) and the panel numbers (`Labels`) in groups of their own.
A PDF page can be 5.08 m long at most, so the PDF of a longer layout is drawn at 1:10 and says so on its button.

It is an estimate. The sizes come from the preview model, and a real side curves, so measure the vehicle.
The arithmetic is in `print-panels.js` and the fitting in `film-nest.js`, both without three.js. The
fitting follows [SVGnest](https://github.com/Jack000/SVGnest): no-fit polygons, then many orders and turns tried
and the shortest kept. The same pieces always give the same layout. It finds a good layout, not always the shortest there is.

## From the 3D design to a manual illustration

1. Set up the vehicle, paint, wrap and lettering. In **Artwork**, check layer visibility and resolve any unplaced marks you want included.
2. Select **Vector** beside **2D views**, or **Review → Open the vector drawing**. In the Province’s brand, compare the result with the manual under **Product → Fleet references**.
3. Choose **All views** for a white sheet with dimensions, or a single elevation for a transparent illustration. Select **Download SVG**. Opening the drawing leaves the camera, current project and undo history unchanged.

For vehicles without authored profiles, the exporter projects the configured mesh along each axis, resolves which materials are visible and simplifies their boundaries into closed SVG paths. Each view groups its body, glazing, tyres and trim separately. A second group clips the wrap and visible lettering to painted panels. Marks stay readable on opposite doors. The wrap follows the same scale, offset and mirroring as the 3D design. Each face shows the artwork assigned to it, so check **Above** for hood and roof markings.

Ordinary SVG logos retain their vector shapes. Raster uploads and SVGs that need unsupported features such as stylesheets remain embedded images. A message after the download says when artwork is embedded. A render with required attribution retains the credit. The **Export review sheet** action still produces a separate document with four PNG views.

The flat drawing is an elevation for brand manuals and sign-off. A curved panel needs a measured template, material allowances and installer review before fabrication.

## Giving a brand its own vehicles

Every brand can pick any shape in the **Vehicle library**: the cars, vans and pickups, the freight
studies and the vehicles reconstructed from the Province of British Columbia's 1977 manuals. They
are shared base shapes and carry the open brand's own artwork. The Province's markings, colours
and manual pages stay with the Province's brand.

A brand can also define vehicles of its own. They are saved in `brand.vehicles.models`, travel in
its kit and pack, and appear first in the library as **Your vehicle**. No other brand sees them.

### In the app

Open **Product → Vehicle library → Add a vehicle…**, then start from one of two things:

- **A shape from the library.** Give it a name and its real length. Width and height are optional;
  left empty, the shape keeps its own proportions. Printable panels stretch with it. A shape can
  be stretched to between 0.75 and 1.35 of its proportions before its wheels look wrong.
- **Your own 3D file.** A `.glb` (glTF 2.0) with its textures inside and no Draco or Meshopt
  compression. Say which materials are painted and which are glass, which way its front points,
  how long the real vehicle is, and its licence. The app can keep files up to 2.5 MB; put a larger
  one (up to 25 MB) in the brand's folder and name it in `brand.json`.

**Panels that carry artwork** lists each printable area in metres. Change, remove or add one there.
**Change** and **Remove** are beside each of the brand's vehicles. A vehicle that one of the brand's
designs uses cannot be removed until that design is.

### In brand.json

```json
"vehicles": {
  "models": [
    { "id": "depot-van", "label": "Depot van", "category": "Van",
      "base": "sprinter-144", "length": 6.4, "height": 2.7, "colour": "white" },
    { "id": "tram", "label": "Tram", "category": "Other",
      "file": "vehicles/tram.glb", "thumbnail": "vehicles/tram.webp",
      "front": "+z", "length": 18,
      "materials": { "paint": ["Body"], "glass": ["Window"] },
      "areas": { "left": { "label": "Long side", "x": -2, "y": 1.2, "width": 6, "height": 0.9 } },
      "licence": "CC BY 4.0", "creator": "Its maker", "source": "https://example.com/tram" }
  ],
  "liveries": [{ "id": "depot", "label": "Depot van, doors", "model": "depot-van", "…": "…" }]
}
```

A livery names one of these by its `id`, as it would a library vehicle. Every key is in
[brand-schema.md → Vehicles](brand-schema.md#a-brands-own-vehicles), and `brandkit check` reports
what is wrong with one.

## Turning a tractor against its trailer

On **Tractor & trailer**, or a brand's own vehicle built on it, **Configure → Front and trailer**
shows the rig from above with you below it.

- Drag the front or the trailer, or use its slider. The part you are not turning stays where it is
  on screen.
- Each part has its own turn: 0° shows its left side, −90° its front, 90° its rear and 180° its
  right side. The coupling folds up to 65° either way.
- The arrangements under the sliders set both parts and frame them: in line from the side, front or
  rear, the cab turned towards or away from you, and the trailer folded behind or its doors turned
  to you. **See the right side** mirrors any of them.
- **Straighten** puts the trailer back in line. The camera buttons above the stage keep the fold.

The fold is saved with the mockup and used in PNG, GLB and **Convert to SVG** exports. Panel editing
and the 2D elevations show the rig in line.

## Giving a brand its own vehicle designs

A livery is a few lines of `brand.json` plus, usually, one or two artwork files. The full format
is in [brand-schema.md → Vehicles](brand-schema.md#vehicles); this section is the how-to.

### Northwind field service

[Compare all four Northwind vehicles](examples.md). Open **Product → Field service** for a pickup with a rear sweep and independent lettering on both doors. **Configure** changes the paint, cover and wrap. **Artwork** changes one logo or contact line at a time. **Review** shows the dimensions in millimetres. The source livery stores placement widths in metres, so `0.98` is 980 mm before fitting.

The [schema example](brand-schema.md#vehicles) uses the same pickup. Change its logo ID and colours for your brand. The fleet lettering comes from the brand, so this example needs no separate image files.

### The Apex example: legacy livery compatibility

This existing `truck-canopy` example documents the supported livery format and migration path.
Open the same generic vehicle under **Product → Configurable work trucks**. Keep the original model ID when recovering an existing design. A new pickup
livery should use `model: "pickup"` and the measured pickup areas below.

Apex Site Services' service trucks are lettered with the logo and contact details on the doors and
the emblem across the canopy. In the [1stform/Brands](https://github.com/1stform/Brands)
repository, `brands/apex/` carries:

```
brands/apex/
  brand.json                              vehicles.liveries: two designs (canopy truck, service body)
  artwork/vehicle/apex-truck-doors.svg    the door lettering
  artwork/vehicle/apex-truck-canopy-wrap.svg   the emblem, drawn for the rear half of the left side
  source/make-brand.mjs                   makes all three from the logo's paths and the brand's faces
```

and the first livery reads:

```json
{
  "id": "service-truck-canopy",
  "label": "Service truck, canopy",
  "description": "As the fleet is lettered: the emblem across the canopy, the logo and contact details on the doors.",
  "model": "truck-canopy",
  "paint": "white",
  "backdrop": "outdoor",
  "wrap": { "coverage": "rear", "file": "artwork/vehicle/apex-truck-canopy-wrap.svg", "mirror": false },
  "lettering": { "file": "artwork/vehicle/apex-truck-doors.svg" },
  "placements": {
    "left": { "u": 0.02, "v": 0.02, "width": 1.9, "rotation": 0 },
    "right": { "u": -0.02, "v": 0.02, "width": 1.9, "rotation": 0 }
  },
  "area": "left"
}
```

### Step by step

1. **Look at the real vehicle.** A photo of the fleet is the reference: what is on the doors, what
   covers the rear, what colour the body is. Keep it in the brand's `photography/` or `reference/`.
2. **Decide what is data and what is artwork.** If a built-in source does the job, no file is
   needed: a wrap `graphic` in two brand colours, a wrap `pattern`, lettering as a `logo` or
   `fleet`. Use a file when the design is the brand's own composition (Apex's door block, its
   emblem wrap).
3. **Make the artwork.**
   - **Lettering**: an SVG of exactly what goes on one door panel (or across both doors), cropped
     to its ink, with text **outlined** (the image renderer has no fonts). The same file is used
     on both sides and always reads normally.
   - **Wrap**: an SVG drawn for the vehicle's **left** side, its **front at the left edge** and
     rear at the right. Transparent where the paint should show. It is fitted to cover each panel
     (cropped, never stretched), so draw it at the proportions of what it covers:

     | Coverage | Draw it at about |
     | --- | --- |
     | Sides, Full body | 3 : 1 (a car or truck side) |
     | Rear half, canopy truck | 1.34 : 1 (Apex's canopy wrap is 1340 × 1000) |
     | Rear half, service body | 1.85 : 1, or use the canopy proportion with `offsetV: 1` to keep the top |

   - Prefer **generating** the files in the brand's generator, from the logo's own paths and the
     brand's fonts (see `vehicleSvg`, `logoPaths` and `loaded.path` in Apex's
     `source/make-brand.mjs`): they then follow any change to the logo or the details, and the
     generator writes them byte for byte the same each time.
4. **Write the livery** in `brand.vehicles.liveries` (from the generator, or by hand), and add its
   files to the brand's `files` list.
5. **Place the lettering.** Start with `u: 0, v: 0` and a `width` a little under the area's width
   (see [Areas](#areas-and-coordinates)), open the brand in the tab, drag it where it belongs, and
   copy the numbers from **Across**, **Up** and **Width** back into the livery. A placement too
   large for its area is made to fit, so a generous width is safe.
6. **Decide on mirroring.** `mirror: true` (the default) flips the wrap on the right side so a
   graphic leads from the front on both sides; this is right for sweeps and stripes. Set
   `mirror: false` for anything made from a logo: a logo is never flipped.
7. **Check**: `npm run check` in the Brands repository (or `brandkit check`) reports any problem
   with a livery: an unknown vehicle or area, a colour the brand does not have, a file outside the
   brand, a wrap with two sources. Then `npm run build`, open the pack in brandkit, and look at the
   design from both sides.

### Areas and coordinates

Lettering is placed on an **area**: a rectangle on one face of the vehicle. Positions are in
metres from the area's centre, `u` along it as the lettering reads and `v` up it, so the same
numbers mirrored (`u` negated) put lettering in the same place on the other side.

| Vehicle | Areas (width × height, metres) |
| --- | --- |
| Imported crew-cab pickup, open or tonneau (shown 5.69 m long) | `left`, `right` cab 1.70 × 0.30 · `left-bed`, `right-bed` 1.25 × 0.30 · `hood` 1.30 × 0.60 · `rear` 1.40 × 0.20 |
| Sprinter study (5.944 m) | `left`, `right` doors 0.99 × 0.34 · `left-body`, `right-body` cargo panels 2.94 × 0.62 · `hood` 1.06 × 0.43 · `rear` 1.40 × 0.78 |
| Model 3 study (4.72 m) | `left`, `right` 1.67 × 0.355 · `hood` 1.055 × 0.58 · `rear` 0.497 × 0.13 |
| Hatchback, SUVs (shown 4.7 m long) | `left`, `right` 2.8 × 0.70 (the doors' lower half) · `hood` 1.38 × 0.72 · `rear` 1.4 × 0.60 |
| Raised solid canopy, legacy configuration (6.77 m) | `left`, `right` doors 2.0 × 0.72 · `left-body`, `right-body` canopy 2.4 × 1.0 · `hood` 1.6 × 1.0 · `rear` 1.7 × 1.45 |
| Service-body truck, legacy configuration (6.83 m) | doors as above · `left-body`, `right-body` service body 2.4 × 1.15 · `hood` 1.6 × 1.0 · `rear` 1.7 × 1.15 |

The imported pickup's cab rectangle is centred at x = −0.55, y = 0.86; bed sides at x = 1.90,
y = 1.00; hood at x = −1.90; and tailgate at y = 1.01. These positions avoid the source model's
handles, glass and plate recess. The six frames remain identical between open and tonneau.

Legacy canopy configurations retain their additional `canopy-rear` and `canopy-roof` surfaces
and configuration-dependent bounds. Always obtain current areas through
`areasFor(model, configuration)`; never transfer another model's rectangles by assumption.
See [`vehicle-layout.js`](../src/mockups/vehicle-layout.js) and
[`vehicle-configuration.js`](../src/mockups/vehicle-configuration.js).

## Adding a vehicle to brandkit

A vehicle added in this repository is one every brand gets. For a vehicle only one brand uses, see
[Giving a brand its own vehicles](#giving-a-brand-its-own-vehicles). New vehicles use imported
source models and views rendered from those models. Follow the
[asset intake guide](vehicle-asset-intake.md) as well as the registration steps below. A detailed
mesh alone does not establish an exact manufacturer, body variant or accessory fitment.

The current pickup is Innerscene's **Crew-cab pickup with tonneau cover**, stored unchanged as
`crew-cab-pickup.glb`. Its source and download address are in
[`models/NOTICES.md`](../src/mockups/models/NOTICES.md). The other selectable source assets are
SHCreations' hatchback, Innerscene's two SUVs and the six Brandkit studies. New vehicle views must come from those actual
meshes; the legacy procedural builders are compatibility implementations.

### Licences for downloaded models

The current Innerscene files carry **CC0** dedications; the SHCreations hatchback is **CC BY 4.0**
and requires credit. Record the actual creator, source page, licence, download address and any
conversion or geometry changes in [`src/mockups/models/NOTICES.md`](../src/mockups/models/NOTICES.md).
Keep required attribution in the stage and exports. Licence records describe provenance; they
do not establish manufacturer fitment or production dimensions.

### A downloaded model, step by step

1. **Get a GLB** (binary glTF). A `.gltf` with separate files can be packed into one GLB with
   gltf-transform (`gltf-transform copy model.gltf model.glb`) without changing its geometry.
   Record the file size and geometry complexity, then check loading and interaction on the
   intended devices. The current pickup is about 5.7 MB before transfer compression.
2. **Inspect it:**

   ```bash
   node scripts/vehicle-model.mjs path/to/model.glb
   ```

   It prints the checksum, the model's size on each axis (the longest is its length), its credit
   and licence if it records them, and its materials, with how many meshes and triangles use each.
   Note the **paint material**: the one the painted body uses (often named for its colour, such
   as `green` or `grey_car_paint`), and the **glass** material if its windows should be made
   opaque.

   The paint must be its own material on its own meshes: artwork is projected only onto meshes
   whose material has that name. If the body shares a material with trim, separate them in
   Blender first.
3. **Add the file** to `src/mockups/models/`, and its entry to `VEHICLE_MODELS` in
   [`vehicle-models.js`](../src/mockups/vehicle-models.js):

   | Field | What it is |
   | --- | --- |
   | `url` | `new URL('./models/<file>.glb', import.meta.url).href`, so the build bundles it. |
   | `thumbnail` | A bundled render of this same source model. Keep the render's source checksum alongside the preview. |
   | `paint` | The paint material's name. |
   | `glass` | The glass material's name, made opaque dark glass (optional). |
   | `rotation` | Radians about the vertical axis to turn the model so its length runs along x with its **front towards −x** and its left side towards +z. `0`, `±Math.PI / 2` or `Math.PI`. |
   | `group`, `label`, `note`, `category`, optional `cab` | Catalogue description of the actual body/configuration. |
   | `fidelity`, `assetVersion`, `surfaceVersion` | Generic/matched status and versions used by project compatibility checks. Do not label an unverified model as matched. |
   | `title`, `creator`, `licence`, `licenceUrl`, `source` | The credit shown under the stage. |
   | `creditRequired` | `true` for CC BY: exported images then carry the credit. |
   | `sha256` | From the inspector. A test checks the file still matches, and saved mockups record it. |

4. **Give it areas** in `VEHICLES` in [`vehicle-layout.js`](../src/mockups/vehicle-layout.js):
   `areas` (prepare them for the actual body), `length` (the display length in metres: the
   imported model is uniformly scaled to it),
   and `rearHalf` (the x where a rear-half wrap starts; 0 is the middle, front is negative).
   `MODEL_IDS` and the vehicle list use these tables. If adding another category or configurable
   body, update its catalogue classification and component resolver too. An accessory must come
   from qualified source geometry; a configuration key does not establish a compatible fit.
5. **Tune the areas in the app.** `npm run dev`, choose the vehicle, and select each area: the
   tinted rectangle shows where it is. Move `origin` (its centre) and change `width` and `height`
   until each sits on flat painted panel, clear of windows, handles and arches.
6. **Check it:**

   ```bash
   npm test
   npm run build
   npm run test:vehicles:browser
   npm run test:vehicle-layers:browser
   ```

   `npm test` checks area frames, model checksums, source geometry, layer migration and
   retained-placement behavior. The vehicle browser check loads models, places lettering,
   exercises wrap coverage and captures renders in `.documentation/vehicles-browser/`.
   `VEHICLES=<id>` limits it to selected imported models; legacy recovery uses an explicit JSON
   fixture in the layer journey. `EXPECTED_RENDERER=webgl` or `software3d` can require a specific
   rendering path. Where Playwright's browser is not installed,
   `CHROMIUM_PATH` can name a compatible installed Chromium. Add acceptance cases for the new
   vehicle/configuration, including surface fit, save/reload and exported appearance. A nonzero
   decal count by itself is not sufficient visual qualification. Record the renderer used: a
   software 3D browser check does not establish WebGL lighting or GPU performance.
7. **Render source previews** with [`scripts/render-model-previews.py`](../scripts/render-model-previews.py).
   This Blender script imports the GLB and renders perspective/elevation views; its generated
   `source.json` records the source checksum, geometry and camera setup. Catalogue cards use
   these renders, while the editor itself renders live geometry.
8. **Record the source and licence** in `NOTICES.md`, and update this guide's areas and model list.

### Imported pickup component adapter

[`imported-pickup.js`](../src/mockups/imported-pickup.js) recognises exactly the source's
`Seated retractable tonneau` and eighteen `Tonneau slat` nodes. It validates the complete node
inventory before changing visibility. **Open bed** hides those nodes; **Tonneau cover** shows
them. Geometry, materials, node transforms, the bed floor, bed sides and tailgate remain the
same. No replacement mesh or accessory is generated.

The source file has 146,508 triangles; hiding the original cover exposes 145,816. The adapter
and file checksum are tested together. Both configurations use identical prepared paint
surfaces; [`test/imported-pickup.test.js`](../test/imported-pickup.test.js) casts 325 rays across
each of the six areas in each configuration, checking paint, orientation and intervening
glass or fittings. It also checks source bounds, the existing bed floor, unchanged geometry
references and restoration of the original cover.

### Legacy procedural projects

`truck-canopy` and `truck-service` remain in the model registry with `legacy: true` so existing
drafts and JSON projects can reopen without losing their artwork or changing geometry. Their
[`work-truck.js`](../src/mockups/work-truck.js) builder and configuration rules preserve the old
canopy, side-panel and rack states. They are excluded from catalogue cards and new livery
selection. Maintain these contracts for recovery; use imported source geometry for new assets.

### Checklist

- [ ] Licence allows use and adaptation; credit recorded (`NOTICES.md`, `creditRequired`)
- [ ] `VEHICLE_MODELS` entry: paint and glass names, rotation (front towards −x), group and label
- [ ] `VEHICLES` entry: areas on flat painted panels, length, rear-half start
- [ ] Asset/surface versions, source checksum and source-rendered preview recorded
- [ ] Source-node configuration preserves geometry; raycasts qualify the available areas
- [ ] `npm test` and `npm run test:vehicles:browser` pass; screenshots look right from every side
- [ ] Wraps checked at each coverage, with a graphic and with a pattern
- [ ] This guide's tables updated, and the vehicle list in [brand-schema.md → Vehicles](brand-schema.md#vehicles)

## How it works inside

**One model, two projections.** `vehicle-studio.js` loads the source GLB once, applies its source
component configuration and normalises the display size. **3D** uses a perspective camera;
**2D views** uses an orthographic camera over that same scene. Paint, wraps, original
artwork textures, decal meshes and placement coordinates remain shared. Side, opposite, front,
rear and above are camera directions, not separately drawn vehicle assets.

**Software 3D rendering.** If the browser cannot create a WebGL context,
[`model-preview.js`](../src/mockups/model-preview.js) rasterises the same Three.js scene to a
canvas on the CPU. It uses the loaded mesh vertices and transforms, a depth buffer, camera
projection, UV textures and existing `DecalGeometry`. It keeps orbit, elevations, editing and
PNG export available. Lighting is simpler, without environment reflections or shadow maps;
performance depends on geometry and output size. The prior SVG schematic implementation is
an internal legacy path and is not used by the current vehicle tab.

**Viewpoints.** [`camera-views.js`](../src/mockups/camera-views.js) holds the directions, heights,
lenses and framing as plain maths over the camera's own values. `studio.aim({ azimuth, elevation,
fov })` measures the vehicle in the picture, as it is posed, and moves the camera so it is the same
size after the change. The view cube is an SVG drawn from the camera's angles. Ready-made gizmos
([three's `ViewHelper`](https://threejs.org/docs/#ViewHelper),
[three-viewport-gizmo](https://github.com/Fennec-hub/three-viewport-gizmo), drei's `GizmoViewcube`)
draw into a WebGL viewport, which the software renderer does not have.

**Settings.** [`stage-settings.js`](../src/mockups/stage-settings.js) describes each place in
colours, metres and light; [`stage-scene.js`](../src/mockups/stage-scene.js) draws it as flat
geometry and one sky picture, which both renderers show. Nothing in it writes depth, so it is always
behind the vehicle. To add a setting, add an entry there: it becomes a valid `backdrop`.
`test/stage-settings.test.js` limits how far its light may be tinted. WebGL adds a grain to the ground
and the vehicle's shadow; the software renderer shows its soft contact shadow and fewer ground
lines, and dims or brightens its light without tinting it.

**Lettering** is a decal: the artwork is projected along the area's normal onto the painted meshes
(three.js `DecalGeometry`), keeping only triangles that face out of the area, so it follows curves
and never wraps onto the far side. Dragging intersects the pointer with the plane through the
lettering, keeps the offset where it was grabbed, and clamps the whole rotated rectangle inside
the area ([`clampPlacement`](../src/mockups/vehicle-layout.js)).

**A wrap** is projected the same way, once per face it covers (left, right, top, front, rear), from
a box the size of everything painted facing that way. Each triangle of the body belongs to exactly
one face (the axis its normal mostly points along), so faces meet without overlapping. The
artwork's visible window on each face ([`wrapWindow`](../src/mockups/vehicle-layout.js)) covers it
at the face's own proportions: scale and position move only that window, without rebuilding
geometry. Wraps render under the lettering.

**Colour.** The WebGL scene uses neutral tone mapping, lights on both sides, satin vinyl and
clear-coated paint. The software renderer uses simpler diffuse/specular shading. Both preserve
the same artwork textures and paint choices, but their lighting is not interchangeable colour
proofing; inspect brand artwork and production colour specifications separately.

**Saved mockups** use `brandkit-vehicle-mockup/3`. Version 1 and 2 projects migrate deterministically:
each old placement becomes an independent layer with the original artwork reference and
coordinates; version 1 gains the default empty wrap. The legacy canopy/service choices retain
their default geometry.

A layer stores a stable ID, name, target model and configuration, area, artwork, placement,
aspect, visibility and lock. `layers` is authoritative; the old `artwork` and `placements` fields
remain derived aliases for existing controls and livery compatibility. Unplaced status is computed
from the current model and the complete target surface frame. A different vehicle, missing
component or changed surface cannot silently consume the original placement.

Project snapshots carry asset and surface versions plus per-model `assetReferences` for selected
and retained vehicles. Imported GLBs also carry their checksum. Opening a file or named project
checks those references before accepting it. Replacing geometry or surface definitions therefore
requires retaining the older asset or supplying an explicit migration.

The imported pickup is pinned as `innerscene-crew-cab-tonneau/1` with surface version
`innerscene-crew-cab/1`. Its SHA-256 is recorded in the registry and source notice, and the
binary test verifies it. Preview `source.json` records identify the exact GLB used to make the
catalogue images. Renderer tests exercise actual imported meshes, depth ordering, camera
projection, texture orientation and cover visibility; a screenshot alone cannot establish
those invariants.

Drafts remain per brand in `localStorage` under `brandkit-vehicle-mockup:<brand id>`. Named
projects use IndexedDB through [`mockup-project-store.js`](../src/mockups/mockup-project-store.js).
The store namespaces records by brand and category, copies serializable project snapshots,
checks the expected revision inside a read/write transaction and reports success only after the
transaction commits. Conflicting updates and deletes are rejected. A library error leaves JSON
export available as a portable backup.

**Loading and cleanup.** The tab and renderer are lazy-loaded. Imported model bytes are cached
with a limit of three entries; loading another evicts the oldest cached entry. Model switching
disposes the replaced scene, while removed or replaced artwork textures are disposed separately.
The viewport renders on demand, with capped pixel ratio; PNG export uses a separate higher
resolution pass. This cache is bounded by entry count, not a measured memory budget.

## Limits, and what could come next

- **Model fidelity.** Four vehicles are generic, two use published overall dimensions and four use estimated historical proportions. The pickup
  is a downloaded Innerscene asset with its original tonneau, not a qualified F-150, Tacoma or
  another manufacturer SKU. A fitted canopy, racks, make/model/year filters and manufacturer
  dimension evidence require further intake. Legacy procedural trucks remain for recovery.
- **Renderer qualification.** The software path renders real 3D geometry with reduced lighting.
  Its successful browser workflow is separate evidence from a WebGL run. Physical-device
  performance and full GPU appearance still need checks on their intended environments.
- **Broad areas.** Door regions still cover a pair of doors. A qualified vehicle can add individual
  front/rear-door, quarter-panel and other surface definitions; it needs its own fit checks.
- **Fleet composition.** Each layer is independent, but the built-in fleet layout's logo,
  supporting line and website remain one composition within that layer. Use separate layers or
  uploaded/brand artwork when the elements need independent placement.
- **One wrap definition.** Lettering has independent layers; the body wrap remains one configured
  projection with shared scale, offsets and mirroring. It is not yet a per-panel production wrap
  editor or another arbitrary artwork layer.
- **Visual approval only.** The four-view sheet contains rendered PNGs and dimensions in an SVG
  document. It is not a vector cutting template and supplies no verified bleed, measured curved
  panel development or supplier production specification.
- **Local persistence.** Named projects live in this browser. There is no account-synced project
  service; JSON is the supported portable handoff.
- **Photos and further assets.** Calibrated vehicle-photo mockups, additional actual vehicle
  models and a general asset-import UI remain future work. Cloth/photo supplier integrations are
  separate from this vehicle adapter.
- **Phone qualification.** Controls use the responsive four-task layout and numeric placement
  inputs. Desktop/mobile viewport acceptance does not substitute for interaction and performance
  checks on representative physical phones.

## Files

| File | What it is |
| --- | --- |
| [`src/app/views/Vehicles.jsx`](../src/app/views/Vehicles.jsx) | The tab: controls, brand designs, reading brand files |
| [`src/mockups/vehicle-studio.js`](../src/mockups/vehicle-studio.js) | Shared scene, perspective/orthographic cameras, decals, wraps, gestures, undo and export |
| [`src/mockups/camera-views.js`](../src/mockups/camera-views.js) | Directions, heights, lenses, framing and the view cube's geometry, as pure functions |
| [`src/mockups/ViewCube.jsx`](../src/mockups/ViewCube.jsx), [`CameraPresets.jsx`](../src/mockups/CameraPresets.jsx) | The cube on the stage and the viewpoint choices in Configure |
| [`src/mockups/stage-settings.js`](../src/mockups/stage-settings.js), [`stage-scene.js`](../src/mockups/stage-scene.js) | The settings as data, and their ground, sky and light in the scene |
| [`src/mockups/SettingPicker.jsx`](../src/mockups/SettingPicker.jsx) | The settings in Configure |
| [`src/mockups/model-preview.js`](../src/mockups/model-preview.js) | Software 3D rasterizer for the same scene when WebGL is unavailable |
| [`src/mockups/camera-drawing.js`](../src/mockups/camera-drawing.js), [`camera-artwork.js`](../src/mockups/camera-artwork.js) | Camera projection, visible material contours and perspective artwork |
| [`src/mockups/vehicle-drawing.js`](../src/mockups/vehicle-drawing.js) | Flat SVG elevations, artwork transforms and the five-view sheet |
| [`src/mockups/VectorStage.jsx`](../src/mockups/VectorStage.jsx), [`vector-view.js`](../src/mockups/vector-view.js) | The vector drawing as a mode of the stage, shared with Clothing: editing, zoom, and the swing to and from 3D |
| [`src/mockups/drawn-artwork.js`](../src/mockups/drawn-artwork.js), [`DrawnControls.jsx`](../src/mockups/DrawnControls.jsx) | Text, shapes and patterns drawn on the page, as filled paths, and their settings |
| [`src/mockups/path-combine.js`](../src/mockups/path-combine.js) | Outlines joined, cut and overlapped |
| [`src/mockups/trace.js`](../src/mockups/trace.js), [`fit-curves.js`](../src/mockups/fit-curves.js), [`TracePicture.jsx`](../src/mockups/TracePicture.jsx) | A picture turned into outlines, and its window |
| [`src/mockups/print-panels.js`](../src/mockups/print-panels.js), [`PrintPanels.jsx`](../src/mockups/PrintPanels.jsx) | The artwork cut to the width of the film, its sheet, and the film layout |
| [`src/mockups/film-nest.js`](../src/mockups/film-nest.js), [`film-worker.js`](../src/mockups/film-worker.js) | The line each mark is cut along, and the pieces fitted on the film |
| [`src/mockups/LayerRow.jsx`](../src/mockups/LayerRow.jsx) | One line of the artwork list, shared with Clothing |
| [`src/mockups/vehicle-layout.js`](../src/mockups/vehicle-layout.js) | Vehicles' areas and lengths, placement math, wrap window, mockup validation |
| [`src/mockups/vehicle-models.js`](../src/mockups/vehicle-models.js) | Imported assets, source renders, material names, credits and version/checksum pins; legacy records for recovery |
| [`src/mockups/brand-vehicles.js`](../src/mockups/brand-vehicles.js), [`vehicle-registry.js`](../src/mockups/vehicle-registry.js) | A brand's own vehicles: checks, areas, saving; and the open brand's, by id |
| [`src/mockups/BrandVehicleForm.jsx`](../src/mockups/BrandVehicleForm.jsx), [`glb-file.js`](../src/mockups/glb-file.js), [`glb-measure.js`](../src/mockups/glb-measure.js) | The form that adds one, and reading a 3D file safely |
| [`src/mockups/rig-pose.js`](../src/mockups/rig-pose.js), [`RigTurner.jsx`](../src/mockups/RigTurner.jsx) | Turning a tractor against its trailer: the arithmetic, and the plan you drag |
| [`src/mockups/imported-pickup.js`](../src/mockups/imported-pickup.js) | Visibility-only adapter for the 19 original tonneau nodes |
| [`src/mockups/work-truck.js`](../src/mockups/work-truck.js) | Legacy procedural pickup/service geometry retained for saved projects |
| [`src/mockups/vehicle-configuration.js`](../src/mockups/vehicle-configuration.js) | Imported open/tonneau choices and legacy configuration/surface compatibility |
| [`src/mockups/VehicleCatalog.jsx`](../src/mockups/VehicleCatalog.jsx) | The vehicles offered for new designs, as catalogue entries |
| [`src/mockups/ModelCatalog.jsx`](../src/mockups/ModelCatalog.jsx) | Search, category, favourites and recently used catalogue, shared with Clothing |
| [`src/mockups/StudioChrome.jsx`](../src/mockups/StudioChrome.jsx), [`mockup-studio.css`](../src/mockups/mockup-studio.css) | Task tabs, swatches and the stage frame shared by Devices, Vehicles and Clothing |
| [`src/mockups/MockupProjects.jsx`](../src/mockups/MockupProjects.jsx) | Shared named-project library UI for vehicles and clothing |
| [`src/mockups/mockup-project-store.js`](../src/mockups/mockup-project-store.js) | Transactional IndexedDB snapshots with revision checks |
| [`src/mockups/vehicle-review-sheet.js`](../src/mockups/vehicle-review-sheet.js) | Four rendered views, configuration and layer dimensions in an SVG sheet |
| [`src/mockups/vehicle-artwork.js`](../src/mockups/vehicle-artwork.js) | Brand logos for vehicles, fleet layout, wrap graphics, brand patterns, backdrops |
| [`src/mockups/vehicle-livery.js`](../src/mockups/vehicle-livery.js) | Brand liveries: checks (run by `validateBrand`) and livery → mockup |
| [`src/mockups/models/`](../src/mockups/models/) | The downloaded models and `NOTICES.md` |
| [`scripts/vehicle-model.mjs`](../scripts/vehicle-model.mjs) | Inspects a GLB before adding it |
| [`scripts/render-model-previews.py`](../scripts/render-model-previews.py) | Blender source-model renders and checksum provenance for catalogue previews |
| [`test/imported-pickup.test.js`](../test/imported-pickup.test.js) | Original GLB checksum/bounds, source-node preservation, bed floor and six-surface raycast checks |
| [`test/model-preview.test.js`](../test/model-preview.test.js) | Actual-mesh software rendering, depth, projection, UVs, decals and pickup cover restoration |
| [`test/vehicle-mockups.test.js`](../test/vehicle-mockups.test.js) | Existing placement, validation, artwork, livery and legacy geometry tests |
| [`test/vehicle-configuration.test.js`](../test/vehicle-configuration.test.js) | Legacy component options, cavity geometry and retained surface contracts |
| [`test/vehicle-layers.test.js`](../test/vehicle-layers.test.js) | Layer migration, retention, independent edits, versions and recovery |
| [`test/mockup-project-store.test.js`](../test/mockup-project-store.test.js) | Metadata and failure handling; real persistence is exercised in browser acceptance |
| [`docs/vehicle-asset-intake.md`](vehicle-asset-intake.md) | Preparation and acceptance requirements for an actual vehicle asset |
| [`test/browser/vehicles.check.mjs`](../test/browser/vehicles.check.mjs) | Browser check of the imported catalogue's areas and wraps, with source and renderer evidence |
| [`test/camera-views.test.js`](../test/camera-views.test.js), [`test/stage-settings.test.js`](../test/stage-settings.test.js) | Framing against three.js's camera, the cube and its keys; settings, their light and the unchanged plain backgrounds |
| [`test/browser/viewpoint.check.mjs`](../test/browser/viewpoint.check.mjs) | View cube, presets, settings and PNG transparency in a browser |
| [`test/vector-view.test.js`](../test/vector-view.test.js), [`test/browser/vector.check.mjs`](../test/browser/vector.check.mjs) | Paper to metres and back; editing on the drawing by mouse, keyboard and touch, in Vehicles and Clothing |
| [`test/browser/vehicle-layers.check.mjs`](../test/browser/vehicle-layers.check.mjs) | Source cover/elevation workflow, layer preservation, real project conflicts, exports and explicit legacy JSON recovery |

## Province of British Columbia fleet example

Open the [1977 Province fleet](https://projects.ahmadjalil.com/brandkit/?brand=bc-province-1977&view=vehicles) or choose **Open the G17 pickup** on the Province overview. These examples carry the Province's markings, so other brands do not list them; **Product → Marked examples** opens the same vehicles with the selected brand's own logo. Overview, Setup and guide links open independent copies. **Vehicles** resumes your last draft. A new Province workspace opens the red V08 pickup. Its seven layers include separate door and tailgate artwork, unit numbers and a reflective strip pattern. The G17 example retains the charcoal paint and six markings of the reconstructed General Manual drawing. Explicitly hiding Vehicles in Brand settings also hides these links.

**Product** lists 12 designs in the colours of the Vehicle Manual. **Configure → Guide colours** applies a reference paint scheme to the body and cargo box while keeping the artwork and camera. This also works with an existing saved draft. To replace the whole design, choose a card or use **Manual artwork → Apply period markings**.

Select a signature or unit number directly on the vehicle in 3D or a parallel view. **Artwork colour** applies a single ink to that layer. Pick a swatch, use the colour picker or enter a six-digit hex value. **Restore original** returns to the original artwork, including multicolour logos. Use the layer list to select by name or unlock a layer. Save the mockup to keep the editable design. The new ink follows the artwork into the PNG, GLB and SVG exports.

Choose **Manual artwork** for the other views, including G17 and V09. The 32 illustrated vehicle templates cover 33 studies because V14 includes both the tractor and the coupled rig. In the Province guide, select a vehicle drawing for the matching camera. The template links below the page still open the 2D artwork.

On the pickup, **Compare models** shows a reference beside the editable vehicle. Choose the 1967 long bed or 1970 pickup and select a three-quarter, rear, side or door view. The reference stays fixed as you rotate the study. **Match angle** restores the camera. Closing the comparison leaves that viewpoint available for **Convert to SVG**.

**Review → BC fleet examples** contains the [portable brand pack](../public/examples/bc-province-1977/bc-province-1977-fleet.zip), offline studio, fleet archive and [pickup comparison](../public/examples/bc-province-1977/C10-comparison.pdf). These are snapshots of the original examples. Use **Save mockup**, **Convert to SVG** or **Download GLB** to export your own changes. The published catalog pack works directly with Brandkit’s built-in studies. The portable pack also contains all twelve starting projects as saved vehicle guides.

Run `npm run build` and `npm run test:province-fleet:browser` to check the portable pack. Set `BC_FLEET_PACK` to the path of an earlier catalog ZIP to check both versions in isolated browser sessions.
