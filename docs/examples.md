# Northwind in use

Choose **All sections** to find a task. If a section is missing, enable it for that brand in **Edit brand**. In **Vehicles** or **Clothing**, open **Product** and select the same example name in each studio. In **Devices**, choose **Product → Brand mockups**. Open **Configure** for the scene or **Screens** for individual frames. Save your current mockup first if you want a separate copy. Each studio keeps its own draft.

| Brief | [Vehicles](vehicles.md) | [Clothing](apparel.md) | [Devices](devices.md) |
| --- | --- | --- | --- |
| **Field service** | ![White pickup with lettering on both doors](../src/mockups/examples/northwind/vehicles-field-service.webp) Both cab doors carry the fleet lettering. The rear sweep leaves room for it. | ![Green zip hoodie with a small white logo](../src/mockups/examples/northwind/clothing-field-service.webp) A 92 mm embroidered logo clears the zip. | ![Desktop, tablet and phone](../src/mockups/examples/northwind/devices-field-service.webp) Compare horizontal and stacked logos across three screens. |
| **Client visits** | ![Green Model 3 with a white door mark](../src/mockups/examples/northwind/vehicles-client-visits.webp) Each front door carries a white logo. | ![Pale polo with a chest logo and sleeve patch](../src/mockups/examples/northwind/clothing-client-visits.webp) Check the chest logo from the front and the badge from the left sleeve. | ![Laptop and phone](../src/mockups/examples/northwind/devices-client-visits.webp) A 4∶3 slide pairs the laptop and phone. |
| **Event team** | ![Compact SUV with stripes](../src/mockups/examples/northwind/vehicles-event-team.webp) Compare the logo position with the start of the stripes. | ![T-shirt with a central logo](../src/mockups/examples/northwind/clothing-event-team.webp) Switch from the 235 mm front print to the 105 mm back badge. | ![Three phones in a square](../src/mockups/examples/northwind/devices-event-team.webp) Add three screenshots in order for a square post. |
| **Site crew** | ![White Sprinter with cargo panel and hood lettering](../src/mockups/examples/northwind/vehicles-site-crew.webp) Open **Vector** and check **Above** for the hood logo. | ![Dark hoodie from behind](../src/mockups/examples/northwind/clothing-site-crew.webp) The back print sits below the hood. Switch to **Front** for the patch. | ![Tablet in landscape orientation](../src/mockups/examples/northwind/devices-site-crew.webp) Place a transparent tablet cutout on a report cover. |

The Sprinter and Model 3 are original Brandkit studies. The pickup and compact SUV are by Innerscene (CC0). The zip hoodie is by Elvaerwyn (CC-BY), the polo by Namuhekam (CC0) and the T-shirt by MakeHuman, edited by Elvaerwyn (CC0). Brandkit changed colours and projected the artwork. Retain the [vehicle](../src/mockups/models/NOTICES.md) and [garment](../public/models/apparel/NOTICES.md) credits when reusing renders.

## What to check before approval

1. **Product** sets the model. A **design** also sets colour, artwork and placements. Choosing a design replaces the current composition. Changing only the model keeps existing layers, including ones it cannot show.
2. **Configure** sets the garment colour and preview size or the vehicle's paint, cover and wrap. Both studios let you choose a background or export a transparent PNG. A **wrap** is a graphic across body panels. **Lettering** is separate artwork placed on a specific panel.
3. **Artwork** sets each logo, measurement and location. **Hidden** layers have been switched off. **Unplaced** layers lack a compatible surface or do not fit. Restore the earlier model or move or resize the artwork before approval.
4. **Review** lists the visible artwork, any exceptions and dimensions in millimetres. Check both sides and the relevant sleeve or hood views. Confirm dimensions and decoration with the supplier before ordering.
5. **Save mockup** downloads editable JSON. **Export PNG** captures one view. In Vehicles and Clothing, **Vector** gives you a flat drawing with separate body and artwork groups, which you can also edit on. A **review sheet** collects several views and layer measurements in an SVG. Named projects and drafts remain in the current browser.

## Other examples to try

| Task | Where to look | What to check |
| --- | --- | --- |
| Identify the right artwork | Overview, Logos, Products, Colour, Typography | Compare the parent and product lockups, reverse marks and type specimens on their intended background. |
| Apply an identity | Patterns, Imagery, Maps, Web | Try the 11 pattern options. Compare a tile with a fixed composition, try a crop and review map labels and interface colours. The [Astryx example](../examples/astryx/) applies the identity to real components. |
| Prepare a deliverable | Templates, Documents, Client pack, Guide, Download kit | Select one of eight templates. Try the four document formats. Northwind’s guide has eight authored pages and a generated page on logo misuse. Client pack needs a second brand for the provider. The [guide recipes](../examples/guide-templates/) vary the page selection and layout. |
| Set up or maintain a brand | Brands, Edit brand, New brand, Manual library | Start a separate brand for experiments. The six historical books provide 156 reference pages. Their measurements and names belong to their original programmes. |
| Reuse content outside the app | [Recipes](../examples/recipes/) and [managed site](../examples/managed-site/) | Trace a publication brief or a managed-site handover. The latter requires the First Form provider pack to build end to end. |

## Library choices

- **Vehicles** — retain Three.js, GLTFLoader and DecalGeometry. The same meshes support draggable placements, projections and exports in the WebGL and software renderers. Use [Innerscene](https://www.innerscene.com/tools/library/3d-parts/) for generic CC0 candidates. For a specific fleet, require a matching model, year, body, access rights and dimensions as in the [intake checklist](vehicle-asset-intake.md).
- **Clothing** — use [MakeHuman Shirts 01](https://static.makehumancommunity.org/assets/assetpacks/shirts01.html) for the two new CC0 options. [Shirts 02](https://static.makehumancommunity.org/assets/assetpacks/shirts02.html) supplies the credited hoodie. Each new blank needs a tested set of decoration areas. A work jacket would add a useful outerwear example.
- **Devices** — retain the 21 built-in frames, 50 from Open Device Frame, 20 from Devices.css and 11 from React MockFrame. Start with the built-in frames for mixed-device scenes and use a named frame where the cutout or screen shape matters. Check [licences](devices.md#where-the-frames-come-from) before redistributing.

See the [page review](reviews/northwind-20261213/) for findings, fixes and verification limits.

## Maintaining the examples

The [Northwind file](../brands/northwind/brand.json) contains the complete `vehicles.liveries`, `apparel.designs` and `devices.mockups` definitions. Brands without their own sets can opt into the [generated examples](../src/mockups/examples.js) from the corresponding panel. Their existing drafts take priority.

Run `npm run make:example` after changing the generator. Build the app, run `UPDATE_PREVIEWS=1 npm run test:examples:browser` with Chromium and ImageMagick available, then rebuild to bundle the new previews. Run `npm run test:sections:browser` to check the section directory, responsive navigation, links into the manuals and shared view.
