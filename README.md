# Second Life

**When recycled material is softer, a part needs more of it to bend the same amount. Does it still win on embodied carbon?**

Interactive 2D finite-element topology optimisation and embodied carbon calculator across three structural parts and four engineering materials: [Live site](https://aarav-nagar.github.io/remelt/).

## What it does

- **Interactive topology + bending bench:** View the carved recycled vs virgin silhouettes overlaid on the design plate, adjust the load or bending limit, switch between **cut-off ("scrap comes free")** and **open-loop shared** carbon rules, or drag/arrow-key the load and support pins to re-optimise live in a browser Web Worker.
- **Pre-registered study ([ANALYSIS.md](ANALYSIS.md) -> [FINDINGS.md](FINDINGS.md)):** Evaluates `594` parameter combinations across a shelf bracket, bike rack arm and small footbridge beam in polypropylene (PP), HDPE, Aluminium 6061 and structural steel, plus all `53 x 37 = 1,961` individual PP data sheets from Stoll & Sängerlaub (2021).
- **Verified mechanics:** Uses Q4 plane-stress finite elements (`fem.js`) and SIMP topology optimisation (`topopt.js`, after Sigmund 2001 and Andreassen et al. 2011), validated against published MBB benchmarks (`0.019%` on `150x50`, `0.0009%` on `180x60`) and Timoshenko beam hand calculations (`-0.53%` at `160x40`).

## Key findings

- **Recycled wins `594 / 594` pre-registered combinations.** Even where recycled blow-moulding HDPE is ~7% softer (`926.5` vs `998.5` MPa) and needs `9–11%` more mass (`206.7 g` vs `189.1 g` on the shelf bracket), its lower production carbon cuts total CO2e by **`67.6%`** (`0.116` vs `0.357` kg CO2e) under cut-off accounting.
- **PP data-sheet matrix (`1,961` pairings per part):** Recycled PP wins **`97.5%–98.1%`** of pairings under cut-off and **`85.6%–88.2%`** under shared accounting; virgin wins only in outlier pairings combining unreinforced soft recycled batches (`223–625 MPa`) with stiff virgin batches (`2,300–2,500 MPa`).
- **Limits:** 2D linear elasticity only; thin `1.5–8 mm` metal webs omit buckling, yield strength, fatigue, creep and fasteners. Different materials use different plate thicknesses, so comparisons are virgin vs recycled within each material rather than across materials.

## Run tests & serve locally

```bash
npm test          # 7 unit & verification tests (Node 22)
npm run check     # Playwright end-to-end check at 1600px, 375px and 320px
npm run serve     # Serve docs/ locally at http://localhost:8000
```

## AI & authorship disclosure

Built at Aarav Nagar's request with coding and verification assistance from Claude Code (Anthropic) and Gemini (Antigravity). The demo video narration uses Piper TTS (computer-generated voice). Material data citations and exact numbers are documented in [`docs/js/materials.js`](docs/js/materials.js) and [`FINDINGS.md`](FINDINGS.md). License: MIT ([LICENSE](LICENSE)).
