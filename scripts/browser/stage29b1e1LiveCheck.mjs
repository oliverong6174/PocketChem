// Stage 29B-1E-1: the PocketChem Library on the production build. Run `npm run build` first.
import { CTRL, SHIFT, q, session, setViewport, sleep, waitFor } from './lib/interact.mjs';

const ALT = 1;
const s = await session({ port: 4434, debugPort: 9594, outDir: 'stage29b-1e1' });
const { cdp, ev, check, note, key, pointer, exists, text, shot, type, go, open } = s;

const hash = () => ev('location.hash');
const wait = (expression, what, ms = 30000) => waitFor(() => ev(expression), what, ms);
const inLibrary = () => exists('[data-testid=library]');
const results = () => ev(`[...document.querySelectorAll('[data-testid=library-result]')].map(a=>a.dataset.entryId)`);
const entryId = () => ev(`document.querySelector('[data-testid=library-entry]')?.dataset.entryId??''`);
const count = () => text('[data-testid=library-count]');
const search = async (value) => { await type('[data-testid=library-search]', value); await sleep(250); };
const setCategory = (value) => ev(`(()=>{const e=document.querySelector('[data-testid=library-category]');Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(e,${q(value)});e.dispatchEvent(new Event('change',{bubbles:true}));return true})()`);
const visit = async (id) => { await go(`#/library/${id}`); await wait(`document.querySelector('[data-testid=library-entry]')?.dataset.entryId===${q(id)}`, `entry ${id}`); await sleep(500); };
const drawn = () => wait(`!!document.querySelector('[data-testid=library-structure] .mf-art svg')`, 'structure drawing', 60000);
const back = async () => { await ev('history.back()'); await sleep(700); };
const forward = async () => { await ev('history.forward()'); await sleep(700); };
const overflow = () => ev('document.documentElement.scrollWidth - innerWidth');
const blur = () => ev('document.activeElement?.blur(); true');
const altL = async () => { for (const t of ['rawKeyDown', 'keyUp']) await cdp.send('Input.dispatchKeyEvent', { type: t, key: 'L', code: 'KeyL', windowsVirtualKeyCode: 76, modifiers: ALT | SHIFT }); await sleep(500); };
const theme = (scheme) => setViewport(cdp, 1440, 900, { scheme });

await s.run(async () => {
  // ---- Direct address: the tool behind is not built until needed -------------------------------
  await open('?stage29b1e1#/library');
  await wait(`!!document.querySelector('[data-testid=library-result]')`, 'library list');
  check('#/library opens the Library directly', (await inLibrary()) && (await hash()) === '#/library');
  check('no structure editor is built behind a direct Library visit', !(await exists('.molecule-name-input')));
  check('lists every entry', (await count()) === '156 entries' && (await results()).length === 156, await count());
  check('no tool tab is marked current', (await ev(`document.querySelectorAll('[role=tab][aria-selected=true]').length`)) === 0);
  await shot('list-light');
  await pointer('[data-testid=library-back]'); await s.editorReady();
  check('Back to the workspace builds Properties', (await hash()) === '#/organic/properties' && !(await inLibrary()), await hash());

  // ---- Preserved workspace state ----------------------------------------------------------------
  await s.analyze('L-leucine'); await s.settled();
  const smiles = await s.smiles();
  const status = await text('[data-testid=pr-status]');
  await pointer('[data-testid=open-library]');
  check('the header button opens the Library', (await inLibrary()) && (await hash()) === '#/library');
  await blur(); await key('z', { modifiers: CTRL }); await sleep(900);
  await pointer('[data-testid=library-back]'); await sleep(800);
  check('the molecule and results are unchanged after returning, and Ctrl+Z did nothing behind the Library', (await s.smiles()) === smiles && (await text('[data-testid=pr-status]')) === status, `${await s.smiles()} | ${await text('[data-testid=pr-status]')}`);

  // ---- Browser Back and Forward ----------------------------------------------------------------
  await pointer('[data-testid=open-library]');
  await search('aldehyde');
  check('a keyword search ranks the named entry first', (await results())[0] === 'org-aldehyde', (await results()).slice(0, 4).join());
  await pointer('[data-entry-id=org-aldehyde]'); await drawn();
  check('opening a result shows the entry at its own address', (await entryId()) === 'org-aldehyde' && (await hash()) === '#/library/org-aldehyde');
  await shot('functional-group-light');
  check('a generic structure can be enlarged but not copied or sent', (await exists('[data-testid=library-structure] [data-testid=mf-expand]')) && !(await exists('[data-testid=library-structure] [data-testid=mf-copy]')) && !(await exists('[data-testid=library-structure] [data-testid=mf-send]')) && !(await exists('[data-testid=library-open-properties]')));
  await pointer('[data-testid=library-structure] [data-testid=mf-expand]'); await sleep(500);
  check('the existing viewer enlarges it', (await ev(`document.querySelectorAll('[aria-modal=true]').length`)) === 1);
  await shot('viewer');
  await key('Escape'); await sleep(300);
  await ev(`[...document.querySelectorAll('[data-testid=library-related]')].find(a=>a.getAttribute('href')==='#/library/org-ketone').click()`); await sleep(600);
  check('a related link opens the related entry', (await entryId()) === 'org-ketone');
  await back();
  check('Back returns to the previous entry', (await entryId()) === 'org-aldehyde', await hash());
  await back();
  check('Back again returns to the list with the search kept', (await results())[0] === 'org-aldehyde' && (await ev(`document.querySelector('[data-testid=library-search]').value`)) === 'aldehyde', await hash());
  await back(); await sleep(600);
  check('Back again returns to the tool with its molecule', (await hash()) === '#/organic/properties' && !(await inLibrary()) && (await s.smiles()) === smiles, await hash());
  await forward();
  check('Forward returns to the Library', (await inLibrary()) && (await hash()) === '#/library', await hash());

  // ---- Filters ----------------------------------------------------------------------------------
  await search('');
  await pointer('[data-testid=library-subject-physics]');
  const physics = await results();
  check('the subject filter narrows the list', physics.length > 20 && physics.length < 60 && physics.includes('ph-capacitance') && !physics.includes('org-aldehyde'), physics.length);
  await setCategory('constant'); await sleep(250);
  const constants = await results();
  check('subject and category combine', constants.length > 3 && constants.includes('ph-speed-of-light') && !constants.includes('ph-capacitance'), constants.join());
  await search('permittivity');
  check('search combines with both filters', (await results()).join() === 'ph-vacuum-permittivity', (await results()).join());
  await search('aldehyde');
  check('an empty result is stated', (await exists('[data-testid=library-empty]')) && (await count()) === '0 entries');
  await shot('empty-light');
  await pointer('[data-testid=library-clear]');
  check('clearing restores everything', (await results()).length === 156);
  await pointer('[data-testid=library-subject-all]'); await setCategory('functionalGroup'); await sleep(2500);
  check('functional groups list with drawings', (await results()).length === 15 && (await ev(`document.querySelectorAll('.lib-thumb svg').length`)) === 15);
  await shot('functional-groups-light');
  await setCategory('all');
  for (const [query, id] of [['michaelis menten', 'bc-enzyme-kinetics'], ['PV=nRT', 'gc-ideal-gas'], ['delta G', 'gc-gibbs'], ['NAD+', 'bc-nad']]) {
    await search(query);
    check(`search "${query}"`, (await results())[0] === id, (await results()).slice(0, 3).join());
  }
  await search('');

  // ---- Entries: equations, diagrams, molecules, sources ----------------------------------------
  await visit('ph-refraction');
  check('an equation, its symbols and an original diagram', (await text('.lib-equation')).includes('sin θ₁') && (await exists('[data-testid=library-diagram] svg')) && !(await exists('[data-testid=library-diagram] button')));
  await shot('refraction-light');
  await visit('bc-enzyme-kinetics'); await shot('kinetics-light');
  await visit('gc-catalyst'); await shot('catalyst-light');
  await visit('ph-capacitance'); await shot('capacitance-light');
  await visit('ph-speed-of-light');
  check('a constant shows its value and checked source', (await text('.lib-value')).includes('299 792 458') && (await text('.lib-sources summary')) === 'Source');
  await visit('bc-atp'); await drawn(); await shot('atp-light');
  await go('#/library/not-a-thing');
  check('an unknown entry is reported', (await text('[data-testid=library]')).includes('That entry does not exist'));

  // ---- Workspace links --------------------------------------------------------------------------
  for (const [id, tool, route] of [['ph-capacitance', 'phRc', '#/physics/rc-transient'], ['bc-enzyme-kinetics', 'bcEnzymes', '#/biochemistry/enzymes'], ['org-pka', 'gcAcidBase', '#/general/acid-base-titration']]) {
    await visit(id);
    await pointer(`[data-testid=library-tool][data-tool=${tool}]`); await sleep(1500);
    check(`${id} links to ${tool}`, (await hash()) === route && !(await inLibrary()), await hash());
    await back();
    check(`Back from ${tool} returns to the entry`, (await entryId()) === id, await hash());
  }

  // ---- Open a concrete molecule, respecting existing work --------------------------------------
  await go('#/organic/properties'); await s.editorReady(); await sleep(1500);
  await s.analyze('ethanol'); await s.settled();
  const ethanol = await s.smiles();
  await visit('bc-l-alanine'); await drawn();
  check('a concrete molecule offers copy and Open in Properties', (await exists('[data-testid=library-structure] [data-testid=mf-copy]')) && (await exists('[data-testid=library-open-properties]')));
  await pointer('[data-testid=library-open-properties]');
  await wait(`!!document.querySelector('[data-testid=incoming-molecule-confirm]')`, 'replacement question');
  check('a drawing in Properties is not replaced without asking', (await s.smiles()) === ethanol && (await hash()) === '#/organic/properties');
  await shot('replace-question');
  await pointer('[data-testid=incoming-molecule-cancel]'); await sleep(500);
  check('Keep current keeps it', (await s.smiles()) === ethanol);
  await visit('bc-l-alanine'); await pointer('[data-testid=library-open-properties]');
  await wait(`!!document.querySelector('[data-testid=incoming-molecule-replace]')`, 'replacement question');
  await pointer('[data-testid=incoming-molecule-replace]'); await sleep(2500);
  const loaded = await s.smiles();
  check('Replace loads L-alanine with its stereocentre', /@/.test(loaded) && /N/.test(loaded) && loaded !== ethanol, loaded);

  // ---- Global search ----------------------------------------------------------------------------
  await go('#/physics/forces'); await sleep(1200);
  await blur(); await key('k', { modifiers: CTRL }); await sleep(500);
  await type('[data-testid=concept-input]', 'pH'); await key('Enter'); await sleep(1500);
  check('Ctrl+K still opens the tool of a result', (await hash()) === '#/general/acid-base-titration', await hash());
  await blur(); await key('k', { modifiers: CTRL }); await sleep(500);
  await type('[data-testid=concept-input]', 'Gibbs');
  await shot('global-search');
  await pointer('[data-testid=concept-read-library]'); await sleep(700);
  check('a concept result can be read in the Library', (await entryId()) === 'gc-gibbs', await hash());
  await blur(); await key('k', { modifiers: CTRL }); await sleep(500);
  await type('[data-testid=concept-input]', 'aldehyde');
  await pointer('[data-testid=concept-search-library]'); await sleep(700);
  check('global search can hand its words to the Library', (await hash()) === '#/library' && (await results())[0] === 'org-aldehyde', await hash());
  await search('');

  // ---- Keyboard ---------------------------------------------------------------------------------
  await go('#/physics/forces'); await sleep(1200);
  await blur(); await altL();
  check('Alt+Shift+L opens the Library', (await hash()) === '#/library');
  await go('#/organic/properties'); await s.editorReady();
  await ev(`document.querySelector('.molecule-name-input').focus()`); await altL();
  check('nothing happens while typing', !(await inLibrary()));
  await blur(); await key('?', { modifiers: SHIFT }); await sleep(300);
  check('the shortcut reference lists it', (await text('[data-shortcut-id=library]')).includes('Alt+Shift+L'));
  await altL();
  check('it does not act over a dialog', !(await inLibrary()));
  await key('Escape'); await sleep(300);
  await pointer('[data-testid=open-library]');
  await ev(`document.querySelector('[data-testid=library-result]').focus()`); await key('Enter'); await sleep(600);
  check('a result opens from the keyboard and the heading takes focus', (await entryId()) !== '' && (await ev(`document.activeElement.tagName`)) === 'H2');

  // ---- Every subject, and preserved Physics input ----------------------------------------------
  for (const route of ['#/organic/ranking', '#/general/gas-laws', '#/physics/circuits', '#/biology/transcription', '#/biochemistry/glycolysis']) {
    await go(route); await sleep(1500);
    await pointer('[data-testid=open-library]');
    const opened = await inLibrary();
    await pointer('[data-testid=library-back]'); await sleep(500);
    check(`Library opens from ${route} and returns there`, opened && (await hash()) === route, await hash());
  }
  await go('#/physics/circuits'); await sleep(1200);
  const marked = await ev(`(()=>{const e=[...document.querySelectorAll('.main-content input[type=number], .main-content input[type=text]')].find(e=>e.getClientRects().length);if(!e)return false;Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,'37');e.dispatchEvent(new Event('input',{bubbles:true}));e.setAttribute('data-kept','1');return true})()`);
  await pointer('[data-testid=open-library]'); await back();
  check('an input typed in Physics survives a visit to the Library', marked && (await ev(`document.querySelector('[data-kept]')?.value`)) === '37');
  await pointer('[data-testid=open-library]');
  await pointer('#page-tab-phForces'); await sleep(800);
  check('a tool tab leaves the Library', (await hash()) === '#/physics/forces' && !(await inLibrary()), await hash());

  // ---- Themes and layouts -----------------------------------------------------------------------
  await theme('dark');
  await go('#/library'); await search(''); await shot('list-dark');
  await visit('org-carboxylic-acid'); await drawn(); await shot('functional-group-dark');
  await visit('bc-enzyme-kinetics'); await shot('kinetics-dark');
  await visit('bc-d-glucose'); await drawn(); await shot('glucose-dark');
  for (const [name, width, height] of [['tablet', 820, 1180], ['mobile', 390, 844], ['narrow', 360, 740]]) {
    await setViewport(cdp, width, height, { scheme: name === 'mobile' ? 'dark' : 'light' });
    await go('#/library'); await sleep(600);
    check(`${name}: list has no sideways scroll`, (await overflow()) <= 0, await overflow());
    await shot(`list-${name}`);
    for (const id of ['org-ester', 'bc-enzyme-kinetics', 'bc-atp']) {
      await visit(id);
      check(`${name}: ${id} has no sideways scroll`, (await overflow()) <= 0, await overflow());
    }
    await shot(`entry-${name}`);
    await visit('org-ester'); await drawn(); await shot(`group-${name}`);
  }
  await setViewport(cdp, 360, 740, { scheme: 'light' });
  await go('#/physics/forces'); await sleep(1000);
  await pointer('.shell-menu'); await pointer('[data-testid=sheet-library]'); await sleep(600);
  check('narrow: the navigation sheet opens the Library', await inLibrary());
  note(`final hash ${await hash()}`);
});
