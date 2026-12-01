/* eslint-disable react-refresh/only-export-components -- drawing tables and helpers; Fast Refresh granularity does not matter here. */
/** Original schematic cell structures on a 340 × 220 field. Labels sit outside the drawing, joined by leader lines. */
import type { CellDiagramId } from "../../../utils/library/visual/types";
import { Arrow, Label, path, type XY } from "./svgKit";

const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const polar = (cx: number, cy: number, rx: number, ry: number, deg: number): XY => {
  const a = (deg * Math.PI) / 180;
  return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)];
};
const dots = (points: XY[], r = 2.6, className = "v-dot") => points.map(([x, y], i) => <circle className={className} cx={x} cy={y} key={i} r={r} />);

function Membrane() {
  const lipid = (x: number, headY: number, dir: 1 | -1) => (
    <g key={`${x}/${headY}`}>
      <path className="v-thin" d={`M${x - 3} ${headY}v${dir * 28} M${x + 3} ${headY}v${dir * 28}`} />
      <circle className="v-line v-fill-accent" cx={x} cy={headY} r="6" />
    </g>
  );
  const xs = range(15).map((i) => 20 + i * 14).filter((x) => x < 100 || x > 146);
  return (
    <>
      {xs.map((x) => lipid(x, 80, 1))}
      {xs.map((x) => lipid(x, 144, -1))}
      <rect className="v-fill-warn" height="86" rx="14" width="36" x="105" y="69" />
      <path className="v-line" d="M122 69v-12 m0 0l-9 -10 m9 10l9 -10" />
      {dots([[122, 57], [113, 47], [131, 47]], 4, "v-fill-soft")}
      <text x="148" y="40">carbohydrate chain</text>
      <path className="v-leader" d="M145 40L132 47" />
      <text x="16" y="24">outside the cell</text>
      <text x="16" y="208">cytosol</text>
      <Label to={[220, 82]} x={242} y={52}>hydrophilic head</Label>
      <Label to={[224, 112]} x={242} y={116}>fatty-acid tails</Label>
      <Label to={[130, 152]} x={150} y={190}>membrane protein</Label>
    </>
  );
}

function Envelope({ nucleolus }: { nucleolus: boolean }) {
  const pores = [20, 100, 165, 250, 320];
  const arcs = (rx: number, ry: number) => pores.map((deg, i) => {
    const next = pores[(i + 1) % pores.length] + (i === pores.length - 1 ? 360 : 0);
    return <path className="v-line" d={path(range(25).map((k) => polar(130, 112, rx, ry, deg + 8 + (k / 24) * (next - deg - 16))))} key={`${rx}/${deg}`} />;
  });
  return (
    <>
      {arcs(100, 88)}
      {arcs(92, 80)}
      <circle className={nucleolus ? "v-fill-warn" : "v-fill-soft"} cx="145" cy="100" r={nucleolus ? 32 : 24} />
      <path className="v-thin" d="M60 90q14 -22 30 -6t26 -10 M64 130q18 18 36 2t40 14 M90 158q20 -14 38 0t34 -10 M168 140q14 -8 24 6" />
    </>
  );
}

function Nucleus() {
  return (
    <>
      <Envelope nucleolus={false} />
      <Label to={polar(130, 112, 96, 84, 325)} x={242} y={52}>double membrane</Label>
      <Label to={polar(130, 112, 96, 84, 20)} x={242} y={150}>nuclear pore</Label>
      <Label to={[165, 100]} x={242} y={96}>nucleolus</Label>
      <Label to={[140, 168]} x={226} y={200}>chromatin</Label>
    </>
  );
}

function Nucleolus() {
  return (
    <>
      <Envelope nucleolus />
      {dots([[134, 92], [150, 108], [158, 90], [140, 112], [128, 104]], 4, "v-fill-accent")}
      <Label to={[168, 80]} x={240} y={44}>nucleolus</Label>
      <text x="240" y="58">(no membrane)</text>
      <Label to={[158, 108]} x={240} y={118}>rRNA and subunits</Label>
      <text x="240" y="132">being assembled</text>
      <Label to={polar(130, 112, 96, 84, 48)} x={240} y={196}>nuclear envelope</Label>
    </>
  );
}

function Mitochondrion() {
  // The inner membrane folds inward to form the cristae.
  const inner = "M46 110C46 76 70 64 92 64L96 64V122a6 6 0 0 0 12 0V64H128V122a6 6 0 0 0 12 0V64H160V122a6 6 0 0 0 12 0V64H190C214 66 228 84 228 110C228 138 212 156 188 156H178V100a6 6 0 0 0 -12 0V156H146V100a6 6 0 0 0 -12 0V156H114V100a6 6 0 0 0 -12 0V156H88C64 154 46 140 46 110Z";
  return (
    <>
      <rect className="v-line v-fill-soft" height="110" rx="55" width="204" x="35" y="55" />
      <path className="v-line v-fill-alt" d={inner} />
      <circle className="v-thin" cx="66" cy="112" r="9" />
      {dots([[72, 92], [64, 134], [206, 96], [212, 124]])}
      <Label to={[214, 62]} x={244} y={36}>outer membrane</Label>
      <Label to={[178, 80]} x={250} y={70}>crista</Label>
      <Label to={[224, 122]} x={246} y={138}>inner membrane</Label>
      <Label to={[228, 152]} x={214} y={192}>intermembrane space</Label>
      <Label to={[66, 112]} x={20} y={30}>mitochondrial DNA</Label>
      <Label to={[72, 134]} x={40} y={200}>matrix with ribosomes</Label>
    </>
  );
}

function Chloroplast() {
  const granum = (x: number, y: number, n: number) => range(n).map((i) => <rect className="v-line v-fill-accent" height="9" key={`${x}/${i}`} rx="4.5" width="36" x={x} y={y + i * 11} />);
  return (
    <>
      <ellipse className="v-line v-fill-soft" cx="132" cy="112" rx="108" ry="68" />
      <ellipse className="v-line" cx="132" cy="112" rx="100" ry="60" />
      {granum(56, 90, 4)}
      {granum(114, 74, 5)}
      {granum(172, 96, 3)}
      <path className="v-line" d="M92 105L114 100 M150 100L172 105 M92 122L114 124" />
      <circle className="v-thin" cx="136" cy="148" r="9" />
      <Label to={[222, 72]} x={250} y={44}>outer membrane</Label>
      <Label to={[228, 96]} x={250} y={84}>inner membrane</Label>
      <Label to={[208, 110]} x={254} y={128}>granum</Label>
      <Label to={[162, 103]} x={116} y={28}>thylakoid link</Label>
      <Label to={[186, 150]} x={250} y={170}>stroma</Label>
      <Label to={[136, 150]} x={70} y={204}>chloroplast DNA</Label>
    </>
  );
}

function Ribosome() {
  return (
    <>
      <path className="v-line v-fill-accent" d="M62 112C58 66 92 34 130 36C170 38 204 66 200 112Q132 128 62 112Z" />
      <path className="v-line v-fill-warn" d="M70 130Q132 118 192 130C196 156 168 174 132 174C96 174 68 156 70 130Z" />
      <path className="v-line" d="M24 122H252" />
      <Label to={[168, 62]} x={236} y={50}>large subunit</Label>
      <text x="236" y="64">(60S; bacteria 50S)</text>
      <Label to={[180, 154]} x={236} y={162}>small subunit</Label>
      <text x="236" y="176">(40S; bacteria 30S)</text>
      <Label to={[244, 122]} x={266} y={114}>mRNA</Label>
      <text x="62" y="206">80S eukaryotic, 70S bacterial</text>
    </>
  );
}

function RoughEr() {
  const sheets = [52, 100, 148];
  return (
    <>
      {sheets.map((y) => (
        <g key={y}>
          <path className="v-line v-fill-soft" d={`M36 ${y}Q80 ${y - 14} 130 ${y}T224 ${y}q14 10 0 20Q180 ${y + 8} 130 ${y + 20}T36 ${y + 20}q-14 -10 0 -20Z`} />
          {range(9).map((i) => {
            const x = 48 + i * 20, wave = -7 * Math.sin(((x - 36) / 94) * Math.PI);
            return <circle className="v-dot" cx={x} cy={y + wave - 4} key={i} r="4" />;
          })}
        </g>
      ))}
      <Label to={[188, 44]} x={246} y={34}>ribosomes on the</Label>
      <text x="246" y="48">cytosolic face</text>
      <Label to={[214, 110]} x={252} y={108}>lumen</Label>
      <Label to={[210, 166]} x={248} y={170}>membrane sac</Label>
      <text x="36" y="206">continuous with the nuclear envelope</text>
    </>
  );
}

function SmoothEr() {
  const tubes = "M30 70C70 40 100 100 140 70S200 50 226 82 M44 150C80 180 110 110 150 140S196 176 228 146 M84 74C74 110 112 118 100 146 M164 66C186 96 150 118 168 148";
  return (
    <>
      <path className="v-tube" d={tubes} />
      <path className="v-tube-core" d={tubes} />
      <Label to={[218, 74]} x={246} y={50}>tubular network</Label>
      <Label to={[166, 106]} x={250} y={108}>lumen</Label>
      <Label to={[210, 160]} x={246} y={180}>no ribosomes</Label>
    </>
  );
}

function Golgi() {
  const stack = [54, 82, 110, 138];
  return (
    <>
      {stack.map((y, i) => <path className="v-line v-fill-soft" d={`M${56 + i * 3} ${y}Q135 ${y + 26} ${214 - i * 3} ${y}q14 6 0 14Q135 ${y + 40} ${56 + i * 3} ${y + 14}q-14 -8 0 -14Z`} key={y} />)}
      {([[70, 34], [100, 24], [190, 32]] as XY[]).map(([x, y]) => <circle className="v-line v-fill-accent" cx={x} cy={y} key={x} r="8" />)}
      {([[62, 192], [190, 190], [228, 168]] as XY[]).map(([x, y]) => <circle className="v-line v-fill-warn" cx={x} cy={y} key={x} r="9" />)}
      <Arrow from={[135, 20]} to={[135, 48]} />
      <Arrow from={[135, 176]} to={[135, 206]} />
      <Label to={[199, 32]} x={236} y={30}>vesicles from ER</Label>
      <Label to={[216, 68]} x={248} y={72}>cis face</Label>
      <Label to={[202, 122]} x={248} y={118}>cisterna</Label>
      <Label to={[214, 148]} x={248} y={146}>trans face</Label>
      <Label to={[237, 170]} x={256} y={196}>to targets</Label>
    </>
  );
}

function Lysosome() {
  return (
    <>
      <circle className="v-line v-fill-soft" cx="130" cy="110" r="76" />
      {dots([[100, 78], [150, 70], [170, 112], [96, 130], [140, 154], [118, 104]], 6, "v-fill-warn")}
      <path className="v-thin" d="M130 118q16 -12 28 6t-8 22 M84 100q12 10 4 22" />
      <rect className="v-line v-fill-accent" height="16" rx="5" width="26" x="193" y="98" />
      <Label to={[182, 61]} x={228} y={40}>single membrane</Label>
      <Label to={[219, 106]} x={236} y={92}>H⁺ pump keeps</Label>
      <text x="236" y="106">pH about 5</text>
      <Label to={[172, 114]} x={228} y={150}>hydrolases</Label>
      <Label to={[148, 142]} x={216} y={196}>material being digested</Label>
    </>
  );
}

function Peroxisome() {
  return (
    <>
      <circle className="v-line v-fill-soft" cx="120" cy="110" r="70" />
      <path className="v-line v-fill-accent" d="M96 96L128 84L150 108L132 136L102 128Z" />
      <path className="v-thin" d="M108 92L116 133 M128 84L142 118 M98 110L150 108" />
      <Label to={[170, 61]} x={216} y={36}>single membrane</Label>
      <Label to={[146, 106]} x={216} y={92}>crystalline core</Label>
      <text x="216" y="106">(in some cells)</text>
      <text x="212" y="156">2 H₂O₂ → 2 H₂O + O₂</text>
      <text x="212" y="170">by catalase</text>
    </>
  );
}

function Cytoskeleton() {
  const bead = (x: number, y: number, key: string) => <circle className="v-line v-fill-accent" cx={x} cy={y} key={key} r="6" />;
  return (
    <>
      <text x="16" y="24">Actin filament, about 7 nm</text>
      {range(18).map((i) => bead(24 + i * 11, 44 + 5 * Math.sin(i * 0.9), `a${i}`))}
      {range(18).map((i) => bead(24 + i * 11, 44 - 5 * Math.sin(i * 0.9), `b${i}`))}
      <text x="16" y="90">Intermediate filament, about 10 nm</text>
      {[102, 108, 114].map((y, k) => <path className="v-warn" d={path(range(41).map((i) => [24 + i * 5, y + 3 * Math.sin(i * 0.8 + k * 2)]))} key={y} />)}
      <text x="16" y="148">Microtubule, about 25 nm (hollow)</text>
      {range(2).map((row) => range(12).map((i) => <circle className={`v-line ${(i + row) % 2 ? "v-fill-soft" : "v-fill-accent"}`} cx={26 + i * 18} cy={164 + row * 30} key={`${row}/${i}`} r="9" />))}
      <path className="v-guide" d="M17 179H233" />
      <text x="244" y="170">α/β-tubulin</text>
      <text x="244" y="184">dimers</text>
      <text x="244" y="48">G-actin</text>
    </>
  );
}

function Chromosome() {
  const arm = (x1: number, y1: number, x2: number, y2: number) => `M${x1} ${y1}L110 106L${x2} ${y2}`;
  const chromatids = [arm(72, 30, 76, 192), arm(150, 30, 146, 192)];
  return (
    <>
      {chromatids.map((d) => <path className="v-chromatid" d={d} key={d} />)}
      <circle className="v-line v-fill-warn" cx="110" cy="106" r="14" />
      <path className="v-telomere" d="M72 30l4 7 M150 30l-4 7 M76 192l4 -7 M146 192l-4 -7" />
      <Label to={[150, 30]} x={202} y={30}>telomere</Label>
      <Label to={[138, 64]} x={202} y={70}>sister chromatids</Label>
      <text x="202" y="84">(identical copies)</text>
      <Label to={[124, 106]} x={202} y={112}>centromere</Label>
      <Label to={[130, 150]} x={202} y={156}>long arm (q)</Label>
      <Label to={[88, 58]} x={14} y={90}>short arm (p)</Label>
    </>
  );
}

function Nucleosome() {
  const bead = (x: number) => (
    <g key={x}>
      <ellipse className="v-line v-fill-warn" cx={x} cy="106" rx="36" ry="42" />
      <path className="v-accent is-thick" d={`M${x - 40} 82Q${x} 66 ${x + 38} 92 M${x - 38} 108Q${x} 96 ${x + 40} 120`} />
    </g>
  );
  return (
    <>
      <path className="v-accent is-thick" d="M16 134Q34 124 40 82 M118 120C140 134 150 70 182 82 M262 120Q284 128 324 96" />
      {[80, 222].map(bead)}
      <rect className="v-line v-fill-accent" height="18" rx="6" width="18" x="213" y="146" />
      <path className="v-line" d="M96 142q10 20 -6 34" />
      <text x="20" y="24">histone octamer</text>
      <Label to={[80, 118]} x={20} y={38}>H2A, H2B, H3, H4 (two each)</Label>
      <Label to={[154, 94]} x={132} y={62}>linker DNA</Label>
      <text x="240" y="30">DNA wraps</text>
      <Label to={[232, 90]} x={240} y={44}>about 1.7 turns</Label>
      <Label to={[232, 156]} x={258} y={176}>histone H1</Label>
      <Label to={[92, 174]} x={30} y={204}>histone tail</Label>
    </>
  );
}

export const CELL_DIAGRAMS: Record<CellDiagramId, { label: string; Draw: () => React.ReactElement }> = {
  "plasma-membrane": { label: "A phospholipid bilayer with a spanning protein and a carbohydrate chain", Draw: Membrane },
  nucleus: { label: "Nucleus with a double membrane, pores, chromatin and a nucleolus", Draw: Nucleus },
  nucleolus: { label: "The nucleolus inside the nucleus, a region without a membrane", Draw: Nucleolus },
  mitochondrion: { label: "Mitochondrion with outer membrane, folded inner membrane and matrix", Draw: Mitochondrion },
  chloroplast: { label: "Chloroplast with two envelope membranes, thylakoid stacks and stroma", Draw: Chloroplast },
  ribosome: { label: "Large and small ribosomal subunits around an mRNA", Draw: Ribosome },
  "rough-er": { label: "Flattened membrane sacs studded with ribosomes", Draw: RoughEr },
  "smooth-er": { label: "A network of membrane tubules without ribosomes", Draw: SmoothEr },
  golgi: { label: "Stacked Golgi cisternae with vesicles arriving and leaving", Draw: Golgi },
  lysosome: { label: "A membrane sac holding hydrolases, acidified by a proton pump", Draw: Lysosome },
  peroxisome: { label: "A single-membrane compartment with oxidative enzymes", Draw: Peroxisome },
  cytoskeleton: { label: "Actin filament, intermediate filament and microtubule compared", Draw: Cytoskeleton },
  chromosome: { label: "A replicated chromosome with two sister chromatids joined at the centromere", Draw: Chromosome },
  nucleosome: { label: "DNA wrapped around histone octamers, joined by linker DNA", Draw: Nucleosome },
};
