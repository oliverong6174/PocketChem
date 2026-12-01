/** Small builders so the entry files read as data. */
import type { ConceptDestination } from "../../concepts/conceptIndex";
import type { EntryMolecule, Equation } from "../types";

export const at = (subject: ConceptDestination["subject"], toolId: string): ConceptDestination => ({ subject, toolId });

export const equation = (text: string, ...variables: Array<[symbol: string, meaning: string, unit?: string]>): Equation => ({
  text,
  variables: variables.map(([symbol, meaning, unit]) => ({ symbol, meaning, ...(unit ? { unit } : {}) })),
});

/** A generic structure (R = a carbon group) with one real member of the class. */
export const generic = (smiles: string, exampleName: string, exampleSmiles: string, caption = "Generic structure. R and R′ stand for carbon groups."): EntryMolecule =>
  ({ smiles, kind: "generic", caption, exampleName, exampleSmiles });

export const concrete = (smiles: string, caption?: string): EntryMolecule => ({ smiles, kind: "concrete", ...(caption ? { caption } : {}) });
