# Stage 29B-1E-3 handoff: visual reference collections (2026-12-01)

Done. Local commits only; nothing pushed. Contextual clickable terminology and Ranking humanization were not started.
`<home>` is the user folder.

## Decision needed: OpenStax terms
OpenStax pages fetched in this stage carry the notice that the book "may not be used in the training of large language
models or otherwise be ingested into large language models or generative AI offerings without OpenStax's prior written
permission". Stages 29B-1E-2 and earlier compared many entry definitions with OpenStax text read by an AI assistant, and
`referenceData.ts` cites those pages. I read short excerpts of five OpenStax pages here (VSEPR, Fischer, Haworth,
Newman and chair sections, plus circuit, induction, cell and epigenetics pages fetched in the same batch) before noticing
it, then stopped. **No new OpenStax citation was added.** Decide whether to ask OpenStax for permission, re-verify against
other sources, or keep things as they are, before further AI-assisted reference work or commercial use.

## Starting point
`origin/main` was `b9cf668`; the pull request had not been created or merged (only PR #1 exists). Branch
**`stage29b-1e3-visual-library`** was created from the published HEAD `26ff9f0`. No backup ref or unrewritten branch was
used.

The bundled ChEBI index is format v3, so the v1/v3 preflight note in `CLAUDE.md` is out of date.

## Architecture
- `src/utils/library/visual/` (no DOM): `types.ts`, `chemistry.ts`, `science.ts`, `index.ts` (lookup, search,
  validation), `entryStructures.ts` (structures attached to existing entries), `chebiStructures.ts` (generated from the
  bundled index by ChEBI id), `drawingMath.ts` (computed curves, projection data, view angles).
- A visual item names a Library entry and holds only what the picture needs. Art types: the entry's structure, real
  molecule panels, VSEPR geometry, circuit symbol, original diagram. No HTML strings in data.
- When an item's id equals its entry id the picture appears on that entry. Otherwise it has a small detail view
  (`#/library/visual/<collection>/<item>`) that links to the related entry.
- `src/components/library/visual/`: browser, detail, tile art (drawn only near the viewport), symbols and diagrams.
- The Library has a **Terms / Visual collections** switch; no new main navigation destination. Search and subject chips
  are shared; each collection has its own group filter.
- Reused: RDKit drawing and the molecule viewer, `PropertiesButton` (existing transfer and replace prompt), the VSEPR
  model and `GeometryDiagram`, the chair engine and `ChairDrawing`, app amino-acid data and pKa values.
- Library lazy chunk: about 179 kB → 275 kB (83 kB gzip).

## Collections: 153 pictures
| Collection | Pictures | Notes |
| --- | --- | --- |
| Functional groups | 36 | 35 with a real example; enamine has none |
| Amino acids | 20 | All standard amino acids |
| Molecular geometries | 13 | All supported VSEPR cases, including both "bent" and both "linear" |
| Stereochemistry | 13 | Isomer relations, descriptors, projections, conformations |
| Circuits and fields | 20 | 14 symbols (ANSI style) and 6 diagrams |
| Cell structures | 14 | |
| Molecular biology | 10 | |
| Metabolic molecules | 27 | |

Reused drawings: 17 existing group structures, 20 amino-acid structures, 11 metabolite structures, VSEPR and chair
renderers. New: 19 generic group structures, 16 ChEBI molecules, 14 symbols, 30 physics and biology diagrams, and the
stereochemistry drawings.

Four entries were added because requested groups had none: `org-sulfonamide`, `org-phosphonate`, `org-carbamate`,
`org-urea-group` (624 → 628 entries). Their text is original and unreferenced.

## Amino acids
Free L-amino acids, drawn uncharged and labelled as not being peptide residues. Each has codes, overlapping classes,
ionisable groups with approximate pKa, net charge at pH 7.4 (calculated from those pKa values) and stereodescriptors.
Glycine is achiral; L-cysteine R; Thr (2S,3R); Ile (2S,3S); proline's secondary amine and histidine's tautomers and pH
dependence are noted. Structures and CIP descriptors are tested against the ChEBI L records (histidine by formula and
descriptor, because the tautomer is a drawing choice). No zwitterion drawing was added.

## What was verified, and what was not
| Material | Check |
| --- | --- |
| Real molecules (examples, amino acids, comparisons, cofactors) | Identical canonical SMILES to the bundled ChEBI record; formulas written independently for the 27 metabolic molecules |
| Generic structures | Labels, valence and defining bonds against SMARTS written in the test; no external source |
| Fischer, Haworth, Newman, chair, E/Z, R/S | Geometric or CIP tests; Haworth orientation also against IUPAC-IUBMB 2-Carb-5 |
| VSEPR | Names and ideal angles tested; observed angles only for H₂O and NH₃ (existing app data) |
| Imprinting, X-inactivation | MedlinePlus Genetics pages |
| Circuit symbols and equations, physics diagrams, cell diagrams, other molecular-biology diagrams | **Not checked against an external source.** Original drawings; computed curves are tested numerically |

Each drawing's "About this drawing" says which applies. Entry definition references do not extend to drawings; the entry
footer now reads "…checked for this entry's text". No expert review.

## Functional Group Validator
Before: 3 errors, 39 warnings (244 definitions). After: **1 error, 39 warnings** (242).

| Finding | Kind | Action |
| --- | --- | --- |
| Two "Quaternary ammonium" definitions; one was `[NX4+]` | **Wrong chemistry**: NH₄⁺ and protonated amines were called quaternary, and real quats were listed twice | Removed it; the other now requires four carbon neighbours (aryl and acyl included) |
| Two "Acyl azide" definitions | Duplicate: every acyl azide listed twice | Removed one; the `[N−]–N≡N` drawing no longer also reports a carboxamide anion |
| Two "Azide" definitions | Intentional: one per resonance drawing, never double counted | Left; this is the remaining error |
| `C=C=C` in "Cumulated diene" and "Allene" | Handled by suppression | Left |
| 38 "Missing display SMARTS" (rings, aromatics, azo, diazo) | Highlighting falls back to detection matches | Left |

Effects beyond the Library: Properties no longer shows the false group; for protonated amines Ranking's Hammett input is
now the existing ammonium value (0.60) instead of the quaternary one (0.82); the IR rule that removes N–H bands for
tertiary amines no longer fires on protonated primary or secondary amines (from the code; not separately measured).
Inductive weights are unchanged. Names of the probed molecules are unchanged except the alternate acyl azide drawing,
which now matches the common one. Tests: `functionalGroups29b1e3.test.mjs`.

**Deferred, found while checking:** the namer calls acetyl azide "1-azidoethanoyl azide". That is wrong and predates this
stage; the alternate drawing now receives the same wrong name instead of "not available".

## ChEBI attribution
The ChEBI About page states CC BY 4.0. The Library list now has "Data sources and licences" with the release, ChEBI and
licence links, the changes made and the no-endorsement statement, plus RDKit's licence. `THIRD-PARTY-NOTICES.md` records
the structures copied into `chebiStructures.ts`. No per-drawing notices. The pKa dataset stays excluded from the default
build (confirmed in this build).

## Existing defects fixed along the way
- R′, R″ and R‴ were drawn as plain **R**, including on ether, ketone and ester since 1E-1 (RDKit drops the typographic
  prime). Labels are converted at draw time.
- In the 3-D geometry view (also General Chemistry → Bonding & geometry) front bonds struck through the central atom's
  symbol; bonds now start at the circle's edge.

## Usability choices
Upright textbook poses for 4–6 domain shapes; two tile columns on phones; very large molecules take a full row and a wide
drawing; Angle labels and "Turn 30°" buttons for keyboard use; Back keeps the group filter.

## Verification (Node v24.21.0)
- `npm run build` (includes `tsc -b`): pass. Changed-file ESLint: clean (a documented Fast Refresh disable in four drawing
  files).
- 62 relevant test files (Library, persistence, nomenclature, spectroscopy, ranking, reactions, conformations,
  functional groups and related): 1332/1332. Library and functional-group tests rerun after the last edits: 79/79.
- Production Chrome, `scripts/browser/stage29b1e3LiveCheck.mjs`: **80/80**, no uncaught errors. It opens all 153
  pictures, checks labels for overlap, clipping and leader crossings, chair bonds, viewer, copy eligibility, transfer and
  replace prompt, search, filters, credits, keyboard opening, same-origin loading, and desktop, 390 px and 360 px in both
  themes.
- Screenshot inspection found what the checks first missed: lost primes, a chair with no bonds, Haworth collisions, a
  tetrahedron that read as square planar, leader lines through their labels, unreadable cofactors. All fixed and rechecked.
- Three older Library assertions were updated because this stage deliberately changes them (group count, undrawn list).
- Not run: full `npm test`, historical browser suites, network-isolated offline check, Firefox, Safari, touch devices,
  screen readers. The Bonding & geometry page was not separately browser-checked after the bond change.

Evidence: `<home>\Documents\PocketChem-local-archive\stage29b-1e3\` (`screenshots\`, `browser-results.json`,
`relevant-tests.log`, validator and before/after group outputs).

## Remaining limitations
- Unverified diagrams as listed above; schematics are not to scale.
- No structures for DNA, RNA, lipids, steroids, vitamins or polysaccharides.
- Free amino acids and cofactors show one protonation state; no zwitterion or ionised depictions.
- Metabolic molecules are thumbnails of real structures: dinucleotides are legible only enlarged on a phone.
- Chairs use the Conformations tool's fixed viewing angle.
- The 206 entries awaiting a text reference are unchanged.

## Cleanup
Browser profiles and previews were removed by the shared lifecycle (no run directory left). This stage's screenshot cache
and scratch scripts were deleted after archiving, about 9 MB. Dependencies, datasets, personal browser data, earlier
evidence, the stash, backup refs and untracked files (`CLAUDE.md`, probes, `stage5-*`) were not touched.

## Git
Commits: `ee0dd3f` (functional-group fix), `b9f4147` (collections and attribution), then the commit adding the browser check and this
file. Configured identity, no AI trailers; user settings keep `attribution.commit`, `attribution.pr` empty and
`sessionUrl: false`. Nothing pushed.
