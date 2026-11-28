# Stage 29B-1D-1B handoff: final stereochemical safeguards (2026-11-28)

Done. Nothing pushed. Keyboard shortcuts, bug reporter and Library not started.

## Stereochemical naming

Naming read the editor's plain SMILES, which cannot carry enhanced stereo groups, so racemic and relative
drawings were headed "(S)-...". `analyzeNomenclatureAndProperties` now also takes the drawing's Molfiles
(Properties and Spectroscopy pass them); `utils/nomenclature/stereoStatus.ts` classifies their groups.

| Drawing | Heading | Note under heading |
| --- | --- | --- |
| Absolute | as before, "(S)-..." | none |
| Unspecified | as before, no descriptor | existing "Stereochemistry unspecified" where applicable |
| One & group holding every assigned centre | "rac-..."; with several centres "rac-(2S,3R)-..." | racemic |
| One or group holding every assigned centre | "rel-..." / "rel-(2S,3R)-..." | relative |
| Mixed or unsupported groups | no R/S (E/Z kept) | mixed or unsupported |
| Meso compound in a & or or group | as absolute (it is its own mirror image) | none |

Also, for racemic, relative and mixed drawings:
- Exact-stereo common identities (D-sugars and others) are not used.
- A database name is kept only when the database structure carries the same kind of group.
- Per-centre lines keep "S as drawn (racemic)" from 1D-1A.

## Enhanced stereo-group preservation
- `ketIdentityKey` (saved-result and restore identity) dropped the groups, so changing absolute to racemic looked
  like no change. It now appends them. Keys without groups are unchanged; `identityKeyMatches` lets structures
  saved before this stage still restore.
- Copy/transfer, history snapshots and the KET to V3000 conversion already kept the groups; unchanged.
- `PROPERTIES_ENGINE_VERSION` 3 to 4: earlier saved results are flagged as older, not recomputed.

## Long-chain finding
Not a stereochemistry or traversal-depth problem. **V2000 bond lines were split on whitespace.** Atom numbers are
3-column fields, so above 99 atoms they touch ("100101") and bonds were misread.
- Input check: alanine oligomers with every alpha carbon specified; RDKit assigns one S per residue.
- Before: correct up to 19 residues, 19 centres at 20, 30 and 45 (18 when drawn without configuration).
- Six parsers were affected: chirality, atom annotation, resonance, and ranking anion, cation and radical stability.
  All now use `v2000BondFields`. Other V2000 readers found already read by column.
- After: exactly the input's centres at 5, 19, 20, 30 and 45 residues, with and without configuration.

No counts are hardcoded in the app. The simplified CIP ranking (depth 4) was not changed or validated here: it
did not limit these peptides, which is no guarantee for other long or symmetric structures.

## Verification (Node v24.21.0)
- `npm run build` (includes `tsc -b`) and `npm run build:personal`: pass.
- Affected test files (`29b`, persistence, stereo, conformation, analysis library, ranking, naming, name resolution,
  transfer, spectroscopy, resonance, V2000): 771/771.
- New: `stereoNaming29b1d1b.test.mjs` (8), `v2000BondColumns29b1d1b.test.mjs` (6). Seen failing before the fixes.
- `scripts/browser/stage29b1d1aLiveCheck.mjs`, extended with headings and a 20-mer: default build 41/41, personal
  build 41/41, including Ketcher's native Undo and experimental pKa after Undo. No uncaught page errors.
  `dist` was left as the default build.
- Changed-file ESLint: only errors that already exist at the previous HEAD (`SpectroscopyPage.tsx`,
  `stereoNomenclature.ts`, `MoleculeDrawer.tsx`).
- Not run: full `npm test`, `stage29b1dLiveCheck.mjs`, network-isolated offline check (no network dependency added).

## Remaining limitations
- Reactions, Multi-Step and Multi-Catalytic name molecules from SMILES that has already lost the groups, so a
  racemic or relative reactant drawing can still be labelled "(S)-..." there. The reaction engines do not model
  enhanced groups either.
- Spectroscopy passes the groups to naming but was not checked in the browser.
- Drawings with several separate molecules: the heading uses every molecule's groups, but the stereocentre lines
  come from SMILES and show no "as drawn" qualifier.
- Mixed groups get no full name (no "RS"/"R*" locant notation).
- The three ranking stability parsers and resonance have no direct test above 99 atoms; they share the tested reader.
- The ranking parsers (`comparisonAnalysis`, `environmentGraph`) still call `get_molblock()` directly (1D-1A note).
- Earlier 29B-1C defects (vitamin B12 and others) are unchanged.

## Git
Branch `stage29b-1d-undo-redo` (no upstream), on top of `43e509e`: the naming fix, the bond-column fix, then the
browser check and this handoff. Configured identity, no AI trailers. Untracked files, stashes, optional datasets and
the history backup were not touched.
