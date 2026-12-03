# Stage 29R-3: GitHub publication checkpoint

## Publication range
- Branch: `stage29b-3-spectroscopy-humanization`; remote `https://github.com/oliverong6174/PocketChem`.
- Base: merge-base with `origin/main` is `26ff9f0` (the checkpoint published in PR #2). `origin/main` has since advanced one commit, `6c0c9b6` (the PR #2 merge commit, tree identical to `26ff9f0`), so the branch is 1 behind `main` by that merge commit alone.
- Unpublished range audited: `26ff9f0..3f6bf10`, **11 commits**, 105 files (41 added, 64 modified, +6199/−869). This handoff is the 12th commit.
- Milestones present in that ancestry: 29B-1E-3 (`ee0dd3f`, `b9f4147`, `2ec15c2`), 29B-1E-4 (`ea8644a`, `4fb3abb`, `7b7fe62`, `dba4cb5`), 29B-2 (`b99df95`, `00d5186`, `75f9ebe`), 29B-3 (`3f6bf10`).

## Audit findings (no blockers)
- Added or changed lines scanned for credentials/tokens, e-mail addresses, and machine paths (`C:\Users`, `/Users`, `AppData`): **none**. Handoffs use `<local-archive>` placeholders; keep `<home>` for any future path.
- No binary files, images, screenshots, logs, browser profiles, caches or archives in the range; the largest added file is a 28 KB test. No change under `public/`, no dataset, wasm or gzip touched.
- Not published: `refs/backup/29r2-original`, `stage29b-1d-undo-redo`, other local branches, tags, stashes. Only this branch is pushed.

## Attribution verification
- All 11 commits: author and committer are the configured identity (`oliverong6174`), no `Co-authored-by`, no AI/vendor name, no session URL in any message (checked with a case-insensitive scan of the full messages, including `3f6bf10`).
- User-level Claude settings keep `attribution.commit: ""`, `attribution.pr: ""`, `sessionUrl: false`. No history rewrite was needed.

## Scientific source and distribution safeguards
- ChEBI attribution and CC BY 4.0 link remain in `LibraryPage.tsx`; ChEBI-derived structures are labelled in the visual-library data.
- The IUPAC pKa index (`public/data/pka-reference.index.json`, CC BY-NC 4.0) remains git-ignored and absent from the range; only its builder script and the non-redistribution attribution text are tracked.
- No restricted dataset introduced. The visual collections are original SVG/RDKit drawings (see 29B-1E-3 handoff); no copied textbook artwork was identified in this checkpoint audit, which was a scan of the range, not a licensing audit.
- **OpenStax AI-use permission question is still unresolved.** No OpenStax harvesting was done here; existing citations and provenance are untouched (nothing removed to conceal use).

## Verification
Reused from milestone handoffs; the counts are per-suite and **overlap, so they must not be summed as unique tests**.
- Visual collections: 1332/1332 relevant tests; 80/80 production-browser checks.
- Contextual terminology: 355/355 focused tests; 234/234 browser checks.
- Ranking: 143/143 focused tests; 57/57 browser checks (an earlier 56/56 pre-dated the last CSS prune and ESLint pass; 57/57 is the final run).
- Spectroscopy: 17/17 new + 79/79 existing; 21/21 browser checks; `tsc -b` and `npm run build` exit 0 on the final tree.
- Because Spectroscopy results were gathered through shell pipelines, this session re-ran `spectroscopy29b3`, `spectroscopy9f`, `persistenceRankingSpectroscopy` and `ranking29b2` directly with output redirected to a file: exit 0, `tests 96, pass 96, fail 0, cancelled 0, skipped 0`. That matches 17 + 79.
- No source file changed in this stage, so no new build was run. Not run: unrestricted `npm test`, historical browser suites. Offline behaviour was not re-checked (no runtime request was added in the range).

## Known limitations (unchanged, not hidden)
- Ranking: acetic and benzoic acid tie (predicted pKa ≈ 4.8); toluene scores the same as benzene for EAS.
- Spectroscopy: no aromatic out-of-plane IR bands for benzene or fused rings; spectra are heuristic predictions.
- External reference validation is incomplete; entries were compared with a subset of sources.
- Ranking experimental-pKa display was not browser-verified (needs `build:personal`).
- Historical MANIFEST-1 line-ending discrepancy persists.
- Existing Ketcher keyboard assertion is a known pre-existing issue recorded in earlier handoffs; it was not re-examined here.
- Changed-file lint: 3 errors and 1 warning in `SpectroscopyPage.tsx` (`set-state-in-effect`, exhaustive-deps) pre-existed in the baseline.

## Publication-specific corrections
None to source. Only this handoff was added.

## Push and pull request
- Command: `git push -u origin stage29b-3-spectroscopy-humanization` (no force). Remote SHA and ahead/behind counts are in the session report, since a file cannot record its own commit hash.
- PR creation URL: `https://github.com/oliverong6174/PocketChem/pull/new/stage29b-3-spectroscopy-humanization` (base `main`; merge with "Create a merge commit"; not merged automatically).

## Local state preserved
Untracked and untouched: `CLAUDE.md`, `stage5-changes.patch`, `stage5-status.txt`, `scripts/benchmarks/stage9m/rd-probe.mjs`. `scripts/tests/.probe-names.mjs` does not exist and is not tracked in any commit of this range; it was presumably removed by an earlier cleanup, and was not recreated. Stashes, optional datasets, local evidence and history backups were not touched. No browser or server was started in this session.
