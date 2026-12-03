// Stage 29B-3 baseline: populated Spectroscopy page. Run `npm run build` first. OUT_DIR selects the output folder.
import { session, setViewport, sleep, waitFor } from './lib/interact.mjs';
const outDir = process.env.OUT_DIR || 'stage29b3-before';
const s = await session({ port: 4461, debugPort: 9621, outDir });
const { cdp, ev, key, type, shot, open, check, note, button } = s;
await s.run(async () => {
  await setViewport(cdp, 1440, 900, { scheme: 'light' });
  await open('#/organic/spectroscopy');
  await waitFor(() => ev(`!!window.spectroscopyKetcher && !!document.querySelector('.molecule-name-input') && !document.querySelector('.molecule-name-input').disabled`), 'editor', 90000);
  await type('.molecule-name-input', 'ethyl acetate');
  await key('Enter');
  await waitFor(() => ev(`/complete/.test(document.querySelector('.spectroscopy-summary')?.innerText||'')`), 'prediction', 90000);
  await sleep(600);
  await shot('desktop-proton');
  await ev('window.scrollTo(0,650)'); await shot('desktop-proton-2', { top: false });
  for (const [label, name] of [['¹³C NMR', 'carbon'], ['IR', 'ir'], ['Mass', 'mass']]) {
    await ev(`(()=>{const t=[...document.querySelectorAll('.spectroscopy-tab')].find(e=>e.innerText.includes(${JSON.stringify(label)}));t&&t.click()})()`);
    await sleep(600);
    await ev('window.scrollTo(0,420)'); await shot('desktop-' + name, { top: false });
  }
  await setViewport(cdp, 820, 1100, { scheme: 'light' }); await sleep(500); await ev('window.scrollTo(0,500)'); await shot('tablet-mass', { top: false });
  await setViewport(cdp, 390, 844, { scheme: 'light' }); await sleep(500); await ev('window.scrollTo(0,600)'); await shot('mobile-mass', { top: false });
  note('mobile overflow px: ' + await ev('document.documentElement.scrollWidth-innerWidth'));
  await setViewport(cdp, 1440, 900, { scheme: 'dark' }); await sleep(500); await ev('window.scrollTo(0,420)'); await shot('desktop-mass-dark', { top: false });
});
