/**
 * The optional diagnostic record of a bug report: a fixed set of fields, built only from what is listed here. Error
 * messages are never kept, because they can quote what was typed or drawn; only the error type and the bundle line are.
 * The record stays in memory until the person includes it in a report.
 */
const BROWSERS: [string, RegExp][] = [
  ["Edge", /Edg(?:e|A|iOS)?\/(\d+)/],
  ["Opera", /OPR\/(\d+)/],
  ["Firefox", /(?:Firefox|FxiOS)\/(\d+)/],
  ["Chrome", /(?:Chrome|CriOS)\/(\d+)/],
  ["Safari", /Version\/(\d+)[\d.]*.*Safari\//],
];

export function describeBrowser(userAgent: string): string | null {
  for (const [name, pattern] of BROWSERS) {
    const version = pattern.exec(userAgent)?.[1];
    if (version) return `${name} ${version}`;
  }
  return null;
}

const ERROR_NAME = /^(?:Error|[A-Z][A-Za-z]{0,40}(?:Error|Exception))$/;
/** A stack frame in one of the application's own scripts; only the file's base name and position are captured. */
const APP_FRAME = /^\s*(?:at |[\w.<>]*@).*\/(?:assets|src)\/(?:[\w.-]+\/)*([\w.-]+\.(?:m?js|tsx?))(?:\?[\w=&.-]*)?:(\d+):(\d+)/m;

export function summarizeError(error: unknown): string {
  const { name, stack, message } = (error ?? {}) as { name?: unknown; stack?: unknown; message?: unknown };
  const type = typeof name === "string" && ERROR_NAME.test(name) ? name : "Error";
  if (typeof stack !== "string") return type;
  // V8 repeats the message at the top of the stack; it must not be read as a frame.
  const frames = typeof message === "string" && message ? stack.replace(message, "") : stack;
  const frame = APP_FRAME.exec(frames);
  return frame ? `${type} at ${frame[1]}:${frame[2]}:${frame[3]}` : type;
}

type EventSource = { addEventListener: (name: string, listener: (event: { error?: unknown; reason?: unknown }) => void) => void };

export function createErrorLog() {
  let entries: string[] = [];
  const record = (error: unknown) => {
    const summary = summarizeError(error);
    entries = [...entries.filter((entry) => entry !== summary), summary].slice(-3);
  };
  return {
    list: () => [...entries],
    /** Observes uncaught errors without handling them, so the browser still reports them as usual. */
    install: (source: EventSource) => {
      source.addEventListener("error", (event) => record(event.error));
      source.addEventListener("unhandledrejection", (event) => record(event.reason));
    },
  };
}

export const errorLog = createErrorLog();

export type DiagnosticInput = { build: string; subject: string; workspace: string; userAgent: string; errors: string[] };

export function diagnosticLines({ build, subject, workspace, userAgent, errors }: DiagnosticInput): string[] {
  const browser = describeBrowser(userAgent);
  return [
    ...(build ? [`Build: ${build}`] : []),
    `Subject: ${subject}`,
    `Workspace: ${workspace}`,
    ...(browser ? [`Browser: ${browser}`] : []),
    ...errors.map((error) => `Recent error: ${error}`),
  ];
}
