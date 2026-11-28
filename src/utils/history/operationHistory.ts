/**
 * Bounded, session-only Undo/Redo for page-level operations (not Ketcher's own editing history, which is left alone).
 *
 * One history belongs to one workspace. A state holds only what is needed to put the workspace's input back; derived
 * results are recalculated by the page after a restore. Operations, undo and redo run one at a time, so `run` must not be
 * called from inside another `run` of the same history.
 */
export type HistoryStatus = { undoLabel: string | null; redoLabel: string | null; busy: boolean };

/** Reads the workspace's current state, or null when it cannot be read. */
export type CaptureState<S> = () => Promise<S | null>;
/** Puts a state back. Returns false (or throws) when the workspace was left as it was. */
export type RestoreState<S> = (state: S) => Promise<boolean>;

type Entry<S> = { label: string; state: S };

type Options<S> = {
  /** Whether two states are the same workspace content: an operation between equal states is not recorded. */
  same: (a: S, b: S) => boolean;
  /** Comparison used for edits made outside the history, when it differs from `same`. */
  sameContent?: (a: S, b: S) => boolean;
  limit?: number;
};

export class OperationHistory<S> {
  private past: Entry<S>[] = [];
  private future: Entry<S>[] = [];
  /** The state the last operation, undo or redo left behind. */
  private latest: S | null = null;
  private pending = 0;
  private tail: Promise<unknown> = Promise.resolve();
  private listeners = new Set<() => void>();
  private status: HistoryStatus = { undoLabel: null, redoLabel: null, busy: false };
  private readonly options: Options<S>;

  constructor(options: Options<S>) {
    this.options = options;
  }

  getState = (): HistoryStatus => this.status;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };

  /**
   * Performs one logical operation and records it if it changed something. An operation that returns false (cancelled or
   * failed) or throws is not recorded. `after` names the resulting state when the workspace cannot be read afterwards.
   */
  run(label: string, capture: CaptureState<S>, perform: () => Promise<boolean | void>, after?: S): Promise<boolean> {
    return this.enqueue(async () => {
      const before = await read(capture);
      if ((await perform()) === false) return false;
      if (before === null) return true;
      const result = after ?? (await read(capture));
      if (result === null || this.options.same(before, result)) return true;
      this.past = [...this.past, { label, state: before }].slice(-(this.options.limit ?? 20));
      this.future = [];
      this.latest = result;
      return true;
    });
  }

  /** Returns the restored state, or null when there was nothing to undo or it could not be restored. */
  undo(capture: CaptureState<S>, restore: RestoreState<S>): Promise<S | null> {
    return this.step("past", capture, restore);
  }

  redo(capture: CaptureState<S>, restore: RestoreState<S>): Promise<S | null> {
    return this.step("future", capture, restore);
  }

  /** Tell the history what the workspace holds after an edit it did not make: a changed workspace invalidates Redo. */
  noteExternalState(state: S): void {
    if (this.pending === 0 && this.dropRedoIfChanged(state)) this.publish();
  }

  private dropRedoIfChanged(state: S): boolean {
    if (this.latest === null || this.future.length === 0) return false;
    if ((this.options.sameContent ?? this.options.same)(this.latest, state)) return false;
    this.future = [];
    return true;
  }

  private step(from: "past" | "future", capture: CaptureState<S>, restore: RestoreState<S>): Promise<S | null> {
    return this.enqueue(async () => {
      const source = from === "past" ? this.past : this.future;
      const entry = source.at(-1);
      if (!entry) return null;
      const current = await read(capture);
      if (current === null) return null;
      // Redo only applies to the workspace that Undo left behind.
      if (from === "future" && this.dropRedoIfChanged(current)) return null;
      try {
        if (!(await restore(entry.state))) return null;
      } catch {
        return null;
      }
      source.pop();
      (from === "past" ? this.future : this.past).push({ label: entry.label, state: current });
      this.latest = entry.state;
      return entry.state;
    });
  }

  private enqueue<T>(task: () => Promise<T>): Promise<T> {
    this.pending += 1;
    this.publish();
    const result = this.tail.then(task).finally(() => {
      this.pending -= 1;
      this.publish();
    });
    this.tail = result.catch(() => undefined);
    return result;
  }

  private publish(): void {
    const next = { undoLabel: this.past.at(-1)?.label ?? null, redoLabel: this.future.at(-1)?.label ?? null, busy: this.pending > 0 };
    if (next.undoLabel === this.status.undoLabel && next.redoLabel === this.status.redoLabel && next.busy === this.status.busy) return;
    this.status = next;
    this.listeners.forEach((listener) => listener());
  }
}

async function read<S>(capture: CaptureState<S>): Promise<S | null> {
  try {
    return await capture();
  } catch {
    return null;
  }
}
