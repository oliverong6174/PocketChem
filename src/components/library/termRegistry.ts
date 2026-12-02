/**
 * Loads the Library collection on first use, so the main bundle does not carry it. A contextual term shows as ordinary
 * text until its entry is known; an unknown id never becomes an interactive control.
 */
import { useMemo, useSyncExternalStore } from "react";
import type { ContextCard } from "../../utils/library/contextTerm";

type ContextTerms = typeof import("../../utils/library/contextTerm");

let loaded: ContextTerms | null = null;
let pending: Promise<void> | null = null;
const listeners = new Set<() => void>();

export function loadContextTerms(): Promise<void> {
  pending ??= import("../../utils/library/contextTerm").then(
    (module) => { loaded = module; listeners.forEach((listener) => listener()); },
    () => { pending = null; }, // a failed load: terms stay ordinary text and the next use retries
  );
  return pending;
}

const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };

/** The card for an id, or null while the collection loads and for ids it does not contain. */
export function useContextCard(id: string): ContextCard | null {
  const module = useSyncExternalStore(subscribe, () => loaded, () => null);
  return useMemo(() => module?.contextCard(id) ?? null, [module, id]);
}
