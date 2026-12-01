/* eslint-disable react-refresh/only-export-components -- drawing tables and helpers; Fast Refresh granularity does not matter here. */
/** Original physics diagrams on a 340 × 220 field. Curves are computed from utils/library/visual/drawingMath. */
import { refractionAngleDeg } from "../../../utils/library/diagramMath";
import { equipotentialRadii, fieldLine, superpose, wireFieldDirection, type Charge } from "../../../utils/library/visual/drawingMath";
import type { PhysicsDiagramId } from "../../../utils/library/visual/types";
import { Arrow, Head, path, type XY } from "./svgKit";

const CHARGES: Charge[] = [{ x: 110, y: 110, q: 1 }, { x: 230, y: 110, q: -1 }];
// Start directions around the positive charge; the lines leaving leftward run out of the frame.
const LINES = [0, 40, 80, 120, 160, 200, 240, 280, 320].map((deg) => {
  const a = (deg * Math.PI) / 180;
  return fieldLine(CHARGES, [110 + 13 * Math.cos(a), 110 + 13 * Math.sin(a)], 340, 220);
});

function FieldLines() {
  return (
    <>
      {LINES.map((line, i) => {
        const mid = Math.min(line.length - 2, Math.floor(line.length * 0.45));
        return (
          <g key={i}>
            <path className="v-accent" d={path(line)} />
            <Head className="v-head is-accent" dx={line[mid + 1][0] - line[mid][0]} dy={line[mid + 1][1] - line[mid][1]} x={line[mid + 1][0]} y={line[mid + 1][1]} />
          </g>
        );
      })}
      {CHARGES.map((c) => (
        <g key={c.q}>
          <circle className="v-body" cx={c.x} cy={c.y} r="12" />
          <text className="v-glyph" textAnchor="middle" x={c.x} y={c.y + 6}>{c.q > 0 ? "+" : "−"}</text>
        </g>
      ))}
    </>
  );
}

function Equipotentials() {
  const radii = equipotentialRadii(96, 5);
  return (
    <>
      {radii.map((r) => <circle className="v-warn" cx="130" cy="110" key={r} r={r} />)}
      {[0, 60, 120, 180, 240, 300].map((deg) => {
        const a = (deg * Math.PI) / 180;
        return <Arrow className="v-accent" from={[130 + 10 * Math.cos(a), 110 + 10 * Math.sin(a)]} key={deg} to={[130 + 104 * Math.cos(a), 110 + 104 * Math.sin(a)]} />;
      })}
      <circle className="v-body" cx="130" cy="110" r="9" />
      <text className="v-glyph" textAnchor="middle" x="130" y="115">+</text>
      <text x="250" y="60">equipotential</text>
      <path className="v-leader" d={path([[247, 56], [130 + 96 * 0.87, 110 - 96 * 0.5]])} />
      <text x="258" y="160">field line</text>
      <path className="v-leader" d={path([[255, 156], [130 + 96 * 0.5, 110 + 96 * 0.866]])} />
    </>
  );
}

function WireField() {
  return (
    <>
      {[30, 58, 92].map((r) => (
        <g key={r}>
          <circle className="v-accent" cx="130" cy="110" r={r} />
          {[90, 270].map((deg) => {
            const a = (deg * Math.PI) / 180;
            const [dx, dy] = wireFieldDirection(deg);
            const x = 130 + r * Math.cos(a), y = 110 - r * Math.sin(a);
            return <Head className="v-head is-accent" dx={dx} dy={dy} key={deg} size={9} x={x + dx * 4} y={y + dy * 4} />;
          })}
        </g>
      ))}
      <circle className="v-body" cx="130" cy="110" r="12" />
      <circle className="v-dot" cx="130" cy="110" r="3.5" />
      <text x="238" y="40">B</text>
      <path className="v-leader" d={path([[234, 38], [195, 45]])} />
      <text x="232" y="186">current I out</text>
      <text x="232" y="200">of the page</text>
      <path className="v-leader" d={path([[228, 184], [139, 119]])} />
    </>
  );
}

function Lenz() {
  return (
    <>
      <rect className="v-fill-warn" height="30" width="50" x="26" y="55" />
      <rect className="v-fill-accent" height="30" width="50" x="76" y="55" />
      <text className="v-glyph" textAnchor="middle" x="51" y="76">S</text>
      <text className="v-glyph" textAnchor="middle" x="101" y="76">N</text>
      <Arrow from={[40, 38]} to={[112, 38]} />
      <text x="40" y="28">magnet approaches</text>
      <ellipse className="v-line is-plate" cx="200" cy="70" rx="11" ry="46" />
      <text textAnchor="middle" x="200" y="16">conducting loop</text>
      <Arrow className="v-accent" from={[133, 60]} to={[232, 60]} />
      <text x="238" y="52">B of magnet</text>
      <text x="238" y="68">(increasing)</text>
      <Arrow className="v-warn" from={[232, 90]} to={[133, 90]} />
      <text x="238" y="94">induced B</text>
      <text x="238" y="110">(opposes)</text>
      <path className="v-guide" d="M16 128H324" />
      <text x="24" y="150">Seen from the magnet,</text>
      <text x="24" y="164">the induced current is</text>
      <text x="24" y="178">anticlockwise: that face</text>
      <text x="24" y="192">acts as a north pole.</text>
      <circle className="v-line is-plate" cx="250" cy="172" r="30" />
      <Head dx={-1} dy={0} size={11} x={243} y={142} />
      <Head dx={1} dy={0} size={11} x={257} y={202} />
      <text textAnchor="middle" x="250" y="177">N face</text>
      <text x="290" y="156">I</text>
    </>
  );
}

function Superposition() {
  const wave = (cx: number, cy: number, f: (t: number) => number, className: string) => (
    <path className={className} d={path(Array.from({ length: 81 }, (_, i): XY => [cx + i * 1.6, cy - f((i / 80) * 4 * Math.PI) * 15]))} />
  );
  const column = (cx: number, phase: number, title: string, result: string) => (
    <g>
      <text x={cx} y="18">{title}</text>
      {wave(cx, 48, Math.sin, "v-accent")}
      {wave(cx, 96, (t) => Math.sin(t + phase), "v-warn")}
      <path className="v-guide" d={`M${cx} 126H${cx + 128}`} />
      {wave(cx, 170, (t) => superpose(t, phase), "v-line")}
      <text x={cx} y="214">{result}</text>
    </g>
  );
  return (
    <>
      {column(24, 0, "In phase", "sum: doubled")}
      {column(192, Math.PI, "Half a wave apart", "sum: zero")}
    </>
  );
}

function ReflectRefract() {
  const incidence = 45, refracted = refractionAngleDeg(incidence, 1, 1.5) ?? 0;
  const end = (angle: number, dx: -1 | 1, dy: -1 | 1): XY => {
    const a = (angle * Math.PI) / 180;
    return [170 + dx * 100 * Math.sin(a), 110 + dy * 100 * Math.cos(a)];
  };
  const inward = end(incidence, -1, -1), reflected = end(incidence, 1, -1), through = end(refracted, 1, 1);
  const half = (a: XY, b: XY): XY => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  return (
    <>
      <rect className="v-fill-soft" height="100" width="300" x="20" y="110" />
      <path className="v-line" d="M20 110H320" />
      <path className="v-guide" d="M170 14V206" />
      <path className="v-accent" d={path([inward, [170, 110], reflected])} />
      <path className="v-warn" d={path([[170, 110], through])} />
      <Head className="v-head is-accent" dx={170 - inward[0]} dy={110 - inward[1]} x={half(inward, [170, 110])[0]} y={half(inward, [170, 110])[1]} />
      <Head className="v-head is-accent" dx={reflected[0] - 170} dy={reflected[1] - 110} x={reflected[0]} y={reflected[1]} />
      <Head className="v-head is-warn" dx={through[0] - 170} dy={through[1] - 110} x={through[0]} y={through[1]} />
      <text x="26" y="100">air, n₁ = 1.00</text>
      <text x="26" y="128">glass, n₂ = 1.50</text>
      <text textAnchor="end" x="158" y="46">θ₁ = 45°</text>
      <text x="182" y="46">θᵣ = 45°</text>
      <text textAnchor="end" x="164" y="186">θ₂ ≈ {Math.round(refracted)}°</text>
      <text x="176" y="22">normal</text>
    </>
  );
}

export const PHYSICS_DIAGRAMS: Record<PhysicsDiagramId, { label: string; Draw: () => React.ReactElement }> = {
  "field-lines": { label: "Field lines running from a positive charge to a negative charge", Draw: FieldLines },
  equipotentials: { label: "Circular equipotentials around a positive charge, crossed at right angles by radial field lines", Draw: Equipotentials },
  "wire-field": { label: "Anticlockwise circular magnetic field around a wire carrying current out of the page", Draw: WireField },
  lenz: { label: "A north pole approaching a loop induces a current whose field opposes the increase in flux", Draw: Lenz },
  superposition: { label: "Two waves adding when in phase and cancelling when half a wavelength apart", Draw: Superposition },
  "reflect-refract": { label: "A ray reflecting at 45 degrees and refracting toward the normal into glass", Draw: ReflectRefract },
};
