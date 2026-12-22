# The interface: loading, drawing and scrolling

Shared rules for anything added to the app, so that it stays quick and nothing jumps.

## Waiting

Use `<Loading>` (`src/ui/Loading.jsx`) wherever something is on its way. It has the shape of what is
coming, waits a moment before it shows so that a quick load shows nothing, and is read out as its `label`.

| `shape` | For |
| --- | --- |
| `section` | A whole section |
| `pages`, `page` | A grid of pages, or one (`ratio`: width over height) |
| `stage` | A box that already has its size: a map, a player. `cover` lays it over a 3D stage |
| `line` | A line of text in a panel |

- Sections are made with `section()` (`src/app/sections-loader.js`), not `lazy()`: it fetches them as a
  pointer or the keyboard reaches their tab. `go()` changes section in a transition, so the last section
  stays until the next can be shown whole.
- A section that fails is caught by `SectionError`, which offers to load the page again.
- Do not draw brand pages before `fonts` is there: they would be drawn twice.

## Drawing

- `useSvgUrl` / `<SvgImage>` give an SVG one address wherever it is shown, ready in the same render.
- `<LazyPage>` and `<LazyImage>` (`src/ui/LazyPage.jsx`) draw a page once it is near the screen.
- `soon(task)` (`src/ui/draw-queue.js`) draws between frames; `later(task)` only while the browser is
  idle. Checking a whole book, or making the next page ready, belongs in `later`.

## Scrolling

`overlayScroll()` (`src/ui/overlay-scroll.js`), started once by the app, puts scrollbars over the content
where the system's would take width. New scrolling boxes need nothing: `overflow: auto` is enough. Do not
use `scrollbar-gutter` or style scrollbars. A box that must keep the system's bar has `data-plain-scroll`.
High contrast mode, phones and systems whose own bars already float are left alone.

`npm run test:smooth:browser` checks all of this.
