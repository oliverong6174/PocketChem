// Stage 29B-1D-1A: displayed stereocentres, name-field sync with Undo/Redo, and the history paths not
// covered by stage29b1d (identity-panel variant, opened saved analysis, Add, touch). Run `npm run build` first,
// or `npm run build:personal` and PERSONAL=1 to check the experimental pKa that only that build carries.
import fs from 'node:fs';
import path from 'node:path';
import { q, root, screenshot, setViewport, sleep, startBrowser, waitFor } from './lib/chrome.mjs';

const out = path.join(root, 'node_modules/.cache/stage29b-1d1a');
fs.mkdirSync(out, { recursive: true });
const { cdp, url, stop } = await startBrowser({ port: 4432, debugPort: 9592 });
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
const type = (value, selector = '.molecule-name-input') => ev(`(()=>{const e=document.querySelector(${q(selector)});e.focus();Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,${q(value)});e.dispatchEvent(new Event('input',{bubbles:true}));})()`);
const field = () => ev(`document.querySelector('.molecule-name-input').value`);
const status = () => ev(`document.querySelector('[data-testid=pr-status]')?.textContent??''`);
const idle = () => waitFor(() => ev(`!!window.ketcher && !document.querySelector('.molecule-name-input')?.disabled && !/Analyzing/.test(document.querySelector('.button-row .primary-button')?.textContent??'')`), 'idle', 120000);
const analyzed = (what) => waitFor(async () => (await idle(), /Analysis complete/.test(await status())), `analysis ${what}`, 120000);
async function load(name) {
  await type(name);
  await ev(`document.querySelector('.molecule-name-input').form.requestSubmit()`);
  await sleep(700);
  await waitFor(() => ev(`!!document.querySelector('.molecule-name-message.success,.molecule-name-message.error')`), `load ${name}`, 60000);
  await analyzed(name);
  await sleep(700);
}
const smiles = () => ev('window.ketcher.getSmiles()');
const heading = () => ev(`document.querySelector('[data-testid=pr-identity] .pr-name')?.textContent??''`);
/** The displayed Stereocenters tile and sentence. */
const stereo = () => ev(`(()=>{const tile=[...document.querySelectorAll('[data-testid=pr-tile]')].find(t=>/^Stereocenters/i.test(t.innerText));const line=[...document.querySelectorAll('.pr-line,.pr-none')].find(p=>/stereocenter/i.test(p.textContent));return {tile:tile?.querySelector('.pr-tile-value')?.textContent??null,line:line?.textContent??''};})()`);
const descriptors = (line) => [...line.matchAll(/atom \d+: ([RS])/g)].map((m) => m[1]).sort().join('');
const undoState = () => ev(`(()=>{const b=(n)=>document.querySelector('[data-testid=history-'+n+']');const t=(n)=>b(n)?.disabled?null:b(n)?.title.replace(/ \\(.*\\)$/,'');return {undo:t('undo'),redo:t('redo')};})()`);
async function step(direction) {
  await click(`[data-testid=history-${direction}]`, 900);
  await analyzed(direction);
  await sleep(700);
}
async function shot(file, selector = '[data-testid=pr-identity]') {
  await ev(`window.scrollTo(0,0);document.querySelector('.app')?.scrollTo(0,0)`);
  await sleep(300);
  await screenshot(cdp, path.join(out, `${file}.png`), { fullPage: false });
  await ev(`document.querySelector(${q(selector)})?.scrollIntoView({block:'start'})`);
  await sleep(400);
  await screenshot(cdp, path.join(out, `${file}-results.png`), { fullPage: false });
}

try {
  await setViewport(cdp, 1440, 900, { scheme: 'light' });
  await cdp.send('Page.navigate', { url: `${url}?stage29b1d1a#/organic/properties` });
  await waitFor(() => ev(`!!window.ketcher && !document.querySelector('.molecule-name-input')?.disabled`), 'editor', 90000);

  // 1. displayed stereocentres (expected descriptors from the literature, as a sorted multiset)
  const cases = [
    ['glycine', 'glycine', ''], ['L-alanine', 'L-alanine', 'S'], ['L-leucine', 'L-leucine', 'S'], ['D-leucine', 'D-leucine', 'R'],
    ['L-cysteine', 'L-cysteine', 'R'], ['L-threonine', 'L-threonine', 'RS'], ['L-isoleucine', 'L-isoleucine', 'SS'],
    ['open-chain D-glucose', 'smiles:O=C[C@H](O)[C@@H](O)[C@H](O)[C@H](O)CO', 'RRRS'],
    ['alpha-D-glucopyranose', 'alpha-D-glucopyranose', 'RRSSS'], ['beta-D-glucopyranose', 'beta-D-glucopyranose', 'RRRSS'],
    ['benzene', 'benzene', ''],
  ];
  for (const [label, input, expected] of cases) {
    await load(input);
    const shown = await stereo();
    check(`${label}: displayed ${expected || 'no'} stereocentre(s)`, descriptors(shown.line) === expected && shown.tile === String(expected.length) && (expected !== '' || /No stereocenter/.test(shown.line)), `${JSON.stringify(shown)} ${await smiles()}`);
    if (label === 'L-leucine') {
      const drawn = await ev('window.ketcher.getKet()');
      check('L-leucine drawing keeps a wedge and an S heading', /"stereo":(1|6)/.test(drawn.replace(/\s/g, '')) && /\(2?S\)|L-/i.test(await heading()), await heading());
      await shot('l-leucine');
    }
    if (label === 'beta-D-glucopyranose') await shot('beta-glucopyranose');
  }
  await load('smiles:CC(C)CC(N)C(=O)O');
  let shown = await stereo();
  check('unspecified leucine: potential centre, no descriptor', shown.tile === '0 + 1 unspecified' && descriptors(shown.line) === '', JSON.stringify(shown));
  await shot('unspecified');

  // racemic and relative drawings (loaded straight into the editor, then analyzed)
  const draw = async (text, what) => {
    await ev(`window.ketcher.setMolecule(${q(text)})`);
    await sleep(2500);
    await clickText('Analyze Molecule', 900);
    await analyzed(what);
    await sleep(900);
  };
  const note = () => ev(`document.querySelector('[data-testid=pr-stereo-status]')?.textContent??''`);
  const absolute = /\((\d*[RS])(,\d*[RSEZ])*\)-|\b[LD]-/;
  // Stage 29B-1D-1B: the drawing keeps the connectivity of the name just imported, so that name must not carry over.
  await load('L-leucine');
  check('absolute heading and no stereo-group note', /L-|\(2?S\)/.test(await heading()) && (await note()) === '', `${await heading()} | ${await note()}`);
  for (const [group, word, prefix] of [['&1', 'racemic', 'rac-'], ['o1', 'relative', 'rel-']]) {
    await draw(`CC(C)C[C@H](N)C(O)=O |${group}:4|`, word);
    shown = await stereo();
    check(`${word} drawing is labelled ${word}`, new RegExp(`as drawn \\(${word}\\)`).test(shown.line), `${JSON.stringify(shown)} ${(await ev('window.ketcher.getKet()')).match(/stereoLabel[^,}]*/g)}`);
    const title = await heading();
    check(`${word} heading: ${prefix}name, no absolute designation, with a note`, title.startsWith(prefix) && !absolute.test(title) && new RegExp(word, 'i').test(await note()), `${title} | ${await note()}`);
    await shot(word);
    await draw(`C[C@@H](O)[C@H](N)C(O)=O |${group}:1,3|`, `${word} threonine`);
    check(`${word} two-centre heading keeps the relative descriptors`, new RegExp(`^${prefix}\\(2[RS],3[RS]\\)-`).test(await heading()), await heading());
  }
  await draw('C[C@@H](O)[C@H](N)C(O)=O |&1:3|', 'mixed');
  check('mixed groups: heading without R/S, with a note', !absolute.test(await heading()) && /Mixed or unsupported/.test(await note()), `${await heading()} | ${await note()}`);
  await shot('mixed');
  await draw('C[C@@H](O)[C@H](N)C(O)=O', 'absolute again');
  check('absolute drawing is headed with R/S again', /\(2[RS],3[RS]\)-/.test(await heading()) && (await note()) === '', `${await heading()} | ${await note()}`);

  // long chain: more than 99 atoms in the V2000 block
  await load(`smiles:N${'[C@@H](C)C(=O)N'.repeat(19)}[C@@H](C)C(=O)O`);
  shown = await stereo();
  check('alanine 20-mer shows all 20 stereocentres', shown.tile === '20' && descriptors(shown.line) === 'S'.repeat(20), JSON.stringify(shown).slice(0, 200));

  // 2. name field follows Undo/Redo
  await load('glucose');
  const glucose = await smiles(), glucoseName = await heading();
  await load('L-leucine');
  const leucine = await smiles(), leucineName = await heading();
  await step('undo');
  check('undo restores the searched alias with its drawing and identity', (await field()) === 'glucose' && (await smiles()) === glucose && (await heading()) === glucoseName, `${await field()} ${await heading()}`);
  await shot('undo-glucose');
  await step('redo');
  check('redo restores the later alias', (await field()) === 'L-leucine' && (await smiles()) === leucine && (await heading()) === leucineName, `${await field()} ${await heading()}`);
  await shot('redo-leucine');
  await type('choles');
  await step('undo');
  check('unsubmitted text survives undo', (await field()) === 'choles' && (await smiles()) === glucose, await field());
  await type('');

  // form switch keeps the original alias; stereochemistry recalculated
  await load('benzene');
  await load('glucose');
  const base = await smiles(), baseStereo = descriptors((await stereo()).line);
  await click('[data-testid=name-forms-toggle]');
  await ev(`[...document.querySelectorAll('[data-testid=name-variant-choices] button')].find(b=>!b.disabled&&/α|alpha/i.test(b.innerText))?.click()`);
  await sleep(900); await analyzed('alpha'); await sleep(700);
  const alpha = await smiles(), alphaStereo = descriptors((await stereo()).line);
  check('switching anomer changes the displayed descriptors', alpha !== base && alphaStereo !== baseStereo && alphaStereo.length === 5, `${baseStereo} ${alphaStereo}`);
  await step('undo');
  check('undo of a form switch restores drawing, descriptors and alias', (await smiles()) === base && descriptors((await stereo()).line) === baseStereo && (await field()) === 'glucose', `${await field()} ${descriptors((await stereo()).line)}`);
  await step('redo');
  check('redo of a form switch keeps the alias', (await smiles()) === alpha && (await field()) === 'glucose', await field());

  // 3a. identity-panel variant
  await load('norvaline');
  const generic = await smiles(), genericName = await heading();
  const hasButtons = await waitFor(() => ev(`!!document.querySelector('[data-testid=pr-identity] .pr-generic button')`), 'isomer buttons', 20000).then(() => true, () => false);
  if (!hasButtons) check('norvaline offers specific isomers', false, await ev(`document.querySelector('[data-testid=pr-identity]')?.innerText`));
  else {
    await ev(`document.querySelector('[data-testid=pr-identity] .pr-generic button').click()`);
    await sleep(900); await analyzed('variant'); await sleep(900);
    const specific = await smiles(), specificName = await heading(), specificStereo = (await stereo()).line;
    check('identity-panel variant is one entry with a defined centre', specific !== generic && /@/.test(specific) && /atom \d+: [RS]/.test(specificStereo) && (await undoState()).undo === 'Undo form change', `${specific} ${specificStereo}`);
    await step('undo');
    check('undo of a panel variant restores the unspecified molecule', (await smiles()) === generic && (await heading()) === genericName && (await field()) === 'norvaline' && /unspecified/.test((await stereo()).line), `${await smiles()} ${await field()}`);
    await step('redo');
    check('redo of a panel variant restores it without a mismatched name field', (await smiles()) === specific && (await heading()) === specificName && (await field()) === '', `${await smiles()} "${await field()}"`);
  }

  // 3b. saved analysis
  await load('L-threonine');
  const threonine = await smiles(), threonineName = await heading();
  await clickText('Save Analysis', 600);
  await ev(`document.querySelector('.synthesis-save-form button[type=submit]').click()`);
  await sleep(2000);
  await load('D-leucine');
  const dLeucine = await smiles();
  await ev(`location.hash='#/organic/saved'`);
  await waitFor(() => ev(`[...document.querySelectorAll('.saved-item-actions button')].some(b=>b.innerText.trim()==='Open'&&!b.disabled)`), 'saved list', 30000);
  await clickText('Open', 2500);
  await ev(`(()=>{const d=document.querySelector('[role=alertdialog]');[...(d?.querySelectorAll('button')??[])].find(b=>/^(replace|open without|discard)/i.test(b.innerText.trim()))?.click();})()`);
  await waitFor(async () => /Opened saved analysis/.test(await status()), 'opened', 60000);
  await sleep(1500);
  check('opening a saved analysis shows its molecule and stereochemistry', (await smiles()) === threonine && descriptors((await stereo()).line) === 'RS' && (await undoState()).undo === 'Undo opened analysis', `${await smiles()} ${JSON.stringify(await undoState())}`);
  await step('undo');
  check('undo of an opened analysis restores the previous molecule', (await smiles()) === dLeucine && descriptors((await stereo()).line) === 'R', await smiles());
  await step('redo');
  check('redo reopens it with recalculated results', (await smiles()) === threonine && (await heading()) === threonineName && descriptors((await stereo()).line) === 'RS', `${await smiles()} ${await heading()}`);

  // 3c. Add: Properties is a single-molecule drawer
  check('Properties offers no Add button', !(await ev(`[...document.querySelectorAll('.molecule-name-input-row button')].some(b=>b.innerText.trim()==='Add')`)));

  // experimental pKa follows the restored molecule
  await load('acetic acid');
  await load('ethanol');
  await step('undo');
  await clickText('Acid/Base', 900);
  const acidBase = await ev(`document.querySelector('[data-testid=pr-acid-base]')?.innerText??''`);
  if (process.env.PERSONAL) check('experimental pKa is shown again after undo', /Experimental pKa\s*4\.7/.test(acidBase), acidBase.replace(/\s+/g, ' ').slice(0, 200));
  else check('default build after undo: estimate only, no experimental claim', /Estimated pKa/.test(acidBase) && !/Experimental pKa/.test(acidBase), acidBase.replace(/\s+/g, ' ').slice(0, 200));
  await clickText('Summary', 600);

  // native Ketcher history: a real atom placed on the canvas, removed by Ketcher's own Undo
  await load('benzene');
  const beforeEdit = await smiles();
  await ev(`document.querySelector('.ketcher-shell').scrollIntoView({block:'center'})`);
  await sleep(800);
  await click('.ketcher-shell [data-testid="N-button"]', 500);
  const point = await ev(`(()=>{const r=document.querySelector('.ketcher-shell [data-testid="canvas"]').getBoundingClientRect();return {x:r.x+80,y:r.y+80};})()`);
  for (const kind of ['mouseMoved', 'mousePressed', 'mouseReleased']) await cdp.send('Input.dispatchMouseEvent', { type: kind, ...point, button: kind === 'mouseMoved' ? 'none' : 'left', clickCount: 1 });
  await sleep(2000);
  const drawn = await smiles();
  // Ketcher keeps a hidden second toolbar, so take the button that is actually drawn.
  await ev(`[...document.querySelectorAll('.ketcher-shell [data-testid="undo"]')].find(e=>e.getBoundingClientRect().width>0).click()`);
  await sleep(2000);
  check('Ketcher native undo still works', drawn !== beforeEdit && (await smiles()) === beforeEdit, `${beforeEdit} -> ${drawn} -> ${await smiles()}`);

  // touch
  await setViewport(cdp, 390, 844, { scheme: 'light' });
  await sleep(1500);
  await load('L-alanine');
  const alanine = await smiles();
  await load('D-leucine');
  const tap = async (selector) => {
    await ev(`document.querySelector(${q(selector)}).scrollIntoView({block:'center'})`);
    await sleep(500);
    const p = await ev(`(()=>{const r=document.querySelector(${q(selector)}).getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [p] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await sleep(900);
    await analyzed('tap');
    await sleep(900);
  };
  await tap('[data-testid=history-undo]');
  check('touch Undo restores drawing and alias', (await smiles()) === alanine && (await field()) === 'L-alanine', `${await smiles()} ${await field()}`);
  await shot('touch-undo', '[data-testid=history-undo]');
  await tap('[data-testid=history-redo]');
  check('touch Redo restores drawing and alias', (await field()) === 'D-leucine' && descriptors((await stereo()).line) === 'R', `${await field()}`);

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
