// Rubik's cube solver entry: for every cube in the set, find a short
// solution in the half-turn metric and write it to /output/<id>/solution.txt.
//
// Per cube, in a fixed order and with budgets counted in search nodes
// (never the clock, so two runs write byte-identical answers):
//   1. Two-phase search (solver.mjs) on the cube itself — its first
//      solution is the guaranteed fallback; the search then keeps
//      improving it until the cube's node budget is spent.
//   2. The same search on the inverse cube; inverting that solution back
//      often lands a move or two shorter for the same budget.
//   3. An IDA* attempt (ida.mjs) at one move less than the best so far,
//      under a small node cap, with an admissible BFS-table heuristic.
// The best solution found at any stage is the answer; a cube is never
// left unsolved once stage 1 has run.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, moveName, invertMoves } from './cube.mjs';
import { initTables, solve } from './solver.mjs';
import { idaAttempt } from './ida.mjs';

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Deterministic per-cube node budgets.
const TP_NODES = 22_000_000; // each of the two two-phase searches
const IDA_NODES = 500_000; // the IDA* attempt at best-1

initTables();
for (const id of readdirSync(I).sort()) {
  const cube = Cube.fromFacelets(readFileSync(join(I, id, 'cube.txt'), 'utf8').trim());
  if (cube === null) throw new Error(`${id}/cube.txt names no cube`);

  let best = solve(cube, { maxLength: 22, nodes: TP_NODES }).moves;

  const inv = solve(cube.inverse(), { maxLength: 22, nodes: TP_NODES }).moves;
  if (inv !== null) {
    const back = invertMoves(inv);
    if (best === null || back.length < best.length) best = back;
  }

  if (best !== null && best.length > 1) {
    const shorter = idaAttempt(cube, best.length - 1, IDA_NODES);
    if (shorter !== null) best = shorter;
  }

  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), (best ?? []).map(moveName).join(' ') + '\n');
}
