// Stage 29B-2 baseline: populated Ranking page before the redesign. Run `npm run build` first.
import { q, session, setViewport, sleep, waitFor } from './lib/interact.mjs';
const outDir = process.env.OUT_DIR || 'stage29b2-before';
const s = await session({ port: 4451, debugPort: 9611, outDir });
const { cdp, ev, key, type, shot, open, editorReady, check, note } = s;
async function add(name) {
  const before = await ev(`document.querySelectorAll('.ranking-result-card').length`);
  await type('.molecule-name-input', name);
  await key('Enter');
  await waitFor(() => ev(`document.querySelectorAll('.ranking-result-card').length>${before}`), `added ${name}`, 90000);
  await sleep(500);
}
async function mode(cat, id) {
  await ev(`(()=>{const set=(sel,v)=>{const e=document.querySelector(sel);Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(e,v);e.dispatchEvent(new Event('change',{bubbles:true}))};set('[aria-label="Comparison category"]',${q(cat)});})()`);
  await sleep(300);
  await ev(`(()=>{const e=document.querySelector('[aria-label="Comparison mode"]');Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(e,${q(id)});e.dispatchEvent(new Event('change',{bubbles:true}))})()`);
  await sleep(500);
}
await s.run(async () => {
  await setViewport(cdp, 1440, 900, { scheme: 'light' });
  await open('?stage29b2#/organic/ranking');
  await waitFor(() => ev(`!!window.rankingKetcher && !!document.querySelector('.molecule-name-input') && !document.querySelector('.molecule-name-input').disabled`), 'ranking editor', 90000);
  for (const n of ['acetic acid', 'phenol', 'ethanol', 'ethylamine', 'benzoic acid']) await add(n);
  await mode('Acid/base & mechanisms', 'acidity');
  await shot('desktop-acidity');
  await ev('window.scrollTo(0,700)'); await shot('desktop-acidity-2', { top: false });
  await ev(`document.querySelector('.ranking-factors summary')?.click()`); await sleep(300);
  await shot('desktop-acidity-factors', { top: false });
  await mode('Stability', 'carbocationStability'.replace('carbocationStability','cationStability'));
  await shot('desktop-cation');
  await setViewport(cdp, 820, 1100, { scheme: 'light' }); await sleep(500); await shot('tablet-cation');
  await setViewport(cdp, 390, 844, { scheme: 'light' }); await sleep(500); await shot('mobile-cation');
  await ev('window.scrollTo(0,900)'); await shot('mobile-cation-2', { top: false });
  const overflow = await ev('document.documentElement.scrollWidth-innerWidth');
  note('mobile horizontal overflow px: ' + overflow);
  await setViewport(cdp, 1440, 900, { scheme: 'dark' }); await sleep(500); await shot('desktop-cation-dark');
});
