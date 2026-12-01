// Stage 29B-1D-1: Undo/Redo on the production build (Properties). Run `npm run build` first.
import fs from 'node:fs';
import path from 'node:path';
import { q, root, screenshot, setViewport, sleep, startBrowser, waitFor } from './lib/chrome.mjs';

const out = path.join(root, 'node_modules/.cache/stage29b-1d');
fs.mkdirSync(out, { recursive: true });
const { cdp, url, stop } = await startBrowser({ port: 4431, debugPort: 9591 });
const ev = (s) => cdp.evaluate(s);
const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${ok ? '' : ` | ${detail}`}`); };

const click = async (selector, settle = 300) => {
  const ok = await ev(`(()=>{const e=document.querySelector(${q(selector)});if(!e||e.disabled)return false;e.click();return true;})()`);
  if (!ok) throw new Error(`Cannot click ${selector}`);
  await sleep(settle);
};
const clickText = async (label, settle = 300) => {
  const ok = await ev(`(()=>{const e=[...document.querySelectorAll('button')].find(b=>b.innerText.trim()===${q(label)}&&!b.disabled&&b.getClientRects().length);if(!e)return false;e.click();return true;})()`);
  if (!ok) throw new Error(`Missing button ${label}`);
  await sleep(settle);
};
const setText = (value) => ev(`(()=>{const e=document.querySelector('.molecule-name-input');e.focus();Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,${q(value)});e.dispatchEvent(new Event('input',{bubbles:true}));e.form.requestSubmit();})()`);
const status = () => ev(`document.querySelector('[data-testid=pr-status]')?.textContent??''`);
const idle = () => waitFor(() => ev(`!!window.ketcher && !document.querySelector('.molecule-name-input')?.disabled && !/Analyzing/.test(document.querySelector('.button-row .primary-button')?.textContent??'')`), 'idle', 120000);
const analyzed = (what) => waitFor(async () => (await idle(), /Analysis complete/.test(await status())), `analysis ${what}`, 120000);
async function load(name) {
  await setText(name);
  await sleep(500);
  await analyzed(name);
  await sleep(700);
}
const smiles = () => ev('window.ketcher.getSmiles()');
const identity = async () => ((await ev(`document.querySelector('[data-testid=pr-identity]')?.innerText??''`)) || '').replace(/\s+/g, ' ').trim();
const form = () => ev(`document.querySelector('[data-testid=name-forms-current]')?.textContent??''`);
const state = () => ev(`(()=>{const b=(n)=>document.querySelector('[data-testid=history-'+n+']');const t=(n)=>b(n)?.disabled?null:b(n)?.title.replace(/ \\(.*\\)$/,'');return {undo:t('undo'),redo:t('redo')};})()`);
const warning = () => ev(`document.querySelector('.properties-workspace')?.innerText.match(/nothing to redo|could not be (undone|redone)/)?.[0]??''`);
async function step(direction, { analyzes = true } = {}) {
  await click(`[data-testid=history-${direction}]`, 900);
  if (analyzes) await analyzed(direction);
  else await idle();
  await sleep(700);
}
async function shot(file) {
  await ev('window.scrollTo(0,0)');
  await sleep(300);
  await screenshot(cdp, path.join(out, `${file}.png`), { fullPage: false });
}

try {
  await setViewport(cdp, 1440, 900, { scheme: 'light' });
  await cdp.send('Page.navigate', { url: `${url}?stage29b1d#/organic/properties` });
  await waitFor(() => ev(`!!window.ketcher && !document.querySelector('.molecule-name-input')?.disabled`), 'editor', 90000);
  let s = await state();
  check('fresh page: nothing to undo or redo', s.undo === null && s.redo === null, JSON.stringify(s));

  // name load, replacement, undo and redo with stereochemistry and recalculated results
  await load('glucose');
  const glucose = await smiles(), glucoseId = await identity(), glucoseForm = await form();
  check('glucose loads a stereodefined form', /@/.test(glucose) && /glucopyranose/i.test(glucoseForm), `${glucose} ${glucoseForm}`);
  await load('L-leucine');
  const leucine = await smiles(), leucineId = await identity();
  s = await state();
  check('one entry per load', s.undo === 'Undo molecule load' && s.redo === null, JSON.stringify(s));
  await step('undo');
  check('undo restores the stereostructure', (await smiles()) === glucose, await smiles());
  check('undo recalculates identity for the restored molecule', (await identity()) === glucoseId, (await identity()).slice(0, 160));
  check('undo restores the form selection', (await form()) === glucoseForm, await form());
  check('status says what happened', (await status()).length > 0);
  await shot('undo-glucose');
  await step('redo');
  check('redo restores L-leucine and its results', (await smiles()) === leucine && (await identity()) === leucineId, await smiles());
  await step('undo');

  // form switching
  await click('[data-testid=name-forms-toggle]');
  const alpha = await ev(`(()=>{const b=[...document.querySelectorAll('[data-testid=name-variant-choices] button')].find(b=>!b.disabled&&/α|alpha/i.test(b.innerText));if(!b)return null;b.click();return b.innerText.split('\\n')[0].trim();})()`);
  check('an alpha form is offered', Boolean(alpha), String(alpha));
  await sleep(900); await analyzed('alpha'); await sleep(700);
  const alphaSmiles = await smiles();
  s = await state();
  check('form switch is one entry and drops redo', alphaSmiles !== glucose && s.undo === 'Undo form change' && s.redo === null, JSON.stringify(s));
  await step('undo');
  check('undo returns the previous anomer and chooser', (await smiles()) === glucose && (await form()) === glucoseForm, `${await smiles()} ${await form()}`);
  await step('redo');
  check('redo returns the chosen anomer', (await smiles()) === alphaSmiles && (await form()) === alpha, `${await smiles()} ${await form()}`);

  // failed and unchanged operations
  s = await state();
  await setText('notarealmoleculename');
  await waitFor(() => ev(`!!document.querySelector('.molecule-name-message.error')`), 'name error', 60000);
  check('a failed load creates no entry', JSON.stringify(await state()) === JSON.stringify(s), JSON.stringify(await state()));
  await load('benzene');
  await load('benzene');
  await step('undo');
  check('reloading the same molecule created no second entry', (await smiles()) === alphaSmiles, await smiles());

  // redo invalidation by a PocketChem operation and by a canvas edit
  await load('ethanol');
  s = await state();
  check('a new operation after undo drops redo', s.redo === null, JSON.stringify(s));
  await step('undo');
  await ev(`window.ketcher.setMolecule('CCCCN')`); // stands in for drawing on the canvas
  await sleep(2500);
  const edited = await smiles();
  s = await state();
  if (s.redo !== null) await click('[data-testid=history-redo]', 900);
  s = await state();
  check('an edit on the canvas drops redo and survives', s.redo === null && (await smiles()) === edited, `${await smiles()} ${JSON.stringify(s)} ${await warning()}`);
  check('Ketcher keeps its own undo control', await ev(`!!document.querySelector('.ketcher-shell [data-testid="undo"]')`));

  // charges and isotopes
  await load('smiles:[2H]C([2H])([2H])[13C](=O)[O-]');
  const isotopic = await smiles();
  await load('acetic acid');
  const aceticId = await identity();
  await load('ethanol');
  await step('undo');
  check('acid/base results follow the restored molecule', (await identity()) === aceticId, await identity());
  await step('undo');
  check('charge and isotopes are restored', (await smiles()) === isotopic && /13C/.test(isotopic) && /-/.test(isotopic), `${await smiles()} vs ${isotopic}`);

  // clear
  await load('L-leucine');
  await clickText('Clear Analysis', 1500);
  await waitFor(() => ev(`!!window.ketcher && !document.querySelector('.molecule-name-input')?.disabled`), 'cleared editor', 60000);
  await sleep(1500);
  s = await state();
  check('clear is one entry', s.undo === 'Undo clear', JSON.stringify(s));
  await step('undo');
  check('undo after clear restores drawing and results', (await smiles()) === leucine && (await identity()) === leucineId, await smiles());
  await step('redo', { analyzes: false });
  check('redo clears again', (await smiles()) === '' && (await identity()) === '', `${await smiles()} ${await identity()}`);
  await step('undo');
  check('and undo brings it back again', (await smiles()) === leucine, await smiles());

  // aromaticity counterpart
  await load('smiles:C1=CCC=C1');
  const diene = await smiles();
  await clickText('Aromaticity', 600);
  await clickText('Find aromatic counterpart', 900);
  await waitFor(() => ev(`!!document.querySelector('[data-testid=pr-counterpart-preview]')`), 'counterpart preview', 60000);
  await clickText('Apply to editor', 900);
  await analyzed('counterpart'); await sleep(900);
  const anion = await smiles();
  s = await state();
  check('applying a counterpart is one entry', anion !== diene && /-/.test(anion) && s.undo === 'Undo counterpart change', `${anion} ${JSON.stringify(s)}`);
  await step('undo');
  check('undo returns the original ring', (await smiles()) === diene, await smiles());
  await step('redo');
  check('redo reapplies the charged counterpart', (await smiles()) === anion, await smiles());
  await shot('counterpart-redo');

  // transfer from another workspace, with cancel and replace
  await load('L-alanine');
  const alanine = await smiles(), alanineId = await identity();
  await click('[data-testid=pr-identity] [data-testid=mf-send]', 600);
  await click('[data-testid=mf-send-acidBase]', 3500);
  await waitFor(() => ev(`!!window.rankingKetcher && !!document.querySelector('[data-testid=incoming-molecule-note]')`), 'ranking receives', 60000);
  await clickText('Add to comparison', 1000);
  await waitFor(() => ev(`!!document.querySelector('.ranking-result-structure [data-testid=mf-send]')`), 'ranking figure', 90000);
  check('other workspaces show no Properties history controls', !(await ev(`!!document.querySelector('[data-testid=history-undo]')`)));
  await ev(`location.hash='#/organic/properties'`);
  await idle(); await sleep(2000);
  s = await state();
  check('history survives leaving Properties', s.undo === 'Undo molecule load', JSON.stringify(s));
  await load('benzene');
  const benzene = await smiles();
  const sendAlanineBack = async () => {
    await ev(`location.hash='#/organic/ranking'`);
    await waitFor(() => ev(`!!document.querySelector('.ranking-result-structure [data-testid=mf-send]')`), 'ranking figure', 60000);
    await sleep(800);
    await click('.ranking-result-structure [data-testid=mf-send]', 600);
    await click('[data-testid=mf-send-analysis]', 2500);
    await waitFor(() => ev(`!!document.querySelector('[data-testid=incoming-molecule-confirm]')`), 'confirmation', 60000);
    await sleep(2000);
  };
  await sendAlanineBack();
  const beforeTransfer = await state();
  await click('[data-testid=incoming-molecule-cancel]', 800);
  check('a cancelled transfer creates no entry', JSON.stringify(await state()) === JSON.stringify(beforeTransfer) && (await smiles()) === benzene, JSON.stringify(await state()));
  await sendAlanineBack();
  await click('[data-testid=incoming-molecule-replace]', 2500);
  s = await state();
  const received = await smiles();
  check('a received molecule is one entry', received !== benzene && s.undo === 'Undo transfer', `${received} ${JSON.stringify(s)}`);
  await step('undo');
  check('undo after transfer restores the previous molecule', (await smiles()) === benzene, await smiles());
  await step('redo', { analyzes: false });
  check('redo restores the received molecule', (await smiles()) === received, `${await smiles()} (sent ${alanine}; ${alanineId.slice(0, 40)})`);

  // narrow layout
  await load('D-glucose');
  await load('cholesterol');
  await step('undo');
  await shot('desktop-controls');
  await setViewport(cdp, 390, 844, { scheme: 'dark' });
  await sleep(1200);
  check('no horizontal overflow at 390px', await ev('document.documentElement.scrollWidth<=innerWidth'));
  check('both controls visible at 390px', await ev(`['undo','redo'].every(n=>{const r=document.querySelector('[data-testid=history-'+n+']').getBoundingClientRect();return r.width>0&&r.right<=innerWidth&&r.height>=30;})`));
  await shot('narrow-controls');

  check('no uncaught page errors', cdp.errors.length === 0, cdp.errors.slice(0, 3).join(' | '));
} catch (error) {
  check('script completed', false, error.message);
  await shot('failure').catch(() => {});
} finally {
  const passed = results.filter((r) => r.ok).length;
  console.log(`\n${passed}/${results.length} passed. Screenshots: ${out}`);
  stop();
  process.exit(passed === results.length ? 0 : 1);
}
