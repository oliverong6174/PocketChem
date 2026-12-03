# Stage 29B-3: Spectroscopy humanization

## Recovered state
The interrupted session left `spectroscopyPresentation.ts`, a partial `SpectroscopyPage.tsx` edit (table/plot wording, arrow-key plumbing, imports not yet used) and an IR aromaticity change in `irRules.ts`. No task-owned Chrome or preview processes were running. All of it was inspected and kept; the page wiring was finished on top.

## Scientific defect
`predictRuleBasedIR` parsed a default (Kekulé) mol block, so rules that look for aromatic bonds (order 1.5) never matched: aromatic C–H was classed as vinylic and the aromatic out-of-plane rule never ran. The aromatic C–H stretch and out-of-plane rules now read a second parse of the same molecule with `kekulize: false` (same atom order). Every other rule keeps the Kekulé graph. NMR uses its own ring detection and mass spectrometry does not use bond orders for this, so neither was affected. Not changed: fused rings (naphthalene) get the stretch but no out-of-plane bands, and benzene itself gets no out-of-plane band because the rule keys on substitution patterns; these are model limits, not representation defects.

## Interface
- Axes and units come from `AXES` (δ (ppm), Wavenumber (cm⁻¹) / Transmittance (%), m/z / Relative abundance (%)); a one-line caption under each plot says what it is.
- Band positions shown to the nearest 5 cm⁻¹, m/z as integers, abundances to 0–1 decimals; the molecular ion header no longer shows the exact mass as if it were a unit-resolution value.
- IR table reduced to Band, Position (with rule range beneath), Intensity, Shape, Reason; decorative markers and repeated panel prose removed.
- Methodology moved into a collapsed "How this spectrum is predicted" block per tab, with contextual Library terms (shielding, coupling, fingerprint region, molecular ion, fragmentation, …).
- Left/Right arrow keys on a focused plot step through signals in on-screen order (a plot-local handler, no global listeners).
- Structure preview, expandable figure, transfer and highlighting are unchanged; the highlighted-structure duplicate inside the selected card was dropped.

## Not changed
Prediction engines, saved-analysis persistence, name entry and Enter behavior, ChEBI attribution, pKa distribution safeguards. No OpenStax harvesting.

## Verification
- `npx tsc -b` and `npm run build`: exit 0 on the final tree.
- Changed-file lint: same 3 errors and 1 warning as `HEAD` (pre-existing `set-state-in-effect`/exhaustive-deps in `SpectroscopyPage.tsx`); nothing new.
- `scripts/tests/spectroscopy29b3.test.mjs`: 17/17 (aromatic IR for benzene, toluene, phenol, chlorobenzene, p-xylene, pyridine, thiophene; fully substituted ring; cyclohexane, propene, acetaldehyde, ethanol; presentation helpers; Library term ids).
- `spectroscopy9f`, `persistenceRankingSpectroscopy`, `ranking29b2` suites: 79/79.
- `scripts/browser/stage29b3LiveCheck.mjs` on the production build: 21/21 (aromatic bands, axes, captions, collapsed method notes, arrow keys on IR and NMR, table highlight, whole-number m/z, Library round trip with tab and result preserved, no overflow at 1440/820/390 in both themes, no page exceptions). Screenshots inspected; the IR axis title was crowding the tick labels and was fixed.
- Not run: unrestricted `npm test`. Not checked: tablet/mobile selected-signal states beyond overflow, heteroaromatic spectra beyond IR.

## Evidence and cleanup
Before/after screenshots are in `<local-archive>/stage29b3/{before,after}`. Task-owned cache folders and two probe scripts were removed.

## Limitations
Spectra are heuristic predictions. Selected IR bands highlight the functional group when the vibration cannot be localised. On narrow screens the IR plot scrolls horizontally rather than shrinking.
