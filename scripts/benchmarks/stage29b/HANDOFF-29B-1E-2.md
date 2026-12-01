# Stage 29B-1E-2 handoff: Library vocabulary expansion (2026-11-30)

Done. Nothing pushed. Illustrations, contextual Library links and Ranking humanization were not started.

## Counts
Unique entries: **156 → 624**. This is above the 350–450 target: the brief's topic lists plus the reused concept
definitions are larger than that range. All names and definitions are distinct; no entry was added to raise the count.

| Subject (an entry may count in several) | Before | After |
| --- | --- | --- |
| Organic Chemistry | 60 | 166 |
| General Chemistry | 46 | 120 |
| Physics | 39 | 125 |
| Biology | 42 | 282 |
| Biochemistry | 71 | 324 |

| Category | After |
| --- | --- |
| Concepts | 339 |
| Processes | 73 |
| Molecules | 62 |
| Equations | 53 |
| Functional groups | 32 |
| Principles | 30 |
| Pathways | 16 |
| Named reactions | 10 |
| Constants | 9 |

118 entries reuse a concept-index definition (63 before). 50 entries have a structure; 66 have an equation.

## Added
- Organic: bonding and stereochemistry terms, conformations, intermediates, selectivity, 17 more functional groups,
  named reactions, NMR, IR and mass-spectrometry terms.
- General: atomic structure, bonding, solutions, thermodynamics, kinetics, equilibrium, acids and bases, electrochemistry.
- Physics: mechanics, rotation, electricity and magnetism, waves and optics.
- Biology: genetics, molecular biology, epigenetics, cell biology, population genetics and evolution.
- Biochemistry: the other 18 standard amino acids (from the app's amino-acid data), metabolites, cofactors, protein
  structure, enzymes and inhibition types, metabolic pathways.

Files: `src/utils/library/entries/vocab/`, `references.ts`, `referenceData.ts`.

## Corrected
- Concept definitions that described a tool rather than the term: `gc-equilibrium`, `bio-central-dogma`,
  `bio-mendelian`, `org-acidity-basicity`. These also show in global search.
- `ph-refraction`: total internal reflection now states "toward a lower refractive index".
- `gc-enthalpy-entropy`: now defines both; no separate Enthalpy or Entropy entries.

## Search
- A broad concept entry no longer claims as its own synonym a term that has a dedicated entry (it stays a keyword), so
  "Km", "Vmax", "buffer" and "cAMP" reach the specific entry.
- Ties prefer the entry that writes the term exactly as typed ("pKa" and "PKA" differ).
- Ambiguous symbols (A, E°, M, T, U, J) are keywords, not abbreviations.
- Speed: about 0.7 ms per query (Node); keystroke to next frame 11–64 ms in production Chrome with 624 entries.
- Library chunk: about 53 kB → 179 kB (54 kB gzip), still lazy.

## Reference status
| Status | Entries |
| --- | --- |
| Reference-checked | 418 (409 added here, 9 constants from before) |
| Awaiting verification | 206 |

Of the 206, by first subject: organic 41, general 13, physics 12, biology 79, biochemistry 61.

**What "reference-checked" means here, and its limits**
- I compared the source's definition with the entry's core definition. For most entries I read an excerpt of about
  115 characters, not the whole section. The compared passage supports the main statement only.
- Added explanations, examples, limitations, extra detail in long reused summaries, and structures are **not** covered.
- 32 entries also have their equation compared with an OpenStax key-equations page. Equations still unchecked:
  gc-ph, gc-equilibrium, gc-ideal-gas, gc-nernst, gc-gibbs, ph-momentum, ph-rc, bio-nernst, bc-enzyme-kinetics,
  gc-activation-energy, gc-first-law, ph-force, ph-work, ph-kinetic-energy, ph-coulomb-law, ph-electric-potential,
  ph-ohm-law, ph-wave-speed, org-specific-rotation, org-chemical-shift, gc-molality, gc-mole-fraction,
  gc-osmotic-pressure, gc-rate-law, gc-solubility-product, ph-power, ph-impulse, ph-centripetal, ph-resistance,
  ph-conductivity, ph-lorentz-force, bio-hardy-weinberg, bc-km, bc-vmax. Some have a checked definition only.
- Amino-acid references cover names and symbols only.
- No independent expert review.
- Matches rejected on reading (wrong sense or too partial) are not cited. Decisions: `reference-decisions.mjs` and
  `source-matches.json` in the archive.

**Internally validated** (not a source): amino-acid and metabolite structures from the app's data, molecular formulas of
17 structures against independently written values, equation forms and selected units in `library29b1e2.test.mjs`.

## Sources and licensing
- OpenStax Biology 2e, Chemistry 2e, Organic Chemistry, University Physics 1–3. The fetched pages state
  **CC BY-NC-SA 4.0**.
- IUBMB, Symbolism and Terminology in Enzyme Kinetics; IUPAC-IUB amino-acid nomenclature. No open licence stated.
- NIST CODATA (constants, unchanged).
- Entry text is original; no source text is reproduced or committed. Each source link, retrieval date and licence note
  appears in the entry's collapsed "Sources". Keep it that way: copying OpenStax text would bring NC-SA terms with it.
- The IUPAC Gold Book blocked automated access and was not used. Nothing is attributed to it.

## Known discrepancy (unchanged)
`electrostatics.ts` and `magnetism.ts` use CODATA 2018 values for ε₀ and μ₀; the Library cites the 2022 listing and
rounds to digits both agree on. No engine constant was changed.

## Remaining gaps
- Reference checks for the 206 entries (notably IUBMB/NCBI-level biochemistry, epigenetics, cell signalling,
  several functional groups) and the equations above.
- Whole-section re-reading of the checked entries, and expert review.
- No structures for NAD(P)⁺/H, FAD(H₂), FMN, CoA, acetyl-CoA, cAMP, cGMP, fructose, lactate, glutathione, vitamins,
  lipids, DNA or RNA.
- Vocabulary: fluids, thermodynamics (physics), modern physics, immunology, neurobiology beyond the existing entries,
  physiology, ecology, biotechnology, coordination chemistry, nuclear chemistry.
- Some broad concept entries overlap the specific ones by design (for example enzyme inhibition and its four types).

## Verification (Node v24.21.0)
- `npm run build` (includes `tsc -b`): pass.
- ESLint on changed Library, test and browser files: clean.
- 46 relevant test files (same pattern as 1E-1, plus the new file): 948/948. After the last two wording edits, the
  Library tests (38/38) and build were rerun.
- `library29b1e1.test.mjs` limits updated: entry cap removed, up to 17 illustrated groups (phenol, alkane added).
- Production Chrome, `scripts/browser/stage29b1e2LiveCheck.mjs`: 46/46, no uncaught page errors. Screenshots inspected.
- Not run: full `npm test`, historical browser suites, network-isolated offline check, Firefox, Safari, touch devices,
  screen readers. No new runtime network request: source links open only when clicked.

Evidence: `<home>\Documents\PocketChem-local-archive\stage29b-1e2\` (screenshots, results, log, decisions).

## Cleanup
Browser profiles and previews were removed by the shared lifecycle. The screenshot cache, scratch scripts and harvested
source text were deleted after archiving (about 3.4 MB).

## Git
Publication branch: **`stage29b-1e1-library`** (holds 1D, 1E-1 and this stage; no upstream). Configured identity, no AI
trailers. Untracked files (`CLAUDE.md`, probes, `stage5-*`), the stash, datasets and the history backup were not
touched. The optional IUPAC pKa distribution safeguard was not touched. `origin/main` was not fetched, so the ahead
count is against the local reference. Nothing pushed.
