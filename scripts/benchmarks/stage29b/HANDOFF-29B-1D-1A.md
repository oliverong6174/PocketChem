# Stage 29B-1D-1A handoff: stereochemistry regression and history corrections (2026-11-28)

Done. Nothing pushed. Keyboard shortcuts, bug reporter and Library not started.

## Stereocentre regression: root cause
- Ketcher labels every wedge origin with an enhanced stereo group (`stereoLabel: "abs"`, or `&n`/`orn`).
- `ketMoleculeToV3000` writes that as an `MDLV30/STE...` collection (kept on purpose since 29B-1C).
- RDKit's `get_molblock()` writes **V3000** for a molecule with such a group.
- PocketChem's block parsers read **V2000 only**, so they saw zero atoms.

So name resolution, import, KET, SMILES and async state were all correct; the loss was in parsing RDKit's block.
It was wider than the count: for any stereodefined drawing, stereocentres, atom/bond annotation and resonance were
empty. Given the same block, structure-derived naming returned "Not available" and conformation 2D coordinates were
replaced by a placeholder line. The earlier "analyzer returns 1 and 5" results used blocks without the group.

## Corrections
- `src/utils/v2000Molblock.ts`: gives parsers a V2000 block (same atom order, coordinates, wedges) and reads the
  racemic/relative groups from RDKit's V3000 block. Used by chirality, annotation, resonance, naming and
  conformation graph.
- A centre in a `&` or `or` group keeps the drawn descriptor but is labelled
  ("atom 5: S as drawn (relative)"). Absolute and unspecified centres are as before.
- `PROPERTIES_ENGINE_VERSION` 2 to 3: saved results from the defect are flagged as older, not recomputed.

## Name field after Undo/Redo
- Each history entry now keeps the typed text that produced its drawing (`meta.submitted`). A form switch keeps the
  original search text.
- The field is rewritten only while it shows the last submitted text or is empty (`utils/history/nameField.ts`).
  Unsubmitted text stays.
- A drawing that did not come from typed text (panel variant, counterpart, transfer, opened analysis, canvas edit)
  restores an empty field, not another molecule's name.
- History design unchanged (20 entries, session only, one operation at a time). The 29B-1D-1 stale-analysis check
  and restore path are unchanged.

## Independent chemical validation
Literature CIP assignments, per atom, through the KET-to-V3000 path (`stereoGroupAnalysis29b1d1a.test.mjs`) and as
displayed in Chrome: glycine 0; L-alanine S; L-leucine S; D-leucine R; L-cysteine R; L-threonine 2S,3R;
L-isoleucine 2S,3S; open-chain D-glucose 2R,3S,4R,5R; alpha-D-glucopyranose five; beta-D-glucopyranose five;
benzene 0; unspecified leucine and glucopyranose give potential centres with no descriptor. No counts or
descriptors are hardcoded in the app.

## Verification (Node v24.21.0)
- `npm run build` (includes `tsc -b`) and `npm run build:personal`: pass.
- `*29b*`, `*ersistence*`, `stereo9*`, `conformation*`, `analysisLibrary*`, `ketIdentity*` tests: 571/571.
- `scripts/browser/stage29b1d1aLiveCheck.mjs`, final script, default build: 33/33, no uncaught page errors.
- Same check with `PERSONAL=1` on the personal build: 32/33 with an earlier selector; the one failure was the
  native-undo step (script clicked Ketcher's hidden button), fixed afterwards and not rerun on that build.
  Experimental pKa after Undo passed there. The default build correctly shows estimates only.
- Changed-file ESLint: the one `MoleculeDrawer.tsx` set-state-in-effect error recorded before this stage.
- Not run: full `npm test`, `stage29b1dLiveCheck.mjs`, network-isolated offline check (no network dependency added).

Browser coverage added: identity-panel variant (norvaline), opening a saved analysis, form switch, experimental pKa,
Ketcher's own Undo after a canvas atom, touch Undo/Redo at 390 px (CDP touch emulation, not a physical device).

**Add:** Properties has no Add button (it does not pass `nameInputMode="add-or-replace"`), confirmed in the browser.
The 29B-1D-1 handoff was wrong to list Add as supported there; Add with history has nothing to exercise until
another workspace adopts history.

Screenshots (ignored folder): `node_modules/.cache/stage29b-1d1a/` (`l-leucine*`, `beta-glucopyranose*`,
`unspecified*`, `relative*`, `undo-glucose*`, `redo-leucine*`, `touch-undo*`).

## Limitations and open findings
- Structure-derived names ignore enhanced stereo: a racemic or relative drawing is still headed "(S)-...".
- The stereocentre filter misses centres in long repeating chains: a 30-residue alanine oligomer from plain SMILES
  gives 19, while RDKit tags 30. Separate from this defect, not changed.
- The ranking parsers (`comparisonAnalysis`, `environmentGraph`) still call `get_molblock()` directly. No current
  path was found that gives them a drawing's molblock; they would need the same helper if one did.
- After a non-history-restoring load (panel variant etc.) the field still shows the earlier text, as before.
- One browser run had a `window.ketcher.getSmiles()` call exceed 45 s after a mistimed script step; later full runs
  did not. Not diagnosed.
- Earlier 29B-1C defects (vitamin B12 and others) are unchanged.

## Git
Branch `stage29b-1d-undo-redo` (no upstream), on top of `42fd82b`: the stereo fix, the name-field fix, then the
browser check and this handoff. Configured identity, no AI trailers. Untracked files, stashes, optional datasets and
the history backup were not touched.
