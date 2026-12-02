// Stage 29B-1E-4: contextual Library terms on the production build. Run `npm run build` first.
import { CTRL, q, session, setViewport, sleep, waitFor } from './lib/interact.mjs';

const s = await session({ port: 4441, debugPort: 9601, outDir: 'stage29b-1e4' });
const { cdp, ev, check, note, pointer, exists, key, shot, go, open, analyze, smiles } = s;

const wait = (expression, what, ms = 45000) => waitFor(() => ev(`Boolean(${expression})`), what, ms);
const term = (id) => `button.lib-term[data-library-term="${id}"]`;
const PANEL = '[data-testid=library-term-panel]';
const overflow = () => ev('document.documentElement.scrollWidth - innerWidth');
const panelCount = () => ev(`document.querySelectorAll(${q(PANEL)}).length`);
const focusIs = (selector) => ev(`document.activeElement===document.querySelector(${q(selector)})`);
const focusOn = (selector) => ev(`(()=>{const e=document.querySelector(${q(selector)});e.scrollIntoView({block:'center'});e.focus();return document.activeElement===e})()`);
const info = () => ev(`(()=>{const p=document.querySelector(${q(PANEL)});if(!p)return null;const r=p.getBoundingClientRect();
  return {id:p.dataset.termId,label:p.getAttribute('aria-label'),role:p.getAttribute('role'),name:p.querySelector('.lib-term-name')?.textContent,def:p.querySelector('.lib-term-definition')?.textContent,
  eq:p.querySelector('[data-testid=library-term-equation] .lib-equation')?.textContent??null,fig:p.querySelector('[data-testid=library-term-figure]')?.dataset.kind??null,
  figDrawn:!!p.querySelector('[data-testid=library-term-figure] svg'),sheet:p.classList.contains('is-sheet'),top:r.top,bottom:r.bottom,left:r.left,right:r.right,w:r.width,h:r.height,
  vw:innerWidth,vh:innerHeight,shell:parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--shell-h'))||61}})()`);
/** A touch tap, as a phone sends it. */
async function tap(selector) {
  const r = await ev(`(()=>{const e=document.querySelector(${q(selector)});e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return {x:Math.round(r.left+Math.min(r.width/2,20)),y:Math.round(r.top+r.height/2)}})()`);
  await sleep(150);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [r] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await sleep(350);
}
const inside = (i) => i && i.left >= -0.5 && i.right <= i.vw + 0.5 && i.top >= -0.5 && i.bottom <= i.vh + 0.5;
/** Values a person could have typed or chosen in the visible tool, and a marker on one result block. */
const workspace = () => ev(`(()=>{const root=document.querySelector('.page-panel:not([hidden])')||document.querySelector('#main-content');
  return JSON.stringify({inputs:[...root.querySelectorAll('input,select,textarea')].filter(e=>!e.closest('.Ketcher-root')).map(e=>e.type==='checkbox'||e.type==='radio'?e.checked:e.value),text:root.innerText.length})})()`);
const tag = (selector) => ev(`(()=>{const e=document.querySelector(${q(selector)});if(!e)return false;e.__kept=1;return true})()`);
const kept = (selector) => ev(`document.querySelector(${q(selector)})?.__kept===1`);

// One full pass on a term: open, read, close with Escape, reopen with the keyboard, then open the full entry and return.
async function pass(subject, hash, id, { tagged, expect = {}, shotName, prep } = {}) {
  await go(hash);
  if (prep) { await sleep(600); await ev(prep); }
  await wait(`document.querySelector(${q(term(id))})`, `${id} on ${hash}`, 60000);
  const before = await workspace();
  if (tagged) await tag(tagged);
  await pointer(term(id));
  await wait(`document.querySelector(${q(PANEL)})`, `panel for ${id}`);
  await sleep(500);
  let i = await info();
  check(`${subject}/${id}: opens one dialog named for the entry`, i?.id === id && i.role === 'dialog' && i.label === i.name && !!i.def, JSON.stringify(i)?.slice(0, 200));
  check(`${subject}/${id}: trigger announces it is expanded`, await ev(`document.querySelector(${q(term(id))}).getAttribute('aria-expanded')==='true'`));
  check(`${subject}/${id}: the term is plain inline text with no box of its own`, await ev(`(()=>{const e=document.querySelector(${q(term(id))});const c=getComputedStyle(e);const r=e.getBoundingClientRect();const line=c.lineHeight==='normal'?parseFloat(c.fontSize)*1.4:parseFloat(c.lineHeight);return c.paddingTop==='0px'&&c.paddingLeft==='0px'&&c.minHeight==='0px'&&Math.abs(r.height/line-Math.round(r.height/line))<0.2})()`));
  check(`${subject}/${id}: panel is on screen and below the sticky header`, inside(i) && i.top >= i.shell - 1 && i.bottom <= i.vh - 3, JSON.stringify(i));
  check(`${subject}/${id}: focus moved into the panel`, await ev(`document.querySelector(${q(PANEL)}).contains(document.activeElement)`));
  if (expect.eq) check(`${subject}/${id}: shows its equation`, !!i.eq && i.eq.includes(expect.eq), i.eq);
  if (expect.fig) { await wait(`document.querySelector('[data-testid=library-term-figure] svg')`, 'illustration', 30000).catch(() => {}); i = await info(); check(`${subject}/${id}: shows a ${expect.fig} illustration`, i.fig === expect.fig && i.figDrawn, `${i.fig} drawn=${i.figDrawn}`); }
  if (shotName) await shot(shotName, { top: false });
  await key('Escape');
  check(`${subject}/${id}: Escape closes it`, (await panelCount()) === 0);
  check(`${subject}/${id}: focus returns to the term`, await focusIs(term(id)));
  await key('Enter');
  check(`${subject}/${id}: Enter opens it from the keyboard`, (await panelCount()) === 1);
  await key('Escape');
  await key(' ');
  check(`${subject}/${id}: Space opens it from the keyboard`, (await panelCount()) === 1);
  const def = (await info()).def;
  await pointer('[data-testid=library-term-open]');
  await wait(`document.querySelector('[data-testid=library-entry][data-entry-id=${id}]')`, `library entry ${id}`);
  check(`${subject}/${id}: Open in Library goes to the entry's own address`, (await ev('location.hash')) === `#/library/${id}`, await ev('location.hash'));
  check(`${subject}/${id}: the panel closed on the way`, (await panelCount()) === 0);
  check(`${subject}/${id}: the Library shows the same definition`, (await ev(`document.querySelector('.lib-definition').textContent`)) === def);
  await pointer('[data-testid=library-back]');
  await wait(`!document.querySelector('[data-testid=library-entry]')`, 'workspace back');
  await sleep(400);
  check(`${subject}/${id}: returning shows the tool again`, await exists(term(id)));
  check(`${subject}/${id}: focus is back on the originating term`, await focusIs(term(id)));
  check(`${subject}/${id}: inputs and results are unchanged`, (await workspace()) === before);
  if (tagged) check(`${subject}/${id}: the result block was not rebuilt`, await kept(tagged));
}

await s.run(async () => {
  await setViewport(cdp, 1280, 900, { scheme: 'light' });
  await open('?stage29b1e4#/organic/properties');
  await analyze('benzene');
  const drawing = await smiles();
  await ev(`window.__status=0;new MutationObserver(()=>window.__status++).observe(document.querySelector('[data-testid=pr-status]'),{childList:true,characterData:true,subtree:true})`);
  const undoState = () => ev(`[...document.querySelectorAll('button')].filter(b=>/^(Undo|Redo)\\b/.test(b.getAttribute('aria-label')||b.textContent)).map(b=>b.disabled).join()`);
  const history = await undoState();

  // ---- organic: a drawn molecule, analysed; the term sits in its results ---------------------------------------
  await pass('organic', '#/organic/properties', 'org-aromaticity', { tagged: '[data-testid=pr-identity]', shotName: 'organic-aromaticity-light' });
  check('organic: the drawing is unchanged after the round trip', (await smiles()) === drawing);
  check('organic: no new analysis ran', (await ev('window.__status')) === 0, await ev('window.__status'));
  check('organic: undo/redo state is unchanged', (await undoState()) === history);
  check('organic: the analysis result is still showing', /Analysis complete/.test(await ev(`document.querySelector('[data-testid=pr-status]')?.textContent||''`)));
  await pass('organic', '#/organic/properties', 'org-pka', {}).catch(() => note('org-pka not on screen in the overview'));

  // ---- a numeric tool: changed input survives, equation and illustration render ---------------------------------
  await go('#/general/electrochemistry');
  await wait(`document.querySelector(${q(term('gc-gibbs'))})`, 'electrochemistry');
  await ev(`(()=>{const e=document.querySelector('.gc-inputs input[inputmode=decimal]');e.focus();Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,'2');e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));e.blur()})()`);
  await sleep(400);
  await pass('general', '#/general/electrochemistry', 'gc-gibbs', { expect: { eq: 'ΔG' }, shotName: 'general-gibbs-light' });
  await pass('general', '#/general/electrochemistry', 'gc-nernst', { expect: { eq: 'E' } });
  await pass('general', '#/general/thermodynamics', 'gc-enthalpy-entropy', {});
  await pass('general', '#/general/equilibrium', 'gc-equilibrium', {});
  await pass('physics', '#/physics/electric-fields', 'ph-electric-field', { expect: { fig: 'visual' }, shotName: 'physics-efield-light' });
  await pass('physics', '#/physics/rc-transient', 'ph-capacitance', { expect: { fig: 'diagram' } });
  await pass('physics', '#/physics/induction', 'ph-faraday-law', { expect: { eq: 'ε' } }).catch((e) => note('faraday: ' + String(e).slice(0, 120)));
  await pass('biology', '#/biology/genetics', 'bio-genotype', { shotName: 'biology-genotype-light' });
  await pass('biology', '#/biology/membranes-transport', 'bio-bilayer', {}).catch((e) => note('bilayer: ' + String(e).slice(0, 120)));
  await pass('biochemistry', '#/biochemistry/enzymes', 'bc-vmax', { shotName: 'biochem-vmax-light' });
  await pass('biochemistry', '#/biochemistry/citric-acid-cycle', 'bc-nadh', { expect: { fig: 'molecule' }, shotName: 'biochem-nadh-light', prep: `[...document.querySelectorAll('.ui-seg-option')].find(l=>l.textContent.includes('Carbons and carriers'))?.click()` });

  // ---- only one explanation at a time; outside press; Escape priority -----------------------------------------------
  await go('#/general/thermodynamics');
  await wait(`document.querySelector(${q(term('gc-enthalpy-entropy'))})`, 'thermodynamics');
  await pointer(term('gc-enthalpy-entropy'));
  await wait(`document.querySelector(${q(PANEL)})`, 'first panel');
  await pointer(term('gc-equilibrium'));
  await sleep(400);
  check('only one explanation is open, and it is the latest', (await panelCount()) === 1 && (await info()).id === 'gc-equilibrium');
  // The explanation is a layer of the shared registry: background shortcuts wait while it is open, as behind any menu.
  await key('k', { modifiers: CTRL });
  await sleep(400);
  check('Ctrl+K does not open search behind an open explanation', !(await exists('[data-testid=concept-input]')) && (await panelCount()) === 1);
  await key('Escape');
  check('Escape closes the explanation', (await panelCount()) === 0);
  await key('k', { modifiers: CTRL });
  await wait(`document.querySelector('[data-testid=concept-input]')`, 'search dialog after closing');
  check('shortcuts work again once it is closed', true);
  await key('Escape');
  check('Escape closes the search dialog', !(await exists('[data-testid=concept-input]')));
  await pointer(term('gc-equilibrium'));
  await wait(`document.querySelector(${q(PANEL)})`, 'panel again');
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: 3, y: 500, button: 'left', clickCount: 1 });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 3, y: 500, button: 'left', clickCount: 1 });
  await sleep(300);
  check('a press outside closes it', (await panelCount()) === 0);
  await pointer(term('gc-equilibrium'));
  await wait(`document.querySelector(${q(PANEL)})`, 'panel for toggling');
  await pointer(term('gc-equilibrium'));
  check('pressing the term again closes it', (await panelCount()) === 0);
  await key('Tab'); // keyboard modality, so :focus-visible applies to the next programmatic focus
  check('the term is a button with a visible focus style', await ev(`(()=>{const e=document.querySelector(${q(term('gc-equilibrium'))});e.focus();const c=getComputedStyle(e);return e.tagName==='BUTTON'&&c.outlineStyle!=='none'})()`));

  // ---- placement: just under the sticky header, and near the bottom of the screen ------------------------------------
  await go('#/general/thermodynamics');
  await wait(`document.querySelector(${q(term('gc-enthalpy-entropy'))})`, 'thermodynamics');
  await ev(`(()=>{const e=document.querySelector(${q(term('gc-enthalpy-entropy'))});const shell=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--shell-h'))||61;window.scrollBy(0,e.getBoundingClientRect().top-shell-6)})()`);
  await sleep(300);
  await ev(`document.querySelector(${q(term('gc-enthalpy-entropy'))}).click()`);
  await wait(`document.querySelector(${q(PANEL)})`, 'panel under header'); await sleep(300);
  let i = await info();
  check('a term just under the header: panel clears the header and stays on screen', inside(i) && i.top >= i.shell - 1, JSON.stringify(i));
  await shot('under-sticky-header-light', { top: false });
  await key('Escape');
  // A short window puts the term close to the bottom edge, with more room above it than below.
  await setViewport(cdp, 1280, 600, { scheme: 'light' });
  await sleep(400);
  await ev('window.scrollTo(0,0)');
  await sleep(300);
  await ev(`document.querySelector(${q(term('gc-enthalpy-entropy'))}).click()`);
  await wait(`document.querySelector(${q(PANEL)})`, 'panel near bottom'); await sleep(300);
  i = await info();
  const trig = await ev(`document.querySelector(${q(term('gc-enthalpy-entropy'))}).getBoundingClientRect().top`);
  check('a term near the bottom: the panel opens above it and stays on screen', inside(i) && i.bottom <= trig + 1 && trig > i.vh - 160, JSON.stringify({ ...i, trig }));
  await shot('near-bottom-light', { top: false });
  await key('Escape');
  await setViewport(cdp, 1280, 900, { scheme: 'light' });

  // ---- dark theme, desktop ------------------------------------------------------------------------------------
  await setViewport(cdp, 1280, 900, { scheme: 'dark' });
  await go('#/general/electrochemistry');
  await wait(`document.querySelector(${q(term('gc-gibbs'))})`, 'dark electrochemistry');
  await pointer(term('gc-gibbs'));
  await wait(`document.querySelector(${q(PANEL)})`, 'dark panel'); await sleep(400);
  const colours = await ev(`(()=>{const p=document.querySelector(${q(PANEL)});const c=getComputedStyle(p);const lum=(s)=>{const m=s.match(/\\d+(\\.\\d+)?/g).map(Number);return 0.2126*m[0]+0.7152*m[1]+0.0722*m[2]};return {bg:lum(c.backgroundColor),fg:lum(c.color)}})()`);
  check('dark theme: the panel text is lighter than its background', colours.fg > colours.bg + 80, JSON.stringify(colours));
  await shot('general-gibbs-dark', { top: false });
  await key('Escape');

  // ---- phones: a bottom sheet, touch activation --------------------------------------------------------------------
  for (const [width, scheme] of [[390, 'light'], [390, 'dark'], [360, 'light']]) {
    await setViewport(cdp, width, 800, { scheme, mobile: true });
    await go('#/physics/electric-fields');
    await wait(`document.querySelector(${q(term('ph-electric-field'))})`, `phone ${width}`, 60000);
    await tap(term('ph-electric-field'));
    await wait(`document.querySelector(${q(PANEL)})`, 'sheet'); await sleep(500);
    const m = await info();
    check(`${width}px ${scheme}: a touch tap opens the explanation as a bottom sheet`, m?.sheet && Math.abs(m.bottom - m.vh) < 1 && m.left <= 1 && m.right >= m.vw - 1, JSON.stringify(m));
    check(`${width}px ${scheme}: the sheet leaves room above it`, m.top >= m.shell, JSON.stringify(m));
    check(`${width}px ${scheme}: no sideways scroll`, (await overflow()) <= 0, await overflow());
    const buttons = await ev(`[...document.querySelectorAll(${q(PANEL + ' button')})].map(b=>Math.round(b.getBoundingClientRect().height))`);
    check(`${width}px ${scheme}: buttons are touch-sized`, buttons.length === 2 && buttons.every((h) => h >= 38), buttons.join());
    await shot(`phone-${width}-${scheme}`, { top: false });
    await tap('[data-testid=library-term-close]');
    check(`${width}px ${scheme}: Close dismisses it`, (await panelCount()) === 0);
  }
  await setViewport(cdp, 1280, 900, { scheme: 'light' });

  // ---- an unrelated page still has no stray panels or sideways scroll ----------------------------------------------
  await go('#/organic/properties'); await sleep(500);
  check('no panel is left open after leaving the tools', (await panelCount()) === 0);
});
