/**
 * What a drawing's enhanced stereo groups allow a name to say. The groups live only in the editor's
 * Molfile (or CXSMILES): the plain SMILES the naming builders read cannot carry them.
 */
import { cxStereoGroups, enhancedStereoGroups } from "../v2000Molblock";

export type StereoStatus = {
  /** racemic / relative: one group holds every assigned centre. mixed: anything a single name prefix cannot say. */
  kind: "racemic" | "relative" | "mixed";
  note: string;
};

type Mol = { get_molblock: () => string; get_smiles: () => string; get_stereo_tags?: () => string; get_cxsmiles?: () => string; delete?: () => void };
type Reader = { get_mol: (input: string) => unknown };

const NOTES: Record<StereoStatus["kind"], string> = {
  racemic: "Racemic (&) stereo group: the structure stands for both mirror-image forms, so no absolute configuration is assigned to it.",
  relative: "Relative (or) stereo group: one of two mirror-image forms, not known which, so no absolute configuration is assigned.",
  mixed: "Mixed or unsupported enhanced stereo groups: the name omits R/S because one prefix cannot express them. See the stereocenter list for each atom.",
};

function assignedCentres(mol: Mol): Set<number> {
  try {
    const tags = JSON.parse(mol.get_stereo_tags?.() ?? "{}") as { CIP_atoms?: [number, string][] };
    return new Set((tags.CIP_atoms ?? []).filter(([, tag]) => /^\(?[RS]\)?$/.test(tag)).map(([atom]) => atom));
  } catch {
    return new Set();
  }
}

/** A meso compound is its own mirror image, so a racemic or relative group changes nothing about what it is. */
function isMeso(rdkit: Reader, mol: Mol): boolean {
  // Both sides are re-read from group-free SMILES, so they are canonicalised the same way.
  const canonical = (smiles: string): string | null => {
    const read = rdkit.get_mol(smiles) as Mol | null;
    if (!read) return null;
    try {
      return read.get_smiles();
    } finally {
      read.delete?.();
    }
  };
  const smiles = mol.get_smiles();
  const mirrored = canonical(smiles.replace(/@+/g, (mark) => (mark === "@" ? "@@" : "@")));
  return mirrored !== null && mirrored === canonical(smiles);
}

/** null when every stereo statement in the sources is absolute (or unspecified): names then stay as built. */
export function readStereoStatus(rdkit: Reader, sources: readonly string[]): StereoStatus | null {
  const kinds: StereoStatus["kind"][] = [];
  let otherCentres = 0;
  for (const source of sources) {
    const mol = rdkit.get_mol(source) as Mol | null;
    if (!mol) continue;
    try {
      const centres = assignedCentres(mol);
      // Only a V3000 block or CXSMILES can carry groups; RDKit writes V3000 whenever the molecule has them.
      const groups = cxStereoGroups(mol) ? enhancedStereoGroups(mol.get_molblock()).filter((group) => group.kind !== "absolute") : [];
      if (groups.length === 0) {
        otherCentres += centres.size;
        continue;
      }
      const [group] = groups;
      const whole = groups.length === 1 && group.atoms.length === centres.size && group.atoms.every((atom) => centres.has(atom));
      if (!whole) kinds.push("mixed");
      else if (isMeso(rdkit, mol)) otherCentres += centres.size;
      else kinds.push(group.kind as "racemic" | "relative");
    } finally {
      mol.delete?.();
    }
  }
  if (kinds.length === 0) return null;
  // Separate molecules with their own groups or absolute centres cannot share one prefix.
  const kind = kinds.length === 1 && otherCentres === 0 ? kinds[0] : "mixed";
  return { kind, note: NOTES[kind] };
}
