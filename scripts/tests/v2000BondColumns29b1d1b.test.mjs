// Stage 29B-1D-1B: V2000 bond lines are fixed 3-column fields, so above 99 atoms neighbouring numbers touch
// ("100101  1"). Splitting on whitespace lost or invented bonds. Expected values come from the input itself:
// RDKit's reading of the SMILES, in which every alanine alpha carbon is explicitly specified.
import { before, after, test } from 'node:test';
import assert from 'node:assert/strict';
import { loadEngine, loadModule, getRdkit, closeEngine } from './engine.mjs';

let Chir, Ann, Block, rdkit;
before(async () => {
  await loadEngine();
  [Chir, Ann, Block] = await Promise.all(['/src/utils/chiralityUtils.ts', '/src/utils/moleculeAnnotation.ts', '/src/utils/v2000Molblock.ts'].map(loadModule));
  rdkit = await getRdkit();
});
after(closeEngine);

const oligoAlanine = (n) => 'N' + '[C@@H](C)C(=O)N'.repeat(n - 1) + '[C@@H](C)C(=O)O';

test('touching atom numbers are read by column', () => {
  assert.deepEqual(Block.v2000BondFields('100101  1  0'), [100, 101, 1, 0]);
  assert.deepEqual(Block.v2000BondFields('  1  2  2'), [1, 2, 2, 0]);
});

// 19 residues stay under 100 atoms; 20, 30 and 45 cross it.
for (const residues of [5, 19, 20, 30, 45]) {
  test(`alanine ${residues}-mer: every specified centre and every bond`, async () => {
    const smiles = oligoAlanine(residues);
    const mol = rdkit.get_mol(smiles);
    const specified = JSON.parse(mol.get_stereo_tags()).CIP_atoms.map(([atom]) => atom).sort((a, b) => a - b);
    const bonds = JSON.parse(mol.get_json()).molecules[0].bonds.length;
    mol.delete();
    assert.equal(specified.length, residues, 'the input specifies one centre per residue');
    const found = await Chir.analyzeChirality(smiles);
    assert.deepEqual(found.map((centre) => centre.atomIndex), specified);
    assert.ok(found.every((centre) => centre.configuration === 'S'));
    const unspecified = await Chir.analyzeChirality(smiles.replace(/@/g, ''));
    assert.deepEqual(unspecified.map((centre) => centre.atomIndex), specified, 'the same centres when no configuration is drawn');
    assert.equal((await Ann.getMoleculeAnnotation(smiles)).bonds.length, bonds);
  });
}
