import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { closeEngine, loadEngine, loadModule } from './engine.mjs';

let H, M;
before(async () => {
  await loadEngine();
  H = await loadModule('/src/utils/history/operationHistory.ts');
  M = await loadModule('/src/utils/history/moleculeSnapshot.ts');
});
after(closeEngine);

// A workspace holding one string: enough to drive the history without an editor.
function workspace(limit) {
  const space = { value: '', restoreOk: true };
  const history = new H.OperationHistory({ same: (a, b) => a === b, limit });
  const capture = async () => space.value;
  const restore = async (state) => { if (space.restoreOk) space.value = state; return space.restoreOk; };
  space.set = (value, label = 'load') => history.run(label, capture, async () => { space.value = value; });
  space.undo = () => history.undo(capture, restore);
  space.redo = () => history.redo(capture, restore);
  space.history = history;
  space.capture = capture;
  return space;
}

test('undo and redo walk the operations in order', async () => {
  const w = workspace();
  await w.set('A', 'name load');
  await w.set('B', 'form change');
  assert.equal(w.history.getState().undoLabel, 'form change');
  assert.equal(await w.undo(), 'A');
  assert.equal(w.value, 'A');
  assert.equal(w.history.getState().redoLabel, 'form change');
  assert.equal(await w.undo(), '');
  assert.equal(w.history.getState().undoLabel, null);
  assert.equal(await w.undo(), null);
  assert.equal(await w.redo(), 'A');
  assert.equal(await w.redo(), 'B');
  assert.equal(await w.redo(), null);
});

test('a new operation after undo drops the redo branch', async () => {
  const w = workspace();
  await w.set('A'); await w.set('B');
  await w.undo();
  await w.set('C');
  assert.equal(w.history.getState().redoLabel, null);
  assert.equal(await w.undo(), 'A');
});

test('cancelled, failed and unchanged operations create no entry and keep redo', async () => {
  const w = workspace();
  await w.set('A'); await w.set('B'); await w.undo();
  await w.history.run('cancelled', w.capture, async () => false);
  await assert.rejects(w.history.run('failed', w.capture, async () => { throw new Error('boom'); }), /boom/);
  await w.set('A', 'unchanged');
  assert.equal(w.history.getState().undoLabel, 'load');
  assert.equal(w.history.getState().redoLabel, 'load');
  assert.equal(await w.undo(), '');
});

test('an unreadable editor still performs the operation, without an entry', async () => {
  const w = workspace();
  let ran = false;
  await w.history.run('load', async () => null, async () => { ran = true; });
  await w.history.run('load', async () => { throw new Error('no editor'); }, async () => {});
  assert.equal(ran, true);
  assert.equal(w.history.getState().undoLabel, null);
});

test('a failed restore leaves both stacks unchanged', async () => {
  const w = workspace();
  await w.set('A');
  w.restoreOk = false;
  assert.equal(await w.undo(), null);
  assert.deepEqual([w.history.getState().undoLabel, w.history.getState().redoLabel], ['load', null]);
  w.restoreOk = true;
  assert.equal(await w.undo(), '');
});

test('an explicit after state records an operation that empties the editor', async () => {
  const w = workspace();
  await w.set('A');
  await w.history.run('clear', w.capture, async () => { w.value = 'unmounted'; }, '');
  w.value = '';
  assert.equal(await w.undo(), 'A');
});

test('history is bounded', async () => {
  const w = workspace(3);
  for (const value of ['A', 'B', 'C', 'D', 'E']) await w.set(value);
  const seen = [];
  for (let state = await w.undo(); state !== null; state = await w.undo()) seen.push(state);
  assert.deepEqual(seen, ['D', 'C', 'B']);
});

test('an edit made outside the history after undo drops redo; the same content does not', async () => {
  const w = workspace();
  await w.set('A'); await w.set('B'); await w.undo();
  w.history.noteExternalState('A');
  assert.equal(w.history.getState().redoLabel, 'load');
  w.history.noteExternalState('A with an atom added');
  assert.equal(w.history.getState().redoLabel, null);
  assert.equal(w.history.getState().undoLabel, 'load');
});

test('redo never overwrites an edit the history has not been told about yet', async () => {
  const w = workspace();
  await w.set('A'); await w.set('B'); await w.undo();
  w.value = 'A, edited a moment ago';
  assert.equal(await w.redo(), null);
  assert.equal(w.value, 'A, edited a moment ago');
  assert.equal(w.history.getState().redoLabel, null);
});

test('operations are serialized, so each records its own predecessor', async () => {
  const w = workspace();
  const slow = w.history.run('slow', w.capture, async () => { await new Promise((r) => setTimeout(r, 20)); w.value = 'A'; });
  const quick = w.set('B', 'quick');
  assert.equal(w.history.getState().busy, true);
  await Promise.all([slow, quick]);
  assert.equal(w.history.getState().busy, false);
  assert.equal(await w.undo(), 'A');
});

test('histories of different workspaces are independent, and subscribers hear changes', async () => {
  const first = workspace(), second = workspace();
  let notified = 0;
  const stop = first.history.subscribe(() => { notified += 1; });
  await first.set('A');
  stop();
  assert.ok(notified > 0);
  assert.equal(second.history.getState().undoLabel, null);
  const snapshot = first.history.getState();
  assert.equal(first.history.getState(), snapshot, 'stable object for useSyncExternalStore');
});

// ---- molecule snapshots ----

const ket = (atoms, bonds = []) => JSON.stringify({ root: { nodes: [{ $ref: 'mol0' }] }, mol0: { type: 'molecule', atoms, bonds } });
const atom = (label, x, extra = {}) => ({ label, location: [x, 0, 0], ...extra });
const ethanol = ket([atom('C', 0), atom('C', 1), atom('O', 2)], [{ type: 1, atoms: [0, 1] }, { type: 1, atoms: [1, 2] }]);
const ethanolMoved = ket([atom('C', 5), atom('C', 6), atom('O', 7)], [{ type: 1, atoms: [0, 1] }, { type: 1, atoms: [1, 2] }]);
const ethoxide = ket([atom('C', 0), atom('C', 1), atom('O', 2, { charge: -1 })], [{ type: 1, atoms: [0, 1] }, { type: 1, atoms: [1, 2] }]);
const labelled = ket([atom('C', 0, { isotope: 13 }), atom('C', 1), atom('O', 2)], [{ type: 1, atoms: [0, 1] }, { type: 1, atoms: [1, 2] }]);
const butanol = (stereoLabel) => ket(
  [atom('C', 0), atom('C', 1, stereoLabel ? { stereoLabel } : {}), atom('O', 2), atom('C', 3), atom('C', 4)],
  [{ type: 1, atoms: [0, 1] }, { type: 1, atoms: [1, 2], stereo: 1 }, { type: 1, atoms: [1, 3] }, { type: 1, atoms: [3, 4] }],
);

function editor(initial = '') {
  const api = { current: initial, writes: [], corrupt: null };
  api.getKet = async () => api.current;
  api.setMolecule = async (structure) => { api.writes.push(structure); api.current = api.corrupt ?? structure; };
  return api;
}

const snap = (text) => M.captureMolecule(editor(text), null);

test('snapshots compare chemistry: layout is ignored; charge, isotope and stereo group are not', async () => {
  const base = await snap(ethanol);
  assert.equal(M.sameStructure(base, await snap(ethanolMoved)), true);
  assert.equal(M.sameStructure(base, await snap(ethoxide)), false);
  assert.equal(M.sameStructure(base, await snap(labelled)), false);
  assert.equal(M.sameStructure(await snap(butanol('abs')), await snap(butanol('&1'))), false);
  const empty = await snap('{"root":{"nodes":[]}}');
  assert.equal(empty.ket, null);
  assert.equal(M.sameStructure(empty, await snap('')), true);
  assert.equal(M.sameStructure(empty, base), false);
});

test('restore writes the saved drawing byte for byte and can empty the editor', async () => {
  const api = editor(ethanol);
  const saved = await snap(labelled);
  assert.equal(await M.restoreMolecule(api, saved), true);
  assert.equal(api.current, labelled);
  assert.equal(await M.restoreMolecule(api, await snap('')), true);
  assert.equal(M.sameStructure(await M.captureMolecule(api, null), await snap('')), true);
});

test('a restore that does not reproduce the drawing is reported and rolled back', async () => {
  const api = editor(ethanol);
  const saved = await snap(labelled);
  api.corrupt = ethoxide;
  const write = api.setMolecule;
  api.setMolecule = async (structure) => { await write(structure); api.corrupt = null; };
  assert.equal(await M.restoreMolecule(api, saved), false);
  assert.equal(api.current, ethanol);
});
