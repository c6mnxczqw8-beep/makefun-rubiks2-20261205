// Two-phase solver (Kociemba's algorithm), written for this entry.
//
// Phase 1 drives the cube into the subgroup <U, D, R2, F2, L2, B2> (all
// edges oriented, corners oriented, the four slice edges inside the slice),
// guided by BFS distance tables over (twist x slice) and (flip x slice).
// Phase 2 finishes inside that subgroup's ten moves, guided by BFS tables
// over (corner permutation x slice x parity) and (UD-edge permutation x
// slice x parity). solve() first finds a solution, then — unless `first`
// is set — keeps searching for shorter ones until its node budget is spent,
// always returning the best found. All budgets count search nodes, never
// the clock, and the search order is fixed, so runs are byte-identical.

import { BASIC, Cube } from './cube.mjs';

// ------------------------------------------------------------ combinatorics

const cnk = (n, k) => {
  if (n < k) return 0;
  if (k > n / 2) k = n - k;
  let s = 1;
  for (let i = n, j = 1; i !== n - k; i--, j++) { s *= i; s /= j; }
  return s;
};
const fact = (n) => { let r = 1; for (let i = 2; i <= n; i++) r *= i; return r; };
const rotL = (a, l, r) => { const t = a[l]; for (let i = l; i < r; i++) a[i] = a[i + 1]; a[r] = t; };
const rotR = (a, l, r) => { const t = a[r]; for (let i = r; i > l; i--) a[i] = a[i - 1]; a[l] = t; };

/**
 * Permutation coordinate over the cubies start..end of the corners or the
 * edges: a combination index (which positions they occupy) times a factorial
 * index (their order there), optionally read from the far end. get/set pair.
 */
function permCoord(corners, start, end, fromEnd = false) {
  const span = end - start;
  const orderBase = fact(span + 1);
  const top = corners ? 7 : 11;
  const key = corners ? 'cp' : 'ep';
  const our = new Array(span + 1).fill(0);
  return {
    set(cube, index) {
      for (let i = 0; i <= span; i++) our[i] = i + start;
      let b = index % orderBase;
      let a = (index / orderBase) | 0;
      const perm = cube[key];
      for (let i = 0; i <= top; i++) perm[i] = -1;
      for (let j = 1; j <= span; j++) {
        let k = b % (j + 1);
        b = (b / (j + 1)) | 0;
        while (k-- > 0) rotR(our, 0, j);
      }
      let x = span;
      if (fromEnd) {
        for (let j = 0; j <= top; j++) {
          const c = cnk(top - j, x + 1);
          if (a - c >= 0) { perm[j] = our[span - x]; a -= c; x--; }
        }
      } else {
        for (let j = top; j >= 0; j--) {
          const c = cnk(j, x + 1);
          if (a - c >= 0) { perm[j] = our[x]; a -= c; x--; }
        }
      }
      return cube;
    },
    get(cube) {
      const perm = cube[key];
      for (let i = 0; i <= span; i++) our[i] = -1;
      let a = 0, b = 0, x = 0;
      if (fromEnd) {
        for (let j = top; j >= 0; j--) {
          if (start <= perm[j] && perm[j] <= end) { a += cnk(top - j, x + 1); our[span - x] = perm[j]; x++; }
        }
      } else {
        for (let j = 0; j <= top; j++) {
          if (start <= perm[j] && perm[j] <= end) { a += cnk(j, x + 1); our[x] = perm[j]; x++; }
        }
      }
      for (let j = span; j >= 0; j--) {
        let k = 0;
        while (our[j] !== start + j) { rotL(our, 0, j); k++; }
        b = (j + 1) * b + k;
      }
      return a * orderBase + b;
    },
  };
}

// ------------------------------------------------------------ coordinates

export const COORD = {
  twist: {
    set(cube, v) {
      let parity = 0;
      for (let i = 6; i >= 0; i--) { const o = v % 3; v = (v / 3) | 0; cube.co[i] = o; parity += o; }
      cube.co[7] = (3 - (parity % 3)) % 3;
      return cube;
    },
    get(cube) { let v = 0; for (let i = 0; i <= 6; i++) v = 3 * v + cube.co[i]; return v; },
  },
  flip: {
    set(cube, v) {
      let parity = 0;
      for (let i = 10; i >= 0; i--) { const o = v % 2; v = (v / 2) | 0; cube.eo[i] = o; parity += o; }
      cube.eo[11] = (2 - (parity % 2)) % 2;
      return cube;
    },
    get(cube) { let v = 0; for (let i = 0; i <= 10; i++) v = 2 * v + cube.eo[i]; return v; },
  },
  /** Full corner permutation as a Lehmer (factorial number system) index. */
  cornerPerm: {
    set(cube, v) {
      const avail = [0, 1, 2, 3, 4, 5, 6, 7];
      for (let i = 0; i < 8; i++) {
        const f = fact(7 - i);
        const k = (v / f) | 0;
        v %= f;
        cube.cp[i] = avail.splice(k, 1)[0];
      }
      return cube;
    },
    get(cube) {
      let v = 0;
      for (let i = 0; i < 8; i++) {
        let k = 0;
        for (let j = i + 1; j < 8; j++) if (cube.cp[j] < cube.cp[i]) k++;
        v += k * fact(7 - i);
      }
      return v;
    },
  },
  URFtoDLF: permCoord(true, 0, 5),
  URtoUL: permCoord(false, 0, 2),
  UBtoDF: permCoord(false, 3, 5),
  URtoDF: permCoord(false, 0, 5),
  FRtoBR: permCoord(false, 8, 11, true),
};

const cornerParity = (cube) => {
  let s = 0;
  for (let i = 7; i >= 1; i--) for (let j = i - 1; j >= 0; j--) if (cube.cp[j] > cube.cp[i]) s++;
  return s % 2;
};

// ------------------------------------------------------------ tables

export const N_TWIST = 2187, N_FLIP = 2048, N_FRtoBR = 11880, N_SLICE1 = 495, N_SLICE2 = 24;
const N_URFtoDLF = 20160, N_URtoDF = 20160, N_URtoUL = 1320, N_UBtoDF = 1320, N_CP = 40320;

const PARITY_MOVE = [
  [1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1],
  [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0],
];
/** Phase 2's moves: U, U2, U', R2, F2, D, D2, D', L2, B2. */
const MOVES2 = [0, 1, 2, 4, 7, 9, 10, 11, 13, 16];
const IN_MOVES2 = new Uint8Array(18);
for (const m of MOVES2) IN_MOVES2[m] = 1;

/** Successors of a move of face `last` (6 = none yet): never the same face
 *  twice, and opposite faces only in the order U<D, R<L, F<B. */
const NEXT1 = Array.from({ length: 7 }, (_, last) => {
  const out = [];
  for (let face = 0; face < 6; face++) if (last === 6 || (face !== last && face !== last - 3)) for (let p = 0; p < 3; p++) out.push(face * 3 + p);
  return Int8Array.from(out);
});
const NEXT2 = Array.from({ length: 7 }, (_, last) => Int8Array.from(MOVES2.filter((m) => last === 6 || (((m / 3) | 0) !== last && ((m / 3) | 0) !== last - 3))));

export const T = {};

function moveTable(corners, coord, size) {
  const table = new Int32Array(size * 18);
  const cube = new Cube();
  const apply = corners ? 'cornerMultiply' : 'edgeMultiply';
  for (let i = 0; i < size; i++) {
    COORD[coord].set(cube, i);
    for (let j = 0; j < 6; j++) {
      for (let k = 0; k < 3; k++) {
        cube[apply](BASIC[j]);
        table[i * 18 + j * 3 + k] = COORD[coord].get(cube);
      }
      cube[apply](BASIC[j]);
    }
  }
  return table;
}

/** The corner-permutation move table, built by composing permutations
 *  directly (the generic table builder's coordinate setter is too slow
 *  at 40,320 states). */
function cornerPermMoveTable() {
  const table = new Int32Array(N_CP * 18);
  const perm = new Array(8);
  const next = new Array(8);
  const cube = new Cube();
  for (let i = 0; i < N_CP; i++) {
    COORD.cornerPerm.set(cube, i);
    for (let j = 0; j < 8; j++) perm[j] = cube.cp[j];
    for (let face = 0; face < 6; face++) {
      const bcp = BASIC[face].cp;
      for (let j = 0; j < 8; j++) next[j] = perm[j];
      for (let power = 0; power < 3; power++) {
        const cur = next.slice();
        for (let to = 0; to < 8; to++) next[to] = cur[bcp[to]];
        // Encode `next` as a Lehmer index.
        let v = 0;
        for (let a = 0; a < 8; a++) {
          let k = 0;
          for (let b = a + 1; b < 8; b++) if (next[b] < next[a]) k++;
          v += k * fact(7 - a);
        }
        table[i * 18 + face * 3 + power] = v;
      }
    }
  }
  return table;
}

/** Exact BFS distances from state 0 over the given moves. */
function bfsTable(size, moves, next) {
  const table = new Uint8Array(size).fill(255);
  table[0] = 0;
  const queue = new Int32Array(size);
  let head = 0, tail = 0;
  queue[tail++] = 0;
  while (head < tail) {
    const cur = queue[head++];
    const d = table[cur] + 1;
    for (const m of moves) {
      const n = next(cur, m);
      if (table[n] === 255) { table[n] = d; queue[tail++] = n; }
    }
  }
  return table;
}

const ALL_MOVES = Array.from({ length: 18 }, (_, m) => m);

export function initTables() {
  if (T.ready) return;
  T.twist = moveTable(true, 'twist', N_TWIST);
  T.flip = moveTable(false, 'flip', N_FLIP);
  T.FRtoBR = moveTable(false, 'FRtoBR', N_FRtoBR);
  T.URFtoDLF = moveTable(true, 'URFtoDLF', N_URFtoDLF);
  T.URtoDF = moveTable(false, 'URtoDF', N_URtoDF);
  T.URtoUL = moveTable(false, 'URtoUL', N_URtoUL);
  T.UBtoDF = moveTable(false, 'UBtoDF', N_UBtoDF);
  T.cornerPerm = cornerPermMoveTable();
  // Merge the two 3-edge coordinates into the 6-edge URtoDF coordinate.
  T.merge = new Int32Array(336 * 336);
  {
    const a = new Cube(), b = new Cube();
    for (let x = 0; x < 336; x++) {
      for (let y = 0; y < 336; y++) {
        COORD.URtoUL.set(a, x);
        COORD.UBtoDF.set(b, y);
        let bad = false;
        for (let i = 0; i < 8; i++) {
          if (a.ep[i] !== -1) {
            if (b.ep[i] !== -1) { bad = true; break; }
            b.ep[i] = a.ep[i];
          }
        }
        T.merge[x * 336 + y] = bad ? -1 : COORD.URtoDF.get(b);
      }
    }
  }
  const sliceOf = (frtobr) => (frtobr / 24) | 0;
  T.sliceTwist = bfsTable(N_SLICE1 * N_TWIST, ALL_MOVES, (i, m) => {
    const slice = i % N_SLICE1, twist = (i / N_SLICE1) | 0;
    return T.twist[twist * 18 + m] * N_SLICE1 + sliceOf(T.FRtoBR[slice * 24 * 18 + m]);
  });
  T.sliceFlip = bfsTable(N_SLICE1 * N_FLIP, ALL_MOVES, (i, m) => {
    const slice = i % N_SLICE1, flip = (i / N_SLICE1) | 0;
    return T.flip[flip * 18 + m] * N_SLICE1 + sliceOf(T.FRtoBR[slice * 24 * 18 + m]);
  });
  T.sliceURFtoDLFParity = bfsTable(N_SLICE2 * N_URFtoDLF * 2, MOVES2, (i, m) => {
    const parity = i % 2;
    const slice = ((i / 2) | 0) % N_SLICE2;
    const c = (i / 2 / N_SLICE2) | 0;
    return (T.URFtoDLF[c * 18 + m] * N_SLICE2 + T.FRtoBR[slice * 18 + m]) * 2 + PARITY_MOVE[parity][m];
  });
  T.sliceURtoDFParity = bfsTable(N_SLICE2 * N_URtoDF * 2, MOVES2, (i, m) => {
    const parity = i % 2;
    const slice = ((i / 2) | 0) % N_SLICE2;
    const c = (i / 2 / N_SLICE2) | 0;
    return (T.URtoDF[c * 18 + m] * N_SLICE2 + T.FRtoBR[slice * 18 + m]) * 2 + PARITY_MOVE[parity][m];
  });
  // Extra exact-distance tables used only by the IDA* stage (ida.mjs).
  T.frDist = bfsTable(N_FRtoBR, ALL_MOVES, (i, m) => T.FRtoBR[i * 18 + m]);
  T.cpDist = bfsTable(N_CP, ALL_MOVES, (i, m) => T.cornerPerm[i * 18 + m]);
  T.ready = true;
}

// ------------------------------------------------------------ the search

/**
 * The best solution of `cube` found within `maxLength` moves and `nodes`
 * search nodes: {moves, nodes}. With `first`, stops at the first solution.
 * moves is null when no solution fits.
 */
export function solve(cube, { maxLength = 22, nodes = Infinity, first = false } = {}) {
  initTables();
  const flip0 = COORD.flip.get(cube);
  const twist0 = COORD.twist.get(cube);
  const frtobr0 = COORD.FRtoBR.get(cube);
  const slice0 = (frtobr0 / 24) | 0;
  const parity0 = cornerParity(cube);
  const urftodlf0 = COORD.URFtoDLF.get(cube);
  const urtoul0 = COORD.URtoUL.get(cube);
  const ubtodf0 = COORD.UBtoDF.get(cube);

  const path = new Int8Array(64);
  let best = null;
  let bestLen = maxLength + 1;
  let spent = 0;
  let stop = false;

  const dist1 = (flip, twist, slice) => Math.max(T.sliceFlip[N_SLICE1 * flip + slice], T.sliceTwist[N_SLICE1 * twist + slice]);
  const dist2 = (urtodf, urftodlf, frtobr, parity) =>
    Math.max(T.sliceURtoDFParity[(N_SLICE2 * urtodf + frtobr) * 2 + parity], T.sliceURFtoDLFParity[(N_SLICE2 * urftodlf + frtobr) * 2 + parity]);

  function phase2(depth, togo, urtodf, urftodlf, frtobr, parity, last) {
    if (++spent > nodes) { stop = true; return false; }
    if (togo === 0) return dist2(urtodf, urftodlf, frtobr, parity) === 0;
    if (dist2(urtodf, urftodlf, frtobr, parity) > togo) return false;
    const next = NEXT2[last];
    for (let k = 0; k < next.length; k++) {
      const m = next[k];
      path[depth] = m;
      if (phase2(depth + 1, togo - 1, T.URtoDF[urtodf * 18 + m], T.URFtoDLF[urftodlf * 18 + m], T.FRtoBR[frtobr * 18 + m], PARITY_MOVE[parity][m], (m / 3) | 0)) return true;
      if (stop) return false;
    }
    return false;
  }

  function startPhase2(d1) {
    let urftodlf = urftodlf0, frtobr = frtobr0, parity = parity0, urtoul = urtoul0, ubtodf = ubtodf0;
    for (let i = 0; i < d1; i++) {
      const m = path[i];
      urftodlf = T.URFtoDLF[urftodlf * 18 + m];
      frtobr = T.FRtoBR[frtobr * 18 + m];
      parity = PARITY_MOVE[parity][m];
      urtoul = T.URtoUL[urtoul * 18 + m];
      ubtodf = T.UBtoDF[ubtodf * 18 + m];
    }
    const urtodf = T.merge[urtoul * 336 + ubtodf];
    const last = d1 === 0 ? 6 : (path[d1 - 1] / 3) | 0;
    const d2min = dist2(urtodf, urftodlf, frtobr, parity);
    for (let d2 = d2min; d1 + d2 < bestLen; d2++) {
      if (phase2(d1, d2, urtodf, urftodlf, frtobr, parity, last)) {
        best = Array.from(path.subarray(0, d1 + d2));
        bestLen = d1 + d2;
        if (first) stop = true;
        return;
      }
      if (stop) return;
    }
  }

  function phase1(depth, togo, flip, twist, slice, last) {
    if (++spent > nodes) { stop = true; return; }
    if (togo === 0) {
      if (dist1(flip, twist, slice) === 0 && (depth === 0 || !IN_MOVES2[path[depth - 1]])) startPhase2(depth);
      return;
    }
    if (dist1(flip, twist, slice) > togo) return;
    const next = NEXT1[last];
    for (let k = 0; k < next.length; k++) {
      const m = next[k];
      path[depth] = m;
      phase1(depth + 1, togo - 1, T.flip[flip * 18 + m], T.twist[twist * 18 + m], (T.FRtoBR[slice * 24 * 18 + m] / 24) | 0, (m / 3) | 0);
      if (stop) return;
    }
  }

  for (let d1 = 0; d1 < bestLen && !stop; d1++) phase1(0, d1, flip0, twist0, slice0, 6);
  return { moves: best, nodes: Math.min(spent, nodes) };
}
