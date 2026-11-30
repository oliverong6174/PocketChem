import { useEffect, useRef } from "react";
import { SHORTCUTS, type ShortcutDefinition } from "../../utils/shortcuts/definitions";
import { matchesShortcut, ShortcutRegistry, shortcutLabels, type KeyEventLike } from "../../utils/shortcuts/registry";

export const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

/** The application's one shortcut registry. */
export const shortcutRegistry = new ShortcutRegistry({
  isMac,
  hasModal: () => Boolean(document.querySelector('[aria-modal="true"], .Ketcher-root dialog, .Ketcher-root [role="dialog"]')),
  attach: (onKeyDown, onEscape) => {
    // Bubble phase, so a focused control that handles a key itself keeps it. Escape is taken first.
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("keydown", onEscape, true);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("keydown", onEscape, true);
    };
  },
});

export const matches = (definition: ShortcutDefinition, event: KeyEventLike) => matchesShortcut(definition, event, isMac);
export const shortcutLabel = (definition: ShortcutDefinition) => shortcutLabels(definition, isMac)[0];

/** Registers a global shortcut while the component is mounted. `enabled` false leaves the key to the browser. */
export function useShortcut(definition: ShortcutDefinition, run: () => void, enabled: boolean | (() => boolean) = true): void {
  const latest = useRef({ run, enabled });
  useEffect(() => { latest.current = { run, enabled }; });
  useEffect(
    () => shortcutRegistry.register(
      definition,
      () => latest.current.run(),
      () => { const value = latest.current.enabled; return typeof value === "function" ? value() : value; },
    ),
    [definition],
  );
}

/** Marks an open dialog or menu, so Escape closes only the newest one. */
export function useEscapeLayer(open: boolean, dismiss: () => void): void {
  const latest = useRef(dismiss);
  useEffect(() => { latest.current = dismiss; });
  useEffect(() => {
    if (!open) return undefined;
    return shortcutRegistry.pushLayer(() => latest.current()).remove;
  }, [open]);
}

/** Tooltip for a Save Analysis button (which also carries data-shortcut="save"). */
export const saveHint = (text: string) => `${text} (${shortcutLabel(SHORTCUTS.save)})`;

const visibleSaveButtons = () => [...document.querySelectorAll<HTMLButtonElement>('[data-shortcut="save"]')].filter((button) => button.getClientRects().length > 0);

/**
 * Save for whichever tool is on screen: it presses that tool's own Save Analysis button, so the same conditions apply.
 * With several on screen, only the one whose section holds focus is used.
 */
export function useSaveShortcut(): void {
  useShortcut(
    SHORTCUTS.save,
    () => {
      const buttons = visibleSaveButtons();
      const button = buttons.length === 1 ? buttons[0] : buttons.find((entry) => entry.closest("section")?.contains(document.activeElement));
      if (!button) return;
      // An open name form is not reset by pressing Save again.
      const field = [...document.querySelectorAll<HTMLInputElement>(".synthesis-save-form input")].find((input) => input.getClientRects().length > 0);
      if (field) field.focus();
      else if (!button.disabled) button.click();
    },
    () => visibleSaveButtons().length > 0,
  );
}
