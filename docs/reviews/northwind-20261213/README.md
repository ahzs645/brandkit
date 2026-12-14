# Northwind page review

13 December 2026 · [Compare the 12 mockups](../../examples.md)

Northwind now exposes 19 sections by default. The earlier 21-section review also included Products setup and an empty Client pack. Products is available in Edit brand. Client pack appears with a second brand. The review used Chromium at 1440 × 960 and 390 × 844, with the software 3D renderer. The narrower layout is a browser simulation. Hardware WebGL, physical devices and production tolerances need separate checks.

## Findings and changes

| Area | What got in the way | What changed |
| --- | --- | --- |
| Navigation | The tab strip hid tools on smaller screens. Resizing could push even the selected page off screen. | **All sections** groups tools by task and searches descriptions. The active tab stays visible after resizing. |
| Sharing | The Share dialog could offer a start page that the receiving brand could not show. | Start pages use the approved brand’s available sections. The directory in a shared link excludes workshop and mockup tools. |
| Overview and new brands | Starter placeholders made the finished sample hard to distinguish from a blank brand. | Northwind has a fictional mission, audience, usage examples and press answers. New brands keep editable placeholders. |
| Brands and Client pack | An empty list and a second-brand prerequisite left the next action unclear. | The library identifies the built-in example. Client pack explains the two roles and offers **Manage brands**. |
| Mockups | There was no way to compare the same brief across all three studios. | Four named briefs repeat across the studios. Northwind shows actual exported thumbnails. Other brands can provide their own designs or try generated layouts. |
| Vehicles | The catalogue had four selectable models, but schema guidance started with a retired truck. The first draft could be missing until an edit. The hatchback’s mirror interfered with lettering. | A current pickup leads the guide. A new draft saves after a successful load. The hatchback logo sits lower. Hood artwork gets an overhead review view. |
| Clothing | A single hoodie could not demonstrate centre printing. A front/back proof omitted sleeve decoration. A resize during loading could crop the first render. | The polo and T-shirt have their own placement areas. A centre print stays unplaced when switching to a zipped garment. Review sheets include decorated sleeves and show patch allowance for a single sleeve. Camera framing waits for the mesh. |
| Reference material | Finding the relevant uniform or vehicle diagram required knowing the right book. | The studios link to the Province and Hydro examples. The manual viewer honours an explicitly requested book outside a brand’s usual family. |

## Follow-up changes

The tab strip now prioritizes identity, mockups and the current section. On phones the current section sits beside **All sections**. Brand content, existing drafts and explicit preferences determine which tools appear. Clothing, Vehicles and Devices group settings by task. The app uses the same keyboard-accessible dropdown in all three studios, the guide builder, the manual editor and product setup.

**Configure → Background** adds custom colours and transparent PNGs for vehicles and garments. **Flat SVG** turns the configured vehicle into five manual views with separate vector artwork and body groups. The chart and individual views are illustrative. Published dimensions and limitations are listed in the [asset notes](../../../src/mockups/models/NOTICES.md).

## Coverage and decisions

- **Identity and graphics** included Overview, Logos, Products, Colour, Typography, Patterns, Imagery, Web and Maps. The pattern selector exposed 11 examples. The standalone Astryx sample also passed its package checks and four browser journeys.
- **Mockups** covered the four original vehicles, the new Sprinter and Model 3 studies, three garments at five preview sizes, and 102 device frames across the seven scene choices. The 12 exported JSON projects were reopened and saved again. Their artwork layers or screen slots, model or preset, and relevant paint and wrap settings matched.
- **Documents and files** included Templates, Documents, Client pack, Guide and Download kit. All eight template choices were exercised. The Province compact, handbook and standards recipes produced 6, 11 and 13 pages respectively. The Hydro adaptation is covered by the guide template tests.
- **Workshop** included Brands, Edit brand, New brand and Manual library. Both the SVG and thumbnail for each of the six books’ 156 pages decoded. The check established that the pages load. Individual historical instructions were outside the editorial review. The original manuals are unchanged.

The separate First Form provider pack is needed to reproduce the managed-site handover end to end. Northwind does not expose brand-specific revision, department, motion, printer or extension pages, so those pages were outside the visual walkthrough. See [library choices](../../examples.md#library-choices) for asset sources and when an exact model is needed.
