# Stage 29B-1D-3 handoff: integrated problem reporting (2026-11-30)

Done. Nothing pushed. Library and Ranking redesign not started. No real issue was submitted.

## Reporter
- Header bug button (960px and wider) or "Report a problem" in the navigation sheet (narrower), on all five subjects.
- Dialog (`src/components/shell/BugReportDialog.tsx`): category (the six requested), title and description (required),
  steps and expected behavior (optional, collapsed), "Include diagnostics" (off by default).
- "Preview report" shows the exact text, then Back, Copy report, Open on GitHub.
- Closing by any route keeps the draft in memory until Clear or a page reload. It is never stored.
- Pure logic: `src/utils/bugReport/report.ts` (text and link), `diagnostics.ts` (diagnostic record).

## Shortcut
**Alt+Shift+P** (Option+Shift+P on macOS), listed under General in the reference.
- Alt+Shift+B was rejected: Chromium uses it to focus the bookmarks bar. Alt+Shift+R is an Edge Immersive Reader command.
- A web search found no default browser binding for Alt+Shift+P. Headless key events bypass browser accelerators, so
  this is not tested against a real browser's own shortcuts.
- Inactive in text fields, in the structure editor and over another dialog or menu.
- The registry now accepts Alt combinations. When Alt changes the character (macOS, non-Latin layouts) the physical
  key is used; a different Latin letter does not match. No new key listener.

## GitHub integration
- Issues are enabled on `oliverong6174/PocketChem` (public; checked with `gh api` on 2026-11-30).
- The link is `issues/new?title=…&body=…`. No credentials, no API call, no backend. The person submits on GitHub.
- Over 7,000 characters: title-only link plus Copy report. Offline: no link, Copy report remains.
- Clipboard refused: the preview text is selected for manual copying (not exercised in a browser).
- The dialog says issues are public and an account is needed, and never says a report was sent.
- No labels or issue template.

## Privacy and diagnostics
Included only with the checkbox, and shown line by line before preview:
`Build` (short commit, `+local` if tracked files differed; omitted without Git), `Subject`, `Workspace` (tool name),
`Browser` (family and major version), up to three `Recent error` lines.
- An error line is the error type and, when a stack frame is available, bundle file name and position. Messages are
  never kept, because they can quote typed or drawn input.
- `main.tsx` observes `error` and `unhandledrejection` into memory only, without suppressing them. Nothing is sent or
  stored. Errors inside the isolated Ketcher frames are not observed.
- The reporter does not read structures, saved analyses, storage, cookies, clipboard or the URL. A source test guards
  this, and the browser check confirms the molecule on screen is absent from the report.
- Whatever the person types is published as typed once they submit.

## Fix found by the browser check (pre-existing)
`?` pressed while any dialog was open (the shortcut reference too) opened Ketcher's help page on github.com in a new
tab: the registry left the key unconsumed there. It is now consumed. Typing `?` in fields is unchanged.

## Ketcher "process is not defined": investigated, deferred
Reproduced on the production build (`x`, `j`, `f` with nothing focused: three exceptions). With a temporary `process`
object defined in the probe page only, the same key gives `AssertionError: undefined == true` from a `ketcher-core`
hotkey handler: the ReferenceError comes from the Node `assert` polyfill while it builds that failure. A `process` shim
would only rename the exception. A real fix means patching `ketcher-core` or removing its macromolecule document
listeners. Nothing changed.

## Verification (Node v24.21.0)
- `npm run build` (includes `tsc -b`): pass. `build:personal` not run.
- Changed-file ESLint: clean.
- Test files matching `29b|shortcuts|bugReport|ersistence|analysisLibrary|conceptSearch19|conceptRelations19|browserLifecycle|Platform`:
  898/898. New `bugReport29b1d3.test.mjs` (18), seen failing first.
- Production Chrome, built from `2b8ea17`:
  - `stage29b1d3LiveCheck.mjs` (new): 52/52, no uncaught page errors (the one deliberate error is excluded).
  - `stage29b1d2LiveCheck.mjs`: 59/59. Its expected shortcut count went from 15 to 16.
- Offline: only the reporter's fallback, with Chrome's network emulation. No network dependency was added.
- Not run: full `npm test`, other browser suites. Not tested: Firefox, Safari, real macOS keys, touch, screen readers.
- GitHub links were parsed and compared with the preview; the one click on the link was cancelled.
- While diagnosing the `?` fault, the headless test browser did load Ketcher's help page from github.com.

Screenshots, results and logs: `<home>\Documents\PocketChem-local-archive\stage29b-1d3\`.

## Cleanup
The shared lifecycle removed browser profiles and previews. Probe scripts, their output and this task's logs and
screenshot folder under `node_modules/.cache` were removed after archiving.

## Git
Branch `stage29b-1d-undo-redo` (no upstream), on top of `1a0e466`:
- `cd2cf6a` shortcut support and the `?` fix
- `2b8ea17` reporter, with unit tests
- the commit adding this handoff and the browser check

Configured identity, no AI trailers. Untracked files, stash, datasets and the history backup were not touched.
