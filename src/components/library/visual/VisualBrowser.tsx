/** The visual side of the Library: collections of pictures, searched and filtered like the vocabulary list. */
import { libraryEntry } from "../../../utils/library/registry";
import { libraryHash, visualHash } from "../../../utils/library/route";
import { collectionById, COLLECTIONS, isPrimary, searchVisuals } from "../../../utils/library/visual";
import type { VisualCollection, VisualItem } from "../../../utils/library/visual/types";
import type { LibraryView } from "../LibraryPage";
import { Tile } from "./VisualArt";

const itemHref = (collection: VisualCollection, item: VisualItem) => (isPrimary(item) ? libraryHash({ entryId: item.entryId }) : visualHash(collection.id, item.id));
const LARGE = new Set(["metabolic-molecules"]);
/** Heavy atoms counted from the SMILES: enough to tell a dinucleotide from a small metabolite. */
const isWide = (item: VisualItem) => (libraryEntry(item.entryId)?.molecule?.smiles.match(/Cl|Br|[BCNOPSFI]|[cnops]/g)?.length ?? 0) > 40;

interface Props {
  collectionId: string | null;
  view: LibraryView;
  change: (patch: Partial<LibraryView>) => void;
  onOpen: () => void;
}

function Grid({ collection, items, onOpen }: { collection: VisualCollection; items: VisualItem[]; onOpen: () => void }) {
  const large = LARGE.has(collection.id);
  return (
    <ul className={`v-grid${large ? " is-large" : ""}`} data-collection={collection.id}>
      {items.map((item) => (
        <li className={large && isWide(item) ? "is-wide" : undefined} key={item.id}>
          <a data-item-id={item.id} data-testid="visual-tile" href={itemHref(collection, item)} onClick={onOpen}>
            <Tile item={item} large={large} wide={large && isWide(item)} />
            <span className="v-tile-name">{item.name}</span>
            <span className="v-tile-note">{item.note}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}

export function VisualBrowser({ collectionId, view, change, onOpen }: Props) {
  const collection = collectionById(collectionId);
  const tag = collection?.tags.some(([id]) => id === view.tag) ? view.tag : undefined;
  const found = searchVisuals(view.query, { collection: collection?.id, subject: view.subject, tag });
  const searching = view.query.trim() !== "" || view.subject !== "all";
  const filtered = searching || Boolean(tag);
  const groups = COLLECTIONS.map((c) => ({ collection: c, items: found.filter((f) => f.collection === c).map((f) => f.item) })).filter((g) => g.items.length);

  return (
    <>
      <nav aria-label="Visual collections" className="concept-chips" data-testid="visual-collections">
        <a aria-current={collection ? undefined : "page"} className="concept-chip v-chip" data-testid="visual-collection-all" href={visualHash(null)}>All collections</a>
        {COLLECTIONS.map((c) => <a aria-current={c === collection ? "page" : undefined} className="concept-chip v-chip" data-testid={`visual-collection-${c.id}`} href={visualHash(c.id)} key={c.id}>{c.label}</a>)}
      </nav>
      {collection ? (
        <label className="lib-category">
          <span>Group</span>
          <select data-testid="visual-tag" onChange={(event) => change({ tag: event.target.value })} value={tag ?? ""}>
            <option value="">All {collection.label.toLowerCase()}</option>
            {collection.tags.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>
      ) : null}
      <p aria-live="polite" className="lib-count" data-testid="visual-count" role="status">{found.length === 1 ? "1 picture" : `${found.length} pictures`}</p>

      {found.length === 0 ? (
        <div className="lib-empty" data-testid="visual-empty">
          <p>No pictures match.</p>
          {filtered ? <button className="secondary-button" onClick={() => change({ query: "", subject: "all", tag: "" })} type="button">Clear search and filters</button> : null}
        </div>
      ) : collection || searching ? (
        groups.map((group) => (
          <section aria-label={group.collection.label} key={group.collection.id}>
            {collection ? null : <h2 className="v-group-title">{group.collection.label}</h2>}
            <Grid collection={group.collection} items={group.items} onOpen={onOpen} />
          </section>
        ))
      ) : (
        <ul className="v-grid" data-testid="visual-overview">
          {COLLECTIONS.map((c) => (
            <li key={c.id}>
              <a data-testid="visual-overview-card" href={visualHash(c.id)}>
                <Tile item={c.items[c.id === "functional-groups" ? 11 : 0]} />
                <span className="v-tile-name">{c.label}</span>
                <span className="v-tile-note">{c.items.length} pictures</span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
