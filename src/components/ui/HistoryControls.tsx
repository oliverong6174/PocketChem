import { useSyncExternalStore } from "react";
import type { HistoryStatus } from "../../utils/history/operationHistory";
import { SHORTCUTS } from "../../utils/shortcuts/definitions";
import { shortcutLabel } from "../shortcuts/useShortcuts";

type Props = {
  history: { subscribe: (listener: () => void) => () => void; getState: () => HistoryStatus };
  disabled?: boolean;
  onUndo: () => void;
  onRedo: () => void;
};

/** Undo and Redo for a workspace's operation history. Ketcher keeps its own drawing history in its toolbar. */
export default function HistoryControls({ history, disabled = false, onUndo, onRedo }: Props) {
  const { undoLabel, redoLabel, busy } = useSyncExternalStore(history.subscribe, history.getState);
  const button = (verb: "Undo" | "Redo", label: string | null, onClick: () => void) => (
    <button
      className="secondary-button"
      data-testid={`history-${verb.toLowerCase()}`}
      disabled={disabled || busy || !label}
      onClick={onClick}
      title={label ? `${verb} ${label} (${shortcutLabel(verb === "Undo" ? SHORTCUTS.undo : SHORTCUTS.redo)})` : `Nothing to ${verb.toLowerCase()}`}
      type="button"
    >
      {verb}
    </button>
  );
  return (
    <div aria-label="Molecule history" className="history-controls" role="group">
      {button("Undo", undoLabel, onUndo)}
      {button("Redo", redoLabel, onRedo)}
    </div>
  );
}
