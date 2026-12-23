// Runs the comparison described in ANALYSIS.md. Writes eval/results.json and docs/js/precomputed.js.
// The three parts run in parallel, one worker thread each.
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import { writeFileSync } from 'node:fs';
import { PARTS, buildProblem } from '../docs/js/parts.js';
import { MATERIALS } from '../docs/js/materials.js';
import { SHARES, tryShare, envelope, compare, breakEven, pairings, allowedC, shareFor } from '../docs/js/sizing.js';
import { pack } from '../docs/js/pack.js';

export const loadOf = (part, key) => ({ force: part.force, limit: part.limit, thickness: part.thickness[key] });
export const curveFor = id => {
  const problem = buildProblem(PARTS[id]);
  return envelope(SHARES.map(s => tryShare(problem, s)));
};

function studyPart(id) {
  const part = PARTS[id], problem = buildProblem(part), curve = curveFor(id);
  const materials = {};
  for (const [key, material] of Object.entries(MATERIALS)) {
    const load = loadOf(part, key);
    const result = compare(curve, part, load, material);
    const { virgin: v, recycled: r } = material;
    // The simple rule: with a free choice of thickness, mass ratio = density ratio x stiffness ratio.
    const carbonRatio = material.carbon.cut.recycled[0] / material.carbon.cut.virgin[0];
    const thicknessRule = carbonRatio * (r.density.typ / v.density.typ) * (v.modulus.typ / r.modulus.typ);
    const t = result.typical;
    const shapeRatio = t.virgin.co2 && t.recycled.co2 ? t.recycled.co2 / t.virgin.co2 : null;
    // Check the reading between tried shares by optimising at the share that was read off.
    const checks = {};
    for (const side of ['virgin', 'recycled']) {
      if (t[side].status !== 'ok') continue;
      const cMax = allowedC(load, material[side].modulus.typ);
      checks[side] = 100 * (tryShare(problem, t[side].share).c - cMax) / cMax;
    }
    materials[key] = { ...result, breakEven: breakEven(curve, part, load, material),
      breakEvenShared: breakEven(curve, part, load, material, 'shared'),
      sheets: { cut: pairings(curve, part, load, material, 'cut'), shared: pairings(curve, part, load, material, 'shared') },
      thicknessRule, shapeRatio, checkPercent: checks };
  }
  return { curve: curve.map(({ share, c }) => ({ share, c })), materials, packed: curve.map(t => pack(t.design)) };
}

if (!isMainThread) parentPort.postMessage(studyPart(workerData));
else if (process.argv[1]?.endsWith('study.mjs')) {
  const ids = Object.keys(PARTS);
  const done = await Promise.all(ids.map(id => new Promise((resolve, reject) => {
    new Worker(new URL(import.meta.url), { workerData: id }).on('message', resolve).on('error', reject);
  })));
  const results = {}, precomputed = {};
  ids.forEach((id, i) => {
    const { packed, ...rest } = done[i];
    results[id] = rest;
    precomputed[id] = rest.curve.map((t, k) => ({ share: t.share, c: Number(t.c.toPrecision(7)), design: packed[k] }));
  });
  writeFileSync(new URL('../eval/results.json', import.meta.url), JSON.stringify(results, null, 1) + '\n');
  writeFileSync(new URL('../docs/js/precomputed.js', import.meta.url),
    '// Made by scripts/study.mjs: the curve and shapes for the three parts as they first appear.\n'
    + 'export const PRECOMPUTED = ' + JSON.stringify(precomputed) + ';\n');
  for (const id of ids) {
    console.log(id, results[id].curve.map(t => `${t.share}:${t.c.toPrecision(4)}`).join(' '));
    for (const [k, m] of Object.entries(results[id].materials)) {
      const t = m.typical;
      console.log(' ', k, m.verdict, `${m.tally.recycled}/${m.tally.virgin}/${m.tally.neither} of ${m.tally.total}`,
        't', t.virgin.share?.toFixed(3), t.virgin.co2?.toFixed(3), t.recycled.share?.toFixed(3), t.recycled.co2?.toFixed(3),
        'BE', m.breakEven?.toFixed(0), m.breakEvenShared?.toFixed(0), 'sheets', JSON.stringify(m.sheets),
        'ratio', m.shapeRatio?.toFixed(3), 'rule', m.thicknessRule.toFixed(3), 'chk', JSON.stringify(m.checkPercent));
    }
  }
}
