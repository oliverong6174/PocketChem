# Stage 29B-1E-4 handoff: contextual Library terms and the acyl azide name (2026-12-02)

Done. Local commits only; nothing pushed. `<home>` is the user folder.

## Starting checkpoint
`origin/main` had moved to `6c0c9b6` (the merge of PR #2); its tree is identical to the published `26ff9f0`, so the
`stage29b-1e3-visual-library` work (`ee0dd3f`, `b9f4147`, `2ec15c2`) was cleanly ahead of it. The new branch
**`stage29b-1e4-contextual-library`** was created from `2ec15c2`. No backup ref or unrewritten branch was used; the stash,
earlier branches and the untracked files (`CLAUDE.md`, probes, `stage5-*`) were left alone. The registry has **628 entries**
(624 plus the four groups added in 1E-3). The bundled ChEBI index is format v3; the v1/v3 note in `CLAUDE.md` is out of date.

## Architecture
- `src/utils/library/contextTerm.ts` (no DOM): `contextCard(id)` returns the entry's own name, definition, equation and at
  most one drawing (its structure, its diagram, or the picture the Library keeps for the entry itself), or `null` for an id
  that names no entry. It never substitutes another entry. No definition is written in a tool.
- `src/components/library/LibraryTerm.tsx`: `<LibraryTerm id="gc-gibbs">label</LibraryTerm>`. A button (`aria-haspopup="dialog"`,
  `aria-expanded`) that opens a portalled panel (`role="dialog"`, named for the entry). `LibraryTermCard.tsx` (lazy) draws
  the content with the Library's own `Structure`, `Diagram` and `Tile`; `termRegistry.ts` loads the collection on first use,
  so the main bundle does not carry it (the registry stays its own 175 kB chunk). Until the entry is known, or when the id is
  unknown, the label is ordinary text.
- `KeyFigures` items accept `term`; most result labels use that. Headings and sentences use `LibraryTerm` directly.
- `Navigation.openLibraryEntry(id, opener)` (new) is provided by `App.tsx` through the existing context.

## Routing and state preservation
Open in Library reuses `openLibrary`: `#/library/<id>`, the tool stays mounted and hidden behind it, scroll is saved. Back
(button or browser Back) shows the same tool, restores scroll and now focuses the originating term. Nothing recalculates:
the check below counts DOM mutations of the analysis status (0) and confirms the result block is the same node.

## Interaction and accessibility
- Click, touch, Enter and Space open it; the term is a real button with a visible focus ring. Hover is not required.
- Focus moves to the panel; Tab cycles its two buttons; Escape (the shared layer registry, no new keyboard listener),
  a press outside, the term again or Close dismisses it and focus returns to the term. One panel at a time.
- As with any menu in the shared registry, background shortcuts wait while a panel is open (Ctrl+K does nothing until it is
  closed). Escape priority between layers is the registry's existing behaviour; a dialog cannot be opened over a panel
  because pressing outside closes the panel first.
- Placement: below the term, above it when that fits and below does not, clamped under the sticky header (`--shell-h`) and
  the screen edges, scrolling inside when short; the actions stay visible. At 560 px and narrower it is a bottom sheet.
- Styling: a dotted underline (solid, accent-coloured when open), no icon or badge. The rule is doubled (`.lib-term.lib-term`)
  because tool rules such as `.pr-overview-science button` otherwise gave terms padding and a gap.

## Coverage: 97 locations, 86 entries
| Subject | Locations | Where |
| --- | --- | --- |
| Organic Chemistry | 24 | Properties 14 (overview, annotation cards, descriptor tiles, Acid/base and Aromaticity panels), Spectroscopy 7, Conformations 3 |
| General Chemistry | 25 | Acid–base 3, Atomic 1, Bonding 5, Electrochemistry 4, Equilibrium 3, Kinetics 4, MO 2, Thermodynamics 3 |
| Physics | 23 | Circuits 2, Collisions 3, E-field 2, Induction 4, Interference 2, Magnetic 2, Optics 2, RC 2, Waves 4 |
| Biology | 13 | Cell death 2, Dogma 1, Genetics 3, Membranes 3, Regulation 1, Transcription 1, Translation 2 |
| Biochemistry | 12 | Enzymes 5, Amino acids 1, Metabolism 6 |

Not linked because they do not appear on a tool screen: torque, electric flux, genomic imprinting, X-chromosome
inactivation, hyperconjugation, steric hindrance, inductive effect (Ranking's humanization is a later stage). pKb has no
entry. Tab buttons, radio labels and other controls were left alone.

## Azide naming and validator
- Cause: the acyl azide suffix names the N3 group, but the nitrogen on the carbonyl carbon was also built as an "azido"
  substituent. It is now consumed like an acid halide's halogen (a single bond from a carbonyl carbon to a nitrogen that
  begins an N–N–N chain; no acetyl-specific rule). Results: acetyl azide **ethanoyl azide** (both drawings), propanoyl azide,
  2-azidoethanoyl azide, 2-methylpropanoyl azide.
- Second defect found: `R–[N−]–[N+]#N` was read as an amine with a stray nitrogen and refused by the naming guard
  (ethyl azide "Name not available"). An azide nitrogen is no longer a simple amine; both drawings now give
  `azidoethane`, `azidobenzene`, `2-azidopropane`. Amines, acyl chlorides and esters are unchanged (tested).
- Benzoyl azide remains "Name not available" (an aromatic acyl pattern the namer never had): honest fallback, not changed.
- Validator: the two "Azide" definitions are intentional (one per resonance form). `FunctionalGroupPattern` gains
  `alternateDrawingOf`; a repeated name is accepted only when the later definition declares it, names the same group and
  detects with a different pattern. Undeclared repeats, repeated patterns, a declaration naming another group and a
  declaration on the first definition remain errors (tested). Validator: **0 errors, 39 warnings** (was 1 error).
  The warnings are unchanged.

## Scientific reference safeguards
No OpenStax page was fetched, harvested or newly cited; existing citations and provenance records are untouched. No new
reference was needed (the stage reuses canonical entry text). The OpenStax decision from the 1E-3 handoff is still open.
Nothing here is expert-validated.

## Additional usability improvements
Panel actions stay visible when a tall explanation scrolls; the panel chooses the side that fits; focus returns to the term
after Back; the tile label no longer shows a padded gap; coarse pointers get a larger touch target without changing layout.

## Verification (Node v24.21.0)
- `npm run build` (tsc -b and vite build): pass. Changed-file ESLint: clean, except 3 `set-state-in-effect` errors in
  `SpectroscopyPage.tsx` that exist at HEAD (lines shifted by one).
- Focused tests: **355/355** (nomenclature 9f/9i/9j, name equivalence, identity, name resolver, functional groups, Library
  1E-1/2/3, concept relations and search, property sections, stereo naming and identity, name field, and the two new
  files: `contextual29b1e4.test.mjs` 10 tests and `azide29b1e4.test.mjs` 12). Log in the archive.
- Production Chrome, `scripts/browser/stage29b1e4LiveCheck.mjs`: **234/234**, no uncaught errors. For 13 terms across the
  five subjects (a benzene analysis with its drawing, a changed numeric input, equation, structure, diagram and drawing
  illustrations) it opens, checks the dialog name, position, focus and the equation or illustration, closes with Escape,
  reopens with Enter and Space, opens the Library entry (address and identical definition), returns, and compares focus,
  inputs, the drawing, undo/redo state and the analysis result. Also: one panel at a time, outside press, toggle, shortcut
  suspension, placement under the header and near the bottom, dark theme, and 390 px (light, dark) and 360 px bottom
  sheets with touch taps and touch-sized buttons.
- Screenshots were inspected: the first run showed a panel cut off at the bottom and terms with a padded gap; both fixed
  and rechecked.
- Not run: full `npm test`, historical browser suites, Firefox, Safari, real touch devices, screen readers, a
  network-isolated offline run (the Library chunk is local; nothing new is fetched). The invalid-id path is covered by unit
  tests only (a production page has no invalid ids).

Evidence: `<home>\Documents\PocketChem-local-archive\stage29b-1e4\` (`screenshots\`, `browser-results.json`,
`relevant-tests.log`, `azide-names-after.txt`).

## Cleanup
The shared lifecycle removed its Chrome profile and preview. The screenshot cache (about 1.8 MB), scratch probes and
build log were deleted after archiving. Dependencies, `dist`, datasets, personal browser data, earlier evidence, the stash,
backup refs and unrelated untracked files were not touched.

## Remaining limitations
- 97 locations is a first pass; many other labels (and Ranking, Reactions, Synthesis text built from data) are not linked.
- The panel shows the entry's definition as written; long definitions are not shortened.
- One drawing per panel; entries whose pictures are secondary (for example VSEPR shapes) show none.
- 206 entries still await a text reference (unchanged).

## Git
Branch `stage29b-1e4-contextual-library`, from `2ec15c2`. Commits: `ea8644a` (azide naming and validator), `4fb3abb`
(component, navigation, styles, Properties and annotation terms), `7b7fe62` (tool integrations), then the commit adding the
browser check and this file. Configured identity, no AI trailers; user settings keep `attribution.commit` and
`attribution.pr` empty and `sessionUrl: false`. Nothing pushed.
