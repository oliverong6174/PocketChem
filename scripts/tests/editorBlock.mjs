/** The V3000 block the app builds from an editor drawing; Ketcher labels every wedge origin with a stereo group. */
export function editorBlock(Ket, rdkit, smiles, group = 'abs') {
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
