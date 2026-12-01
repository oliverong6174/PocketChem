/* eslint-disable react-refresh/only-export-components -- drawing tables and helpers; Fast Refresh granularity does not matter here. */
/** Original schematic molecular-biology processes on a 340 × 220 field. Not to scale. */
import type { MolBioDiagramId } from "../../../utils/library/visual/types";
import { Arrow, Label, path, type XY } from "./svgKit";

const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const wave = (x0: number, x1: number, f: (x: number) => number): string => path(range(61).map((i): XY => { const x = x0 + ((x1 - x0) * i) / 60; return [x, f(x)]; }));

function DoubleHelix() {
  // Two sugar-phosphate strands half a turn apart minus an offset, which gives a wide and a narrow groove.
  const a = (x: number) => 100 + 44 * Math.sin((x - 30) / 26);
  const b = (x: number) => 100 + 44 * Math.sin((x - 30) / 26 + 2.2);
  return (
    <>
      {range(24).map((i) => { const x = 34 + i * 11; return <path className="v-thin" d={`M${x} ${a(x)}L${x} ${b(x)}`} key={x} />; })}
      <path className="v-accent is-thick" d={wave(30, 300, a)} />
      <path className="v-warn is-thick" d={wave(30, 300, b)} />
      <text x="8" y="88">5′</text>
      <text x="308" y={a(300) + 4}>3′</text>
      <text x="8" y="146">3′</text>
      <text x="308" y={b(300) + 14}>5′</text>
      <text x="22" y="24">antiparallel strands, right-handed</text>
      <Label to={[122, b(122)]} x={20} y={176}>sugar–phosphate backbone</Label>
      <Label to={[198, (a(198) + b(198)) / 2]} x={190} y={196}>base pairs: A–T, G–C</Label>
    </>
  );
}

function Replication() {
  return (
    <>
      {/* parental duplex on the left of the picture opens at the fork */}
      <path className="v-line is-thick" d="M16 102H96L180 52H322" />
      <path className="v-line is-thick" d="M16 118H96L180 168H322" />
      <path className="v-thin" d="M24 102v16 M44 102v16 M64 102v16 M84 102v16" />
      <circle className="v-line v-fill-warn" cx="98" cy="110" r="14" />
      {/* leading strand grows toward the fork (leftward); lagging fragments grow away from it */}
      <Arrow className="v-accent is-thick" from={[318, 66]} to={[176, 66]} />
      <Arrow className="v-accent is-thick" from={[178, 154]} to={[228, 154]} />
      <Arrow className="v-accent is-thick" from={[250, 154]} to={[300, 154]} />
      <path className="v-warn is-thick" d="M178 154h10 M250 154h10" />
      <Arrow from={[84, 76]} to={[34, 76]} />
      <text x="22" y="66">fork moves</text>
      <text x="8" y="96">3′</text>
      <text x="8" y="136">5′</text>
      <text x="324" y="48">5′</text>
      <text x="324" y="182">3′</text>
      <text x="318" y="82">5′</text>
      <text x="170" y="82">3′</text>
      <text x="196" y="32">leading strand (continuous)</text>
      <Label to={[270, 154]} x={190} y={196}>Okazaki fragments</Label>
      <Label to={[178, 157]} x={150} y={214}>RNA primer</Label>
      <Label to={[98, 124]} x={36} y={170}>helicase</Label>
    </>
  );
}

function Transcription() {
  return (
    <>
      <ellipse className="v-line v-fill-soft" cx="190" cy="104" rx="76" ry="52" />
      <path className="v-line is-thick" d="M16 96H118C138 96 140 70 168 70H212C240 70 242 96 262 96H324" />
      <path className="v-warn is-thick" d="M16 112H118C138 112 140 138 168 138H212C240 138 242 112 262 112H324" />
      <path className="v-accent is-thick" d="M232 124H170C134 124 130 168 82 186" />
      <Arrow from={[252, 34]} to={[308, 34]} />
      <text x="240" y="24">polymerase moves</text>
      <text x="8" y="88">5′</text>
      <text x="324" y="88">3′</text>
      <text x="8" y="130">3′</text>
      <text x="324" y="130">5′</text>
      <text x="68" y="190">5′</text>
      <text x="236" y="128">3′</text>
      <Label to={[150, 60]} x={60} y={36}>RNA polymerase</Label>
      <Label to={[96, 96]} x={20} y={66}>coding strand</Label>
      <Label to={[200, 138]} x={196} y={182}>template strand</Label>
      <Label to={[112, 172]} x={100} y={212}>growing RNA</Label>
    </>
  );
}

function Translation() {
  const site = (x: number, letter: string) => (
    <g key={letter}>
      <rect className="v-thin" height="76" rx="6" width="40" x={x} y="64" />
      <text className="v-glyph" textAnchor="middle" x={x + 9} y="134">{letter}</text>
    </g>
  );
  return (
    <>
      <path className="v-line v-fill-soft" d="M70 142C64 80 96 40 164 40C232 40 262 80 256 142Z" />
      <path className="v-line v-fill-warn" d="M80 158H248C246 180 214 194 164 194C114 194 82 180 80 158Z" />
      {site(98, "E")}{site(144, "P")}{site(190, "A")}
      <path className="v-line is-thick" d="M16 150H324" />
      {[164, 210].map((x) => <path className="v-accent is-thick" d={`M${x} 142V96`} key={x} />)}
      {range(4).map((i) => <circle className="v-line v-fill-accent" cx={164 - i * 15} cy={86 - i * 15} key={i} r="8" />)}
      <circle className="v-line v-fill-accent" cx="210" cy="88" r="8" />
      <Arrow from={[266, 168]} to={[318, 168]} />
      <text x="14" y="168">5′</text>
      <text x="320" y="146">3′</text>
      <Label to={[116, 40]} x={14} y={20}>growing chain</Label>
      <Label to={[218, 86]} x={252} y={64}>amino acid</Label>
      <Label to={[210, 108]} x={266} y={108}>tRNA</Label>
      <Label to={[270, 150]} x={270} y={206}>mRNA</Label>
      <text textAnchor="middle" x="164" y="214">ribosome moves 5′ → 3′</text>
    </>
  );
}

function Splicing() {
  const exon = (x: number, y: number, width: number, n: number) => (
    <g key={`${y}/${n}`}>
      <rect className="v-line v-fill-accent" height="22" width={width} x={x} y={y} />
      <text textAnchor="middle" x={x + width / 2} y={y + 15}>exon {n}</text>
    </g>
  );
  return (
    <>
      <text x="16" y="22">pre-mRNA</text>
      <path className="v-line" d="M24 51H316" />
      {exon(24, 40, 56, 1)}{exon(142, 40, 56, 2)}{exon(260, 40, 56, 3)}
      <text textAnchor="middle" x="111" y="78">intron</text>
      <text textAnchor="middle" x="229" y="78">intron</text>
      <Arrow from={[170, 82]} to={[170, 128]} />
      <text x="180" y="108">spliceosome</text>
      <text x="16" y="146">mature mRNA</text>
      <path className="v-line" d="M24 169H316" />
      {exon(86, 158, 56, 1)}{exon(142, 158, 56, 2)}{exon(198, 158, 56, 3)}
      <text x="16" y="173">5′</text>
      <text x="318" y="173">3′</text>
      <text x="272" y="108">introns out</text>
      <path className="v-warn" d="M278 120a14 14 0 1 0 22 0l14 16" />
    </>
  );
}

function DnaMethylation() {
  const row = (y: number, marked: boolean) => (
    <g>
      <path className="v-line is-thick" d={`M30 ${y}H310 M30 ${y + 44}H310`} />
      {[84, 170, 256].map((x) => (
        <g key={x}>
          <text className="v-glyph" textAnchor="middle" x={x - 9} y={y + 15}>C</text>
          <text className="v-glyph" textAnchor="middle" x={x + 9} y={y + 15}>G</text>
          <text className="v-glyph" textAnchor="middle" x={x - 9} y={y + 39}>G</text>
          <text className="v-glyph" textAnchor="middle" x={x + 9} y={y + 39}>C</text>
          {marked ? <>
            <path className="v-thin" d={`M${x - 9} ${y}v-9 M${x + 9} ${y + 44}v9`} />
            <circle className="v-fill-warn v-line" cx={x - 9} cy={y - 14} r="6" />
            <circle className="v-fill-warn v-line" cx={x + 9} cy={y + 58} r="6" />
          </> : null}
        </g>
      ))}
    </g>
  );
  return (
    <>
      <text x="16" y="18">unmethylated CpG sites</text>
      {row(30, false)}
      <Arrow from={[170, 82]} to={[170, 108]} />
      <text x="180" y="99">DNA methyltransferase</text>
      {row(126, true)}
      <text x="16" y="214">● methyl on cytosine C5, both strands</text>
    </>
  );
}

function HistoneModification() {
  const tail = "M170 74C150 52 178 40 160 20";
  return (
    <>
      <ellipse className="v-line v-fill-soft" cx="170" cy="116" rx="46" ry="46" />
      <path className="v-accent is-thick" d="M16 156C80 160 92 96 128 92 M130 92Q170 76 214 102 M126 124Q170 108 214 136 M214 136C240 160 270 120 324 118" />
      <path className="v-line is-thick" d={tail} />
      <path className="v-line is-thick" d="M206 88C226 74 224 52 250 46" />
      <circle className="v-line v-fill-warn" cx="160" cy="46" r="9" />
      <circle className="v-line v-fill-accent" cx="236" cy="52" r="9" />
      <text className="v-glyph" textAnchor="middle" x="160" y="50">Me</text>
      <text className="v-glyph" textAnchor="middle" x="236" y="56">Ac</text>
      <Label to={[160, 22]} x={20} y={24}>histone tail (lysines)</Label>
      <Label to={[148, 46]} x={20} y={56}>methyl: active or</Label>
      <text x="20" y="70">repressed, by site</text>
      <Label to={[244, 50]} x={258} y={34}>acetyl:</Label>
      <text x="258" y="48">usually active</text>
      <Label to={[198, 148]} x={216} y={180}>histone core</Label>
      <Label to={[40, 156]} x={30} y={196}>DNA</Label>
      <text x="80" y="214">marks are added and removed by enzymes</text>
    </>
  );
}

function ChromatinStates() {
  const bead = (x: number, y: number) => <circle className="v-line v-fill-warn" cx={x} cy={y} key={`${x}/${y}`} r="11" />;
  const open: XY[] = range(5).map((i) => [40 + i * 62, 62 + (i % 2 ? 8 : -4)]);
  const closed: XY[] = range(3).flatMap((row) => range(7).map((i): XY => [100 + i * 20 + (row % 2) * 10, 146 + row * 17]));
  return (
    <>
      <text x="16" y="22">Euchromatin: open, often transcribed</text>
      <path className="v-accent is-thick" d={path([[16, 66], ...open, [324, 66]])} />
      {open.map(([x, y]) => bead(x, y))}
      <Arrow from={[132, 100]} to={[132, 80]} />
      <text x="140" y="102">accessible DNA</text>
      <text x="16" y="124">Heterochromatin: compact, mostly silent</text>
      <path className="v-accent is-thick" d="M16 166H96 M246 166H324" />
      {closed.map(([x, y]) => bead(x, y))}
      <text x="16" y="212">cells can convert one state into the other</text>
    </>
  );
}

function Parental({ y, parent, silenced, product }: { y: number; parent: string; silenced: boolean; product: string }) {
  return (
    <g>
      <text x="16" y={y - 20}>{parent}</text>
      <path className="v-line is-thick" d={`M16 ${y}H220`} />
      <rect className={`v-line ${silenced ? "v-fill-alt" : "v-fill-accent"}`} height="22" width="72" x="100" y={y - 11} />
      <text textAnchor="middle" x="136" y={y + 4}>gene</text>
      {silenced ? <>
        <path className="v-thin" d={`M70 ${y}v-12 M86 ${y}v-12`} />
        <circle className="v-line v-fill-warn" cx="70" cy={y - 17} r="6" />
        <circle className="v-line v-fill-warn" cx="86" cy={y - 17} r="6" />
      </> : <Arrow from={[176, y - 16]} to={[216, y - 16]} />}
      <text x="232" y={y + 4}>{product}</text>
    </g>
  );
}

function Imprinting() {
  return (
    <>
      <Parental parent="Copy inherited from the mother" product="no RNA" silenced y={66} />
      <Parental parent="Copy inherited from the father" product="RNA made" silenced={false} y={142} />
      <text x="16" y="190">● methyl mark set in the germ line</text>
      <text x="16" y="208">example only: other genes show the reverse</text>
    </>
  );
}

function XInactivation() {
  const x = (cx: number, cy: number, className: string) => <path className={`v-x ${className}`} d={`M${cx - 10} ${cy - 20}L${cx + 10} ${cy + 20}M${cx + 10} ${cy - 20}L${cx - 10} ${cy + 20}`} />;
  const cell = (cx: number, cy: number, maternalActive: boolean | null) => (
    <g key={`${cx}/${cy}`}>
      <circle className="v-line v-fill-soft" cx={cx} cy={cy} r="38" />
      {x(cx - 15, cy, maternalActive === false ? "is-silent" : "is-maternal")}
      {x(cx + 15, cy, maternalActive === true ? "is-silent" : "is-paternal")}
    </g>
  );
  return (
    <>
      {cell(170, 52, null)}
      <Arrow from={[134, 76]} to={[100, 108]} />
      <Arrow from={[206, 76]} to={[240, 108]} />
      {cell(86, 142, true)}
      {cell(254, 142, false)}
      <text x="12" y="20">early embryo:</text>
      <text x="12" y="34">both X active</text>
      <text textAnchor="middle" x="170" y="106">random choice</text>
      <text textAnchor="middle" x="86" y="198">paternal X silent</text>
      <text textAnchor="middle" x="254" y="198">maternal X silent</text>
      <text textAnchor="middle" x="170" y="216">daughter cells keep the same choice</text>
      <text x="226" y="20">X from mother</text>
      <text x="226" y="34">X from father</text>
      <path className="v-x is-maternal v-legend" d="M212 17h10" />
      <path className="v-x is-paternal v-legend" d="M212 31h10" />
    </>
  );
}

export const MOLBIO_DIAGRAMS: Record<MolBioDiagramId, { label: string; Draw: () => React.ReactElement }> = {
  "double-helix": { label: "Two antiparallel DNA strands wound as a right-handed double helix", Draw: DoubleHelix },
  replication: { label: "A replication fork with a continuous leading strand and a fragmented lagging strand", Draw: Replication },
  transcription: { label: "RNA polymerase making RNA from the template strand inside a transcription bubble", Draw: Transcription },
  translation: { label: "A ribosome with E, P and A sites translating an mRNA", Draw: Translation },
  splicing: { label: "Introns removed from pre-mRNA and exons joined", Draw: Splicing },
  "dna-methylation": { label: "Methyl groups added to cytosines of CpG sites on both strands", Draw: DnaMethylation },
  "histone-modification": { label: "Methyl and acetyl marks on histone tails of a nucleosome", Draw: HistoneModification },
  "chromatin-states": { label: "Open euchromatin compared with compact heterochromatin", Draw: ChromatinStates },
  imprinting: { label: "An imprinted gene expressed from only the paternal copy", Draw: Imprinting },
  "x-inactivation": { label: "Random silencing of one X chromosome, inherited by daughter cells", Draw: XInactivation },
};
