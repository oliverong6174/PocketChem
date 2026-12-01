import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { closeEngine, loadEngine, loadModule } from './engine.mjs';

let R, D;
before(async () => {
  await loadEngine();
  R = await loadModule('/src/utils/shortcuts/registry.ts');
  D = await loadModule('/src/utils/shortcuts/definitions.ts');
});
after(closeEngine);

// A fake DOM target: `inside` lists the selector fragments it sits within.
const target = (tagName = 'BODY', { type, editable = false, inside = [] } = {}) => ({
  tagName, type, isContentEditable: editable,
  closest: (selector) => (inside.some((s) => selector.includes(s)) ? {} : null),
});
function event(key, { ctrl = false, meta = false, shift = false, alt = false, repeat = false, composing = false, on = target() } = {}) {
  const e = {
    key, ctrlKey: ctrl, metaKey: meta, shiftKey: shift, altKey: alt, repeat, isComposing: composing, target: on,
    defaultPrevented: false, stopped: false,
    preventDefault() { e.defaultPrevented = true; }, stopPropagation() { e.stopped = true; },
  };
  return e;
}
function setup({ isMac = false } = {}) {
  const env = { attached: 0, modal: false };
  const registry = new R.ShortcutRegistry({ isMac, hasModal: () => env.modal, attach: () => { env.attached += 1; return () => { env.attached -= 1; }; } });
  const ran = [];
  const add = (id, enabled) => registry.register(D.SHORTCUTS[id], () => ran.push(id), enabled);
  const press = (...args) => { const e = event(...args); registry.handleKeyDown(e); return e; };
  return { env, registry, ran, add, press };
}

test('one listener pair is attached while anything is registered, and removed afterwards', () => {
  const s = setup();
  const a = s.add('undo'), b = s.add('search');
  const layer = s.registry.pushLayer(() => {});
  assert.equal(s.env.attached, 1);
  a(); b();
  assert.equal(s.env.attached, 1);
  layer.remove();
  assert.equal(s.env.attached, 0);
  s.press('z', { ctrl: true });
  assert.deepEqual(s.ran, []);
});

test('undo and both redo combinations, with Command on macOS', () => {
  const s = setup();
  s.add('undo'); s.add('redo');
  s.press('z', { ctrl: true }); s.press('y', { ctrl: true }); s.press('Z', { ctrl: true, shift: true });
  assert.deepEqual(s.ran, ['undo', 'redo', 'redo']);
  const mac = setup({ isMac: true });
  mac.add('undo'); mac.add('redo');
  mac.press('z', { meta: true }); mac.press('z', { meta: true, shift: true }); mac.press('z', { ctrl: true }); mac.press('y', { meta: true });
  assert.deepEqual(mac.ran, ['undo', 'redo']);
});

test('conflicting modifiers, repeats, composition and handled events do nothing', () => {
  const s = setup();
  s.add('undo');
  s.press('z', { ctrl: true, alt: true }); s.press('z', { ctrl: true, meta: true }); s.press('z');
  s.press('z', { ctrl: true, composing: true });
  const handled = event('z', { ctrl: true }); handled.preventDefault(); s.registry.handleKeyDown(handled);
  const repeated = s.press('z', { ctrl: true, repeat: true });
  assert.deepEqual(s.ran, []);
  assert.equal(repeated.defaultPrevented, true, 'a held key must not fall through to the browser');
});

test('text fields and the structure editor keep their own keys', () => {
  const s = setup();
  s.add('undo'); s.add('search'); s.add('save'); s.add('reference');
  const input = target('INPUT', { type: 'text' });
  const area = target('TEXTAREA');
  const rich = target('DIV', { editable: true });
  const ketcher = target('TEXTAREA', { inside: ['.Ketcher-root'] });
  for (const on of [input, area, rich, ketcher]) {
    assert.equal(s.press('z', { ctrl: true, on }).defaultPrevented, false);
    assert.equal(s.press('?', { shift: true, on }).defaultPrevented, false);
  }
  assert.deepEqual(s.ran, []);
  s.press('s', { ctrl: true, on: input });
  assert.equal(s.press('s', { ctrl: true, on: ketcher }).defaultPrevented, false, "Ctrl+S in Ketcher is Ketcher's");
  s.press('k', { ctrl: true, on: input }); s.press('k', { ctrl: true, on: ketcher });
  s.press('z', { ctrl: true, on: target('INPUT', { type: 'checkbox' }) });
  assert.deepEqual(s.ran, ['save', 'search', 'search', 'undo']);
});

test('arrow shortcuts leave controls that use arrows alone', () => {
  const s = setup();
  s.add('nextCard');
  for (const on of [target('INPUT', { type: 'range' }), target('SELECT'), target('DIV', { inside: ['[role="tablist"]'] }), target('INPUT', { type: 'text' })]) {
    s.press('ArrowRight', { on });
  }
  assert.deepEqual(s.ran, []);
  s.press('ArrowRight', { on: target('BUTTON') });
  assert.deepEqual(s.ran, ['nextCard']);
});

test('the newest enabled registration wins and only one runs', () => {
  const s = setup();
  const ran = [];
  s.registry.register(D.SHORTCUTS.undo, () => ran.push('old'));
  const off = s.registry.register(D.SHORTCUTS.undo, () => ran.push('new'));
  s.registry.register(D.SHORTCUTS.undo, () => ran.push('disabled'), () => false);
  s.press('z', { ctrl: true });
  off();
  s.press('z', { ctrl: true });
  assert.deepEqual(ran, ['new', 'old']);
});

test('an unregistered or disabled action leaves the browser default', () => {
  const s = setup();
  s.add('save', () => false);
  assert.equal(s.press('s', { ctrl: true }).defaultPrevented, false);
  assert.equal(s.press('z', { ctrl: true }).defaultPrevented, false);
});

test('an open dialog or menu blocks background actions and swallows browser shortcuts', () => {
  for (const block of ['modal', 'layer']) {
    const s = setup();
    s.add('undo'); s.add('save'); s.add('search'); s.add('nextCard');
    if (block === 'modal') s.env.modal = true;
    else s.registry.pushLayer(() => {});
    assert.equal(s.press('k', { ctrl: true }).defaultPrevented, true);
    assert.equal(s.press('s', { ctrl: true }).defaultPrevented, true);
    s.press('z', { ctrl: true });
    assert.equal(s.press('ArrowRight').defaultPrevented, false);
    assert.deepEqual(s.ran, []);
  }
});

test('Escape dismisses only the topmost layer, once', () => {
  const s = setup();
  const closed = [];
  const under = s.registry.pushLayer(() => closed.push('dialog'));
  const over = s.registry.pushLayer(() => { closed.push('menu'); over.remove(); });
  assert.equal(over.isTop(), true);
  assert.equal(under.isTop(), false);
  const first = event('Escape'); s.registry.handleEscape(first);
  assert.deepEqual(closed, ['menu']);
  assert.equal(first.stopped, true);
  s.registry.handleEscape(event('Escape', { repeat: true }));
  s.registry.handleEscape(event('Escape', { composing: true }));
  assert.deepEqual(closed, ['menu']);
  s.registry.handleEscape(event('Escape'));
  assert.deepEqual(closed, ['menu', 'dialog']);
  under.remove();
  const idle = event('Escape'); s.registry.handleEscape(idle);
  assert.equal(idle.defaultPrevented, false);
});

test('viewer keys match without modifiers, so browser zoom is untouched', () => {
  const m = (id, e) => R.matchesShortcut(D.SHORTCUTS[id], e, false);
  assert.ok(m('zoomIn', event('+', { shift: true })) && m('zoomIn', event('=')));
  assert.ok(m('zoomOut', event('-')) && m('fit', event('f')) && m('fit', event('F', { shift: true })) === false);
  assert.ok(m('fit', event('0')) && m('actualSize', event('1')) && m('expand', event('Enter')) && m('pan', event('ArrowUp')));
  for (const id of ['zoomIn', 'zoomOut', 'fit']) for (const key of ['=', '-', '0', 'f']) assert.equal(m(id, event(key, { ctrl: true })), false);
});

test('labels follow the platform', () => {
  assert.deepEqual(R.shortcutLabels(D.SHORTCUTS.undo, false), ['Ctrl+Z']);
  assert.deepEqual(R.shortcutLabels(D.SHORTCUTS.redo, false), ['Ctrl+Y', 'Ctrl+Shift+Z']);
  assert.deepEqual(R.shortcutLabels(D.SHORTCUTS.redo, true), ['⇧⌘Z']);
  assert.deepEqual(R.shortcutLabels(D.SHORTCUTS.search, false), ['Ctrl+K']);
  assert.deepEqual(R.shortcutLabels(D.SHORTCUTS.search, true), ['⌘K']);
  assert.deepEqual(R.shortcutLabels(D.SHORTCUTS.pan, false), ['← → ↑ ↓']);
});
