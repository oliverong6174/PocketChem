# Stage 29B-1E-1 handoff: scientific Library infrastructure (2026-11-30)

Done. Nothing pushed. Vocabulary expansion and Ranking humanization not started.

## Architecture
- `src/utils/library/` (no DOM): `types.ts` (entry schema), `registry.ts` (build and validate), `conceptOverlay.ts`,
  `entries/{organic,science,life}.ts`, `search.ts`, `route.ts`, `diagramMath.ts`.
- `src/components/library/`: `LibraryPage` (lazy chunk, about 53 kB), `LibraryEntryView`, `Illustration`.
- `App.tsx` shows the Library over the current tool, which stays mounted but hidden. A direct `#/library` visit does not
  build the tool behind it. The three switch functions close the Library.
- While hidden: Properties Undo/Redo and annotation arrows are off, and incoming molecules wait
  (`WorkspaceHiddenContext`) until the destination is on screen.

## Reused content
- One definition per concept: 63 entries are adapted from `utils/concepts/conceptIndex.ts` (name, definition, aliases,
  terms, tool link). The overlay adds category, extra subjects, equations and links. The other concepts stay in global
  search only.
- Structures for glycine, L-alanine, D-glucose, pyruvic and citric acid come from the amino-acid and metabolism data.
- The NIST source comes from `utils/evidence/evidence27.ts`.
- Corrected two concept summaries: "Enthalpy and entropy" (enthalpy was called heat at constant pressure, not the heat
  exchanged on a change) and "Newton's laws" (gave only the second law).

## Entry schema
Required: `id`, `name`, `subjects`, `category`, `definition`. Optional: `synonyms`, `abbreviations`, `keywords`,
`explanation`, `equation` (text, symbols, units), `value`, `example`, `molecule` (SMILES; generic, representative or
concrete), `diagram`, `related`, `destinations`, `sources`, `limitations`. Ids are link addresses: do not rename them.

## Content: 156 unique entries (63 reused, 93 added)
The brief said about 100–150; this is slightly over.

| Subject (an entry may count in several) | Entries |
| --- | --- |
| Organic Chemistry | 60 |
| General Chemistry | 46 |
| Physics | 39 |
| Biology | 42 |
| Biochemistry | 71 |

| Category | Entries |
| --- | --- |
| Concepts | 65 |
| Processes | 23 |
| Functional groups | 15 |
| Principles | 12 |
| Equations | 12 |
| Molecules | 11 |
| Constants | 9 |
| Pathways | 5 |
| Named reactions | 4 |

21 entries carry an equation (some are filed as principles or concepts). There is no "units" entry type beyond constants.

## Search and filtering
- Same ladder of match levels as global search: exact name, exact synonym/abbreviation, prefixes, words, keywords and
  equation text, then definition text. Ties break on name and id. No percentages.
- Folds case, accents, dashes, sub/superscripts and Greek letters. Keeps charge signs (`NAD+` is not `NAD`) and keeps
  one-letter descriptors beside their word (`L-glucose` does not find D-glucose).
- Six subject chips and a category menu combine with the query. Empty results offer "Clear search and filters".
- Query and filters survive leaving and returning. No typo tolerance in the Library.

## Illustrations
- Structures: local RDKit, CXSMILES R labels, existing enlarge viewer. A generic structure offers no copy or send.
- Functional groups (15): alcohol, ether, amine, haloalkane, thiol, alkene, alkyne, aldehyde, ketone, carboxylic acid,
  ester, amide, acid chloride, nitrile, arene (benzene, labelled representative).
- Molecules (6): ATP, glycine, L-alanine, D-glucose (open chain), pyruvic acid, citric acid.
- DNA, RNA, NAD+, FAD and coenzyme A have no drawing.
- Original SVG diagrams (4): energy profile (schematic), Michaelis–Menten and refraction (computed), capacitor.

## Navigation, links and keyboard
- Header "Library" button (icon only below 1040px, hidden at 420px and below) and a navigation-sheet button.
- `#/library` and `#/library/<id>`; entries are links, so Back and Forward work.
- Entries link to existing tools. Concrete molecules offer "Open this molecule in Properties" through the existing
  transfer, which asks before replacing a drawing.
- Ctrl+K results and ordering are unchanged. The dialog adds "Read … in the Library" (concept results that have an
  entry) and "Search the Library for …".
- **Alt+Shift+L** (Option+Shift+L on macOS) opens the Library; inactive in text fields, the editor and over dialogs.
  Not tested against a real browser's or operating system's own shortcuts (headless key events bypass them).

## Sources and licensing
- Added definitions are original, short textbook-level statements written for this stage. Diagrams are original.
  No external images or text were copied or downloaded.
- **Only the 9 constants have a checked source** (NIST CODATA 2022 listing, already used by the app). Every other entry
  says that no external reference has been checked. They have had no expert review.
- ε₀ and μ₀ are shown rounded to digits on which CODATA 2018 and 2022 agree: the app's physics modules use the 2018
  values (`electrostatics.ts`, `magnetism.ts`) while the cited listing is 2022. The engines were not changed.

## Additional usability choices
Entry heading takes focus; list scroll is restored on return; search is focused only with a mouse or trackpad; repeated
aliases are hidden; on touch screens the molecule actions get their own row.

## Verification (Node v24.21.0)
- `npm run build` (includes `tsc -b`): pass. `build:personal` not run.
- Changed-file ESLint: clean.
- 45 test files matching `29b|shortcuts|bugReport|ersistence|analysisLibrary|conceptSearch19|conceptRelations19|`
  `browserLifecycle|Platform|moleculeTransfer|biochemProvenance|evidence`: 935/935. New `library29b1e1.test.mjs` (25),
  seen failing before the modules existed. Its minimum for reused concepts was lowered from 70 to 60 after the
  collection was trimmed from 196 entries.
- Production Chrome:
  - `stage29b1e1LiveCheck.mjs` (new): 68/68, no uncaught page errors.
  - `stage29b1d2LiveCheck.mjs` 59/59 (expected shortcut count 16 → 17), `stage29b1cLiveCheck.mjs` 100/100.
  - `stage19LiveCheck.mjs` 55/56: the same stale Physics tool list as before this stage.
- Screenshot inspection found defects the DOM checks had passed (wrong R labels, hidden aldehyde H, overlapping diagram
  labels, unstyled button, tool description over the Library, toolbar covering a structure). All fixed and re-checked.
- The second run of the new browser check took far longer than the first (over 10 minutes with build); cause not
  established.
- Not run: full `npm test`; a network-isolated offline check (the Library adds no network request, but its lazy chunk
  and RDKit must be available from the served app). Not tested: Firefox, Safari, real touch devices, screen readers.

Screenshots, results and logs: `<home>\Documents\PocketChem-local-archive\stage29b-1e1\`.

## Cleanup
Browser profiles and previews were removed by the shared lifecycle (no run directory or process left). This stage's
screenshot cache, preview log and scratch scripts were deleted after archiving: about 2.4 MB beyond what the lifecycle
removes. The reruns refreshed the `stage29b-1c`, `1d2` and Stage 19 outputs.

## Limitations
- A representative collection, not comprehensive; the 93 added entries are unreferenced.
- No contextual Library links inside the individual tools yet.
- Filters are not part of the address.
- At 360–390px the existing navigation button truncates its subject and page names.
- Leaving the Library for a different tool restores the earlier scroll position.

## Git
Branch `stage29b-1e1-library` (no upstream), created from `9d130e8` on `stage29b-1d-undo-redo`; `origin/main`
(`b9cf668`) has not received that work. Commits: Library data, search and tests; application integration; browser
check and this handoff. Configured identity, no AI trailers. Untracked files (`CLAUDE.md`, probes,
`stage5-*`), the stash, datasets and the history backup were not touched.
