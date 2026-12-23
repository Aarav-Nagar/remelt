"""Python transcription of top88.m (Andreassen et al. 2011) used only to cross-check the JavaScript solver.
Needs numpy and scipy. Source: https://www.topopt.mek.dtu.dk/Apps-and-software/Efficient-topology-optimization-in-MATLAB
"""
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import spsolve


def top88(nelx, nely, volfrac=0.5, penal=3.0, rmin=1.5, ft=1, maxit=200):
    nu, Emin = 0.3, 1e-9
    A11 = np.array([[12, 3, -6, -3], [3, 12, 3, 0], [-6, 3, 12, -3], [-3, 0, -3, 12]])
    A12 = np.array([[-6, -3, 0, 3], [-3, -6, -3, -6], [0, -3, -6, 3], [3, -6, 3, -6]])
    B11 = np.array([[-4, 3, -2, 9], [3, -4, -9, 4], [-2, -9, -4, -3], [9, 4, -3, -4]])
    B12 = np.array([[2, -3, 4, -9], [-3, 2, 9, -2], [4, 9, 2, 3], [-9, -2, 3, 2]])
    KE = (np.block([[A11, A12], [A12.T, A11]]) + nu * np.block([[B11, B12], [B12.T, B11]])) / (1 - nu**2) / 24
    nodenrs = np.arange((1 + nelx) * (1 + nely)).reshape(1 + nely, 1 + nelx, order='F')
    edofVec = (2 * nodenrs[:-1, :-1] + 2).reshape(nelx * nely, order='F')
    edofMat = edofVec[:, None] + np.array([0, 1, 2 * nely + 2, 2 * nely + 3, 2 * nely, 2 * nely + 1, -2, -1])
    iK = np.kron(edofMat, np.ones((8, 1), int)).ravel()
    jK = np.kron(edofMat, np.ones((1, 8), int)).ravel()
    ndof = 2 * (nely + 1) * (nelx + 1)
    F, U = np.zeros(ndof), np.zeros(ndof)
    F[1] = -1
    fixed = np.union1d(np.arange(0, 2 * (nely + 1), 2), [ndof - 1])
    free = np.setdiff1d(np.arange(ndof), fixed)
    H = np.zeros((nelx * nely, nelx * nely))
    for i1 in range(nelx):
        for j1 in range(nely):
            for i2 in range(nelx):
                for j2 in range(nely):
                    H[i1 * nely + j1, i2 * nely + j2] = max(0, rmin - np.hypot(i1 - i2, j1 - j2))
    Hs = H.sum(1)
    x = np.full(nelx * nely, volfrac)
    xPhys, change, loop, c = x.copy(), 1.0, 0, 0.0
    while change > 0.01 and loop < maxit:
        loop += 1
        sK = (KE.ravel()[None, :] * (Emin + xPhys**penal * (1 - Emin))[:, None]).ravel()
        K = coo_matrix((sK, (iK, jK)), (ndof, ndof)).tocsr()
        U[free] = spsolve(K[free][:, free].tocsc(), F[free])
        ce = np.einsum('ij,jk,ik->i', U[edofMat], KE, U[edofMat])
        c = ((Emin + xPhys**penal * (1 - Emin)) * ce).sum()
        dc = -penal * (1 - Emin) * xPhys**(penal - 1) * ce
        dv = np.ones(nelx * nely)
        if ft == 1:
            dc = H @ (x * dc) / Hs / np.maximum(1e-3, x)
        else:
            dc, dv = H @ (dc / Hs), H @ (dv / Hs)
        l1, l2 = 0.0, 1e9
        while (l2 - l1) / (l1 + l2) > 1e-3:
            mid = 0.5 * (l1 + l2)
            xnew = np.maximum(0, np.maximum(x - 0.2, np.minimum(1, np.minimum(x + 0.2, x * np.sqrt(-dc / dv / mid)))))
            xPhys = xnew.copy() if ft == 1 else H @ xnew / Hs
            l1, l2 = (mid, l2) if xPhys.sum() > volfrac * nelx * nely else (l1, mid)
        change = np.abs(xnew - x).max()
        x = xnew
    return c, loop


for ft, name in ((1, 'sensitivity'), (2, 'density')):
    c, loop = top88(60, 20, ft=ft)
    print(f'{name}: compliance {c:.4f} after {loop} iterations')
