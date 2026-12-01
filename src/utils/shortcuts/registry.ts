/**
 * Context-aware keyboard shortcuts. One window listener dispatches every registered shortcut and one capture listener
 * gives Escape to the topmost dialog or menu. Both exist only while something is registered.
 */
import type { ShortcutDefinition } from "./definitions";

export type KeyEventLike = {
  key: string;
  /** Physical key, used only for Alt combinations. */
  code?: string;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
  repeat?: boolean;
  isComposing?: boolean;
  keyCode?: number;
  defaultPrevented?: boolean;
  target: unknown;
  preventDefault: () => void;
  stopPropagation?: () => void;
  nativeEvent?: { isComposing?: boolean };
};

export type ShortcutEnvironment = {
  isMac: boolean;
  /** A modal dialog is open that did not register a layer here. */
  hasModal: () => boolean;
  /** Starts listening; returns the function that stops. */
  attach: (onKeyDown: (event: KeyEventLike) => void, onEscape: (event: KeyEventLike) => void) => () => void;
};

export type Layer = { remove: () => void; isTop: () => boolean };

export type TargetKind = "editor" | "text" | "widget" | "general";

const NON_TEXT_INPUTS = new Set(["button", "checkbox", "radio", "range", "color", "submit", "reset", "file", "image"]);
const ARROW_WIDGETS = '[role="slider"],[role="listbox"],[role="menu"],[role="tablist"],[role="radiogroup"],[role="application"],[role="spinbutton"]';

type ElementLike = { tagName?: string; type?: string; isContentEditable?: boolean; closest?: (selector: string) => unknown };

/** Who owns the keyboard at the event's target. */
export function classifyTarget(target: unknown): TargetKind {
  const element = (target ?? {}) as ElementLike;
  // Ketcher keeps focus in a hidden textarea of its own, so this comes before the text-field test.
  if (element.closest?.(".Ketcher-root, .ketcher-shell")) return "editor";
  const tag = element.tagName?.toUpperCase();
  const type = element.type?.toLowerCase() ?? "";
  if (element.isContentEditable || tag === "TEXTAREA" || (tag === "INPUT" && !NON_TEXT_INPUTS.has(type))) return "text";
  if (element.closest?.('[role="textbox"],[role="combobox"]')) return "text";
  if (tag === "INPUT" || tag === "SELECT" || element.closest?.(ARROW_WIDGETS)) return "widget";
  return "general";
}

const combosFor = (definition: ShortcutDefinition, isMac: boolean) => (isMac && definition.macCombos ? definition.macCombos : definition.combos);

/** Characters whose Shift state depends on the keyboard layout. */
const SHIFT_AGNOSTIC = new Set(["?", "plus", "minus"]);

function matchesCombo(combo: string, event: KeyEventLike, isMac: boolean): boolean {
  const parts = combo.toLowerCase().split("+");
  const name = parts.pop() as string;
  const mod = parts.includes("mod");
  const ctrl = parts.includes("ctrl") || (mod && !isMac);
  const meta = parts.includes("meta") || (mod && isMac);
  const alt = parts.includes("alt");
  if (event.ctrlKey !== ctrl || event.metaKey !== meta || event.altKey !== alt) return false;
  if (!SHIFT_AGNOSTIC.has(name) && event.shiftKey !== parts.includes("shift")) return false;
  const key = event.key.toLowerCase();
  if (name === "plus") return key === "+" || key === "=";
  if (name === "minus") return key === "-" || key === "_";
  if (key === name) return true;
  // Option on macOS and non-Latin layouts change the character; a different Latin letter is a different shortcut.
  return alt && !/^[a-z]$/.test(key) && event.code === `Key${name.toUpperCase()}`;
}

export function matchesShortcut(definition: ShortcutDefinition, event: KeyEventLike, isMac: boolean): boolean {
  return combosFor(definition, isMac).some((combo) => matchesCombo(combo, event, isMac));
}

const KEY_LABELS: Record<string, string> = { ArrowLeft: "←", ArrowRight: "→", ArrowUp: "↑", ArrowDown: "↓", Plus: "+ or =", Minus: "−", Escape: "Esc" };
const MAC_MODIFIERS: Record<string, string> = { Ctrl: "⌃", Alt: "⌥", Shift: "⇧", Mod: "⌘", Meta: "⌘" };

export function shortcutLabels(definition: ShortcutDefinition, isMac: boolean): string[] {
  const combos = combosFor(definition, isMac);
  if (combos.every((combo) => combo.startsWith("Arrow")) && combos.length > 1) return [combos.map((combo) => KEY_LABELS[combo]).join(" ")];
  const labels = combos.map((combo) => {
    const parts = combo.split("+");
    const name = parts.pop() as string;
    const key = KEY_LABELS[name] ?? name;
    if (!isMac) return [...parts.map((part) => (part === "Mod" ? "Ctrl" : part)), key].join("+");
    const order = ["Ctrl", "Alt", "Shift", "Mod", "Meta"];
    return parts.sort((a, b) => order.indexOf(a) - order.indexOf(b)).map((part) => MAC_MODIFIERS[part]).join("") + key;
  });
  // The accepted-but-not-advertised alternative for search (the other platform's modifier).
  return definition.id === "search" ? labels.slice(0, 1) : labels;
}

type Entry = { definition: ShortcutDefinition; run: (event: KeyEventLike) => void; enabled?: () => boolean };

export class ShortcutRegistry {
  private entries: Entry[] = [];
  private layers: { dismiss: () => void }[] = [];
  private detach: (() => void) | null = null;
  readonly environment: ShortcutEnvironment;

  constructor(environment: ShortcutEnvironment) {
    this.environment = environment;
  }

  register(definition: ShortcutDefinition, run: (event: KeyEventLike) => void, enabled?: () => boolean): () => void {
    const entry = { definition, run, enabled };
    this.entries.push(entry);
    this.sync();
    return () => {
      this.entries = this.entries.filter((other) => other !== entry);
      this.sync();
    };
  }

  /** An open dialog or menu: Escape dismisses the newest one, and background shortcuts wait until all are closed. */
  pushLayer(dismiss: () => void): Layer {
    const layer = { dismiss };
    this.layers.push(layer);
    this.sync();
    return {
      remove: () => {
        this.layers = this.layers.filter((other) => other !== layer);
        this.sync();
      },
      isTop: () => this.layers.at(-1) === layer,
    };
  }

  isBlocked(): boolean {
    return this.layers.length > 0 || this.environment.hasModal();
  }

  handleKeyDown = (event: KeyEventLike): void => {
    if (event.defaultPrevented || event.isComposing || event.keyCode === 229) return;
    const matching = this.entries.filter((entry) => matchesShortcut(entry.definition, event, this.environment.isMac));
    if (matching.length === 0) return;
    const kind = classifyTarget(event.target);
    const arrows = event.key.startsWith("Arrow");
    // Newest first: a dialog or page that registers later takes over, and exactly one handler runs.
    const entry = matching.reverse().find(({ definition, enabled }) => {
      if (kind === "editor" && !definition.inEditor) return false;
      if (kind === "text" && !definition.inText) return false;
      if (kind === "widget" && arrows) return false;
      return enabled ? enabled() : true;
    });
    if (!entry) return;
    if (this.isBlocked()) {
      // Do nothing behind a dialog, and do not let the browser open its own Save or search instead. "?" is consumed
      // too, or the structure editor's binding for it opens its help page in a new tab.
      if (event.ctrlKey || event.metaKey || event.key === "?") event.preventDefault();
      return;
    }
    event.preventDefault();
    if (event.repeat && !entry.definition.repeat) return;
    entry.run(event);
  };

  handleEscape = (event: KeyEventLike): void => {
    if (event.key !== "Escape" || event.isComposing || event.keyCode === 229) return;
    const top = this.layers.at(-1);
    if (!top) return;
    event.preventDefault();
    event.stopPropagation?.();
    if (!event.repeat) top.dismiss();
  };

  private sync(): void {
    const needed = this.entries.length > 0 || this.layers.length > 0;
    if (needed && !this.detach) this.detach = this.environment.attach(this.handleKeyDown, this.handleEscape);
    else if (!needed && this.detach) {
      this.detach();
      this.detach = null;
    }
  }
}
