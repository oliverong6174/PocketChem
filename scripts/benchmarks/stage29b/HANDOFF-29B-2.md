# Stage 29B-2 handoff: Ranking humanization (INCOMPLETE, usage limit reached)

Local commits only; nothing pushed. `<home>` is the user folder. Branch `stage29b-2-ranking-humanization`, from `dba4cb5`
(`stage29b-1e4-contextual-library`; `origin/main` 6c0c9b6 is an ancestor).

## Done
- **Defect fixed (comparisonAnalysis.ts):** the Ranking graph comes from a Kekulé mol block, so aromatic bonds were always 0.
  Aromatic stabilization, EAS reactivity, EAS directing and SNAr reported nothing for every aromatic. They now count aromatic
  bonds from `get_molblock({kekulize:false})`. Resonance and conjugation scores are deliberately unchanged.
- **Presentation module** `src/utils/ranking/rankingPresentation.ts`: direction phrase per mode ("Strongest acid first"), what each
  value is (estimated pKa, relative index with no unit, predicted, computed, group-contribution estimate), tidier headlines,
  inline Library links (max two per reason), tie wording from the existing tolerance.
- **UI:** `src/components/ranking/RankingResults.tsx` and a restructured `RankingPage.tsx`: choose comparison, add molecules,
  results. Molecules show the name they were entered by (optional `name` in saved results), add/edit/replace/remove are separate,
  Undo/Redo (bounded 20, shared registry shortcuts, Properties and Ranking), two-molecule comparison from existing factors,
  details in disclosures, measured pKa line from the optional index (absent in the default build), mobile order.
- **Tests:** `scripts/tests/ranking29b2.test.mjs` 38/38 (includes >99-atom cation/anion/radical checks and fixtures).
- **Browser:** `scripts/browser/stage29b2LiveCheck.mjs` was 56/56 on the production build BEFORE the last CSS prune and eslint
  fix. Before screenshots: `<home>\Documents\PocketChem-local-archive\stage29b2\`.

## Not done / unverified
- The dead-CSS prune (48 rules removed from App.css) and the lint fix were NOT rebuilt or rechecked in a browser. Rebuild, rerun
  the live check and look at screenshots first.
- Not run: affected existing suites (ranking9f/9g, persistenceRankingSpectroscopy, shortcuts29b1d2, contextual29b1e4, library,
  functionalGroups), full changed-file lint, after screenshots in the archive, cleanup of `node_modules/.cache/stage29b2*`.
- Not implemented: highlighted atoms (no reliable mapping), pairwise logic beyond existing factors.
- Measured-pKa display not browser-tested (needs `build:personal`).

## Model limitations seen (not changed)
Acetic and benzoic acid tie at pKa ≈ 4.8 (measured 4.76 vs 4.20); toluene equals benzene in EAS (alkyl is not a tabulated EDG);
cation/anion/radical headlines show a site type, not a number.
