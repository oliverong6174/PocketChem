// Shared headless-Chrome (CDP) helpers for the Stage 10 browser checks.
// Starts `vite preview` on the production build and a headless Chrome/Edge (see lifecycle.mjs), and exposes a tiny CDP client.
import fs from "node:fs";
import path from "node:path";
import { launchBrowser, root } from "./lifecycle.mjs";

export { root };
export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
export const q = (value) => JSON.stringify(value);

export async function waitFor(predicate, description, timeoutMs = 60000) {
  const started = Date.now();
  let last;
  while (Date.now() - started < timeoutMs) {
    try {
      last = await predicate();
      if (last) return last;
    } catch (error) {
      last = error;
    }
    await sleep(200);
  }
  throw new Error(`Timed out waiting for ${description}${last instanceof Error ? `: ${last.message}` : ""}`);
}

export class Cdp {
  constructor(url) {
    this.ws = new WebSocket(url);
    this.id = 1;
    this.pending = new Map();
    this.errors = [];
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener("open", resolve);
      this.ws.addEventListener("error", reject);
    });
    this.ws.addEventListener("message", (event) => {
      const message = JSON.parse(event.data);
      if (message.id && this.pending.has(message.id)) {
        const { resolve, reject } = this.pending.get(message.id);
        this.pending.delete(message.id);
        if (message.error) reject(new Error(message.error.message));
        else resolve(message.result);
      } else if (message.method === "Runtime.exceptionThrown") {
        this.errors.push(message.params.exceptionDetails?.exception?.description ?? "exception");
      }
    });
  }
  /** Every command is bounded: a page that stops answering (hung script, native dialog) fails with the command that hung. */
  send(method, params = {}, timeoutMs = 45000) {
    const id = this.id++;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`CDP ${method} did not answer within ${timeoutMs} ms: ${JSON.stringify(params).slice(0, 200)}`));
      }, timeoutMs);
      this.pending.set(id, {
        resolve: (value) => { clearTimeout(timer); resolve(value); },
        reject: (error) => { clearTimeout(timer); reject(error); },
      });
    });
  }
  async evaluate(expression) {
    const result = await this.send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
    return result.result.value;
  }
}

/** Starts preview + Chrome. Returns { cdp, url, stop }. Ports are fixed per caller to avoid clashes. */
export async function startBrowser({ port, debugPort }) {
  const { url, stop } = launchBrowser({ port, debugPort });
  try {
    await waitFor(async () => (await fetch(url)).ok, "vite preview");
    const target = await waitFor(async () => (await (await fetch(`http://127.0.0.1:${debugPort}/json`)).json()).find((t) => t.type === "page"), "Chrome");
    const cdp = new Cdp(target.webSocketDebuggerUrl);
    await cdp.ready;
    await cdp.send("Page.enable");
    await cdp.send("Runtime.enable");
    return { cdp, url, stop };
  } catch (error) {
    stop(); // a failed start must not leave processes holding the ports for the next run
    throw error;
  }
}

export async function setViewport(cdp, width, height, { mobile = width < 500, scheme = "dark", reducedMotion = false } = {}) {
  await cdp.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile });
  await cdp.send("Emulation.setEmulatedMedia", {
    features: [
      { name: "prefers-color-scheme", value: scheme },
      { name: "prefers-reduced-motion", value: reducedMotion ? "reduce" : "no-preference" },
    ],
  });
  if (mobile) await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
  else await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: false });
}

export async function screenshot(cdp, file, { fullPage = true } = {}) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const { data } = await cdp.send("Page.captureScreenshot", { format: "png", captureBeyondViewport: fullPage });
  fs.writeFileSync(file, Buffer.from(data, "base64"));
}
