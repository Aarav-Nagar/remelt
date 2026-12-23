# Findings

Computed from [eval/results.json](eval/results.json) and [eval/validation.json](eval/validation.json) against the pre-registered plan in [ANALYSIS.md](ANALYSIS.md). No changes were made to the comparison inputs or decision rule after seeing the results.

## Short answer

**Recycled wins in every pre-registered combination (`594 / 594` across all 3 parts, all 4 materials and both carbon rules).** Even where recycled plastic is slightly softer (HDPE) and needs a larger share of the box (`+14%` to `+17%` more mass for typical grades), its lower production carbon (`-70%` under cut-off, `-35%` under the open-loop shared rule) outweighs the extra material by a wide margin.

When every individual polypropylene data sheet is paired unrestricted (`53` recycled × `37` virgin = `1,961` pairings per part), recycled still wins `97.5%–98.1%` of pairings under the cut-off rule and `85.6%–88.2%` under the shared rule, with virgin winning only in rare outlier pairings (`1.9%–14.4%`) combining an unreinforced soft recycled batch (`223–625 MPa`) with a stiff virgin grade (`2,300–2,500 MPa`).

## Results by part and material

Typical values use middle stiffness, middle density and primary cut-off carbon figures; tallies cover all combinations of rule (`cut`, `shared`), stiffness range (`lo/typ/hi`), density range (`lo/hi`) and carbon figures.

### 1. Shelf bracket (240 × 160 mm, 200 N load, 0.6 mm deflection limit)

| Material | Thickness | Virgin fill / mass / CO2e | Recycled fill / mass / CO2e | Verdict (tally) | Break-even stiffness (cut / shared) | Cut-off CO2e saved vs virgin |
| --- | --- | --- | --- | --- | --- | --- |
| Polypropylene (PP) | 12 mm | 37.8% / 156.6 g / 0.288 kg | 31.1% / 131.0 g / 0.069 kg | **Recycled** (18/18) | 556 / 753 MPa | 75.9% |
| HDPE | 12 mm | 43.4% / 189.1 g / 0.357 kg | 46.7% / 206.7 g / 0.116 kg | **Recycled** (36/36) | 556 / 672 MPa | 67.6% |
| Aluminium 6061 | 2 mm | 13.4% / 27.7 g / 0.410 kg | 13.4% / 27.7 g / 0.017 kg | **Recycled** (108/108) | 3,333 / 10,393 MPa | 95.9% |
| Structural steel | 1.5 mm | 12.4% / 56.1 g / 0.131 kg | 12.4% / 56.1 g / 0.038 kg | **Recycled** (36/36) | 8,159 / 19,807 MPa | 70.8% |

### 2. Bike rack arm (400 × 120 mm, 250 N load, 3.0 mm deflection limit)

| Material | Thickness | Virgin fill / mass / CO2e | Recycled fill / mass / CO2e | Verdict (tally) | Break-even stiffness (cut / shared) | Cut-off CO2e saved vs virgin |
| --- | --- | --- | --- | --- | --- | --- |
| Polypropylene (PP) | 25 mm | 31.1% / 336.4 g / 0.619 kg | 26.4% / 289.5 g / 0.153 kg | **Recycled** (18/18) | 493 / 746 MPa | 75.2% |
| HDPE | 25 mm | 35.4% / 401.5 g / 0.759 kg | 38.9% / 448.1 g / 0.251 kg | **Recycled** (36/36) | 493 / 667 MPa | 66.9% |
| Aluminium 6061 | 4 mm | 19.4% / 100.5 g / 1.487 kg | 19.4% / 100.5 g / 0.060 kg | **Recycled** (108/108) | 3,083 / 5,990 MPa | 95.9% |
| Structural steel | 2.5 mm | 19.1% / 180.1 g / 0.420 kg | 19.1% / 180.1 g / 0.122 kg | **Recycled** (36/36) | 5,879 / 12,209 MPa | 70.8% |

### 3. Small footbridge beam (3000 × 500 mm, 3000 N load, 6.0 mm deflection limit)

| Material | Thickness | Virgin fill / mass / CO2e | Recycled fill / mass / CO2e | Verdict (tally) | Break-even stiffness (cut / shared) | Cut-off CO2e saved vs virgin |
| --- | --- | --- | --- | --- | --- | --- |
| Polypropylene (PP) | 60 mm | 31.5% / 25.48 kg / 46.89 kg | 29.4% / 24.21 kg / 12.83 kg | **Recycled** (18/18) | 474 / 754 MPa | 72.6% |
| HDPE | 60 mm | 35.9% / 30.53 kg / 57.70 kg | 38.6% / 33.33 kg / 18.67 kg | **Recycled** (36/36) | 474 / 675 MPa | 67.6% |
| Aluminium 6061 | 8 mm | 24.0% / 7.78 kg / 115.18 kg | 24.0% / 7.78 kg / 4.67 kg | **Recycled** (108/108) | 3,558 / 5,859 MPa | 95.9% |
| Structural steel | 5 mm | 23.1% / 13.61 kg / 31.71 kg | 23.1% / 13.61 kg / 9.25 kg | **Recycled** (36/36) | 6,232 / 12,008 MPa | 70.8% |

## All 53 × 37 Polypropylene Data Sheet Pairings (Stoll & Sängerlaub 2021)

In the Table S2 sample (`53` recycled sheets: `223–2,040` MPa, median `1,414.2` MPa; `37` virgin sheets: `500–2,500` MPa, median `1,150` MPa), many recycled sheets are stiffer than unfilled virgin PP, likely because grades and mineral/glass fillers are unknown in that dataset. Pairing every sheet against every virgin sheet (`1,961` pairs per part):

| Part | Cut-off rule wins (recycled / virgin / neither) | Shared rule wins (recycled / virgin / neither) |
| --- | --- | --- |
| Shelf bracket | **1,912 / 48 / 1** (97.5% recycled) | **1,678 / 282 / 1** (85.6% recycled) |
| Bike rack arm | **1,924 / 37 / 0** (98.1% recycled) | **1,722 / 239 / 0** (87.8% recycled) |
| Footbridge beam | **1,924 / 37 / 0** (98.1% recycled) | **1,729 / 232 / 0** (88.2% recycled) |

## Shape-based result vs simple thickness rule

When thickness is free to scale continuously, carbon ratio scales simply as `(carbon_r / carbon_v) * (density_r / density_v) * (stiffness_v / stiffness_r)`:

- **Shelf bracket:** PP shape ratio `0.241` vs rule `0.238` (`+0.3` pp); HDPE `0.324` vs `0.324` (`0.0` pp).
- **Bike rack arm:** PP shape ratio `0.248` vs rule `0.238` (`+1.0` pp); HDPE `0.331` vs `0.324` (`+0.7` pp).
- **Footbridge beam:** PP shape ratio `0.274` vs rule `0.238` (`+3.6` pp); HDPE `0.324` vs `0.324` (`0.0` pp).
- **Metals (same stiffness & density):** Identical (`0.041` aluminium, `0.292` steel).

When plate thickness is fixed, carving a 2D silhouette slightly penalizes softer or transitional parts when the curve bends steeply, but stays within `0.0–3.6` percentage points of the simple thickness rule.

## Validation & interpolation check

1. **MBB benchmark (`eval/validation.json`):** `150 x 50` reaches compliance `202.739` in `39` iterations vs published `202.7` in `39` iterations (`+0.019%`); `180 x 60` reaches `203.922` in `49` iterations vs `203.92` in `49` iterations (`+0.00091%`).
2. **Cantilever tip deflection (`L/h = 4`, unit load):** Converges smoothly to Timoshenko beam hand calculation (`268.48`): `-2.69%` at `20x5`, `-1.08%` at `40x10`, `-0.65%` at `80x20`, `-0.53%` at `160x40`.
3. **Interpolation check between tried shares (`study.mjs`):**
   - For plastics away from the minimum-connectivity transition (`10` of `12` typical plastic runs), re-optimising directly at the read-off share stayed within **`-1.30%` to `+0.56%`** of `cMax`.
   - Near the sparse-strut / connectivity transition where a tiny drop in share causes a hardened 0/1 truss to snap (`29.4%` recycled PP on the footbridge, or `12.4%–24.0%` aluminium/steel plates), log-log interpolation diverges sharply (`+140%` on footbridge recycled PP, `-86.7%` to `+963.9%` on metals). That confirms live optimization in the browser is far more reliable than interpolating sparse 0/1 curves at low fill fractions.

## Limits still standing

- Linear 2D plane stress only: no strength/yield failure, buckling (crucial for thin `1.5–8 mm` metal plates), fatigue, creep, UV weathering, print anisotropy or fastener tear-out.
- Unknown filler/grade composition in the PP data-sheet compilation (`Stoll & Sängerlaub 2021`); aluminium `0.6 t CO2e/t` scrap figure covers process emissions only per IAI, whereas Hydro CIRCAL (`1.9`) is a DNV-verified `>=75%` post-consumer scrap footprint.
