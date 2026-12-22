# Notices for print colours

| Files | What they are | Source and terms |
| --- | --- | --- |
| `lcms/lcms.min.js`, `lcms/lcms.wasm` | Little CMS built for the web | [lcms-wasm](https://github.com/mattdesl/lcms-wasm) 1.0.5 by Matt DesLauriers, MIT (`lcms/LICENSE.md`), unchanged but for the line naming its source map. [Little CMS](https://www.littlecms.com) by Marti Maria, MIT |
| `profiles/*.icc` | Printing profiles for coated paper, uncoated paper and newsprint | [colord](https://github.com/hughsie/colord), offered as free of known copyright restrictions (CC0) |

The profiles `GRACoL_TR006_coated.icc` and `SNAP_TR002_newsprint.icc` are derived from the characterization data
of CGATS Technical Reports TR 006 and TR 002, published by NPES.

The files are copied here rather than installed because the npm package also asks for a test runner and
its hundred dependencies. To update them, copy `dist/lcms.min.js`, `dist/lcms.wasm` and `LICENSE.md` from a newer
release and run `node --test test/print-colour.test.js`.
