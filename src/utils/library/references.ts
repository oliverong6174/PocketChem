/**
 * Reference policy (Stage 29B-1E-2). An entry is "reference-checked" only when a passage of an authoritative source was read
 * and compared with the core definition; the passage is recorded per entry in referenceData.ts. Added explanations, examples
 * and limits are not covered. Explanations are written for
 * PocketChem; no source text is reproduced. A "definition" reference does not vouch for the entry's equation or example.
 */
import { REFERENCE_DATA, type ReferenceRow } from "./referenceData";
import type { EntrySource } from "./types";

const RETRIEVED = "2026-11-30";
const OPENSTAX_LICENCE = "CC BY-NC-SA 4.0, as stated on the page";
const NO_LICENCE = "no open licence stated; cited only";

const openStax = (slug: string, title: string) => ({
  title: `OpenStax ${title}`,
  url: (page: string) => `https://openstax.org/books/${slug}/pages/${page.startsWith("eq") ? `${page.slice(2)}-key-equations` : /^\d+$/.test(page) ? `${page}-key-terms` : page}`,
  licence: OPENSTAX_LICENCE,
});

export const REFERENCE_SOURCES: Record<ReferenceRow[0], { title: string; url: (page: string) => string; licence: string }> = {
  b: openStax("biology-2e", "Biology 2e"),
  c: openStax("chemistry-2e", "Chemistry 2e"),
  o: openStax("organic-chemistry", "Organic Chemistry"),
  u1: openStax("university-physics-volume-1", "University Physics Volume 1"),
  u2: openStax("university-physics-volume-2", "University Physics Volume 2"),
  u3: openStax("university-physics-volume-3", "University Physics Volume 3"),
  k: { title: "IUBMB, Symbolism and Terminology in Enzyme Kinetics", url: () => "https://iubmb.qmul.ac.uk/kinetics/ek4t6.html", licence: NO_LICENCE },
  a: { title: "IUPAC-IUB, Nomenclature and Symbolism for Amino Acids and Peptides", url: () => "https://iupac.qmul.ac.uk/AminoAcid/AA1n2.html", licence: NO_LICENCE },
};

const covers = ([source, page, term]: ReferenceRow): string => {
  if (source === "a") return `Name and symbols of ${term}`;
  if (page.startsWith("eq")) return "Equation";
  return `Core definition of “${term}”`;
};

export const referencesFor = (id: string): EntrySource[] =>
  (REFERENCE_DATA[id] ?? []).map((row) => {
    const source = REFERENCE_SOURCES[row[0]];
    return { title: source.title, ref: source.url(row[1]), retrieved: RETRIEVED, covers: covers(row), licence: source.licence };
  });
