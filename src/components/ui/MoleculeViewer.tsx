import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { createPortal } from "react-dom";
import { SHORTCUTS } from "../../utils/shortcuts/definitions";
import { svgIntrinsicSize } from "../../utils/svgSize";
import { matches } from "../shortcuts/useShortcuts";
import { Icon } from "./Icon";
import { useDialog } from "./useDialog";

const MIN_ZOOM = 0.25;
const MAX_ZOOM = 24;
const STEP = 1.25;

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

export type MoleculeViewerProps = { svg: string; title: string; onClose: () => void; toolbar?: React.ReactNode; /** Copies the structure and returns what happened. */ onCopy?: () => Promise<string> };

/**
 * A full-window viewer for a molecular SVG. The SVG is the exact depiction that was on the page (highlights, wedges, charges,
 * labels), re-laid-out at a larger size: it is resized, never rasterised, so it stays sharp at any zoom.
 */
export function MoleculeViewer({ svg, title, onClose, toolbar, onCopy }: MoleculeViewerProps) {
  const [copied, setCopied] = useState("");
  const dialogRef = useDialog<HTMLDivElement>(true, onClose);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const { width: naturalWidth, height: naturalHeight } = useMemo(() => svgIntrinsicSize(svg), [svg]);
  const [stage, setStage] = useState({ width: 0, height: 0 });
  const [zoom, setZoom] = useState(1); // relative to "fit"
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ distance: number; zoom: number; pan: { x: number; y: number }; centre: { x: number; y: number } } | null>(null);
  const stateRef = useRef({ zoom: 1, pan: { x: 0, y: 0 } });
  useEffect(() => { stateRef.current = { zoom, pan }; });

  useLayoutEffect(() => {
    const node = stageRef.current;
    if (!node) return undefined;
    const measure = () => setStage({ width: node.clientWidth, height: node.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const fitScale = stage.width > 0 ? Math.min((stage.width - 24) / naturalWidth, (stage.height - 24) / naturalHeight) : 1;
  const displayWidth = naturalWidth * fitScale * zoom;
  const displayHeight = naturalHeight * fitScale * zoom;

  const fit = useCallback(() => { setZoom(1); setPan({ x: 0, y: 0 }); }, []);
  /** Zoom keeping the point (px, py), measured from the stage centre, fixed on screen. */
  const zoomTo = useCallback((next: number, px = 0, py = 0) => {
    const { zoom: current, pan: currentPan } = stateRef.current;
    const target = clamp(next, MIN_ZOOM, MAX_ZOOM);
    const ratio = target / current;
    setZoom(target);
    setPan({ x: px - (px - currentPan.x) * ratio, y: py - (py - currentPan.y) * ratio });
  }, []);
  /** 100% means one SVG pixel per CSS pixel. */
  const actualSize = useCallback(() => { if (fitScale > 0) zoomTo(1 / fitScale); }, [fitScale, zoomTo]);

  // The wheel listener is attached natively: React's is passive, and the page must not scroll under the viewer.
  useEffect(() => {
    const node = stageRef.current;
    if (!node) return undefined;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = node.getBoundingClientRect();
      const factor = Math.exp(-event.deltaY * (event.ctrlKey ? 0.01 : 0.0015));
      zoomTo(stateRef.current.zoom * factor, event.clientX - rect.left - rect.width / 2, event.clientY - rect.top - rect.height / 2);
    };
    node.addEventListener("wheel", onWheel, { passive: false });
    return () => node.removeEventListener("wheel", onWheel);
  }, [zoomTo]);

  const centreOf = (a: { x: number; y: number }, b: { x: number; y: number }) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    setDragging(true);
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      gesture.current = { distance: Math.hypot(a.x - b.x, a.y - b.y) || 1, zoom: stateRef.current.zoom, pan: stateRef.current.pan, centre: centreOf(a, b) };
    }
  };
  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const previous = pointers.current.get(event.pointerId);
    if (!previous) return;
    const point = { x: event.clientX, y: event.clientY };
    pointers.current.set(event.pointerId, point);
    if (pointers.current.size >= 2 && gesture.current) {
      const [a, b] = [...pointers.current.values()];
      const start = gesture.current;
      const rect = event.currentTarget.getBoundingClientRect();
      const centre = centreOf(a, b);
      const target = clamp(start.zoom * (Math.hypot(a.x - b.x, a.y - b.y) / start.distance), MIN_ZOOM, MAX_ZOOM);
      const ratio = target / start.zoom;
      const px = start.centre.x - rect.left - rect.width / 2;
      const py = start.centre.y - rect.top - rect.height / 2;
      setZoom(target);
      setPan({ x: px - (px - start.pan.x) * ratio + (centre.x - start.centre.x), y: py - (py - start.pan.y) * ratio + (centre.y - start.centre.y) });
    } else if (pointers.current.size === 1) {
      setPan((current) => ({ x: current.x + point.x - previous.x, y: current.y + point.y - previous.y }));
    }
  };
  const onPointerEnd = (event: ReactPointerEvent<HTMLDivElement>) => {
    pointers.current.delete(event.pointerId);
    if (pointers.current.size < 2) gesture.current = null;
    if (pointers.current.size === 0) setDragging(false);
    else if (pointers.current.size === 1) { /* continue the drag from the remaining finger */ }
  };

  // Anywhere in the viewer. Combinations with Ctrl, Command or Alt stay with the browser, so its zoom still works.
  const onKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    // Plain keys stop here: the structure library listens on document and would act on them behind the viewer.
    if (!event.ctrlKey && !event.metaKey) event.stopPropagation();
    const move = 40;
    if (matches(SHORTCUTS.zoomIn, event)) zoomTo(zoom * STEP);
    else if (matches(SHORTCUTS.zoomOut, event)) zoomTo(zoom / STEP);
    else if (matches(SHORTCUTS.fit, event)) fit();
    else if (matches(SHORTCUTS.actualSize, event)) actualSize();
    else if (matches(SHORTCUTS.pan, event)) {
      const dx = event.key === "ArrowLeft" ? move : event.key === "ArrowRight" ? -move : 0;
      const dy = event.key === "ArrowUp" ? move : event.key === "ArrowDown" ? -move : 0;
      setPan((p) => ({ x: p.x + dx, y: p.y + dy }));
    } else if (onCopy && !event.repeat && matches(SHORTCUTS.copy, event) && (window.getSelection()?.isCollapsed ?? true)) {
      void onCopy().then(setCopied);
    } else return;
    event.preventDefault();
  };

  const percent = Math.round(fitScale * zoom * 100);
  const node = (
    <div className="mv-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div aria-label={`${title}, enlarged`} aria-modal="true" className="mv-dialog" data-testid="molecule-viewer" ref={dialogRef} role="dialog" onKeyDown={onKeyDown}>
        <div className="mv-bar">
          <span className="mv-title" title={title}>{title}</span>
          <div className="mv-tools" role="toolbar" aria-label="View controls">
            <button aria-label="Zoom out" className="mv-btn" data-testid="mv-zoom-out" onClick={() => zoomTo(zoom / STEP)} title="Zoom out (−)" type="button"><Icon name="zoomOut" /></button>
            <output aria-live="off" className="mv-zoom" data-testid="mv-zoom">{percent}%</output>
            <button aria-label="Zoom in" className="mv-btn" data-testid="mv-zoom-in" onClick={() => zoomTo(zoom * STEP)} title="Zoom in (+)" type="button"><Icon name="zoomIn" /></button>
            <button aria-label="Fit molecule to view" className="mv-btn" data-testid="mv-fit" onClick={fit} title="Fit to view (F or 0)" type="button"><Icon name="fit" /></button>
            <button className="mv-btn mv-text" data-testid="mv-reset" onClick={actualSize} title="Actual size (1)" type="button">100%</button>
            {toolbar}
          </div>
          <span className="mv-note" data-testid="mv-note" role="status">{copied}</span>
          <button aria-label="Close" className="mv-btn mv-close" data-autofocus data-testid="mv-close" onClick={onClose} title="Close (Esc)" type="button"><Icon name="close" /></button>
        </div>
        <div
          aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown + - F 0 1"
          aria-label="Molecule view"
          className={`mv-stage${dragging ? " is-dragging" : ""}`}
          data-testid="mv-stage"
          onDoubleClick={() => (zoom === 1 ? zoomTo(2.5) : fit())}
          onPointerCancel={onPointerEnd}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          ref={stageRef}
          role="application"
          tabIndex={0}
        >
          <div
            aria-hidden="true"
            className="mv-canvas"
            // The exact SVG the page was showing; only its box is resized.
            dangerouslySetInnerHTML={{ __html: svg }}
            data-testid="mv-canvas"
            style={{ width: displayWidth, height: displayHeight, left: (stage.width - displayWidth) / 2 + pan.x, top: (stage.height - displayHeight) / 2 + pan.y }}
          />
        </div>
      </div>
    </div>
  );
  return createPortal(node, document.body);
}
