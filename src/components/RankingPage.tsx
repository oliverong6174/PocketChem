import { useEffect, useMemo, useRef, useState } from "react";
import { useIncomingMolecule } from "./ui/useIncomingMolecule";
import RankingResults from "./ranking/RankingResults";
import HistoryControls from "./ui/HistoryControls";
import { OperationHistory } from "../utils/history/operationHistory";
import { SHORTCUTS } from "../utils/shortcuts/definitions";
import type { MoleculeNameResolution } from "../utils/moleculeNameResolver";
import { displayName, nameFromResolution, sameMoleculeList } from "../utils/ranking/rankingPresentation";
import MoleculeDrawer, { type KetcherApi } from "./MoleculeDrawer";
import {
  analyzeFunctionalGroupHierarchy,
  getMoleculeSvg,
} from "../utils/functionalGroups";
import {
  analyzeComparisonMolecule,
  COMPARISON_CATEGORIES,
  COMPARISON_MODES,
  getComparisonMode,
  type ComparisonCategory,
  type ComparisonModeId,
  type ComparisonProfile,
} from "../utils/ranking/comparisonAnalysis";
import { deriveRanking, displayedRankingSnapshot } from "../utils/ranking/rankingDisplay";
import WorkspaceNotice, { type WorkspaceNoticeItem } from "./WorkspaceNotice";
import { ToolHeader } from "./ui/primitives";
import { useWorkspacePersistence } from "../utils/persistence/useWorkspacePersistence";
import { DebouncedTask } from "../utils/persistence/debouncedTask";
import { restoreEditorContent } from "../utils/persistence/editorRestore";
import { ketHasStructureText, ketIdentityKey } from "../utils/persistence/ketIdentity";
import {
  RANKING_ENGINE_VERSION,
  validateRankingInputs,
  validateRankingResults,
  type DisplayedRanking,
  type RankingWorkspaceInputs,
  type RankingWorkspaceResults,
} from "../utils/persistence/rankingWorkspace";
import type { Capture, RecoveryOutcome } from "../utils/persistence/workspacePersistence";
import type { WorkspaceResults } from "../utils/persistence/workspaceStore";
import { getAppAnalysisLibrary } from "../utils/persistence/analysisLibraryApp";
import type { OpenedAnalysis } from "../utils/persistence/analysisLibrary";
import { transferIntoEditors } from "../utils/persistence/handoffTransfer";
import { ReplaceWorkspacePrompt, SaveAnalysisForm } from "./SavedAnalysisControls";
import { saveHint, useShortcut } from "./shortcuts/useShortcuts";
import { useSavedAnalysisOpen } from "../utils/persistence/useSavedAnalysisOpen";
import { describeRankingAnalysis } from "../utils/persistence/rankingWorkspace";

type ComparisonMolecule = {
  id: number;
  label: string;
  /** The name the molecule was entered by; the label ("Molecule A") stands in when it was drawn or entered as SMILES. */
  name?: string;
  smiles: string;
  structureSvg: string | null;
  profile: ComparisonProfile;
};

type ListState = { molecules: ComparisonMolecule[] };
const newHistory = () => new OperationHistory<ListState>({ same: (a, b) => sameMoleculeList(a.molecules, b.molecules), limit: 20 });

const COMPARISON_LABELS = [
  "Molecule A",
  "Molecule B",
  "Molecule C",
  "Molecule D",
  "Molecule E",
] as const;

function getNextComparisonLabel(molecules: ComparisonMolecule[]) {
  const usedLabels = new Set(molecules.map((molecule) => molecule.label));
  return COMPARISON_LABELS.find((label) => !usedLabels.has(label)) ?? "Molecule";
}

function isMolBlockLike(value: unknown) {
  if (typeof value !== "string") return false;
  return (
    value.includes("M  END") ||
    value.includes("V2000") ||
    value.includes("V3000") ||
    value.includes("-INDIGO-") ||
    /^\s*\n?\s*-INDIGO-/i.test(value)
  );
}

function sanitizeDisplayedSmiles(value: unknown) {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  if (!trimmed || isMolBlockLike(trimmed)) return "";
  return trimmed;
}

/** What the page knows about the comparison on screen. */
type RankingResultMeta = {
  computedAt: string;
  engineVersion: number;
  /** The set was loaded from a previous session instead of built in this one. */
  restored: boolean;
  /** Saved by an earlier version of the ranking code, or no longer sorts as it was shown. */
  engineMismatch: boolean;
  /** Set when the comparison was opened from the Saved Analyses library. */
  opened?: { name: string; savedAt: string } | null;
};

type RankingPageProps = {
  /** A saved analysis the user chose on the Saved page; opened once recovery has finished. */
  openRequest?: { id: string; recordId: string } | null;
  onOpenHandled?: (requestId: string) => void;
};

export default function RankingPage({ openRequest = null, onOpenHandled }: RankingPageProps) {
  const [ketcher, setKetcher] = useState<KetcherApi | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [status, setStatus] = useState("Add a molecule to begin comparing.");
  const [comparisonMolecules, setComparisonMolecules] = useState<ComparisonMolecule[]>([]);
  const [activeCategory, setActiveCategory] = useState<ComparisonCategory>("Electronic effects");
  const [rankingMode, setRankingMode] = useState<ComparisonModeId>("ewgStrength");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [history, setHistory] = useState(newHistory);
  const rootRef = useRef<HTMLElement | null>(null);
  const moleculesRef = useRef<ComparisonMolecule[]>([]);
  const resolutionRef = useRef<MoleculeNameResolution | null>(null);

  const activeMode = getComparisonMode(rankingMode);
  const visibleModes = useMemo(
    () => COMPARISON_MODES.filter((mode) => mode.category === activeCategory),
    [activeCategory],
  );

  const { rankedRows, rankById } = useMemo(
    () => deriveRanking(comparisonMolecules, rankingMode),
    [comparisonMolecules, rankingMode],
  );

  // ---- workspace recovery (Stage 8B-2A) --------------------------------------------------------
  // The comparison set (with each molecule's computed profile), the chosen category and mode, and
  // the structure in the editor are saved and come back after a reload or a visit to another page.
  // Restored profiles are not recalculated: the page orders them with the same code as before.
  const [snapshotTask] = useState(() => new DebouncedTask(async () => undefined));
  const { controller: persistence, recovery, status: persistenceStatus } = useWorkspacePersistence<
    RankingWorkspaceInputs,
    RankingWorkspaceResults
  >({
    page: "ranking",
    engineVersion: RANKING_ENGINE_VERSION,
    validateInputs: validateRankingInputs,
    validateResults: validateRankingResults,
    beforeLeave: () => snapshotTask.flushNow(),
  });
  const [resultMeta, setResultMeta] = useState<RankingResultMeta | null>(null);
  const [recoveryNotices, setRecoveryNotices] = useState<WorkspaceNoticeItem[]>([]);
  const [inputsOnlyRestored, setInputsOnlyRestored] = useState(false);
  const [editorRestoreVersion, setEditorRestoreVersion] = useState(0);
  const [isOpening, setIsOpening] = useState(false);
  const [saveForm, setSaveForm] = useState<{ name: string } | null>(null);
  const [saveBusy, setSaveBusy] = useState(false);
  const [saveMessage, setSaveMessage] = useState<WorkspaceNoticeItem | null>(null);
  const openingRef = useRef(false);
  const ketcherRef = useRef<KetcherApi | null>(null);
  const snapshotRef = useRef<{ ket: string | null; key: string | null }>({ ket: null, key: null });
  const pendingEditorRef = useRef<{ ket: string; key: string | null; token: number } | null>(null);
  const restoringRef = useRef(false);
  const svgAttemptedRef = useRef(new Set<number>());
  const appliedRecoveryRef = useRef<unknown>(null);
  const applyRestoreRef = useRef<((outcome: RecoveryOutcome<RankingWorkspaceInputs, RankingWorkspaceResults>) => void) | null>(null);
  const requestPersistRef = useRef<() => void>(() => undefined);
  const restoreEditorRef = useRef<() => void>(() => undefined);
  const latestRef = useRef({ comparisonMolecules, activeCategory, rankingMode, resultMeta, displayed: null as DisplayedRanking | null, isAnalyzing });

  function resetWorkspaceHistory() {
    setHistory(newHistory());
    setEditingId(null);
  }

  function captureRanking(): Capture<RankingWorkspaceInputs, RankingWorkspaceResults> | null {
    const latest = latestRef.current;
    const snapshot = snapshotRef.current;
    const inputs: RankingWorkspaceInputs = {
      editorKet: snapshot.ket,
      editorKey: snapshot.key,
      activeCategory: latest.activeCategory,
      rankingMode: latest.rankingMode,
    };
    let results: WorkspaceResults<RankingWorkspaceResults> | null = null;
    const meta = latest.resultMeta;
    if (latest.comparisonMolecules.length > 0 && meta) {
      results = {
        computedAt: meta.computedAt,
        engineVersion: meta.engineVersion,
        stale: false,
        status: "complete",
        data: {
          molecules: latest.comparisonMolecules.map(({ id, label, name, smiles, profile }) => ({ id, label, ...(name ? { name } : {}), smiles, profile })),
          displayed: latest.displayed,
        },
      };
    }
    if (!inputs.editorKet && !results) return null;
    return { inputs, results };
  }

  function requestPersist() {
    persistence.requestSave(captureRanking);
  }

  /** Reads the editor and refreshes the saved drawing. */
  async function takeEditorSnapshot() {
    const api = ketcherRef.current;
    if (!api || restoringRef.current || pendingEditorRef.current) return;
    const token = persistence.token();
    try {
      const ket = await Promise.race([
        api.getKet(),
        new Promise<never>((_resolve, reject) => setTimeout(() => reject(new Error("Timed out reading the editor.")), 8000)),
      ]);
      const key = await ketIdentityKey(ket);
      if (!persistence.isCurrent(token) || restoringRef.current || pendingEditorRef.current) return;
      snapshotRef.current = { ket: ketHasStructureText(ket) ? ket : null, key };
      requestPersist();
    } catch (snapshotError) {
      console.warn("[PocketChem:Ranking] Could not read the editor for workspace recovery.", snapshotError);
    }
  }

  async function restoreEditor() {
    const pending = pendingEditorRef.current;
    const api = ketcherRef.current;
    if (!pending || !api || restoringRef.current || openingRef.current) return;
    restoringRef.current = true;
    const { token } = pending;
    // Opening a saved analysis invalidates a drawing restore, exactly like Clear does.
    const outcome = await restoreEditorContent(api, { ket: pending.ket, key: pending.key }, () => persistence.isCurrent(token) && !openingRef.current);
    if (persistence.isCurrent(token)) {
      pendingEditorRef.current = null;
      if (outcome.kind === "failed") {
        // Do not let an editor that failed to restore overwrite the saved copy.
        persistence.disable();
        setRecoveryNotices((notices) => [
          ...notices,
          { tone: "warn", text: "The saved drawing could not be restored into the editor. Your saved work was kept and will not be overwritten; use Clear all to start over." },
        ]);
      }
    }
    window.setTimeout(() => {
      restoringRef.current = false;
      if (outcome.kind === "user-content-kept") snapshotTask.schedule();
    }, 500);
  }

  function applyRestoredRanking(outcome: RecoveryOutcome<RankingWorkspaceInputs, RankingWorkspaceResults>) {
    if (appliedRecoveryRef.current === outcome) return;
    appliedRecoveryRef.current = outcome;
    if (outcome.kind === "rejected") {
      setRecoveryNotices([{ tone: "warn", text: `Saved work from a previous session could not be used (${outcome.message}). It was set aside and the page started clean.` }]);
      return;
    }
    if (outcome.kind !== "restored" || !persistence.isCurrent(outcome.epoch)) return;
    if (latestRef.current.comparisonMolecules.length > 0 || isAnalyzing) {
      setRecoveryNotices([{ tone: "info", text: "Saved work from a previous session was not restored because you had already started new work on this page." }]);
      return;
    }

    const { inputs, results } = outcome;
    const notices: WorkspaceNoticeItem[] = [];
    setActiveCategory(inputs.activeCategory);
    setRankingMode(inputs.rankingMode);
    snapshotRef.current = { ket: inputs.editorKet, key: inputs.editorKey };
    if (inputs.editorKet) {
      pendingEditorRef.current = { ket: inputs.editorKet, key: inputs.editorKey, token: outcome.epoch };
      setEditorRestoreVersion((version) => version + 1);
    }

    if (results) {
      const molecules: ComparisonMolecule[] = results.data.molecules.map((molecule) => ({ ...molecule, structureSvg: null }));
      // The saved profiles are ordered again by the page's own code; a different outcome than the
      // one that was shown means the ordering code changed, and the user is told.
      const saved = results.data.displayed;
      const again = deriveRanking(molecules, inputs.rankingMode);
      const derived = displayedRankingSnapshot(again.rankedRows, again.rankById, inputs.rankingMode);
      const orderChanged = Boolean(saved && saved.modeId === derived.modeId && JSON.stringify(saved) !== JSON.stringify(derived));
      setComparisonMolecules(molecules);
      resetWorkspaceHistory();
      setResultMeta({
        computedAt: results.computedAt,
        engineVersion: results.engineVersion,
        restored: true,
        engineMismatch: outcome.engineMismatch || orderChanged,
      });
      setStatus(`Restored ${molecules.length} molecule${molecules.length === 1 ? "" : "s"} from your previous session. Nothing was recalculated.`);
    } else if (inputs.editorKet) {
      setInputsOnlyRestored(true);
      setStatus("Restored your drawing from your previous session.");
    }
    if (outcome.resultsDropped) {
      notices.push({ tone: "warn", text: "Saved comparison results could not be validated and were not restored." });
    }
    if (outcome.migratedFrom !== null) {
      notices.push({ tone: "info", text: "Your saved workspace was upgraded from an older storage format." });
    }
    setRecoveryNotices(notices);
  }

  // ---- Saved Analyses (Stage 8B-3B-1) -----------------------------------------------------------
  // "Save Analysis" copies the comparison (every molecule's computed profile and the ranking as it
  // was shown) into the library; opening one puts it back without recalculating anything.

  function defaultAnalysisName(): string {
    const l = latestRef.current;
    const mode = getComparisonMode(l.rankingMode);
    return `Ranking of ${l.comparisonMolecules.length} molecule${l.comparisonMolecules.length === 1 ? "" : "s"}, ${mode.label}`.slice(0, 100);
  }

  async function saveCurrentAnalysis(name: string, announce = true): Promise<boolean> {
    setSaveBusy(true);
    try {
      await snapshotTask.flushNow();
      const capture = captureRanking();
      if (!capture || !capture.results || latestRef.current.isAnalyzing) {
        setSaveMessage({ tone: "warn", text: "Add at least one molecule to the comparison before saving." });
        return false;
      }
      const saved = await getAppAnalysisLibrary().save("ranking", {
        name,
        summary: describeRankingAnalysis(capture.results.data, capture.inputs.rankingMode),
        inputs: capture.inputs,
        results: capture.results,
      });
      if (!saved.ok) {
        setSaveMessage({ tone: "warn", text: `The analysis was not saved: ${saved.error.message}` });
        return false;
      }
      if (announce) setSaveMessage({ tone: "info", text: `Saved “${saved.value.name}” to Saved analyses.` });
      return true;
    } finally {
      setSaveBusy(false);
    }
  }

  /** Replaces the Ranking workspace with a saved analysis, as one transaction (see transferIntoEditors). */
  async function applySavedAnalysis(opened: OpenedAnalysis<RankingWorkspaceInputs, RankingWorkspaceResults>): Promise<boolean> {
    const api = ketcherRef.current;
    if (!api || openingRef.current) return false;
    openingRef.current = true;
    setIsOpening(true);
    snapshotTask.cancel();
    restoringRef.current = true;
    const { inputs, results } = opened;
    const outcome = await transferIntoEditors(
      [{ api, source: inputs.editorKet, expectKey: inputs.editorKet ? inputs.editorKey : null }],
      persistence,
    );
    if (outcome.kind !== "adopted") {
      setRecoveryNotices((notices) => [
        ...notices,
        {
          tone: "warn",
          text:
            outcome.kind === "rolled-back"
              ? `“${opened.record.name}” could not be opened. Your Ranking workspace is unchanged.`
              : `“${opened.record.name}” could not be opened and the editor could not be restored. Your saved workspace is unchanged; reload this page to bring it back.`,
        },
      ]);
      if (outcome.kind === "rolled-back") requestPersistRef.current();
      openingRef.current = false;
      setIsOpening(false);
      window.setTimeout(() => {
        restoringRef.current = false;
      }, 500);
      return false;
    }

    // Success: the old workspace's callbacks are invalid and the saved analysis is the workspace now.
    pendingEditorRef.current = null;
    snapshotRef.current = { ket: outcome.editors[0].ket, key: outcome.editors[0].key };
    svgAttemptedRef.current.clear(); // previews are drawn again for the opened molecules
    setActiveCategory(inputs.activeCategory);
    setRankingMode(inputs.rankingMode);
    setInputsOnlyRestored(false);
    setRecoveryNotices(
      opened.resultsDropped ? [{ tone: "warn", text: "The saved comparison could not be validated and was not opened. The drawing was." }] : [],
    );
    if (results) {
      const molecules: ComparisonMolecule[] = results.data.molecules.map((molecule) => ({ ...molecule, structureSvg: null }));
      const saved = results.data.displayed;
      const again = deriveRanking(molecules, inputs.rankingMode);
      const derived = displayedRankingSnapshot(again.rankedRows, again.rankById, inputs.rankingMode);
      const orderChanged = Boolean(saved && saved.modeId === derived.modeId && JSON.stringify(saved) !== JSON.stringify(derived));
      setComparisonMolecules(molecules);
      resetWorkspaceHistory();
      setResultMeta({
        computedAt: results.computedAt,
        engineVersion: results.engineVersion,
        restored: false,
        opened: { name: opened.record.name, savedAt: opened.record.updatedAt },
        engineMismatch: opened.engineMismatch || orderChanged,
      });
      setStatus(`Opened saved analysis “${opened.record.name}” with ${molecules.length} molecule${molecules.length === 1 ? "" : "s"}. Nothing was recalculated.`);
    } else {
      setComparisonMolecules([]);
      resetWorkspaceHistory();
      setResultMeta(null);
      setStatus(`Opened saved analysis “${opened.record.name}” (drawing only).`);
    }
    // One write replaces the automatic workspace with the opened analysis.
    persistence.requestSave(() => ({ inputs: opened.inputs, results: opened.results }));
    await persistence.flush();
    openingRef.current = false;
    setIsOpening(false);
    window.setTimeout(() => {
      restoringRef.current = false;
      snapshotTask.schedule();
    }, 500);
    return true;
  }

  const savedOpen = useSavedAnalysisOpen<RankingWorkspaceInputs, RankingWorkspaceResults>({
    page: "ranking",
    openRequest,
    onOpenHandled,
    ready: recovery !== null && ketcher !== null,
    busyReason: () =>
      latestRef.current.isAnalyzing || openingRef.current ? "Wait for the current analysis to finish before opening a saved one." : null,
    hasUnsavedWork: () => captureRanking() !== null,
    canSaveCurrent: () => Boolean(latestRef.current.resultMeta) && latestRef.current.comparisonMolecules.length > 0,
    saveCurrent: (name) => saveCurrentAnalysis(name, false),
    defaultName: defaultAnalysisName,
    apply: applySavedAnalysis,
    notify: (item) => setRecoveryNotices((notices) => [...notices, item]),
  });

  useEffect(() => {
    ketcherRef.current = ketcher;
    requestPersistRef.current = requestPersist;
    restoreEditorRef.current = () => void restoreEditor();
    applyRestoreRef.current = applyRestoredRanking;
    snapshotTask.setTask(takeEditorSnapshot);
    moleculesRef.current = comparisonMolecules;
    latestRef.current = {
      comparisonMolecules,
      activeCategory,
      rankingMode,
      resultMeta,
      displayed: displayedRankingSnapshot(rankedRows, rankById, rankingMode),
      isAnalyzing,
    };
  });

  // Autosave: only settled state is watched (the debounce keeps rapid edits out of storage).
  useEffect(() => {
    requestPersistRef.current();
  }, [comparisonMolecules, activeCategory, rankingMode, resultMeta]);

  useEffect(() => {
    if (!recovery) return;
    try {
      applyRestoreRef.current?.(recovery);
    } finally {
      // Saving starts only after the recovered record has been applied (or deliberately skipped).
      persistence.resumeAfterRestore();
    }
  }, [recovery, persistence]);

  useEffect(() => {
    if (ketcher && pendingEditorRef.current) restoreEditorRef.current();
  }, [ketcher, editorRestoreVersion]);

  // Previews are drawn again from the saved SMILES (they are not stored).
  useEffect(() => {
    const missing = comparisonMolecules.filter((m) => m.structureSvg === null && !svgAttemptedRef.current.has(m.id));
    if (missing.length === 0) return;
    missing.forEach((m) => svgAttemptedRef.current.add(m.id));
    void Promise.all(
      missing.map(async (m) => ({ id: m.id, smiles: m.smiles, svg: await getMoleculeSvg(m.smiles).catch(() => null) })),
    ).then((entries) => {
      setComparisonMolecules((previous) =>
        previous.map((m) => {
          const entry = entries.find((candidate) => candidate.id === m.id && candidate.smiles === m.smiles);
          return entry && entry.svg && m.structureSvg === null ? { ...m, structureSvg: entry.svg } : m;
        }),
      );
    });
  }, [comparisonMolecules]);

  useEffect(() => {
    return () => snapshotTask.cancel();
  }, [snapshotTask]);

  function handleEditorChange() {
    // Programmatic restores are not user edits.
    if (restoringRef.current) return;
    // The drawing no longer comes from the name that was entered.
    resolutionRef.current = null;
    snapshotTask.schedule();
  }

  async function discardRecovered() {
    void persistence.discard();
    pendingEditorRef.current = null;
    snapshotRef.current = { ket: null, key: null };
    snapshotTask.cancel();
    setComparisonMolecules([]);
    resetWorkspaceHistory();
    setResultMeta(null);
    setInputsOnlyRestored(false);
    setRecoveryNotices([]);
    setStatus("Recovered work discarded.");
    try {
      await ketcher?.setMolecule("");
    } catch {
      // The editor will simply keep its content.
    }
  }

  // What was recovered and what could not be saved.
  const workspaceNotices: WorkspaceNoticeItem[] = [...recoveryNotices];
  if (resultMeta?.restored) {
    workspaceNotices.push({
      tone: "info",
      text: `Molecules restored from your previous session (computed ${new Date(resultMeta.computedAt).toLocaleString()}) were not recalculated.`,
    });
  } else if (inputsOnlyRestored) {
    workspaceNotices.push({ tone: "info", text: "Restored your drawing from your previous session." });
  }
  if (resultMeta?.opened) {
    workspaceNotices.push({
      tone: "info",
      text: `Opened saved analysis “${resultMeta.opened.name}” (saved ${new Date(resultMeta.opened.savedAt).toLocaleString()}; computed ${new Date(resultMeta.computedAt).toLocaleString()}). The profiles were not recalculated.`,
    });
  }
  if (saveMessage) workspaceNotices.push(saveMessage);
  if (resultMeta?.engineMismatch) {
    workspaceNotices.push({
      tone: "warn",
      text: "These results were saved by an earlier version of the ranking code, or they no longer sort the way they did. They are shown as saved profiles and were not recalculated.",
    });
  }
  if (!persistenceStatus.available) {
    workspaceNotices.push({ tone: "warn", text: "Browser storage is unavailable, so your work on this page will not be saved." });
  }
  if (persistenceStatus.saveError) {
    workspaceNotices.push({
      tone: "warn",
      text: persistenceStatus.saveError.code === "quota"
        ? "Your latest changes could not be saved because browser storage is full."
        : `Your latest changes could not be saved (${persistenceStatus.saveError.message}).`,
    });
  }
  if (persistenceStatus.resultsOmitted) {
    workspaceNotices.push({ tone: "warn", text: "The comparison was too large to save; your drawing was saved without it." });
  }

  /** Puts a molecule list on screen. Everything derived (order, ranks, values) is computed from it again. */
  function commitList(next: ComparisonMolecule[]) {
    moleculesRef.current = next;
    setComparisonMolecules(next);
    setResultMeta((meta) =>
      next.length === 0 ? null : meta ?? { computedAt: new Date().toISOString(), engineVersion: RANKING_ENGINE_VERSION, restored: false, engineMismatch: false },
    );
    setInputsOnlyRestored(false);
    setEditingId((id) => (id !== null && next.some((molecule) => molecule.id === id) ? id : null));
  }

  /** One list change, recorded for Undo as one operation. */
  function recordList(label: string, next: ComparisonMolecule[]) {
    return history.run(label, async () => ({ molecules: moleculesRef.current }), async () => { commitList(next); }, { molecules: next });
  }

  async function stepHistory(direction: "undo" | "redo") {
    if (isAnalyzing || openingRef.current) return;
    const available = history.getState();
    const label = direction === "undo" ? available.undoLabel : available.redoLabel;
    if (!label) return;
    const state = await history[direction](async () => ({ molecules: moleculesRef.current }), async (target) => { commitList(target.molecules); return true; });
    setStatus(state ? `${direction === "undo" ? "Undid" : "Redid"} ${label}.` : `The ${label} could not be ${direction === "undo" ? "undone" : "redone"}. The comparison is unchanged.`);
  }

  // Same keys as Properties. Text fields and Ketcher keep their own Undo (see the shortcut registry); this one is for the
  // molecule list and works only while the Ranking page is the one on screen.
  const historyKeys = () => !isAnalyzing && !isOpening && rootRef.current !== null && rootRef.current.closest("[hidden]") === null;
  useShortcut(SHORTCUTS.undo, () => void stepHistory("undo"), historyKeys);
  useShortcut(SHORTCUTS.redo, () => void stepHistory("redo"), historyKeys);

  /** The molecule in the editor, analysed. Null (with the reason in the status line) when it cannot be compared. */
  async function prepareFromEditor(excludeId: number | null) {
    if (!ketcher) {
      setStatus("The molecule editor is still loading. Try again in a second.");
      return null;
    }
    const safeSmiles = sanitizeDisplayedSmiles(await ketcher.getSmiles());
    if (!safeSmiles) {
      setStatus("Draw a molecule or enter a name first.");
      return null;
    }
    if (safeSmiles.includes(".")) {
      setStatus("Use one molecule at a time on the Ranking page.");
      return null;
    }
    const twin = moleculesRef.current.find((molecule) => molecule.smiles === safeSmiles && molecule.id !== excludeId);
    if (twin) {
      setStatus(`${displayName(twin)} is already in the comparison.`);
      return null;
    }
    const hierarchy = await analyzeFunctionalGroupHierarchy(safeSmiles);
    const [profile, svg] = await Promise.all([analyzeComparisonMolecule(safeSmiles, hierarchy), getMoleculeSvg(safeSmiles)]);
    return { smiles: safeSmiles, profile, svg };
  }

  /** Enter in the name field and the primary button: adds a molecule, or replaces the one being edited. */
  async function addCurrentMoleculeToComparison(throwOnError = false) {
    if (isAnalyzing || openingRef.current) return;
    const editing = editingId !== null ? moleculesRef.current.find((molecule) => molecule.id === editingId) ?? null : null;
    if (!editing && moleculesRef.current.length >= 5) {
      setStatus("The comparison is full. Remove a molecule to add another; up to five can be compared.");
      return;
    }
    setIsAnalyzing(true);
    setStatus(editing ? `Calculating ${displayName(editing)}…` : "Calculating all comparisons for this molecule…");
    try {
      const entered = nameFromResolution(resolutionRef.current);
      const prepared = await prepareFromEditor(editing ? editing.id : null);
      if (!prepared) return;
      resolutionRef.current = null;
      if (editing) {
        // Replace in place: same position and label; the name follows the structure it was entered for.
        const keepName = !entered && prepared.smiles === editing.smiles ? editing.name : undefined;
        const updated: ComparisonMolecule = { ...editing, smiles: prepared.smiles, structureSvg: prepared.svg, profile: prepared.profile, name: entered ?? keepName };
        await recordList(`replacing ${displayName(editing)}`, moleculesRef.current.map((molecule) => (molecule.id === editing.id ? updated : molecule)));
        setEditingId(null);
        setStatus(`Replaced ${displayName(editing)} with ${displayName(updated)}.`);
      } else {
        const added: ComparisonMolecule = {
          id: Date.now() + Math.random(),
          label: getNextComparisonLabel(moleculesRef.current),
          name: entered ?? undefined,
          smiles: prepared.smiles,
          structureSvg: prepared.svg,
          profile: prepared.profile,
        };
        await recordList(`adding ${displayName(added)}`, [...moleculesRef.current, added]);
        setStatus(`Added ${displayName(added)}.`);
      }
    } catch (error) {
      console.error("Ranking comparison analysis error:", error);
      setStatus("Something went wrong while calculating the comparison.");
      if (throwOnError) throw error;
    } finally {
      setIsAnalyzing(false);
    }
  }

  function removeComparisonMolecule(id: number) {
    const target = moleculesRef.current.find((molecule) => molecule.id === id);
    if (!target) return;
    void recordList(`removing ${displayName(target)}`, moleculesRef.current.filter((molecule) => molecule.id !== id));
    setStatus(`Removed ${displayName(target)}.`);
  }

  async function editComparisonMolecule(id: number) {
    const target = moleculesRef.current.find((molecule) => molecule.id === id);
    if (!target || !ketcher || isAnalyzing) return;
    resolutionRef.current = null;
    setEditingId(id);
    try {
      await ketcher.setMolecule(target.smiles);
      snapshotTask.schedule();
      setStatus(`Editing ${displayName(target)}. Change the drawing or enter another name, then choose Replace.`);
    } catch {
      setEditingId(null);
      setStatus(`${displayName(target)} could not be loaded into the editor.`);
    }
  }

  async function cancelEdit() {
    setEditingId(null);
    resolutionRef.current = null;
    await ketcher?.setMolecule("");
    snapshotTask.schedule();
    setStatus("Edit cancelled. The comparison is unchanged.");
  }

  async function clearCurrentMolecule() {
    resolutionRef.current = null;
    await ketcher?.setMolecule("");
    snapshotTask.schedule();
    setStatus(editingId !== null ? "Editor cleared. The molecule being edited is unchanged until you replace it." : "Editor cleared. The comparison is unchanged.");
  }

  function clearComparison() {
    const count = moleculesRef.current.length;
    if (count === 0) return;
    // Clear all also discards the saved comparison and invalidates any restoration still in flight; Undo brings the list back.
    void persistence.discard();
    setRecoveryNotices([]);
    void recordList("clearing the comparison", []);
    snapshotTask.schedule();
    setStatus(`Cleared ${count} molecule${count === 1 ? "" : "s"}. Undo brings them back.`);
  }

  function selectCategory(category: ComparisonCategory) {
    setActiveCategory(category);
    const firstMode = COMPARISON_MODES.find((mode) => mode.category === category);
    if (firstMode) setRankingMode(firstMode.id);
  }

  const incoming = useIncomingMolecule({ destination: "acidBase", api: ketcher, ready: recovery !== null && ketcher !== null, expectRestore: recovery?.kind === "restored" });
  const editingMolecule = editingId !== null ? comparisonMolecules.find((molecule) => molecule.id === editingId) ?? null : null;
  const full = comparisonMolecules.length >= 5;
  const busy = isAnalyzing || isOpening;
  return (
    <section className="ranking-page rk-page" ref={rootRef}>
      {incoming}
      <div className="ranking-hero">
        <ToolHeader
          group="Analyze"
          title="Ranking"
          headingLevel={1}
          purpose="Compare up to five molecules by one property at a time."
          evidence="estimate"
          steps={[
            { label: "Choose a comparison", detail: "Pick the property, such as acidity or stability." },
            { label: "Add molecules", detail: "By name, SMILES or drawing." },
            { label: "Read the order", detail: "Each result says why it ranks where it does." },
          ]}
        />
      </div>

      <WorkspaceNotice
        notices={workspaceNotices}
        onDiscard={resultMeta?.restored || inputsOnlyRestored ? () => void discardRecovered() : undefined}
        discardDisabled={isAnalyzing}
      />

      {savedOpen.prompt && (
        <ReplaceWorkspacePrompt
          name={savedOpen.prompt.opened.record.name}
          canSaveFirst={Boolean(resultMeta) && comparisonMolecules.length > 0 && !isAnalyzing}
          busy={savedOpen.saveBusy}
          onChoose={(choice) => void savedOpen.resolve(choice)}
        />
      )}

      <div className="rk-layout">
        <section className="card rk-choose" aria-label="Choose a comparison">
          <h2>Choose a comparison</h2>
          <div className="ranking-select-grid">
            <label className="ranking-select-field">
              <span>Property</span>
              <select value={activeCategory} onChange={(event) => selectCategory(event.target.value as ComparisonCategory)} aria-label="Comparison category">
                {COMPARISON_CATEGORIES.map((category) => (
                  <option key={category} value={category}>{category}</option>
                ))}
              </select>
            </label>
            <label className="ranking-select-field">
              <span>Comparison</span>
              <select value={rankingMode} onChange={(event) => setRankingMode(event.target.value as ComparisonModeId)} aria-label="Comparison mode">
                {visibleModes.map((mode) => (
                  <option key={mode.id} value={mode.id}>{mode.label}</option>
                ))}
              </select>
            </label>
          </div>
        </section>

        <aside className="card ranking-editor-card rk-editor" aria-label="Molecules">
          <div className="card-header">
            <h2>{editingMolecule ? `Editing ${displayName(editingMolecule)}` : "Add a molecule"}</h2>
            {ketcher ? <span className="rk-count" aria-label={`${comparisonMolecules.length} of 5 molecules`}>{comparisonMolecules.length} of 5</span> : <span className="status loading" role="status">Loading editor</span>}
          </div>

          <div className="ranking-ketcher-box">
            <MoleculeDrawer
              globalKey="rankingKetcher"
              onReady={setKetcher}
              onChange={handleEditorChange}
              onStructureLoaded={() => snapshotTask.schedule()}
              onNameStructureApplied={(resolution) => { resolutionRef.current = resolution; }}
              onNameSubmitProcess={() => addCurrentMoleculeToComparison(true)}
            />
          </div>

          <div className="rk-editor-actions">
            <button className="primary-button" onClick={() => void addCurrentMoleculeToComparison()} disabled={busy || !ketcher || (!editingMolecule && full)}>
              {isAnalyzing ? "Calculating…" : editingMolecule ? `Replace ${displayName(editingMolecule)}` : "Add to comparison"}
            </button>
            {editingMolecule ? (
              <button className="secondary-button" onClick={() => void cancelEdit()} disabled={busy || !ketcher}>Cancel edit</button>
            ) : null}
            <button className="secondary-button" onClick={() => void clearCurrentMolecule()} disabled={busy || !ketcher}>Clear editor</button>
          </div>

          <p className="reaction-progress ranking-status" aria-live="polite" data-testid="ranking-status">
            {isAnalyzing && <span className="loading-spinner" aria-hidden="true" />}
            {status}
          </p>

          {comparisonMolecules.length > 0 ? (
            <div className="rk-roster" data-testid="ranking-roster">
              <h3>In this comparison</h3>
              <ul>
                {comparisonMolecules.map((molecule) => (
                  <li key={molecule.id} className={molecule.id === editingId ? "is-editing" : ""} data-molecule-id={molecule.id}>
                    <span className="rk-roster-name">{displayName(molecule)}</span>
                    <button type="button" className="rk-link" onClick={() => void editComparisonMolecule(molecule.id)} disabled={busy || !ketcher} aria-label={`Edit ${displayName(molecule)}`}>Edit</button>
                    <button type="button" className="rk-link" onClick={() => removeComparisonMolecule(molecule.id)} disabled={isOpening} aria-label={`Remove ${displayName(molecule)} from the comparison`}>Remove</button>
                  </li>
                ))}
              </ul>
              <div className="rk-roster-actions">
                <HistoryControls history={history} disabled={busy} onUndo={() => void stepHistory("undo")} onRedo={() => void stepHistory("redo")} />
                <button className="secondary-button" onClick={clearComparison} disabled={busy}>Clear all</button>
                <button
                  className="secondary-button"
                  onClick={() => {
                    setSaveMessage(null);
                    setSaveForm({ name: defaultAnalysisName() });
                  }}
                  disabled={!resultMeta || busy || saveBusy}
                  data-shortcut="save"
                  title={saveHint("Keep this comparison in Saved analyses")}
                >
                  Save Analysis
                </button>
              </div>
            </div>
          ) : (
            <div className="rk-roster-actions">
              <HistoryControls history={history} disabled={busy} onUndo={() => void stepHistory("undo")} onRedo={() => void stepHistory("redo")} />
            </div>
          )}

          {saveForm && (
            <SaveAnalysisForm
              name={saveForm.name}
              busy={saveBusy}
              onChange={(name) => setSaveForm({ name })}
              onCancel={() => setSaveForm(null)}
              onSubmit={() => {
                void saveCurrentAnalysis(saveForm.name).then((saved) => {
                  if (saved) setSaveForm(null);
                });
              }}
            />
          )}
        </aside>

        <main className="rk-results" aria-label="Ranking results">
          {comparisonMolecules.length === 0 ? (
            <section className="card ranking-empty-state rk-empty">
              <h2>Add your first molecule</h2>
              <p>Enter a name or SMILES, or draw a structure, then add it. The ordered results appear here.</p>
            </section>
          ) : (
            <RankingResults mode={activeMode} rows={rankedRows} rankById={rankById} />
          )}
        </main>
      </div>
    </section>
  );
}
