/** The visual collections: lookup, filtering and validation. No DOM and no network. */
import { isValidDestination } from "../../concepts/conceptIndex";
import { libraryEntry } from "../registry";
import { normalizeLibraryText } from "../search";
import type { SubjectId } from "../../../navigation/subjects";
import { CHEMISTRY_COLLECTIONS, METABOLIC_COLLECTION } from "./chemistry";
import { SCIENCE_COLLECTIONS } from "./science";
import type { VisualCollection, VisualItem } from "./types";

export const COLLECTIONS: readonly VisualCollection[] = [...CHEMISTRY_COLLECTIONS, ...SCIENCE_COLLECTIONS, METABOLIC_COLLECTION];

export const collectionById = (id: string | null | undefined): VisualCollection | undefined => COLLECTIONS.find((c) => c.id === id);
export const visualItem = (collectionId: string, itemId: string): VisualItem | undefined => collectionById(collectionId)?.items.find((i) => i.id === itemId);
export const isPrimary = (item: VisualItem): boolean => item.id === item.entryId;

/** The pictures that belong to an entry itself, with the collection they are filed in. */
export const entryVisuals = (entryId: string): Array<{ collection: VisualCollection; item: VisualItem }> =>
  COLLECTIONS.flatMap((collection) => collection.items.filter((item) => isPrimary(item) && item.entryId === entryId).map((item) => ({ collection, item })));

export interface VisualFilters { collection?: string | null; subject?: SubjectId | "all"; tag?: string }

const words = (text: string) => normalizeLibraryText(text).split(/[\s,;:()/]+/).filter(Boolean);

/** Everything typed must start some word of the item's name, note, classes or its entry's names. */
const haystacks = new Map<VisualItem, string[]>();
function wordsOf(item: VisualItem): string[] {
  let found = haystacks.get(item);
  if (!found) {
    const entry = isPrimary(item) ? libraryEntry(item.entryId) : undefined;
    const names = [item.name, item.note, ...item.tags, entry?.name ?? "", ...(entry?.synonyms ?? []), ...(entry?.abbreviations ?? [])];
    found = words(names.join(" "));
    haystacks.set(item, found);
  }
  return found;
}

export function searchVisuals(query: string, filters: VisualFilters = {}): Array<{ collection: VisualCollection; item: VisualItem }> {
  const wanted = words(query);
  return COLLECTIONS
    .filter((collection) => !filters.collection || collection.id === filters.collection)
    .flatMap((collection) => collection.items.map((item) => ({ collection, item })))
    .filter(({ item }) => {
      if (filters.tag && !item.tags.includes(filters.tag)) return false;
      if (filters.subject && filters.subject !== "all" && !libraryEntry(item.entryId)?.subjects.includes(filters.subject)) return false;
      const have = wordsOf(item);
      return wanted.every((w) => have.some((h) => h.startsWith(w)));
    });
}

export const visualCount = (): number => COLLECTIONS.reduce((sum, c) => sum + c.items.length, 0);

export function validateCollections(collections: readonly VisualCollection[] = COLLECTIONS): string[] {
  const problems: string[] = [];
  const seenCollections = new Set<string>();
  const seenItems = new Set<string>();
  for (const collection of collections) {
    if (seenCollections.has(collection.id)) problems.push(`duplicate collection ${collection.id}`);
    seenCollections.add(collection.id);
    const tags = new Set(collection.tags.map(([id]) => id));
    for (const item of collection.items) {
      const where = `${collection.id}/${item.id}`;
      if (seenItems.has(item.id)) problems.push(`${where}: duplicate item id`);
      seenItems.add(item.id);
      if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(item.id)) problems.push(`${where}: not a stable id`);
      const entry = libraryEntry(item.entryId);
      if (!entry) problems.push(`${where}: unknown Library entry ${item.entryId}`);
      if (!isPrimary(item) && libraryEntry(item.id)) problems.push(`${where}: has an entry's id but belongs to another entry`);
      if (!item.name.trim() || !item.note.trim()) problems.push(`${where}: empty name or note`);
      if (item.tool && !isValidDestination(item.tool)) problems.push(`${where}: unknown tool ${item.tool.subject}/${item.tool.toolId}`);
      for (const tag of item.tags) if (!tags.has(tag)) problems.push(`${where}: unknown classification ${tag}`);
      if (item.art.type === "entry" && !entry?.molecule) problems.push(`${where}: the entry has no structure`);
      if (item.art.type === "molecules" && (!item.art.panels.length || item.art.panels.some((p) => !p.smiles || !p.label))) problems.push(`${where}: empty molecule panel`);
    }
    for (const tag of tags) if (!collection.items.some((i) => i.tags.includes(tag))) problems.push(`${collection.id}: classification ${tag} is empty`);
  }
  return problems;
}
