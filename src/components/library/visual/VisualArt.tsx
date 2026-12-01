/** Chooses the picture of a visual item, small for a tile or full size. Tiles are drawn only when they come near the screen. */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { rotate, vseprGeometry, type Vec3 } from "../../../utils/generalChem/vsepr28";
import { libraryEntry } from "../../../utils/library/registry";
import { SHAPE_VIEW, uprightGeometry } from "../../../utils/library/visual/drawingMath";
import type { VisualDiagramId, VisualItem } from "../../../utils/library/visual/types";
import { useStructureSvg } from "../Illustration";
import { CELL_DIAGRAMS } from "./CellDiagrams";
import { MOLBIO_DIAGRAMS } from "./MolBioDiagrams";
import { PHYSICS_DIAGRAMS } from "./PhysicsDiagrams";
import { ChairTile, StereoDiagram } from "./StereoDiagrams";
import { CircuitSymbol } from "./Symbols";
import { path } from "./svgKit";

const SCENES = { ...PHYSICS_DIAGRAMS, ...CELL_DIAGRAMS, ...MOLBIO_DIAGRAMS };

export function VisualDiagram({ id }: { id: VisualDiagramId }) {
  if (!(id in SCENES)) return <StereoDiagram id={id as Parameters<typeof StereoDiagram>[0]["id"]} />;
  const { label, Draw } = SCENES[id as keyof typeof SCENES];
  return <svg aria-label={label} className="v-svg v-scene" data-diagram={id} role="img" viewBox="0 0 340 220"><Draw /></svg>;
}

/** A still picture of a VSEPR case: ideal directions turned so that nothing hides anything. */
export function ShapeThumbnail({ X, E, center, ligand }: { X: number; E: number; center: string; ligand: string }) {
  const outcome = vseprGeometry(X, E);
  if (!outcome.ok) return null;
  const geometry = uprightGeometry(outcome.value);
  const [azimuth, elevation] = SHAPE_VIEW[`${X}:${E}`];
  const project = (p: Vec3, reach: number) => { const r = rotate(p, azimuth, elevation); return { x: 80 + r[0] * reach, y: 60 - r[1] * reach, z: r[2] }; };
  const atoms = geometry.atoms.map((p) => project(p, 44));
  const lonePairs = geometry.lonePairs.map((p) => ({ p: project(p, 28), tip: project(p, 14) }));
  const parts = [
    ...atoms.map((a, i) => ({ z: a.z, node: <g key={`a${i}`}><path className={a.z < -0.3 ? "v-line is-back" : "v-line"} d={path([[80, 60], [a.x, a.y]])} /><circle className="v-line v-fill-soft" cx={a.x} cy={a.y} r={11 * (1 + a.z * 0.12)} /><text textAnchor="middle" x={a.x} y={a.y + 4}>{ligand}</text></g> })),
    ...lonePairs.map(({ p, tip }, i) => ({ z: p.z, node: <g key={`l${i}`}><ellipse className="v-lobe" cx={(p.x + tip.x) / 2} cy={(p.y + tip.y) / 2} rx={Math.max(7, Math.hypot(p.x - 80, p.y - 60) / 2 + 4)} ry="7" transform={`rotate(${(Math.atan2(p.y - 60, p.x - 80) * 180) / Math.PI} ${(p.x + tip.x) / 2} ${(p.y + tip.y) / 2})`} /></g> })),
    { z: 0, node: <g key="c"><circle className="v-line v-fill-warn" cx="80" cy="60" r="13" /><text textAnchor="middle" x="80" y="64">{center}</text></g> },
  ].sort((a, b) => a.z - b.z);
  return <svg aria-hidden="true" className="v-svg v-shape" viewBox="0 0 160 120">{parts.map((part) => part.node)}</svg>;
}

export function Structure({ smiles, width, height }: { smiles: string; width: number; height: number }) {
  const svg = useStructureSvg(smiles, width, height);
  return <span aria-hidden="true" className="v-structure" dangerouslySetInnerHTML={{ __html: svg ?? "" }} />;
}

/** Mounts its content once it is within reach of the viewport, so a long collection does not draw everything at once. */
function WhenNear({ children }: { children: ReactNode }) {
  const holder = useRef<HTMLSpanElement>(null);
  const [near, setNear] = useState(() => typeof IntersectionObserver === "undefined");
  useEffect(() => {
    if (near || !holder.current) return undefined;
    const observer = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) setNear(true); }, { rootMargin: "300px" });
    observer.observe(holder.current);
    return () => observer.disconnect();
  }, [near]);
  return <span className="v-near" data-drawn={near} ref={holder}>{near ? children : null}</span>;
}

/** The small, decorative picture of a tile: the tile's name and note say what it is. */
function TileArt({ item, large, wide }: { item: VisualItem; large: boolean; wide: boolean }) {
  const { art } = item;
  const [width, height] = wide ? [760, 260] : large ? [340, 220] : [220, 140];
  switch (art.type) {
    case "entry": {
      const molecule = libraryEntry(item.entryId)?.molecule;
      return molecule ? <Structure height={height} smiles={molecule.smiles} width={width} /> : null;
    }
    case "molecules": return <>{art.panels.slice(0, 2).map((p) => <Structure height={110} key={p.label} smiles={p.smiles} width={art.panels.length > 1 ? 110 : 220} />)}</>;
    case "geometry": return <ShapeThumbnail E={art.E} X={art.X} center={art.center} ligand={art.ligand} />;
    case "symbol": return <CircuitSymbol symbol={art.symbol} />;
    case "diagram":
      if (art.diagram === "chair-flip" || art.diagram === "chair-positions") return <ChairTile />;
      return <VisualDiagram id={art.diagram} />;
  }
}

export function Tile({ item, large = false, wide = false }: { item: VisualItem; large?: boolean; wide?: boolean }) {
  // A white ground only behind RDKit drawings, which are drawn for white.
  const paper = item.art.type === "entry" || item.art.type === "molecules";
  return <span aria-hidden="true" className={`v-tile-art${paper ? " is-paper" : ""}`}><WhenNear><TileArt item={item} large={large} wide={wide} /></WhenNear></span>;
}
