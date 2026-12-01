/** Circuit symbols (ANSI/IEEE style), drawn with leads on a 160 × 90 field. */
import type { SymbolId } from "../../../utils/library/visual/types";
import { Arrow, Head, path, type XY } from "./svgKit";

const MID = 45;
const lead = (a: number, b: number) => <path className="v-line" d={`M${a} ${MID}H${b}`} />;

const zigzag = path([[48, MID], ...Array.from({ length: 6 }, (_, i): XY => [48 + (i + 0.5) * (64 / 6), MID + (i % 2 ? 11 : -11)]), [112, MID]]);
/** Four half-circle turns from x to x + 4·2r. */
const coil = (x: number, y: number, r: number) => `M${x} ${y}${` a${r} ${r} 0 0 1 ${2 * r} 0`.repeat(4)}`;
const verticalCoil = (x: number, y: number, r: number, sweep: 0 | 1) => `M${x} ${y}${` a${r} ${r} 0 0 ${sweep} 0 ${2 * r}`.repeat(4)}`;

const meter = (letter: string) => (
  <>
    {lead(12, 62)}{lead(98, 148)}
    <circle className="v-line" cx="80" cy={MID} r="18" />
    <text className="v-glyph" textAnchor="middle" x="80" y={MID + 6}>{letter}</text>
  </>
);

const diode = (
  <>
    {lead(12, 66)}{lead(94, 148)}
    <path className="v-line" d={`M66 ${MID - 14}L94 ${MID}L66 ${MID + 14}Z`} />
    <path className="v-line" d={`M94 ${MID - 14}V${MID + 14}`} />
  </>
);

const SYMBOLS: Record<SymbolId, { label: string; body: React.ReactNode }> = {
  resistor: { label: "Resistor: a zigzag between two leads", body: <>{lead(12, 48)}<path className="v-line" d={zigzag} />{lead(112, 148)}</> },
  "variable-resistor": { label: "Variable resistor: a zigzag crossed by a diagonal arrow", body: <>{lead(12, 48)}<path className="v-line" d={zigzag} />{lead(112, 148)}<Arrow from={[56, 70]} to={[106, 18]} /></> },
  capacitor: { label: "Capacitor: two parallel plates", body: <>{lead(12, 73)}<path className="v-line is-plate" d={`M73 ${MID - 18}V${MID + 18} M87 ${MID - 18}V${MID + 18}`} />{lead(87, 148)}</> },
  inductor: { label: "Inductor: a coil of four turns", body: <>{lead(12, 48)}<path className="v-line" d={coil(48, MID, 8)} />{lead(112, 148)}</> },
  battery: {
    label: "Battery: two cells, each a long positive plate and a short negative plate",
    body: <>{lead(12, 64)}<path className="v-line" d={`M64 ${MID - 18}V${MID + 18} M82 ${MID - 18}V${MID + 18}`} /><path className="v-line is-plate" d={`M73 ${MID - 9}V${MID + 9} M91 ${MID - 9}V${MID + 9}`} /><path className="v-guide" d={`M73 ${MID}H82`} />{lead(91, 148)}<text className="v-glyph" x="50" y={MID - 12}>+</text><text className="v-glyph" x="98" y={MID - 12}>−</text></>,
  },
  "voltage-source": { label: "DC voltage source: a circle marked plus and minus", body: <>{lead(12, 62)}{lead(98, 148)}<circle className="v-line" cx="80" cy={MID} r="18" /><text className="v-glyph" textAnchor="middle" x="71" y={MID + 6}>+</text><text className="v-glyph" textAnchor="middle" x="90" y={MID + 6}>−</text></> },
  "current-source": { label: "Current source: a circle containing an arrow", body: <>{lead(12, 62)}{lead(98, 148)}<circle className="v-line" cx="80" cy={MID} r="18" /><Arrow from={[68, MID]} to={[93, MID]} /></> },
  ground: { label: "Ground: three horizontal lines that shorten downwards", body: <><path className="v-line" d="M80 16V48" /><path className="v-line" d="M60 48H100 M68 58H92 M75 68H85" /></> },
  switch: { label: "Open switch: a lever lifted away from its contact", body: <>{lead(12, 58)}{lead(102, 148)}<circle className="v-dot" cx="58" cy={MID} r="3.5" /><circle className="v-dot" cx="102" cy={MID} r="3.5" /><path className="v-line" d={`M58 ${MID}L97 ${MID - 22}`} /></> },
  ammeter: { label: "Ammeter: a circle marked A", body: meter("A") },
  voltmeter: { label: "Voltmeter: a circle marked V", body: meter("V") },
  diode: { label: "Diode: a triangle pointing at a bar; current flows from anode to cathode", body: <>{diode}<text x="40" y="78">anode</text><text x="92" y="78">cathode</text></> },
  led: { label: "Light-emitting diode: a diode with two arrows pointing away", body: <>{diode}<path className="v-line" d="M78 26L90 12 M90 31L102 17" /><Head dx={12} dy={-14} x={92} y={10} /><Head dx={12} dy={-14} x={104} y={15} /></> },
  transformer: {
    label: "Iron-cored transformer: two coils side by side with a core between them",
    body: <>
      <path className="v-line" d="M20 13H54 M54 77H20 M140 13H106 M106 77H140" />
      <path className="v-line" d={verticalCoil(54, 13, 8, 1)} /><path className="v-line" d={verticalCoil(106, 13, 8, 0)} />
      <path className="v-line" d="M75 13V77 M85 13V77" />
      <text x="16" y="49">Np</text><text x="132" y="49">Ns</text>
    </>,
  },
};

export function CircuitSymbol({ symbol }: { symbol: SymbolId }) {
  const { label, body } = SYMBOLS[symbol];
  return <svg aria-label={label} className="v-svg v-symbol" role="img" viewBox="0 0 160 90">{body}</svg>;
}
