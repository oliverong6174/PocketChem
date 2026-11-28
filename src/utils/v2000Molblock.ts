/**
 * RDKit writes V3000 for a molecule carrying enhanced stereo groups, which Ketcher
 * puts on every wedged drawing. PocketChem's block parsers read V2000 only and see
 * a V3000 block as an empty molecule, so they take their block from here.
 * Atom order, coordinates and wedges are unchanged; the group itself cannot be
 * written in V2000, so read it with stereoGroupKinds from the RDKit block.
 */

type MolWithBlock = { get_molblock: () => string; delete?: () => void };
type MolReader = { get_mol: (input: string) => MolWithBlock | null };

const COLLECTION = /M {2}V30 BEGIN COLLECTION[\s\S]*?M {2}V30 END COLLECTION\r?\n/;

export function v2000Molblock(rdkit: MolReader, mol: MolWithBlock): string {
  const block = mol.get_molblock();
  if (!COLLECTION.test(block)) return block;
  const plain = rdkit.get_mol(block.replace(COLLECTION, ""));
  if (!plain) return block;
  try {
    return plain.get_molblock();
  } finally {
    plain.delete?.();
  }
}

/**
 * [first atom (1-based), second atom, order, stereo code] of a V2000 bond line. The fields are 3 columns
 * wide with no separator guaranteed: above 99 atoms "100101" is two atom numbers, so never split on spaces.
 */
export function v2000BondFields(line: string): [number, number, number, number] {
  const [a, b, order, stereo] = [0, 3, 6, 9].map((at) => Number.parseInt(line.slice(at, at + 3), 10));
  return [a, b, order, stereo || 0];
}

export type StereoGroupKind = "racemic" | "relative";

export type EnhancedStereoGroup = { kind: "absolute" | StereoGroupKind; atoms: number[] };

/** The enhanced stereo groups of a V3000 block, with 0-based atom indices. */
export function enhancedStereoGroups(block: string): EnhancedStereoGroup[] {
  // A long V3000 line ends in "-" and continues on the next "M  V30 " line.
  const joined = block.replace(/-\r?\nM {2}V30 /g, "");
  return [...joined.matchAll(/MDLV30\/STE(ABS|RAC|REL)\d* ATOMS=\(\d+([ \d]+)\)/g)].map(([, type, members]) => ({
    kind: type === "ABS" ? "absolute" : type === "RAC" ? "racemic" : "relative",
    atoms: members.trim().split(/\s+/).map((atom) => Number(atom) - 1),
  }));
}

/** Atom index (0-based) to the kind of non-absolute stereo group it belongs to. */
export function stereoGroupKinds(block: string): Map<number, StereoGroupKind> {
  const kinds = new Map<number, StereoGroupKind>();
  for (const { kind, atoms } of enhancedStereoGroups(block)) {
    if (kind !== "absolute") for (const atom of atoms) kinds.set(atom, kind);
  }
  return kinds;
}

/** The CXSMILES stereo groups of a molecule when any is racemic (&) or relative (o); "" when all stereo is absolute. */
export function cxStereoGroups(mol: { get_cxsmiles?: () => string }): string {
  const extension = mol.get_cxsmiles?.().split(" |")[1] ?? "";
  const found = `|${extension}`.match(/(?<=[|,])(?:a|[o&]\d+):\d+(?:,\d+)*/g) ?? [];
  return found.some((group) => group[0] !== "a") ? found.join(",") : "";
}
