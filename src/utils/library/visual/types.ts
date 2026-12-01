/**
 * Visual reference collections (Stage 29B-1E-3). A visual item is a picture of something the Library already describes: it
 * names a Library entry and adds only what the picture needs. No DOM here.
 */
import type { SubjectId } from "../../../navigation/subjects";
import type { ConceptDestination } from "../../concepts/conceptIndex";

export type SymbolId =
  | "resistor" | "variable-resistor" | "capacitor" | "inductor" | "battery" | "voltage-source" | "current-source" | "ground"
  | "switch" | "ammeter" | "voltmeter" | "diode" | "led" | "transformer";

export type PhysicsDiagramId = "field-lines" | "equipotentials" | "wire-field" | "lenz" | "superposition" | "reflect-refract";
export type CellDiagramId =
  | "plasma-membrane" | "nucleus" | "nucleolus" | "mitochondrion" | "chloroplast" | "ribosome" | "rough-er" | "smooth-er"
  | "golgi" | "lysosome" | "peroxisome" | "cytoskeleton" | "chromosome" | "nucleosome";
export type MolBioDiagramId =
  | "double-helix" | "replication" | "transcription" | "translation" | "splicing" | "dna-methylation" | "histone-modification"
  | "chromatin-states" | "imprinting" | "x-inactivation";
export type StereoDiagramId = "fischer" | "haworth" | "newman-ethane" | "newman-butane" | "chair-flip" | "chair-positions";
export type VisualDiagramId = PhysicsDiagramId | CellDiagramId | MolBioDiagramId | StereoDiagramId;

export interface MoleculePanel {
  label: string;
  /** Always a real compound (from the ChEBI table or the app's own data). */
  smiles: string;
  chebi?: number;
}

export type VisualArt =
  /** The related entry's own structure (generic or concrete). */
  | { type: "entry" }
  | { type: "molecules"; panels: MoleculePanel[] }
  | { type: "geometry"; X: number; E: number; center: string; ligand: string }
  | { type: "symbol"; symbol: SymbolId }
  | { type: "diagram"; diagram: VisualDiagramId; panels?: MoleculePanel[] };

export interface VisualItem {
  /** Stable: used in #/library/visual/<collection>/<id>. */
  id: string;
  name: string;
  /** The Library entry this picture belongs to. When id === entryId the picture is shown on the entry itself. */
  entryId: string;
  tags: string[];
  /** One short distinguishing line under the tile. */
  note: string;
  art: VisualArt;
  facts?: Array<[label: string, value: string]>;
  /** Conditions and limits of the picture. */
  remarks?: string[];
  tool?: ConceptDestination;
}

export interface VisualSource {
  title: string;
  ref: string;
  /** What the source was actually compared with. */
  covers: string;
  licence: string;
}

export interface VisualCollection {
  id: string;
  label: string;
  subjects: SubjectId[];
  tags: Array<[id: string, label: string]>;
  items: VisualItem[];
  /** What the drawings are and are not, shown once for the collection. */
  about: string;
  /** Checks of the pictures. Separate from the entries' own definition references. */
  sources: VisualSource[];
}
