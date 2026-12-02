/**
 * How the Ranking page words what the comparison engines already computed. Nothing here scores or orders anything:
 * it names the direction of each comparison, says what kind of number a value is, tidies the engines' phrases for
 * reading, and finds the concepts a result's own text mentions. No DOM.
 */
import { getComparisonMode } from "./comparisonModes";
import type { ComparisonMetric, ComparisonModeId } from "./comparisonTypes";

/** What a displayed value is, so a heuristic index is never read as a measurement. */
export type ValueNature =
  | "estimated-pka"
  | "tabulated"
  | "rating"
  | "index"
  | "predicted"
  | "computed"
  | "group-estimate"
  | "count"
  | "rule";

export const NATURE_CAPTION: Record<ValueNature, string> = {
  "estimated-pka": "estimated from structure, not measured",
  tabulated: "tabulated substituent constant",
  rating: "qualitative rating, no unit",
  index: "relative index, no unit",
  predicted: "predicted, not measured",
  computed: "computed from the structure",
  "group-estimate": "group-contribution estimate",
  count: "counted from the structure",
  rule: "rule-based priority",
};

type Brief = { order: string; nature: ValueNature };

const BRIEFS: Record<ComparisonModeId, Brief> = {
  ewgStrength: { order: "Strongest electron-withdrawing group first", nature: "tabulated" },
  edgStrength: { order: "Strongest electron-donating group first", nature: "tabulated" },
  inductiveWithdrawal: { order: "Strongest inductive (−I) withdrawal first", nature: "rating" },
  resonanceDonation: { order: "Strongest resonance (+R) donation first", nature: "rating" },
  resonanceWithdrawal: { order: "Strongest resonance (−R) withdrawal first", nature: "rating" },
  anionStability: { order: "Most stabilized carbanion first", nature: "index" },
  cationStability: { order: "Most stabilized carbocation first", nature: "index" },
  radicalStability: { order: "Most stabilized radical first", nature: "index" },
  alkeneStability: { order: "Most stable alkene first", nature: "index" },
  conjugateBaseStability: { order: "Most stable conjugate base first", nature: "estimated-pka" },
  resonanceStabilization: { order: "Most delocalization first", nature: "index" },
  aromaticStabilization: { order: "Most aromatic bonding first", nature: "count" },
  conjugation: { order: "Most extended conjugation first", nature: "index" },
  acidity: { order: "Strongest acid first", nature: "estimated-pka" },
  basicity: { order: "Strongest base first", nature: "estimated-pka" },
  nucleophilicity: { order: "Most nucleophilic first", nature: "index" },
  sn1Reactivity: { order: "Most reactive in SN1 first", nature: "index" },
  sn2Reactivity: { order: "Most reactive in SN2 first", nature: "index" },
  e1Reactivity: { order: "Most reactive in E1 first", nature: "index" },
  e2Reactivity: { order: "Most reactive in E2 first", nature: "index" },
  leavingGroupAbility: { order: "Most effective leaving group first", nature: "index" },
  electrophilicity: { order: "Most electrophilic first", nature: "index" },
  carbonylReactivity: { order: "Most reactive carbonyl first", nature: "rating" },
  dielsAlderDiene: { order: "Most reactive diene first", nature: "index" },
  dielsAlderDienophile: { order: "Most reactive dienophile first", nature: "index" },
  easReactivity: { order: "Most activated ring first", nature: "index" },
  easDirecting: { order: "Strongest directing influence first", nature: "index" },
  snarReactivity: { order: "Most reactive in SNAr first", nature: "index" },
  protonSignalCount: { order: "Most distinct ¹H signals first", nature: "predicted" },
  mostDownfieldProton: { order: "Highest ¹H shift first", nature: "predicted" },
  mostUpfieldProton: { order: "Lowest ¹H shift first", nature: "predicted" },
  splittingComplexity: { order: "Most complex splitting first", nature: "predicted" },
  carbonSignalCount: { order: "Most distinct ¹³C signals first", nature: "predicted" },
  mostDownfieldCarbon: { order: "Highest ¹³C shift first", nature: "predicted" },
  mostUpfieldCarbon: { order: "Lowest ¹³C shift first", nature: "predicted" },
  highestIrBand: { order: "Highest wavenumber first", nature: "predicted" },
  lowestIrBand: { order: "Lowest wavenumber first", nature: "predicted" },
  strongestIrBand: { order: "Strongest absorption first", nature: "predicted" },
  molecularIonMz: { order: "Highest m/z first", nature: "computed" },
  basePeakMz: { order: "Highest base-peak m/z first", nature: "predicted" },
  massFragments: { order: "Side by side, no order implied", nature: "predicted" },
  isotopeProminence: { order: "Most prominent M+1 first", nature: "computed" },
  boilingPoint: { order: "Highest estimated boiling point first", nature: "group-estimate" },
  meltingPoint: { order: "Highest packing tendency first", nature: "index" },
  solubility: { order: "Most water-soluble first", nature: "index" },
  polarity: { order: "Most polar first", nature: "computed" },
  lipophilicity: { order: "Most lipophilic first", nature: "computed" },
  hydrogenBonding: { order: "Most hydrogen-bonding capacity first", nature: "count" },
  dipoleTendency: { order: "Largest dipole tendency first", nature: "index" },
  dispersionTendency: { order: "Strongest dispersion tendency first", nature: "computed" },
  cipPriority: { order: "Highest CIP priority first", nature: "rule" },
  stericBulk: { order: "Most sterically bulky first", nature: "index" },
  conformationalStability: { order: "Most rigid first", nature: "index" },
};

/** Direction of the comparison, in the words of the property being compared. */
export function orderPhrase(mode: ComparisonModeId): string {
  return BRIEFS[mode].order;
}

export function valueNature(mode: ComparisonModeId): ValueNature {
  return BRIEFS[mode].nature;
}

/** What a comparison's numbers are, in a few words. */
export function natureCaption(mode: ComparisonModeId): string {
  return NATURE_CAPTION[BRIEFS[mode].nature];
}

/** The Library entry that explains the property a comparison is about. Verified against the registry by a test. */
export const MODE_CONCEPT: Partial<Record<ComparisonModeId, string>> = {
  inductiveWithdrawal: "org-inductive-effect",
  resonanceDonation: "org-resonance-contributor",
  resonanceWithdrawal: "org-resonance-contributor",
  anionStability: "org-carbanion",
  cationStability: "org-carbocation",
  radicalStability: "org-radical",
  alkeneStability: "org-alkene",
  conjugateBaseStability: "gc-conjugate-pair",
  resonanceStabilization: "org-resonance-contributor",
  aromaticStabilization: "org-aromaticity",
  conjugation: "org-conjugation",
  acidity: "org-acidity-basicity",
  basicity: "org-acidity-basicity",
  nucleophilicity: "org-nucleophile",
  sn1Reactivity: "org-sn1",
  sn2Reactivity: "org-sn2",
  e1Reactivity: "org-e1",
  e2Reactivity: "org-e2",
  leavingGroupAbility: "org-leaving-group",
  electrophilicity: "org-electrophile",
  dielsAlderDiene: "org-diels-alder",
  dielsAlderDienophile: "org-diels-alder",
  easReactivity: "org-electrophilic-aromatic-substitution",
  easDirecting: "org-electrophilic-aromatic-substitution",
  mostDownfieldProton: "org-chemical-shift",
  mostUpfieldProton: "org-chemical-shift",
  mostDownfieldCarbon: "org-chemical-shift",
  mostUpfieldCarbon: "org-chemical-shift",
  polarity: "gc-molecular-polarity",
  hydrogenBonding: "gc-hydrogen-bond",
  dipoleTendency: "gc-dipole-interaction",
  dispersionTendency: "gc-dispersion-forces",
  stericBulk: "org-steric-hindrance",
};

/** Concepts a result's own text can name. Each is a canonical Library entry; the text decides, nothing is added. */
export const CONCEPT_PATTERNS: Array<{ id: string; label: string; pattern: RegExp }> = [
  { id: "org-hyperconjugation", label: "Hyperconjugation", pattern: /hyperconjug/i },
  { id: "org-steric-hindrance", label: "Steric hindrance", pattern: /steric|hindranc|crowd|congest/i },
  { id: "org-inductive-effect", label: "Inductive effect", pattern: /inductive|−I\b|-I\b/i },
  { id: "org-resonance-contributor", label: "Resonance", pattern: /resonance|delocali[sz]|mesomer/i },
  { id: "org-aromaticity", label: "Aromaticity", pattern: /aromatic/i },
  { id: "org-conjugation", label: "Conjugation", pattern: /(?<![a-z])conjugat(?!e[- ](?:base|acid))/i },
  { id: "gc-conjugate-pair", label: "Conjugate base", pattern: /conjugate[- ](?:base|acid)/i },
  { id: "gc-electronegativity", label: "Electronegativity", pattern: /electronegativ/i },
  { id: "gc-hybridization", label: "Hybridization", pattern: /hybridi[sz]/i },
  { id: "org-carbocation", label: "Carbocation", pattern: /carbocation/i },
  { id: "org-carbanion", label: "Carbanion", pattern: /carbanion/i },
  { id: "org-radical", label: "Radical", pattern: /\bradical\b/i },
  { id: "gc-hydrogen-bond", label: "Hydrogen bonding", pattern: /hydrogen[- ]bond/i },
  { id: "org-pka", label: "pKa", pattern: /\bpKa/ },
];

export type ConceptRef = { id: string; label: string };

/** The concepts named in the given sentences, in the order of the list above, at most `limit`. */
export function conceptsIn(texts: readonly string[], limit = 4): ConceptRef[] {
  const joined = texts.join(" ");
  return CONCEPT_PATTERNS.filter(({ pattern }) => pattern.test(joined))
    .slice(0, limit)
    .map(({ id, label }) => ({ id, label }));
}

export type TextPart = { text: string; concept?: string };

/**
 * A sentence split so the first mention of at most `max` concepts can be linked in place. Each concept is linked once;
 * a mention that overlaps an earlier one is skipped. The words are the sentence's own.
 */
export function linkConcepts(text: string, max = 2): TextPart[] {
  const found: { start: number; end: number; id: string }[] = [];
  for (const { id, pattern } of CONCEPT_PATTERNS) {
    const match = new RegExp(pattern.source, pattern.flags.replace("g", "")).exec(text);
    if (match && match[0].length > 0) found.push({ start: match.index, end: match.index + match[0].length, id });
  }
  found.sort((a, b) => a.start - b.start);
  const kept: typeof found = [];
  for (const candidate of found) {
    if (kept.length >= max) break;
    if (kept.some((other) => candidate.start < other.end && candidate.end > other.start)) continue;
    kept.push(candidate);
  }
  const parts: TextPart[] = [];
  let at = 0;
  for (const link of kept) {
    if (link.start > at) parts.push({ text: text.slice(at, link.start) });
    parts.push({ text: text.slice(link.start, link.end), concept: link.id });
    at = link.end;
  }
  if (at < text.length) parts.push({ text: text.slice(at) });
  return parts.length ? parts : [{ text }];
}

const pluralize = (text: string) =>
  text
    .replace(/\b1 ([A-Za-z-]+)\(s\)/g, "1 $1")
    .replace(/\b(\d+) ([A-Za-z-]+)\(s\)/g, "$1 $2s");

/** An engine phrase made readable: one approximation sign, a true minus, no internal atom numbers, "index" for a score. */
export function tidyHeadline(text: string): string {
  // "Atom 3 · benzylic": the atom number means nothing outside the engine, the site type does.
  const stripped = text.replace(/^Atom \d+ · (.)/, (_all, first: string) => first.toUpperCase());
  return pluralize(stripped)
    .replace(/≈\s*~\s*/g, "≈ ")
    .replace(/≈ -(?=\d)/g, "≈ −")
    .replace(/\b([A-Z][a-z]?) at atom \d+/g, "$1 site")
    .replace(/\bscore\b/g, "index")
    .replace(/\s+/g, " ")
    .trim();
}

/** Why a molecule has no value in this comparison, in the engine's own words. */
export function unrankedReason(metric: ComparisonMetric): string {
  const headline = tidyHeadline(metric.headline);
  return /^not detected$/i.test(headline) ? "No applicable structural feature was found." : headline;
}

/** The first `count` sentences of a text. The rest stays in the details. */
export function leadingSentences(text: string, count = 2): string {
  const parts = text.match(/[^.!?]+[.!?]+(?=\s|$)|[^.!?]+$/g) ?? [text];
  return parts.slice(0, count).join("").trim();
}

/** The reason line: the engine's explanation, unless it only repeats the value. */
export function reasonLine(metric: ComparisonMetric): string {
  const detail = tidyHeadline(metric.detail ?? "");
  if (!detail || detail.toLowerCase() === tidyHeadline(metric.headline).toLowerCase()) return "";
  return leadingSentences(detail, 2);
}

/** Sentences of the explanation beyond the first two, then the factors, without repeating anything shown. */
export function furtherDetail(metric: ComparisonMetric, maxFactors = 6): string[] {
  const shown = reasonLine(metric);
  const detail = tidyHeadline(metric.detail ?? "");
  const rest = shown && detail.startsWith(shown) ? detail.slice(shown.length).trim() : "";
  const seen = new Set([shown.toLowerCase(), tidyHeadline(metric.headline).toLowerCase()]);
  const out: string[] = [];
  for (const sentence of [rest, ...(metric.factors ?? [])]) {
    const tidy = tidyHeadline(sentence);
    if (!tidy || seen.has(tidy.toLowerCase())) continue;
    seen.add(tidy.toLowerCase());
    out.push(tidy);
    if (out.length >= maxFactors) break;
  }
  return out;
}

export type RankedEntry = { id: number; name: string };

/** Molecules that hold the same rank as `id`, in the order given. Empty when it shares with nobody or is unranked. */
export function rankSharers(id: number, rankById: ReadonlyMap<number, number>, order: readonly RankedEntry[]): RankedEntry[] {
  const rank = rankById.get(id);
  if (rank === undefined) return [];
  return order.filter((entry) => entry.id !== id && rankById.get(entry.id) === rank);
}

/** What counts as a tie in this comparison, in words. The rule is the existing one, not a new threshold. */
export function tieRule(mode: ComparisonModeId): string {
  const tolerance = getComparisonMode(mode).tieTolerance;
  if (!tolerance) return "Molecules share a rank only when their values are equal.";
  return `Molecules share a rank when their values differ by ${tolerance} pKa units or less.`;
}

/** The display name of a molecule: the name it was entered by, else its label. */
export function displayName(molecule: { label: string; name?: string }): string {
  return molecule.name?.trim() || molecule.label;
}

/** Two lists hold the same molecules, in the same order, with the same names. */
export function sameMoleculeList(
  a: readonly { id: number; smiles: string; name?: string }[],
  b: readonly { id: number; smiles: string; name?: string }[],
): boolean {
  return a.length === b.length && a.every((molecule, index) => molecule.id === b[index].id && molecule.smiles === b[index].smiles && (molecule.name ?? "") === (b[index].name ?? ""));
}

/** The name a molecule was entered by, from a name resolution; null when it was not entered by name. */
export function nameFromResolution(resolution: { title: string | null; query: string; variantLabel?: string } | null): string | null {
  if (!resolution) return null;
  const base = (resolution.title ?? resolution.query).trim();
  if (!base) return null;
  const variant = resolution.variantLabel?.trim();
  return variant && !base.toLowerCase().includes(variant.toLowerCase()) ? `${base} (${variant})` : base;
}

/** Experimental reference shown beside an estimate: only for the comparisons that rank by a pKa. */
export function referenceKind(mode: ComparisonModeId): "acid" | "conjugateAcid" | null {
  if (mode === "acidity" || mode === "conjugateBaseStability") return "acid";
  if (mode === "basicity") return "conjugateAcid";
  return null;
}
