/**
 * A scientific term that explains itself (Stage 29B-1E-4). `id` is a Library entry id; the explanation is that entry's own
 * definition, equation and drawing. Activating the term (click, touch, Enter or Space) opens one compact panel next to it;
 * "Open in Library" shows the full entry over the current tool, which stays mounted behind it.
 *
 * An id that names no entry renders its label as ordinary text. Nothing here runs a calculation or changes a tool's inputs.
 */
import { lazy, Suspense, useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useNavigation } from "../../navigation/NavigationContext";
import { useEscapeLayer } from "../shortcuts/useShortcuts";
import { loadContextTerms, useContextCard } from "./termRegistry";

const TermCard = lazy(() => import("./LibraryTermCard"));

const SHEET_QUERY = "(max-width: 560px)";
const WIDTH = 360;
const MARGIN = 8;

/** Only one explanation is ordinarily open: opening another closes this one. */
let closeActive: (() => void) | null = null;

interface Placement { style: CSSProperties; sheet: boolean }

function place(trigger: HTMLElement, panel: HTMLElement | null): Placement | "hidden" {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  if (window.matchMedia(SHEET_QUERY).matches) return { style: {}, sheet: true };
  const rect = trigger.getBoundingClientRect();
  // The sticky application header is measured by the shell; the panel never slides under it.
  const shell = Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--shell-h")) || 61;
  const top = shell + MARGIN;
  if (rect.bottom < top - MARGIN || rect.top > vh) return "hidden"; // the term has scrolled out of sight
  const width = Math.min(WIDTH, vw - 2 * MARGIN);
  const left = Math.max(MARGIN, Math.min(rect.left, vw - width - MARGIN));
  const height = panel?.offsetHeight ?? 220;
  const GAP = 4;
  const below = vh - rect.bottom - MARGIN - GAP;
  const above = rect.top - top - GAP;
  // Below when it fits, else above when that fits, else whichever side is larger (the panel then scrolls inside).
  const placeBelow = below >= height || (above < height && below >= above);
  const available = Math.max(120, placeBelow ? below : above);
  const shown = Math.min(height, available);
  const y = placeBelow ? rect.bottom + GAP : Math.max(top, rect.top - shown - GAP);
  return { style: { left, top: y, width, maxHeight: available }, sheet: false };
}

export function LibraryTerm({ id, label, children }: { id: string; label?: string; children?: ReactNode }) {
  const text = children ?? label;
  const card = useContextCard(id);
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [placement, setPlacement] = useState<Placement>({ style: {}, sheet: false });
  const panelId = useId();
  const navigation = useNavigation();
  const closeSelf = useRef<() => void>(() => undefined);

  useEffect(() => { void loadContextTerms(); }, []);

  const close = useCallback((restoreFocus = true) => {
    setOpen(false);
    if (closeActive === closeSelf.current) closeActive = null;
    if (restoreFocus) trigger.current?.focus({ preventScroll: true });
  }, []);
  useEffect(() => { closeSelf.current = () => close(false); }, [close]);

  useEscapeLayer(open, () => close());

  const reposition = useCallback(() => {
    if (!trigger.current) return;
    const next = place(trigger.current, panel.current);
    if (next === "hidden") close(false); // the term scrolled out of sight
    else setPlacement(next);
  }, [close]);

  useLayoutEffect(() => {
    if (!open) return undefined;
    reposition();
    const node = panel.current;
    node?.focus({ preventScroll: true });
    // A second pass once the lazy card has its real height.
    const settle = new ResizeObserver(reposition);
    if (node) settle.observe(node);
    window.addEventListener("resize", reposition);
    window.addEventListener("scroll", reposition, true);
    return () => { settle.disconnect(); window.removeEventListener("resize", reposition); window.removeEventListener("scroll", reposition, true); };
  }, [open, reposition]);

  // A press outside the panel and the term closes it without moving focus away from where the person went.
  useEffect(() => {
    if (!open) return undefined;
    const onPress = (event: PointerEvent) => {
      const target = event.target as Node;
      if (panel.current?.contains(target) || trigger.current?.contains(target)) return;
      close(false);
    };
    document.addEventListener("pointerdown", onPress, true);
    return () => document.removeEventListener("pointerdown", onPress, true);
  }, [open, close]);

  useEffect(() => () => { if (closeActive === closeSelf.current) closeActive = null; }, []);

  if (!card || !text) return <>{text}</>;

  const toggle = () => {
    if (open) { close(); return; }
    if (closeActive && closeActive !== closeSelf.current) closeActive();
    closeActive = closeSelf.current;
    setOpen(true);
  };

  // Tab stays on the controls of the open panel; Escape is handled by the shared layer.
  const onPanelKey = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Tab" || !panel.current) return;
    const items = [...panel.current.querySelectorAll<HTMLElement>("button:not([disabled])")];
    if (items.length === 0) { event.preventDefault(); return; }
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    if (event.shiftKey && (active === first || active === panel.current)) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && active === last) { event.preventDefault(); first.focus(); }
  };

  const shown = placement;
  return (
    <>
      <button
        aria-controls={open ? panelId : undefined}
        aria-expanded={open}
        aria-haspopup="dialog"
        className="lib-term"
        data-library-term={id}
        onClick={toggle}
        ref={trigger}
        type="button"
      >{text}</button>
      {open && shown ? createPortal(
        <div
          aria-label={card.name}
          className={shown.sheet ? "lib-term-panel is-sheet" : "lib-term-panel"}
          data-testid="library-term-panel"
          data-term-id={id}
          id={panelId}
          onKeyDown={onPanelKey}
          ref={panel}
          role="dialog"
          style={shown.style}
          tabIndex={-1}
        >
          <Suspense fallback={<p className="lib-term-loading" role="status">Loading…</p>}>
            <TermCard
              card={card}
              onClose={() => close()}
              onOpenLibrary={() => { close(false); navigation.openLibraryEntry(id, trigger.current); }}
            />
          </Suspense>
        </div>,
        document.body,
      ) : null}
    </>
  );
}
