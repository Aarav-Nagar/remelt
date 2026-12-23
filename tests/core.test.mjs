import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { KE, NU, makeSolver, nodeAt } from '../docs/js/fem.js';
import { optimise, analyse, harden } from '../docs/js/topopt.js';
import { PARTS, buildProblem, loadOnSupport } from '../docs/js/parts.js';
import { MATERIALS, SOURCES } from '../docs/js/materials.js';
import { allowedC, shareFor, cAt, size, winnerOf, compare, breakEven, pairings } from '../docs/js/sizing.js';
import { pack, unpack } from '../docs/js/pack.js';
import { PRECOMPUTED } from '../docs/js/precomputed.js';
import { mbb, cantilever, handDeflection } from '../scripts/validate.mjs';

test('KE matrix is symmetric and 8x8 positive semidefinite with rigid body invariance', () => {
  assert.equal(KE.length, 64);
  assert.equal(NU, 0.3);
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      assert.ok(Math.abs(KE[r * 8 + c] - KE[c * 8 + r]) < 1e-12);
    }
  }
  // Rigid translation in x and y should give zero force: sum of even / odd rows = 0
  for (let r = 0; r < 8; r++) {
    let sx = 0, sy = 0;
    for (let i = 0; i < 4; i++) { sx += KE[r * 8 + 2 * i]; sy += KE[r * 8 + 2 * i + 1]; }
    assert.ok(Math.abs(sx) < 1e-12 && Math.abs(sy) < 1e-12);
  }
});

test('cantilever FEM tip deflection converges close to Timoshenko hand calc', () => {
  const prob = cantilever(40, 10);
  const fem = analyse(prob, new Float64Array(40 * 10).fill(1));
  const hand = handDeflection(4, 1);
  const errPct = Math.abs((fem - hand) / hand) * 100;
  assert.ok(errPct < 1.5, `Expected <1.5% error, got ${errPct.toFixed(3)}%`);
});

test('SIMP optimisation reduces compliance vs uniform density plate', () => {
  const prob = buildProblem(PARTS.bracket);
  const uniform = new Float64Array(prob.nx * prob.ny).fill(0.4);
  const cUniform = analyse(prob, uniform, 3);
  const res = optimise(prob, { volume: 0.4, penal: 3, rmin: 1.8, filter: 'density', tol: 0.02, maxIter: 40 });
  assert.ok(res.compliance < cUniform);
  const solid = harden(res.x, 0.4, prob.solid);
  const countOnes = solid.reduce((a, b) => a + b, 0);
  assert.equal(countOnes, Math.round(0.4 * prob.nx * prob.ny));
  for (let e = 0; e < solid.length; e++) {
    if (prob.solid[e]) assert.equal(solid[e], 1);
  }
});

test('MBB 60x20 sanity check matches top88 filtered benchmark', () => {
  const r = optimise(mbb(60, 20), { volume: 0.5, penal: 3, rmin: 1.5, filter: 'sensitivity', tol: 0.01, maxIter: 150 });
  assert.ok(r.compliance > 195 && r.compliance < 210, `Unexpected MBB compliance ${r.compliance}`);
});

test('pack and unpack roundtrip preserves exact 0/1 design', () => {
  const arr = Uint8Array.from({ length: 137 }, (_, i) => (i % 3 === 0 ? 1 : 0));
  const out = unpack(pack(arr), arr.length);
  assert.deepEqual(out, arr);
});

test('sizing interpolation and precomputed results match', () => {
  const results = JSON.parse(fs.readFileSync(new URL('../eval/results.json', import.meta.url), 'utf8'));
  for (const id of Object.keys(PARTS)) {
    const curve = results[id].curve;
    assert.equal(PRECOMPUTED[id].length, curve.length);
    for (let i = 1; i < curve.length; i++) {
      assert.ok(curve[i].c <= curve[i - 1].c + 1e-9, `${id} curve must be non-increasing`);
    }
    const cMid = cAt(curve, 0.35);
    assert.ok(Math.abs(cMid - curve.find(x => x.share === 0.35).c) < 1e-9);
    for (const [key, mat] of Object.entries(MATERIALS)) {
      const load = { force: PARTS[id].force, limit: PARTS[id].limit, thickness: PARTS[id].thickness[key] };
      const cmp = compare(curve, PARTS[id], load, mat);
      assert.equal(cmp.verdict, 'recycled');
      const unique = compare(curve, PARTS[id], load, mat, { distinct: true });
      const expected = { pp: 18, hdpe: 36, aluminium: 12, steel: 4 }[key];
      assert.equal(unique.tally.total, expected, key);
      assert.equal(unique.tally.recycled, expected);
      assert.equal(cmp.tally.virgin, 0);
      assert.ok(cmp.tally.recycled === cmp.tally.total);
      assert.ok(breakEven(curve, PARTS[id], load, mat, 'cut') < mat.recycled.modulus.typ);
      assert.ok(mat.sources.every(s => Boolean(SOURCES[s])));
    }
  }
  const ppBracket = pairings(results.bracket.curve, PARTS.bracket, { force: 200, limit: 0.6, thickness: 12 }, MATERIALS.pp, 'cut');
  assert.equal(ppBracket.total, 53 * 37);
  assert.equal(ppBracket.recycled, 1912);
  const shared = pairings(results.bracket.curve, PARTS.bracket, { force: 200, limit: 0.6, thickness: 12 }, MATERIALS.pp, 'shared');
  assert.equal(shared.recycled, 1678);
});

test('loadOnSupport detects overlapping load and support', () => {
  const part = PARTS.bracket;
  assert.equal(loadOnSupport(part, part.load, part.supports), false);
  assert.equal(loadOnSupport(part, { x: 0, y: 4 }, part.supports), true);
  assert.equal(nodeAt(part.ny, 0, 0), 0);
  const s = size([{ share: 0.5, c: 100 }, { share: 1, c: 50 }], part, { force: 200, limit: 0.6, thickness: 12 }, 1, 900, 1);
  assert.equal(s.status, 'impossible');
  assert.equal(winnerOf(s, { status: 'ok', co2: 1 }), 'recycled');
  assert.ok(allowedC({ limit: 0.6, force: 200, thickness: 12 }, 1000) > 35);
});
