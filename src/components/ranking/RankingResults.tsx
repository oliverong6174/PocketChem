import { useEffect, useState } from "react";
import { MolecularFigure } from "../ui/MolecularFigure";
import { LibraryTerm } from "../library/LibraryTerm";
import type { ComparisonMetric, ComparisonModeDefinition } from "../../utils/ranking/comparisonTypes";
import {
  MODE_CONCEPT,
  conceptsIn,
  displayName,
  furtherDetail,
  linkConcepts,
  natureCaption,
  orderPhrase,
  rankSharers,
  reasonLine,
  referenceKind,
  tidyHeadline,
  tieRule,
  unrankedReason,
} from "../../utils/ranking/rankingPresentation";
import { CONSTANT_LABEL, formatConstant, loadPkaIndex, matchReference, pkaKeys, summarizeConstants, type PkaIndex } from "../../utils/pkaReference";
import { getRDKit } from "../../utils/rdkit";

export type ResultMolecule = {
  id: number;
  label: string;
  name?: string;
  smiles: string;
  structureSvg: string | null;
  profile: { formula: string };
};

type Row = { molecule: ResultMolecule; metric: ComparisonMetric };

type Props = {
  mode: ComparisonModeDefinition;
  rows: Row[];
  rankById: ReadonlyMap<number, number>;
};

const isRankable = (metric: ComparisonMetric) => metric.score !== null || Boolean(metric.sortVector);

type Reference = { text: string; conflict: boolean };

/** Measured constants from the optional local index, for the comparisons that rank by a pKa. Empty when it is absent. */
function useReferences(molecules: ResultMolecule[], kind: "acid" | "conjugateAcid" | null) {
  const key = kind ? `${kind}:${molecules.map((molecule) => molecule.smiles).join("|")}` : "";
  const [state, setState] = useState<{ key: string; byId: Map<number, Reference>; source: PkaIndex["source"] | null }>({ key: "", byId: new Map(), source: null });
  useEffect(() => {
    if (!kind || molecules.length === 0) return undefined;
    let cancelled = false;
    void (async () => {
      const byId = new Map<number, Reference>();
      let source: PkaIndex["source"] | null = null;
      try {
        const [index, rdkit] = await Promise.all([loadPkaIndex(), getRDKit()]);
        if (index) {
          for (const molecule of molecules) {
            const match = matchReference(index, pkaKeys(rdkit, molecule.smiles));
            const constant = match ? summarizeConstants(match.record.r).find((candidate) => candidate.kind === kind && candidate.step === 1) : undefined;
            if (!constant) continue;
            byId.set(molecule.id, { text: `${CONSTANT_LABEL[kind]} ${formatConstant(constant)}${constant.conflict ? ", measurements disagree" : ""}`, conflict: constant.conflict });
            source = index.source;
          }
        }
      } catch {
        byId.clear();
      }
      if (!cancelled) setState({ key, byId, source });
    })();
    return () => {
      cancelled = true;
    };
    // `key` carries the molecules and the kind.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return state.key === key ? state : { key, byId: new Map<number, Reference>(), source: null };
}

/** A reason with the first mention of up to two concepts linked to their Library entries. */
function Linked({ text }: { text: string }) {
  return (
    <>
      {linkConcepts(text).map((part, index) => (part.concept ? <LibraryTerm key={index} id={part.concept}>{part.text}</LibraryTerm> : <span key={index}>{part.text}</span>))}
    </>
  );
}

const linkedIn = (text: string) => new Set(linkConcepts(text).flatMap((part) => (part.concept ? [part.concept] : [])));

function Concepts({ texts, skip }: { texts: string[]; skip: Set<string> }) {
  const concepts = conceptsIn(texts, 8).filter((concept) => !skip.has(concept.id)).slice(0, 3);
  if (concepts.length === 0) return null;
  return (
    <p className="rk-concepts">
      <span>Related concepts</span>
      {concepts.map((concept) => (
        <LibraryTerm key={concept.id} id={concept.id}>{concept.label}</LibraryTerm>
      ))}
    </p>
  );
}

function ResultCard({ row, mode, rank, sharers, reference, picked, canPick, onPick }: {
  row: Row;
  mode: ComparisonModeDefinition;
  rank: number | undefined;
  sharers: string[];
  reference: Reference | undefined;
  picked: boolean;
  canPick: boolean;
  onPick: (picked: boolean) => void;
}) {
  const { molecule, metric } = row;
  const name = displayName(molecule);
  const side = mode.direction === "none";
  const ranked = isRankable(metric);
  const reason = reasonLine(metric);
  const more = furtherDetail(metric);
  return (
    <article className={`rk-card${ranked || side ? "" : " is-unranked"}`} data-testid="ranking-result" data-molecule-id={molecule.id} data-rank={rank ?? ""}>
      <div className="rk-rank" aria-label={side ? `Molecule ${molecule.label.replace("Molecule ", "")}` : ranked && rank !== undefined ? `Rank ${rank}` : "Not ranked"}>
        {side ? <strong>{molecule.label.replace("Molecule ", "")}</strong> : ranked && rank !== undefined ? <><small>Rank</small><strong>{rank}</strong></> : <strong aria-hidden="true">–</strong>}
      </div>
      <div className="rk-structure">
        {molecule.structureSvg ? (
          <MolecularFigure className="molecule-preview rk-figure" source={{ smiles: molecule.smiles, label: name }} svg={molecule.structureSvg} title={`Structure of ${name}`} />
        ) : (
          <div className="ranking-no-structure">No preview</div>
        )}
      </div>
      <div className="rk-body">
        <header className="rk-head">
          <h3 data-testid="ranking-name">{name}</h3>
          <span className="rk-formula">{molecule.profile.formula || "formula unavailable"}</span>
        </header>
        {ranked || side ? (
          <p className="rk-value" data-testid="ranking-value">
            <strong>{tidyHeadline(metric.headline)}</strong>
            <span>{natureCaption(mode.id)}</span>
          </p>
        ) : (
          <p className="rk-value is-none" data-testid="ranking-value"><strong>Not ranked</strong><span>{unrankedReason(metric)}</span></p>
        )}
        {reference ? (
          <p className="rk-reference" data-testid="ranking-reference">Measured: {reference.text}</p>
        ) : null}
        {sharers.length > 0 ? (
          <p className="rk-tie" data-testid="ranking-tie">Shares this rank with {sharers.join(" and ")}. {mode.tieTolerance ? `Their estimates are within ${mode.tieTolerance} pKa units, which this comparison treats as tied.` : "Their values are equal."}</p>
        ) : null}
        {reason ? <p className="rk-reason" data-testid="ranking-reason"><Linked text={reason} /></p> : null}
        <details className="rk-why">
          <summary>Details</summary>
          {more.length > 0 ? <ul>{more.map((line, index) => <li key={index}>{line}</li>)}</ul> : null}
          <Concepts texts={more} skip={linkedIn(reason)} />
          <p className="rk-smiles"><span>SMILES</span><code>{molecule.smiles}</code></p>
        </details>
      </div>
      <label className={`rk-pick${picked ? " is-on" : ""}`}>
        <input type="checkbox" checked={picked} disabled={!picked && !canPick} onChange={(event) => onPick(event.target.checked)} aria-label={`Compare ${name} with another molecule`} />
        <span>Compare</span>
      </label>
    </article>
  );
}

function PairPanel({ a, b, mode, rankById, onClose }: { a: Row; b: Row; mode: ComparisonModeDefinition; rankById: ReadonlyMap<number, number>; onClose: () => void }) {
  const nameA = displayName(a.molecule);
  const nameB = displayName(b.molecule);
  const rankA = isRankable(a.metric) ? rankById.get(a.molecule.id) : undefined;
  const rankB = isRankable(b.metric) ? rankById.get(b.molecule.id) : undefined;
  let verdict: string;
  if (mode.direction === "none") verdict = "This comparison is side by side; it does not order molecules.";
  else if (rankA === undefined && rankB === undefined) verdict = "Neither molecule has a value in this comparison.";
  else if (rankA === undefined || rankB === undefined) verdict = `Only ${rankA === undefined ? nameB : nameA} has a value in this comparison, so the two cannot be ordered.`;
  else if (rankA === rankB) verdict = `${nameA} and ${nameB} share a rank. ${mode.tieTolerance ? `Their estimates are within ${mode.tieTolerance} pKa units, which this comparison treats as tied.` : "Their values are equal."}`;
  else verdict = `${rankA < rankB ? nameA : nameB} comes before ${rankA < rankB ? nameB : nameA} (${orderPhrase(mode.id).toLowerCase()}).`;
  const column = (row: Row, name: string, rank: number | undefined) => {
    const shown = isRankable(row.metric) ? tidyHeadline(row.metric.headline) : "Not ranked";
    return (
      <section className="rk-pair-col" aria-label={name}>
        <div className="rk-pair-figure">
          {row.molecule.structureSvg ? <MolecularFigure className="molecule-preview rk-figure" source={{ smiles: row.molecule.smiles, label: name }} svg={row.molecule.structureSvg} title={`Structure of ${name}`} /> : null}
        </div>
        <h4>{name}</h4>
        <p className="rk-value"><strong>{shown}</strong>{rank !== undefined ? <span>rank {rank}</span> : null}</p>
        <p className="rk-reason">{isRankable(row.metric) ? reasonLine(row.metric) : unrankedReason(row.metric)}</p>
        {furtherDetail(row.metric, 3).length > 0 ? <ul>{furtherDetail(row.metric, 3).map((line, index) => <li key={index}>{line}</li>)}</ul> : null}
      </section>
    );
  };
  return (
    <section className="card rk-pair" data-testid="ranking-pair" aria-label={`${nameA} compared with ${nameB}`}>
      <div className="rk-pair-head">
        <h3>{nameA} and {nameB}</h3>
        <button className="secondary-button" type="button" onClick={onClose}>Close comparison</button>
      </div>
      <p className="rk-pair-verdict">{verdict}</p>
      <div className="rk-pair-grid">{column(a, nameA, rankA)}{column(b, nameB, rankB)}</div>
    </section>
  );
}

export default function RankingResults({ mode, rows, rankById }: Props) {
  const [picked, setPicked] = useState<number[]>([]);
  // A removed molecule leaves the selection with it.
  const present = rows.map((row) => row.molecule.id);
  const selection = picked.filter((id) => present.includes(id));
  const kind = referenceKind(mode.id);
  const references = useReferences(rows.map((row) => row.molecule), kind);
  const order = rows.map((row) => ({ id: row.molecule.id, name: displayName(row.molecule) }));
  const rankedCount = rows.filter((row) => isRankable(row.metric) && rankById.has(row.molecule.id)).length;
  const sharedCount = rankedCount - new Set(rows.map((row) => rankById.get(row.molecule.id)).filter((rank) => rank !== undefined)).size;
  const unranked = rows.length - rankedCount;
  const side = mode.direction === "none";
  const pairRows = selection.map((id) => rows.find((row) => row.molecule.id === id)).filter((row): row is Row => Boolean(row));
  const concept = MODE_CONCEPT[mode.id];

  return (
    <>
      <section className="card rk-summary" data-testid="ranking-summary" aria-label={`${mode.label} results`}>
        <div className="rk-summary-top">
          <div>
            <p className="label">Current comparison</p>
            <h2>{concept ? <LibraryTerm id={concept}>{mode.label}</LibraryTerm> : mode.label}</h2>
          </div>
          <p className="rk-order" data-testid="ranking-order">{orderPhrase(mode.id)}</p>
        </div>
        <p className="rk-description">{mode.description}</p>
        {mode.assumption ? <p className="rk-assumption">{mode.assumption}</p> : null}
        <details className="rk-method">
          <summary>How this order was decided</summary>
          <ul>
            {side ? <li>Molecules are labelled A, B, C in the order you added them. No order is implied.</li> : (
              <>
                <li>The values are {natureCaption(mode.id)}. They come from PocketChem’s structural rules, not from measurements, so small differences should not be read as a strict order.</li>
                <li>{tieRule(mode.id)}</li>
                {unranked > 0 ? <li>{unranked} {unranked === 1 ? "molecule has" : "molecules have"} no value for this comparison and {unranked === 1 ? "is" : "are"} left out of the order rather than given an invented one.</li> : null}
              </>
            )}
          </ul>
        </details>
        {!side ? (
          <p className="rk-counts">
            {rankedCount} of {rows.length} ranked{sharedCount > 0 ? `, ${sharedCount} sharing a rank` : ""}{unranked > 0 ? `, ${unranked} without a value` : ""}
          </p>
        ) : null}
      </section>

      {pairRows.length === 2 ? <PairPanel a={pairRows[0]} b={pairRows[1]} mode={mode} rankById={rankById} onClose={() => setPicked([])} /> : null}

      <section className="rk-list" aria-label={`${mode.label} order`}>
        {rows.map((row) => (
          <ResultCard
            key={row.molecule.id}
            row={row}
            mode={mode}
            rank={rankById.get(row.molecule.id)}
            sharers={rankSharers(row.molecule.id, rankById, order).map((entry) => entry.name)}
            reference={references.byId.get(row.molecule.id)}
            picked={selection.includes(row.molecule.id)}
            canPick={selection.length < 2}
            onPick={(on) => setPicked(on ? [...selection, row.molecule.id] : selection.filter((id) => id !== row.molecule.id))}
          />
        ))}
      </section>

      {references.source ? (
        <p className="rk-source" data-testid="ranking-source">
          Measured values: <a href={references.source.url} target="_blank" rel="noreferrer">{references.source.name} {references.source.version}</a>, {references.source.license.split(" (")[0]}, reproduced by permission of IUPAC. The order above uses the estimates.
        </p>
      ) : null}
    </>
  );
}

