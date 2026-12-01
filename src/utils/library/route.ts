/**
 * Library addresses: #/library, #/library/<entry id>, and for the visual collections #/library/visual,
 * #/library/visual/<collection> and #/library/visual/<collection>/<item>. No entry may be called "visual".
 * Subject routes (navigation/subjects.ts) never use "library".
 */
export interface LibraryRoute {
  entryId: string | null;
  visual?: { collectionId: string | null; itemId: string | null };
}

export function parseLibraryHash(hash: string): LibraryRoute | null {
  const visual = /^#\/library\/visual(?:\/([a-z0-9-]+)(?:\/([a-z0-9-]+))?)?\/?$/.exec(hash);
  if (visual) return { entryId: null, visual: { collectionId: visual[1] ?? null, itemId: visual[2] ?? null } };
  const match = /^#\/library(?:\/([a-z0-9-]+))?\/?$/.exec(hash);
  return match ? { entryId: match[1] ?? null } : null;
}

export const visualHash = (collectionId: string | null, itemId: string | null = null): string =>
  `#/library/visual${collectionId ? `/${collectionId}${itemId ? `/${itemId}` : ""}` : ""}`;

export const libraryHash = (route: LibraryRoute): string =>
  route.visual ? visualHash(route.visual.collectionId, route.visual.itemId) : route.entryId ? `#/library/${route.entryId}` : "#/library";
