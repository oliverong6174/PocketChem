import { useEffect, useRef, useState } from "react";
import { SUBJECT_TOOLS } from "../../navigation/subjects";
import { useNavigation } from "../../navigation/NavigationContext";
import { CATEGORY_LABEL, libraryEntry, SUBJECT_LABEL, transferableSmiles } from "../../utils/library/registry";
import { libraryHash } from "../../utils/library/route";
import { normalizeLibraryText } from "../../utils/library/search";
import type { LibraryEntry } from "../../utils/library/types";
import { exportMolecule, putMoleculeTransfer } from "../../utils/moleculeTransfer";
import { Diagram, StructureFigure } from "./Illustration";

const href = (id: string | null) => libraryHash({ entryId: id });
const spoken = (values: string[]) => values.join(", ");

export function LibraryEntryView({ entry }: { entry: LibraryEntry }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const navigation = useNavigation();
  const [problem, setProblem] = useState("");
  const smiles = transferableSmiles(entry);
  const related = (entry.related ?? []).map(libraryEntry).filter((e): e is LibraryEntry => Boolean(e));
  // The concept index lists many search aliases: show a few, without repeats of the name or of each other.
  const seen = new Set([normalizeLibraryText(entry.name)]);
  const alsoKnown = [...(entry.abbreviations ?? []), ...(entry.synonyms ?? [])].filter((alias) => {
    const key = normalizeLibraryText(alias);
    return !seen.has(key) && Boolean(seen.add(key));
  }).slice(0, 6);
  const tools = (entry.destinations ?? []).flatMap((destination) => {
    const tool = SUBJECT_TOOLS[destination.subject].find((t) => t.id === destination.toolId);
    return tool ? [{ destination, label: tool.label }] : [];
  });

  useEffect(() => { window.scrollTo(0, 0); heading.current?.focus({ preventScroll: true }); }, [entry.id]);

  async function openInProperties() {
    const exported = smiles ? await exportMolecule({ smiles, label: entry.name }) : null;
    if (!exported) { setProblem("This structure could not be read."); return; }
    putMoleculeTransfer("analysis", null, exported);
    navigation.openDestination({ subject: "organic", toolId: "analysis" });
  }

  return (
    <article className="lib-entry" data-testid="library-entry" data-entry-id={entry.id}>
      <header>
        <h2 ref={heading} tabIndex={-1}>{entry.name}</h2>
        <p className="lib-meta">
          <span>{spoken(entry.subjects.map((s) => SUBJECT_LABEL[s]))}</span>
          <span>{CATEGORY_LABEL[entry.category]}</span>
        </p>
        {alsoKnown.length ? <p className="lib-aka">Also: {spoken(alsoKnown)}</p> : null}
      </header>

      <p className="lib-definition">{entry.definition}</p>
      {entry.value ? <p className="lib-value">{entry.value}</p> : null}
      {entry.explanation ? <p>{entry.explanation}</p> : null}

      {entry.equation ? (
        <section aria-label="Equation">
          <p className="lib-equation">{entry.equation.text}</p>
          <dl className="lib-variables">
            {entry.equation.variables.map((v) => (
              <div key={v.symbol}><dt>{v.symbol}</dt><dd>{v.meaning}{v.unit ? <span className="lib-unit">{v.unit}</span> : null}</dd></div>
            ))}
          </dl>
        </section>
      ) : null}

      {entry.molecule ? <StructureFigure molecule={entry.molecule} name={entry.name} /> : null}
      {entry.molecule?.kind === "generic" && entry.molecule.exampleName ? <p>Example compound: {entry.molecule.exampleName}.</p> : null}
      {entry.diagram ? <Diagram id={entry.diagram} /> : null}

      {entry.example ? <p><strong>Example.</strong> {entry.example}</p> : null}
      {entry.limitations ? <p><strong>Limits.</strong> {entry.limitations}</p> : null}

      {tools.length || smiles ? (
        <section>
          <h3>In PocketChem</h3>
          <div className="lib-actions">
            {smiles ? <button className="secondary-button" data-testid="library-open-properties" onClick={() => void openInProperties()} type="button">Open this molecule in Properties</button> : null}
            {tools.map(({ destination, label }) => (
              <button className="secondary-button" data-testid="library-tool" data-tool={destination.toolId} key={`${destination.subject}/${destination.toolId}`} onClick={() => navigation.openDestination(destination)} type="button">
                {label} ({SUBJECT_LABEL[destination.subject]})
              </button>
            ))}
          </div>
          {problem ? <p role="alert">{problem}</p> : null}
        </section>
      ) : null}

      {related.length ? (
        <section>
          <h3>Related</h3>
          <ul className="lib-related">
            {related.map((other) => <li key={other.id}><a data-testid="library-related" href={href(other.id)}>{other.name}</a></li>)}
          </ul>
        </section>
      ) : null}

      {entry.sources?.length ? (
        <details className="lib-sources">
          <summary>{entry.sources.length > 1 ? "Sources" : "Source"}</summary>
          <ul>{entry.sources.map((s) => <li key={s.ref + s.covers}>{s.covers}: {s.title}. <a href={s.ref} target="_blank" rel="noreferrer">{s.ref}</a> (retrieved {s.retrieved}{s.licence ? `; ${s.licence}` : ""}).</li>)}</ul>
        </details>
      ) : <p className="lib-unsourced">No external reference has been checked for this entry.</p>}
    </article>
  );
}
