import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { ORGANIC_TOOLS, SUBJECTS, TOOL_GROUPS, type SubjectDef, type SubjectId, type ToolDef } from "../../navigation/subjects";
import { useTheme } from "../../theme/useTheme";
import { SHORTCUTS } from "../../utils/shortcuts/definitions";
import { ShortcutReference } from "../shortcuts/ShortcutReference";
import { shortcutLabel, useSaveShortcut, useShortcut } from "../shortcuts/useShortcuts";
import { Icon } from "../ui/Icon";
import { useDialog } from "../ui/useDialog";
import { BugReportDialog } from "./BugReportDialog";
import { PlannedSubjectDialog } from "./PlannedSubjectDialog";
import { SubjectPicker } from "./SubjectPicker";
import { ThemeToggle } from "./ThemeToggle";

interface Props {
  activeToolId: string;
  onSelectTool: (id: string) => void;
  onToolKeyDown: (event: ReactKeyboardEvent<HTMLButtonElement>, id: string) => void;
  /** Tools of the active subject. Defaults to the Organic Chemistry tools (the only implemented subject). */
  tools?: ToolDef[];
  activeSubject?: SubjectId;
  onSelectSubject?: (id: SubjectId) => void;
  /** Opens the global concept search (Ctrl/Cmd+K does the same). */
  onOpenSearch?: () => void;
  /** Opens the Library (shared by every subject). */
  onOpenLibrary?: () => void;
  /** The Library is showing, so no tool of the subject is the current page. */
  libraryOpen?: boolean;
}

function BrandMark() {
  return (
    <svg aria-hidden="true" className="brand-mark" focusable="false" height="30" viewBox="0 0 32 32" width="30">
      <path d="M16 3.5l10.8 6.25v12.5L16 28.5 5.2 22.25V9.75L16 3.5z" fill="none" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.8" />
      <path d="M16 10.5l5 2.9v5.7l-5 2.9-5-2.9v-5.7l5-2.9z" fill="none" opacity="0.55" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.4" />
      <circle className="brand-mark-dot" cx="16" cy="3.5" r="2.4" />
    </svg>
  );
}

/**
 * Application chrome: brand, subject switcher, theme control and tool navigation.
 *  - >= 960px: a sticky bar plus a grouped tab bar (the tool tabs keep role=tab and page-tab-* ids).
 *  - <  960px: one compact bar whose "current tool" button opens a full-height sheet with every tool,
 *    its description, the subject list and the theme control (large touch targets, focus-trapped).
 */
export function AppShell({ activeToolId, onSelectTool, onToolKeyDown, tools = ORGANIC_TOOLS, activeSubject = "organic", onSelectSubject, onOpenSearch, onOpenLibrary, libraryOpen = false }: Props) {
  const { preference, setPreference } = useTheme();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [preview, setPreview] = useState<SubjectDef | null>(null);
  const sheetRef = useDialog<HTMLDivElement>(sheetOpen, () => setSheetOpen(false));
  const subject = SUBJECTS.find((entry) => entry.id === activeSubject) ?? SUBJECTS[0];
  const activeTool = tools.find((tool) => tool.id === activeToolId) ?? tools[0];
  const headerRef = useRef<HTMLElement>(null);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  // The shell is on every subject, so these are registered once, here.
  useShortcut(SHORTCUTS.reference, () => setShortcutsOpen(true));
  useShortcut(SHORTCUTS.report, () => setReportOpen(true));
  useShortcut(SHORTCUTS.library, () => onOpenLibrary?.());
  useSaveShortcut();

  // Publish the real height of the sticky header so that sticky content below it
  // (molecule previews, inspectors) offsets itself from the measured value rather than a guessed one.
  useEffect(() => {
    const header = headerRef.current;
    if (!header) return;
    const root = document.documentElement;
    const publish = () => root.style.setProperty("--shell-h", `${Math.ceil(header.getBoundingClientRect().height)}px`);
    publish();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(publish);
    observer.observe(header);
    return () => observer.disconnect();
  }, []);

  return (
    <>
      <a className="skip-link" href="#main-content">
        Skip to tool workspace
      </a>

      <header className="shell" ref={headerRef}>
        <div className="shell-bar">
          <a aria-label="PocketChem home" className="brand" href="/" onClick={(event) => { event.preventDefault(); onSelectTool(tools[0].id); }}>
            <BrandMark />
            <span className="brand-word">PocketChem</span>
          </a>

          <div className="shell-subject">
            <SubjectPicker activeSubject={activeSubject} onPreview={setPreview} onSelectSubject={onSelectSubject} />
          </div>

          {onOpenSearch ? (
            <button aria-haspopup="dialog" aria-keyshortcuts="Control+K Meta+K" aria-label="Search concepts and tools" className="shell-search" data-testid="open-search" onClick={onOpenSearch} title={`Search (${shortcutLabel(SHORTCUTS.search)})`} type="button">
              <Icon name="search" size={16} />
              <span className="shell-search-text">Search</span>
              <kbd className="shell-search-key">{shortcutLabel(SHORTCUTS.search).replace("+", " ")}</kbd>
            </button>
          ) : null}

          {onOpenLibrary ? (
            <button aria-current={libraryOpen ? "page" : undefined} aria-keyshortcuts="Alt+Shift+L" aria-label="Library" className="shell-library" data-testid="open-library" onClick={onOpenLibrary} title={`Library (${shortcutLabel(SHORTCUTS.library)})`} type="button">
              <Icon name="library" size={17} />
              <span className="shell-library-text">Library</span>
            </button>
          ) : null}

          <button
            aria-expanded={sheetOpen}
            aria-haspopup="dialog"
            className="shell-menu"
            onClick={() => setSheetOpen(true)}
            type="button"
          >
            <Icon name={libraryOpen ? "library" : activeTool.icon} size={18} />
            <span className="shell-menu-text">
              <span className="shell-menu-sub">{subject.label}</span>
              <span className="shell-menu-current">{libraryOpen ? "Library" : activeTool.label}</span>
            </span>
            <Icon name="menu" size={20} />
          </button>

          <button aria-haspopup="dialog" aria-keyshortcuts="Shift+?" aria-label="Keyboard shortcuts" className="icon-button shell-shortcuts" data-testid="open-shortcuts" onClick={() => setShortcutsOpen(true)} title="Keyboard shortcuts (?)" type="button">
            <Icon name="keyboard" size={18} />
          </button>

          <button aria-haspopup="dialog" aria-keyshortcuts="Alt+Shift+P" aria-label="Report a problem" className="icon-button shell-report" data-testid="open-report" onClick={() => setReportOpen(true)} title={`Report a problem (${shortcutLabel(SHORTCUTS.report)})`} type="button">
            <Icon name="bug" size={18} />
          </button>

          <div className="shell-theme">
            <ThemeToggle onChange={setPreference} preference={preference} />
          </div>
        </div>

        <nav aria-label={`${subject.label} tools`} className="tool-nav">
          <div aria-label={`${subject.label} tools`} className="tool-tabs" role="tablist">
            {TOOL_GROUPS.map((group) => {
              const groupTools = tools.filter((tool) => tool.group === group.id);
              if (groupTools.length === 0) return null;
              return (
                <div className="tool-group" key={group.id} role="none">
                  <span aria-hidden="true" className="tool-group-label">{group.label}</span>
                  {groupTools.map((tool) => (
                    <button
                      aria-controls={`page-panel-${tool.id}`}
                      aria-selected={!libraryOpen && activeToolId === tool.id}
                      className={!libraryOpen && activeToolId === tool.id ? "page-tab active" : "page-tab"}
                      id={`page-tab-${tool.id}`}
                      key={tool.id}
                      onClick={() => onSelectTool(tool.id)}
                      onKeyDown={(event) => onToolKeyDown(event, tool.id)}
                      role="tab"
                      tabIndex={activeToolId === tool.id ? 0 : -1}
                      title={tool.summary}
                      type="button"
                    >
                      <Icon name={tool.icon} size={16} />
                      {tool.label}
                    </button>
                  ))}
                </div>
              );
            })}
          </div>
        </nav>
      </header>

      <p aria-live="polite" className="tool-context" hidden={libraryOpen}>
        <span className="tool-context-name">{activeTool.label}</span>
        <span className="tool-context-summary">{activeTool.summary}</span>
      </p>

      {sheetOpen ? (
        <div className="dialog-scrim is-sheet" onMouseDown={(event) => { if (event.target === event.currentTarget) setSheetOpen(false); }}>
          <div aria-label="Navigation" aria-modal="true" className="sheet" ref={sheetRef} role="dialog">
            <div className="sheet-head">
              <span className="sheet-title">PocketChem</span>
              <button aria-label="Close menu" className="icon-button" data-autofocus onClick={() => setSheetOpen(false)} type="button">
                <Icon name="close" size={18} />
              </button>
            </div>

            {onOpenLibrary ? <button aria-current={libraryOpen ? "page" : undefined} className="secondary-button" data-testid="sheet-library" onClick={() => { setSheetOpen(false); onOpenLibrary(); }} type="button">Library</button> : null}

            <h2 className="sheet-subject">{subject.label}</h2>
            {TOOL_GROUPS.map((group) => {
              const groupTools = tools.filter((tool) => tool.group === group.id);
              if (groupTools.length === 0) return null;
              return (
                <section aria-label={group.label} className="sheet-group" key={group.id}>
                  <h3 className="sheet-group-label">{group.label}</h3>
                  <ul className="sheet-tools">
                    {groupTools.map((tool) => (
                      <li key={tool.id}>
                        <button
                          aria-current={!libraryOpen && activeToolId === tool.id ? "page" : undefined}
                          className={`sheet-tool${!libraryOpen && activeToolId === tool.id ? " is-active" : ""}`}
                          onClick={() => { onSelectTool(tool.id); setSheetOpen(false); }}
                          type="button"
                        >
                          <Icon name={tool.icon} size={22} />
                          <span className="sheet-tool-text">
                            <span className="sheet-tool-name">{tool.label}</span>
                            <span className="sheet-tool-summary">{tool.summary}</span>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}

            <h2 className="sheet-subject">Subjects</h2>
            <SubjectPicker activeSubject={activeSubject} inline onPicked={() => setSheetOpen(false)} onPreview={setPreview} onSelectSubject={onSelectSubject} />

            <h2 className="sheet-subject">Appearance</h2>
            <ThemeToggle onChange={setPreference} preference={preference} />
            <button className="secondary-button" data-testid="sheet-shortcuts" onClick={() => { setSheetOpen(false); setShortcutsOpen(true); }} type="button">Keyboard shortcuts</button>
            <button className="secondary-button" data-testid="sheet-report" onClick={() => { setSheetOpen(false); setReportOpen(true); }} type="button">Report a problem</button>
          </div>
        </div>
      ) : null}

      {shortcutsOpen ? <ShortcutReference onClose={() => setShortcutsOpen(false)} /> : null}

      {reportOpen ? <BugReportDialog onClose={() => setReportOpen(false)} subject={subject.label} workspace={libraryOpen ? "Library" : activeTool.label} /> : null}

      <PlannedSubjectDialog onClose={() => setPreview(null)} subject={preview} />
    </>
  );
}
