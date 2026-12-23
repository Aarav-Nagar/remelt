// Plane-stress finite elements on a grid of square four-node elements, thickness 1, Young's modulus 1.
// The element matrix and the node layout follow the published 88-line code (Andreassen et al. 2011);
// the banded Cholesky solver is our own.

export const NU = 0.3;

/** 8x8 stiffness matrix of one square element, row-major. Node order: bottom-left, bottom-right, top-right, top-left. */
export const KE = (() => {
  const A11 = [[12, 3, -6, -3], [3, 12, 3, 0], [-6, 3, 12, -3], [-3, 0, -3, 12]];
  const A12 = [[-6, -3, 0, 3], [-3, -6, -3, -6], [0, -3, -6, 3], [3, -6, 3, -6]];
  const B11 = [[-4, 3, -2, 9], [3, -4, -9, 4], [-2, -9, -4, -3], [9, 4, -3, -4]];
  const B12 = [[2, -3, 4, -9], [-3, 2, 9, -2], [4, 9, 2, 3], [-9, -2, 3, 2]];
  const k = new Float64Array(64);
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const i = r % 4, j = c % 4;
      let a, b;
      if (r < 4 && c < 4) { a = A11[i][j]; b = B11[i][j]; }
      else if (r < 4) { a = A12[i][j]; b = B12[i][j]; }
      else if (c < 4) { a = A12[j][i]; b = B12[j][i]; }
      else { a = A11[i][j]; b = B11[i][j]; }
      k[r * 8 + c] = (a + NU * b) / (24 * (1 - NU * NU));
    }
  }
  return k;
})();

/** Node number. x runs 0..nx left to right, y runs 0..ny top to bottom. */
export const nodeAt = (ny, x, y) => x * (ny + 1) + y;

/** The 8 degrees of freedom of element (ex, ey). Degree 2n is rightward, 2n+1 is upward. */
export function elementDofs(ny, ex, ey) {
  const topLeft = nodeAt(ny, ex, ey), topRight = nodeAt(ny, ex + 1, ey);
  const nodes = [topLeft + 1, topRight + 1, topRight, topLeft];
  const out = new Array(8);
  for (let i = 0; i < 4; i++) { out[2 * i] = 2 * nodes[i]; out[2 * i + 1] = 2 * nodes[i] + 1; }
  return out;
}

/**
 * Solver for one grid. Elements are numbered ex * ny + ey.
 * @param fixed degrees of freedom held at zero
 */
export function makeSolver(nx, ny, fixed) {
  const n = 2 * (nx + 1) * (ny + 1);
  const band = 2 * (ny + 1) + 3;               // largest column distance from the diagonal
  const width = band + 1;
  const A = new Float64Array(n * width);       // A[i*width + (i-j)] holds K[i][j] for j <= i
  const u = new Float64Array(n);
  const held = new Uint8Array(n);
  for (const d of fixed) held[d] = 1;
  const dofs = [];
  for (let ex = 0; ex < nx; ex++) for (let ey = 0; ey < ny; ey++) dofs.push(elementDofs(ny, ex, ey));

  /** Solve K u = f for element stiffness factors `modulus` (length nx*ny). Returns u, reused between calls. */
  function solve(modulus, f) {
    A.fill(0);
    for (let e = 0; e < dofs.length; e++) {
      const d = dofs[e], E = modulus[e];
      for (let r = 0; r < 8; r++) {
        const i = d[r];
        if (held[i]) continue;
        for (let c = 0; c < 8; c++) {
          const j = d[c];
          if (j > i || held[j]) continue;
          A[i * width + i - j] += E * KE[r * 8 + c];
        }
      }
    }
    for (let i = 0; i < n; i++) if (held[i]) A[i * width] = 1;

    // Banded Cholesky factorisation in place: K = L L^T.
    for (let i = 0; i < n; i++) {
      const first = Math.max(0, i - band), rowI = i * width + i;
      for (let j = first; j <= i; j++) {
        const rowJ = j * width + j;
        let sum = A[rowI - j];
        let p = rowI - first, q = rowJ - first, k = first;
        for (; k + 3 < j; k += 4, p -= 4, q -= 4) {
          sum -= A[p] * A[q] + A[p - 1] * A[q - 1] + A[p - 2] * A[q - 2] + A[p - 3] * A[q - 3];
        }
        for (; k < j; k++, p--, q--) sum -= A[p] * A[q];
        if (j < i) A[rowI - j] = sum / A[rowJ - j];
        else {
          if (!(sum > 1e-12)) throw new Error('unsupported');
          A[i * width] = Math.sqrt(sum);
        }
      }
    }
    for (let i = 0; i < n; i++) {
      let sum = held[i] ? 0 : f[i];
      for (let k = Math.max(0, i - band); k < i; k++) sum -= A[i * width + i - k] * u[k];
      u[i] = sum / A[i * width];
    }
    for (let i = n - 1; i >= 0; i--) {
      let sum = u[i];
      for (let k = Math.min(n - 1, i + band); k > i; k--) sum -= A[k * width + k - i] * u[k];
      u[i] = sum / A[i * width];
    }
    return u;
  }

  /** u_e^T KE u_e for every element (strain energy at unit stiffness, times two). */
  function energies(out) {
    for (let e = 0; e < dofs.length; e++) {
      const d = dofs[e];
      let s = 0;
      for (let r = 0; r < 8; r++) {
        let row = 0;
        for (let c = 0; c < 8; c++) row += KE[r * 8 + c] * u[d[c]];
        s += u[d[r]] * row;
      }
      out[e] = s;
    }
    return out;
  }

  return { solve, energies, dofs, size: n };
}
