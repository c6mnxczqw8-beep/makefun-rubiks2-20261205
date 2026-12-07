// IDA* improvement stage, written for this entry.
//
// After the two-phase stage has a solution of length L, this stage tries to
// prove a solution of length L-1 (then L-2, ...) with an IDA* search over
// four coordinates at once — twist, flip, FRtoBR and the full corner
// permutation — guided by the admissible heuristic
//   h = max( dist(twist x slice), dist(flip x slice),
//            dist(corner permutation), dist(FRtoBR) )
// whose tables are exact BFS distances built at runtime (the first two are
// the two-phase stage's own pruning tables, reused). h never overestimates,
// so a completed bound proves no shorter solution exists at that length.
// The search is capped in nodes, never by the clock; the caller keeps the
// best solution found so far, so this stage can only improve on it.

import { COORD, T, N_SLICE1 } from './solver.mjs';

const NEXT = Array.from({ length: 7 }, (_, last) => {
  const out = [];
  for (let face = 0; face < 6; face++) if (last === 6 || (face !== last && face !== last - 3)) for (let p = 0; p < 3; p++) out.push(face * 3 + p);
  return Int8Array.from(out);
});

function heur(twist, flip, frtobr, cp) {
  const slice = (frtobr / 24) | 0;
  let h = T.sliceTwist[twist * N_SLICE1 + slice];
  const hf = T.sliceFlip[flip * N_SLICE1 + slice];
  if (hf > h) h = hf;
  const hc = T.cpDist[cp];
  if (hc > h) h = hc;
  const hr = T.frDist[frtobr];
  if (hr > h) h = hr;
  return h;
}

let nodes = 0;
let nodeCap = 0;
let found = null;
const path = new Int8Array(32);

function dfs(twist, flip, frtobr, cp, g, bound, last) {
  const h = heur(twist, flip, frtobr, cp);
  const f = g + h;
  if (f > bound) return f;
  if (h === 0) { found = Array.from(path.subarray(0, g)); return -1; }
  if (++nodes > nodeCap) return -2;
  let minNext = Infinity;
  const next = NEXT[last];
  for (let k = 0; k < next.length; k++) {
    const m = next[k];
    path[g] = m;
    const t = dfs(T.twist[twist * 18 + m], T.flip[flip * 18 + m], T.FRtoBR[frtobr * 18 + m], T.cornerPerm[cp * 18 + m], g + 1, bound, (m / 3) | 0);
    if (t === -1) return -1;
    if (t === -2) return -2;
    if (t < minNext) minNext = t;
  }
  return minNext;
}

/**
 * One IDA* attempt at exactly `target` moves for `cube`, spending at most
 * `cap` nodes. Returns the move list when one is found, else null.
 */
export function idaAttempt(cube, target, cap) {
  const twist = COORD.twist.get(cube);
  const flip = COORD.flip.get(cube);
  const frtobr = COORD.FRtoBR.get(cube);
  const cp = COORD.cornerPerm.get(cube);
  if (heur(twist, flip, frtobr, cp) > target) return null;
  nodes = 0;
  nodeCap = cap;
  found = null;
  dfs(twist, flip, frtobr, cp, 0, target, 6);
  return found;
}
