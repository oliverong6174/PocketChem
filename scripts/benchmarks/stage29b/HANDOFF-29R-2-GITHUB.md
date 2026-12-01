# Handoff 29R-2: GitHub synchronization (2026-12-01)

Done. `stage29b-1e1-library` is on GitHub. Not merged; no pull request created. No feature work.
`<home>` is the user folder.

## Branch and range
| Item | Result |
| --- | --- |
| Branch | `stage29b-1e1-library`, tracking `origin/stage29b-1e1-library` |
| Remote `main` | `b9cf668`, an ancestor of the branch (0 behind). Unchanged |
| Published | 22 development commits, then the commit adding this file (23). Linear, no merges |
| Tip before this file | `d7e211b94519bf7758cc1b7583853416257cfe2b`, confirmed on the remote after the first push |
| Final HEAD | The commit adding this file |
| Contents | 1D, 1D-1A, 1D-1B, browser cleanup, 1D-2, 1D-3, 1E-1, 1E-2; `stage29b-1d-undo-redo` work is included |
| Pull requests | #1 (`stage10-ui-overhaul`) merged earlier; none open |

Branch: <https://github.com/oliverong6174/PocketChem/tree/stage29b-1e1-library>
Create the pull request: <https://github.com/oliverong6174/PocketChem/compare/main...stage29b-1e1-library?expand=1>
Merge it with **Create a merge commit**.

## Publication correction (approved before it was made)
Five unpublished handoffs contained the local user folder path. It was replaced with `<home>` and the affected
commits were rebuilt. Only those five lines differ; messages, authors, committers and dates are identical. No published
commit changed. The 10 commits before `293cffd` kept their hashes.

Older handoffs and reports still name the original hashes:

| Original | Published | Original | Published |
| --- | --- | --- | --- |
| `293cffd` | `924f17b` | `9d130e8` | `7df50b8` |
| `d96a3f3` | `913c42c` | `054da49` | `ecc4f97` |
| `50c1b96` | `a826f83` | `691a277` | `b32dcc9` |
| `1a0e466` | `07ddec8` | `4ab7a33` | `4bb4ae0` |
| `cd2cf6a` | `029f92d` | `250fe91` | `a06e8d1` |
| `2b8ea17` | `06980ba` | `e2112d2` | `d7e211b` |

The originals are kept locally at `refs/backup/29r2-original`. **Do not push** that ref or the local
`stage29b-1d-undo-redo` branch: both still hold the original commits. The unrewritten branches listed in
[HANDOFF-29R-GITHUB.md](HANDOFF-29R-GITHUB.md) must still not be pushed either.

## Audit (all 22 commits and their 155 new blobs)
- No tokens, private keys or assigned secrets. The only email and user paths left are test fixtures
  (`user@example.com`, `someone`).
- Only `ts`, `tsx`, `mjs`, `css` and `md` files; the largest is `App.tsx` (129 kB). No images, logs, profiles, caches,
  datasets, documents or harvested source files.
- The commit author address is the configured identity, already present in published history.

## Commit attribution
- Author and committer are `oliverong6174` on every commit.
- No Claude, Anthropic or AI trailers, signatures or promotional text. "CLAUDE" appears in three handoffs only as the
  name of the untracked `CLAUDE.md`.
- User settings: `attribution.commit` and `attribution.pr` were already empty; `sessionUrl: false` was added. Other
  settings unchanged. No project settings file or commit hook exists.

## Library sources and licensing
- 624 entries, 624 unique ids and names. 418 have a source (409 reference rows and 9 constants); 206 say that no
  external reference has been checked.
- `referenceData.ts` holds only a source key, a page and the term (39 characters at most). No passages. The ~115-character
  excerpts used for verification were not committed.
- Overlap check against the 407 archived excerpts (`source-matches.json`): six shared runs of 7–10 words, all standard
  scientific phrasing (for example "angle of reflection equals the angle of incidence"). This does not cover excerpts
  from the second reading pass or the key-equations pages, which were not archived, or sources never harvested.
- Entry text is written for PocketChem. OpenStax is CC BY-NC-SA 4.0 and the IUBMB and IUPAC-IUB pages state no open
  licence: they are cited, not redistributed. Citing them would not permit copying their text.
- Each source is shown per entry with what it covers ("Core definition of …", "Equation", "Name and symbols of …").
  Explanations, examples, limitations and structures are not covered. Nothing is presented as expert-reviewed.
- `THIRD-PARTY-NOTICES.md` was not changed.

## Dataset safeguards
- `public/data/pka-reference.index.json` (CC BY-NC 4.0) is ignored, untracked and in no published commit.
- Default build: the guard removed it and `dist/` holds no pKa file. `restrictedData.mjs` is unchanged.

## Verification (Node v24.21.0)
- `npm run build` (TypeScript and production build) on the published tree: passed.
- Library tests and `reproducibilityManifest27.test.mjs`: 44/45. The failure is `MANIFEST-1`.
- `MANIFEST-1`: all three datasets' `HEAD` blobs match the manifest hashes; the working copies do not, because
  `core.autocrlf=true` checks them out with CRLF. Hashes were not changed. Possible later fix: `eol=lf` for
  `scripts/reference/**`.
- Reused, not repeated: 948/948 relevant tests, 46/46 production-browser checks, changed-file lint
  ([HANDOFF-29B-1E-2.md](HANDOFF-29B-1E-2.md)).
- Not run: full `npm test`, lint, browser or offline checks.

## Remaining limitations
- 206 entries and many equations await a reference check; no expert review.
- Short quoted excerpts, including CC BY-NC-SA text, remain in older benchmark files already published. Review before
  commercial use.
- The app names ChEBI but shows no licence or link; the notices record both.
- Loading the engine in tests prints "Functional Group Validator: 3 errors, 39 warnings". Functional-group sources did
  not change in this range; not investigated.
- The Library, reporting and shortcut limitations in the 29B handoffs still apply.

## Preserved
Untracked files (`CLAUDE.md`, two probes, `stage5-*`), the stash, local branches, the history backup, local datasets and
`PocketChem-local-archive` were not changed. No browser was started. Temporary audit scripts are in the session
scratchpad only.
