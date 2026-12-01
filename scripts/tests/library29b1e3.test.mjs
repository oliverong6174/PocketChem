// Stage 29B-1E-3: visual reference collections. Expected structures, descriptors, geometries and labels are written here
// independently of the collection data; real molecules are compared with the bundled ChEBI index.
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import zlib from "node:zlib";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { closeEngine, getRdkit, loadModule } from "./engine.mjs";

let R, V, M, Route, Search, A, NH, Chair, Graph, Symbols, Art, Tables, rd, chebi;
before(async () => {
  R = await loadModule("/src/utils/library/registry.ts");
  V = await loadModule("/src/utils/library/visual/index.ts");
  M = await loadModule("/src/utils/library/visual/drawingMath.ts");
  Tables = await loadModule("/src/utils/library/visual/chebiStructures.ts");
  Route = await loadModule("/src/utils/library/route.ts");
  Search = await loadModule("/src/utils/library/search.ts");
  A = await loadModule("/src/utils/functionalGroups/analyzer.ts");
  NH = await loadModule("/src/utils/aromaticNH.ts");
  Chair = await loadModule("/src/utils/conformations/chair.ts");
  Graph = await loadModule("/src/utils/conformations/graph.ts");
  Symbols = await loadModule("/src/components/library/visual/Symbols.tsx");
  Art = await loadModule("/src/components/library/visual/VisualArt.tsx");
  rd = await getRdkit();
  const index = JSON.parse(zlib.gunzipSync(fs.readFileSync("public/data/chemical-names.index.json.gz")));
  chebi = new Map(index.r.map((r) => [r[0], r]));
});
after(async () => { await closeEngine(); });

const withMol = (smiles, run) => {
  const mol = rd.get_mol(smiles, JSON.stringify({ removeHs: false }));
  assert.ok(mol, `invalid SMILES ${smiles}`);
  try { return run(mol); } finally { mol.delete(); }
};
const canonical = (smiles) => { const mol = rd.get_mol(smiles); assert.ok(mol, `invalid SMILES ${smiles}`); try { return mol.get_smiles(); } finally { mol.delete(); } };
const has = (smiles, smarts) => withMol(smiles, (mol) => {
  const query = rd.get_qmol(smarts);
  try { return JSON.parse(mol.get_substruct_match(query) || "{}").atoms !== undefined; } finally { query.delete(); }
});
/** The ChEBI record's structure, with ring N–H put back where the packed SMILES omits it. */
const record = (id) => {
  const row = chebi.get(id);
  assert.ok(row, `no ChEBI record ${id}`);
  const restored = rd.get_mol(row[1]) ? null : NH.restoreAromaticNH(rd, row[1], row[4]);
  return restored?.smiles ?? NH.restoreAromaticNH(rd, row[1], row[4])?.smiles ?? row[1];
};
const ELEMENTS = { 1: "H", 6: "C", 7: "N", 8: "O", 15: "P", 16: "S", 17: "Cl", 35: "Br" };
const formula = (smiles) => withMol(smiles, (mol) => {
  const molecule = JSON.parse(mol.get_json()).molecules[0];
  const counts = {};
  for (const atom of molecule.atoms) {
    const symbol = ELEMENTS[atom.z ?? 6];
    counts[symbol] = (counts[symbol] ?? 0) + 1;
    if (atom.impHs) counts.H = (counts.H ?? 0) + atom.impHs;
  }
  return ["C", "H", "N", "O", "P", "S"].filter((k) => counts[k]).map((k) => `${k}${counts[k] > 1 ? counts[k] : ""}`).join("");
});
const charge = (smiles) => withMol(smiles, (mol) => JSON.parse(mol.get_json()).molecules[0].atoms.reduce((sum, a) => sum + (a.chg ?? 0), 0));
const cip = (smiles) => withMol(smiles, (mol) => JSON.parse(mol.get_stereo_tags()));
const items = (id) => V.collectionById(id).items;

describe("collections", () => {
  test("are valid and reference existing entries and tools", () => assert.deepEqual(V.validateCollections(), []));
  test("hold the eight collections with unique picture ids", () => {
    assert.deepEqual(V.COLLECTIONS.map((c) => c.id), ["functional-groups", "amino-acids", "molecular-geometries", "stereochemistry", "circuits-and-fields", "cell-structures", "molecular-biology", "metabolic-molecules"]);
    assert.deepEqual(V.COLLECTIONS.map((c) => c.items.length), [36, 20, 13, 13, 20, 14, 10, 27]);
    assert.equal(new Set(V.COLLECTIONS.flatMap((c) => c.items.map((i) => i.id))).size, 153);
    assert.equal(V.visualCount(), 153);
  });
  test("problems are detected", () => {
    const broken = [{ id: "x", label: "x", subjects: [], tags: [["a", "A"]], about: "", sources: [], items: [{ id: "n", name: "n", note: "n", entryId: "nope", tags: ["b"], art: { type: "entry" } }] }];
    const problems = V.validateCollections(broken).join("\n");
    for (const part of ["unknown Library entry", "unknown classification", "no structure", "is empty"]) assert.ok(problems.includes(part), part);
  });
  test("filter by collection, group, subject and words", () => {
    const ids = (query, filters) => V.searchVisuals(query, filters).map((f) => f.item.id);
    assert.deepEqual(ids("serine", { collection: "amino-acids" }), ["bc-aa-serine"]);
    assert.ok(ids("Ser", {}).includes("bc-aa-serine"));
    assert.deepEqual(ids("", { collection: "amino-acids", tag: "acidic" }).sort(), ["bc-aa-aspartic-acid", "bc-aa-glutamic-acid"]);
    assert.deepEqual(ids("", { collection: "amino-acids", tag: "basic" }).sort(), ["bc-aa-arginine", "bc-aa-histidine", "bc-aa-lysine"]);
    assert.deepEqual(ids("", { collection: "amino-acids", tag: "aromatic" }).sort(), ["bc-aa-histidine", "bc-aa-phenylalanine", "bc-aa-tryptophan", "bc-aa-tyrosine"]);
    assert.ok(ids("seesaw").includes("shape-ax4e1"));
    assert.deepEqual(ids("zzzz"), []);
    assert.ok(V.searchVisuals("", { subject: "physics" }).every((f) => f.collection.id === "circuits-and-fields"));
  });
  test("leave vocabulary search working and addresses unambiguous", () => {
    assert.equal(Search.searchLibrary("sulfonamide")[0].entry.id, "org-sulfonamide");
    assert.equal(Search.searchLibrary("alcohol")[0].entry.id, "org-alcohol");
    assert.equal(R.libraryEntry("visual"), undefined);
    assert.deepEqual(Route.parseLibraryHash("#/library/org-alcohol"), { entryId: "org-alcohol" });
    assert.deepEqual(Route.parseLibraryHash("#/library/visual"), { entryId: null, visual: { collectionId: null, itemId: null } });
    for (const collection of V.COLLECTIONS) for (const item of collection.items) {
      const hash = Route.visualHash(collection.id, item.id);
      assert.deepEqual(Route.parseLibraryHash(hash).visual, { collectionId: collection.id, itemId: item.id });
      assert.equal(Route.libraryHash(Route.parseLibraryHash(hash)), hash);
    }
  });
});

// name: [defining substructure of the drawing with every R replaced by methyl, name the app's analyzer gives the example or null]
const GROUPS = {
  "org-alkane": ["[CX4]", null], "org-alkene": ["[CX3]=[CX3]", "Alkene"], "org-alkyne": ["[CX2]#[CX2]", "Terminal alkyne"], "org-arene": ["c1ccccc1", "Benzene"],
  "org-haloalkane": ["[CX4][F,Cl,Br,I]", null], "org-alcohol": ["[CX4][OX2H]", "Primary alcohol"], "org-phenol": ["c[OX2H]", "Phenol"], "org-ether": ["[CX4][OX2][CX4]", "Ether"],
  "org-epoxide": ["C1OC1", "Epoxide"], "org-hemiacetal": ["[CX4]([OX2H])[OX2][#6]", null], "org-acetal": ["[CX4]([OX2]C)[OX2]C", "Acetal"],
  "org-aldehyde": ["[CX3H1](=O)[#6]", "Aldehyde"], "org-ketone": ["[#6][CX3](=O)[#6]", "Ketone"], "org-carboxylic-acid": ["[CX3](=O)[OX2H]", "Carboxylic acid"],
  "org-ester": ["[CX3](=O)[OX2]C", "Ester"], "org-acid-chloride": ["[CX3](=O)Cl", null], "org-acid-anhydride": ["[CX3](=O)O[CX3]=O", "Acid anhydride"],
  "org-amide": ["[CX3](=O)[NX3H2]", null], "org-carbamate": ["[NX3][CX3](=O)[OX2]C", "Carbamate"], "org-urea-group": ["[NX3][CX3](=O)[NX3]", null],
  "org-amine": ["[CX4][NX3H2]", "Primary amine"], "org-imine": ["[CX3]=[NX2]", null], "org-enamine": ["[CX3]=[CX3][NX3]", null], "org-nitrile": ["[CX2]#[NX1]", "Nitrile"],
  "org-nitro-group": ["[#6][N+](=O)[O-]", "Nitro"], "org-thiol": ["[CX4][SX2H]", "Thiol"], "org-sulfide": ["[#6][SX2][#6]", null], "org-disulfide": ["[#6]SS[#6]", "Disulfide"],
  "org-sulfoxide": ["[#6][SX3](=O)[#6]", "Sulfoxide"], "org-sulfone": ["[#6][SX4](=O)(=O)[#6]", "Sulfone"], "org-sulfonic-acid": ["[#6]S(=O)(=O)[OX2H]", "Sulfonic acid"],
  "org-sulfonamide": ["[#6]S(=O)(=O)[NX3]", "Sulfonamide"], "org-thioester": ["[CX3](=O)[SX2]C", "Thioester"], "org-phosphate-ester": ["COP(=O)(O)O", null],
  "org-phosphonate": ["[#6]P(=O)(O)O", null], "org-phosphoanhydride": ["P(=O)(O)OP=O", null],
};

describe("functional groups", () => {
  test("cover every listed group", () => assert.deepEqual(items("functional-groups").map((i) => i.id).sort(), Object.keys(GROUPS).sort()));
  test("generic drawings label each R, have valid valences and the defining bonds", () => {
    for (const [id, [smarts]] of Object.entries(GROUPS)) {
      const molecule = R.libraryEntry(id).molecule;
      assert.ok(molecule, id);
      if (molecule.kind !== "generic") { assert.ok(has(molecule.smiles, smarts), id); continue; }
      const [smiles, extension] = molecule.smiles.split(" ");
      const labels = extension.replace(/^\|\$|\$\|$/g, "").split(";");
      const stars = (smiles.match(/\*/g) ?? []).length;
      assert.equal(labels.filter(Boolean).length, stars, `${id}: one label per attachment point`);
      assert.ok(labels.filter(Boolean).every((l) => /^R(′|″|‴|[1-5])?$/.test(l)), `${id}: ${labels}`);
      assert.equal(new Set(labels.filter(Boolean)).size, stars, `${id}: labels are distinct`);
      // each label sits on an attachment atom, not on a real atom
      const atoms = withMol(molecule.smiles, (mol) => JSON.parse(mol.get_json()).molecules[0].atoms);
      labels.forEach((label, i) => { if (label) assert.equal(atoms[i].z, 0, `${id}: label ${label} is on atom ${i}`); });
      assert.ok(has(smiles.replace(/\*/g, "C"), smarts), `${id}: ${smiles} lacks ${smarts}`);
      assert.equal(R.transferableSmiles(R.libraryEntry(id)), null, `${id}: a generic drawing is not transferable`);
    }
  });
  test("the aldehyde keeps its hydrogen and the primary amine its two", () => {
    assert.ok(R.libraryEntry("org-aldehyde").molecule.smiles.includes("[H]"));
    assert.ok(has("CN", "[NX3H2]") && R.libraryEntry("org-amine").molecule.smiles.startsWith("*N "));
  });
  test("examples are real compounds from ChEBI that contain the group", async () => {
    const Structures = await loadModule("/src/utils/library/visual/entryStructures.ts");
    for (const [id, [smarts, detected]] of Object.entries(GROUPS)) {
      const molecule = R.libraryEntry(id).molecule;
      const example = molecule.exampleSmiles;
      if (id === "org-enamine") { assert.equal(example, undefined); continue; }
      assert.ok(example, `${id}: no example`);
      assert.equal(canonical(example), canonical(record(Structures.GROUP_EXAMPLE_CHEBI[id])), id);
      assert.ok(has(example, smarts), `${id}: example lacks ${smarts}`);
      if (detected) {
        const names = (await A.analyzeFunctionalGroupHierarchy(example)).functionalGroups.map((g) => g.name);
        assert.ok(names.includes(detected), `${id}: analyzer found ${names}`);
      }
    }
  });
});

// one-letter: [ChEBI id of the free L-amino acid, textbook descriptors]
const AMINO = {
  G: [15428, []], A: [16977, ["S"]], V: [16414, ["S"]], L: [15603, ["S"]], I: [17191, ["S", "S"]], P: [17203, ["S"]], M: [16643, ["S"]],
  F: [17295, ["S"]], W: [16828, ["S"]], Y: [17895, ["S"]], S: [17115, ["S"]], T: [16857, ["R", "S"]], C: [17561, ["R"]], N: [17196, ["S"]],
  Q: [18050, ["S"]], D: [17053, ["S"]], E: [16015, ["S"]], K: [18019, ["S"]], R: [16467, ["S"]], H: [15971, ["S"]],
};

describe("amino acids", () => {
  test("all twenty match their ChEBI L records, with the textbook configurations", () => {
    const found = items("amino-acids");
    assert.equal(found.length, 20);
    for (const item of found) {
      const one = item.note.split(" · ")[1];
      const [id, descriptors] = AMINO[one];
      const smiles = R.libraryEntry(item.entryId).molecule.smiles;
      // Tautomer of the neutral imidazole is a drawing choice, so compare without tautomer for histidine.
      if (one === "H") assert.equal(formula(smiles), "C6H9N3O2");
      else assert.equal(canonical(smiles), canonical(record(id)), item.name);
      const tags = (cip(smiles).CIP_atoms ?? []).map(([, tag]) => tag.replace(/[()]/g, "")).sort();
      assert.deepEqual(tags, [...descriptors].sort(), `${item.name} descriptors`);
      assert.ok(R.transferableSmiles(R.libraryEntry(item.entryId)), item.name);
    }
  });
  test("state codes, stereochemistry and pH conditions", () => {
    const fact = (id, label) => V.visualItem("amino-acids", id).facts.find(([l]) => l === label)[1];
    assert.equal(fact("bc-glycine", "Stereochemistry"), "Achiral");
    assert.equal(fact("bc-aa-cysteine", "Stereochemistry"), "L, R at Cα");
    assert.equal(fact("bc-aa-threonine", "Stereochemistry"), "L, (2S,3R)");
    assert.equal(fact("bc-aa-isoleucine", "Stereochemistry"), "L, (2S,3S)");
    assert.match(fact("bc-aa-lysine", "Net charge"), /^about \+1 .* pH 7\.4/);
    assert.match(fact("bc-aa-aspartic-acid", "Net charge"), /^about −1 /);
    assert.match(fact("bc-aa-histidine", "Net charge"), /^about 0 /);
    assert.match(V.visualItem("amino-acids", "bc-aa-proline").remarks[0], /secondary/);
    assert.match(V.collectionById("amino-acids").about, /not as peptide residues/);
  });
});

// [X, E, domain geometry, molecular geometry, ideal angles]
const SHAPES = [
  [2, 0, "linear", "linear", [180]], [3, 0, "trigonal planar", "trigonal planar", [120]], [2, 1, "trigonal planar", "bent", [120]],
  [4, 0, "tetrahedral", "tetrahedral", [109.5]], [3, 1, "tetrahedral", "trigonal pyramidal", [109.5]], [2, 2, "tetrahedral", "bent", [109.5]],
  [5, 0, "trigonal bipyramidal", "trigonal bipyramidal", [90, 120, 180]], [4, 1, "trigonal bipyramidal", "seesaw", [90, 120, 180]],
  [3, 2, "trigonal bipyramidal", "t-shaped", [90, 180]], [2, 3, "trigonal bipyramidal", "linear", [180]],
  [6, 0, "octahedral", "octahedral", [90, 180]], [5, 1, "octahedral", "square pyramidal", [90, 180]], [4, 2, "octahedral", "square planar", [90, 180]],
];

describe("molecular geometries", () => {
  test("give the right names, domains and ideal angles", () => {
    assert.equal(items("molecular-geometries").length, SHAPES.length);
    for (const [X, E, domain, shape, angles] of SHAPES) {
      const item = V.visualItem("molecular-geometries", `shape-ax${X}e${E}`);
      const fact = (label) => item.facts.find(([l]) => l === label)?.[1];
      assert.equal(fact("Electron-domain geometry").toLowerCase(), domain);
      assert.equal(fact("Molecular geometry").toLowerCase(), shape);
      assert.equal(fact("Bonding domains"), String(X));
      assert.equal(fact("Lone pairs on the central atom"), String(E));
      assert.deepEqual(fact("Ideal angles").split(", ").map((a) => parseFloat(a)), angles);
      assert.equal(item.art.X + item.art.E, X + E);
    }
    assert.equal(V.visualItem("molecular-geometries", "shape-ax4e1").facts[0][1], "AX₄E");
    assert.equal(V.visualItem("molecular-geometries", "shape-ax2e3").facts[0][1], "AX₂E₃");
  });
  test("do not claim one angle for every bent or pyramidal molecule", () => {
    const observed = (id) => V.visualItem("molecular-geometries", id).facts.find(([l]) => l === "Observed")?.[1];
    assert.match(observed("shape-ax2e2"), /104\.5/);
    assert.equal(observed("shape-ax2e1"), undefined);
    assert.match(V.visualItem("molecular-geometries", "shape-ax3e1").remarks.join(" "), /different amounts in different molecules/);
  });
  test("default views keep every bonded atom visible", async () => {
    const G = await loadModule("/src/utils/generalChem/vsepr28.ts");
    for (const [X, E] of SHAPES) {
      const [azimuth, elevation] = M.SHAPE_VIEW[`${X}:${E}`];
      const outcome = G.vseprGeometry(X, E);
      const points = M.uprightGeometry(outcome.value).atoms.map((p) => G.rotate(p, azimuth, elevation));
      const screen = [[0, 0], ...points.map((p) => [p[0], p[1]])];
      for (let i = 0; i < screen.length; i++) for (let j = i + 1; j < screen.length; j++) {
        assert.ok(Math.hypot(screen[i][0] - screen[j][0], screen[i][1] - screen[j][1]) > 0.35, `AX${X}E${E}: points ${i} and ${j} overlap`);
      }
    }
  });
});

describe("textbook poses", () => {
  test("upright poses are rigid rotations with the conventional direction vertical", async () => {
    const G = await loadModule("/src/utils/generalChem/vsepr28.ts");
    for (const [X, E] of SHAPES) {
      const ideal = G.vseprGeometry(X, E).value;
      const posed = M.uprightGeometry(ideal);
      for (const { i, j, deg } of ideal.angles) assert.ok(Math.abs(G.angleBetween(posed.atoms[i], posed.atoms[j]) - deg) < 1e-6, `AX${X}E${E}`);
    }
    const pose = (X, E) => M.uprightGeometry(G.vseprGeometry(X, E).value);
    assert.ok(pose(4, 0).atoms[0][1] > 0.999, "one bond of AX4 points up");
    assert.ok(pose(3, 1).lonePairs[0][1] > 0.999, "the NH3 lone pair points up");
    assert.ok(pose(2, 2).atoms.every((a) => Math.abs(a[2]) < 1e-9 && a[1] < 0), "water: both H in the page, below O");
    assert.ok(pose(6, 0).atoms[0][1] > 0.999 && pose(6, 0).atoms[1][1] < -0.999, "octahedral axis vertical");
    assert.ok(pose(5, 0).atoms[0][1] > 0.999, "axial bond of the bipyramid vertical");
  });
  test("primed R labels are drawn differently from R", () => {
    const svg = (label) => { const mol = rd.get_mol(M.drawableLabels(`*O* |$R;;${label}$|`)); try { return mol.get_svg(); } finally { mol.delete(); } };
    const drawings = ["R", "R′", "R″", "R‴"].map(svg);
    assert.equal(new Set(drawings).size, 4);
  });
});

/** Mirror image of a SMILES: swap every tetrahedral mark. */
const mirror = (smiles) => smiles.replace(/@@|@/g, (m) => (m === "@@" ? "@" : "@@"));
const panels = (id) => V.visualItem("stereochemistry", id).art.panels;

describe("stereochemistry", () => {
  test("constitutional isomers share a formula and differ in connectivity", () => {
    const [a, b] = panels("stereo-constitutional");
    assert.equal(formula(a.smiles), formula(b.smiles));
    assert.notEqual(canonical(a.smiles), canonical(b.smiles));
  });
  test("enantiomers are mirror images, diastereomers are not, the meso form is its own mirror image", () => {
    const [l, d] = panels("stereo-enantiomers");
    assert.equal(canonical(mirror(l.smiles)), canonical(d.smiles));
    const [t, allo] = panels("stereo-diastereomers");
    assert.equal(formula(t.smiles), formula(allo.smiles));
    assert.notEqual(canonical(t.smiles), canonical(allo.smiles));
    assert.notEqual(canonical(mirror(t.smiles)), canonical(allo.smiles));
    const [meso] = panels("stereo-meso");
    assert.equal(canonical(mirror(meso.smiles)), canonical(meso.smiles));
    assert.equal(cip(meso.smiles).CIP_atoms.length, 2);
    const [r, s] = panels("stereo-racemic");
    assert.equal(canonical(mirror(r.smiles)), canonical(s.smiles));
  });
  test("labelled descriptors are the ones the structures have", () => {
    const atoms = (smiles) => cip(smiles).CIP_atoms.map(([, tag]) => tag).sort().join("");
    assert.equal(atoms(panels("stereo-enantiomers")[0].smiles), "(S)");
    assert.equal(atoms(panels("stereo-enantiomers")[1].smiles), "(R)");
    assert.equal(atoms(panels("stereo-rs")[0].smiles), "(S)");
    assert.equal(atoms(panels("stereo-meso")[0].smiles), "(R)(S)");
    assert.equal(atoms(panels("stereo-racemic")[0].smiles), "(R)");
    const [e, z] = panels("stereo-ez");
    assert.match(JSON.stringify(cip(e.smiles).CIP_bonds), /\(E\)/);
    assert.match(JSON.stringify(cip(z.smiles).CIP_bonds), /\(Z\)/);
  });
  test("the Fischer drawing is R when horizontal bonds point forward and vertical bonds back", () => {
    const priority = { OH: 1, CHO: 2, "CH₂OH": 3, H: 4 };
    const g = M.D_GLYCERALDEHYDE;
    assert.equal(g.right, "OH");
    const at = { [g.top]: [0, 1, -0.7], [g.bottom]: [0, -1, -0.7], [g.left]: [-1, 0, 0.7], [g.right]: [1, 0, 0.7] };
    const [a, b, c, d] = Object.keys(at).sort((x, y) => priority[x] - priority[y]).map((k) => at[k]);
    const sub = (u, v) => u.map((x, i) => x - v[i]);
    const [p, q, s] = [sub(a, d), sub(b, d), sub(c, d)];
    const triple = p[0] * (q[1] * s[2] - q[2] * s[1]) - p[1] * (q[0] * s[2] - q[2] * s[0]) + p[2] * (q[0] * s[1] - q[1] * s[0]);
    assert.ok(triple < 0, "negative triple product of the three highest priorities seen from the lowest means R");
    assert.deepEqual(cip(panels("stereo-fischer")[0].smiles).CIP_atoms.map(([, tag]) => tag), ["(R)"]);
  });
  test("Haworth faces follow the D-glucose Fischer projection", () => {
    // D-glucose Fischer: C2 right, C3 left, C4 right. Right in Fischer is below the ring; CH2OH of a D sugar is above.
    const fromFischer = { 2: "down", 3: "up", 4: "down", 5: "up" };
    for (const [anomer, c1] of [["alpha", "down"], ["beta", "up"]]) {
      const faces = Object.fromEntries(M.haworthGlucose(anomer).map((s) => [s.carbon, s.face]));
      assert.deepEqual(faces, { 1: c1, ...fromFischer }, anomer);
    }
    const [alpha, beta] = V.visualItem("stereochemistry", "stereo-haworth").art.panels;
    assert.equal(canonical(alpha.smiles), canonical(record(17925)));
    assert.equal(canonical(beta.smiles), canonical(record(15903)));
  });
  test("Newman angles are staggered, eclipsed, anti and gauche as labelled", () => {
    const dihedral = (c) => Math.min((c.rear[0][0] - c.front[0][0] + 360) % 360, (c.front[0][0] - c.rear[0][0] + 360) % 360);
    assert.deepEqual(M.NEWMAN_ETHANE.map((c) => [c.label, dihedral(c)]), [["Staggered", 60], ["Eclipsed", 0]]);
    assert.deepEqual(M.NEWMAN_BUTANE.map((c) => [c.label, dihedral(c)]), [["Anti", 180], ["Gauche", 60]]);
    for (const c of M.NEWMAN_BUTANE) assert.deepEqual([c.front[0][1], c.rear[0][1]], ["CH₃", "CH₃"]);
  });
  test("a chair flip swaps axial and equatorial and keeps up as up", () => {
    const graph = Graph.buildConformationGraph(rd, "CC1CCCCC1");
    const ring = Chair.findChairCandidates(graph.graph).find((c) => c.eligible);
    const model = Chair.buildChairModel(rd, graph.graph, ring.ring);
    const [a, b] = [false, true].map((flipped) => Chair.buildConformer(model, flipped).substituents.find((s) => !s.slot.isHydrogen));
    assert.equal(a.slot.face, b.slot.face);
    assert.notEqual(a.orientation, b.orientation);
  });
});

// entry id: [ChEBI id, formula of the neutral drawing written independently]
const MOLECULES = {
  "bc-atp": [15422, "C10H16N5O13P3"], "bc-adp": [16761, "C10H15N5O10P2"], "bc-amp": [16027, "C10H14N5O7P"], "bc-camp": [17489, "C10H12N5O6P"], "bc-cgmp": [16356, "C10H12N5O7P"],
  "bc-nad": [15846, "C21H28N7O14P2"], "bc-nadh": [16908, "C21H29N7O14P2"], "bc-nadp": [18009, "C21H29N7O17P3"], "bc-nadph": [16474, "C21H30N7O17P3"],
  "bc-fad": [16238, "C27H33N9O15P2"], "bc-fadh2": [17877, "C27H35N9O15P2"], "bc-fmn": [17621, "C17H21N4O9P"], "bc-coenzyme-a": [15346, "C21H36N7O16P3S"], "bc-acetyl-coa": [15351, "C23H38N7O17P3S"],
  "bc-glutathione": [16856, "C10H17N3O6S"], "bc-spermidine": [16610, "C7H19N3"], "bc-spermine": [15746, "C10H26N4"], "bc-d-glucose": [42758, "C6H12O6"], "bc-fructose": [48095, "C6H12O6"],
  "bc-pyruvic-acid": [32816, "C3H4O3"], "bc-lactate": [422, "C3H6O3"], "bc-citric-acid": [30769, "C6H8O7"], "bc-alpha-ketoglutaric-acid": [30915, "C5H6O5"],
  "bc-succinate": [15741, "C4H6O4"], "bc-fumarate": [18012, "C4H4O4"], "bc-malate": [30797, "C4H6O5"], "bc-oxaloacetate": [30744, "C4H4O5"],
};

describe("metabolic molecules", () => {
  test("each is the named ChEBI compound, with its stereochemistry", () => {
    assert.deepEqual(items("metabolic-molecules").map((i) => i.id).sort(), Object.keys(MOLECULES).sort());
    for (const [id, [chebiId, expected]] of Object.entries(MOLECULES)) {
      const smiles = R.libraryEntry(id).molecule.smiles;
      assert.equal(canonical(smiles), canonical(record(chebiId)), id);
      assert.equal(formula(smiles), expected, id);
      assert.equal(R.transferableSmiles(R.libraryEntry(id)), smiles);
    }
  });
  test("oxidised and reduced cofactors differ as they should", () => {
    const smiles = (id) => R.libraryEntry(id).molecule.smiles;
    for (const id of ["bc-nad", "bc-nadp"]) { assert.equal(charge(smiles(id)), 1, id); assert.ok(has(smiles(id), "[n+]1ccccc1") || has(smiles(id), "[n+]1cccc(C(N)=O)c1"), id); }
    for (const id of ["bc-nadh", "bc-nadph"]) { assert.equal(charge(smiles(id)), 0, id); assert.ok(has(smiles(id), "NC(=O)C1=CN([CX4])C=C[CH2]1"), id); }
    assert.equal(parseInt(formula(smiles("bc-fadh2")).match(/H(\d+)/)[1]) - parseInt(formula(smiles("bc-fad")).match(/H(\d+)/)[1]), 2);
    assert.ok(has(smiles("bc-coenzyme-a"), "[SX2H]"));
    assert.ok(has(smiles("bc-acetyl-coa"), "[CH3]C(=O)SCC"));
  });
  test("the generated ChEBI table agrees with the bundled index", () => {
    for (const [id, row] of Object.entries(Tables.CHEBI)) {
      assert.equal(row.formula, chebi.get(Number(id))[4], id);
      assert.equal(canonical(row.smiles), canonical(record(Number(id))), id);
    }
  });
});

describe("original drawings", () => {
  const render = (element) => renderToStaticMarkup(element);
  const text = (markup) => markup.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  const REQUIRED = {
    "field-lines": ["+", "−"], equipotentials: ["equipotential", "field line"], "wire-field": ["current I out", "B"], lenz: ["induced B", "anticlockwise", "north pole"],
    superposition: ["In phase", "sum: zero"], "reflect-refract": ["θᵣ = 45°", "θ₂ ≈ 28°", "normal"],
    "plasma-membrane": ["hydrophilic head", "fatty-acid tails"], nucleus: ["nuclear pore", "nucleolus"], nucleolus: ["no membrane"], mitochondrion: ["crista", "matrix", "intermembrane space"],
    chloroplast: ["granum", "stroma", "thylakoid"], ribosome: ["60S; bacteria 50S", "40S; bacteria 30S"], "rough-er": ["ribosomes on the", "lumen"], "smooth-er": ["no ribosomes"],
    golgi: ["cis face", "trans face"], lysosome: ["pH about 5", "hydrolases"], peroxisome: ["catalase", "single membrane"], cytoskeleton: ["7 nm", "10 nm", "25 nm"],
    chromosome: ["centromere", "sister chromatids", "telomere"], nucleosome: ["H2A, H2B, H3, H4", "linker DNA", "histone H1"],
    "double-helix": ["antiparallel", "right-handed", "A–T, G–C"], replication: ["leading strand", "Okazaki fragments", "RNA primer"], transcription: ["template strand", "coding strand"],
    translation: ["E", "P", "A", "mRNA"], splicing: ["intron", "exon 3"], "dna-methylation": ["unmethylated CpG", "cytosine C5"], "histone-modification": ["methyl: active or", "repressed, by site"],
    "chromatin-states": ["Euchromatin", "Heterochromatin"], imprinting: ["example only"], "x-inactivation": ["random choice", "maternal X silent", "paternal X silent"],
  };
  test("every diagram renders with its scientific labels and a spoken description", () => {
    const used = V.COLLECTIONS.flatMap((c) => c.items).filter((i) => i.art.type === "diagram").map((i) => i.art.diagram);
    for (const [id, labels] of Object.entries(REQUIRED)) {
      assert.ok(used.includes(id), `${id} is in no collection`);
      const markup = render(createElement(Art.VisualDiagram, { id }));
      assert.match(markup, /aria-label="[^"]{20,}"/, id);
      assert.ok(!markup.includes("NaN"), id);
      for (const label of labels) assert.ok(text(markup).includes(label), `${id}: ${label}`);
    }
    for (const id of ["fischer", "haworth", "newman-ethane", "newman-butane"]) assert.ok(!render(createElement(Art.VisualDiagram, { id })).includes("NaN"), id);
  });
  test("every circuit symbol renders", () => {
    const symbols = items("circuits-and-fields").filter((i) => i.art.type === "symbol").map((i) => i.art.symbol);
    assert.equal(symbols.length, 14);
    for (const symbol of symbols) assert.match(render(createElement(Symbols.CircuitSymbol, { symbol })), /<svg[^>]+aria-label="[^"]{6,}"/, symbol);
  });
  test("the computed curves behave physically", () => {
    const charges = [{ x: 110, y: 110, q: 1 }, { x: 230, y: 110, q: -1 }];
    const line = M.fieldLine(charges, [123, 110], 340, 220);
    assert.ok(Math.hypot(line.at(-1)[0] - 230, line.at(-1)[1] - 110) < 14, "the axial line ends on the negative charge");
    const radii = M.equipotentialRadii(96, 5);
    radii.forEach((r, i) => assert.ok(Math.abs(96 / r - (5 - i)) < 1e-9));
    for (const t of [0.3, 1.9, 4]) { assert.ok(Math.abs(M.superpose(t, Math.PI)) < 1e-9); assert.ok(Math.abs(M.superpose(t, 0) - 2 * Math.sin(t)) < 1e-9); }
    // current out of the page: at the top of the circle B points left
    const [dx, dy] = M.wireFieldDirection(90);
    assert.ok(dx < -0.99 && Math.abs(dy) < 1e-9);
  });
});
