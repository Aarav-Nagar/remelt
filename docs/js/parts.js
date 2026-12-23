// The three parts. Sizes in millimetres, loads in newtons. Positions are grid nodes:
// x from 0 (left) to nx, y from 0 (top) to ny.
import { nodeAt } from './fem.js';

export const PARTS = {
  bracket: {
    name: 'Shelf bracket', w: 240, h: 160, nx: 60, ny: 40,
    load: { x: 57, y: 0 },
    supports: [{ x: 0, y: 3, kind: 'fixed' }, { x: 0, y: 37, kind: 'fixed' }],
    force: 200, forceRange: [50, 600, 10], limit: 0.6, limitRange: [0.2, 2, 0.05],
    thickness: { pp: 12, hdpe: 12, aluminium: 2, steel: 1.5 },
    story: 'Two screws on the wall hold it. The shelf pushes down.',
  },
  rack: {
    name: 'Bike rack arm', w: 400, h: 120, nx: 80, ny: 24,
    load: { x: 77, y: 0 },
    supports: [{ x: 0, y: 3, kind: 'fixed' }, { x: 0, y: 21, kind: 'fixed' }],
    force: 250, forceRange: [50, 600, 10], limit: 3, limitRange: [1, 8, 0.25],
    thickness: { pp: 25, hdpe: 25, aluminium: 4, steel: 2.5 },
    story: 'An arm sticks out from a post. A bike hangs near the end.',
  },
  bridge: {
    name: 'Small footbridge beam', w: 3000, h: 500, nx: 96, ny: 16,
    load: { x: 48, y: 0 },
    supports: [{ x: 0, y: 16, kind: 'fixed' }, { x: 96, y: 16, kind: 'roller' }],
    force: 3000, forceRange: [500, 6000, 100], limit: 6, limitRange: [2, 15, 0.5],
    thickness: { pp: 60, hdpe: 60, aluminium: 8, steel: 5 },
    story: 'A beam rests on two banks. People stand in the middle.',
  },
};

const SUPPORT_HALF = 2, LOAD_HALF = 1, KEEP = 2.6;

/** Nodes of a short patch centred on p, running along the edge p sits on (across the load if inside). */
function patch(part, p, half, preferVertical) {
  const vertical = (p.x === 0 || p.x === part.nx) && !(p.y === 0 || p.y === part.ny) ? true
    : (p.y === 0 || p.y === part.ny) && !(p.x === 0 || p.x === part.nx) ? false : preferVertical;
  const nodes = [];
  for (let k = -half; k <= half; k++) {
    const x = vertical ? p.x : p.x + k, y = vertical ? p.y + k : p.y;
    if (x >= 0 && x <= part.nx && y >= 0 && y <= part.ny) nodes.push([x, y]);
  }
  return nodes;
}

export const supportNodes = (part, s) => patch(part, s, SUPPORT_HALF, true);
export const loadNodes = (part, p) => patch(part, p, LOAD_HALF, false);

/** Build the finite element problem for a part with the given load and support positions (unit downward load). */
export function buildProblem(part, load = part.load, supports = part.supports) {
  const { nx, ny } = part;
  const fixed = new Set();
  for (const s of supports) {
    for (const [x, y] of supportNodes(part, s)) {
      const n = nodeAt(ny, x, y);
      if (s.kind === 'fixed') fixed.add(2 * n);
      fixed.add(2 * n + 1);
    }
  }
  const force = new Float64Array(2 * (nx + 1) * (ny + 1));
  const nodes = loadNodes(part, load);
  for (const [x, y] of nodes) force[2 * nodeAt(ny, x, y) + 1] = -1 / nodes.length;
  // Material is kept around the load and the supports, where a real part needs a pad or a screw boss.
  const solid = new Uint8Array(nx * ny);
  const points = [load, ...supports];
  for (let ex = 0; ex < nx; ex++) {
    for (let ey = 0; ey < ny; ey++) {
      if (points.some(p => Math.hypot(ex + 0.5 - p.x, ey + 0.5 - p.y) < KEEP)) solid[ex * ny + ey] = 1;
    }
  }
  return { nx, ny, fixed: [...fixed], force, solid };
}

/** True when the load sits on a support, so nothing has to carry it. */
export const loadOnSupport = (part, load, supports) =>
  supports.some(s => Math.hypot(load.x - s.x, load.y - s.y) <= SUPPORT_HALF + LOAD_HALF + 1);
