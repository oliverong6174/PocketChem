/**
 * Every keyboard shortcut PocketChem implements. Handlers register against these, and the shortcut reference lists them,
 * so a new feature adds its definition here and its handler with `useShortcut`: it never adds a global key listener.
 */
export type ShortcutGroup = "General" | "Molecular editing" | "Molecule viewer" | "Workspace actions";

export type ShortcutDefinition = {
  id: string;
  label: string;
  group: ShortcutGroup;
  /** "Mod" is Command on macOS and Ctrl elsewhere. */
  combos: string[];
  macCombos?: string[];
  /** Where it applies, shown in the reference. */
  where?: string;
  /** Also works while typing in a text field. */
  inText?: boolean;
  /** Also works while the structure editor has the keyboard. */
  inEditor?: boolean;
  /** Repeats while the key is held. */
  repeat?: boolean;
};

const define = <T extends Record<string, ShortcutDefinition>>(table: T): Record<keyof T, ShortcutDefinition> => table;

export const SHORTCUTS = define({
  search: { id: "search", label: "Search concepts and tools", group: "General", combos: ["Mod+K", "Meta+K"], macCombos: ["Mod+K", "Ctrl+K"], inText: true, inEditor: true },
  reference: { id: "reference", label: "Keyboard shortcuts", group: "General", combos: ["?"] },
  library: { id: "library", label: "Open the Library", group: "General", combos: ["Alt+Shift+L"] },
  // Not Alt+Shift+B: Chromium uses it to focus the bookmarks bar.
  report: { id: "report", label: "Report a problem", group: "General", combos: ["Alt+Shift+P"] },
  dismiss: { id: "dismiss", label: "Close the top dialog or menu", group: "General", combos: ["Escape"] },
  undo: { id: "undo", label: "Undo", group: "Molecular editing", combos: ["Mod+Z"], where: "Properties and Ranking" },
  redo: { id: "redo", label: "Redo", group: "Molecular editing", combos: ["Mod+Y", "Mod+Shift+Z"], macCombos: ["Mod+Shift+Z"], where: "Properties and Ranking" },
  expand: { id: "expand", label: "Enlarge the focused molecule", group: "Molecule viewer", combos: ["Enter"] },
  copy: { id: "copy", label: "Copy its structure", group: "Molecule viewer", combos: ["Mod+C"], where: "Focused or enlarged molecule" },
  zoomIn: { id: "zoomIn", label: "Zoom in", group: "Molecule viewer", combos: ["Plus"], repeat: true },
  zoomOut: { id: "zoomOut", label: "Zoom out", group: "Molecule viewer", combos: ["Minus"], repeat: true },
  fit: { id: "fit", label: "Fit to view (resets zoom and position)", group: "Molecule viewer", combos: ["F", "0"] },
  actualSize: { id: "actualSize", label: "Actual size", group: "Molecule viewer", combos: ["1"] },
  pan: { id: "pan", label: "Move the molecule", group: "Molecule viewer", combos: ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"], repeat: true },
  save: { id: "save", label: "Save analysis", group: "Workspace actions", combos: ["Mod+S"], where: "Tools with Save Analysis", inText: true },
  previousCard: { id: "previousCard", label: "Previous annotation card", group: "Workspace actions", combos: ["ArrowLeft"], where: "Properties" },
  nextCard: { id: "nextCard", label: "Next annotation card", group: "Workspace actions", combos: ["ArrowRight"], where: "Properties" },
});
