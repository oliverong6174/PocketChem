import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { closeEngine, loadEngine, loadModule } from './engine.mjs';

let R, G, S, D;
before(async () => {
  await loadEngine();
  R = await loadModule('/src/utils/bugReport/report.ts');
  G = await loadModule('/src/utils/bugReport/diagnostics.ts');
  S = await loadModule('/src/utils/shortcuts/registry.ts');
  D = await loadModule('/src/utils/shortcuts/definitions.ts');
});
after(closeEngine);

const draft = (over = {}) => ({ ...R.EMPTY_DRAFT, title: 'Wrong name', description: 'The name is wrong.', ...over });
const LINES = ['Build: abc1234', 'Subject: Organic Chemistry'];

test('the six categories are offered', () => {
  assert.deepEqual(R.CATEGORIES.map((c) => c.label), ['Scientific accuracy', 'Unexpected behavior', 'Interface or layout', 'Performance', 'Missing molecule or concept', 'Feature suggestion']);
});

test('title and description are required; whitespace does not count; the rest is optional', () => {
  assert.deepEqual(Object.keys(R.validateDraft(draft({ title: '  ', description: '\n\t' }))), ['title', 'description']);
  assert.deepEqual(R.validateDraft(draft()), {});
});

test('the report carries the category, the filled sections and nothing for empty ones', () => {
  const { title, body } = R.prepareIssue(draft({ category: 'performance', title: '  Slow  ', steps: '1. Open\n2. Wait', expected: '' }), LINES);
  assert.equal(title, '[Performance] Slow');
  assert.match(body, /### Description\nThe name is wrong\./);
  assert.match(body, /### Steps to reproduce\n1\. Open\n2\. Wait/);
  assert.doesNotMatch(body, /Expected behavior|Diagnostics/);
});

test('the issue URL targets the repository and round-trips multiline and special characters', () => {
  const description = 'Line one\r\nC=C(O)[C@@H]#N & 50% ? é → 𝛂\nlast';
  const { url, title, body } = R.prepareIssue(draft({ title: 'A & B = #1?', description }), []);
  const parsed = new URL(url);
  assert.equal(parsed.origin + parsed.pathname, 'https://github.com/oliverong6174/PocketChem/issues/new');
  assert.deepEqual([...parsed.searchParams.keys()], ['title', 'body']);
  assert.equal(parsed.searchParams.get('title'), title);
  assert.equal(parsed.searchParams.get('body'), body);
  assert.ok(body.includes('Line one\nC=C(O)[C@@H]#N & 50% ? é → 𝛂\nlast'));
});

test('a lone surrogate does not stop the report being prepared', () => {
  assert.ok(R.prepareIssue(draft({ description: 'broken \ud800 text' }), []).url);
});

test('diagnostics appear only with consent, which is off by default', () => {
  assert.equal(R.EMPTY_DRAFT.includeDiagnostics, false);
  assert.doesNotMatch(R.prepareIssue(draft(), LINES).text, /abc1234|Diagnostics/);
  assert.match(R.prepareIssue(draft({ includeDiagnostics: true }), LINES).body, /### Diagnostics\n- Build: abc1234\n- Subject: Organic Chemistry/);
});

test('a report too long for a link keeps the full text for copying', () => {
  const description = 'é'.repeat(3000);
  const issue = R.prepareIssue(draft({ description }), []);
  assert.equal(issue.url, null);
  assert.ok(issue.text.includes(description) && issue.text.startsWith('[Unexpected behavior] Wrong name'));
  assert.ok(issue.titleOnlyUrl.length < R.MAX_URL_LENGTH);
  assert.equal(new URL(issue.titleOnlyUrl).searchParams.get('body'), null);
});

test('browser family and major version only', () => {
  const ua = (tail) => `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) ${tail}`;
  assert.equal(G.describeBrowser(ua('Chrome/141.0.7390.55 Safari/537.36')), 'Chrome 141');
  assert.equal(G.describeBrowser(ua('Chrome/141.0 Safari/537.36 Edg/141.0.1')), 'Edge 141');
  assert.equal(G.describeBrowser('Mozilla/5.0 (X11; Linux; rv:143.0) Gecko/20100101 Firefox/143.0'), 'Firefox 143');
  assert.equal(G.describeBrowser('Mozilla/5.0 (Macintosh) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Safari/605.1.15'), 'Safari 18');
  assert.equal(G.describeBrowser('something else'), null);
});

test('an error is reduced to its type and bundle line, never its message or a path', () => {
  const error = new TypeError('Invalid SMILES CC(=O)Oc1ccccc1 for user@example.com at C:\\Users\\someone\\x.js:1:2');
  error.stack = `TypeError: ${error.message}\n    at parse (http://localhost:4173/assets/app-Ab12.js:10:200)`;
  assert.equal(G.summarizeError(error), 'TypeError at app-Ab12.js:10:200');
  assert.equal(G.summarizeError('token=secret123'), 'Error');
  const odd = new Error('x'); odd.name = 'CC(=O)O'; odd.stack = 'at C:\\Users\\someone\\secret.js:1:1';
  assert.equal(G.summarizeError(odd), 'Error');
});

test('the recorder keeps the last three distinct errors and does not suppress them', () => {
  const listeners = {};
  const log = G.createErrorLog();
  log.install({ addEventListener: (name, listener) => { listeners[name] = listener; } });
  let prevented = false;
  const preventDefault = () => { prevented = true; };
  for (const Type of [RangeError, RangeError, SyntaxError, TypeError]) {
    const error = new Type('private'); error.stack = '';
    listeners.error({ error, preventDefault });
  }
  const rejected = new URIError('private'); rejected.stack = '';
  listeners.unhandledrejection({ reason: rejected, preventDefault });
  assert.deepEqual(log.list(), ['SyntaxError', 'TypeError', 'URIError']);
  assert.equal(prevented, false);
});

test('diagnostic lines hold only the named fields', () => {
  const lines = G.diagnosticLines({
    build: 'abc1234', subject: 'Physics', workspace: 'Optics', userAgent: 'Firefox/143.0', errors: ['TypeError'],
    smiles: 'CCO', href: 'file:///C:/Users/someone', storage: 'x',
  });
  assert.deepEqual(lines, ['Build: abc1234', 'Subject: Physics', 'Workspace: Optics', 'Browser: Firefox 143', 'Recent error: TypeError']);
  assert.deepEqual(G.diagnosticLines({ build: '', subject: 'Physics', workspace: 'Optics', userAgent: '', errors: [] }), ['Subject: Physics', 'Workspace: Optics']);
});

test('the reporter reads no scientific input or stored data and sends nothing', () => {
  const source = ['src/utils/bugReport/report.ts', 'src/utils/bugReport/diagnostics.ts', 'src/components/shell/BugReportDialog.tsx']
    .map((file) => fs.readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8')).join('\n');
  assert.doesNotMatch(source, /ketcher|getSmiles|getMolfile|localStorage|sessionStorage|indexedDB|document\.cookie|readText|location\.(href|hash|pathname)|fetch\(|XMLHttpRequest|sendBeacon|WebSocket/i);
});

// ---- Shortcut -------------------------------------------------------------------------------------
function press(registry, key, { alt = true, shift = true, ctrl = false, code = 'KeyP', inside = [], tagName = 'BODY' } = {}) {
  const e = {
    key, code, altKey: alt, shiftKey: shift, ctrlKey: ctrl, metaKey: false, defaultPrevented: false,
    target: { tagName, closest: (selector) => (inside.some((s) => selector.includes(s)) ? {} : null) },
    preventDefault() { e.defaultPrevented = true; }, stopPropagation() {},
  };
  registry.handleKeyDown(e);
  return e;
}
function setup(isMac = false) {
  const registry = new S.ShortcutRegistry({ isMac, hasModal: () => false, attach: () => () => {} });
  const ran = [];
  registry.register(D.SHORTCUTS.report, () => ran.push('report'));
  return { registry, ran };
}

test('Alt+Shift+P is registered, listed and labelled per platform', () => {
  assert.equal(D.SHORTCUTS.report.label, 'Report a problem');
  assert.deepEqual(S.shortcutLabels(D.SHORTCUTS.report, false), ['Alt+Shift+P']);
  assert.deepEqual(S.shortcutLabels(D.SHORTCUTS.report, true), ['⌥⇧P']);
  const s = setup();
  press(s.registry, 'P');
  assert.deepEqual(s.ran, ['report']);
});

test('the shortcut needs exactly Alt and Shift', () => {
  const s = setup();
  press(s.registry, 'P', { alt: false });
  press(s.registry, 'p', { shift: false });
  press(s.registry, 'P', { ctrl: true });
  assert.deepEqual(s.ran, []);
});

test('Option on macOS and non-Latin layouts are matched by key position, other Latin layouts by letter', () => {
  const mac = setup(true);
  press(mac.registry, '∏');
  assert.deepEqual(mac.ran, ['report']);
  const cyrillic = setup();
  press(cyrillic.registry, 'З');
  assert.deepEqual(cyrillic.ran, ['report']);
  const dvorak = setup();
  press(dvorak.registry, 'L');
  assert.deepEqual(dvorak.ran, []);
});

test('it stays out of text fields and the structure editor', () => {
  const s = setup();
  press(s.registry, 'P', { tagName: 'TEXTAREA' });
  press(s.registry, 'P', { inside: ['.Ketcher-root'] });
  assert.deepEqual(s.ran, []);
});

test('it does nothing over an open dialog, and Escape goes to the newest layer only', () => {
  const s = setup();
  const closed = [];
  s.registry.pushLayer(() => closed.push('lower'));
  s.registry.pushLayer(() => closed.push('report'));
  press(s.registry, 'P');
  assert.deepEqual(s.ran, []);
  s.registry.handleEscape({ key: 'Escape', preventDefault() {}, stopPropagation() {} });
  assert.deepEqual(closed, ['report']);
});

test('? is consumed behind a dialog so the structure editor does not open its help page, but still types in fields', () => {
  const registry = new S.ShortcutRegistry({ isMac: false, hasModal: () => false, attach: () => () => {} });
  const ran = [];
  registry.register(D.SHORTCUTS.reference, () => ran.push('reference'));
  registry.pushLayer(() => {});
  const how = { alt: false, code: 'Slash' };
  assert.equal(press(registry, '?', how).defaultPrevented, true);
  assert.equal(press(registry, '?', { ...how, tagName: 'TEXTAREA' }).defaultPrevented, false);
  assert.deepEqual(ran, []);
});
