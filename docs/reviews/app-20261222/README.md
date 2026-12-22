# App review, 22 December 2026

Every section was used at 1440 × 900 and 390 × 844 (touch), with spot checks at 768 and 320 and in dark mode, on
northwind and four brand packs. The tables list what got in the way and what changed. "Proposed" means not done.
Heights in screens are 900 px on desktop and 844 px on a phone.

## What was missing

| Added | Where |
| --- | --- |
| **Brand rules**: the advice a brand book gives (voice, naming, clear space, minimum sizes, placement, grids, accessibility, legal and more), 25 topics, each optional | `src/engine/guidance.js`, Brand rules section, `brand.guidance` |
| **Guidebook**: the whole guide as 49 separate sections drawn in any of 16 layouts, for any brand | `src/engine/guidebook/`, Guidebook section, [`docs/guidebook.md`](../../guidebook.md) |
| **PowerPoint** export with editable text, shapes, theme and embedded fonts | `document-kit/pptx`, `src/export/guidebook-pptx.js` |
| **RAL paint values** beside Pantone and CMYK, and **Other subjects**: pages of a brand's own, such as hoardings or sound | `print.ral`, `guidance.more` |
| **A second drawing for dark grounds**, for a logo or symbol that recolouring cannot serve | `colourways` on `signatures`, `symbol` and `symbols` |
| **Clear space and smallest size per version**, with sides that may differ | `guidance.clearSpace.items`, `guidance.minimumSizes`, the Logos section and the *Clear space by version* page |
| **Second marks**, such as an app icon, with their own space, size, grounds, do and don't | `guidance.marks`, the Logos section and the *Second marks* page |
| Eight more misuse rules a brand can switch on | `src/engine/misuse.js` |

## Next, in this order

1. **Tint steps in the brand's own percentages.**
2. **Section titles in the brand's own words and spelling** for chapters, as sections already have.
3. **A second drawing for typeset wordmarks**, which signatures and symbols already have.

## App shell

| What got in the way | What changed | Where |
| --- | --- | --- |
| The tab strip showed only the current section on a phone and left about 250 px empty; every move went through All sections. | Neighbouring sections show either side and the strip scrolls, with faded edges. **This reverses a deliberate choice in commit 569959e.** To undo it, delete the `.sections-row .tabs` rules in `identity.css`. | Phone |
| Opening Motion could leave its tab off screen once the neighbours were showing. | The strip centres again when the Motion tab arrives. | Both |
| All sections opened the keyboard over a long one-column list. | The current section takes focus. Names are two across; descriptions show only while searching. Desktop still focuses the search. | Phone |
| The share link and Copy were below two long lists. | Link and Copy come first, the lists after. | Both |
| Copying a colour gave no sign it had worked. | A short message names the copied value and is announced to screen readers. If the browser refuses, it shows the value instead. | Both |
| Pages had no h1 and the browser title never changed. | A hidden h1 on every view except Setup (which has its own), and a title of section, brand, app. | Both |
| Small grey text was 3.5 to 3.8:1. | Darkened in `app.css` (`--ink-faint`). | Both |


## Overview

| What got in the way | What changed | Where |
| --- | --- | --- |
| No route from the preview to the files. | "All logo files" and "Download the kit" under the stage; Colour and Typography headings link to their sections. | Both |
| A Province of British Columbia fleet panel on the sample brand's Overview, and the same examples in Vehicles and Setup for every brand. | Shown only for the Province. | Both |
| The tagline repeated the mission when they were the same; five background swatches had no name. | Repeat hidden; swatches named. | Both |
| Still long on a phone: 6.9 screens on northwind. | 4.0 screens. Long lists show their first entries with **Show all**; values and purpose open on a tap; swatches three across. A search still covers every account. | Phone |
| Overview did not open for a brand of signatures without `logoColours`, and a symbol without a `lockup` read "undefined px wide". | Both fixed; the symbol takes its colourway, and its space and size come from the brand rules. | Both |

## Logos, Signatures, SubLogos

| What got in the way | What changed | Where |
| --- | --- | --- |
| White artwork on white showed as an empty card with working downloads. | Each signature is measured against its ground and marked "Part of it is lost" or "Cannot be seen". Marks five cards on one of the five brands and none on the others. | Both |
| Names cut off with five colourways. | Full name, with the formats on their own line when the card is narrow. | Both |
| One icon per row; 32 px format buttons. | Two icons a row, 40 px buttons. Three brands went from 13.9 to 9.5 screens, 11.5 to 5.6 and 7.6 to 6.8. | Phone |
| Two-colourway brands got 660 px cards. | Same size as a three-colourway brand. 7.7 to 6.5 screens. A five-colourway brand grew from 4.3 to 4.6 because names and formats now stack. | Desktop |
| No way to reach a later part. | "On this page" strip under the masthead; parts stop below it. | Both |
| One pack's stacked logo on its own dark ground is faint but not marked: a higher contrast limit did not catch it. | Proposed: fix the artwork in the brand pack. | Both |
| SubLogos | Not changed or separately reviewed. | |

## Products

| What got in the way | What changed | Where |
| --- | --- | --- |
| With one product, "The family at a glance" and the family key repeated its card. | Both skipped for a single product. 1.7 to 1.2 screens on desktop, 2.3 to 1.8 on phone. | Both |
| A family of several products | Not looked at in a browser: none of the five brands has one. ProductEditor not reviewed. | |

## Colour

| What got in the way | What changed | Where |
| --- | --- | --- |
| RGB and CMYK values wrapped away from their labels. | One colour a row, swatch beside values, each value on one line. Three across at 768. | Phone, tablet |
| Chips and tints had no names; nothing said tints could be copied. | Named, with a line of instruction. | Both |
| Shade codes 10 px and contrast badges 9.5 px. | 11 px; shade codes 10.5 px on a phone, where five share a row. | Both |
| Long page. | "On this page" strip. | Both |
| 6.1 screens on a phone on northwind, 12.6 for the largest palette. | 3.0 on northwind. A colour shows its hex value and opens for the rest; shades and pairs show one colour at a time. | Phone |

## Typography

| What got in the way | What changed | Where |
| --- | --- | --- |
| Display and H1 looked the same size and were cut off, while the text said "shown at its largest". | Shown at their real phone size, wrapped, and described that way. | Phone |
| One brand listed renamed copies of its fonts from the card printer package. | Hidden here; the files are untouched. | Both |
| 23 px "Download font" links. | 40 px. | Phone |

## Patterns, Imagery, Motion

| What got in the way | What changed | Where |
| --- | --- | --- |
| Choosing a pattern scrolled about 1,100 px down with no way back. | "All patterns", previous and next on the chosen pattern. | Phone, tablet |
| Imagery policy and rules sat between the picture and its controls; checkerboard bands around the picture. | Controls follow the picture; bands gone. | Phone, tablet |
| Motion timing filled half the width; uneven notice spacing. | Full width; spacing evened. | Desktop |

## Web and Astryx

| What got in the way | What changed | Where |
| --- | --- | --- |
| 8 to 9 screens on a phone with no way through. | "On this page" strip: Theme, Set up, Tokens, Contrast, Files, Website components. | Both |
| Download theme touched the badges. | Gap added. | Phone |

## Download kit

| What got in the way | What changed | Where |
| --- | --- | --- |
| The Download button was at about 960 px, below the first screen. | Shorter cards and a download bar that stays in reach: 755 to 799 px of 844. | Phone |
| "What's inside" scrolled inside the page. | Runs its full length. One page grew from 2.1 to 2.4 screens. | Phone |

## Not reviewed

Organization, Revisions, ProductEditor and the drop overlay. None of the captured brands shows Organization.

## Everywhere
| What got in the way | What changed | Where |
|---|---|---|
| Faint text was 3.8:1 on white, 3.1:1 on selected rows | Darker faint ink, light and dark themes. Shared token, so it shows in every section | Both |
| Inputs under 16px make iPhones zoom in on focus | Controls are 16px and small controls 36px on touch screens. Shared token. The zoom itself was not tested on an iPhone | Phone |

## Templates
| What got in the way | What changed | Where |
|---|---|---|
| Filling in a card on a phone hid the card | A small card stays above the fields; pressing it opens the full preview | Phone |
| Typing a name while the front was showing changed nothing you could see | Focusing a field shows the side of the set that carries it | Both |
| "Clear every field" could not be undone | An Undo appears beside it | Both |
| The element list ran to 171 rows for the largest brand (page 7,577px tall on desktop) | First six, then "Show all 171 elements" (page 1,501px) | Both |
| The printer-website panel pushed content down | It is a closed disclosure | Both |
| Every phone keyboard was the plain one | Email, phone and web fields ask for their own keyboard | Phone |

## Template printer
| What got in the way | What changed | Where |
|---|---|---|
| Two rarely used buttons and a long introduction pushed the card down | Both are under More; shorter introduction | Both |
| Card not visible while filling in | Front and back stay at the top, smaller | Phone |

## Documents
| What got in the way | What changed | Where |
|---|---|---|
| Four equal actions, two of them obscure | Download Word is the main button; the two "open a file" actions are under Open. README and docs/recipes.md updated | Both |
| Gallery took about 340px before the document began | One row of small pages beside their descriptions | Desktop |
| Text was lost on reload | Kept per brand in this browser, with "Clear the text". The screenshot is not kept | Both |

## Client pack
| What got in the way | What changed | Where |
|---|---|---|
| Three equal actions stacked | Download pack is full width and first | Phone |
| "Start a new record" wiped everything at once | It asks first | Both |

## Vehicles, Clothing, Devices
| What got in the way | What changed | Where |
|---|---|---|
| The mockup scrolled away while its settings were being changed | A small live mockup stays under the task tabs; pressing it returns to the full one. The 3D camera is untouched | Phone |
| Switching task landed part-way down | A task opens at its start | Phone |
| Devices stage had empty checkerboard | No minimum height | Phone |
| 10 to 11px labels | 12px | Both |
| Proposed: remember which task was open | Not done; small gain | Both |

## Maps
| What got in the way | What changed | Where |
|---|---|---|
| Map and its colours were far apart | Side by side | Desktop |
| Themes files came before the map | Moved to their own panel at the end | Both |
| Copying a colour gave no answer | Uses the app's "copied" message | Both |
| Proposed: shorten the brand's own map notes above the map | Not done; that text comes from the brand | Phone |

## Guide, Guide builder, Manual library
| What got in the way | What changed | Where |
|---|---|---|
| Guide builder outranked Download | Download is the main button | Both |
| A failed download said nothing | It shows the reason. Not triggered in testing | Both |
| Page pickers showed raw `{copy.tagline}` | They show the finished title | Both |
| Back, breadcrumb and SVG links were about 20px tall | 40px on touch | Phone |

## Brands
| What got in the way | What changed | Where |
|---|---|---|
| Adding from a file was a text link far down the page | "Add from a file" is the main button at the top | Both |
| Brands were names only | Each row shows its logo | Both |

## Edit brand
| What got in the way | What changed | Where |
|---|---|---|
| Colours changed with nothing to judge them by | Up to four real templates redraw above the swatches and stay in view on a phone | Both |
| Save was far from most edits | One save bar stays in reach, says what is unsaved, and holds Discard | Both |
| Settings came before colours | Colours come first | Both |
| Apply for brand.json was always active | Active only when the text differs. The typed-JSON path was not tested | Both |

## Setup
| What got in the way | What changed | Where |
|---|---|---|
| 13,810px tall for northwind | Compact rows; 7,160px | Phone |

## New brand
| What got in the way | What changed | Where |
|---|---|---|
| "Create yourbrand" worked with no name | It asks for a name and goes to the field | Both |
| Preview hidden while editing | Logo and card stay above the form | Phone |
