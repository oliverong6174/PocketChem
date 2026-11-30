/** The mathematics behind the Library's own diagrams, kept apart from the drawing so it can be tested. */
export const michaelisMenten = (s: number, km: number, vmax: number): number => (vmax * s) / (km + s);

/** Snell's law. Null beyond the critical angle (total internal reflection). */
export function refractionAngleDeg(incidenceDeg: number, n1: number, n2: number): number | null {
  const sine = (n1 / n2) * Math.sin((incidenceDeg * Math.PI) / 180);
  return Math.abs(sine) > 1 ? null : (Math.asin(sine) * 180) / Math.PI;
}
