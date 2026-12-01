// Stage 29B-1D-2: keyboard shortcuts on the production build, with real key events. Run `npm run build` first.
import { CTRL, SHIFT, q, session, setViewport, sleep, waitFor } from './lib/interact.mjs';

const s = await session({ port: 4432, debugPort: 9592, outDir: 'stage29b-1d2' });
const { cdp, ev, note, key, pointer, button, exists, shot } = s;
let seenErrors = 0;
const check = (name, ok, detail) => {
  s.check(name, ok, detail);
  if (cdp.errors.length > seenErrors) { seenErrors = cdp.errors.length; note(`page exception raised by the time of: ${name}`); }
};

const smiles = () => ev('window.ketcher.getSmiles()');
const field = () => ev(`document.querySelector('.molecule-name-input').value`);
const history = () => ev(`(()=>{const t=(n)=>{const b=document.querySelector('[data-testid=history-'+n+']');return b&&!b.disabled?b.title:null};return{undo:t('undo'),redo:t('redo')}})()`);
const blur = () => ev('document.activeElement?.blur(); true');
const focus = (selector) => ev(`(()=>{const e=document.querySelector(${q(selector)});if(!e)return false;e.focus();return document.activeElement===e})()`);
const focused = () => ev(`(()=>{const a=document.activeElement;return a.tagName+' '+(a.getAttribute('data-testid')||a.getAttribute('aria-label')||a.className||'')})()`);
const inKetcher = () => ev(`!!document.activeElement.closest('.Ketcher-root')`);
const idle = () => waitFor(() => ev(`!!window.ketcher && !document.querySelector('.molecule-name-input')?.disabled && !/Analyzing/.test(document.querySelector('.button-row .primary-button')?.textContent??'')`), 'idle', 120000);
const settle = async () => { await sleep(900); await idle(); await sleep(900); };
const press = async (k, options) => { await key(k, options); await settle(); };
const exact = (selector) => ev(`document.querySelectorAll(${q(selector)}).length`);
const viewer = () => exists('[data-testid=molecule-viewer]');
const FIGURE = '[data-testid=pr-identity] [data-testid=molecular-figure]';
const clipboard = () => ev('navigator.clipboard.readText()');
const mouse = async (x, y) => { for (const type of ['mousePressed', 'mouseReleased']) await cdp.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }); await sleep(500); };

await s.run(async () => {
  await s.open('?stage29b1d2#/organic/properties');
  await s.editorReady();

  // ---- Undo and Redo from the keyboard ---------------------------------------------------------
  await s.analyze('glucose'); await s.settled();
  const glucose = await smiles();
  await s.analyze('L-leucine'); await s.settled();
  const leucine = await smiles();
  const loaded = await history();
  check('buttons carry the shortcut hint', loaded.undo === 'Undo molecule load (Ctrl+Z)', JSON.stringify(loaded));

  // Native text editing in the name field.
  await focus('.molecule-name-input');
  await ev(`document.querySelector('.molecule-name-input').select()`);
  await cdp.send('Input.insertText', { text: 'benzene' });
  await key('z', { modifiers: CTRL, commands: ['undo'] });
  await settle();
  check('Ctrl+Z in the name field undoes text only', (await field()) === 'L-leucine' && (await smiles()) === leucine && JSON.stringify(await history()) === JSON.stringify(loaded), `${await field()} ${await smiles()}`);

  await blur();
  await press('z', { modifiers: CTRL });
  check('Ctrl+Z restores the previous molecule', (await smiles()) === glucose, await smiles());
  check('and its displayed name', /glucose|glucopyranose/i.test(await s.text('[data-testid=pr-identity]')) && /glucose/i.test(await field()), `${await field()}`);
  note(`focus after keyboard Undo: ${await focused()}`);
  check('keyboard Undo does not move focus into Ketcher', !(await inKetcher()), await focused());
  await press('y', { modifiers: CTRL });
  check('Ctrl+Y redoes', (await smiles()) === leucine, await smiles());
  await press('z', { modifiers: CTRL });
  await press('Z', { modifiers: CTRL | SHIFT });
  check('Ctrl+Shift+Z redoes', (await smiles()) === leucine, await smiles());
  await shot('undo-redo');

  // One key press, one step; a held key does not run through the history.
  await s.analyze('ethanol'); await s.settled(); await blur();
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90, modifiers: CTRL });
  for (let i = 0; i < 4; i += 1) await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90, modifiers: CTRL, autoRepeat: true });
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90, modifiers: CTRL });
  await settle();
  check('a held Ctrl+Z is one step', (await smiles()) === leucine, await smiles());

  // After switching glucose forms.
  await s.analyze('glucose'); await s.settled();
  const form = () => ev(`document.querySelector('[data-testid=name-forms-current]')?.textContent??''`);
  const before = { smiles: await smiles(), form: await form() };
  await pointer('[data-testid=name-forms-toggle]');
  const alpha = await ev(`(()=>{const b=[...document.querySelectorAll('[data-testid=name-variant-choices] button')].find(b=>!b.disabled&&/α|alpha/i.test(b.innerText));if(!b)return null;b.click();return b.innerText.split('\\n')[0].trim()})()`);
  await settle();
  const alphaSmiles = await smiles();
  check('an alpha form was applied', Boolean(alpha) && alphaSmiles !== before.smiles, `${alpha} ${alphaSmiles}`);
  note(`focus after clicking a form: ${await focused()}`);
  await press('z', { modifiers: CTRL });
  check('Ctrl+Z after a form switch restores molecule and form name', (await smiles()) === before.smiles && (await form()) === before.form, `${await smiles()} ${await form()}`);
  await press('y', { modifiers: CTRL });
  check('and Ctrl+Y returns the chosen form', (await smiles()) === alphaSmiles && (await form()) === alpha, `${await form()}`);

  // ---- Ketcher keeps its own keyboard -----------------------------------------------------------
  await s.analyze('ethanol'); await s.settled();
  const ethanol = await smiles();
  const appHistory = await history();
  const centre = await ev(`(()=>{const e=document.querySelector('.ketcher-shell');e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height*0.8}})()`);
  await mouse(centre.x, centre.y);
  check('clicking the canvas focuses Ketcher', await inKetcher(), await focused());
  await key('z', { modifiers: CTRL }); await sleep(1500);
  const nativeUndone = await smiles();
  check("Ctrl+Z on the canvas is Ketcher's own Undo", nativeUndone !== ethanol, nativeUndone);
  check('and it does not step PocketChem history', JSON.stringify((await history()).undo) === JSON.stringify(appHistory.undo), JSON.stringify(await history()));
  await key('Z', { modifiers: CTRL | SHIFT }); await sleep(1500);
  note(`Ketcher after Ctrl+Shift+Z: ${await smiles()}`);
  await key('y', { modifiers: CTRL }); await sleep(1500);
  check("Ketcher's own Redo still works", (await smiles()) === ethanol, await smiles());
  await key('?', { modifiers: SHIFT });
  check('? on the canvas does not open the reference', !(await exists('[data-testid=shortcut-reference]')));
  await key('s', { modifiers: CTRL }); await sleep(800);
  check("Ctrl+S on the canvas does not open PocketChem's save form", !(await exists('.synthesis-save-form')));
  check("Ctrl+S on the canvas is Ketcher's own Save", (await exact('.Ketcher-root dialog')) === 1);
  const underKetcherDialog = await history();
  await blur();
  await key('z', { modifiers: CTRL }); await sleep(900);
  check('an open Ketcher dialog blocks PocketChem Undo', JSON.stringify(await history()) === JSON.stringify(underKetcherDialog), JSON.stringify(await history()));
  await button('Cancel'); await sleep(600);
  check('Ketcher dialog closed', (await exact('.Ketcher-root dialog')) === 0);

  // ---- Focused depiction and viewer --------------------------------------------------------------
  await s.analyze('L-leucine'); await s.settled();
  check('the identity depiction can take focus', await focus(FIGURE), await focused());
  await ev(`navigator.clipboard.writeText('nothing')`);
  await key('c', { modifiers: CTRL }); await sleep(800);
  check('Ctrl+C on a focused molecule copies its Molfile', /V[23]000/.test(await clipboard()), (await clipboard()).slice(0, 80));
  await ev(`navigator.clipboard.writeText('nothing')`);
  await ev(`(()=>{const h=document.querySelector('.pr-editor-header h2');const r=document.createRange();r.selectNodeContents(h);const sel=getSelection();sel.removeAllRanges();sel.addRange(r)})()`);
  await key('c', { modifiers: CTRL, commands: ['copy'] }); await sleep(500);
  check('selected page text copies as text', (await clipboard()) === 'Properties', (await clipboard()).slice(0, 80));
  await ev('getSelection().removeAllRanges()');

  // Paste stays native.
  await ev(`navigator.clipboard.writeText('pasted name')`);
  await focus('.molecule-name-input');
  await ev(`document.querySelector('.molecule-name-input').select()`);
  const beforePaste = await smiles();
  await key('v', { modifiers: CTRL, commands: ['paste'] }); await sleep(600);
  check('Ctrl+V in a text field pastes text and loads nothing', (await field()) === 'pasted name' && (await smiles()) === beforePaste, await field());
  await key('z', { modifiers: CTRL, commands: ['undo'] }); await sleep(500);
  check('and Ctrl+Z undoes the paste', (await field()) === 'L-leucine', await field());

  await focus(FIGURE);
  await key('Enter'); await sleep(700);
  check('Enter enlarges the focused molecule', await viewer());
  const view = () => ev(`(()=>{const c=document.querySelector('[data-testid=mv-canvas]');return{zoom:parseInt(document.querySelector('[data-testid=mv-zoom]').textContent),left:parseFloat(c.style.left),top:parseFloat(c.style.top)}})()`);
  const fitted = await view();
  await key('+'); const zoomedIn = await view();
  await key('='); const twice = await view();
  await key('-'); const back = await view();
  check('+, = and - zoom', zoomedIn.zoom > fitted.zoom && twice.zoom > zoomedIn.zoom && back.zoom < twice.zoom, JSON.stringify([fitted, zoomedIn, twice, back]));
  await key('ArrowLeft'); const left = await view();
  await key('ArrowDown'); const down = await view();
  check('arrow keys pan', Math.round(left.left - back.left) === 40 && Math.round(down.top - left.top) === -40, JSON.stringify([back, left, down]));
  await shot('viewer-zoomed', { top: false });
  await key('f'); const afterF = await view();
  check('F fits the molecule', JSON.stringify(afterF) === JSON.stringify(fitted), JSON.stringify([fitted, afterF]));
  await key('+'); await key('ArrowRight'); await key('0');
  check('0 resets the view', JSON.stringify(await view()) === JSON.stringify(fitted), JSON.stringify(await view()));
  await ev(`window.__p=[];window.addEventListener('keydown',e=>window.__p.push(e.defaultPrevented))`);
  await key('=', { modifiers: CTRL });
  check('Ctrl+= is left to the browser', (await ev('window.__p.at(-1)')) === false && (await view()).zoom === fitted.zoom);
  await ev(`navigator.clipboard.writeText('nothing')`);
  await key('c', { modifiers: CTRL }); await sleep(800);
  check('Ctrl+C in the viewer copies the structure and says so', /V[23]000/.test(await clipboard()) && (await s.text('[data-testid=mv-note]')) === 'Structure copied', await s.text('[data-testid=mv-note]'));
  const behind = { smiles: await smiles(), history: await history() };
  await key('z', { modifiers: CTRL }); await key('k', { modifiers: CTRL }); await key('s', { modifiers: CTRL }); await key('?', { modifiers: SHIFT }); await sleep(900);
  check('nothing behind the viewer reacts', (await smiles()) === behind.smiles && (await exact('[role=dialog]')) === 1 && !(await exists('.synthesis-save-form')), `${await exact('[role=dialog]')}`);
  await key('Escape'); await sleep(500);
  check('Escape closes the viewer', !(await viewer()));
  check('focus returns to the molecule', await ev(`document.activeElement===document.querySelector(${q(FIGURE)})`), await focused());

  // Menu Escape.
  await pointer(`${FIGURE} [data-testid=mf-copy-more]`);
  check('copy menu opens', (await exact('[role=menu]')) === 1);
  await key('Escape');
  check('Escape closes the menu and returns focus', (await exact('[role=menu]')) === 0 && (await ev(`document.activeElement.getAttribute('data-menu-button')==='copy'`)), await focused());

  // ---- Search and the reference ------------------------------------------------------------------
  await blur();
  await key('k', { modifiers: CTRL }); await sleep(500);
  check('Ctrl+K opens search', await exists('[data-testid=concept-input]'));
  await key('k', { modifiers: CTRL }); await sleep(300);
  check('Ctrl+K again does not stack a second search', (await exact('[role=dialog]')) === 1);
  await key('Escape'); await sleep(400);
  check('Escape closes search', !(await exists('[data-testid=concept-input]')));
  await focus('.molecule-name-input');
  await key('k', { modifiers: CTRL }); await sleep(400);
  check('Ctrl+K works from a text field', await exists('[data-testid=concept-input]'));
  await key('Escape'); await sleep(400);
  await key('?', { modifiers: SHIFT });
  check('? typed in a field is just a character', !(await exists('[data-testid=shortcut-reference]')) && /\?/.test(await field()), await field());
  await blur();
  await key('?', { modifiers: SHIFT }); await sleep(400);
  const ids = await ev(`[...document.querySelectorAll('[data-shortcut-id]')].map(e=>e.dataset.shortcutId)`);
  check('Shift+? opens the reference with every shortcut', ids.length === 17 && (await ev(`[...document.querySelectorAll('.shortcut-groups h3')].map(h=>h.textContent).join('|')`)) === 'General|Molecular editing|Molecule viewer|Workspace actions', ids.join());
  await shot('reference-light', { top: false });
  await key('Escape'); await sleep(300);
  check('Escape closes the reference', !(await exists('[data-testid=shortcut-reference]')));
  await pointer('[data-testid=open-shortcuts]');
  check('the header button opens it', await exists('[data-testid=shortcut-reference]'));
  await key('Escape'); await sleep(300);
  check('focus returns to the button', await ev(`document.activeElement.getAttribute('data-testid')==='open-shortcuts'`), await focused());
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 700, y: 400 }); await sleep(500);
  await shot('header');

  // ---- Save ------------------------------------------------------------------------------------
  await s.analyze('L-leucine'); await s.settled(); await blur();
  await key('s', { modifiers: CTRL }); await sleep(500);
  check('Ctrl+S opens the name form', (await exact('.synthesis-save-form')) === 1);
  await ev(`document.querySelector('.synthesis-save-form input').select()`);
  await cdp.send('Input.insertText', { text: 'keyboard save' });
  await blur();
  await key('s', { modifiers: CTRL }); await sleep(400);
  check('Ctrl+S again keeps the typed name and focuses it', await ev(`(()=>{const i=document.querySelector('.synthesis-save-form input');return i.value==='keyboard save'&&document.activeElement===i})()`));
  await key('Enter'); await sleep(1500);
  check('Enter saves the analysis', !(await exists('.synthesis-save-form')) && /keyboard save/i.test(await ev('document.body.innerText')));

  // ---- Annotation cards and arrow keys -----------------------------------------------------------
  await focus('.molecule-name-input');
  await ev(`(()=>{const i=document.querySelector('.molecule-name-input');i.setSelectionRange(i.value.length,i.value.length)})()`);
  await key('ArrowLeft');
  check('arrow keys move the caret in a text field', await ev(`(()=>{const i=document.querySelector('.molecule-name-input');return i.selectionStart===i.value.length-1})()`));

  // ---- Transfer from another workspace ------------------------------------------------------------
  await s.analyze('L-alanine'); await s.settled();
  await pointer('[data-testid=pr-identity] [data-testid=mf-send]');
  await sleep(600);
  await pointer('[data-testid=mf-send-acidBase]');
  await waitFor(() => ev(`!!window.rankingKetcher && !!document.querySelector('[data-testid=incoming-molecule-note]')`), 'ranking receives', 60000);
  await sleep(800);
  await button('Add to comparison');
  await waitFor(() => ev(`!!document.querySelector('.ranking-result-structure [data-testid=mf-send]')`), 'ranking figure', 90000);
  await blur();
  await key('s', { modifiers: CTRL }); await sleep(500);
  check('Ctrl+S also works on Ranking', (await exact('.synthesis-save-form')) === 1);
  await button('Cancel');
  await ev(`location.hash='#/organic/properties'`); await settle();
  await s.analyze('benzene'); await s.settled();
  const benzene = await smiles();
  await ev(`location.hash='#/organic/ranking'`);
  await waitFor(() => ev(`!!document.querySelector('.ranking-result-structure [data-testid=mf-send]')`), 'ranking figure', 60000);
  await sleep(800);
  await pointer('.ranking-result-structure [data-testid=mf-send]'); await sleep(600);
  await pointer('[data-testid=mf-send-analysis]');
  await waitFor(() => ev(`!!document.querySelector('[data-testid=incoming-molecule-confirm]')`), 'replacement confirmation', 60000);
  await sleep(2000);
  check('a transfer still asks before replacing', (await smiles()) === benzene);
  await pointer('[data-testid=incoming-molecule-replace]'); await settle();
  const received = await smiles();
  note(`focus after Replace: ${await focused()}`);
  await press('z', { modifiers: CTRL });
  check('Ctrl+Z after a transfer restores the previous molecule', received !== benzene && (await smiles()) === benzene, `${received} ${await smiles()}`);

  // ---- Another subject ----------------------------------------------------------------------------
  await ev(`location.hash='#/physics'`); await sleep(2500);
  await blur();
  await key('?', { modifiers: SHIFT }); await sleep(400);
  check('the reference is available in other subjects', await exists('[data-testid=shortcut-reference]'), await ev('location.hash'));
  await key('Escape'); await sleep(300);
  await key('z', { modifiers: CTRL }); await sleep(800);
  await ev(`location.hash='#/organic/properties'`); await settle();
  check('Ctrl+Z elsewhere leaves Properties alone', (await smiles()) === benzene, await smiles());

  // ---- Themes and narrow layout --------------------------------------------------------------------
  await setViewport(cdp, 1440, 900, { scheme: 'dark' });
  await blur();
  await key('?', { modifiers: SHIFT }); await sleep(600);
  await shot('reference-dark', { top: false });
  await key('Escape'); await sleep(300);
  await setViewport(cdp, 390, 844, { scheme: 'dark' }); await sleep(1200);
  await pointer('.shell-menu');
  await pointer('[data-testid=sheet-shortcuts]'); await sleep(500);
  check('narrow screens open it from the menu, replacing the sheet', (await exists('[data-testid=shortcut-reference]')) && (await exact('[role=dialog]')) === 1);
  check('the reference fits 390px', await ev(`(()=>{const r=document.querySelector('[data-testid=shortcut-reference]').getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight&&document.documentElement.scrollWidth<=innerWidth})()`));
  await shot('reference-narrow', { top: false });
  await key('Escape'); await sleep(400);
  check('focus returns to the menu button', await ev(`document.activeElement.classList.contains('shell-menu')`), await focused());
});
