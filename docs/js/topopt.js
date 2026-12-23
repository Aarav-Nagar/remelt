// Minimum-compliance topology optimisation with SIMP and an optimality-criteria update, after
// Sigmund (2001) and Andreassen et al. (2011). Own implementation; see README for the basis.
import { makeSolver } from './fem.js';

export const EMIN = 1e-9;

/** Weighted neighbour lists for the filter of radius rmin (in elements). */
function makeFilter(nx, ny, rmin) {
  const near = [], weight = [], total = new Float64Array(nx * ny);
  const reach = Math.ceil(rmin) - 1;
  for (let ex = 0; ex < nx; ex++) {
    for (let ey = 0; ey < ny; ey++) {
      const e = ex * ny + ey, ids = [], ws = [];
      for (let ax = Math.max(0, ex - reach); ax <= Math.min(nx - 1, ex + reach); ax++) {
        for (let ay = Math.max(0, ey - reach); ay <= Math.min(ny - 1, ey + reach); ay++) {
          const w = rmin - Math.hypot(ex - ax, ey - ay);
          if (w > 0) { ids.push(ax * ny + ay); ws.push(w); total[e] += w; }
        }
      }
      near.push(ids); weight.push(ws);
    }
  }
  const apply = (values, out) => {
    for (let e = 0; e < near.length; e++) {
      const ids = near[e], ws = weight[e];
      let s = 0;
      for (let k = 0; k < ids.length; k++) s += ws[k] * values[ids[k]];
      out[e] = s;
    }
    return out;
  };
  return { apply, total };
}

/**
 * @param problem {nx, ny, fixed: number[], force: Float64Array, solid?: Uint8Array}
 * @param options {volume, penal, rmin, filter: 'sensitivity'|'density', tol, maxIter, onStep}
 * @returns {x: Float64Array, compliance, iterations}; x holds the physical densities.
 */
export function optimise(problem, options) {
  const { nx, ny, fixed, force, solid } = problem;
  const { volume, penal = 3, rmin = 1.8, filter = 'density', tol = 0.01, maxIter = 300, onStep } = options;
  const count = nx * ny;
  const solver = makeSolver(nx, ny, fixed);
  const { apply, total } = makeFilter(nx, ny, rmin);
  const isSolid = e => solid && solid[e] === 1;

  const x = new Float64Array(count).fill(volume), next = new Float64Array(count);
  const phys = new Float64Array(count).fill(volume), trial = new Float64Array(count);
  const modulus = new Float64Array(count), ce = new Float64Array(count);
  const dc = new Float64Array(count), dv = new Float64Array(count);
  const tmp = new Float64Array(count);
  for (let e = 0; e < count; e++) if (isSolid(e)) x[e] = phys[e] = 1;

  const physical = (design, out) => {
    if (filter === 'density') {
      apply(design, out);
      for (let e = 0; e < count; e++) out[e] /= total[e];
    } else out.set(design);
    for (let e = 0; e < count; e++) if (isSolid(e)) out[e] = 1;
    return out;
  };

  let compliance = 0, iterations = 0, change = 1;
  while (change > tol && iterations < maxIter) {
    iterations++;
    for (let e = 0; e < count; e++) modulus[e] = EMIN + phys[e] ** penal * (1 - EMIN);
    const u = solver.solve(modulus, force);
    solver.energies(ce);
    compliance = 0;
    for (let i = 0; i < u.length; i++) compliance += force[i] * u[i];
    for (let e = 0; e < count; e++) dc[e] = -penal * (1 - EMIN) * phys[e] ** (penal - 1) * ce[e];
    dv.fill(1);
    if (filter === 'density') {
      for (let e = 0; e < count; e++) tmp[e] = dc[e] / total[e];
      apply(tmp, dc);
      for (let e = 0; e < count; e++) tmp[e] = 1 / total[e];
      apply(tmp, dv);
    } else {
      for (let e = 0; e < count; e++) tmp[e] = x[e] * dc[e];
      apply(tmp, dc);
      for (let e = 0; e < count; e++) dc[e] /= total[e] * Math.max(1e-3, x[e]);
    }

    // Bisect on the multiplier of the volume constraint.
    let low = 0, high = 1e9;
    const move = 0.2;
    while ((high - low) / (low + high) > 1e-3) {
      const mid = 0.5 * (low + high);
      for (let e = 0; e < count; e++) {
        const step = x[e] * Math.sqrt(Math.max(0, -dc[e]) / dv[e] / mid);
        next[e] = isSolid(e) ? 1 : Math.max(0, x[e] - move, Math.min(1, x[e] + move, step));
      }
      physical(next, trial);
      let used = 0;
      for (let e = 0; e < count; e++) used += trial[e];
      if (used > volume * count) low = mid; else high = mid;
      if (high < 1e-30) break;
    }
    change = 0;
    for (let e = 0; e < count; e++) change = Math.max(change, Math.abs(next[e] - x[e]));
    x.set(next);
    phys.set(trial);
    if (onStep) onStep({ x: phys, compliance, iterations, change });
  }
  return { x: phys, compliance, iterations };
}

/** Turn grey densities into a buildable part: the `volume` share of densest elements become solid, the rest empty. */
export function harden(x, volume, solid) {
  const order = Array.from(x.keys()).sort((a, b) => (solid?.[b] ?? 0) - (solid?.[a] ?? 0) || x[b] - x[a] || a - b);
  const keep = Math.round(volume * x.length);
  const out = new Uint8Array(x.length);
  for (let i = 0; i < keep; i++) out[order[i]] = 1;
  return out;
}

/** Compliance of a given design at unit modulus, thickness and the problem's force. */
export function analyse(problem, x, penal = 1) {
  const solver = makeSolver(problem.nx, problem.ny, problem.fixed);
  const modulus = Float64Array.from(x, d => EMIN + d ** penal * (1 - EMIN));
  const u = solver.solve(modulus, problem.force);
  let c = 0;
  for (let i = 0; i < u.length; i++) c += problem.force[i] * u[i];
  return c;
}
