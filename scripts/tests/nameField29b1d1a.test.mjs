// Stage 29B-1D-1A: what the name field shows after Undo or Redo.
import { before, after, test } from 'node:test';
import assert from 'node:assert/strict';
import { loadEngine, loadModule, closeEngine } from './engine.mjs';

let N;
before(async () => { await loadEngine(); N = await loadModule('/src/utils/history/nameField.ts'); });
after(closeEngine);

test('a field still showing the last submission follows the restored drawing', () => {
  assert.equal(N.restoredFieldText('L-leucine', 'L-leucine', 'glucose'), 'glucose');
  assert.equal(N.restoredFieldText(' L-leucine ', 'L-leucine', 'glucose'), 'glucose');
});

test('a drawing that did not come from typed text empties the field instead of naming another molecule', () => {
  assert.equal(N.restoredFieldText('L-leucine', 'L-leucine', ''), '');
});

test('an empty field is filled', () => {
  assert.equal(N.restoredFieldText('', 'L-leucine', 'glucose'), 'glucose');
});

test('unsubmitted text is left alone', () => {
  assert.equal(N.restoredFieldText('choles', 'L-leucine', 'glucose'), 'choles');
  assert.equal(N.restoredFieldText('choles', '', ''), 'choles');
});
