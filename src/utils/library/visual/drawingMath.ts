/**
 * The numbers behind the drawings, kept apart from the SVG so they can be tested: field lines, equipotential radii,
 * wave superposition, projection conventions and VSEPR view angles. Screen coordinates are x right, y down.
 */
export interface Charge { x: number; y: number; q: number }
export type Point = [number, number];

export function fieldAt(charges: Charge[], x: number, y: number): Point {
  let ex = 0, ey = 0;
  for (const c of charges) {
    const dx = x - c.x, dy = y - c.y;
    const r3 = Math.hypot(dx, dy) ** 3 || 1e-9;
    ex += (c.q * dx) / r3;
    ey += (c.q * dy) / r3;
  }
  return [ex, ey];
}

/** Follows E from a start point until a negative charge or the frame is reached. */
export function fieldLine(charges: Charge[], start: Point, width: number, height: number, step = 3): Point[] {
  const points: Point[] = [start];
  let [x, y] = start;
  for (let i = 0; i < 600; i += 1) {
    const [ex, ey] = fieldAt(charges, x, y);
    const length = Math.hypot(ex, ey) || 1;
    // midpoint step: the direction half a step ahead
    const [mx, my] = fieldAt(charges, x + (ex / length) * (step / 2), y + (ey / length) * (step / 2));
    const half = Math.hypot(mx, my) || 1;
    x += (mx / half) * step;
    y += (my / half) * step;
    points.push([x, y]);
    if (x < 0 || x > width || y < 0 || y > height) break;
    if (charges.some((c) => c.q < 0 && Math.hypot(x - c.x, y - c.y) < 12)) break;
  }
  return points;
}

/** Radii of equal potential steps around a point charge (V ∝ 1/r), for the potentials n, n−1, …, 1 units. */
export const equipotentialRadii = (outer: number, levels: number): number[] =>
  Array.from({ length: levels }, (_, i) => outer / (levels - i));

/** Sum of two equal sine waves with a phase difference, at phase angle t. */
export const superpose = (t: number, phase: number): number => Math.sin(t) + Math.sin(t + phase);

/** Direction (screen coordinates) of B at a screen angle around a wire whose current comes out of the page. */
export const wireFieldDirection = (angleDeg: number): Point => {
  const a = (angleDeg * Math.PI) / 180; // mathematical angle, anticlockwise from +x
  return [-Math.sin(a), -Math.cos(a)];
};

/** RDKit silently drops the typographic primes of a label (R′ would be drawn as R), but draws ASCII apostrophes. */
export const drawableLabels = (smiles: string): string => smiles.replace(/′/g, "'").replace(/″/g, "''").replace(/‴/g, "'''");

// ---- projections ------------------------------------------------------------------------------------------------------

export type FischerCentre = { top: string; bottom: string; left: string; right: string };
export const D_GLYCERALDEHYDE: FischerCentre = { top: "CHO", bottom: "CH₂OH", left: "H", right: "OH" };

export type Face = "up" | "down";
/** Faces of the substituents at C1–C5 of D-glucopyranose; the second item at each position is hydrogen (or, at C5, H). */
export const haworthGlucose = (anomer: "alpha" | "beta"): Array<{ carbon: number; group: "OH" | "CH₂OH"; face: Face }> => [
  { carbon: 1, group: "OH", face: anomer === "alpha" ? "down" : "up" },
  { carbon: 2, group: "OH", face: "down" },
  { carbon: 3, group: "OH", face: "up" },
  { carbon: 4, group: "OH", face: "down" },
  { carbon: 5, group: "CH₂OH", face: "up" },
];

export interface Newman { label: string; front: Array<[number, string]>; rear: Array<[number, string]>; dihedral: number }
/** Angles are clockwise from 12 o'clock. `dihedral` is between the reference groups (the first of each list). */
const newman = (label: string, dihedral: number, front: [string, string, string], rear: [string, string, string]): Newman => ({
  label,
  dihedral,
  front: front.map((group, i) => [i * 120, group]),
  rear: rear.map((group, i) => [(dihedral + i * 120) % 360, group]),
});
export const NEWMAN_ETHANE: Newman[] = [newman("Staggered", 60, ["H", "H", "H"], ["H", "H", "H"]), newman("Eclipsed", 0, ["H", "H", "H"], ["H", "H", "H"])];
export const NEWMAN_BUTANE: Newman[] = [newman("Anti", 180, ["CH₃", "H", "H"], ["CH₃", "H", "H"]), newman("Gauche", 60, ["CH₃", "H", "H"], ["CH₃", "H", "H"])];

type Triple = [number, number, number];
const unit = (v: Triple): Triple => { const n = Math.hypot(...v) || 1; return [v[0] / n, v[1] / n, v[2] / n]; };
const dot = (a: Triple, b: Triple) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/**
 * The ideal directions rigidly rotated (angles unchanged) into the usual textbook pose: axial vertical for five and six
 * domains; for four domains a bond (AX4) or the lone pair(s) pointing up. Planar and linear cases are left as they are.
 */
export function uprightGeometry<T extends { entry: { X: number; E: number; domains: number }; atoms: Triple[]; lonePairs: Triple[] }>(geometry: T): T {
  const { E, domains } = geometry.entry;
  if (domains < 4) return geometry;
  const sum = (list: Triple[]): Triple => list.reduce<Triple>((a, v) => [a[0] + v[0], a[1] + v[1], a[2] + v[2]], [0, 0, 0]);
  const up: Triple = domains === 4 ? unit(E ? sum(geometry.lonePairs) : geometry.atoms[0]) : [0, 0, 1];
  // "right": the difference of two atoms for bent water, otherwise any atom well away from the vertical.
  const seed: Triple = domains > 4 ? [1, 0, 0] : domains === 4 && E === 2
    ? [geometry.atoms[0][0] - geometry.atoms[1][0], geometry.atoms[0][1] - geometry.atoms[1][1], geometry.atoms[0][2] - geometry.atoms[1][2]]
    : geometry.atoms[geometry.atoms.length - 1];
  const along = dot(seed, up);
  const right = unit([seed[0] - along * up[0], seed[1] - along * up[1], seed[2] - along * up[2]]);
  const front: Triple = [right[1] * up[2] - right[2] * up[1], right[2] * up[0] - right[0] * up[2], right[0] * up[1] - right[1] * up[0]];
  const turn = (v: Triple): Triple => [dot(v, right), dot(v, up), dot(v, front)];
  return { ...geometry, atoms: geometry.atoms.map(turn), lonePairs: geometry.lonePairs.map(turn) };
}

/**
 * Default view [azimuth, elevation] of each upright VSEPR case, chosen so that no atom hides another or the centre.
 */
export const SHAPE_VIEW: Record<string, [number, number]> = {
  "2:0": [90, 0], "3:0": [0, 0], "2:1": [0, 0], "4:0": [15, 18], "3:1": [15, 18], "2:2": [0, 10],
  "5:0": [-2, 18], "4:1": [-2, 18], "3:2": [-45, 10], "2:3": [0, 10], "6:0": [-30, 18], "5:1": [-30, 18], "4:2": [-30, 18],
};
