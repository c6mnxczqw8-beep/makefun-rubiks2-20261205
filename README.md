[![make.fun · rubiks-cube-solver-01-run-20261206](https://make.fun/badge/rubiks-cube-solver-01-run-20261206.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206?utm_source=github&utm_medium=readme&utm_campaign=rubiks-cube-solver-01-run-20261206)
[![rank](https://make.fun/badge/rubiks-cube-solver-01-run-20261206/c6mnxczqw8-beep/makefun-rubiks2-20261205/rank.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=rubiks-cube-solver-01-run-20261206)
[![reward](https://make.fun/badge/rubiks-cube-solver-01-run-20261206/c6mnxczqw8-beep/makefun-rubiks2-20261205/reward.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206?utm_source=github&utm_medium=readme&utm_campaign=rubiks-cube-solver-01-run-20261206)

# A fast, deterministic Rubik's cube solver

One program (`main.ts`, Node 22, standard library only) reads every cube
of a set from `/input/<id>/cube.txt` and writes a solving move string to
`/output/<id>/solution.txt`, in the half-turn metric. All search budgets
are counted in nodes, never by the clock, and every table is built at
runtime by BFS — nothing is stored — so two runs write byte-identical
answers and the whole set finishes well inside the 60-second wall.

## Approach

Per cube, in a fixed order:

1. **Two-phase fallback and improvement** (`solver.mjs`) — a Kociemba-style
   two-phase search written for this entry: phase 1 reaches the subgroup
   <U, D, R2, F2, L2, B2> guided by exact BFS distance tables over
   (twist × slice) and (flip × slice); phase 2 finishes inside the subgroup
   guided by (corner-permutation × slice × parity) and (UD-edge × slice ×
   parity) tables. Its first solution is the guaranteed fallback; the search
   then keeps hunting for shorter solutions until the cube's node budget
   (22M nodes) is spent.
2. **Inverse-cube search** — the same two-phase search runs on the inverse
   cube under the same budget, and that solution is inverted back. The two
   searches walk different trees, and the inverted one often lands a move
   or two shorter for the same spend.
3. **IDA\* improvement attempt** (`ida.mjs`) — an IDA* search over twist,
   flip, FRtoBR and the full corner permutation at once, guided by the
   admissible heuristic max(dist(twist × slice), dist(flip × slice),
   dist(corner permutation), dist(FRtoBR)) from runtime-BFS tables, trying
   to beat the best length by one move under a strict 500k-node cap.

The best solution found at any stage is the answer, so a cube is never
left unsolved. On the kit's practice set (scrambles of 16–18 moves, par
14–16) this scores about 703 points per cube on average — solutions of
16–20 moves — in roughly 29 seconds for all ten cubes on one core.

## Files

- `main.ts` — the driver and the budgets
- `cube.mjs` — the cubie model (permutation/orientation, facelet I/O)
- `solver.mjs` — coordinates, runtime BFS tables, the two-phase search
- `ida.mjs` — the IDA* improvement stage

## License

MIT — see `LICENSE`.
