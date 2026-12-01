// Browser-check temporary files: every run owns one identifiable directory and removes it however it ends.
// No Chrome is needed: a run's children are stood in for by plain node processes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRun, RUN_PREFIX, sweepStaleRuns } from '../browser/lib/lifecycle.mjs';

const lib = pathToFileURL(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'browser', 'lib', 'lifecycle.mjs')).href;
const sandbox = () => fs.mkdtempSync(path.join(os.tmpdir(), 'pc-lifecycle-test-'));
const runsIn = (base) => fs.readdirSync(base).filter((name) => name.startsWith(RUN_PREFIX));
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
const idle = 'setInterval(() => {}, 1000)';

/** Runs a script that owns a run directory and a long-lived child, then ends in the given way. */
function scripted(ending, options = '') {
  const base = sandbox();
  const source = `
    import { spawn } from 'node:child_process';
    import { createRun } from ${JSON.stringify(lib)};
    const run = createRun({ base: ${JSON.stringify(base)}${options} });
    const child = run.track(spawn(process.execPath, ['-e', ${JSON.stringify(idle)}], { stdio: 'ignore' }));
    console.log(child.pid);
    ${ending}
  `;
  const result = spawnSync(process.execPath, ['--input-type=module', '-e', source], { encoding: 'utf8', timeout: 60000 });
  return { base, result, childPid: Number(result.stdout.trim().split('\n')[0]) };
}

function assertCleaned({ base, result, childPid }, status) {
  try {
    assert.equal(result.status, status, result.stderr);
    assert.deepEqual(runsIn(base), []);
    assert.equal(alive(childPid), false, 'child process was left running');
  } finally {
    if (alive(childPid)) process.kill(childPid);
    fs.rmSync(base, { recursive: true, force: true });
  }
}

test('stop() removes the run directory and kills its children, and may be called twice', async () => {
  const base = sandbox();
  const run = createRun({ base });
  const child = run.track(spawn(process.execPath, ['-e', idle], { stdio: 'ignore' }));
  assert.ok(fs.statSync(run.profile).isDirectory());
  assert.ok(run.profile.startsWith(run.dir));
  assert.equal(runsIn(base).length, 1);
  const exited = new Promise((resolve) => child.once('exit', resolve));
  run.stop();
  run.stop();
  await exited;
  assert.deepEqual(runsIn(base), []);
  fs.rmSync(base, { recursive: true, force: true });
});

test('a script that finishes without calling stop() still cleans up', () => {
  assertCleaned(scripted('child.unref();'), 0);
});

test('an uncaught error cleans up and still fails the script', () => {
  assertCleaned(scripted("throw new Error('boom');"), 1);
});

test('an explicit process.exit cleans up and keeps the exit code', () => {
  assertCleaned(scripted('process.exit(3);'), 3);
});

test('a script that hangs is ended at its deadline, with a failing exit code', () => {
  const outcome = scripted('await new Promise(() => setInterval(() => {}, 1000));', ', timeoutMs: 400');
  assert.match(outcome.result.stderr, /exceeded 400 ms/);
  assertCleaned(outcome, 1);
});

test('the sweep removes runs whose owner is gone and leaves everything else', () => {
  const base = sandbox();
  const dead = spawnSync(process.execPath, ['-e', '']).pid;
  const make = (name, owner) => {
    const dir = path.join(base, name);
    fs.mkdirSync(dir);
    if (owner !== undefined) fs.writeFileSync(path.join(dir, 'owner.json'), JSON.stringify({ pid: owner }));
    return dir;
  };
  const stale = make(`${RUN_PREFIX}stale`, dead);
  const live = make(`${RUN_PREFIX}live`, process.pid);
  const unowned = make(`${RUN_PREFIX}no-owner`);
  const unrelated = make('someone-elses-folder', dead);
  assert.deepEqual(sweepStaleRuns(base), [stale]);
  assert.equal(fs.existsSync(stale), false);
  for (const kept of [live, unowned, unrelated]) assert.equal(fs.existsSync(kept), true);
  fs.rmSync(base, { recursive: true, force: true });
});

const until = async (condition, ms = 20000) => { const end = Date.now() + ms; while (!condition() && Date.now() < end) await new Promise((r) => setTimeout(r, 100)); return condition(); };
const bystander = (...args) => spawn(process.execPath, ['-e', idle, '--', ...args], { stdio: 'ignore' });

/** A run directory left by a dead owner, plus the arguments its browser would have been started with. */
function abandoned() {
  const base = sandbox();
  const name = `${RUN_PREFIX}${path.basename(base).slice(-6)}`;
  const dir = path.join(base, name);
  fs.mkdirSync(path.join(dir, 'profile'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'owner.json'), JSON.stringify({ pid: spawnSync(process.execPath, ['-e', '']).pid }));
  return { base, dir, profileFlag: `--user-data-dir=${path.join(dir, 'profile')}` };
}

test('the sweep leaves processes that merely mention an abandoned run, or are not browsers', async () => {
  const { base, dir, profileFlag } = abandoned();
  const mentions = bystander(path.join(dir, 'owner.json')); // e.g. an editor or a shell looking at the directory
  const notABrowser = bystander(profileFlag); // right flag, but node is not a browser
  try {
    await new Promise((r) => setTimeout(r, 500));
    assert.deepEqual(sweepStaleRuns(base), [dir]);
    await new Promise((r) => setTimeout(r, 500));
    assert.equal(alive(mentions.pid), true, 'a process that only names the directory was killed');
    assert.equal(alive(notABrowser.pid), true, 'a non-browser process was killed');
  } finally {
    mentions.kill(); notABrowser.kill();
    fs.rmSync(base, { recursive: true, force: true });
  }
});

test('the sweep kills a browser still using an abandoned profile', async () => {
  const { base, profileFlag } = abandoned();
  const orphan = bystander(profileFlag);
  try {
    await new Promise((r) => setTimeout(r, 500));
    sweepStaleRuns(base, { images: [path.basename(process.execPath)] });
    assert.equal(await until(() => orphan.exitCode !== null || orphan.signalCode !== null), true, 'orphan survived');
  } finally {
    orphan.kill();
    fs.rmSync(base, { recursive: true, force: true });
  }
});

test('stop() does not kill by the PID of a child that already exited (the PID may be reused)', async () => {
  const base = sandbox();
  const other = bystander();
  try {
    const run = createRun({ base });
    run.track({ pid: other.pid, exitCode: 0, signalCode: null, on() {}, kill: () => other.kill() });
    run.stop();
    await new Promise((r) => setTimeout(r, 500));
    assert.equal(alive(other.pid), true, 'an unrelated process holding the old PID was killed');
  } finally {
    other.kill();
    fs.rmSync(base, { recursive: true, force: true });
  }
});

test('a directory that cannot be removed yet stays recognisable to a later sweep', { skip: process.platform !== 'win32' && 'only Windows refuses to remove a directory in use' }, async () => {
  const { base, dir } = abandoned();
  // A process working inside the directory keeps Windows from removing it, as a lingering browser process does.
  const holder = spawn(process.execPath, ['-e', idle], { cwd: path.join(dir, 'profile'), stdio: 'ignore' });
  try {
    await new Promise((r) => setTimeout(r, 500));
    assert.deepEqual(sweepStaleRuns(base), []);
    assert.equal(fs.existsSync(path.join(dir, 'owner.json')), true, 'owner.json was lost; the directory can never be swept');
    const exited = new Promise((resolve) => holder.once('exit', resolve));
    holder.kill();
    await exited;
    assert.deepEqual(sweepStaleRuns(base), [dir]);
  } finally {
    holder.kill();
    fs.rmSync(base, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});
