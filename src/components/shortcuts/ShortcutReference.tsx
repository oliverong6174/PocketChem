import { SHORTCUTS, type ShortcutDefinition, type ShortcutGroup } from "../../utils/shortcuts/definitions";
import { shortcutLabels } from "../../utils/shortcuts/registry";
import { Icon } from "../ui/Icon";
import { useDialog } from "../ui/useDialog";
import { isMac } from "./useShortcuts";

const GROUPS: ShortcutGroup[] = ["General", "Molecular editing", "Molecule viewer", "Workspace actions"];
const NOTES: Partial<Record<ShortcutGroup, string>> = {
  "Molecular editing": "In the structure editor, Undo, Redo, Copy and Paste act on the drawing.",
};

export function ShortcutReference({ onClose }: { onClose: () => void }) {
  const dialogRef = useDialog<HTMLDivElement>(true, onClose);
  const definitions: ShortcutDefinition[] = Object.values(SHORTCUTS);
  return (
    <div className="dialog-scrim" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div aria-labelledby="shortcut-reference-title" aria-modal="true" className="dialog shortcut-reference" data-testid="shortcut-reference" ref={dialogRef} role="dialog">
        <div className="shortcut-head">
          <h2 id="shortcut-reference-title">Keyboard shortcuts</h2>
          <button aria-label="Close" className="icon-button" data-autofocus onClick={onClose} type="button"><Icon name="close" size={18} /></button>
        </div>
        <div className="shortcut-groups" tabIndex={0}>
          {GROUPS.map((group) => (
            <section aria-label={group} key={group}>
              <h3>{group}</h3>
              <dl>
                {definitions.filter((definition) => definition.group === group).map((definition) => (
                  <div className="shortcut-row" data-shortcut-id={definition.id} key={definition.id}>
                    <dt>
                      {definition.label}
                      {definition.where ? <span className="shortcut-where">{definition.where}</span> : null}
                    </dt>
                    <dd>{shortcutLabels(definition, isMac).map((label) => <kbd key={label}>{label}</kbd>)}</dd>
                  </div>
                ))}
              </dl>
              {NOTES[group] ? <p className="shortcut-note">{NOTES[group]}</p> : null}
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
