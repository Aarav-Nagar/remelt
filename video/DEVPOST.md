# Second Life — Devpost Submission Copy

## Project Name
Second Life

## Elevator Pitch (< 140 chars)
Compare virgin and recycled plastics or metals carved to the same bending limit using live browser finite-element topology optimisation.

## Inspiration
Recycled plastic is often softer than virgin resin, so people wonder whether needing a thicker or heavier part cancels out the carbon savings from recycling. Rather than guessing from rules of thumb, Second Life solves the actual shape of the part for both materials under the exact same stiffness constraint.

## What it does
- Runs a real 2D plane-stress Q4 finite-element solver and SIMP topology optimiser directly in the browser (plus precomputed 14-point compliance curves for instant loading).
- Compares **virgin vs recycled** polypropylene (PP), high-density polyethylene (HDPE), Aluminium 6061, and structural steel across three parts: a 240 x 160 mm shelf bracket, a 400 x 120 mm bike rack arm, and a 3,000 x 500 mm footbridge beam.
- Lets you drag the load and support pins right on the drafting plate, change force and deflection limits, and toggle between **cut-off ("scrap comes free")** and **open-loop shared** carbon accounting rules.
- Reports the full pre-registered uncertainty sweep (`594` combinations) plus all `1,961` pairings of 53 recycled and 37 virgin PP data sheets from Stoll & Sängerlaub (2021).

## Key findings
- **Recycled wins 594 / 594 pre-registered combinations:** Even when recycled HDPE is ~7% softer (`926.5` vs `998.5 MPa`) and uses `9.3%` more mass (`206.7 g` vs `189.1 g` on the shelf bracket), its lower resin footprint cuts part emissions by **`67.6%`** (`0.116` vs `0.357 kg CO2e`) under cut-off accounting.
- **Unrestricted 53 x 37 PP sheet matrix:** Recycled PP beats virgin in **`97.5%–98.1%`** of pairings under cut-off (`1,912–1,924` of `1,961`) and **`85.6%–88.2%`** under shared accounting. Virgin wins only when a weak `223–625 MPa` recycled batch meets a stiff `2,300–2,500 MPa` virgin sheet.
- **Where sparse interpolation breaks:** Re-optimising at the exact target fill stays within `1.3%` on well-connected plastic trusses, but spikes (`+140%` on bridge PP, `>500%` on thin metal plates) near discrete `0/1` truss connectivity transitions — showing why live re-optimisation matters.

## How we built it
- Custom banded Cholesky finite-element solver (`docs/js/fem.js`) and density-filtered SIMP topology optimiser (`docs/js/topopt.js`, following Sigmund 2001 & Andreassen et al. 2011) running in pure ES modules and a Web Worker.
- Validated against published MBB benchmarks (`202.739` vs `202.7`, `0.019%` diff at `150x50`; `203.922` vs `203.92`, `0.0009%` diff at `180x60`) and Timoshenko beam hand calculation (`-0.53%` at `160x40`).
- Zero build step, static `/docs` site on GitHub Pages with offline bundled Barlow fonts.

## Limits & honesty
- 2D linear elasticity only: omits buckling (especially on thin 1.5–8 mm metal plates), yield failure, creep, fatigue, weathering and print anisotropy.
- Different materials use different plate thicknesses, so results compare virgin vs recycled within each material rather than ranking steel against plastic.
- Built at Aarav Nagar's request with coding/verification help from Claude Code and Gemini (Antigravity). Demo video voice is computer-generated (Piper TTS). No external user testing was claimed or run.

## Links
- Live app: https://aarav-nagar.github.io/remelt/
- Source & pre-registered study: https://github.com/Aarav-Nagar/remelt
