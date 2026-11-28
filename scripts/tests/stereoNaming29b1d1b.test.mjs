// Stage 29B-1D-1B: a racemic or relative drawing must not be named as one absolute stereoisomer.
// Names are compared with the app's own absolute-stereo name of the same drawing, so no name is hardcoded.
import { before, after, test } from 'node:test';
import assert from 'node:assert/strict';
import { loadEngine, loadModule, getRdkit, closeEngine } from './engine.mjs';
import { editorBlock } from './editorBlock.mjs';

let Nom, Fg, Resolver, Identity, Ket, rdkit;
before(async () => {
  await loadEngine();
  [Nom, Resolver, Identity, Ket] = await Promise.all(['/src/utils/nomenclature/nomenclatureEngine.ts', '/src/utils/moleculeNameResolver.ts',
    '/src/utils/persistence/ketIdentity.ts', '/src/utils/ketcherKet.ts'].map(loadModule));
  Fg = await loadModule('/src/utils/functionalGroups/index.ts');
  rdkit = await getRdkit();
});
after(closeEngine);

const smilesOf = (block) => { const mol = rdkit.get_mol(block); const smiles = mol.get_smiles(); mol.delete(); return smiles; };

/** The same call the Properties page makes: names from the editor's SMILES, stereo groups from its Molfile. */
async function name(smiles, group) {
  const block = editorBlock(Ket, rdkit, smiles, group);
  const plain = smilesOf(block);
  const hierarchy = await Fg.analyzeFunctionalGroupHierarchy(plain);
  return (await Nom.analyzeNomenclatureAndProperties(plain, hierarchy.primaryGroups, hierarchy.mainGroup, [block])).nomenclature;
}

const ABSOLUTE = /\((?:\d*[RS])(?:,\d*[RSEZ])*\)-/;
const LEUCINE = 'CC(C)C[C@H](N)C(=O)O';
const THREONINE = 'C[C@@H](O)[C@H](N)C(=O)O';

test('absolute and unspecified drawings are named as before', async () => {
  const absolute = await name(LEUCINE, 'abs');
  assert.match(absolute.displayName, /^\(S\)-/);
  assert.equal(absolute.stereoStatus, undefined);
  const unspecified = await name('CC(C)CC(N)C(=O)O', 'abs');
  assert.doesNotMatch(unspecified.displayName, ABSOLUTE);
  assert.equal(unspecified.stereoStatus, undefined);
});

test('one centre in a racemic or relative group carries no R/S', async () => {
  const base = (await name(LEUCINE, 'abs')).estimatedName.replace(/^\(S\)-/, '');
  for (const [group, kind, prefix] of [['&1', 'racemic', 'rac-'], ['or1', 'relative', 'rel-']]) {
    const result = await name(LEUCINE, group);
    assert.equal(result.estimatedName, `${prefix}${base}`);
    assert.doesNotMatch(result.displayName, ABSOLUTE);
    assert.equal(result.stereoStatus?.kind, kind);
    assert.equal(result.stereoPrefix, prefix);
    assert.doesNotMatch(result.explanation, /Assigned/);
  }
});

test('several centres in one group keep their descriptors as relative information', async () => {
  const absolute = await name(THREONINE, 'abs');
  const descriptors = absolute.stereoPrefix;
  assert.match(descriptors, /^\(.*,.*\)-$/);
  for (const [group, prefix] of [['&1', 'rac-'], ['or1', 'rel-']]) {
    const result = await name(THREONINE, group);
    assert.equal(result.stereoPrefix, `${prefix}${descriptors}`);
    assert.ok(result.estimatedName.startsWith(`${prefix}${descriptors}`), result.estimatedName);
  }
});

test('absolute plus racemic centres are not named with R/S', async () => {
  const smiles = smilesOf(editorBlock(Ket, rdkit, THREONINE, 'abs'));
  const block = editorBlock(Ket, rdkit, THREONINE, 'abs').replace(/MDLV30\/STEABS ATOMS=\(2 (\d+) (\d+)\)/, 'MDLV30/STEABS ATOMS=(1 $1)\nM  V30 MDLV30/STERAC1 ATOMS=(1 $2)');
  assert.match(block, /STERAC1/);
  const result = (await Nom.analyzeNomenclatureAndProperties(smiles, [], null, [block])).nomenclature;
  assert.equal(result.stereoStatus?.kind, 'mixed');
  assert.doesNotMatch(result.displayName, ABSOLUTE);
});

test('a meso compound in a racemic group is the one meso compound', async () => {
  const result = await name('C[C@H](O)[C@H](O)C', '&1');
  assert.deepEqual(result.stereodescriptors.map((d) => d.descriptor).sort(), ['R', 'S'], 'the fixture is the meso isomer');
  assert.equal(result.stereoStatus, undefined);
  assert.doesNotMatch(result.displayName, /rac-/);
});

test('a racemic glucose drawing does not get the D-sugar identity', async () => {
  const glucose = 'O=C[C@H](O)[C@@H](O)[C@H](O)[C@H](O)CO';
  assert.equal((await name(glucose, 'abs')).displayName, 'glucose');
  const result = await name(glucose, '&1');
  assert.match(result.estimatedName, /^rac-\(/);
  assert.doesNotMatch(result.displayName, /glucose/i);
});

test('a database name is not carried onto a drawing with a different stereo meaning', async () => {
  const block = editorBlock(Ket, rdkit, LEUCINE, '&1');
  const smiles = smilesOf(block);
  const identity = await Nom.analyzeNomenclatureAndProperties(smiles, [], null, [block]);
  const resolution = { query: 'L-leucine', title: 'L-leucine', smiles: LEUCINE, source: 'chebi' };
  const resolved = await Resolver.resolveStructureIdentity(smiles, identity, resolution);
  assert.equal(resolved.sourceIdentity, undefined);
  assert.match(resolved.nomenclature.displayName, /^rac-/);
  // A source that itself says "racemic" still applies.
  const racemic = await Resolver.resolveStructureIdentity(smiles, identity, { ...resolution, title: 'DL-leucine', smiles: `${LEUCINE} |&1:4|` });
  assert.equal(racemic.sourceIdentity?.resolvedName, 'DL-leucine');
});

test('changing only the stereo group changes the drawing identity', async () => {
  const ket = (stereoLabel) => JSON.stringify({ root: { nodes: [{ $ref: 'mol0' }] }, mol0: { type: 'molecule',
    atoms: [{ label: 'C', location: [0, 0, 0] }, { label: 'C', location: [1, 0, 0], stereoLabel }, { label: 'N', location: [1, 1, 0] }, { label: 'O', location: [2, 0, 0] }],
    bonds: [{ type: 1, atoms: [1, 0] }, { type: 1, atoms: [1, 2], stereo: 1 }, { type: 1, atoms: [1, 3] }] } });
  const [absolute, none, racemic, relative] = await Promise.all(['abs', undefined, '&1', 'or1'].map((label) => Identity.ketIdentityKey(ket(label))));
  assert.equal(absolute, none, 'absolute keys keep their earlier form');
  assert.equal(new Set([absolute, racemic, relative]).size, 3);
});
