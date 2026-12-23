// Runs the solver against a published benchmark, a hand calculation and a mesh refinement.
// Writes eval/validation.json.
import { writeFileSync } from 'node:fs';
import { nodeAt } from '../docs/js/fem.js';
import { optimise, analyse, harden } from '../docs/js/topopt.js';

/** Half MBB beam exactly as in the 88-line code: unit load down at top left. */
export function mbb(nx, ny) {
  const fixed = [];
  for (let y = 0; y <= ny; y++) fixed.push(2 * nodeAt(ny, 0, y));
  fixed.push(2 * nodeAt(ny, nx, ny) + 1);
  const force = new Float64Array(2 * (nx + 1) * (ny + 1));
  force[2 * nodeAt(ny, 0, 0) + 1] = -1;
  return { nx, ny, fixed, force };
}

/** Cantilever of length/height = nx/ny, clamped left, unit load spread parabolically down the free end. */
export function cantilever(nx, ny) {
  const fixed = [];
  for (let y = 0; y <= ny; y++) fixed.push(2 * nodeAt(ny, 0, y), 2 * nodeAt(ny, 0, y) + 1);
  const force = new Float64Array(2 * (nx + 1) * (ny + 1));
  const share = [];
  for (let y = 0; y <= ny; y++) share.push(y / ny * (1 - y / ny) + (y === 0 || y === ny ? 1 / (6 * ny * ny) : 0));
  const sum = share.reduce((a, b) => a + b, 0);
  share.forEach((s, y) => { force[2 * nodeAt(ny, nx, y) + 1] = -s / sum; });
  return { nx, ny, fixed, force };
}

/** Timoshenko tip deflection for unit load, modulus and thickness. */
export function handDeflection(L, h, nu = 0.3, k = 5 / 6) {
  const I = h ** 3 / 12, G = 1 / (2 * (1 + nu));
  return L ** 3 / (3 * I) + L / (k * G * h);
}

export function runValidation() {
  // Published: Latorre (2019), arXiv:1902.00877, TOP88 on the half MBB beam, volume 0.5, penalty 3, no filter
  // (a radius of 1 element does no filtering). The paper prints compliance and iteration count.
  const benchmarks = [[150, 50, 202.7, 39], [180, 60, 203.92, 49]].map(([nx, ny, published, publishedIterations]) => {
    const r = optimise(mbb(nx, ny), { volume: 0.5, penal: 3, rmin: 1, filter: 'sensitivity', tol: 0.01, maxIter: 200 });
    return { nx, ny, published, publishedIterations, ours: r.compliance, iterations: r.iterations,
      errorPercent: 100 * (r.compliance - published) / published };
  });

  // Filtered runs, compared with a Python transcription of the published top88.m (scripts/reference_top88.py).
  const filtered = ['sensitivity', 'density'].map(filter => {
    const r = optimise(mbb(60, 20), { volume: 0.5, rmin: 1.5, filter, maxIter: 200 });
    return { nx: 60, ny: 20, filter, ours: r.compliance, iterations: r.iterations };
  });

  const cantileverRows = [[20, 5], [40, 10], [80, 20], [160, 40]].map(([nx, ny]) => {
    const problem = cantilever(nx, ny);
    const fem = analyse(problem, new Float64Array(nx * ny).fill(1));
    const hand = handDeflection(nx / ny, 1);
    return { nx, ny, fem, hand, errorPercent: 100 * (fem - hand) / hand };
  });

  // Mesh check: same shape problem, filter radius held at the same physical size.
  const mesh = [1, 1.5, 2, 3].map(scale => {
    const nx = 60 * scale, ny = 20 * scale;
    const problem = mbb(nx, ny);
    const r = optimise(problem, { volume: 0.5, rmin: 1.8 * scale, maxIter: 120 });
    const hard = analyse(problem, harden(r.x, 0.5));
    return { nx, ny, rmin: 1.8 * scale, grey: r.compliance, hard };
  });

  return { benchmarks, filtered, cantilever: cantileverRows, mesh };
}

if (process.argv[1]?.endsWith('validate.mjs')) {
  const out = runValidation();
  writeFileSync(new URL('../eval/validation.json', import.meta.url), JSON.stringify(out, null, 1) + '\n');
  console.log(out);
}
