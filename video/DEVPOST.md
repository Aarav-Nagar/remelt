## Why compare a whole bracket?

A carbon label usually gives a figure per kilogram. A shelf needs a bracket that holds a load without bending too far. What if choosing the lower-carbon plastic means buying more kilograms of it?

## Try the shelf bracket

Open [Second Life](https://aarav-nagar.github.io/remelt/) and choose high-density polyethylene (HDPE). The two grades have the same 200 N load, 12 mm plate thickness and 0.60 mm deflection limit. In this example, the recycled grade is softer. The model puts more plastic around the load path.

The estimate goes from **189.1 to 206.7 grams**. Even with 9.3% more mass, estimated production emissions fall from **0.357 to 0.116 kg CO₂e**. That 67.6% saving assumes scrap carries no emissions from its first use. Switch to shared accounting and the saving falls to about 29%.

Drag the red load pin or move a support. A browser worker calculates new shapes. Switch materials or tighten the bending limit to see what changes.

## How it works

A JavaScript finite-element solver divides the plate into small squares. Topology optimisation redistributes material to resist bending, then a second calculation checks the solid-or-empty shape. The tool estimates the required fill between sampled designs and multiplies the resulting mass by a published production factor.

The [study plan](https://github.com/Aarav-Nagar/remelt/blob/main/ANALYSIS.md) fixed three parts, four materials and two accounting rules before the comparison. Recycled grades had the smaller estimated footprint in 210 distinct combinations. The 594 raw rows include repeated metal stiffness values.

## Where the simple answer breaks

Using every pairing of 53 recycled and 37 virgin polypropylene data sheets changes the answer. On the bracket, recycled wins 1,912 of 1,961 pairings under cut-off accounting and 1,678 under shared accounting. The sheets do not identify every filler or grade. A designer needs the actual supplier's data.

The solver matched two published beam benchmarks to within 0.02%, but drawing a smooth curve between designs was harder. With one sparse footbridge shape, a direct calculation exceeded the allowed deflection by 140%. A few missing squares can disconnect a load path. For that reason the app distinguishes sampled drawings from estimates and shows the failed checks alongside the successes.

This is a material screening tool for students and early design discussions. A real part needs physical testing and checks for strength, buckling, fatigue, creep and manufacturing.

## Sources and AI disclosure

The [full results](https://github.com/Aarav-Nagar/remelt/blob/main/FINDINGS.md) and [source list](https://github.com/Aarav-Nagar/remelt/blob/main/docs/js/materials.js) cover the published material data and the methods of Sigmund and Andreassen et al. At Aarav Nagar's request, Claude Code, Gemini in Antigravity and OpenAI Codex helped develop the software, run tests, analyse results and prepare this write-up and demo. Piper provides the synthetic narration.
