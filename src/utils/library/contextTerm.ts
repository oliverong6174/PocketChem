/**
 * What a contextual reference shows (Stage 29B-1E-4). It is the Library entry itself, reduced: no definition is written
 * here, so a workspace never carries a second copy of the science. No DOM.
 */
import type { SubjectId } from "../../navigation/subjects";
import { libraryEntry } from "./registry";
import type { DiagramId, EntryMolecule, Equation, LibraryEntry } from "./types";
import { entryVisuals } from "./visual";
import type { VisualItem } from "./visual/types";

export interface ContextCard {
  id: string;
  name: string;
  subjects: SubjectId[];
  definition: string;
  equation: Equation | null;
  /** At most one small picture: the entry's structure, its diagram, or the first drawing the Library keeps for it. */
  illustration:
    | { kind: "molecule"; molecule: EntryMolecule }
    | { kind: "diagram"; diagram: DiagramId }
    | { kind: "visual"; item: VisualItem }
    | null;
}

/** The compact card for an entry id, or null when the id names no Library entry. Never substitutes another entry. */
export function contextCard(id: string | null | undefined): ContextCard | null {
  const entry: LibraryEntry | undefined = libraryEntry(id);
  if (!entry) return null;
  let illustration: ContextCard["illustration"] = null;
  if (entry.molecule) illustration = { kind: "molecule", molecule: entry.molecule };
  else if (entry.diagram) illustration = { kind: "diagram", diagram: entry.diagram };
  else {
    // Drawings that show the entry itself (geometry, symbol, diagram), not a molecule attached to another entry.
    const own = entryVisuals(entry.id).find(({ item }) => item.art.type !== "entry" && item.art.type !== "molecules");
    if (own) illustration = { kind: "visual", item: own.item };
  }
  return { id: entry.id, name: entry.name, subjects: entry.subjects, definition: entry.definition, equation: entry.equation ?? null, illustration };
}
