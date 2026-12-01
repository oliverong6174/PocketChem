/** Library addresses: #/library and #/library/<entry id>. Subject routes (navigation/subjects.ts) never use "library". */
export interface LibraryRoute { entryId: string | null }

export function parseLibraryHash(hash: string): LibraryRoute | null {
  const match = /^#\/library(?:\/([a-z0-9-]+))?\/?$/.exec(hash);
  return match ? { entryId: match[1] ?? null } : null;
}

export const libraryHash = (route: LibraryRoute): string => (route.entryId ? `#/library/${route.entryId}` : "#/library");
