// Stage 29B-2: Ranking humanization on the production build. Run `npm run build` first.
import { CTRL, q, session, setViewport, sleep, waitFor } from './lib/interact.mjs';

const s = await session({ port: 4452, debugPort: 9612, outDir: process.env.OUT_DIR || 'stage29b2' });
const { cdp, ev, check, note, key, type, pointer, button, shot, open, go, exists } = s;

const CARDS = '[data-testid=ranking-result]';
const wait = (expression, what, ms = 60000) => waitFor(() => ev(`Boolean(${expression})`), what, ms);
const count = (sel) => ev(`document.querySelectorAll(${q(sel)}).length`);
const texts = (sel) => ev(`[...document.querySelectorAll(${q(sel)})].map(e=>e.innerText.trim())`);
const names = () => texts('[data-testid=ranking-name]');
const roster = () => ev(`[...document.querySelectorAll('[data-testid=ranking-roster] .rk-roster-name')].map(e=>e.innerText.trim())`);
const status = () => ev(`document.querySelector('[data-testid=ranking-status]')?.innerText.trim()||''`);
const overflow = () => ev('document.documentElement.scrollWidth-innerWidth');
const setSelect = (label, value) => ev(`(()=>{const e=document.querySelector('[aria-label=${q(label)}]');Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(e,${q(value)});e.dispatchEvent(new Event('change',{bubbles:true}))})()`);
async function mode(category, id) { await setSelect('Comparison category', category); await sleep(250); await setSelect('Comparison mode', id); await sleep(500); }
async function add(name) {
  const before = await count(CARDS);
  await type('.molecule-name-input', name);
  await key('Enter');
  await waitFor(() => ev(`document.querySelectorAll(${q(CARDS)}).length>${before}`), `added ${name}`, 90000);
  await sleep(400);
}
const ranksOf = () => ev(`[...document.querySelectorAll(${q(CARDS)})].map(e=>e.dataset.rank)`);
const focusIs = (sel) => ev(`document.activeElement===document.querySelector(${q(sel)})`);

await s.run(async () => {
  await setViewport(cdp, 1440, 900, { scheme: 'light' });
  await open('?stage29b2#/organic/ranking');
  await waitFor(() => ev(`!!window.rankingKetcher && !!document.querySelector('.molecule-name-input') && !document.querySelector('.molecule-name-input').disabled`), 'ranking editor', 90000);

  // ---- 1. input: five molecules by name --------------------------------------------------------------------------
  check('empty state invites the first molecule', await exists('.rk-empty'));
  const typed = ['acetic acid', 'phenol', 'ethanol', 'ethylamine', 'benzoic acid'];
  for (const n of typed) await add(n);
  check('five molecules are in the comparison', (await count(CARDS)) === 5);
  const rosterNames = await roster();
  check('molecules are listed by the name they were entered with, not Molecule A', rosterNames.length === 5 && typed.every((n, i) => rosterNames[i].toLowerCase().includes(n.split(' ')[0])), JSON.stringify(rosterNames));
  check('the editor reports the comparison is full', /5 of 5/.test(await ev(`document.querySelector('.rk-count')?.innerText||''`)));
  check('adding a sixth is refused without touching the list', await ev(`document.querySelector('.rk-editor-actions .primary-button').disabled`));
  check('no result is titled with a generic Molecule label', !(await names()).some((n) => /^Molecule [A-E]$/.test(n)), JSON.stringify(await names()));

  // ---- 2. acidity ordering and presentation ---------------------------------------------------------------------------
  await mode('Acid/base & mechanisms', 'acidity');
  check('the direction is stated as strongest acid first', (await texts('[data-testid=ranking-order]'))[0] === 'Strongest acid first');
  const order = (await names()).map((n) => n.toLowerCase());
  check('acids order: carboxylic acids, phenol, ethanol, then the amine', /acetic|benzoic/.test(order[0]) && /acetic|benzoic/.test(order[1]) && /phenol/.test(order[2]) && /ethanol/.test(order[3]) && /ethylamine|ethanamine/.test(order[4]), JSON.stringify(order));
  const values = await texts('[data-testid=ranking-value]');
  check('values read "pKa ≈ n" with no doubled approximation sign', values.every((v) => !/≈\s*~/.test(v)) && values.some((v) => /pKa ≈ 4\.8/.test(v)), JSON.stringify(values));
  check('each value says it is estimated, not measured', values.every((v) => /estimated from structure, not measured/.test(v)), JSON.stringify(values));
  check('tied molecules say so and name each other', (await count('[data-testid=ranking-tie]')) === 2, String(await count('[data-testid=ranking-tie]')));
  check('ranks show a shared first place', (await ranksOf()).slice(0, 2).join() === '1,1', JSON.stringify(await ranksOf()));
  check('no internal wording leaks (score, atom number, one analysis every mode)', await ev(`!/One analysis, every mode|atom \\d|sortVector|RDKit|engine/i.test(document.querySelector('.rk-results').innerText)`));
  check('no Delete buttons; removal lives in the list', (await count('.ranking-delete-button')) === 0);
  await shot('desktop-acidity-light');
  await ev(`document.querySelector('.rk-method summary').click()`);
  check('method details open on request and state what a tie is', /share a rank when their values differ by 0\.15 pKa units or less/.test(await ev(`document.querySelector('.rk-method').innerText`)));
  await ev(`document.querySelector('.rk-method summary').click()`);

  // ---- 3. explanations and contextual Library terms, with state preserved ------------------------------------------------
  const firstWhy = `${CARDS}:nth-child(1) .rk-why summary`;
  await ev(`document.querySelector(${q(firstWhy)}).click()`);
  await sleep(300);
  check('the reason links its concepts in place, at most two', (await count(`${CARDS}:nth-child(1) [data-testid=ranking-reason] button.lib-term`)) >= 1 && (await count(`${CARDS}:nth-child(1) [data-testid=ranking-reason] button.lib-term`)) <= 2);
  check('details open to the structure text', /CC\(O\)=O|CC\(=O\)O/.test(await ev(`document.querySelector(${q(CARDS + ':nth-child(1) .rk-why')}).innerText`)));
  const termSel = `${CARDS}:nth-child(1) [data-testid=ranking-reason] button.lib-term`;
  const termId = await ev(`document.querySelector(${q(termSel)}).dataset.libraryTerm`);
  const before = JSON.stringify({ order: await names(), ranks: await ranksOf(), mode: await ev(`document.querySelector('[aria-label="Comparison mode"]').value`), roster: await roster() });
  await ev(`document.querySelector(${q(termSel)}).scrollIntoView({block:'center'})`); await sleep(300);
  const scrollBefore = await ev('Math.round(window.scrollY)');
  await pointer(termSel);
  await wait(`document.querySelector('[data-testid=library-term-panel]')`, 'term panel');
  await shot('term-panel-light', { top: false });
  await pointer('[data-testid=library-term-open]');
  await wait(`document.querySelector('[data-testid=library-entry]')`, 'library entry');
  check(`Open in Library goes to the entry for ${termId}`, (await ev('location.hash')) === `#/library/${termId}`, await ev('location.hash'));
  await pointer('[data-testid=library-back]');
  await wait(`!document.querySelector('[data-testid=library-entry]')`, 'back on Ranking');
  await sleep(500);
  const after = JSON.stringify({ order: await names(), ranks: await ranksOf(), mode: await ev(`document.querySelector('[aria-label="Comparison mode"]').value`), roster: await roster() });
  check('returning keeps molecules, mode, order and ranks', before === after, before + ' / ' + after);
  check('the opened explanation is still open', await exists(`${CARDS}:nth-child(1) .rk-why[open]`));
  check('focus returns to the term that was used', await focusIs(termSel));
  const scrollAfter = await ev('Math.round(window.scrollY)');
  check('the scroll position is where it was', Math.abs(scrollAfter - scrollBefore) <= 60, `before ${scrollBefore}, after ${scrollAfter}`);
  await ev(`document.querySelector(${q(firstWhy)}).click()`);

  // ---- 4. molecule viewer and clipboard --------------------------------------------------------------------------------
  await ev('window.scrollTo(0,0)');
  await pointer(`${CARDS}:nth-child(1) [data-testid=mf-expand]`).catch(async () => { await ev(`document.querySelector(${q(CARDS + ':nth-child(1) [data-testid=mf-expand]')}).click()`); });
  await wait(`document.querySelector('[role=dialog] svg')`, 'enlarged structure');
  check('the shared viewer shows the enlarged structure in a dialog', await exists('[role=dialog] svg'));
  await shot('viewer-light', { top: false });
  await key('Escape');
  check('Escape closes the viewer', !(await exists('[role=dialog] svg')));
  await ev(`document.querySelector(${q(CARDS + ':nth-child(1) [data-testid=mf-copy-more]')}).click()`);
  await wait(`document.querySelector('[data-testid=mf-copy-smiles]')`, 'copy menu');
  await ev(`document.querySelector('[data-testid=mf-copy-smiles]').click()`);
  await sleep(500);
  const copyNote = await ev(`document.querySelector(${q(CARDS + ':nth-child(1) [data-testid=mf-note]')}).innerText`);
  check('copying the concrete structure confirms it', /cop/i.test(copyNote), copyNote);

  // ---- 5. two-molecule comparison from existing factors ---------------------------------------------------------------
  await ev(`document.querySelectorAll('.rk-pick input')[0].click()`);
  await ev(`document.querySelectorAll('.rk-pick input')[2].click()`);
  await wait(`document.querySelector('[data-testid=ranking-pair]')`, 'pair panel');
  const pairText = await ev(`document.querySelector('[data-testid=ranking-pair]').innerText`);
  check('the pair panel says which comes first, in the comparison direction', /comes before .*\(strongest acid first\)/.test(pairText), pairText.slice(0, 200));
  check('a third molecule cannot be added to the pair', await ev(`[...document.querySelectorAll('.rk-pick input')].filter(i=>!i.checked).every(i=>i.disabled)`));
  await shot('pair-light', { top: false });
  await button('Close comparison');
  check('closing the pair clears the selection', !(await exists('[data-testid=ranking-pair]')) && (await ev(`[...document.querySelectorAll('.rk-pick input')].every(i=>!i.checked)`)));

  // ---- 6. edit, replace, remove, clear, undo and redo ------------------------------------------------------------------------
  const ids = await ev(`[...document.querySelectorAll('[data-testid=ranking-roster] li')].map(l=>l.dataset.moleculeId)`);
  await ev('window.scrollTo(0,0)');
  const phenolIdx = rosterNames.findIndex((n) => /phenol/i.test(n));
  await ev(`document.querySelectorAll('[data-testid=ranking-roster] li')[${phenolIdx}].querySelector('button[aria-label^=Edit]').click()`);
  await wait(`/Editing/.test(document.querySelector('.rk-editor h2').innerText)`, 'edit mode');
  check('editing is labelled, not confused with adding', /Editing phenol/i.test(await ev(`document.querySelector('.rk-editor h2').innerText`)) && /Replace phenol/i.test(await ev(`document.querySelector('.rk-editor-actions .primary-button').innerText`)));
  check('the molecule is loaded into the editor with its structure', /Oc1ccccc1|c1ccccc1O/.test(await ev('window.rankingKetcher.getSmiles()')));
  await type('.molecule-name-input', '4-nitrophenol'); await key('Enter');
  await waitFor(() => ev(`!/Editing/.test(document.querySelector('.rk-editor h2').innerText)`), 'replace finished', 90000);
  await sleep(500);
  const afterReplace = await roster();
  check('replacing keeps position and count and changes only that molecule', afterReplace.length === 5 && /nitrophenol/i.test(afterReplace[phenolIdx]) && afterReplace.filter((_, i) => i !== phenolIdx).join() === rosterNames.filter((_, i) => i !== phenolIdx).join(), JSON.stringify(afterReplace));
  check('the more acidic molecule now ranks above plain alcohols', /nitrophenol/i.test((await names())[2]) || /nitrophenol/i.test((await names())[0]), JSON.stringify(await names()));
  await button('Undo');
  await sleep(500);
  check('Undo restores the replaced molecule and its place', (await roster()).join() === rosterNames.join(), JSON.stringify(await roster()));
  await button('Redo'); await sleep(400);
  check('Redo applies the replacement again', /nitrophenol/i.test((await roster())[phenolIdx]));
  await button('Undo'); await sleep(400);

  // removal and keyboard undo (focus outside any text field)
  const ethanolIdx = rosterNames.findIndex((n) => /ethanol/i.test(n));
  await ev(`document.querySelectorAll('[data-testid=ranking-roster] li')[${ethanolIdx}].querySelector('button[aria-label^=Remove]').click()`);
  await sleep(400);
  check('removing one molecule leaves the other four', (await count(CARDS)) === 4 && !(await roster()).some((n) => /ethanol/i.test(n)));
  await ev(`document.activeElement&&document.activeElement.blur&&document.activeElement.blur();document.body.focus()`);
  await key('z', { modifiers: CTRL });
  await sleep(500);
  check('Ctrl+Z restores it at its original position', (await roster()).join() === rosterNames.join(), JSON.stringify(await roster()));
  await key('y', { modifiers: CTRL });
  await sleep(400);
  check('Ctrl+Y removes it again', (await count(CARDS)) === 4);
  await key('z', { modifiers: CTRL }); await sleep(400);
  // Ctrl+Z inside the name field must stay a text edit
  await ev(`document.querySelector('.molecule-name-input').focus()`);
  await key('z', { modifiers: CTRL }); await sleep(300);
  check('Ctrl+Z in the name field does not touch the comparison', (await count(CARDS)) === 5);
  await ev('window.scrollTo(0,0)');
  await button('Clear all');
  await sleep(500);
  check('Clear all empties the comparison and says Undo brings it back', (await count(CARDS)) === 0 && /Undo brings them back/.test(await status()), await status());
  await button('Undo'); await sleep(600);
  check('Undo after Clear all restores all five in order', (await roster()).join() === rosterNames.join());
  check('the Undo button names what it would undo', /Undo replacing|Undo removing|Undo adding|Undo clearing/.test(await ev(`document.querySelector('[data-testid=history-undo]').title`)), await ev(`document.querySelector('[data-testid=history-undo]').title`));

  // ---- 7. other comparison types: aromatic modes (defect fix), side-by-side, unranked -----------------------------------------
  await mode('Stability', 'aromaticStabilization');
  const aroma = await texts('[data-testid=ranking-value]');
  check('aromatic stabilization finds the rings of phenol and benzoic acid', aroma.filter((v) => /6 aromatic bonds/.test(v)).length === 2, JSON.stringify(aroma));
  check('molecules without a ring are shown as not ranked, with a reason', aroma.filter((v) => /^Not ranked/.test(v)).length === 3, JSON.stringify(aroma));
  await mode('Diels–Alder & aromatic', 'easReactivity');
  const eas = (await names()).map((n) => n.toLowerCase());
  check('EAS reactivity ranks phenol above benzoic acid', eas.findIndex((n) => /phenol/.test(n)) < eas.findIndex((n) => /benzoic/.test(n)), JSON.stringify(eas));
  await mode('Mass spectrometry', 'massFragments');
  check('a side-by-side comparison implies no order', /Side by side, no order implied/.test((await texts('[data-testid=ranking-order]'))[0]) && (await ranksOf()).every((r) => r === ''));
  await mode('Physical properties', 'boilingPoint');
  check('group-contribution estimates are labelled as such', /group-contribution estimate/.test((await texts('[data-testid=ranking-value]'))[0]));
  await mode('Stability', 'conjugateBaseStability');
  check('conjugate-base stability states its direction', /Most stable conjugate base first/.test((await texts('[data-testid=ranking-order]'))[0]));
  await mode('Acid/base & mechanisms', 'acidity');

  // ---- 8. save, and send to Properties -----------------------------------------------------------------------------------------
  await ev('window.scrollTo(0,0)');
  await button('Save Analysis');
  await wait(`document.querySelector('.saved-analysis-form, form[aria-label], [data-testid=save-analysis-form]') || document.querySelector('input[type=text]:not(.molecule-name-input)')`, 'save form').catch(() => {});
  await shot('save-form-light', { top: false });
  await key('Escape');
  await ev(`document.querySelector(${q(CARDS + ':nth-child(1) [data-testid=mf-send]')}).click()`);
  await wait(`document.querySelector('[data-testid=mf-send-analysis]')`, 'open-in menu');
  check('Open in offers Properties and not Ranking itself', await exists('[data-testid=mf-send-analysis]') && !(await exists('[data-testid=mf-send-acidBase]')));
  await ev(`document.querySelector('[data-testid=mf-send-analysis]').click()`);
  await sleep(1500);
  await wait(`location.hash.includes('properties')`, 'Properties page', 30000);
  await wait(`document.querySelector('[data-testid=pr-status]') || document.querySelector('.molecule-name-input')`, 'Properties ready');
  await sleep(2500);
  check('the structure arrives on Properties', /CC\(=O\)O|OC\(C\)=O|C\(C\)\(=O\)O|OC\(=O\)C/.test(await ev('window.ketcher.getSmiles()')) || /acetic|C2H4O2/i.test(await ev(`document.body.innerText`)), await ev('window.ketcher.getSmiles()'));
  await go('#/organic/ranking');
  await wait(`document.querySelectorAll(${q(CARDS)}).length===5`, 'comparison back after the round trip', 60000).catch(() => {});
  check('the comparison survives a visit to Properties', (await count(CARDS)) === 5, String(await count(CARDS)));

  // ---- 9. keyboard ---------------------------------------------------------------------------------------------------------------------
  await ev(`document.querySelector(${q(CARDS + ':nth-child(1) .rk-why summary')}).focus()`);
  await key('Enter');
  check('Enter opens the explanation from the keyboard', await exists(`${CARDS}:nth-child(1) .rk-why[open]`));
  await key('Enter');
  check('every control on a result is a real button, input or summary', await ev(`[...document.querySelectorAll('${CARDS} [onclick]')].length===0`));

  // ---- 10. layouts and themes ----------------------------------------------------------------------------------------------------------------
  await mode('Acid/base & mechanisms', 'acidity');
  await setViewport(cdp, 1440, 900, { scheme: 'dark' }); await sleep(600); await shot('desktop-acidity-dark');
  await setViewport(cdp, 820, 1100, { scheme: 'light' }); await sleep(600);
  check('tablet: no horizontal overflow', (await overflow()) <= 1, String(await overflow()));
  await shot('tablet-acidity-light'); await ev('window.scrollTo(0,900)'); await shot('tablet-acidity-2-light', { top: false });
  await setViewport(cdp, 390, 844, { scheme: 'light' }); await sleep(600);
  check('mobile: no horizontal overflow', (await overflow()) <= 1, String(await overflow()));
  check('mobile: choose comparison comes before the editor and the results', await ev(`(()=>{const y=(s)=>document.querySelector(s).getBoundingClientRect().top+scrollY;return y('.rk-choose')<y('.rk-editor')&&y('.rk-editor')<y('.rk-results')})()`));
  await shot('mobile-acidity-light');
  await ev(`window.scrollTo(0, document.querySelector('.rk-results').getBoundingClientRect().top+scrollY-80)`); await shot('mobile-results-light', { top: false });
  check('mobile: structures are not clipped', await ev(`[...document.querySelectorAll('.rk-card .rk-figure')].every(f=>{const r=f.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth})`));
  await setViewport(cdp, 390, 844, { scheme: 'dark' }); await sleep(500); await shot('mobile-results-dark', { top: false });
});
