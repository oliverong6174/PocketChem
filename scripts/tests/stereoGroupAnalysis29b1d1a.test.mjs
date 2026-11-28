// Stage 29B-1D-1A: an enhanced stereo group in the editor drawing makes RDKit write V3000, which the
// analysis parsers read as an empty molecule (no stereocentres, no atom annotation).
// Expected descriptors are the literature CIP assignments, keyed by atom position in the SMILES.
import { before, after, test } from 'node:test';
import assert from 'node:assert/strict';
import { loadEngine, loadModule, getRdkit, closeEngine } from './engine.mjs';

let Ket, Chir, Ann, Nom, Graph, rdkit;
before(async () => {
  await loadEngine();
  [Ket, Chir, Ann, Nom, Graph] = await Promise.all(['/src/utils/ketcherKet.ts', '/src/utils/chiralityUtils.ts', '/src/utils/moleculeAnnotation.ts',
    '/src/utils/nomenclature/nomenclatureEngine.ts', '/src/utils/conformations/graph.ts'].map(loadModule));
  rdkit = await getRdkit();
});
after(closeEngine);

/** The V3000 block the app builds from an editor drawing; Ketcher labels every wedge origin with a stereo group. */
function editorBlock(smiles, group = 'abs') {
  const mol = rdkit.get_mol(smiles);
  mol.set_new_coords();
  const lines = mol.get_molblock().split('\n');
  mol.delete();
  const atomCount = Number(lines[3].slice(0, 3)), bondCount = Number(lines[3].slice(3, 6));
  const bonds = lines.slice(4 + atomCount, 4 + atomCount + bondCount).map((line) => {
    const [a, b, type, stereo] = [0, 3, 6, 9].map((at) => Number(line.slice(at, at + 3)));
    return { type, atoms: [a - 1, b - 1], ...(stereo === 1 || stereo === 6 ? { stereo } : {}) };
  });
  const wedged = new Set(bonds.filter((bond) => bond.stereo).map((bond) => bond.atoms[0]));
  const atoms = lines.slice(4, 4 + atomCount).map((line, i) => {
    const [x, y, z, label] = line.trim().split(/\s+/);
    return { label, location: [Number(x), Number(y), Number(z)], ...(group && wedged.has(i) ? { stereoLabel: group } : {}) };
  });
  return Ket.ketMoleculeToV3000({ type: 'molecule', atoms, bonds });
}

const CASES = [
  ['glycine', 'NCC(=O)O', {}],
  ['L-alanine', 'C[C@H](N)C(=O)O', { 1: 'S' }],
  ['L-leucine', 'CC(C)C[C@H](N)C(=O)O', { 4: 'S' }],
  ['D-leucine', 'CC(C)C[C@@H](N)C(=O)O', { 4: 'R' }],
  ['L-cysteine', 'N[C@@H](CS)C(=O)O', { 1: 'R' }],
  ['L-threonine', 'C[C@@H](O)[C@H](N)C(=O)O', { 1: 'R', 3: 'S' }],
  ['L-isoleucine', 'CC[C@H](C)[C@H](N)C(=O)O', { 2: 'S', 4: 'S' }],
  ['D-glucose (open chain)', 'O=C[C@H](O)[C@@H](O)[C@H](O)[C@H](O)CO', { 2: 'R', 4: 'S', 6: 'R', 8: 'R' }],
  ['alpha-D-glucopyranose', 'OC[C@H]1O[C@H](O)[C@H](O)[C@@H](O)[C@@H]1O', { 2: 'R', 4: 'S', 6: 'R', 8: 'S', 10: 'S' }],
  ['beta-D-glucopyranose', 'OC[C@H]1O[C@@H](O)[C@H](O)[C@@H](O)[C@@H]1O', { 2: 'R', 4: 'R', 6: 'R', 8: 'S', 10: 'S' }],
  ['benzene', 'c1ccccc1', {}],
  ['leucine, unspecified', 'CC(C)CC(N)C(=O)O', { 4: 'unknown' }],
  ['glucopyranose, unspecified', 'OCC1OC(O)C(O)C(O)C1O', { 2: 'unknown', 4: 'unknown', 6: 'unknown', 8: 'unknown', 10: 'unknown' }],
];

const centres = async (source) => Object.fromEntries((await Chir.analyzeChirality(source, source)).map((c) => [c.atomIndex, c.configuration]));

for (const [name, smiles, expected] of CASES) {
  test(`${name}: stereocentres of the editor drawing`, async () => {
    const block = editorBlock(smiles);
    assert.deepEqual(await centres(block), expected);
    const results = await Chir.analyzeChirality(smiles, block);
    assert.ok(results.every((c) => !c.stereoGroup), 'absolute and unspecified centres carry no group qualifier');
  });
}

test('racemic and relative groups stay distinct from absolute stereochemistry', async () => {
  for (const [group, kind, word] of [['&1', 'racemic', /racemic/i], ['or1', 'relative', /relative/i]]) {
    const [centre] = await Chir.analyzeChirality('x', editorBlock('CC(C)C[C@H](N)C(=O)O', group));
    assert.equal(centre.configuration, 'S', 'the drawn descriptor is kept');
    assert.equal(centre.stereoGroup, kind);
    assert.match(centre.label, word);
    assert.match(centre.configurationExplanation, word);
  }
});

test('a long stereo group (wrapped V3000 line) is read completely', async () => {
  const smiles = 'N' + '[C@@H](C)C(=O)N'.repeat(12) + 'C' + '[C@@H](C)C(=O)N'.repeat(6) + 'C';
  const block = editorBlock(smiles, '&1');
  const mol = rdkit.get_mol(block);
  const written = mol.get_molblock();
  mol.delete();
  assert.match(written, /MDLV30\/STERAC.*-\r?\n/, 'RDKit wraps this group over two lines');
  const { stereoGroupKinds } = await loadModule('/src/utils/v2000Molblock.ts');
  assert.equal(stereoGroupKinds(written).size, 18);
});

test('annotation, naming and conformation coordinates survive a stereo group', async () => {
  const block = editorBlock('CC(C)C[C@H](N)C(=O)O');
  assert.equal((await Ann.getMoleculeAnnotation(block)).atoms.length, 9);
  const identity = await Nom.analyzeNomenclatureAndProperties(block, [], null);
  assert.equal(identity.properties.molecularFormula, 'C6H13NO2');
  const built = Graph.buildConformationGraph(rdkit, block);
  assert.equal(built.ok && built.graph.coordsSource, 'input');
});
