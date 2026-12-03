// Stage 29B-3: Spectroscopy humanization on the production build. Run `npm run build` first.
import { q, session, setViewport, sleep, waitFor } from './lib/interact.mjs';

const s = await session({ port: 4462, debugPort: 9622, outDir: process.env.OUT_DIR || 'stage29b3' });
const { cdp, ev, check, note, key, type, pointer, shot, open, exists } = s;
const wait = (expression, what, ms = 60000) => waitFor(() => ev(`Boolean(${expression})`), what, ms);
const text = (sel) => ev(`document.querySelector(${q(sel)})?.innerText||''`);
const tab = async (label) => { await ev(`(()=>{const t=[...document.querySelectorAll('.spectroscopy-tab')].find(e=>e.innerText.includes(${JSON.stringify(label)}));t&&t.click()})()`); await sleep(500); };
const selectedRows = () => ev(`document.querySelectorAll('.spectroscopy-panel tr.selected, .spectroscopy-panel tr[aria-selected=true], .spectroscopy-panel tr.annotation-row-selected').length`);
const overflow = () => ev('document.documentElement.scrollWidth-innerWidth');

await s.run(async () => {
  await setViewport(cdp, 1440, 900, { scheme: 'light' });
  await open('?stage29b3#/organic/spectroscopy');
  await waitFor(() => ev(`!!window.spectroscopyKetcher && !!document.querySelector('.molecule-name-input') && !document.querySelector('.molecule-name-input').disabled`), 'editor', 90000);
  await type('.molecule-name-input', 'toluene');
  await key('Enter');
  await waitFor(() => ev(`/complete/.test(document.querySelector('.spectroscopy-summary')?.innerText||'')`), 'prediction', 90000);
  await sleep(600);

  // IR: aromatic bands and presentation
  await tab('IR');
  const irTable = await text('.spectroscopy-panel table');
  check('IR lists the aromatic C–H stretch for toluene', /Aromatic sp² C–H stretch/.test(irTable));
  check('IR lists aromatic out-of-plane bends for toluene', /Aromatic C–H out-of-plane/.test(irTable));
  check('IR axes carry units', /Wavenumber \(cm⁻¹\)/.test(await ev(`document.querySelector('.spectrum-plot')?.textContent||''`)) && /Transmittance \(%\)/.test(await ev(`document.querySelector('.spectrum-plot')?.textContent||''`)));
  check('plot caption says the curve is simulated', /Simulated transmittance/.test(await text('.spectroscopy-plot-caption')));
  check('one-line predicted-not-measured note', /Predicted, not measured/.test(await text('[data-testid=spectroscopy-estimate-note]')));
  check('method details are collapsed until asked', await ev(`!document.querySelector('.spectroscopy-method').open`));
  await shot('desktop-ir');

  // Keyboard stepping on the plot
  await ev(`document.querySelector('.spectrum-plot-shell').focus()`);
  await key('ArrowRight'); await sleep(300);
  const first = await text('#spectroscopy-selected-assignment h3');
  await key('ArrowRight'); await sleep(300);
  const second = await text('#spectroscopy-selected-assignment h3');
  check('ArrowRight selects a band, then moves to the next', first.length > 0 && second.length > 0 && first !== second, `${first} → ${second}`);
  await key('ArrowLeft'); await sleep(300);
  check('ArrowLeft returns to the previous band', (await text('#spectroscopy-selected-assignment h3')) === first);
  check('selected band is marked in the table', (await selectedRows()) >= 1);
  await ev("document.querySelector('.spectrum-plot-shell').scrollIntoView({block:'start'})"); await ev('window.scrollBy(0,-70)'); await shot('desktop-ir-selected', { top: false });

  // Mass
  await tab('Mass');
  check('mass axes carry units', /Relative abundance \(%\)/.test(await ev(`document.querySelector('.spectrum-plot')?.textContent||''`)));
  const mzCells = await ev(`[...document.querySelectorAll('.spectroscopy-panel tbody tr td:first-child')].map(e=>e.innerText.trim())`);
  check('mass peaks are whole m/z', mzCells.every((v) => /^\d+$/.test(v)), JSON.stringify(mzCells));
  await ev(`document.querySelector('.spectroscopy-method summary').click()`);
  await shot('desktop-mass');

  // Library term with state preserved
  const termSel = '.spectroscopy-method button.lib-term';
  const termId = await ev(`document.querySelector(${q(termSel)})?.dataset.libraryTerm||''`);
  check('method details contain a contextual Library term', termId.length > 0, termId);
  await ev(`document.querySelector(${q(termSel)}).scrollIntoView({block:'center'})`); await sleep(300); await pointer(termSel);
  await wait(`document.querySelector('[data-testid=library-term-panel]')`, 'term panel');
  await pointer('[data-testid=library-term-open]');
  await wait(`document.querySelector('[data-testid=library-entry]')`, 'library entry');
  await pointer('[data-testid=library-back]');
  await wait(`!document.querySelector('[data-testid=library-entry]')`, 'back on Spectroscopy');
  await sleep(800);
  check('mass tab and result survive Library navigation', /Mass/.test(await text('.spectroscopy-tab.active')) && /Predicted/.test(await text('.spectroscopy-panel-heading')), await text('.spectroscopy-tab.active'));
  check('compound still toluene-derived', /C7H8/.test(await text('.spectroscopy-summary')) || /toluene/i.test(await text('.spectroscopy-summary')), await text('.spectroscopy-summary'));

  // NMR tabs
  await tab('¹H');
  check('NMR axis is δ (ppm)', /δ \(ppm\)/.test(await ev(`document.querySelector('.spectrum-plot')?.textContent||''`)));
  await ev(`document.querySelector('.spectrum-plot-shell').focus()`);
  await key('ArrowLeft'); await sleep(300);
  check('arrow key selects an NMR signal', (await text('#spectroscopy-selected-assignment h3')).length > 0);
  await shot('desktop-proton');
  await tab('¹³C'); await shot('desktop-carbon');

  // Responsive and themes
  for (const [name, w, h, scheme] of [['tablet', 820, 1100, 'light'], ['mobile', 390, 844, 'light'], ['mobile-dark', 390, 844, 'dark'], ['desktop-dark', 1440, 900, 'dark']]) {
    await setViewport(cdp, w, h, { scheme }); await sleep(500);
    await tab('IR');
    check(`${name}: no horizontal overflow`, (await overflow()) <= 1, String(await overflow()));
    await ev("document.querySelector('.spectrum-plot-shell').scrollIntoView({block:'start'})"); await ev('window.scrollBy(0,-70)'); await shot(`${name}-ir`, { top: false });
  }
  note('done');
});
