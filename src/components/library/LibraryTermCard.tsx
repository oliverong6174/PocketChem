/** The compact explanation inside a contextual term's panel: the entry's name, definition, equation and one small drawing. */
import "../../styles/libraryVisual.css";
import type { ContextCard } from "../../utils/library/contextTerm";
import { Diagram } from "./Illustration";
import { Structure, Tile } from "./visual/VisualArt";

function Illustration({ card }: { card: ContextCard }) {
  const { illustration } = card;
  if (!illustration) return null;
  switch (illustration.kind) {
    case "molecule":
      return (
        <figure aria-label={`${illustration.molecule.kind === "generic" ? "Generic structure" : "Structure"}: ${card.name}`} className="lib-term-figure" data-testid="library-term-figure" data-kind="molecule">
          <span className="v-tile-art is-paper"><Structure height={110} smiles={illustration.molecule.smiles} width={220} /></span>
        </figure>
      );
    case "diagram":
      return <div className="lib-term-figure is-diagram" data-testid="library-term-figure" data-kind="diagram"><Diagram id={illustration.diagram} /></div>;
    case "visual":
      return <figure aria-label={`Drawing: ${illustration.item.name}`} className="lib-term-figure" data-testid="library-term-figure" data-kind="visual"><Tile item={illustration.item} /></figure>;
  }
}

export default function LibraryTermCard({ card, onClose, onOpenLibrary }: { card: ContextCard; onClose: () => void; onOpenLibrary: () => void }) {
  return (
    <>
      <h4 className="lib-term-name">{card.name}</h4>
      <p className="lib-term-definition">{card.definition}</p>
      {card.equation ? (
        <div className="lib-term-equation" data-testid="library-term-equation">
          <p className="lib-equation">{card.equation.text}</p>
          <dl className="lib-variables">
            {card.equation.variables.slice(0, 5).map((v) => <div key={v.symbol}><dt>{v.symbol}</dt><dd>{v.meaning}{v.unit ? <span className="lib-unit">{v.unit}</span> : null}</dd></div>)}
          </dl>
        </div>
      ) : null}
      <Illustration card={card} />
      <div className="lib-term-actions">
        <button className="secondary-button" data-testid="library-term-open" onClick={onOpenLibrary} type="button">Open in Library</button>
        <button className="lib-term-close" data-testid="library-term-close" onClick={onClose} type="button">Close</button>
      </div>
    </>
  );
}
