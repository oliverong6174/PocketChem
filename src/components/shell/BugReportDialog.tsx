import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { diagnosticLines, errorLog } from "../../utils/bugReport/diagnostics";
import { CATEGORIES, EMPTY_DRAFT, prepareIssue, validateDraft, type CategoryId, type PreparedIssue, type ReportDraft } from "../../utils/bugReport/report";
import { Icon } from "../ui/Icon";
import { useDialog } from "../ui/useDialog";

declare const __BUILD_ID__: string | undefined;
const BUILD = typeof __BUILD_ID__ === "string" ? __BUILD_ID__ : "";

/** Kept in memory only, so closing the dialog by accident loses nothing. Reloading the page discards it. */
let keptDraft: ReportDraft = EMPTY_DRAFT;

const subscribeOnline = (changed: () => void) => {
  window.addEventListener("online", changed);
  window.addEventListener("offline", changed);
  return () => {
    window.removeEventListener("online", changed);
    window.removeEventListener("offline", changed);
  };
};

export function BugReportDialog({ subject, workspace, onClose }: { subject: string; workspace: string; onClose: () => void }) {
  const dialogRef = useDialog<HTMLDivElement>(true, onClose);
  const [draft, setDraft] = useState(keptDraft);
  const [errors, setErrors] = useState<ReturnType<typeof validateDraft>>({});
  const [issue, setIssue] = useState<PreparedIssue | null>(null);
  const [status, setStatus] = useState("");
  const [diagnostics] = useState(() => diagnosticLines({ build: BUILD, subject, workspace, userAgent: navigator.userAgent, errors: errorLog.list() }));
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine);
  const titleRef = useRef<HTMLInputElement>(null);
  const descriptionRef = useRef<HTMLTextAreaElement>(null);
  const previewRef = useRef<HTMLTextAreaElement>(null);
  const prepared = useRef(false);

  // Switching between the form and the preview removes the focused control, so focus is placed explicitly.
  useEffect(() => {
    if (issue) previewRef.current?.focus();
    else if (prepared.current) titleRef.current?.focus();
    prepared.current = Boolean(issue);
  }, [issue]);

  const update = (change: Partial<ReportDraft>) => {
    keptDraft = { ...draft, ...change };
    setDraft(keptDraft);
    setStatus("");
  };

  const preview = (event: FormEvent) => {
    event.preventDefault();
    const found = validateDraft(draft);
    setErrors(found);
    if (found.title) return titleRef.current?.focus();
    if (found.description) return descriptionRef.current?.focus();
    try {
      setStatus("");
      setIssue(prepareIssue(draft, diagnostics));
    } catch {
      setStatus("The report could not be prepared. Your text is still here.");
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(issue!.text);
      setStatus("Report copied.");
    } catch {
      previewRef.current?.select();
      setStatus("Copying was blocked. The report is selected; copy it from here.");
    }
  };

  const clear = () => {
    update(EMPTY_DRAFT);
    setErrors({});
    titleRef.current?.focus();
  };

  const destination = issue ? issue.url ?? issue.titleOnlyUrl : "";

  return (
    <div className="dialog-scrim" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div aria-labelledby="bug-report-title" aria-modal="true" className="dialog bug-report" data-testid="bug-report" ref={dialogRef} role="dialog">
        <div className="shortcut-head">
          <h2 id="bug-report-title">Report a problem</h2>
          <button aria-label="Close" className="icon-button" onClick={onClose} type="button"><Icon name="close" size={18} /></button>
        </div>

        {issue ? (
          <div className="bug-form">
            <label className="bug-field">
              <span>Report preview</span>
              <textarea data-testid="bug-preview" readOnly ref={previewRef} rows={12} value={issue.text} />
            </label>
            <p className="bug-note">
              {!online
                ? "You are offline. Copy the report and file it on GitHub later."
                : issue.url
                  ? "GitHub issues are public. Nothing is sent until you submit the issue there (account required)."
                  : "Too long for a link. Copy the report, then paste it into the new issue. GitHub issues are public."}
            </p>
            <p className="bug-note" role="status">{status}</p>
            <div className="bug-actions">
              <button className="secondary-button" onClick={() => { setIssue(null); setStatus(""); }} type="button">Back</button>
              <button className="secondary-button" data-testid="bug-copy" onClick={() => void copy()} type="button">Copy report</button>
              {online ? (
                <a className="primary-button" data-testid="bug-open" href={destination} onClick={() => setStatus("Not submitted yet. Review and submit it on GitHub.")} rel="noopener noreferrer" target="_blank">
                  Open on GitHub
                </a>
              ) : null}
            </div>
          </div>
        ) : (
          <form className="bug-form" noValidate onSubmit={preview}>
            <label className="bug-field">
              <span>Category</span>
              <select onChange={(event) => update({ category: event.target.value as CategoryId })} value={draft.category}>
                {CATEGORIES.map((category) => <option key={category.id} value={category.id}>{category.label}</option>)}
              </select>
            </label>
            <label className="bug-field">
              <span>Title</span>
              <input aria-describedby={errors.title ? "bug-title-error" : undefined} aria-invalid={Boolean(errors.title)} aria-required="true" data-autofocus maxLength={120} onChange={(event) => update({ title: event.target.value })} ref={titleRef} type="text" value={draft.title} />
            </label>
            {errors.title ? <p className="bug-error" id="bug-title-error" role="alert">{errors.title}</p> : null}
            <label className="bug-field">
              <span>Description</span>
              <textarea aria-describedby={errors.description ? "bug-description-error" : "bug-public"} aria-invalid={Boolean(errors.description)} aria-required="true" onChange={(event) => update({ description: event.target.value })} ref={descriptionRef} rows={4} value={draft.description} />
            </label>
            {errors.description ? <p className="bug-error" id="bug-description-error" role="alert">{errors.description}</p> : null}
            <p className="bug-note" id="bug-public">Reports are public. Include molecule names or structures only if you want to share them.</p>

            <details className="bug-more" open={Boolean(keptDraft.steps || keptDraft.expected) || undefined}>
              <summary>Steps and expected behavior (optional)</summary>
              <label className="bug-field">
                <span>Steps to reproduce</span>
                <textarea onChange={(event) => update({ steps: event.target.value })} rows={3} value={draft.steps} />
              </label>
              <label className="bug-field">
                <span>Expected behavior</span>
                <textarea onChange={(event) => update({ expected: event.target.value })} rows={2} value={draft.expected} />
              </label>
            </details>

            <label className="bug-consent">
              <input checked={draft.includeDiagnostics} data-testid="bug-diagnostics-toggle" onChange={(event) => update({ includeDiagnostics: event.target.checked })} type="checkbox" />
              <span>Include diagnostics</span>
            </label>
            {draft.includeDiagnostics ? (
              <ul className="bug-diagnostics" data-testid="bug-diagnostics">
                {diagnostics.map((line) => <li key={line}>{line}</li>)}
              </ul>
            ) : null}

            <p className="bug-note" role="status">{status}</p>
            <div className="bug-actions">
              <button className="secondary-button bug-clear" onClick={clear} type="button">Clear</button>
              <button className="secondary-button" onClick={onClose} type="button">Cancel</button>
              <button className="primary-button" data-testid="bug-preview-button" type="submit">Preview report</button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
