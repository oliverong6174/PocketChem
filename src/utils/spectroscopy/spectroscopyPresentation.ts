// How the Spectroscopy workspace words and rounds what the prediction engines return. Pure functions: nothing here changes a prediction.

export type SpectroscopyTab = "proton" | "carbon" | "ir" | "mass";

export type AxisDescription = {
  /** Horizontal axis title with its unit. */
  x: string;
  /** Vertical axis title with its unit, or null when heights carry no calibrated quantity. */
  y: string | null;
  /** Which way the horizontal axis runs, as conventionally printed. */
  direction: "decreasing" | "increasing";
};

export const AXES: Record<SpectroscopyTab, AxisDescription> = {
  proton: { x: "δ (ppm)", y: null, direction: "decreasing" },
  carbon: { x: "δ (ppm)", y: null, direction: "decreasing" },
  ir: { x: "Wavenumber (cm⁻¹)", y: "Transmittance (%)", direction: "decreasing" },
  mass: { x: "m/z", y: "Relative abundance (%)", direction: "increasing" },
};

/** One line under each plot saying what the drawing is, so a predicted line is never read as a measured trace. */
export const PLOT_CAPTIONS: Record<SpectroscopyTab, string> = {
  proton: "Predicted first-order multiplets. Line heights are illustrative; compare proton counts by integration.",
  carbon: "Predicted, one line per carbon environment. Splitting is not shown.",
  ir: "Simulated transmittance curve built from the predicted bands and line shapes. Intensities and widths are qualitative.",
  mass: "Predicted stick spectrum at unit resolution, scaled so the base peak is 100%.",
};

/** A band centre is a rule-based estimate good to a few tens of cm⁻¹; it is shown to the nearest 5. */
export function formatWavenumber(center: number): string {
  return `${Math.round(center / 5) * 5} cm⁻¹`;
}

/** A unit-resolution mass spectrum has integer m/z; the exact mass is reported separately. */
export function formatMz(mz: number): string {
  return String(Math.round(mz));
}


export function formatAbundance(value: number): string {
  return value >= 10 ? `${Math.round(value)}%` : `${value.toFixed(1)}%`;
}

/** Index of the signal that follows `current` in the direction pressed, left to right on screen. No wrap-around. */
export function stepIndex(length: number, current: number, delta: 1 | -1): number {
  if (length <= 0) return -1;
  if (current < 0 || current >= length) return delta > 0 ? 0 : length - 1;
  return Math.min(length - 1, Math.max(0, current + delta));
}

/** Signal identities in the order they appear from left to right in the plot. */
export function visualOrder<T>(items: T[], position: (item: T) => number, tab: SpectroscopyTab): T[] {
  const sign = AXES[tab].direction === "decreasing" ? -1 : 1;
  return [...items].sort((a, b) => sign * (position(a) - position(b)));
}

export type MethodNote = { text: string; terms?: Array<{ id: string; label: string }> };

/** What each model does and does not cover. Shown on request, not permanently. */
export const METHOD_NOTES: Record<SpectroscopyTab, MethodNote[]> = {
  proton: [
    { text: "Each proton's shift is estimated from its neighbours: electronegative atoms, carbonyl groups and π systems pull electron density away, deshield the proton and move its signal to higher δ.", terms: [{ id: "org-shielding-nmr", label: "shielding" }] },
    { text: "Protons that the graph shows to be equivalent give one signal, and the integration is how many protons it represents." },
    { text: "Splitting uses the first-order n + 1 rule for protons on neighbouring atoms, with symmetry handling for common aromatic patterns. Coupling constants are not predicted.", terms: [{ id: "org-spin-coupling", label: "coupling" }, { id: "org-coupling-constant", label: "constants" }] },
    { text: "Not modelled: second-order coupling, diastereotopic protons and long-range coupling. O–H and N–H shifts are approximate because they depend on solvent, concentration and exchange." },
  ],
  carbon: [
    { text: "Carbons are grouped by their graph environment, so equivalent carbons share one signal. Shifts are ranges for each carbon type and its neighbours; carbonyl carbons are far downfield and sp³ carbons upfield.", terms: [{ id: "org-chemical-shift", label: "chemical shift" }] },
    { text: "Distinct environments can share the same range, as the ortho and meta carbons of a monosubstituted benzene do; the model does not rank them within it." },
  ],
  ir: [
    { text: "Between 4000 and 1500 cm⁻¹ each functional group has a characteristic stretch. Positions are adjusted for hydrogen bonding, conjugation, ring strain, resonance donation, overlap and symmetry.", terms: [{ id: "org-ir-absorption", label: "vibrational absorption" }] },
    { text: "Below 1500 cm⁻¹ many skeletal and bending modes overlap. Absorptions there that carry no name are generic features of a molecule of this size, not assignments.", terms: [{ id: "org-fingerprint-region", label: "fingerprint region" }] },
    { text: "The curve is simulated from the predicted bands. It is not a measured spectrum, and absolute intensities are not predicted." },
  ],
  mass: [
    { text: "The model follows common electron-ionisation pathways: the molecular ion forms first and breaks into fragments, favouring stable cations and radicals.", terms: [{ id: "org-molecular-ion", label: "molecular ion" }, { id: "org-fragmentation", label: "fragmentation" }] },
    { text: "Relative abundances are estimates normalised to the base peak. Different pathways that reach the same m/z are merged into one peak." },
  ],
};
