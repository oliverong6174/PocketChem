/** The one Library collection: adapted concept-index entries plus the entry files. No DOM and no network. */
import { SUBJECTS, type SubjectId } from "../../navigation/subjects";
import { CONCEPTS, isValidDestination, type Concept } from "../concepts/conceptIndex";
import { CONCEPT_OVERLAY } from "./conceptOverlay";
import { BIOCHEMISTRY_ENTRIES, BIOLOGY_ENTRIES } from "./entries/life";
import { ORGANIC_ENTRIES } from "./entries/organic";
import { CONSTANT_ENTRIES, GENERAL_ENTRIES, PHYSICS_ENTRIES } from "./entries/science";
import { BIOCHEM_VOCAB } from "./entries/vocab/biochem";
import { BIOLOGY_VOCAB } from "./entries/vocab/biology";
import { GENERAL_VOCAB } from "./entries/vocab/general";
import { ORGANIC_VOCAB } from "./entries/vocab/organic";
import { PHYSICS_VOCAB } from "./entries/vocab/physics";
import { referencesFor } from "./references";
import type { LibraryCategory, LibraryEntry } from "./types";
import { structureFor } from "./visual/entryStructures";

const PROPERTIES = { subject: "organic", toolId: "analysis" } as const;

/** Display order and labels of the categories. */
export const CATEGORY_LABEL: Record<LibraryCategory, string> = {
  concept: "Concepts",
  functionalGroup: "Functional groups",
  equation: "Equations",
  principle: "Principles",
  molecule: "Molecules",
  process: "Processes",
  pathway: "Pathways",
  constant: "Constants",
  namedReaction: "Named reactions",
};

export const SUBJECT_LABEL = Object.fromEntries(SUBJECTS.map((s) => [s.id, s.label])) as Record<SubjectId, string>;

const unique = <T,>(values: T[]): T[] => [...new Set(values)];

const added: LibraryEntry[] = [...ORGANIC_ENTRIES, ...GENERAL_ENTRIES, ...PHYSICS_ENTRIES, ...CONSTANT_ENTRIES, ...BIOLOGY_ENTRIES, ...BIOCHEMISTRY_ENTRIES, ...ORGANIC_VOCAB, ...GENERAL_VOCAB, ...PHYSICS_VOCAB, ...BIOLOGY_VOCAB, ...BIOCHEM_VOCAB];

/** Compared without regard to the first letter's case only, so "PKA" (a kinase) and "pKa" stay different terms. */
const termKey = (term: string) => term.charAt(0).toLowerCase() + term.slice(1);
const OWNED = new Set(added.flatMap((entry) => [entry.name, ...(entry.synonyms ?? []), ...(entry.abbreviations ?? [])]).map(termKey));

function fromConcept(concept: Concept, included: ReadonlySet<string>): LibraryEntry {
  const { also = [], category = "concept", related = [], destinations = [], keywords = [], ...extra } = CONCEPT_OVERLAY[concept.id];
  return {
    ...extra,
    id: concept.id,
    name: concept.name,
    definition: concept.summary,
    subjects: unique([concept.subject, ...also]),
    category,
    synonyms: concept.aliases.filter((alias) => !OWNED.has(termKey(alias))),
    keywords: unique([...concept.relatedTerms, ...concept.aliases.filter((alias) => OWNED.has(termKey(alias))), ...keywords]),
    // A concept may point at one that has no Library entry; that link stays in the concept index only.
    related: unique([...related, ...concept.related.filter((id) => included.has(id))]),
    destinations: [concept.destination, ...destinations],
  };
}

function build(): LibraryEntry[] {
  const included = new Set([...Object.keys(CONCEPT_OVERLAY), ...added.map((entry) => entry.id)]);
  const entries = [...CONCEPTS.filter((concept) => concept.id in CONCEPT_OVERLAY).map((concept) => fromConcept(concept, included)), ...added];
  return entries.map((entry) => {
    const sources = [...(entry.sources ?? []), ...referencesFor(entry.id)];
    const molecule = entry.molecule ?? structureFor(entry.id);
    const destinations = entry.destinations?.length || entry.category !== "functionalGroup" ? entry.destinations : [PROPERTIES];
    return { ...entry, ...(molecule ? { molecule } : {}), ...(destinations ? { destinations } : {}), ...(sources.length ? { sources } : {}) };
  });
}

export const LIBRARY: readonly LibraryEntry[] = build();

const BY_ID = new Map(LIBRARY.map((entry) => [entry.id, entry]));
export const libraryEntry = (id: string | null | undefined): LibraryEntry | undefined => (id ? BY_ID.get(id) : undefined);

/** The categories that have at least one entry, in display order. */
export function usedCategories(): LibraryCategory[] {
  const used = new Set(LIBRARY.map((entry) => entry.category));
  return (Object.keys(CATEGORY_LABEL) as LibraryCategory[]).filter((category) => used.has(category));
}

/** The molecule that may be copied or sent to another tool: never a structure with unresolved R groups. */
export function transferableSmiles(entry: LibraryEntry): string | null {
  return entry.molecule && entry.molecule.kind !== "generic" ? entry.molecule.smiles : null;
}

/** Problems with a collection (default: the shipped one). Empty means valid. */
export function validateLibrary(entries: readonly LibraryEntry[] = LIBRARY): string[] {
  const problems: string[] = [];
  const ids = new Set<string>();
  const known = new Set(entries.map((entry) => entry.id));
  for (const entry of entries) {
    if (ids.has(entry.id)) problems.push(`duplicate id ${entry.id}`);
    ids.add(entry.id);
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(entry.id)) problems.push(`${entry.id}: not a stable id (lower-case words joined by hyphens)`);
    if (!entry.name.trim() || !entry.definition.trim()) problems.push(`${entry.id}: empty name or definition`);
    if (!entry.subjects.length || entry.subjects.some((subject) => !(subject in SUBJECT_LABEL))) problems.push(`${entry.id}: missing or unknown subject`);
    if (!(entry.category in CATEGORY_LABEL)) problems.push(`${entry.id}: unknown category ${entry.category}`);
    if (entry.molecule && !entry.molecule.smiles) problems.push(`${entry.id}: empty structure`);
    for (const other of entry.related ?? []) {
      if (!known.has(other)) problems.push(`${entry.id}: related entry ${other} does not exist`);
      if (other === entry.id) problems.push(`${entry.id}: relates to itself`);
    }
    for (const destination of entry.destinations ?? []) {
      if (!isValidDestination(destination)) problems.push(`${entry.id}: destination ${destination.subject}/${destination.toolId} is not a real tool`);
    }
  }
  if (entries === LIBRARY) {
    for (const id of Object.keys(CONCEPT_OVERLAY)) if (!CONCEPTS.some((concept) => concept.id === id)) problems.push(`overlay names an unknown concept ${id}`);
  }
  return problems;
}
