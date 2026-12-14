# Vehicle models: sources and licences

The legacy work truck (with a canopy or a service body) is drawn in code for brandkit
(`../work-truck.js`) and has no third-party source or licence. The vehicle mockups also use
the imported models below. brandkit loads each GLB as
stored here; the SHA-256 of each is recorded in `../vehicle-models.js`. The models' licences
cover the models only: they do not license, and are not licensed by, any brand's artwork placed
on them.

## Crew-cab pickup (`crew-cab-pickup.glb`)

Title: Crew-cab pickup with tonneau cover
Creator: Innerscene Corp
Source: https://www.innerscene.com/tools/library/3d-parts/crew-cab-pickup-with-tonneau-cover-059c14f0
Download source: https://files.innerscene.com/library/crew-cab-pickup-with-tonneau-cover-059c14f0/45fab96253a89fc6adf1/crew-cab-pickup-with-tonneau-cover.glb
Downloaded: 2026-11-20
Licence: CC0 1.0 Universal
Licence URL: https://creativecommons.org/publicdomain/zero/1.0/
SHA-256: `faa7a63c8cde051e41b3c90d3d9afc1afb25e60735f5b4508c401554eaa84fb2`

This file is the original downloaded GLB, renamed without changing its bytes or mesh geometry.
The GLB's copyright field identifies Innerscene Corp and includes its CC0 dedication. It
contains 364 meshes, 146,508 triangles and embedded materials and textures. The native mesh
uses metres with Y up and the front facing negative X. Inspection of its transformed vertices
gives an overall envelope of approximately 5.691 m long, 2.320 m wide (including mirrors) and
1.960 m high (including the antenna). These measured visualization bounds differ from the
rounded dimensions on the source page; neither is a manufacturer specification or a fitted
wrap template. The asset is an unbranded pickup, not a Ford F-150 or Toyota Tacoma model.

The application normalises its display orientation and size, changes the body paint and
glazing materials, and adds separate artwork decals. Its open-bed configuration hides only
the source's `Seated retractable tonneau` and eighteen `Tonneau slat` mesh nodes through
`../imported-pickup.js`; showing them restores the original tonneau configuration. The bed
floor, walls and tailgate are original source geometry in both configurations. No canopy,
rack, alternative side panels or substitute vehicle geometry are generated for this asset.
Any derived orthographic views and
thumbnails are renders of this same source mesh, with no substitute drawn vehicle silhouette.
Preserve this source record when redistributing the file or its derived views.

## Four-door hatchback (`shc-hatchback.glb`)

Title: SHC MC Free Promotion Car
Creator: denniswoo1993 / SHCreations
Creator page: https://sketchfab.com/denniswoo1993
Original model: https://sketchfab.com/3d-models/shc-mc-free-promotion-car-cfaabdec76a74b68a48ba5657b6d9aee
Licence: Creative Commons Attribution 4.0 International (CC BY 4.0)
Licence URL: https://creativecommons.org/licenses/by/4.0/
Legal code: https://creativecommons.org/licenses/by/4.0/legalcode

The original glTF download was repackaged as a self-contained GLB without changing its mesh
geometry; the GLB keeps its original `asset.extras` author, title, source and licence record.
The mockups normalise its display size and orientation, change its body paint and glazing
materials, and add separate decals of a brand's artwork. These are adaptations. The original
creator does not endorse the mockups or any branding placed on the model. Keep this attribution
when sharing the model or an adaptation: the mockups show the credit beside the model, and every
exported PNG of this model carries a compact creator and licence credit.

## Lightweight SUV (`suv-original.glb`)

Title: SUV / suv-original.glb
Creator: Innerscene Corp
Source: https://www.innerscene.com/tools/library/3d-parts/suv-dc972cab
Download source: https://files.innerscene.com/library/suv-dc972cab/fe9e6d452331cda7d3f7/suv-original.glb
Licence: CC0 1.0 Universal
Licence URL: https://creativecommons.org/publicdomain/zero/1.0/

The original GLB's copyright field states: "Authored by Innerscene Corp (innerscene.com). Public
domain: dedicated under CC0 1.0 Universal, https://creativecommons.org/publicdomain/zero/1.0/.
Free to use, modify and redistribute for any purpose, with no credit required."

The mockups change its display scale, orientation and body colour, and add separate decals. The
stored geometry is unchanged. It is nominal visualisation geometry, not a manufacturer's wrap
template.

## Compact SUV (`generic-compact-suv.glb`)

Title: Generic compact SUV / generic-compact-suv.glb
Creator: Innerscene Corp
Source: https://www.innerscene.com/tools/library/3d-parts/generic-compact-suv-9f157ee5
Download source: https://files.innerscene.com/library/generic-compact-suv-9f157ee5/fbafbd81b04c3d969f9c/generic-compact-suv.glb
Licence: CC0 1.0 Universal
Licence URL: https://creativecommons.org/publicdomain/zero/1.0/

The original GLB carries the same Innerscene CC0 dedication as the lightweight SUV. The mockups
change its display scale and body colour, drop the paint material's orange base-colour texture
so the body can be recoloured, and add separate decals. Its other materials and the stored mesh
geometry are unchanged.

## Three.js

The renderer is Three.js 0.187.0 (https://threejs.org/), MIT licence, installed as an npm
dependency; its licence travels with the package.

## Brandkit vehicle studies

Brandkit built the following meshes from cross-sections, wheel positions and trim geometry
in [build-fleet.mjs](../../../scripts/build-fleet.mjs). Run `npm run models:fleet` with
ImageMagick installed to rebuild the GLBs and thumbnails. Check the resulting digests against
`vehicle-models.js` before distributing a changed asset.

| File | Drawing references | Target dimensions in metres |
| --- | --- | --- |
| `sprinter-144.glb` | [Mercedes-Benz Sprinter Cargo Van](https://www.mbvans.com/en/sprinter/cargo-van), [high roof side view](https://www.mbvans.com/content/dam/mb-vans/myco/my25/sprinter/cargo/Cargo_144WB_HighRoof.png) | 5.944 long × 2.337 across mirrors × 2.720 high. Wheelbase 3.658. Rounded from 234, 92, 107 and 144 inches. |
| `model-3.glb` | [Tesla Model 3 owner’s manual, exterior dimensions](https://www.tesla.com/ownersmanual/model3/en_us/GUID-56562137-FC31-4110-A13C-9A9FC6657BF0.html) | 4.720 long × 2.089 across mirrors × 1.440 high. Wheelbase 2.875. Front overhang 0.868. |

These original models contain no manufacturer artwork or CAD. Names identify the references.
Glazing, seams, trim, panel curvature and safe areas are illustrative. Neither vehicle has been
checked against a production template or approved by its manufacturer.

## Freight studies

Brandkit built the four freight meshes and drew the corresponding elevations using the 1977 *Province of British Columbia Visual Identity Program* as a visual reference. Product presets use the selected brand’s artwork. Manual presets use the reconstructed historical identity. The original Ministry of Agriculture marks and page scans are absent from the mesh files.

| Model | Visual references | Assumed scale in metres |
| --- | --- | --- |
| `semi.glb` | [General Manual G16, printed page 14](https://projects.ahmadjalil.com/PofBC/?view=guides&guide=general&page=G16) | 15.18 long × 4.45 high |
| `tractor.glb` | [Vehicle Manual V14](https://projects.ahmadjalil.com/PofBC/?view=guides&guide=vehicle&page=V14) | 5.35 long × 3.16 high |
| `trailer.glb` | [Vehicle Manual V15](https://projects.ahmadjalil.com/PofBC/?view=guides&guide=vehicle&page=V15) | 12.20 long × 4.11 high |
| `box-truck.glb` | [General Manual G17, printed page 15](https://projects.ahmadjalil.com/PofBC/?view=guides&guide=general&page=G17) and [Vehicle Manual V13](https://projects.ahmadjalil.com/PofBC/?view=guides&guide=vehicle&page=V13) | 8.56 long × 3.94 high |

The drawings show multiple viewpoints and give marking instructions. Overall vehicle dimensions, concealed surfaces and trim are estimates. Confirm the vehicle and installer’s measurements before production.

## Period vehicles and equipment

The mesh profiles, surface anchors and preview renders are original Brandkit reconstructions. The 1977 *Province of British Columbia Visual Identity Program* provides the illustrated references. The identity artwork comes from the reconstructed General and Vehicle Manual pages in `manuals/bc/pages`. Historical provincial symbols and signatures are reproduced for reference. Their inclusion does not grant permission to use them as a new identity.

| Assets | Pages | Estimated model length |
| --- | --- | --- |
| `g16-van` | G16, V10–11 | 5.18 m |
| `g17-pickup` | G17, V08–09 | 5.50 m |
| `g17-sedan` | G17, V06–07 | 5.48 m |
| `g17-box` | G17, V12–13 | 7.75 m |
| `v15-trailer`, `v15-flatbed` | V15 | 7.74 m |
| `v16-backhoe` | V16 | 7.81 m |
| `v17-compressor`, `v17-grader`, `v17-crawler` | V17 | 3.96, 7.83 and 4.72 m |

The V15 detached trailer follows the shorter illustrated body. Existing 40-foot projects use `trailer`. The articulated tractor and trailer (`semi`) also supply the reversed view on V03. The V14 isolated tractor uses the exposed cab and chassis from that page.

## Photo references

These Wikimedia Commons photos are comparative references for the G16 and G17 studies. The manual does not identify a make or year. Local copies have been resized and converted to WebP. The credited licences apply to the photos.

| Photograph | Author | Licence |
| --- | --- | --- |
| [1979 Ford Chateau Club Wagon Van (rear).jpg](https://commons.wikimedia.org/wiki/File:1979_Ford_Chateau_Club_Wagon_Van_(rear).jpg) | Greg Gjerdingen | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) |
| [Ford Econoline 3rd-gen (rear).jpg](https://commons.wikimedia.org/wiki/File:Ford_Econoline_3rd-gen_(rear).jpg) | Oq10pass | [CC0](https://creativecommons.org/publicdomain/zero/1.0/) |
| [Kenworth K100 MD1.jpg](https://commons.wikimedia.org/wiki/File:Kenworth_K100_MD1.jpg) | Acroterion | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| [International TranStar II COE 2.jpg](https://commons.wikimedia.org/wiki/File:International_TranStar_II_COE_2.jpg) | Greg Gjerdingen | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) |
| [Henry Ford Museum August 2012 40 (1974 Ford C-700).jpg](https://commons.wikimedia.org/wiki/File:Henry_Ford_Museum_August_2012_40_(1974_Ford_C-700).jpg) | Michael Barera | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| [Ford C Series blue box truck.jpg](https://commons.wikimedia.org/wiki/File:Ford_C_Series_blue_box_truck.jpg) | TKOIII | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| [1977 Chevrolet C10 - 01.jpg](https://commons.wikimedia.org/wiki/File:1977_Chevrolet_C10_-_01.jpg) | Oleg Yunakov | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| [1973 Chevrolet C10 Custom Deluxe in Bright Turquoise, Rear Right, 08-12-2022.jpg](https://commons.wikimedia.org/wiki/File:1973_Chevrolet_C10_Custom_Deluxe_in_Bright_Turquoise,_Rear_Right,_08-12-2022.jpg) | Elise240SX | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| [1970 Chevrolet C10 pickup truck, "One nasty lil truck", rear left side, Golden Super Cruise 2026-10-03.jpg](https://commons.wikimedia.org/wiki/File:1970_Chevrolet_C10_pickup_truck,_%22One_nasty_lil_truck%22,_rear_left_side,_Golden_Super_Cruise_2026-10-03.jpg) | Xnatedawgx | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| [1970 Chevrolet pickup truck, red, rear, Golden Super Cruise 2026-08-01.jpg](https://commons.wikimedia.org/wiki/File:1970_Chevrolet_pickup_truck,_red,_rear,_Golden_Super_Cruise_2026-08-01.jpg) | Xnatedawgx | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| [1979 Chevrolet C10 Scottsdale 6.5' Fleetside with Sport Package, rear right (Cruisin' the River Lowellville Car Show, June 19th, 2023).jpg](https://commons.wikimedia.org/wiki/File:1979_Chevrolet_C10_Scottsdale_6.5%27_Fleetside_with_Sport_Package,_rear_right_%28Cruisin%27_the_River_Lowellville_Car_Show,_June_19th,_2023%29.jpg) | MercurySable99 | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |

### C10 comparisons

The pickup comparison uses fixed renders of two reference models supplied for this study. The source meshes are excluded from the library, vehicle exports and example downloads. The side profiles and matched camera views illustrate differences in the cab, box and rear bumper.

- [1967 Chevrolet C10 Long Bed](https://sketchfab.com/3d-models/1967-chevrolet-c10-long-bed-69376409f80f4ad29791b56bc43836ca) by ElCapitan3D
- [1970 Chevrolet C10 Pickup](https://sketchfab.com/3d-models/1970-chevrolet-c10-pickup-60298384cf42465fa0878a30d4b2916a) by 1518vladimir

The authors retain rights to the reference models. Brandkit's G17 study is built independently from procedural body panels in `scripts/period-bodywork.mjs`.
