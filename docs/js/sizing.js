// How much material does each choice need to stay inside the same bending limit?
import { optimise, analyse, harden } from './topopt.js';

/** Shares of the box that are tried. */
export const SHARES = [0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.45, 0.5, 0.55, 0.6, 0.7, 0.85, 1];

/**
 * Optimise one share of the box, make the result solid-or-empty and measure it.
 * c is the deflection at the load for unit load, unit modulus and unit thickness.
 */
export function tryShare(problem, share, onStep) {
  let x;
  if (share >= 1) x = new Float64Array(problem.nx * problem.ny).fill(1);
  else x = optimise(problem, { volume: share, rmin: 1.8, filter: 'density', tol: 0.02, maxIter: 50, onStep }).x;
  const design = harden(x, share, problem.solid);
  return { share, c: analyse(problem, design), design };
}

/** Adding material never has to make a part bend more, so keep the best shape found at or below each share. */
export function envelope(trials) {
  let best = null;
  return [...trials].sort((a, b) => a.share - b.share).map(t => {
    if (!best || t.c < best.c) best = t;
    return { share: t.share, c: best.c, design: best.design };
  });
}

/** Largest c that still meets the limit. limit mm, modulus MPa, thickness mm, force N. */
export const allowedC = ({ limit, force, thickness }, modulus) => limit * modulus * thickness / force;

/** Smallest share meeting cMax, read off the curve (straight line in log-log between tried shares). */
export function shareFor(curve, cMax) {
  const i = curve.findIndex(t => t.c <= cMax);
  if (i < 0) return { status: 'impossible', share: null, index: -1 };
  if (i === 0) return { status: 'floor', share: curve[0].share, index: 0 };
  const a = curve[i - 1], b = curve[i];
  const f = Math.log(a.c / cMax) / Math.log(a.c / b.c);
  return { status: 'ok', share: a.share * (b.share / a.share) ** f, index: i };
}

/** c at any share, the inverse reading of the same curve. */
export function cAt(curve, share) {
  if (share <= curve[0].share) return curve[0].c;
  for (let i = 1; i < curve.length; i++) {
    const a = curve[i - 1], b = curve[i];
    if (share <= b.share) {
      const f = Math.log(share / a.share) / Math.log(b.share / a.share);
      return a.c * (b.c / a.c) ** f;
    }
  }
  return curve.at(-1).c;
}

/** Mass in kg of a part that fills `share` of its box. */
export const massOf = (part, thickness, share, density) => share * part.w * part.h * thickness * 1e-9 * density;

/** One material choice: how big, how heavy, how much carbon. */
export function size(curve, part, load, modulus, density, carbon) {
  const fit = shareFor(curve, allowedC(load, modulus));
  if (fit.status === 'impossible') return { ...fit, mass: null, co2: null, bend: null };
  const mass = massOf(part, load.thickness, fit.share, density);
  const bend = cAt(curve, fit.share) * load.force / (modulus * load.thickness);
  return { ...fit, mass, co2: mass * carbon, bend };
}

/** Lower carbon wins. A choice that cannot meet the limit in this box loses to one that can. */
export function winnerOf(virgin, recycled) {
  if (virgin.status === 'impossible') return recycled.status === 'impossible' ? 'neither' : 'recycled';
  if (recycled.status === 'impossible') return 'virgin';
  return recycled.co2 < virgin.co2 ? 'recycled' : 'virgin';
}

/**
 * Compare virgin and recycled for one material over every combination of its ranges.
 * @param load {force, limit, thickness}
 */
export function compare(curve, part, load, material, { distinct = false } = {}) {
  // Preserve the original three-slot study for reproducibility. In the UI count
  // a fixed modulus once, even if the low, typical and high entries all match.
  const levels = ({ lo, typ, hi }) => distinct ? new Set([lo, typ, hi]) : [lo, typ, hi];
  const { virgin: v, recycled: r } = material;
  const typical = {
    virgin: size(curve, part, load, v.modulus.typ, v.density.typ, material.carbon.cut.virgin[0]),
    recycled: size(curve, part, load, r.modulus.typ, r.density.typ, material.carbon.cut.recycled[0]),
  };
  typical.winner = winnerOf(typical.virgin, typical.recycled);
  const tally = { recycled: 0, virgin: 0, neither: 0, total: 0 };
  const byRule = {};
  for (const rule of ['cut', 'shared']) {
    const t = { recycled: 0, virgin: 0, neither: 0, total: 0 };
    const carbon = material.carbon[rule];
    carbon.virgin.forEach(cv => {
      // Where the shared rule is worked out from the virgin figure, the two must move together.
      const recycledCarbon = carbon.recycledFrom ? carbon.recycledFrom(cv) : carbon.recycled;
      for (const cr of recycledCarbon) {
        for (const ev of levels(v.modulus)) {
          for (const er of levels(r.modulus)) {
            for (const dv of new Set([v.density.lo, v.density.hi])) {
              for (const dr of new Set([r.density.lo, r.density.hi])) {
                const won = winnerOf(size(curve, part, load, ev, dv, cv), size(curve, part, load, er, dr, cr));
                t[won]++; t.total++;
              }
            }
          }
        }
      }
    });
    byRule[rule] = t;
    for (const k in t) tally[k] += t[k];
  }
  const counted = tally.total - tally.neither;
  const verdict = counted === 0 ? 'neither' : tally.recycled === counted ? 'recycled'
    : tally.virgin === counted ? 'virgin' : 'depends';
  return { typical, verdict, tally, byRule };
}

/**
 * Softest recycled stiffness that still ties with typical virgin, for this part (MPa).
 * null when recycled cannot win at any stiffness, or virgin cannot do the job at all.
 */
export function breakEven(curve, part, load, material, rule = 'cut') {
  const { virgin: v, recycled: r, carbon } = material;
  const cv = carbon[rule].virgin[0];
  const cr = (carbon[rule].recycledFrom ? carbon[rule].recycledFrom(cv) : carbon[rule].recycled)[0];
  const base = size(curve, part, load, v.modulus.typ, v.density.typ, cv);
  if (base.status === 'impossible') return null;
  const share = Math.min(1, base.co2 / (cr * massOf(part, load.thickness, 1, r.density.typ)));
  if (share < curve[0].share) return null;
  return cAt(curve, share) * load.force / (load.limit * load.thickness);
}

/** Over every pairing of one virgin and one recycled data-sheet stiffness, how often does recycled win? */
export function pairings(curve, part, load, material, rule = 'cut') {
  const { virgin: v, recycled: r, carbon } = material;
  if (!v.sheets) return null;
  const cv = carbon[rule].virgin[0];
  const cr = (carbon[rule].recycledFrom ? carbon[rule].recycledFrom(cv) : carbon[rule].recycled)[0];
  const vs = v.sheets.map(e => size(curve, part, load, e, v.density.typ, cv));
  const rs = r.sheets.map(e => size(curve, part, load, e, r.density.typ, cr));
  const t = { recycled: 0, virgin: 0, neither: 0, total: 0 };
  for (const a of vs) for (const b of rs) { t[winnerOf(a, b)]++; t.total++; }
  return t;
}
