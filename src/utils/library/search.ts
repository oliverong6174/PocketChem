/**
 * Deterministic Library search. The ladder of match levels is the one global concept search uses, so a name or synonym
 * always outranks a mention inside a definition. No percentages are computed or shown.
 *
 * Normalisation folds typography (case, accents, dashes, sub/superscripts, Greek letters spelled out) but keeps chemical
 * distinctions: a charge sign survives ("NAD+" is not "NAD") and one-letter stereodescriptors must stay next to their word
 * ("L-glucose" does not match D-glucose).
 */
import type { SubjectId } from "../../navigation/subjects";
import { LEVEL } from "../concepts/search";
import { LIBRARY } from "./registry";
import type { LibraryCategory, LibraryEntry } from "./types";

export const LIBRARY_LEVEL = {
  nameExact: LEVEL.nameExact,
  synonymExact: LEVEL.aliasExact,
  nameStarts: LEVEL.nameStarts,
  synonymStarts: LEVEL.aliasStarts,
  nameTokens: LEVEL.nameTokens,
  synonymTokens: LEVEL.aliasTokens,
  keyword: LEVEL.termExact,
  spread: LEVEL.spread,
  definition: LEVEL.summary,
} as const;

const GREEK: Record<string, string> = {
  α: "alpha", β: "beta", γ: "gamma", δ: "delta", ε: "epsilon", ζ: "zeta", η: "eta", θ: "theta", ι: "iota", κ: "kappa",
  λ: "lambda", μ: "mu", ν: "nu", ξ: "xi", π: "pi", ρ: "rho", σ: "sigma", ς: "sigma", τ: "tau", φ: "phi", χ: "chi", ψ: "psi", ω: "omega",
};

export function normalizeLibraryText(text: string): string {
  return text
    .normalize("NFKD") // also turns subscripts and superscripts into plain digits and signs, and the micro sign into mu
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[α-ω]/g, (letter) => (GREEK[letter] ? ` ${GREEK[letter]} ` : letter))
    .replace(/[‐-―−]/g, "-")
    .replace(/['’`′]/g, "")
    // A sign that closes a formula is a charge and is kept; a hyphen inside a word is a word break.
    .replace(/(?<=[a-z0-9)\]])\+(?=$|[\s),.;:/-])/g, "⊕")
    .replace(/(?<=[a-z0-9)\]])-(?=$|[\s),.;:/])/g, "⊖")
    .replace(/[^a-z0-9⊕⊖]+/g, " ")
    .replace(/⊕/g, "+")
    .replace(/⊖/g, "-")
    .trim();
}

interface Field { norm: string; squashed: string; tokens: string[] }
const field = (text: string): Field => {
  const norm = normalizeLibraryText(text);
  return { norm, squashed: norm.replace(/ /g, ""), tokens: norm ? norm.split(" ") : [] };
};

interface Indexed { entry: LibraryEntry; name: Field; synonyms: Field[]; keywords: Field[]; body: Field; all: string[] }

const index = (entry: LibraryEntry): Indexed => {
  const name = field(entry.name);
  const synonyms = [...(entry.abbreviations ?? []), ...(entry.synonyms ?? [])].map(field);
  const keywords = [...(entry.keywords ?? []), ...(entry.equation ? entry.equation.text.split(";") : [])].map(field);
  const body = field([entry.definition, entry.explanation, entry.example, entry.value, ...(entry.equation?.variables.map((v) => v.meaning) ?? [])].filter(Boolean).join(" . "));
  return { entry, name, synonyms, keywords, body, all: [name, ...synonyms, ...keywords].flatMap((f) => f.tokens) };
};

let indexed: Indexed[] | null = null;

const STOP = new Set(["the", "of", "and", "an", "in", "to", "for", "is", "on", "with"]);

/** Whole word, or (three or more characters) the start of one. */
const tokenMatches = (query: string, word: string) => word === query || (query.length >= 3 && word.startsWith(query));
const allMatch = (query: string[], words: string[]) => query.every((token) => words.some((word) => tokenMatches(token, word)));

function score(q: Field, tokens: string[], item: Indexed): number {
  const exact = (f: Field) => f.norm === q.norm || f.squashed === q.squashed;
  const starts = (f: Field) => q.norm.length >= 2 && f.norm.startsWith(q.norm);
  // Separated single letters (D, L, R, S, E, Z) only mean something beside their word, so they cannot be matched apart.
  const loose = !tokens.some((token) => token.length === 1) || tokens.length === 1;
  const phrase = (f: Field) => ` ${f.norm} `.includes(` ${q.norm} `);
  if (exact(item.name)) return LIBRARY_LEVEL.nameExact;
  if (item.synonyms.some(exact)) return LIBRARY_LEVEL.synonymExact;
  if (starts(item.name)) return LIBRARY_LEVEL.nameStarts;
  if (item.synonyms.some(starts)) return LIBRARY_LEVEL.synonymStarts;
  const matches = (f: Field) => (loose ? allMatch(tokens, f.tokens) : phrase(f));
  if (matches(item.name)) return LIBRARY_LEVEL.nameTokens;
  if (item.synonyms.some(matches)) return LIBRARY_LEVEL.synonymTokens;
  if (item.keywords.some((f) => exact(f) || matches(f))) return LIBRARY_LEVEL.keyword;
  if (loose && tokens.length > 1 && allMatch(tokens, item.all)) return LIBRARY_LEVEL.spread;
  if (loose ? tokens.every((token) => item.body.tokens.some((word) => (token.length >= 4 ? word.startsWith(token) : word === token))) : phrase(item.body)) return LIBRARY_LEVEL.definition;
  return 0;
}

export interface LibraryResult { entry: LibraryEntry; score: number }
export interface LibraryFilters { subject?: SubjectId | "all"; category?: LibraryCategory | "all" }

const byName = (a: LibraryResult, b: LibraryResult) => a.entry.name.localeCompare(b.entry.name, "en") || a.entry.id.localeCompare(b.entry.id, "en");

/** An empty query lists every entry that passes the filters, alphabetically. A query of symbols only finds nothing. */
export function searchLibrary(query: string, filters: LibraryFilters = {}): LibraryResult[] {
  const subject = filters.subject && filters.subject !== "all" ? filters.subject : null;
  const category = filters.category && filters.category !== "all" ? filters.category : null;
  indexed ??= LIBRARY.map(index);
  const pool = indexed.filter(({ entry }) => (!subject || entry.subjects.includes(subject)) && (!category || entry.category === category));
  if (!query.trim()) return pool.map(({ entry }) => ({ entry, score: 0 })).sort(byName);
  const q = field(query);
  if (!q.norm) return [];
  const kept = q.tokens.filter((token) => !STOP.has(token));
  const tokens = kept.length ? kept : q.tokens;
  // Between equally good matches, the entry that writes the term exactly as typed comes first (pKa before PKA).
  const typed = query.trim();
  const asTyped = ({ entry }: LibraryResult) => Number([entry.name, ...(entry.abbreviations ?? []), ...(entry.synonyms ?? [])].includes(typed));
  return pool
    .map((item) => ({ entry: item.entry, score: score(q, tokens, item) }))
    .filter((result) => result.score > 0)
    .sort((a, b) => b.score - a.score || asTyped(b) - asTyped(a) || byName(a, b));
}
