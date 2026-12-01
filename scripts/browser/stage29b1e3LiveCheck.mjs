// Stage 29B-1E-3: visual reference collections on the production build. Run `npm run build` first.
import { q, session, setViewport, sleep, waitFor } from './lib/interact.mjs';

const s = await session({ port: 4437, debugPort: 9597, outDir: 'stage29b-1e3' });
const { cdp, ev, check, note, pointer, exists, text, shot, type, go, open } = s;

const wait = (expression, what, ms = 45000) => waitFor(() => ev(`Boolean(${expression})`), what, ms);
const overflow = () => ev('document.documentElement.scrollWidth - innerWidth');
const count = (selector) => ev(`document.querySelectorAll(${q(selector)}).length`);
/** Scrolls the page in steps so that every lazy tile is reached, then waits for the RDKit drawings. */
async function drawAll() {
  await ev(`(async()=>{for(let y=0;y<document.documentElement.scrollHeight;y+=500){window.scrollTo(0,y);await new Promise(r=>setTimeout(r,90))}window.scrollTo(0,0)})()`);
  await wait(`[...document.querySelectorAll('.v-near')].every(e=>e.dataset.drawn==='true')&&[...document.querySelectorAll('.v-structure')].every(e=>e.querySelector('svg'))&&!document.querySelector('.v-wait')`, 'tiles drawn', 90000);
  await sleep(300);
}
/** A screenshot of the whole page, not only the first screen. */
async function tall(name, width, scheme) {
  const height = Math.min(4200, await ev('document.documentElement.scrollHeight'));
  const before = await ev('({w:innerWidth,h:innerHeight})');
  await setViewport(cdp, width, Math.max(height, 600), { scheme, mobile: width < 500 });
  await sleep(500);
  await shot(name);
  await setViewport(cdp, before.w, before.h, { scheme, mobile: width < 500 });
}
/** Text labels of the visible diagrams that overlap one another or leave their drawing. */
const labelProblems = () => ev(`(()=>{const out=[];for(const svg of document.querySelectorAll('[data-testid=visual-detail] svg.v-svg, [data-testid=visual-detail] svg.v-symbol')){
  const frame=svg.getBoundingClientRect();if(!frame.width)continue;
  const texts=[...svg.querySelectorAll('text')].filter(t=>t.getClientRects().length&&t.textContent.trim()).map(t=>({t:t.textContent,r:t.getBoundingClientRect()}));
  const name=svg.dataset.diagram??svg.getAttribute('aria-label').slice(0,30);
  for(const {t,r} of texts) if(r.left<frame.left-3||r.right>frame.right+3||r.top<frame.top-3||r.bottom>frame.bottom+3) out.push(name+': clipped '+t);
  for(let i=0;i<texts.length;i++)for(let j=i+1;j<texts.length;j++){const a=texts[i].r,b=texts[j].r;
    const w=Math.min(a.right,b.right)-Math.max(a.left,b.left),h=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);
    if(w>2&&h>3) out.push(name+': "'+texts[i].t+'" over "'+texts[j].t+'"');}
  for(const line of svg.querySelectorAll('path.v-leader')){const total=line.getTotalLength(),m=line.getScreenCTM();
    const hit=new Set();for(let k=0;k<=40;k++){const p=line.getPointAtLength(total*k/40).matrixTransform(m);
      for(const {t,r} of texts) if(p.x>r.left+2&&p.x<r.right-2&&p.y>r.top+3&&p.y<r.bottom-3) hit.add(t);}
    for(const t of hit) out.push(name+': leader crosses "'+t+'"');}
}return out})()`);
const collection = async (id) => { await go(`#/library/visual/${id}`); await wait(`document.querySelector('.v-grid[data-collection=${id}]')`, id); };
const picture = async (hash) => {
  await go(hash);
  await wait(`document.querySelector('[data-testid=visual-detail]')`, hash);
  await wait(`[...document.querySelectorAll('[data-testid=library-structure]')].every(e=>e.querySelector('.mf-art svg'))&&!document.querySelector('.v-wait')`, `drawings of ${hash}`, 90000);
  await sleep(300);
};

const COLLECTIONS = [['functional-groups', 36], ['amino-acids', 20], ['molecular-geometries', 13], ['stereochemistry', 13], ['circuits-and-fields', 20], ['cell-structures', 14], ['molecular-biology', 10], ['metabolic-molecules', 27]];

await s.run(async () => {
  await setViewport(cdp, 1280, 900, { scheme: 'light' });
  await open('?stage29b1e3#/library');
  await wait(`!!document.querySelector('[data-testid=library-result]')`, 'library list');
  await type('[data-testid=library-search]', 'thiol'); await sleep(300);
  check('vocabulary search still works', (await ev(`document.querySelector('[data-testid=library-result]').dataset.entryId`)) === 'org-thiol');
  await type('[data-testid=library-search]', '');

  await pointer('[data-testid=library-mode-visual]');
  await wait(`document.querySelector('[data-testid=visual-overview]')`, 'overview');
  check('the overview offers eight collections', (await count('[data-testid=visual-overview-card]')) === 8);
  await drawAll(); await shot('overview-light');

  for (const [id, n] of COLLECTIONS) {
    await collection(id);
    check(`${id}: ${n} tiles`, (await count('[data-testid=visual-tile]')) === n, await count('[data-testid=visual-tile]'));
    await drawAll();
    check(`${id}: no sideways scroll`, (await overflow()) <= 0, await overflow());
    await tall(`grid-${id}-light`, 1280, 'light');
  }

  // Every picture, entry or detail view: it draws, and its labels stay apart and inside.
  const problems = [];
  const failed = [];
  for (const [id] of COLLECTIONS) {
    await collection(id);
    const links = await ev(`[...document.querySelectorAll('[data-testid=visual-tile]')].map(a=>a.getAttribute('href'))`);
    for (const hash of links) {
      await go(hash);
      const primary = !hash.startsWith('#/library/visual/');
      const target = primary ? `document.querySelector('[data-testid=library-entry][data-entry-id="${hash.split('/').pop()}"]')` : `document.querySelector('[data-testid=visual-detail][data-item-id="${hash.split('/').pop()}"]')`;
      try { await wait(`!!${target}&&[...document.querySelectorAll('[data-testid=library-structure]')].every(e=>e.querySelector('.mf-art svg'))&&!document.querySelector('.v-wait')`, hash, 30000); } catch { failed.push(hash); continue; }
      await sleep(60);
      problems.push(...(await labelProblems()));
      if ((await overflow()) > 0) failed.push(`${hash} overflows`);
    }
  }
  check('every picture opens and draws', failed.length === 0, failed.join(' '));
  await picture('#/library/visual/stereochemistry/stereo-chair');
  const chair = await ev(`(()=>{const bonds=[...document.querySelectorAll('.v-chair .conf-ring-bond')];const frames=[...document.querySelectorAll('.v-chair')];
    const inside=[...document.querySelectorAll('.v-chair text')].every(t=>{const r=t.getBoundingClientRect(),f=t.closest('.v-chair').getBoundingClientRect();return r.top>=f.top-1&&r.bottom<=f.bottom+1&&r.left>=f.left-1&&r.right<=f.right+1});
    return {frames:frames.length,bonds:bonds.length,painted:bonds.every(b=>getComputedStyle(b).stroke!=='none'),inside}})()`);
  check('both chairs draw their ring bonds, with labels inside', chair.frames === 2 && chair.bonds === 12 && chair.painted && chair.inside, JSON.stringify(chair));
  check('no diagram label overlaps another or leaves its drawing', problems.length === 0, [...new Set(problems)].join(' | '));

  for (const [name, hash] of [
    ['fg-aldehyde', '#/library/org-aldehyde'], ['fg-phosphonate', '#/library/org-phosphonate'], ['aa-threonine', '#/library/bc-aa-threonine'],
    ['shape-seesaw', '#/library/visual/molecular-geometries/shape-ax4e1'], ['shape-square-planar', '#/library/visual/molecular-geometries/shape-ax4e2'],
    ['stereo-fischer', '#/library/org-fischer-projection'], ['stereo-fischer-detail', '#/library/visual/stereochemistry/stereo-fischer'],
    ['stereo-haworth', '#/library/visual/stereochemistry/stereo-haworth'], ['stereo-chair', '#/library/visual/stereochemistry/stereo-chair'],
    ['stereo-newman', '#/library/visual/stereochemistry/stereo-gauche-anti'], ['stereo-racemic', '#/library/visual/stereochemistry/stereo-racemic'],
    ['symbol-transformer', '#/library/visual/circuits-and-fields/symbol-transformer'], ['symbol-battery', '#/library/visual/circuits-and-fields/symbol-battery'],
    ['physics-lenz', '#/library/ph-induction'], ['physics-fields', '#/library/ph-electric-field'], ['physics-refraction', '#/library/visual/circuits-and-fields/reflection-refraction'],
    ['cell-mitochondrion', '#/library/bio-mitochondrion'], ['cell-chloroplast', '#/library/bio-chloroplast'], ['cell-membrane', '#/library/bio-plasma-membrane'], ['cell-golgi', '#/library/bio-golgi'], ['cell-nucleolus', '#/library/visual/cell-structures/nucleolus'],
    ['mol-replication', '#/library/bio-replication'], ['mol-translation', '#/library/bio-translation'], ['mol-x-inactivation', '#/library/bio-x-inactivation'], ['mol-histone', '#/library/visual/molecular-biology/histone-modification'],
    ['metabolite-coa', '#/library/bc-acetyl-coa'], ['metabolite-nad', '#/library/bc-nad'],
  ]) {
    await go(hash);
    await wait(`!!document.querySelector('[data-testid=visual-detail],[data-testid=library-entry]')&&[...document.querySelectorAll('[data-testid=library-structure]')].every(e=>e.querySelector('.mf-art svg'))&&!document.querySelector('.v-wait')`, hash);
    await sleep(400);
    await tall(`${name}-light`, 1280, 'light');
  }

  // Expanded viewer, copy eligibility and transfer.
  await picture('#/library/visual/stereochemistry/stereo-enantiomers');
  await pointer('[data-testid=mf-expand]'); await sleep(600);
  check('a concrete molecule enlarges', await exists('[role=dialog]'));
  await shot('viewer-light');
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await sleep(400);
  check('a concrete molecule can be copied', await exists('[data-testid=mf-copy]'));
  await go('#/library/org-ketone');
  await wait(`document.querySelectorAll('[data-testid=library-structure] .mf-art svg').length===2`, 'ketone drawings');
  check('the generic drawing offers no copy or send; its example does', await ev(`(()=>{const f=[...document.querySelectorAll('[data-testid=library-structure]')];return f[0].dataset.kind==='generic'&&!f[0].querySelector('[data-testid=mf-copy]')&&!!f[1].querySelector('[data-testid=mf-copy]')})()`));

  await picture('#/library/visual/stereochemistry/stereo-ez');
  await pointer('[data-testid=visual-open-properties]');
  await wait(`location.hash.startsWith('#/organic/properties')&&!!window.ketcher`, 'Properties', 90000);
  await waitFor(() => ev(`window.ketcher.getSmiles().then(s=>s.includes("C"))`), "molecule in the editor", 90000);
  const received = await ev('window.ketcher.getSmiles()');
  check('(E)-but-2-ene arrives in Properties with its configuration', /[/\\]/.test(received), received);
  await shot('properties-transfer-light');
  await go('#/library/org-ketone');
  await wait(`document.querySelectorAll('[data-testid=library-structure] .mf-art svg').length===2`, 'ketone again');
  await pointer('[data-testid=visual-open-properties]'); await sleep(2500);
  const asks = await ev(`/replace/i.test(document.body.innerText)`);
  check('a second transfer asks before replacing the drawing', asks);
  await shot('replace-prompt-light');
  note(`editor still holds: ${await ev('window.ketcher.getSmiles()')}`);

  // Search, filters, preserved state.
  await go('#/library/visual/amino-acids'); await wait(`document.querySelector('.v-grid')`, 'amino grid');
  await ev(`(()=>{const e=document.querySelector('[data-testid=visual-tag]');Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(e,'sulfur');e.dispatchEvent(new Event('change',{bubbles:true}))})()`); await sleep(300);
  check('the group filter narrows the collection', (await count('[data-testid=visual-tile]')) === 2, await count('[data-testid=visual-tile]'));
  await ev(`document.querySelector('[data-testid=visual-tile]').click()`); await sleep(700);
  await ev('history.back()'); await sleep(700);
  check('Back returns to the filtered collection', (await count('[data-testid=visual-tile]')) === 2);
  await go('#/library/visual'); await type('[data-testid=library-search]', 'membrane'); await sleep(400);
  check('picture search spans collections', await exists('[data-item-id=bio-plasma-membrane]'), await text('[data-testid=visual-count]'));
  await pointer('[data-testid=library-subject-physics]'); await sleep(300);
  check('an empty result offers to clear', await exists('[data-testid=visual-empty] button'));
  await pointer('[data-testid=visual-empty] button'); await sleep(300);
  check('clearing restores the overview', await exists('[data-testid=visual-overview]'));
  await go('#/library'); await wait(`document.querySelector('[data-testid=library-result]')`, 'terms again');
  await pointer('[data-testid=library-credits] summary'); await sleep(300);
  check('ChEBI is credited with its licence and links', (await text('[data-testid=library-credits]')).includes('CC BY 4.0') && (await exists('[data-testid=library-credits] a[href="https://www.ebi.ac.uk/chebi/"]')) && (await exists('[data-testid=library-credits] a[href="https://creativecommons.org/licenses/by/4.0/"]')));
  await ev(`document.querySelector('[data-testid=library-credits]').scrollIntoView({block:'end'})`);
  await shot('credits-light', { top: false });

  // Keyboard: a tile is a link, so Tab and Enter open it.
  await collection('cell-structures');
  await ev(`document.querySelector('[data-testid=visual-tile]').focus()`);
  await s.key('Enter'); await sleep(600);
  check('Enter opens a focused tile', (await ev('location.hash')) === '#/library/bio-plasma-membrane', await ev('location.hash'));

  await collection('metabolic-molecules'); await drawAll();
  const outside = await ev(`performance.getEntriesByType('resource').map(r=>r.name).filter(n=>/^https?:/.test(n)&&new URL(n).origin!==location.origin)`);
  check('the collections load nothing from another origin', outside.length === 0, outside.join(' '));

  for (const [name, width, height, scheme] of [['desktop-dark', 1280, 900, 'dark'], ['mobile-dark', 390, 844, 'dark'], ['mobile-light', 360, 780, 'light']]) {
    await setViewport(cdp, width, height, { scheme });
    await go('#/library/visual'); await sleep(500); await drawAll();
    check(`${name}: overview has no sideways scroll`, (await overflow()) <= 0, await overflow());
    await shot(`overview-${name}`);
    for (const id of ['functional-groups', 'amino-acids', 'molecular-geometries', 'circuits-and-fields', 'cell-structures', 'metabolic-molecules']) {
      await collection(id); await drawAll();
      check(`${name}: ${id} has no sideways scroll`, (await overflow()) <= 0, await overflow());
      await shot(`grid-${id}-${name}`);
    }
    for (const [label, hash] of [['mito', '#/library/bio-mitochondrion'], ['lenz', '#/library/ph-induction'], ['chair', '#/library/visual/stereochemistry/stereo-chair'], ['shape', '#/library/visual/molecular-geometries/shape-ax5e0'], ['aa', '#/library/bc-aa-histidine'], ['newman', '#/library/visual/stereochemistry/stereo-newman'], ['xinact', '#/library/bio-x-inactivation'], ['haworth', '#/library/visual/stereochemistry/stereo-haworth']]) {
      await go(hash);
      await wait(`!!document.querySelector('[data-testid=visual-detail],[data-testid=library-entry]')&&!document.querySelector('.v-wait')`, hash);
      await sleep(700);
      check(`${name}: ${label} has no sideways scroll`, (await overflow()) <= 0, await overflow());
      await tall(`${label}-${name}`, width, scheme);
    }
  }
});
