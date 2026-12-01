// Temporary files and processes of a browser check. Each run owns one directory, <temp>/pocketchem-browser-run-XXXXXX,
// holding the Chrome profile and everything Chrome writes to TEMP. stop() removes it and kills the run's processes, and
// also runs on process exit, uncaught errors, Ctrl+C / termination signals and the run deadline. A run that was killed
// outright (no handler can run) is removed by the sweep at the start of the next one.
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
export const RUN_PREFIX = "pocketchem-browser-run-";
/** A hung check is ended after this long. A full run of the slowest script takes about 10 minutes. */
const DEFAULT_TIMEOUT_MS = Number(process.env.BROWSER_CHECK_TIMEOUT_MS) || 30 * 60 * 1000;

const active = new Set();
let hooked = false;

function hook() {
  if (hooked) return;
  hooked = true;
  const stopAll = () => { for (const stop of [...active]) stop(); };
  process.on("exit", stopAll); // also reached by uncaught errors and unhandled rejections
  for (const signal of ["SIGINT", "SIGTERM", "SIGHUP", "SIGBREAK"]) {
    process.once(signal, () => { stopAll(); process.exit(130); });
  }
}

function killTree(child) {
  // An exited child's PID can already belong to another process.
  if (child.exitCode !== null || child.signalCode !== null) return;
  try {
    // Killing only the parent leaves Chrome's children holding the debug port and the profile on Windows.
    if (process.platform === "win32" && child.pid) spawnSync("taskkill", ["/pid", String(child.pid), "/t", "/f"], { stdio: "ignore" });
    else child.kill("SIGKILL");
  } catch { /* already closed */ }
}

function remove(dir) {
  const options = { recursive: true, force: true, maxRetries: 10, retryDelay: 200 };
  try {
    // owner.json goes last: while anything else is left, a later sweep must still recognise the directory.
    for (const name of fs.readdirSync(dir)) if (name !== "owner.json") fs.rmSync(path.join(dir, name), options);
    fs.rmSync(dir, options);
    return true;
  } catch (error) {
    if (!fs.existsSync(dir)) return true;
    console.warn(`Could not remove ${dir}: ${error.message}`);
    return false;
  }
}

function isRunning(pid) {
  try { process.kill(pid, 0); return true; } catch (error) { return error.code !== "ESRCH"; } // only "no such process" proves it is gone
}

/** Process names a run's browser can have. */
const browserImages = () => ["chrome.exe", "msedge.exe", ...(process.env.CHROME_PATH ? [path.basename(process.env.CHROME_PATH)] : [])];

/**
 * Kills browsers still using this run's profile: a --user-data-dir inside the run directory and, on Windows, a browser's
 * process name. Merely mentioning the directory (an editor, a shell, a search) is not enough. `name` is [\w-]+.
 */
function killOrphans(name, images) {
  if (process.platform === "win32") {
    const names = images.map((image) => `'${image.replaceAll("'", "''")}'`).join(",");
    // \x22 is a double quote, which cannot be passed literally through -Command.
    const flag = String.raw`--user-data-dir=\x22?[^\x22]*[\\/]` + name + String.raw`[\\/]profile`;
    const command = `Get-CimInstance Win32_Process | Where-Object { @(${names}) -contains $_.Name -and $_.CommandLine -match '${flag}' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }`;
    spawnSync("powershell", ["-NoProfile", "-NonInteractive", "-Command", command], { stdio: "ignore", timeout: 30000 });
  } else spawnSync("pkill", ["-9", "-f", `user-data-dir=.*/${name}/profile`], { stdio: "ignore" });
}

/** Removes run directories whose owning script is no longer running. Returns the removed paths. */
export function sweepStaleRuns(base = os.tmpdir(), { images = browserImages() } = {}) {
  const removed = [];
  for (const entry of fs.readdirSync(base, { withFileTypes: true })) {
    const { name } = entry;
    if (!entry.isDirectory() || !name.startsWith(RUN_PREFIX) || !/^[\w-]+$/.test(name)) continue;
    const dir = path.join(base, name);
    let owner;
    try { owner = JSON.parse(fs.readFileSync(path.join(dir, "owner.json"), "utf8")).pid; } catch { continue; } // not provably abandoned
    if (!Number.isInteger(owner) || owner <= 0 || isRunning(owner)) continue;
    killOrphans(name, images);
    let gone = remove(dir);
    if (!gone) { killOrphans(name, images); gone = remove(dir); } // a process can appear after the first pass
    if (gone) removed.push(dir);
  }
  return removed;
}

/** Makes a run directory. Returns { dir, profile, env, track, stop }; track(child) has stop() kill that process. */
export function createRun({ base = os.tmpdir(), timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
  hook();
  const dir = fs.mkdtempSync(path.join(base, RUN_PREFIX));
  fs.writeFileSync(path.join(dir, "owner.json"), JSON.stringify({ pid: process.pid, script: process.argv[1] ?? null, started: new Date().toISOString() }));
  const profile = path.join(dir, "profile");
  const temp = path.join(dir, "temp");
  fs.mkdirSync(profile);
  fs.mkdirSync(temp);
  const children = [];
  const deadline = setTimeout(() => {
    console.error(`FAIL browser check exceeded ${timeoutMs} ms; closing its browser (BROWSER_CHECK_TIMEOUT_MS changes the limit).`);
    process.exit(1);
  }, timeoutMs);
  deadline.unref();
  const stop = () => {
    if (!active.delete(stop)) return;
    clearTimeout(deadline);
    for (const child of children) killTree(child);
    remove(dir);
  };
  active.add(stop);
  const track = (child) => {
    children.push(child);
    child.on("error", (error) => console.error(`Browser check process failed to start: ${error.message}`));
    return child;
  };
  return { dir, profile, env: { ...process.env, TEMP: temp, TMP: temp, TMPDIR: temp }, track, stop };
}

/**
 * Starts `vite preview` on the production build and a headless Chrome/Edge inside a new run directory.
 * Returns { url, stop }. The preview log is kept in node_modules/.cache/pc-logs, one per port, overwritten each run.
 */
export function launchBrowser({ port, debugPort, windowSize }) {
  const chromePath = [process.env.CHROME_PATH, "C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"].find((p) => p && fs.existsSync(p));
  if (!chromePath) throw new Error("No Chrome/Edge found (set CHROME_PATH).");
  if (!fs.existsSync(path.join(root, "dist", "index.html"))) throw new Error("dist/ missing; run `npm run build`.");
  sweepStaleRuns();
  const run = createRun();
  const logs = path.join(root, "node_modules", ".cache", "pc-logs");
  fs.mkdirSync(logs, { recursive: true });
  const log = fs.openSync(path.join(logs, `preview-${port}.log`), "w");
  // stdin stays a pipe: `vite preview` exits when stdin closes on Windows.
  run.track(spawn(process.execPath, [path.join(root, "node_modules", "vite", "bin", "vite.js"), "preview", "--port", String(port), "--strictPort", "--host", "127.0.0.1"], { cwd: root, stdio: ["pipe", log, log] }));
  fs.closeSync(log); // the child holds its own handle
  const flags = ["--headless=new", `--remote-debugging-port=${debugPort}`, `--user-data-dir=${run.profile}`, "--no-first-run", "--no-default-browser-check", "--disable-gpu", ...(windowSize ? [`--window-size=${windowSize}`] : []), "about:blank"];
  run.track(spawn(chromePath, flags, { stdio: "ignore", env: run.env }));
  return { url: `http://127.0.0.1:${port}/`, stop: run.stop };
}
