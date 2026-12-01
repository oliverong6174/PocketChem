/**
 * The Library: one searchable collection for all five subjects. The address decides what is shown (#/library or
 * #/library/<id>), so entries are plain links and the browser's Back and Forward work without extra code.
 */
import { useEffect, useMemo, useRef } from "react";
import { SUBJECTS } from "../../navigation/subjects";
import { CATEGORY_LABEL, libraryEntry, SUBJECT_LABEL, usedCategories } from "../../utils/library/registry";
import { libraryHash, visualHash, type LibraryRoute } from "../../utils/library/route";
import { collectionById, visualItem } from "../../utils/library/visual";
import { CHEBI_SOURCE } from "../../utils/library/visual/chemistry";
import { searchLibrary, type LibraryFilters } from "../../utils/library/search";
import type { LibraryCategory } from "../../utils/library/types";
import { Icon } from "../ui/Icon";
import { StructureThumbnail } from "./Illustration";
import { LibraryEntryView } from "./LibraryEntryView";
import { VisualBrowser } from "./visual/VisualBrowser";
import { VisualDetail } from "./visual/VisualDetail";
import "../../styles/libraryVisual.css";

/** `tag` is the group filter of a visual collection. */
export type LibraryView = Required<LibraryFilters> & { query: string; tag?: string };

interface Props {
  route: LibraryRoute;
  /** Held by the application so that leaving the Library and returning keeps it. */
  view: LibraryView;
  onViewChange: (view: LibraryView) => void;
  /** The tool the person came from. */
  backLabel: string;
  onBack: () => void;
}

export default function LibraryPage({ route, view, onViewChange, backLabel, onBack }: Props) {
  const entry = libraryEntry(route.entryId);
  const visual = route.visual;
  const collection = collectionById(visual?.collectionId);
  const item = visual?.collectionId && visual.itemId ? visualItem(visual.collectionId, visual.itemId) : undefined;
  const showingList = !entry && !item;
  const results = useMemo(() => searchLibrary(view.query, view), [view]);
  const input = useRef<HTMLInputElement>(null);
  const listScroll = useRef(0);
  const filtered = view.query.trim() !== "" || view.subject !== "all" || view.category !== "all";
  const change = (patch: Partial<LibraryView>) => onViewChange({ ...view, ...patch });
  const remember = () => { listScroll.current = window.scrollY; };

  // Returning from an entry puts the list back where it was; a fine pointer also gets the search field focused.
  useEffect(() => {
    if (!showingList) return;
    window.scrollTo(0, listScroll.current);
    if (window.matchMedia("(pointer: fine)").matches) input.current?.focus({ preventScroll: true });
  }, [showingList, visual?.collectionId]);

  return (
    <section aria-labelledby="library-title" className="library" data-testid="library">
      <div className="lib-head">
        <h1 id="library-title">Library</h1>
        <div className="lib-nav">
          {route.entryId ? <a className="secondary-button" data-testid="library-all" href={libraryHash({ entryId: null })}>All entries</a> : null}
          {item && collection ? <a className="secondary-button" data-testid="visual-back" href={visualHash(collection.id)}>All {collection.label.toLowerCase()}</a> : null}
          <button className="secondary-button" data-testid="library-back" onClick={onBack} type="button">Back to {backLabel}</button>
        </div>
      </div>

      {entry ? <LibraryEntryView entry={entry} key={entry.id} /> : item && collection ? (
        <article className="lib-entry" data-testid="visual-page" key={item.id}>
          <h2 ref={(node) => { node?.focus({ preventScroll: true }); }} tabIndex={-1}>{item.name}</h2>
          <VisualDetail collection={collection} item={item} />
        </article>
      ) : (
        <>
          <nav aria-label="Library view" className="v-switch">
            <a aria-current={visual ? undefined : "page"} data-testid="library-mode-terms" href={libraryHash({ entryId: null })}>Terms</a>
            <a aria-current={visual ? "page" : undefined} data-testid="library-mode-visual" href={visualHash(null)}>Visual collections</a>
          </nav>
          {route.entryId ? <p role="alert">That entry does not exist. Search for it below.</p> : null}
          {visual?.itemId || (visual?.collectionId && !collection) ? <p role="alert">That picture does not exist.</p> : null}
          <div className="concept-input-row">
            <Icon name="search" size={18} />
            <input aria-label={visual ? "Search the pictures" : "Search the Library"} autoComplete="off" className="concept-input" data-testid="library-search" onChange={(event) => { listScroll.current = 0; change({ query: event.target.value }); }} placeholder={visual ? "Search pictures by name or code" : "Search terms, abbreviations or equations"} ref={input} spellCheck={false} type="search" value={view.query} />
          </div>
          <div className="lib-filters">
            <div aria-label="Filter by subject" className="concept-chips" role="group">
              <button aria-pressed={view.subject === "all"} className="concept-chip" data-testid="library-subject-all" onClick={() => change({ subject: "all" })} type="button">All subjects</button>
              {SUBJECTS.map((s) => (
                <button aria-pressed={view.subject === s.id} className="concept-chip" data-testid={`library-subject-${s.id}`} key={s.id} onClick={() => change({ subject: s.id })} type="button">{s.label}</button>
              ))}
            </div>
            {visual ? null : <label className="lib-category">
              <span>Category</span>
              <select data-testid="library-category" onChange={(event) => change({ category: event.target.value as LibraryCategory | "all" })} value={view.category}>
                <option value="all">All categories</option>
                {usedCategories().map((c) => <option key={c} value={c}>{CATEGORY_LABEL[c]}</option>)}
              </select>
            </label>}
          </div>

          {visual ? <VisualBrowser change={change} collectionId={visual.collectionId} onOpen={remember} view={view} /> : <>

          <p aria-live="polite" className="lib-count" data-testid="library-count" role="status">{results.length === 1 ? "1 entry" : `${results.length} entries`}</p>

          {results.length === 0 ? (
            <div className="lib-empty" data-testid="library-empty">
              <p>No entries match.</p>
              {filtered ? <button className="secondary-button" data-testid="library-clear" onClick={() => change({ query: "", subject: "all", category: "all" })} type="button">Clear search and filters</button> : null}
            </div>
          ) : (
            <ul className="lib-list">
              {results.map(({ entry: item }) => (
                <li key={item.id}>
                  <a data-testid="library-result" data-entry-id={item.id} href={libraryHash({ entryId: item.id })} onClick={() => { listScroll.current = window.scrollY; }}>
                    <span className="lib-result-text">
                      <span className="lib-result-name">{item.name}</span>
                      <span className="lib-result-subject">{item.subjects.map((s) => SUBJECT_LABEL[s]).join(", ")}</span>
                      <span className="lib-result-definition">{item.value ?? item.definition}</span>
                    </span>
                    {item.category === "functionalGroup" && item.molecule ? <StructureThumbnail smiles={item.molecule.smiles} /> : null}
                  </a>
                </li>
              ))}
            </ul>
          )}
          </>}
          <details className="lib-sources" data-testid="library-credits">
            <summary>Data sources and licences</summary>
            <p>Chemical names, structures and the molecular drawings marked as ChEBI: <a href={CHEBI_SOURCE.ref} rel="noreferrer" target="_blank">{CHEBI_SOURCE.title}</a>, licensed under <a href="https://creativecommons.org/licenses/by/4.0/" rel="noreferrer" target="_blank">CC BY 4.0</a>. PocketChem selected and repacked records into an offline index; EMBL-EBI does not endorse PocketChem.</p>
            <p>Structures are drawn on this device by RDKit (BSD 3-Clause). Diagrams are original. Each entry lists its own references.</p>
          </details>
        </>
      )}
    </section>
  );
}
