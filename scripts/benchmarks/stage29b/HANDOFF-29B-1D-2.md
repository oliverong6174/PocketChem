# Stage 29B-1D-2 handoff: shared keyboard shortcuts (2026-11-29)

Done. Nothing pushed. Bug reporter, Library and Ranking humanization not started.

## Architecture
- `src/utils/shortcuts/definitions.ts`: every shortcut (combos, macOS variants, group, where it applies, whether it
  works in text fields or the editor, whether it repeats). Handlers and the reference both read it.
- `src/utils/shortcuts/registry.ts` (no DOM dependency): one `window` keydown dispatcher (bubble phase) and one
  capture-phase Escape handler over a stack of layers. Listeners exist only while something is registered. The newest
  enabled registration wins and only one runs.
- `src/components/shortcuts/useShortcuts.ts`: the singleton, `useShortcut`, `useEscapeLayer`, Save support.
- A new feature adds a definition and calls `useShortcut`. A new dialog uses `useDialog`; a new menu uses
  `useEscapeLayer`. Neither needs its own global listener.

Replaced: the Ctrl+K and annotation-arrow listeners in `App.tsx`, and the separate Escape listeners in `useDialog`,
`MolecularFigure` and `SubjectPicker`. Element-level key handlers (diagrams, tabs, lists) are unchanged.

## Shortcuts and coverage
| Keys (Command on macOS) | Action | Where |
| --- | --- | --- |
| Ctrl+K | Search | all subjects |
| ? | Shortcut reference | all subjects |
| Esc | Close the top dialog or menu | all `useDialog` dialogs, copy/open-in menus, subject menu |
| Ctrl+Z; Ctrl+Y, Ctrl+Shift+Z (macOS: Shift+Cmd+Z only) | Undo, Redo | **Properties only** |
| Enter / Ctrl+C | Enlarge / copy structure (Molfile) | focused `MolecularFigure` (not tiny thumbnails) |
| + =, -, F or 0, 1, arrows, Ctrl+C | Zoom, fit, actual size, pan, copy | molecule viewer |
| Ctrl+S | Press that tool's Save Analysis | any visible button marked `data-shortcut="save"` |
| Left, Right | Annotation cards | Properties |

- F and 0 do the same thing: the viewer's initial view is the fitted one.
- **No Ctrl+V shortcut.** PocketChem has no molecular paste command; paste stays with text fields and Ketcher.
- Ctrl+S is marked on the save buttons of Properties, Ranking, Reactions, Spectroscopy, Multi-Step, Conformations,
  Multi-Catalytic workspace, Acid-Base Titration and pages using `useGcWorkspace`. It respects the button's disabled
  state, and with a name form already open it focuses the field instead of resetting it.
- Other workspaces and subjects have no application Undo history, so Ctrl+Z does nothing of ours there.

## Context and focus
- Order: inside Ketcher, then text entry, then arrow-using controls, then general. Ketcher keeps focus in a hidden
  textarea in its own root, so it is tested first.
- In Ketcher only Ctrl+K is taken (as before). Ketcher history and PocketChem history are separate.
- In text fields only Ctrl+K and Ctrl+S act. Selected page text copies normally.
- With a dialog or menu open (ours, or a Ketcher `<dialog>`) background actions do nothing; Ctrl+K and Ctrl+S are
  consumed so the browser does not open its own search or Save.
- Ignored: composition, conflicting modifiers, events already handled; held keys repeat only for zoom and pan.
- Escape dismisses one layer per press. Closing returns focus to the opener.

## Reference
Keyboard button in the header (960px and wider) and in the navigation sheet (narrower). Grouped as General, Molecular
editing, Molecule viewer, Workspace actions, with platform labels. No new navigation tab. Hints were added to the
Undo/Redo, Save, Enlarge, Copy, viewer and search tooltips.

## Related fixes made along the way
- Annotation arrows no longer take Left/Right from text fields, Ketcher, dialogs or other pages.
- Ctrl+=, Ctrl+- and Ctrl+0 in the viewer are left to the browser; they were being consumed.
- Viewer keys work from anywhere in the viewer, not only the focused drawing area.
- Stacked dialogs: one Escape previously could close both.
- Molecular depictions are now focusable and named, with a visible focus ring.
- Search tooltip and key hint follow the platform; the viewer's long spoken instructions were shortened.

## Found, not fixed (third-party, not caused by this stage)
`ketcher-core`'s macromolecule editor, which PocketChem does not use, listens on `document`. Plain letters such as
`x`, `j` or `f` pressed with nothing focused throw `ReferenceError: process is not defined` (seen on a fresh page
with keys PocketChem does not bind). No visible effect observed. The viewer now stops unmodified keys so its `F`
does not reach it; elsewhere it remains. A likely fix is a `process` shim in the Vite build, which needs its own
check.

## Verification (Node v24.21.0, final source)
- `npm run build` (includes `tsc -b`): pass. `build:personal` not run.
- Test files matching `29b|ersistence|analysisLibrary|conceptSearch19|conceptRelations19|browserLifecycle`:
  471/472, then `conceptRelations19` 19/19 after updating its one assertion that grepped for the old Ctrl+K code.
- New `scripts/tests/shortcuts29b1d2.test.mjs` (11), seen failing before the code existed.
- Production Chrome, real key events:
  - `stage29b1d2LiveCheck.mjs` (new): 59/59, no uncaught page errors.
  - `stage29b1dLiveCheck` 35/35, `stage29b1d1aLiveCheck` 41/41 (both now ignore the key hint in button titles),
    `stage29b1cLiveCheck` 100/100.
  - `stage19LiveCheck` 55/56: "Physics navigation unchanged" expects a tool list written before Stage 28 changed it.
- Changed-file ESLint: only 4 findings in `SpectroscopyPage.tsx`, recorded by the previous stage.
- Not run: full `npm test`, network-isolated offline check (no network dependency added).
- Not exercised in a browser: macOS keys (unit tests only), Ketcher's native Copy/Paste, Ctrl+S outside Properties
  and Ranking, annotation-card arrows, nested dialog plus menu (unit tests only), touch.

Screenshots, results and logs: `<home>\Documents\PocketChem-local-archive\stage29b-1d2\`
(`undo-redo`, `viewer-zoomed`, `header`, `reference-light`, `reference-dark`, `reference-narrow`).

## Cleanup
Browser profiles and previews were removed by the shared lifecycle (no run directory or preview process left).
Probe and one-off edit scripts, their output folder, scratch logs and this task's own preview logs were deleted:
about 1.3 MB beyond what the lifecycle removes itself. Earlier evidence under `node_modules/.cache` was not moved;
the reruns above refreshed the `stage29b-1c`, `1d`, `1d1a` and Stage 19 outputs.

## Limitations
- Undo/Redo shortcuts follow Properties' limitations (see HANDOFF-29B-1D-1.md).
- With the structure editor focused, which includes some moments right after it loads, `?` and the application
  Undo do nothing until focus leaves it.
- Ctrl+K does nothing while a menu is open.
- Shortcuts are not user-configurable.

## Git
Branch `stage29b-1d-undo-redo` (no upstream), on top of `293cffd`: registry and tests; application integration;
browser check and this handoff. Configured identity, no AI trailers. Untracked files, stash, datasets and the
history backup were not touched.
