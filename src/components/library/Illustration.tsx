/**
 * Library illustrations: structures drawn by the app's local RDKit build, and original diagrams computed from
 * utils/library/diagramMath.ts. No image files and no network. Diagrams carry no molecule actions.
 */
import { useEffect, useState } from "react";
import { michaelisMenten, refractionAngleDeg } from "../../utils/library/diagramMath";
import { drawableLabels } from "../../utils/library/visual/drawingMath";
import type { DiagramId, EntryMolecule } from "../../utils/library/types";
import { getRDKit } from "../../utils/rdkit";
import { MolecularFigure } from "../ui/MolecularFigure";

const cache = new Map<string, string>();

// eslint-disable-next-line react-refresh/only-export-components
export function useStructureSvg(smiles: string, width: number, height: number): string | null | undefined {
  const key = `${width}x${height}:${smiles}`;
  const [done, setDone] = useState<{ key: string; svg: string | null } | null>(null);
  useEffect(() => {
    if (cache.has(key)) return undefined;
    let live = true;
    void getRDKit().then((rdkit) => {
      // Written hydrogens are kept, so an aldehyde shows the H that defines it.
      const mol = rdkit.get_mol(drawableLabels(smiles), JSON.stringify({ removeHs: false }));
      let svg: string | null = null;
      if (mol) {
        try { svg = mol.get_svg_with_highlights(JSON.stringify({ width, height })); } finally { mol.delete(); }
      }
      if (svg) cache.set(key, svg);
      if (live) setDone({ key, svg });
    }).catch(() => { if (live) setDone({ key, svg: null }); });
    return () => { live = false; };
  }, [key, smiles, width, height]);
  // undefined: still drawing. null: it could not be drawn.
  return cache.get(key) ?? (done?.key === key ? done.svg : undefined);
}

/** A small, decorative drawing beside a search result. */
export function StructureThumbnail({ smiles }: { smiles: string }) {
  const svg = useStructureSvg(smiles, 96, 64);
  return <span aria-hidden="true" className="lib-thumb" dangerouslySetInnerHTML={{ __html: svg ?? "" }} />;
}

export function StructureFigure({ molecule, name }: { molecule: EntryMolecule; name: string }) {
  const big = (molecule.smiles.match(/Cl|Br|[BCNOPSFI]|[cnops]/g)?.length ?? 0) > 25;
  const svg = useStructureSvg(molecule.smiles, big ? 760 : 340, big ? 360 : 220);
  const generic = molecule.kind === "generic";
  const title = generic ? `Generic structure of ${name.toLowerCase()}` : `Structure of ${molecule.exampleName ?? name}`;
  return (
    <figure className={big ? "lib-figure is-big" : "lib-figure"} data-testid="library-structure" data-kind={molecule.kind}>
      <div className="lib-structure">
        {/* An R group is not a molecule, so a generic drawing can be enlarged but not copied or sent. */}
        {svg ? <MolecularFigure source={generic ? null : { smiles: molecule.smiles }} svg={svg} title={title} />
          : <p role="status">{svg === null ? "The structure could not be drawn." : "Drawing structure…"}</p>}
      </div>
      {molecule.caption ? <figcaption>{molecule.caption}</figcaption> : null}
    </figure>
  );
}

const path = (points: Array<[number, number]>) => points.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");

function EnergyProfile() {
  // Two smooth barriers between the same reactant and product levels: the catalysed one is lower.
  const level = (t: number, barrier: number) => 120 + 30 * (3 * t * t - 2 * t * t * t) - barrier * Math.exp(-((t - 0.5) ** 2) / 0.02);
  const curve = (barrier: number) => path(Array.from({ length: 61 }, (_, i) => [40 + i * 4.5, level(i / 60, barrier)]));
  return (
    <>
      <path className="lib-axis" d="M32 14V176H318" />
      <path className="lib-curve" d={curve(95)} />
      <path className="lib-curve is-alt" d={curve(55)} />
      <text x="36" y="12">Energy</text>
      <text textAnchor="end" x="318" y="192">Reaction progress</text>
      <text textAnchor="middle" x="175" y="26">without catalyst</text>
      <text textAnchor="middle" x="175" y="134">with catalyst</text>
      <text x="40" y="112">reactants</text>
      <text textAnchor="end" x="312" y="168">products</text>
    </>
  );
}

function MichaelisMentenCurve() {
  const km = 1, vmax = 1, sMax = 8;
  const x = (s: number) => 40 + (s / sMax) * 270;
  const y = (v: number) => 170 - (v / vmax) * 145;
  return (
    <>
      <path className="lib-axis" d="M40 14V170H318" />
      <path className="lib-guide" d={`M40 ${y(vmax)}H310 M40 ${y(vmax / 2)}H${x(km)}V170`} />
      <path className="lib-curve" d={path(Array.from({ length: 81 }, (_, i) => { const s = (i / 80) * sMax; return [x(s), y(michaelisMenten(s, km, vmax))]; }))} />
      <text x="44" y="12">Initial rate v</text>
      <text textAnchor="end" x="310" y={y(vmax) - 4}>Vmax</text>
      <text x={x(km) + 8} y={y(vmax / 2) + 12}>Vmax/2</text>
      <text textAnchor="middle" x={x(km)} y="184">Km</text>
      <text textAnchor="end" x="318" y="192">[S]</text>
    </>
  );
}

function Refraction() {
  const incidence = 45, n1 = 1, n2 = 1.5;
  const refracted = refractionAngleDeg(incidence, n1, n2) ?? 0;
  const end = (angle: number, direction: -1 | 1): [number, number] => {
    const rad = (angle * Math.PI) / 180;
    return [170 + direction * 90 * Math.sin(rad), 100 + direction * 90 * Math.cos(rad)];
  };
  return (
    <>
      <rect className="lib-medium" height="92" width="300" x="20" y="100" />
      <path className="lib-axis" d="M20 100H320" />
      <path className="lib-guide" d="M170 12V188" />
      <path className="lib-curve" d={path([end(incidence, -1), [170, 100]])} />
      <path className="lib-curve is-alt" d={path([[170, 100], end(refracted, 1)])} />
      <text x="26" y="90">n₁ = 1.00</text>
      <text x="26" y="118">n₂ = 1.50</text>
      <text x="178" y="62">θ₁ = 45°</text>
      <text textAnchor="end" x="162" y="160">θ₂ ≈ {Math.round(refracted)}°</text>
      <text x="174" y="20">normal</text>
    </>
  );
}

function Capacitor() {
  return (
    <>
      <path className="lib-curve" d="M70 60H270" />
      <path className="lib-curve is-alt" d="M70 140H270" />
      {[100, 135, 170, 205, 240].map((x) => <path className="lib-guide is-arrow" d={`M${x} 66V132m-4 -8l4 8l4 -8`} key={x} />)}
      <text x="278" y="64">+Q</text>
      <text x="278" y="144">−Q</text>
      <text x="248" y="104">E</text>
      <text textAnchor="middle" x="170" y="46">plate area A</text>
      <path className="lib-axis" d="M52 60V140M46 60h12M46 140h12" />
      <text textAnchor="end" x="42" y="104">d</text>
    </>
  );
}

const DIAGRAMS: Record<DiagramId, { label: string; caption: string; draw: () => React.ReactElement }> = {
  "energy-profile": { label: "Energy profile of a reaction with and without a catalyst", caption: "A catalyst lowers the barrier; reactant and product energies are unchanged. Schematic.", draw: EnergyProfile },
  "michaelis-menten": { label: "Michaelis–Menten curve of initial rate against substrate concentration", caption: "Computed from v = Vmax[S] / (Km + [S]). At [S] = Km the rate is half of Vmax.", draw: MichaelisMentenCurve },
  refraction: { label: "A ray bending toward the normal as it enters glass from air", caption: "Computed from Snell's law. The reflected ray is not shown.", draw: Refraction },
  capacitor: { label: "Parallel-plate capacitor with a uniform field between the plates", caption: "Ideal parallel plates; edge fields are ignored.", draw: Capacitor },
};

export function Diagram({ id }: { id: DiagramId }) {
  const { label, caption, draw: Draw } = DIAGRAMS[id];
  return (
    <figure className="lib-figure" data-testid="library-diagram">
      <svg aria-label={label} className="lib-diagram" role="img" viewBox="0 0 340 200"><Draw /></svg>
      <figcaption>{caption}</figcaption>
    </figure>
  );
}
