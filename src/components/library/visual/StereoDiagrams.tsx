/**
 * Projection and conformation drawings. Newman and Fischer data come from utils/library/visual/drawingMath; the chairs
 * are the Conformations tool's own model and drawing, so they cannot disagree with it.
 */
import { useEffect, useState } from "react";
import "../../../styles/conformations.css";
import { buildChairModel, buildConformer, findChairCandidates } from "../../../utils/conformations/chair";
import { buildConformationGraph, type ConformationGraph, type RdKitLike } from "../../../utils/conformations/graph";
import { D_GLYCERALDEHYDE, haworthGlucose, NEWMAN_BUTANE, NEWMAN_ETHANE, type Newman } from "../../../utils/library/visual/drawingMath";
import type { StereoDiagramId } from "../../../utils/library/visual/types";
import { getRDKit } from "../../../utils/rdkit";
import { ChairDrawing } from "../../conformations/views";
import { Arrow, path, type XY } from "./svgKit";

// ---- Fischer ----------------------------------------------------------------------------------------------------------

function Fischer() {
  const g = D_GLYCERALDEHYDE;
  /** A solid wedge from the centre toward the viewer. */
  const wedge = (x: number, y: number, tx: number) => <path className="v-solid" d={path([[x, y], [tx, y - 7], [tx, y + 7]]) + "Z"} />;
  const hash = (x: number, y0: number, y1: number) => Array.from({ length: 6 }, (_, i) => {
    const y = y0 + ((y1 - y0) * (i + 1)) / 6.5, half = 1.5 + i * 0.9;
    return <path className="v-line" d={`M${x - half} ${y}H${x + half}`} key={`${y0}/${i}`} />;
  });
  return (
    <svg aria-label={`Fischer projection of D-glyceraldehyde: ${g.top} at the top, ${g.bottom} at the bottom, ${g.right} on the right, ${g.left} on the left, with the same centre drawn with wedges and dashes`} className="v-svg" role="img" viewBox="0 0 340 220">
      <text x="30" y="20">Fischer</text>
      <path className="v-line" d="M80 58V162 M40 110H120" />
      <text className="v-glyph" textAnchor="middle" x="80" y="50">{g.top}</text>
      <text className="v-glyph" textAnchor="middle" x="80" y="182">{g.bottom}</text>
      <text className="v-glyph" textAnchor="end" x="36" y="116">{g.left}</text>
      <text className="v-glyph" x="124" y="116">{g.right}</text>
      <text x="204" y="20">means</text>
      {wedge(254, 110, 218)}{wedge(254, 110, 290)}
      {hash(254, 110, 62)}{hash(254, 110, 158)}
      <text className="v-glyph" textAnchor="middle" x="254" y="50">{g.top}</text>
      <text className="v-glyph" textAnchor="middle" x="254" y="182">{g.bottom}</text>
      <text className="v-glyph" textAnchor="end" x="214" y="116">{g.left}</text>
      <text className="v-glyph" x="294" y="116">{g.right}</text>
      <text textAnchor="middle" x="170" y="210">horizontal: toward you · vertical: away</text>
    </svg>
  );
}

// ---- Haworth ----------------------------------------------------------------------------------------------------------

/** Ring atom positions: O right rear, then C1–C5 clockwise seen from above. */
// C3 and C5 are offset sideways so that an up substituent on C3 never meets the H below C5.
const RING: Record<string, XY> = { O: [116, 74], "1": [146, 104], "2": [114, 134], "3": [76, 134], "4": [30, 104], "5": [52, 74] };

function Haworth({ anomer }: { anomer: "alpha" | "beta" }) {
  const order = ["O", "1", "2", "3", "4", "5"];
  return (
    <svg aria-label={`Haworth projection of ${anomer === "alpha" ? "α" : "β"}-D-glucopyranose`} className="v-svg v-haworth" role="img" viewBox="0 0 170 216">
      {haworthGlucose(anomer).map(({ carbon, group, face }) => {
        const [x, y] = RING[String(carbon)];
        const end = face === "up" ? y - 34 : y + 34;
        const other = face === "up" ? y + 20 : y - 20;
        return (
          <g key={carbon}>
            <path className="v-line" d={`M${x} ${y}V${end}`} />
            <path className="v-thin" d={`M${x} ${y}V${other}`} />
            <text className="v-glyph" textAnchor="middle" x={x} y={face === "up" ? end - 5 : end + 15}>{group}</text>
            <text textAnchor="middle" x={x} y={face === "up" ? other + 12 : other - 4}>H</text>
          </g>
        );
      })}
      <path className="v-line" d={path(order.map((k) => RING[k])) + "Z"} />
      <path className="v-line is-front" d={path([RING["1"], RING["2"], RING["3"], RING["4"]])} />
      <circle className="v-paper" cx={RING.O[0]} cy={RING.O[1]} r="9" />
      <text className="v-glyph" textAnchor="middle" x={RING.O[0]} y={RING.O[1] + 5}>O</text>
      <text textAnchor="middle" x="85" y="212">{anomer === "alpha" ? "α anomer" : "β anomer"}</text>
    </svg>
  );
}

// ---- Newman -----------------------------------------------------------------------------------------------------------

const at = (angle: number, radius: number): XY => {
  const a = (angle * Math.PI) / 180;
  return [90 + radius * Math.sin(a), 90 - radius * Math.cos(a)];
};

function NewmanView({ conformation }: { conformation: Newman }) {
  const offset = conformation.dihedral === 0 ? 14 : 0; // eclipsed bonds are drawn slightly apart so both are visible
  return (
    <svg aria-label={`${conformation.label} Newman projection, reference dihedral ${conformation.dihedral} degrees`} className="v-svg v-newman" role="img" viewBox="0 0 180 200">
      {conformation.rear.map(([angle, group], i) => (
        <g key={`r${i}`}>
          <path className="v-line" d={path([at(angle + offset, 34), at(angle + offset, 56)])} />
          <text className="v-glyph v-rear" textAnchor="middle" x={at(angle + offset, 70)[0]} y={at(angle + offset, 70)[1] + 5}>{group}</text>
        </g>
      ))}
      <circle className="v-line v-paper" cx="90" cy="90" r="34" />
      {conformation.front.map(([angle, group], i) => (
        <g key={`f${i}`}>
          <path className="v-accent is-thick" d={path([[90, 90], at(angle - offset / 2, 56)])} />
          <text className="v-glyph v-front" textAnchor="middle" x={at(angle - offset / 2, 70)[0]} y={at(angle - offset / 2, 70)[1] + 5}>{group}</text>
        </g>
      ))}
      <circle className="v-dot" cx="90" cy="90" r="4" />
      <text textAnchor="middle" x="90" y="194">{conformation.label}, {conformation.dihedral}°</text>
    </svg>
  );
}

// ---- chairs -----------------------------------------------------------------------------------------------------------

function useChairs(smiles: string) {
  const [data, setData] = useState<{ graph: ConformationGraph; model: ReturnType<typeof buildChairModel> } | null | undefined>(undefined);
  useEffect(() => {
    let live = true;
    void getRDKit().then((module) => {
      const rdkit = module as unknown as RdKitLike;
      const built = buildConformationGraph(rdkit, smiles);
      if (!built.ok) { if (live) setData(null); return; }
      const ring = findChairCandidates(built.graph).find((c) => c.eligible);
      if (live) setData(ring ? { graph: built.graph, model: buildChairModel(rdkit, built.graph, ring.ring) } : null);
    }).catch(() => { if (live) setData(null); });
    return () => { live = false; };
  }, [smiles]);
  return data;
}

function Chairs({ smiles, positionsOnly }: { smiles: string; positionsOnly: boolean }) {
  const data = useChairs(smiles);
  if (!data) return <p className="v-wait" role="status">{data === null ? "The chair could not be drawn." : "Drawing chair…"}</p>;
  const conformers = (positionsOnly ? [false] : [false, true]).map((flipped) => buildConformer(data.model, flipped));
  return (
    <div className="v-panels">
      {conformers.map((conformer) => {
        const methyl = conformer.substituents.find((s) => !s.slot.isHydrogen);
        return (
          <figure className="v-chair" key={conformer.label}>
            <ChairDrawing conformer={conformer} graph={data.graph} hideLabels={false} model={data.model} showDiaxial={false} showHydrogens={positionsOnly} showIndices={false} />
            <figcaption>{methyl ? `Methyl ${methyl.orientation}, ${methyl.slot.face}` : "Cyclohexane: axial and equatorial C–H"}</figcaption>
          </figure>
        );
      })}
    </div>
  );
}

export function StereoDiagram({ id }: { id: StereoDiagramId }) {
  switch (id) {
    case "fischer": return <Fischer />;
    case "haworth": return <div className="v-panels"><Haworth anomer="alpha" /><Haworth anomer="beta" /></div>;
    case "newman-ethane": return <div className="v-panels">{NEWMAN_ETHANE.map((c) => <NewmanView conformation={c} key={c.label} />)}</div>;
    case "newman-butane": return <div className="v-panels">{NEWMAN_BUTANE.map((c) => <NewmanView conformation={c} key={c.label} />)}</div>;
    case "chair-flip": return <Chairs positionsOnly={false} smiles="CC1CCCCC1" />;
    case "chair-positions": return <Chairs positionsOnly smiles="C1CCCCC1" />;
  }
}

/** Arrow kept exported for the tile of a chair, which would be too busy drawn in full. */
export function ChairTile() {
  const chair = (y: number) => path([[24, y], [52, y - 16], [92, y - 8], [136, y + 12], [108, y + 28], [68, y + 20]]) + "Z";
  return (
    <svg aria-hidden="true" className="v-svg" viewBox="0 0 160 100">
      <path className="v-line is-front" d={chair(44)} />
      <Arrow from={[52, 20]} to={[52, 4]} />
      <Arrow from={[108, 72]} to={[108, 94]} />
    </svg>
  );
}
