# Findings

The [analysis plan](ANALYSIS.md) was committed before the comparison. The [study output](eval/results.json) and [solver checks](eval/validation.json) preserve that run. The counts below collapse repeated inputs, without changing the decision rule.

## What the model found

The shelf bracket gives the clearest example. With a 200 N load and a 0.60 mm bending limit, the model calls for 206.7 g of recycled HDPE compared with 189.1 g of virgin HDPE. The 9.3% increase in mass still gives a **67.6% decrease in estimated production emissions** under cut-off accounting. Charging the recycled grade for some of the previous life of the plastic shrinks that saving to about 29%. Neither calculation includes a complete product life cycle.

In the fixed ranges, recycled material has the lower modelled footprint in **210 of 210 distinct combinations**. The original 594 rows contain nine repetitions for each metal scenario because the low, typical and high moduli coincide on both sides. Deduplicating gives 18 PP, 36 HDPE, 12 aluminium and 4 steel combinations per part. These counts are a sensitivity check on chosen inputs. They do not estimate the probability that a random part will work.

The wider polypropylene comparison changes the result. With all 1,961 pairings of published stiffness values for the bracket, recycled wins 1,912 times under cut-off and 1,678 under shared accounting. Each rule also has one pair for which neither grade fits. Density and carbon factors are held fixed within each rule. Filler content and grade equivalence are unknown.

**Read the sizing limits first.** The estimates come from interpolating a small number of simulated shapes. A direct recheck at the suggested share for the recycled PP footbridge exceeded the bending limit by 140%. A low carbon estimate for that configuration cannot establish that it meets the limit. The tables describe a screening model, with no safety rating for hardware.

## Results by part and material

Typical values use middle stiffness, middle density and primary cut-off carbon figures; tallies cover all combinations of rule (`cut`, `shared`), stiffness range (`lo/typ/hi`), density range (`lo/hi`) and carbon figures. Repeated moduli count once per side.

### 1. Shelf bracket (240 × 160 mm, 200 N load, 0.6 mm deflection limit)

| Material | Thickness | Virgin fill / mass / CO2e | Recycled fill / mass / CO2e | Verdict (tally) | Break-even stiffness (cut / shared) | Cut-off CO2e saved vs virgin |
| --- | --- | --- | --- | --- | --- | --- |
| Polypropylene (PP) | 12 mm | 37.8% / 156.6 g / 0.288 kg | 31.1% / 131.0 g / 0.069 kg | **Recycled** (18/18) | 556 / 753 MPa | 75.9% |
| HDPE | 12 mm | 43.4% / 189.1 g / 0.357 kg | 46.7% / 206.7 g / 0.116 kg | **Recycled** (36/36) | 556 / 672 MPa | 67.6% |
| Aluminium 6061 | 2 mm | 13.4% / 27.7 g / 0.410 kg | 13.4% / 27.7 g / 0.017 kg | **Recycled** (12/12) | 3,333 / 10,393 MPa | 95.9% |
| Structural steel | 1.5 mm | 12.4% / 56.1 g / 0.131 kg | 12.4% / 56.1 g / 0.038 kg | **Recycled** (4/4) | 8,159 / 19,807 MPa | 70.8% |

### 2. Bike rack arm (400 × 120 mm, 250 N load, 3.0 mm deflection limit)

| Material | Thickness | Virgin fill / mass / CO2e | Recycled fill / mass / CO2e | Verdict (tally) | Break-even stiffness (cut / shared) | Cut-off CO2e saved vs virgin |
| --- | --- | --- | --- | --- | --- | --- |
| Polypropylene (PP) | 25 mm | 31.1% / 336.4 g / 0.619 kg | 26.4% / 289.5 g / 0.153 kg | **Recycled** (18/18) | 493 / 746 MPa | 75.2% |
| HDPE | 25 mm | 35.4% / 401.5 g / 0.759 kg | 38.9% / 448.1 g / 0.251 kg | **Recycled** (36/36) | 493 / 667 MPa | 66.9% |
| Aluminium 6061 | 4 mm | 19.4% / 100.5 g / 1.487 kg | 19.4% / 100.5 g / 0.060 kg | **Recycled** (12/12) | 3,083 / 5,990 MPa | 95.9% |
| Structural steel | 2.5 mm | 19.1% / 180.1 g / 0.420 kg | 19.1% / 180.1 g / 0.122 kg | **Recycled** (4/4) | 5,879 / 12,209 MPa | 70.8% |

### 3. Small footbridge beam (3000 × 500 mm, 3000 N load, 6.0 mm deflection limit)

| Material | Thickness | Virgin fill / mass / CO2e | Recycled fill / mass / CO2e | Verdict (tally) | Break-even stiffness (cut / shared) | Cut-off CO2e saved vs virgin |
| --- | --- | --- | --- | --- | --- | --- |
| Polypropylene (PP) | 60 mm | 31.5% / 25.48 kg / 46.89 kg | 29.4% / 24.21 kg / 12.83 kg | **Recycled** (18/18) | 474 / 754 MPa | 72.6% |
| HDPE | 60 mm | 35.9% / 30.53 kg / 57.70 kg | 38.6% / 33.33 kg / 18.67 kg | **Recycled** (36/36) | 474 / 675 MPa | 67.6% |
| Aluminium 6061 | 8 mm | 24.0% / 7.78 kg / 115.18 kg | 24.0% / 7.78 kg / 4.67 kg | **Recycled** (12/12) | 3,558 / 5,859 MPa | 95.9% |
| Structural steel | 5 mm | 23.1% / 13.61 kg / 31.71 kg | 23.1% / 13.61 kg / 9.25 kg | **Recycled** (4/4) | 6,232 / 12,008 MPa | 70.8% |

## All 53 × 37 Polypropylene Data Sheet Pairings (Stoll & Sängerlaub 2021)

Each of 53 recycled stiffness readings was paired with each of 37 virgin readings in Table S2. The comparison counts data sheets, including any tied values. The same sheets appear in multiple pairs.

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

Here the interpolated ratios fall within 3.6 percentage points of the thickness rule. This agreement does not validate the individual shapes.

## Validation & interpolation check

1. **MBB benchmark (`eval/validation.json`):** `150 x 50` reaches compliance `202.739` in `39` iterations vs published `202.7` in `39` iterations (`+0.019%`); `180 x 60` reaches `203.922` in `49` iterations vs `203.92` in `49` iterations (`+0.00091%`).
2. **Cantilever tip deflection (`L/h = 4`, unit load):** Converges smoothly to Timoshenko beam hand calculation (`268.48`): `-2.69%` at `20x5`, `-1.08%` at `40x10`, `-0.65%` at `80x20`, `-0.53%` at `160x40`.
3. **Interpolation check between tried shares (`study.mjs`):**
   - For plastics away from the minimum-connectivity transition (11 of 12 typical plastic runs), re-optimising directly at the read-off share stayed within **`-1.30%` to `+0.56%`** of `cMax`.
   - Near the sparse-strut / connectivity transition where changing a few filled cells can change the load path (`29.4%` recycled PP on the footbridge, or `12.4%–24.0%` aluminium/steel plates), log-log interpolation diverges sharply (`+140%` on footbridge recycled PP, `-86.7%` to `+963.9%` on metals). The six-point custom curve also uses interpolation. For an engineering decision, re-analyse the actual geometry and test a prototype.

## Limits still standing

- Linear 2D plane stress only: no strength/yield failure, buckling (crucial for thin `1.5–8 mm` metal plates), fatigue, creep, UV weathering, print anisotropy or fastener tear-out.
- Unknown filler/grade composition in the PP data-sheet compilation (`Stoll & Sängerlaub 2021`); aluminium `0.6 t CO2e/t` scrap figure covers process emissions only per IAI, whereas Hydro CIRCAL (`1.9`) is a DNV-verified `>=75%` post-consumer scrap footprint.
