# Browser-testing cleanup and temporary-file lifecycle (2026-11-28, finalised 2026-11-29)

Test infrastructure only. No file under `src/` or `public/`, no dependency and no dataset changed.

## Commits (branch `stage29b-1d-undo-redo`, not pushed)

- `713139e42ae8560ebd47f1a118559740a016f4a9` `test(browser): one lifecycle owns every headless run and cleans up after it`
- This handoff is committed on top of it as a separate docs commit.

## Automatic cleanup

`scripts/browser/lib/lifecycle.mjs` owns every headless browser run: `lib/chrome.mjs` and the scripts using it, the
seven scripts that started Chrome themselves, and `scripts/benchmarks/stage9l/browser-check.mjs`.

- One directory per run, `<temp>/pocketchem-browser-run-XXXXXX`: Chrome profile, Chrome's own TEMP files, `owner.json`.
- It is removed, and Vite preview and the Chrome process tree are killed, on `stop()`, normal exit, uncaught error,
  `process.exit`, Ctrl+C or a termination signal, and the run deadline (30 minutes; `BROWSER_CHECK_TIMEOUT_MS`).
- A force-killed script can run no handler. Its directory is removed by the next browser run.
- Preview logs: `node_modules/.cache/pc-logs/preview-<port>.log`, one per port, overwritten.
- `lib/interact.mjs` sessions delete the previous `failure.png` and `results.json` before a run.
- Screenshot defaults that pointed at the system temp directory now point at `node_modules/.cache/`
  (`stage10Shots` → `pc-shots10`, `stage11LiveCheck` → `pc-live11`, `multicatalyticLiveCheck` → `pc-multicatalytic`).
- `multicatalyticLiveCheck --keep-open` waits for Ctrl+C (or the deadline), then cleans up.

### What the sweep may touch

- Only real directories named `pocketchem-browser-run-*` with a readable `owner.json` whose PID no longer exists.
- It kills only processes with a `--user-data-dir` inside that directory's `profile`, and on Windows only if named
  `chrome.exe`, `msedge.exe` or the `CHROME_PATH` file name.
- `stop()` does not `taskkill` a child that has already exited, since its PID can be reused.
- `owner.json` is deleted last, so a partly removed directory is retried by a later run.

## Review fixes (2026-11-29)

Each had a failing test first, except the last.

- The sweep killed any process whose command line mentioned the run directory (an editor, a shell).
- `stop()` ran `taskkill` on the PID of an already-exited child.
- A failed removal could delete `owner.json` first, so no later sweep would ever remove the directory.
- `--keep-open` did not print a harness error while it waited (no test).

Also, without their own tests: only `ESRCH` now counts as "owner gone", owner PIDs must be positive, non-directories are
ignored, and the sweep makes a second kill pass if removal fails.

## Verification

- `browserLifecycle.test.mjs` (10 tests, no Chrome needed) and `cdpTimeout29b1c.test.mjs`: 12/12. One test is
  Windows-only and takes about 35 s. ESLint clean on `scripts/browser` and the lifecycle test.
- Real Chrome: an orphaned headless Chrome (11-12 processes) in a private base directory was swept with 0 processes and
  0 directories left in 13 of 14 runs, the last 3 with the committed code. See the first limitation below.
- `stage9l/browser-check.mjs` (against the existing `dist/`, not rebuilt): 4 checks pass, then
  `Timed out: reaction predictions`. The unmodified `HEAD` script gave the identical result. No run directory or profile
  was left. Its tracked evidence files were restored after the runs.
- From the 2026-11-28 session (before the review fixes, not repeated): real Chrome success, thrown error, deadline and
  force-kill cleanup; `stage9nLiveCheck` 35/35; `stage10Shots` completed; `restrictedData29b1c.test.mjs` passed.
- `mechanismLiveCheck`, `reactionsStereoLiveCheck`, `stage9fLiveCheck` and `multicatalyticLiveCheck` failed identically
  with their `HEAD` versions (2026-11-28). `stage11LiveCheck` 46 passed, 8 failed, with no `HEAD` baseline.
- Not run: full `npm test`, `npm run build`, offline checks.

## MANIFEST-1 (confirmed, not fixed)

`reproducibilityManifest27.test.mjs`: 6/7, `MANIFEST-1` fails. The three datasets are unmodified, and their `HEAD` blobs
hash to the values in the manifest. `core.autocrlf=true` checks them out with CRLF, so the working-copy hashes differ.
It comes from line endings on this checkout, not from any change here. Possible fix, in separate work: mark
`scripts/reference/**` as `eol=lf` in `.gitattributes`, or normalise line endings before hashing.

## Local archive

`<home>\Documents\PocketChem-local-archive\` (1.7 MB, outside the repository, never commit):

- `stage27-reference-sources/`: 15 files moved from temp (CIAAW and NIST text, Europe PMC downloads, two scratch
  scripts). Redistribution terms not reviewed. `PMC9808579.txt` is an HTTP 500 response, not an article.
- `pc-live11/`: 4 final screenshots moved from temp.
- `README.md`, `SHA256SUMS`. The 19 copies were byte-compared with the originals before those were deleted.

## Removed

- 2026-11-28: about 173 MB of earlier obsolete artifacts and 374 MB of that session's verification artifacts.
- 2026-11-29: the temp originals of the archived files, and this session's test directories, preview log, stage9l
  `browser-pid.txt` and scratch scripts.

## Preserved

- In `node_modules/.cache`: milestone screenshots (`pc-live12`–`pc-live28`, `pc-live16c`, `pc-shots24`, `stage29b-1*`),
  `pka-raw`, `s27logs`, the final and red/green `stage29b-*.log` files.
- `dist/`, dependencies, the stash, and untracked repository files (`CLAUDE.md`, `scripts/tests/.probe-names.mjs`,
  `scripts/benchmarks/stage9m/rd-probe.mjs`, `stage5-changes.patch`, `stage5-status.txt`).

## Left because ownership is unclear or belongs to something else

`scoped_dir*`, `chrome_BITS_*`, `tmp-*.xpi`, `n1*smoke*`, `tmp.*`, `e.mjs` and other projects' files in temp.

## Remaining limitations

- In 1 of 14 real-Chrome sweeps, 2 processes were still listed 2 s after the sweep and the profile could not be removed
  (`EPERM`). They had exited when checked later. The cause was not established and it did not recur; the second kill
  pass and keeping `owner.json` were added afterwards.
- The evidence in `node_modules/.cache` would be deleted by `npm ci`. It was not moved.
- Ports are fixed per script, so two copies of one script cannot run at once, and a check could connect to whatever
  already holds its debug port.
- A reused owner PID makes the sweep keep a stale directory (the safe direction).
- macOS/Linux cleanup is untested; the `pkill` path there does not filter by process name.
