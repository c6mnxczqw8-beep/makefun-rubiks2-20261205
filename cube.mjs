// Cubie model of the 3x3x3 cube, written for this entry.
//
// A cube state is four arrays: cp/co hold the permutation and twist (mod 3)
// of the 8 corners, ep/eo the permutation and flip (mod 2) of the 12 edges.
// Corners are numbered URF, UFL, ULB, UBR, DFR, DLF, DBL, DRB and edges
// UR, UF, UL, UB, DR, DF, DL, DB, FR, FL, BL, BR. A move is a number
// face*3 + power (power 0 = clockwise quarter, 1 = half, 2 = counter-
// clockwise quarter) over the faces U, R, F, D, L, B; every move counts 1
// in the half-turn metric. The facelet string is Kociemba's: faces in the
// order U, R, F, D, L, B, nine facelets each, row by row.

export const FACES = 'URFDLB';

const [URF, UFL, ULB, UBR, DFR, DLF, DBL, DRB] = [0, 1, 2, 3, 4, 5, 6, 7];
const [UR, UF, UL, UB, DR, DF, DL, DB, FR, FL, BL, BR] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];

const at = (face, n) => 9 * FACES.indexOf(face) + n - 1;
const CORNER_FACELET = [
  [at('U', 9), at('R', 1), at('F', 3)], [at('U', 7), at('F', 1), at('L', 3)],
  [at('U', 1), at('L', 1), at('B', 3)], [at('U', 3), at('B', 1), at('R', 3)],
  [at('D', 3), at('F', 9), at('R', 7)], [at('D', 1), at('L', 9), at('F', 7)],
  [at('D', 7), at('B', 9), at('L', 7)], [at('D', 9), at('R', 9), at('B', 7)],
];
const EDGE_FACELET = [
  [at('U', 6), at('R', 2)], [at('U', 8), at('F', 2)], [at('U', 4), at('L', 2)], [at('U', 2), at('B', 2)],
  [at('D', 6), at('R', 8)], [at('D', 2), at('F', 8)], [at('D', 4), at('L', 8)], [at('D', 8), at('B', 8)],
  [at('F', 6), at('R', 4)], [at('F', 4), at('L', 6)], [at('B', 6), at('L', 4)], [at('B', 4), at('R', 6)],
];
const CORNER_COLOR = ['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB'];
const EDGE_COLOR = ['UR', 'UF', 'UL', 'UB', 'DR', 'DF', 'DL', 'DB', 'FR', 'FL', 'BL', 'BR'];

/** The six clockwise quarter turns as cubie permutations/orientation deltas. */
export const BASIC = Object.freeze([
  { cp: [UBR, URF, UFL, ULB, DFR, DLF, DBL, DRB], co: [0, 0, 0, 0, 0, 0, 0, 0], ep: [UB, UR, UF, UL, DR, DF, DL, DB, FR, FL, BL, BR], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { cp: [DFR, UFL, ULB, URF, DRB, DLF, DBL, UBR], co: [2, 0, 0, 1, 1, 0, 0, 2], ep: [FR, UF, UL, UB, BR, DF, DL, DB, DR, FL, BL, UR], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { cp: [UFL, DLF, ULB, UBR, URF, DFR, DBL, DRB], co: [1, 2, 0, 0, 2, 1, 0, 0], ep: [UR, FL, UL, UB, DR, FR, DL, DB, UF, DF, BL, BR], eo: [0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0] },
  { cp: [URF, UFL, ULB, UBR, DLF, DBL, DRB, DFR], co: [0, 0, 0, 0, 0, 0, 0, 0], ep: [UR, UF, UL, UB, DF, DL, DB, DR, FR, FL, BL, BR], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { cp: [URF, ULB, DBL, UBR, DFR, UFL, DLF, DRB], co: [0, 1, 2, 0, 0, 2, 1, 0], ep: [UR, UF, BL, UB, DR, DF, FL, DB, FR, UL, DL, BR], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { cp: [URF, UFL, UBR, DRB, DFR, DLF, ULB, DBL], co: [0, 0, 1, 2, 0, 0, 2, 1], ep: [UR, UF, UL, BR, DR, DF, DL, BL, FR, FL, UB, DB], eo: [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1] },
]);

export class Cube {
  constructor(src) {
    this.cp = src ? src.cp.slice() : [0, 1, 2, 3, 4, 5, 6, 7];
    this.co = src ? src.co.slice() : [0, 0, 0, 0, 0, 0, 0, 0];
    this.ep = src ? src.ep.slice() : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
    this.eo = src ? src.eo.slice() : [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  }

  clone() { return new Cube(this); }

  cornerMultiply(m) {
    const cp = new Array(8), co = new Array(8);
    for (let to = 0; to < 8; to++) {
      const from = m.cp[to];
      cp[to] = this.cp[from];
      co[to] = (this.co[from] + m.co[to]) % 3;
    }
    this.cp = cp; this.co = co;
    return this;
  }

  edgeMultiply(m) {
    const ep = new Array(12), eo = new Array(12);
    for (let to = 0; to < 12; to++) {
      const from = m.ep[to];
      ep[to] = this.ep[from];
      eo[to] = (this.eo[from] + m.eo[to]) % 2;
    }
    this.ep = ep; this.eo = eo;
    return this;
  }

  turn(m) {
    const face = BASIC[(m / 3) | 0];
    for (let k = 0; k <= m % 3; k++) this.cornerMultiply(face).edgeMultiply(face);
    return this;
  }

  apply(moves) { for (const m of moves) this.turn(m); return this; }

  isSolved() {
    for (let i = 0; i < 8; i++) if (this.cp[i] !== i || this.co[i] !== 0) return false;
    for (let i = 0; i < 12; i++) if (this.ep[i] !== i || this.eo[i] !== 0) return false;
    return true;
  }

  /** The inverse state: applying it after this cube solves the cube. */
  inverse() {
    const r = new Cube();
    for (let i = 0; i < 8; i++) { r.cp[this.cp[i]] = i; r.co[this.cp[i]] = (3 - this.co[i]) % 3; }
    for (let i = 0; i < 12; i++) { r.ep[this.ep[i]] = i; r.eo[this.ep[i]] = this.eo[i]; }
    return r;
  }

  toFacelets() {
    const out = new Array(54);
    for (let i = 0; i < 6; i++) out[9 * i + 4] = FACES[i];
    for (let i = 0; i < 8; i++) for (let n = 0; n < 3; n++) out[CORNER_FACELET[i][(n + this.co[i]) % 3]] = CORNER_COLOR[this.cp[i]][n];
    for (let i = 0; i < 12; i++) for (let n = 0; n < 2; n++) out[EDGE_FACELET[i][(n + this.eo[i]) % 2]] = EDGE_COLOR[this.ep[i]][n];
    return out.join('');
  }

  static fromFacelets(s) {
    if (typeof s !== 'string' || !/^[URFDLB]{54}$/.test(s)) return null;
    for (let i = 0; i < 6; i++) if (s[9 * i + 4] !== FACES[i]) return null;
    const c = new Cube();
    const seenC = new Set();
    for (let i = 0; i < 8; i++) {
      let ori = 0;
      while (ori < 3 && s[CORNER_FACELET[i][ori]] !== 'U' && s[CORNER_FACELET[i][ori]] !== 'D') ori++;
      if (ori === 3) return null;
      const j = CORNER_COLOR.findIndex((cc) => cc[0] === s[CORNER_FACELET[i][ori]] && cc[1] === s[CORNER_FACELET[i][(ori + 1) % 3]] && cc[2] === s[CORNER_FACELET[i][(ori + 2) % 3]]);
      if (j < 0 || seenC.has(j)) return null;
      seenC.add(j);
      c.cp[i] = j; c.co[i] = ori;
    }
    const seenE = new Set();
    for (let i = 0; i < 12; i++) {
      const a = s[EDGE_FACELET[i][0]], b = s[EDGE_FACELET[i][1]];
      let j = EDGE_COLOR.findIndex((ec) => ec[0] === a && ec[1] === b);
      let o = 0;
      if (j < 0) { j = EDGE_COLOR.findIndex((ec) => ec[0] === b && ec[1] === a); o = 1; }
      if (j < 0 || seenE.has(j)) return null;
      seenE.add(j);
      c.ep[i] = j; c.eo[i] = o;
    }
    return c.toFacelets() === s ? c : null;
  }
}

export const moveName = (m) => FACES[(m / 3) | 0] + ['', '2', "'"][m % 3];

/** The inverse of a move sequence: reverse it and flip each quarter turn. */
export function invertMoves(moves) {
  const out = new Array(moves.length);
  for (let i = 0; i < moves.length; i++) {
    const m = moves[moves.length - 1 - i];
    out[i] = m % 3 === 1 ? m : m + (m % 3 === 0 ? 2 : -2);
  }
  return out;
}
