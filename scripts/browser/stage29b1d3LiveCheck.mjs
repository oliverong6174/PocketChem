// Stage 29B-1D-3: the integrated problem reporter on the production build. Run `npm run build` first.
// No issue is ever submitted: GitHub links are inspected, and the one click on them is cancelled.
import { CTRL, SHIFT, q, session, setViewport, sleep, waitFor } from './lib/interact.mjs';

const ALT = 1;
const s = await session({ port: 4433, debugPort: 9593, outDir: 'stage29b-1d3' });
const { cdp, ev, check, note, key, pointer, button, exists, text, shot } = s;

const open = () => exists('[data-testid=bug-report]');
const focused = () => ev(`(()=>{const a=document.activeElement;return a.tagName+' '+(a.getAttribute('data-testid')||a.getAttribute('aria-label')||a.type||a.className||'')})()`);
const focus = (selector) => ev(`(()=>{const e=document.querySelector(${q(selector)});if(!e)return false;e.focus();return document.activeElement===e})()`);
const blur = () => ev('document.activeElement?.blur(); true');
const shortcut = async () => {
  for (const type of ['rawKeyDown', 'keyUp']) await cdp.send('Input.dispatchKeyEvent', { type, key: 'P', code: 'KeyP', windowsVirtualKeyCode: 80, modifiers: ALT | SHIFT });
  await sleep(400);
};
const close = async () => { await key('Escape'); await sleep(300); };
/** Sets the labelled control of the reporter the way typing or choosing would. */
const fill = (label, value) => ev(`(()=>{const l=[...document.querySelectorAll('[data-testid=bug-report] .bug-field')].find(l=>l.querySelector('span').textContent===${q(label)});const e=l.querySelector('input,textarea,select');e.focus();Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e),'value').set.call(e,${q(value)});e.dispatchEvent(new Event(e.tagName==='SELECT'?'change':'input',{bubbles:true}));return true})()`);
const preview = () => ev(`document.querySelector('[data-testid=bug-preview]')?.value??''`);
const href = () => ev(`document.querySelector('[data-testid=bug-open]')?.getAttribute('href')??''`);
const toPreview = () => pointer('[data-testid=bug-preview-button]');
const lines = () => ev(`[...document.querySelectorAll('[data-testid=bug-diagnostics] li')].map(li=>li.textContent)`);
const value = (selector) => ev(`document.querySelector(${q(selector)})?.value??null`);
const overflow = () => ev(`(()=>{const d=document.querySelector('[data-testid=bug-report]');const r=d.getBoundingClientRect();return{page:document.documentElement.scrollWidth-innerWidth,dialog:d.scrollWidth-d.clientWidth,left:r.left,right:innerWidth-r.right,bottom:innerHeight-r.bottom}})()`);

await s.run(async () => {
  await s.open('?stage29b1d3#/organic/properties');
  await s.editorReady();
  await s.analyze('L-leucine'); await s.settled();
  const smiles = await s.smiles();

  // ---- Header, Escape, focus --------------------------------------------------------------------
  await pointer('[data-testid=open-report]');
  check('the header button opens the reporter', await open());
  check('focus starts on the title', (await focused()) === 'INPUT text', await focused());
  await close();
  check('Escape closes it', !(await open()));
  check('focus returns to the header button', (await focused()).includes('open-report'), await focused());

  // ---- Shortcut and its context rules -----------------------------------------------------------
  await focus('[data-testid=open-shortcuts]');
  await shortcut();
  check('Alt+Shift+P opens the reporter', await open());
  await button('Cancel');
  check('Cancel closes it', !(await open()));
  check('focus returns to where the shortcut was pressed', (await focused()).includes('open-shortcuts'), await focused());

  await focus('.molecule-name-input');
  await shortcut();
  check('nothing happens while typing in a text field', !(await open()));
  const canvas = await ev(`(()=>{const e=document.querySelector('.ketcher-shell');e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height*0.8}})()`);
  for (const type of ['mousePressed', 'mouseReleased']) await cdp.send('Input.dispatchMouseEvent', { type, ...canvas, button: 'left', clickCount: 1 });
  await sleep(500);
  const inEditor = await ev(`!!document.activeElement.closest('.Ketcher-root, .ketcher-shell')`);
  await shortcut();
  check('nothing happens in the structure editor', inEditor && !(await open()), `${inEditor} ${await focused()}`);

  await blur();
  await key('?', { modifiers: SHIFT }); await sleep(300);
  check('? still opens the shortcut reference', await exists('[data-testid=shortcut-reference]'));
  check('the reference lists Alt+Shift+P', (await text('[data-shortcut-id=report]')).includes('Alt+Shift+P'), await text('[data-shortcut-id=report]'));
  await shot('reference');
  await shortcut();
  check('the reporter does not open over another dialog', !(await open()));
  await close();

  await blur();
  await key('k', { modifiers: CTRL }); await sleep(500);
  const searchOpens = await ev(`document.querySelectorAll('[aria-modal=true]').length`);
  check('Ctrl+K still opens search', searchOpens === 1, searchOpens);
  await close();

  await pointer('[data-testid=open-report]');
  await blur();
  await key('?', { modifiers: SHIFT });
  await key('k', { modifiers: CTRL });
  await key('z', { modifiers: CTRL }); await sleep(900);
  check('background shortcuts wait while the reporter is open', (await ev(`document.querySelectorAll('[aria-modal=true]').length`)) === 1 && (await s.smiles()) === smiles);
  await close();

  // ---- Validation and editing -------------------------------------------------------------------
  await pointer('[data-testid=open-report]');
  await toPreview();
  check('required fields are validated', (await exists('#bug-title-error')) && (await exists('#bug-description-error')) && !(await preview()));
  check('focus moves to the first missing field', (await focused()) === 'INPUT text', await focused());
  await fill('Title', 'Name looks wrong & odd #1');
  await fill('Description', 'First line.\nSecond line: 50% <b> é ?');
  await fill('Category', 'science');
  for (let i = 0; i < 14; i += 1) await key('Tab');
  check('Tab stays inside the dialog', await ev(`!!document.activeElement.closest('[data-testid=bug-report]')`), await focused());
  await shot('form-light');

  await toPreview();
  let report = await preview();
  check('the preview shows the category, title and multiline text', report.startsWith('[Scientific accuracy] Name looks wrong & odd #1') && report.includes('First line.\nSecond line: 50% <b> é ?'), report);
  check('diagnostics are excluded by default', !/Diagnostics|Build:|Browser:/.test(report), report);
  check('the molecule on screen is not in the report', !report.includes(smiles) && !/leucine/i.test(report), report);
  check('focus moves to the preview', (await focused()).includes('bug-preview'), await focused());
  let url = new URL(await href());
  check('the link is a new issue in the repository', url.origin + url.pathname === 'https://github.com/oliverong6174/PocketChem/issues/new', url.href);
  check('and carries exactly the previewed text', [...url.searchParams.keys()].join() === 'title,body' && `${url.searchParams.get('title')}\n\n${url.searchParams.get('body')}` === report);
  check('it opens in a new tab without an opener', await ev(`(()=>{const a=document.querySelector('[data-testid=bug-open]');return a.target==='_blank'&&a.rel.includes('noopener')})()`));
  await ev(`document.querySelector('[data-testid=bug-open]').addEventListener('click',e=>e.preventDefault(),{once:true});true`);
  await pointer('[data-testid=bug-open]');
  check('opening GitHub is not reported as submitted', (await text('[data-testid=bug-report]')).includes('Not submitted yet'), await text('[data-testid=bug-report]'));
  await pointer('[data-testid=bug-copy]'); await sleep(300);
  check('Copy report puts the preview on the clipboard', (await ev('navigator.clipboard.readText()')).replace(/\r\n/g, '\n') === report);

  await button('Back');
  check('Back keeps what was typed', (await value('.bug-form input[type=text]')) === 'Name looks wrong & odd #1');
  check('and moves focus into the form', (await focused()) === 'INPUT text', await focused());

  // ---- Diagnostics ------------------------------------------------------------------------------
  await pointer('[data-testid=bug-diagnostics-toggle]');
  const shown = await lines();
  note(`diagnostics shown: ${shown.join(' | ')}`);
  check('diagnostics are shown before inclusion', /^Build: [0-9a-f]{7,}(\+local)?$/.test(shown[0]) && shown[1] === 'Subject: Organic Chemistry' && shown[2] === 'Workspace: Properties' && /^Browser: (Chrome|Edge) \d+$/.test(shown[3]), shown.join(' | '));
  await shot('diagnostics-light');
  await toPreview();
  report = await preview();
  check('the preview includes exactly what was shown', report.endsWith(`### Diagnostics\n${shown.map((line) => `- ${line}`).join('\n')}`), report);
  await shot('preview-light');

  // ---- Offline and oversized fallbacks ----------------------------------------------------------
  await cdp.send('Network.enable');
  const network = (offline) => cdp.send('Network.emulateNetworkConditions', { offline, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  await network(true); await sleep(500);
  check('offline: no GitHub link, copying remains', !(await exists('[data-testid=bug-open]')) && (await exists('[data-testid=bug-copy]')) && (await text('[data-testid=bug-report]')).includes('You are offline'));
  await network(false); await sleep(500);
  check('back online: the link returns', await exists('[data-testid=bug-open]'));
  await button('Back');
  await fill('Description', 'é'.repeat(3000));
  await toPreview();
  url = new URL(await href());
  check('too long for a link: title-only link and the full text to copy', url.searchParams.get('body') === null && (await preview()).includes('é'.repeat(3000)) && (await text('[data-testid=bug-report]')).includes('Too long for a link'));

  // Closing keeps the draft; Clear discards it.
  await close(); await pointer('[data-testid=open-report]');
  check('reopening keeps the draft', (await value('.bug-form input[type=text]')) === 'Name looks wrong & odd #1');
  await button('Clear');
  check('Clear empties it and turns diagnostics off', (await value('.bug-form input[type=text]')) === '' && !(await ev(`document.querySelector('[data-testid=bug-diagnostics-toggle]').checked`)));
  await close();

  // ---- A recorded error carries no message ------------------------------------------------------
  const before = cdp.errors.length;
  await ev(`setTimeout(()=>{throw new TypeError('private CC(=O)O C:/Users/someone')});true`); await sleep(500);
  cdp.errors.splice(before); // the deliberate error is not a failure of this run
  await pointer('[data-testid=open-report]');
  await pointer('[data-testid=bug-diagnostics-toggle]');
  const withError = await lines();
  check('a recent error is listed by type only', withError.some((line) => /^Recent error: TypeError/.test(line)) && !/private|CC\(=O\)O|Users/.test(withError.join()), withError.join(' | '));
  await button('Clear'); await close();

  // ---- Every subject ----------------------------------------------------------------------------
  for (const [hash, subject] of [['#/general/overview', 'General Chemistry'], ['#/physics', 'Physics'], ['#/biology', 'Biology'], ['#/biochemistry', 'Biochemistry'], ['#/organic/ranking', 'Organic Chemistry']]) {
    await s.go(hash); await sleep(1200); await blur();
    await shortcut();
    await pointer('[data-testid=bug-diagnostics-toggle]');
    const current = await lines();
    check(`reachable from ${subject}`, (await open()) && current.includes(`Subject: ${subject}`) && (await exists('[data-testid=open-report]')), current.join(' | '));
    await pointer('[data-testid=bug-diagnostics-toggle]');
    await close();
  }

  // ---- Themes and a narrow screen ---------------------------------------------------------------
  for (const scheme of ['dark', 'light']) {
    await setViewport(cdp, 1440, 900, { scheme }); await sleep(500);
    await pointer('[data-testid=open-report]');
    await fill('Title', 'Theme check'); await fill('Description', 'Readable in both themes.');
    if (scheme === 'dark') await shot('form-dark');
    await toPreview();
    if (scheme === 'dark') await shot('preview-dark');
    await close();
  }
  for (const scheme of ['light', 'dark']) {
    await setViewport(cdp, 390, 844, { scheme }); await sleep(700);
    check(`narrow ${scheme}: header button hidden`, await ev(`getComputedStyle(document.querySelector('[data-testid=open-report]')).display==='none'`));
    await pointer('.shell-menu');
    await pointer('[data-testid=sheet-report]');
    check(`narrow ${scheme}: opens from the navigation sheet`, (await open()) && !(await exists('.sheet')));
    await pointer('[data-testid=bug-diagnostics-toggle]');
    await ev(`document.querySelector('.bug-more').open=true;true`);
    let fit = await overflow();
    check(`narrow ${scheme}: form fits`, fit.page <= 0 && fit.dialog <= 0 && fit.left >= 0 && fit.right >= 0 && fit.bottom >= 0, JSON.stringify(fit));
    await shot(`narrow-form-${scheme}`, { top: false });
    await ev(`document.querySelector('[data-testid=bug-preview-button]').scrollIntoView({block:'end'});true`);
    await toPreview();
    fit = await overflow();
    check(`narrow ${scheme}: preview fits`, fit.page <= 0 && fit.dialog <= 0, JSON.stringify(fit));
    await shot(`narrow-preview-${scheme}`, { top: false });
    await close();
    check(`narrow ${scheme}: focus returns to the menu button`, (await ev(`document.activeElement.classList.contains('shell-menu')`)), await focused());
  }
});
