// Stage 29B-1E-2: the expanded Library vocabulary on the production build. Run `npm run build` first.
import { q, session, setViewport, sleep, waitFor } from './lib/interact.mjs';

const s = await session({ port: 4436, debugPort: 9596, outDir: 'stage29b-1e2' });
const { cdp, ev, check, note, pointer, exists, text, shot, type, go, open } = s;

const wait = (expression, what, ms = 30000) => waitFor(() => ev(expression), what, ms);
const results = () => ev(`[...document.querySelectorAll('[data-testid=library-result]')].map(a=>a.dataset.entryId)`);
const entryId = () => ev(`document.querySelector('[data-testid=library-entry]')?.dataset.entryId??''`);
const search = async (value) => { await type('[data-testid=library-search]', value); await sleep(250); };
const setCategory = (value) => ev(`(()=>{const e=document.querySelector('[data-testid=library-category]');Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(e,${q(value)});e.dispatchEvent(new Event('change',{bubbles:true}));return true})()`);
const visit = async (id) => { await go(`#/library/${id}`); await wait(`document.querySelector('[data-testid=library-entry]')?.dataset.entryId===${q(id)}`, `entry ${id}`); await sleep(500); };
const drawn = () => wait(`!!document.querySelector('[data-testid=library-structure] .mf-art svg')`, 'structure drawing', 60000);
const overflow = () => ev('document.documentElement.scrollWidth - innerWidth');
/** Time from typing to the next painted frame, in milliseconds. */
const typed = (value) => ev(`(async()=>{const e=document.querySelector('[data-testid=library-search]');const t=performance.now();Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,${q(value)});e.dispatchEvent(new Event('input',{bubbles:true}));await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,0)));return performance.now()-t})()`);

await s.run(async () => {
  await setViewport(cdp, 1440, 900, { scheme: 'light' });
  await open('?stage29b1e2#/library');
  await wait(`!!document.querySelector('[data-testid=library-result]')`, 'library list');
  const total = (await results()).length;
  check('lists the whole expanded registry', total >= 600 && (await text('[data-testid=library-count]')) === `${total} entries`, total);
  await shot('list-light');

  const times = [];
  for (const value of ['e', 'en', 'enz', '', 'potential', '', 'a', '']) times.push(await typed(value));
  check('typing stays responsive with the full list', Math.max(...times) < 500, times.map((t) => t.toFixed(0)).join(' '));
  note(`keystroke to frame, ms: ${times.map((t) => t.toFixed(0)).join(' ')}`);

  for (const [query, id] of [['torque', 'ph-torque'], ['SN2', 'org-sn2'], ['chair conformation', 'org-chair-conformation'], ['solubility product', 'gc-solubility-product'],
    ['linkage disequilibrium', 'bio-linkage-disequilibrium'], ['X chromosome inactivation', 'bio-x-inactivation'], ['ICR', 'bio-icr'], ['lysine', 'bc-aa-lysine'],
    ['alpha ketoglutarate', 'bc-alpha-ketoglutaric-acid'], ['α-ketoglutarate', 'bc-alpha-ketoglutaric-acid'], ['cAMP', 'bc-camp'], ['NAD+', 'bc-nad'], ['pKa', 'org-pka'], ['Km', 'bc-km'], ['Vmax', 'bc-vmax']]) {
    await search(query);
    check(`search "${query}"`, (await results())[0] === id, (await results()).slice(0, 3).join());
  }

  await search('resonance');
  await pointer('[data-testid=library-subject-physics]'); await sleep(250);
  check('subject filter separates the physics sense of resonance', (await results())[0] === 'ph-resonance' && !(await results()).includes('gc-resonance'), (await results()).slice(0, 4).join());
  await search('');
  await pointer('[data-testid=library-subject-biology]'); await setCategory('process'); await sleep(400);
  const processes = await results();
  check('subject and category combine', processes.length > 20 && processes.includes('bio-splicing') && !processes.includes('ph-torque'), processes.length);
  await shot('filtered-light');
  await pointer('[data-testid=library-subject-all]'); await setCategory('all'); await sleep(400);

  await setCategory('functionalGroup');
  await wait(`document.querySelectorAll('.lib-thumb svg').length>=17`, 'functional-group drawings', 60000);
  check('functional-group illustrations draw', true);
  await shot('functional-groups-light');
  await setCategory('all');

  await visit('bio-icr'); await shot('icr-light');
  await ev(`document.querySelector('[data-testid=library-related][href="#/library/bio-imprinting"]').click()`); await sleep(600);
  check('a related link opens the related entry', (await entryId()) === 'bio-imprinting');
  await ev('history.back()'); await sleep(700);
  check('Back returns to the previous entry', (await entryId()) === 'bio-icr');

  await visit('bc-aa-lysine'); await drawn(); await shot('lysine-light');
  check('an amino acid shows codes and a drawn structure', (await text('[data-testid=library-entry]')).includes('Lys'));
  await visit('org-phenol'); await drawn(); await shot('phenol-light');
  await visit('gc-arrhenius'); await shot('arrhenius-light');
  await pointer('.lib-sources summary'); await sleep(300);
  check('sources are one click away and name what they cover', (await text('.lib-sources')).includes('Equation:') && (await text('.lib-sources')).includes('CC BY-NC-SA'));
  await shot('sources-light');
  await visit('bio-pka');
  check('an unchecked entry says so', await exists('.lib-unsourced'));
  await visit('bc-noncompetitive-inhibition'); await shot('inhibition-light');

  for (const [id, tool, route] of [['ph-torque', null, null], ['bc-km', 'bcEnzymes', '#/biochemistry/enzymes'], ['org-wittig', 'reactions', null]]) {
    if (!tool) continue;
    await visit(id);
    await pointer(`[data-testid=library-tool][data-tool=${tool}]`); await sleep(1500);
    const hash = await ev('location.hash');
    check(`${id} links to ${tool}`, route ? hash === route : hash.startsWith('#/organic/') && !(await exists('[data-testid=library]')), hash);
  }

  await setViewport(cdp, 1440, 900, { scheme: 'dark' });
  await go('#/library'); await search(''); await shot('list-dark');
  await visit('ph-lorentz-force'); await shot('equation-dark');
  await visit('bc-spermidine'); await drawn(); await shot('spermidine-dark');
  for (const [name, width, height, scheme] of [['tablet', 820, 1180, 'light'], ['mobile', 390, 844, 'dark'], ['narrow', 360, 740, 'light']]) {
    await setViewport(cdp, width, height, { scheme });
    await go('#/library'); await sleep(600);
    check(`${name}: list has no sideways scroll`, (await overflow()) <= 0, await overflow());
    await shot(`list-${name}`);
    for (const id of ['bc-alpha-ketoglutaric-acid', 'bio-hardy-weinberg', 'ph-angular-momentum', 'org-chemical-shift']) {
      await visit(id);
      check(`${name}: ${id} has no sideways scroll`, (await overflow()) <= 0, await overflow());
    }
    await pointer('.lib-sources summary'); await sleep(300);
    check(`${name}: an open source list does not widen the page`, (await overflow()) <= 0, await overflow());
    await shot(`entry-${name}`);
  }
});
