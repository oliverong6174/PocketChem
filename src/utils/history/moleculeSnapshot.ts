/**
 * The history state of a one-editor molecule workspace: the drawing as Ketcher's KET document (which carries
 * coordinates, wedge bonds, stereo groups, charges and isotopes), its chemical identity, and whatever small page state
 * (`meta`) travels with it. No depictions or analysis results are stored.
 */
import { extractKetMolecules, type KetDocument } from "../ketcherKet";
import { ketHasStructureText, ketIdentityKey } from "../persistence/ketIdentity";

export type MoleculeSnapshot<M> = {
  /** null for an empty editor. */
  ket: string | null;
  /** Canonical isomeric SMILES; null when empty or unreadable by RDKit. */
  key: string | null;
  /** Enhanced stereo labels, which the SMILES key does not carry. */
  groups: string;
  meta: M;
};

export type SnapshotEditor = {
  getKet: () => Promise<string>;
  setMolecule: (structure: string, options?: { needZoom?: boolean }) => Promise<void>;
};

const EMPTY_KET = JSON.stringify({ root: { nodes: [], connections: [], templates: [] } });

function stereoGroups(ket: string): string {
  return extractKetMolecules(JSON.parse(ket) as KetDocument)
    .flatMap((molecule) => (molecule.atoms ?? []).map((atom) => atom.stereoLabel).filter(Boolean))
    .sort()
    .join(",");
}

export async function snapshotOfKet<M>(ket: string, meta: M): Promise<MoleculeSnapshot<M>> {
  if (!ketHasStructureText(ket)) return { ket: null, key: null, groups: "", meta };
  return { ket, key: await ketIdentityKey(ket), groups: stereoGroups(ket), meta };
}

export async function captureMolecule<M>(editor: SnapshotEditor, meta: M, timeoutMs = 8000): Promise<MoleculeSnapshot<M>> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const text = await Promise.race([
      editor.getKet(),
      new Promise<never>((_resolve, reject) => { timer = setTimeout(() => reject(new Error("Timed out reading the editor.")), timeoutMs); }),
    ]);
    return await snapshotOfKet(text, meta);
  } finally {
    clearTimeout(timer);
  }
}

/** Same chemistry (layout ignored). A drawing without a readable identity is compared as text. */
export function sameStructure<M>(a: MoleculeSnapshot<M>, b: MoleculeSnapshot<M>): boolean {
  if (a.ket === null || b.ket === null) return a.ket === b.ket;
  if (a.key === null || b.key === null) return a.ket === b.ket;
  return a.key === b.key && a.groups === b.groups;
}

/** Puts a snapshot's drawing into the editor. If it does not read back as saved, the previous drawing is put back. */
export async function restoreMolecule<M>(editor: SnapshotEditor, snapshot: MoleculeSnapshot<M>): Promise<boolean> {
  const previous = await editor.getKet();
  try {
    await editor.setMolecule(snapshot.ket ?? EMPTY_KET, { needZoom: true });
    if (sameStructure(await captureMolecule(editor, snapshot.meta), snapshot)) return true;
  } catch (error) {
    console.warn("[PocketChem:History] The editor did not take the saved drawing.", error);
  }
  await editor.setMolecule(ketHasStructureText(previous) ? previous : EMPTY_KET, { needZoom: true }).catch(() => undefined);
  return false;
}
