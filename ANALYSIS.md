# Analysis plan

Written and committed before any virgin against recycled comparison was run. Findings go in [FINDINGS.md](FINDINGS.md).

## Question

A recycled material usually has less carbon per kilogram than new ("virgin") material. If it is also softer, a part needs more of it. For three everyday parts, held to the same bending limit, which choice has less embodied carbon: virgin or recycled? "Embodied carbon" means the greenhouse gas released in making the material, counted in kg of CO2 equivalent.

## Method

1. Each part is a flat rectangle of fixed size and thickness with one load and two supports. It is modelled with 2D plane-stress finite elements and Poisson's ratio 0.3 for every material.
2. For each of 14 shares of the rectangle (10% to 100%) a SIMP topology optimiser finds a stiff shape. The shape is made solid-or-empty and analysed again. Adding material may not make the result worse (we keep the best shape at or below each share).
3. The deflection of a shape scales as force / (modulus x thickness), so one curve serves every material.
4. A material's share is the smallest that keeps the deflection at the load inside the limit, read between tried shares on log scales.
5. Mass = share x box volume x density. Carbon = mass x carbon per kg.

## Fixed inputs

| Part | Size (mm) | Load | Bending limit | Thickness PP, HDPE / aluminium / steel (mm) |
| --- | --- | --- | --- | --- |
| Shelf bracket | 240 x 160 | 200 N | 0.6 mm | 12 / 2 / 1.5 |
| Bike rack arm | 400 x 120 | 250 N | 3 mm | 25 / 4 / 2.5 |
| Footbridge beam | 3000 x 500 | 3000 N | 6 mm | 60 / 8 / 5 |

These loads are chosen to be plausible, not taken from a design code. Materials and their numbers are in `docs/js/materials.js`, each with its source.

## Carbon rules

- **Scrap comes free** (cut-off): recycled material carries only collecting and reprocessing.
- **Shared** (open loop): recycled material also carries part of the first virgin production. For plastics this is Franklin Associates' open-loop figure. For metals we take half the virgin figure plus half the recycling figure.

## Decision rule

Every part and material is worked out for all combinations of: both carbon rules; low, middle and high stiffness for each side; low and high density; and every carbon figure in the source range.

- **Recycled wins**: less carbon in every combination where at least one side can meet the limit.
- **Virgin wins**: the same for virgin.
- **It depends**: anything else. We report the count of combinations, which is not a probability.

A side that cannot meet the limit even as a solid plate loses to one that can.

## Also reported

- The break-even stiffness: how soft the recycled material could be and still tie, for each part.
- Polypropylene only: every pairing of one of the 53 recycled with one of the 37 virgin data-sheet stiffness values.
- How far the shape-based answer is from the simple thickness rule (mass ratio = density ratio x stiffness ratio).
- A check of the reading between shares: optimise at the read share and compare.

## What this cannot say

2D, linear and elastic only. No strength sizing, fatigue, creep, buckling, temperature, impact, weathering, joints or print direction. No cost and no end of life. Different materials use different thicknesses, so the study does not rank one material against another. Thin metal plates would buckle before these results mattered. Nothing here is for a real safety-critical part.
