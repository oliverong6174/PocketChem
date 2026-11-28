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

export type StereoGroupKind = "racemic" | "relative";

/** Atom index (0-based) to the kind of non-absolute stereo group it belongs to. */
export function stereoGroupKinds(block: string): Map<number, StereoGroupKind> {
  const kinds = new Map<number, StereoGroupKind>();
  // A long V3000 line ends in "-" and continues on the next "M  V30 " line.
  const joined = block.replace(/-\r?\nM {2}V30 /g, "");
  for (const [, type, members] of joined.matchAll(/MDLV30\/STE(RAC|REL)\d+ ATOMS=\(\d+([ \d]+)\)/g)) {
    for (const atom of members.trim().split(/\s+/)) kinds.set(Number(atom) - 1, type === "RAC" ? "racemic" : "relative");
  }
  return kinds;
}
