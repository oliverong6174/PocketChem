/**
 * The Library entry model (Stage 29B-1E-1). Only id, name, subjects, category and definition are required.
 *
 * Scientific concepts that already exist in utils/concepts/conceptIndex.ts are NOT written again: the registry adapts them,
 * so their names, definitions, aliases and links have one source. Entry files hold only what the concept index lacks.
 */
import type { SubjectId } from "../../navigation/subjects";
import type { ConceptDestination } from "../concepts/conceptIndex";

export type LibraryCategory = "concept" | "functionalGroup" | "equation" | "principle" | "molecule" | "process" | "pathway" | "constant" | "namedReaction";

export interface Equation {
  text: string;
  variables: Array<{ symbol: string; meaning: string; unit?: string }>;
}

export interface EntryMolecule {
  /** SMILES (CXSMILES for the R labels of a generic structure) drawn by the local RDKit build. */
  smiles: string;
  /** generic: contains R groups, so it is not one compound. representative: one member of a class. concrete: the named compound. */
  kind: "generic" | "representative" | "concrete";
  caption?: string;
  /** For a generic structure: one real member of the class. */
  exampleSmiles?: string;
  exampleName?: string;
}

/** Original diagrams drawn from the equations in diagramMath.ts. */
export type DiagramId = "energy-profile" | "michaelis-menten" | "refraction" | "capacitor";

export interface EntrySource {
  title: string;
  ref: string;
  retrieved: string;
  covers: string;
  licence?: string;
}

export interface LibraryEntry {
  /** Stable: used in links (#/library/<id>). Never renamed once published. */
  id: string;
  name: string;
  subjects: SubjectId[];
  category: LibraryCategory;
  definition: string;
  synonyms?: string[];
  abbreviations?: string[];
  keywords?: string[];
  explanation?: string;
  equation?: Equation;
  /** A constant's value with its unit. */
  value?: string;
  example?: string;
  molecule?: EntryMolecule;
  diagram?: DiagramId;
  related?: string[];
  destinations?: ConceptDestination[];
  /** Checked references only. Empty means none has been checked for this entry. */
  sources?: EntrySource[];
  limitations?: string;
}
