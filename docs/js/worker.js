// Web Worker: runs 2D plane-stress SIMP optimisation when the user moves the load or supports.
import { PARTS, buildProblem, loadOnSupport } from './parts.js';
import { optimise, analyse, harden } from './topopt.js';
import { envelope } from './sizing.js';

const CUSTOM_SHARES = [0.15, 0.25, 0.35, 0.5, 0.7, 1];

self.onmessage = ({ data }) => {
  const { jobId, partId, load, supports } = data;
  const part = PARTS[partId];
  if (!part || loadOnSupport(part, load, supports)) {
    self.postMessage({ type: 'invalid', jobId });
    return;
  }
  try {
    const problem = buildProblem(part, load, supports);
    const trials = [];
    for (let i = 0; i < CUSTOM_SHARES.length; i++) {
      const share = CUSTOM_SHARES[i];
      let x;
      if (share >= 1) {
        x = new Float64Array(problem.nx * problem.ny).fill(1);
      } else {
        x = optimise(problem, {
          volume: share,
          rmin: 1.8,
          filter: 'density',
          tol: 0.03,
          maxIter: 32,
          onStep: ({ iterations }) => {
            if (iterations === 1 || iterations % 8 === 0) {
              self.postMessage({
                type: 'progress',
                jobId,
                stepIndex: i + 1,
                totalSteps: CUSTOM_SHARES.length,
                share,
                iterations,
              });
            }
          },
        }).x;
      }
      const design = harden(x, share, problem.solid);
      const c = analyse(problem, design);
      trials.push({ share, c, design });
      const partial = envelope(trials).map(t => ({
        share: t.share,
        c: t.c,
        design: t.design,
      }));
      self.postMessage({
        type: 'partial',
        jobId,
        stepIndex: i + 1,
        totalSteps: CUSTOM_SHARES.length,
        curve: partial,
      });
    }
    const finalCurve = envelope(trials).map(t => ({
      share: t.share,
      c: t.c,
      design: t.design,
    }));
    self.postMessage({ type: 'done', jobId, curve: finalCurve });
  } catch (err) {
    self.postMessage({ type: 'error', jobId, message: err?.message || 'Solve failed' });
  }
};
