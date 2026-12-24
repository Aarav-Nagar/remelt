# Second Life: the full details

This is the long version, with the solver, checks and limits. The short version is in [README.md](README.md).

[Open the interactive model](https://aarav-nagar.github.io/remelt/) · [Study plan](ANALYSIS.md) · [Results and limitations](FINDINGS.md)

**Can a heavier recycled bracket still have a smaller carbon footprint?** Choose high-density polyethylene on the shelf bracket. The recycled grade bends more, so the model gives it a thicker web. Its estimated mass increases from 189.1 to 206.7 g. Under cut-off accounting the footprint falls from 0.357 to 0.116 kg CO₂e. Switch to shared accounting to see the saving shrink.

![Comparison of two shelf bracket designs in Second Life](docs/screenshot.png)

## Try it

1. Select a material. Compare the two grades within that card because each material has its own plate thickness.
2. Move the load slider or change the maximum allowed deflection. Drag a pin or use the arrow keys to calculate a new layout in a Web Worker. Reset returns to the original layout.
3. Compare the accounting rules. Cut-off assigns scrap no burden from its first use. Shared assigns it some of that burden. Both count recycling.
4. Open Findings to see the fixed study. The original 594 rows include repeated metal moduli. Recycled grades win all 210 distinct input combinations. For all 53 × 37 polypropylene data-sheet pairs on the bracket, that count becomes 1,912 under cut-off and 1,678 under shared accounting, out of 1,961.

## What the computation can tell you

The JavaScript solver uses plane-stress Q4 finite elements, banded Cholesky factorisation and SIMP topology optimisation after Sigmund (2001) and Andreassen et al. (2011). The default layouts have 14 sampled fills. Moving pins runs a shorter six-fill search. The drawing shows a nearby sample and the numerical comparison uses interpolation. Production emissions equal estimated mass times the selected material factor. [Sources and assumptions](docs/js/materials.js) are included.

Two reference beam checks agree with published compliance values to within 0.02%. Interpolation is a separate source of error. Directly optimising at the estimated recycled polypropylene beam fill exceeded the target deflection by 140%. Some sparse metal designs had larger errors. The tool screens material choices. It cannot certify strength, buckling, creep, fatigue, fasteners or manufacturing, and it omits use and disposal.

## Reproduce the checks

Use Node 22 or later. For the browser check, install Python, run `python -m pip install playwright` and `python -m playwright install chromium`. The production site needs only a static server.

```sh
npm test
npm run check
npm run serve
```

Open [localhost on port 8000](http://localhost:8000/). The raw study rows in [eval/results.json](eval/results.json) retain all three modulus slots per side. The interface uses the distinct option in [sizing.js](docs/js/sizing.js). The tests exercise both.

## Credits

At Aarav Nagar’s request, Claude Code, Gemini in Antigravity and OpenAI Codex helped implement and test the code, analyse the results and prepare the text and demo. The narration uses a synthetic Piper voice. See [LICENSE](LICENSE) for the code licence. The linked publications and datasets retain their own terms.
