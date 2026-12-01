/**
 * The full picture of a visual item. On an entry's own page (`onEntry`) the entry already shows its name and structure,
 * so only what the picture adds is shown there.
 */
import { useState } from "react";
import { SUBJECT_TOOLS } from "../../../navigation/subjects";
import { useNavigation } from "../../../navigation/NavigationContext";
import "../../../styles/physics.css";
import { vseprGeometry } from "../../../utils/generalChem/vsepr28";
import { libraryEntry, SUBJECT_LABEL } from "../../../utils/library/registry";
import { libraryHash, visualHash } from "../../../utils/library/route";
import { isPrimary } from "../../../utils/library/visual";
import { SHAPE_VIEW, uprightGeometry } from "../../../utils/library/visual/drawingMath";
import type { VisualCollection, VisualItem } from "../../../utils/library/visual/types";
import { GeometryDiagram, type GeometryView } from "../../generalChem/BondingDiagrams28";
import { StructureFigure } from "../Illustration";
import { PropertiesButton } from "../PropertiesButton";
import { VisualDiagram } from "./VisualArt";
import { CircuitSymbol } from "./Symbols";

function Shape({ X, E, center, ligand, name }: { X: number; E: number; center: string; ligand: string; name: string }) {
  const [azimuth, elevation] = SHAPE_VIEW[`${X}:${E}`];
  const [view, setView] = useState<GeometryView>({ azimuth, elevation, showLonePairs: true, showDomains: true, showAngles: false, showDipoles: false });
  const outcome = vseprGeometry(X, E);
  if (!outcome.ok) return null;
  return (
    <div className="v-geometry">
      <GeometryDiagram bonds={null} center={center} description={`${name}. Drag to rotate.`} geo={uprightGeometry(outcome.value)} ligands={Array.from({ length: X }, () => ligand)} net={null} onRotate={(a, e) => setView((v) => ({ ...v, azimuth: a, elevation: e }))} view={view} />
      <div className="lib-actions">
        <button className="secondary-button" onClick={() => setView((v) => ({ ...v, azimuth: v.azimuth + 30 > 180 ? v.azimuth - 330 : v.azimuth + 30 }))} type="button">Turn 30°</button>
        <button aria-pressed={view.showAngles} className="secondary-button" onClick={() => setView((v) => ({ ...v, showAngles: !v.showAngles }))} type="button">Angle labels</button>
      </div>
    </div>
  );
}

/** Real molecules of a comparison or projection, each enlargeable, copyable and openable in Properties. */
function Molecules({ panels }: { panels: Array<{ label: string; smiles: string }> }) {
  return (
    <div className="v-molecules">
      {panels.map((p) => (
        <div key={p.label}>
          <h4>{p.label}</h4>
          <StructureFigure molecule={{ smiles: p.smiles, kind: "concrete" }} name={p.label} />
          <PropertiesButton label={p.label} smiles={p.smiles} testId="visual-open-properties">Open in Properties</PropertiesButton>
        </div>
      ))}
    </div>
  );
}

function Art({ item, onEntry }: { item: VisualItem; onEntry: boolean }) {
  const { art } = item;
  const entry = libraryEntry(item.entryId);
  switch (art.type) {
    case "entry": {
      const molecule = entry?.molecule;
      if (!molecule) return null;
      const example = molecule.kind === "generic" && molecule.exampleSmiles ? { label: molecule.exampleName ?? "Example", smiles: molecule.exampleSmiles } : null;
      return (
        <>
          {onEntry ? null : <StructureFigure molecule={molecule} name={item.name} />}
          {example ? <><h3>Example compound</h3><Molecules panels={[example]} /></> : null}
          {!onEntry && molecule.kind !== "generic" ? <div className="lib-actions"><PropertiesButton label={item.name} smiles={molecule.smiles} testId="visual-open-properties" /></div> : null}
        </>
      );
    }
    case "molecules": return <Molecules panels={art.panels} />;
    case "geometry": return <Shape E={art.E} X={art.X} center={art.center} key={item.id} ligand={art.ligand} name={item.name} />;
    case "symbol": return <figure className="v-figure is-symbol"><CircuitSymbol symbol={art.symbol} /></figure>;
    case "diagram": return (
      <>
        <figure className="v-figure" data-testid="visual-figure"><VisualDiagram id={art.diagram} /></figure>
        {art.panels ? <Molecules panels={art.panels} /> : null}
      </>
    );
  }
}

export function VisualDetail({ collection, item, onEntry = false }: { collection: VisualCollection; item: VisualItem; onEntry?: boolean }) {
  const navigation = useNavigation();
  const entry = libraryEntry(item.entryId);
  const tool = item.tool ? SUBJECT_TOOLS[item.tool.subject].find((t) => t.id === item.tool?.toolId) : undefined;
  // The entry page already lists its own tools; do not repeat one.
  const showTool = tool && !(onEntry && entry?.destinations?.some((d) => d.toolId === tool.id));

  return (
    <div className="v-detail" data-testid="visual-detail" data-item-id={item.id}>
      <Art item={item} onEntry={onEntry} />
      {item.facts ? (
        <dl className="v-facts">
          {item.facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
        </dl>
      ) : null}
      {item.remarks?.map((remark) => <p key={remark}>{remark}</p>)}
      <div className="lib-actions">
        {!isPrimary(item) && entry ? <a className="secondary-button v-link" data-testid="visual-entry" href={libraryHash({ entryId: entry.id })}>Library entry: {entry.name}</a> : null}
        {showTool && item.tool ? <button className="secondary-button" data-testid="visual-tool" onClick={() => navigation.openDestination(item.tool!)} type="button">{tool.label} ({SUBJECT_LABEL[item.tool.subject]})</button> : null}
        {onEntry ? <a className="secondary-button v-link" data-testid="visual-collection-link" href={visualHash(collection.id)}>All {collection.label.toLowerCase()}</a> : null}
      </div>
      <details className="lib-sources">
        <summary>About this drawing</summary>
        <p>{collection.about}</p>
        {collection.sources.length ? (
          <ul>{collection.sources.map((s) => <li key={s.ref + s.covers}>{s.covers}: {s.title}. <a href={s.ref} rel="noreferrer" target="_blank">{s.ref}</a> ({s.licence}).</li>)}</ul>
        ) : <p>An original drawing. It has not been checked against an external source.</p>}
      </details>
    </div>
  );
}
