# Stage 29B-1D-1 handoff: shared Undo and Redo (2026-11-27)

Done. Nothing pushed. Keyboard shortcuts, bug reporter and Library not started.

## Git
- PR #1 (`stage10-ui-overhaul` into `main`) is merged: `origin/main` = `b9cf668`, same tree as the old branch tip
  `2c9fdaf`. The remote development branch was deleted on GitHub.
- Work is on `stage29b-1d-undo-redo`, created from `origin/main` (no upstream). Local `main` is still far behind.
- Commits: `65615b4` (history and snapshots), `83d7929` (Properties integration and browser check), then the
  commit adding this file. Configured identity, no AI trailers.
- Untracked files, the stash, local unrewritten branches and the history backup were not touched.

## Implementation
- `src/utils/history/operationHistory.ts`: bounded (20 entries), session-only, one operation at a time.
  Returning false or throwing records nothing; so does an unchanged result. `run` must not be nested.
- `src/utils/history/moleculeSnapshot.ts`: KET, canonical SMILES, stereo-group labels and page `meta`. Restore
  verifies the editor reads back the same chemistry and puts the previous drawing back if not. No SVGs or results.
- `src/components/ui/HistoryControls.tsx`: the two buttons. Their tooltips name the operation.
- `MoleculeDrawer`: optional `runOperation` and `registerHandle` (form selection, quiet restore).
- `useIncomingMolecule`: optional `runOperation`.
- `App.tsx`: Properties history, buttons in the editor header, results recomputed after a restore. Added a
  stale-run check in `analyzeMolecule` before its first state writes.

## Supported on Properties
Name or SMILES load (Replace and Add), form switching, ambiguous-name choice, identity-panel variant,
counterpart apply and "Restore original", received transfer, opening a saved analysis, Clear Analysis.

Kept per entry: drawing, name identity, form choice, and whether it had current results (if so they are
recalculated, otherwise none are shown). A change on the canvas after Undo drops Redo.

PocketChem has no paste command of its own. Text pasted into the name field is a load. Pasting on the canvas
is Ketcher's and stays in Ketcher's history.

## Adopting it in another workspace
One `OperationHistory<MoleculeSnapshot<Meta>>` per editor; wrap writes in `run`; pass `runOperation` to the
drawer and transfer hook; restore with `restoreMolecule` through the drawer handle; render `HistoryControls`
(its two CSS rules are in `styles/properties.css`; move them when a second page uses them). Ranking also has a
comparison list, which needs its own state in `meta` or its own entries.

## Verification (final build, Node v24.21.0)
- `npm run build` (includes `tsc -b`): pass.
- `scripts/tests/undoHistory29b1d.test.mjs` with the other `*29b*` and `*ersistence*` files: 282/282.
- `scripts/browser/stage29b1dLiveCheck.mjs` (production preview): 35/35, no uncaught page errors.
- Changed-file ESLint: one error, `MoleculeDrawer.tsx` set-state-in-effect, recorded before this stage.
- Not run: full `npm test`, network-isolated offline check (no network dependency was added).
- Not exercised in the browser: Add, the identity-panel variant, opening a saved analysis, a failed restore
  (unit-tested only), touch input.

Screenshots (ignored folder, inspected): `node_modules/.cache/stage29b-1d/` —
`undo-glucose.png`, `counterpart-redo.png`, `desktop-controls.png`, `narrow-controls.png`.

## Limitations
- History is lost on reload. It survives switching pages.
- Undo after hand edits goes back to before the last recorded operation; Redo returns the edited drawing.
- The name field keeps the last typed text after Undo, so it can name a different molecule from the drawing.
- Clear Analysis still remounts the editor, which resets Ketcher's own history, as before. Undo and Redo do
  not remount it.
- Panel and highlight selections are not part of history.
- A transfer arriving while a saved drawing is still being restored was an existing timing risk; an entry
  recorded then could hold an empty "before". Not reproduced or tested.

## Found, not fixed (present on `origin/main`)
**Properties reports "Stereocenters 0 / No stereocenter found" for L-leucine and β-D-glucose.** Confirmed on a
clean build of `b9cf668`. `analyzeChirality` called directly returns 1 and 5 for these (SMILES, V2000, V3000),
so the fault is likely in what the page passes it (the KET-derived molfile) or after it; cause not established.
This is a scientific-accuracy defect and should be looked at first.

Earlier defects from [HANDOFF-29B-1C.md](HANDOFF-29B-1C.md) (vitamin B12 and others) are unchanged.
