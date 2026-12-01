// Stage 29B-1E-1: the PocketChem Library registry, search, routes, illustrations and shortcut.
// Expected structures, constants and equation checks are written here independently of the entry data.
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { closeEngine, getRdkit, loadModule } from "./engine.mjs";

let R, Q, Route, C, S, D, Search, Sh, rd;
before(async () => {
  R = await loadModule("/src/utils/library/registry.ts");
  Q = await loadModule("/src/utils/library/search.ts");
  Route = await loadModule("/src/utils/library/route.ts");
  D = await loadModule("/src/utils/library/diagramMath.ts");
  C = await loadModule("/src/utils/concepts/conceptIndex.ts");
  S = await loadModule("/src/navigation/subjects.ts");
  Search = await loadModule("/src/utils/concepts/search.ts");
  Sh = await loadModule("/src/utils/shortcuts/definitions.ts");
  rd = await getRdkit();
});
after(async () => { await closeEngine(); });

const SUBJECT_IDS = ["organic", "general", "physics", "biology", "biochemistry"];
const entry = (id) => { const e = R.libraryEntry(id); assert.ok(e, `missing entry ${id}`); return e; };
const names = (query, options) => Q.searchLibrary(query, options).map((r) => r.entry.name);
const ids = (query, options) => Q.searchLibrary(query, options).map((r) => r.entry.id);
const canonical = (smiles) => { const m = rd.get_mol(smiles); assert.ok(m, `invalid SMILES ${smiles}`); try { return m.get_smiles(); } finally { m.delete(); } };
const has = (smiles, smarts) => {
  const m = rd.get_mol(smiles), q = rd.get_qmol(smarts);
  try { return JSON.parse(m.get_substruct_match(q) || "{}").atoms !== undefined; } finally { m.delete(); q.delete(); }
};
/** Hill formula from RDKit's own descriptors. */
const formula = (smiles) => {
  const m = rd.get_mol(smiles);
  try {
    const mol = JSON.parse(m.get_json()).molecules[0];
    const counts = {};
    const table = { 1: "H", 6: "C", 7: "N", 8: "O", 15: "P", 16: "S" };
    for (const atom of mol.atoms) {
      const z = atom.z ?? 6; counts[table[z]] = (counts[table[z]] ?? 0) + 1;
      const implicit = atom.impHs ?? 0; if (implicit) counts.H = (counts.H ?? 0) + implicit;
    }
    return ["C", "H", "N", "O", "P", "S"].filter((k) => counts[k]).map((k) => `${k}${counts[k] > 1 ? counts[k] : ""}`).join("");
  } finally { m.delete(); }
};

describe("registry", () => {
  test("is internally valid", () => assert.deepEqual(R.validateLibrary(), []));
  test("holds a representative collection with unique ids and names", () => {
    assert.ok(R.LIBRARY.length >= 100, String(R.LIBRARY.length));
    assert.equal(new Set(R.LIBRARY.map((e) => e.id)).size, R.LIBRARY.length);
    const lower = R.LIBRARY.map((e) => Q.normalizeLibraryText(e.name));
    assert.deepEqual(lower.filter((n, i) => lower.indexOf(n) !== i), []);
  });
  test("covers every subject", () => {
    for (const subject of SUBJECT_IDS) assert.ok(R.LIBRARY.filter((e) => e.subjects.includes(subject)).length >= 18, subject);
    assert.ok(entry("gc-equilibrium").subjects.includes("biochemistry"));
    assert.ok(entry("gc-gibbs").subjects.includes("general") && entry("gc-gibbs").subjects.includes("biochemistry"));
  });
  test("reuses concept names and definitions instead of copying them", () => {
    let reused = 0;
    for (const e of R.LIBRARY) {
      const concept = C.getConcept(e.id);
      if (!concept) continue;
      reused += 1;
      assert.equal(e.name, concept.name);
      assert.equal(e.definition, concept.summary);
    }
    assert.ok(reused >= 60, String(reused));
  });
  test("no added entry restates an included concept under its name or alias", () => {
    const taken = new Map();
    for (const e of R.LIBRARY) { const c = C.getConcept(e.id); if (c) taken.set(Q.normalizeLibraryText(c.name), c.id); }
    for (const e of R.LIBRARY) if (!C.getConcept(e.id)) assert.equal(taken.get(Q.normalizeLibraryText(e.name)), undefined, e.id);
  });
  test("categories are known, labelled and each in use", () => {
    const used = new Set(R.LIBRARY.map((e) => e.category));
    assert.deepEqual([...used].filter((c) => !(c in R.CATEGORY_LABEL)), []);
    assert.deepEqual(R.usedCategories().filter((c) => !used.has(c)), []);
    assert.equal(R.usedCategories().length, used.size);
  });
  test("problems are detected", () => {
    const good = R.LIBRARY[0];
    const problems = R.validateLibrary([good, good, { ...good, id: "x y", subjects: [], category: "nonsense", related: ["ghost"], destinations: [{ subject: "physics", toolId: "nope" }], definition: "" }]).join("\n");
    for (const needle of ["duplicate", "stable id", "subject", "category", "ghost", "destination", "empty"]) assert.ok(problems.includes(needle), needle);
  });
  test("every destination is a real tool and the named links point where they should", () => {
    for (const e of R.LIBRARY) for (const d of e.destinations ?? []) assert.ok(C.isValidDestination(d), `${e.id} ${d.toolId}`);
    const to = (id) => (entry(id).destinations ?? []).map((d) => `${d.subject}/${d.toolId}`);
    assert.ok(to("org-aromaticity").includes("organic/analysis"));
    assert.ok(to("org-pka").includes("general/gcAcidBase") || to("org-pka").includes("organic/analysis"));
    assert.ok(to("bc-enzyme-kinetics").includes("biochemistry/bcEnzymes"));
    assert.ok(to("ph-capacitance").includes("physics/phRc"));
  });
  test("equations define their symbols", () => {
    const withEquations = R.LIBRARY.filter((e) => e.equation);
    assert.ok(withEquations.length >= 15);
    for (const e of withEquations) {
      assert.ok(e.equation.text.length > 0 && e.equation.variables.length > 0, e.id);
      for (const v of e.equation.variables) assert.ok(v.symbol && v.meaning, e.id);
    }
  });
  test("constants match independently written values and cite a checked source", () => {
    const expected = { "ph-speed-of-light": "299 792 458", "gc-planck-constant": "6.626 070 15 × 10⁻³⁴", "ph-elementary-charge": "1.602 176 634 × 10⁻¹⁹", "gc-boltzmann-constant": "1.380 649 × 10⁻²³", "gc-avogadro-constant": "6.022 140 76 × 10²³", "gc-gas-constant": "8.314 462 618", "gc-faraday-constant": "96 485.332 12", "ph-vacuum-permittivity": "8.854 188 × 10⁻¹²", "ph-vacuum-permeability": "1.256 637 × 10⁻⁶" };
    for (const [id, value] of Object.entries(expected)) {
      const e = entry(id);
      assert.equal(e.category, "constant", id);
      assert.ok(e.value.includes(value), `${id}: ${e.value}`);
    }
    for (const e of R.LIBRARY) for (const source of e.sources ?? []) assert.ok(source.title && source.ref && source.retrieved, e.id);
  });
  test("equation text is the standard form", () => {
    const forms = { "gc-ideal-gas": "PV = nRT", "gc-gibbs": "ΔG = ΔH − TΔS", "ph-capacitance": "C = Q/V", "ph-momentum": "p = mv", "ph-refraction": "n₁ sin θ₁ = n₂ sin θ₂", "bc-enzyme-kinetics": "v = Vmax[S] / (Km + [S])", "ph-force": "F = ma", "ph-kinetic-energy": "K = ½mv²", "ph-wave-speed": "v = fλ" };
    for (const [id, text] of Object.entries(forms)) assert.ok(entry(id).equation.text.includes(text), `${id}: ${entry(id).equation?.text}`);
  });
});

describe("illustrations", () => {
  // Independent definitions: [example compound that must carry the group, SMARTS the drawn generic structure must satisfy].
  const GROUPS = {
    "org-alcohol": ["CCO", "[#0][OX2H]"],
    "org-ether": ["CCOCC", "[#0][OX2][#0]"],
    "org-amine": ["CCN", "[#0][NX3H2]"],
    "org-haloalkane": ["CCBr", "[#0][F,Cl,Br,I,#0]"],
    "org-thiol": ["CCS", "[#0][SX2H]"],
    "org-alkene": ["C=C", "C=C"],
    "org-alkyne": ["C#C", "C#C"],
    "org-aldehyde": ["CC=O", "[#0][CX3H1]=O"],
    "org-ketone": ["CC(C)=O", "[#0]C(=O)[#0]"],
    "org-carboxylic-acid": ["CC(=O)O", "[#0]C(=O)[OH]"],
    "org-ester": ["CC(=O)OCC", "[#0]C(=O)O[#0]"],
    "org-amide": ["CC(N)=O", "[#0]C(=O)N"],
    "org-acid-chloride": ["CC(=O)Cl", "[#0]C(=O)Cl"],
    "org-nitrile": ["CC#N", "[#0]C#N"],
    "org-arene": ["c1ccccc1", "c1ccccc1"],
    "org-phenol": ["Oc1ccccc1", "c[OX2H]"],
    "org-alkane": ["CC", "[#0][CX4]"],
  };
  test("the originally illustrated functional groups keep correct structures", () => {
    const groups = R.LIBRARY.filter((e) => e.category === "functionalGroup" && e.molecule);
    // Stage 29B-1E-3 illustrated the remaining groups; library29b1e3.test.mjs holds their expectations.
    for (const [id, spec] of Object.entries(GROUPS)) {
      const e = groups.find((g) => g.id === id);
      assert.ok(e, id);
      assert.ok(has(e.molecule.smiles, spec[1]), `${e.id} drawing ${e.molecule.smiles}`);
      assert.ok(e.molecule.exampleSmiles, e.id);
      assert.equal(canonical(e.molecule.exampleSmiles), canonical(spec[0]), e.id);
    }
  });
  test("generic structures are marked generic and give no transferable molecule", () => {
    for (const e of R.LIBRARY.filter((x) => x.molecule)) {
      const generic = e.molecule.smiles.includes("*");
      assert.equal(e.molecule.kind === "generic", generic, e.id);
      assert.equal(R.transferableSmiles(e), generic ? null : e.molecule.smiles, e.id);
      canonical(e.molecule.smiles);
      assert.equal(e.value && e.category !== "constant", undefined, e.id);
    }
  });
  test("every R position carries a label and the aldehyde hydrogen is drawn", () => {
    for (const e of R.LIBRARY.filter((x) => x.molecule?.kind === "generic")) {
      const [body, extension] = e.molecule.smiles.split(" ");
      const atoms = body.match(/\*|\[H\]|\[N\+\]|\[O-\]|Cl|Br|[CNOSPF]/g);
      const labels = extension.slice(2, -2).split(";");
      assert.equal(labels.length, atoms.length, `${e.id}: one label slot per atom`);
      atoms.forEach((atom, i) => assert.equal(Boolean(labels[i]), atom === "*", `${e.id}: atom ${i} (${atom})`));
    }
    assert.ok(entry("org-aldehyde").molecule.smiles.includes("[H]"));
  });
  test("concrete molecules are the named compounds", () => {
    const expected = {
      "bc-glycine": ["C2H5NO2", "NCC(=O)O"],
      "bc-l-alanine": ["C3H7NO2", "C[C@H](N)C(=O)O"],
      "bc-d-glucose": ["C6H12O6", "OC[C@@H](O)[C@@H](O)[C@H](O)[C@@H](O)C=O"],
      "bc-pyruvic-acid": ["C3H4O3", "CC(=O)C(=O)O"],
      "bc-citric-acid": ["C6H8O7", "OC(=O)CC(O)(C(=O)O)CC(=O)O"],
      "bc-atp": ["C10H16N5O13P3", "Nc1ncnc2c1ncn2[C@@H]1O[C@H](COP(=O)(O)OP(=O)(O)OP(=O)(O)O)[C@@H](O)[C@H]1O"],
    };
    for (const [id, [hill, smiles]] of Object.entries(expected)) {
      const e = entry(id);
      assert.equal(e.molecule.kind, "concrete", id);
      assert.equal(formula(e.molecule.smiles), hill, id);
      assert.equal(canonical(e.molecule.smiles), canonical(smiles), `${id} stereochemistry or connectivity`);
    }
  });
  test("diagram curves follow their equations", () => {
    assert.ok(Math.abs(D.michaelisMenten(1, 1, 10) - 5) < 1e-12);
    assert.ok(Math.abs(D.michaelisMenten(9, 1, 10) - 9) < 1e-12);
    // Air into glass at 45°: sin(r) = sin(45°)/1.5, so r = 28.13°.
    assert.ok(Math.abs(D.refractionAngleDeg(45, 1, 1.5) - 28.126) < 0.01);
    assert.equal(D.refractionAngleDeg(60, 1.5, 1), null);
    const known = ["energy-profile", "michaelis-menten", "refraction", "capacitor"];
    for (const e of R.LIBRARY.filter((x) => x.diagram)) assert.ok(known.includes(e.diagram), e.id);
    assert.ok(R.LIBRARY.some((e) => e.diagram));
  });
});

describe("search", () => {
  test("normalization folds typography but keeps chemical distinctions", () => {
    const n = Q.normalizeLibraryText;
    assert.equal(n("α-Helix"), n("alpha helix"));
    assert.equal(n("Michaelis–Menten"), n("michaelis-menten"));
    assert.equal(n("H₂O"), "h2o");
    assert.equal(n("ΔG"), "delta g");
    assert.equal(n("µ₀"), n("μ0"));
    assert.notEqual(n("NAD⁺"), n("NAD"));
    assert.equal(n("NAD⁺"), n("NAD+"));
    assert.notEqual(n("Cl⁻"), n("Cl"));
    assert.notEqual(n("Fe²⁺"), n("Fe³⁺"));
    assert.notEqual(n("D-glucose"), n("L-glucose"));
  });
  test("finds entries through variant spellings and notation", () => {
    assert.equal(ids("michaelis menten")[0], "bc-enzyme-kinetics");
    assert.equal(ids("MichaelisMenten")[0], "bc-enzyme-kinetics");
    assert.equal(ids("PV=nRT")[0], "gc-ideal-gas");
    assert.equal(ids("delta G")[0], "gc-gibbs");
    assert.equal(ids("D-glucose")[0], "bc-d-glucose");
    assert.ok(!ids("L-glucose").includes("bc-d-glucose"));
    assert.equal(ids("NAD+")[0], "bc-nad");
    assert.equal(ids("AlDeHyDe")[0], "org-aldehyde");
  });
  test("names and synonyms rank ahead of mentions inside definitions", () => {
    const results = Q.searchLibrary("enzyme");
    assert.equal(results[0].entry.id, "bc-enzyme");
    const firstDefinition = results.findIndex((r) => r.score === Q.LIBRARY_LEVEL.definition);
    if (firstDefinition >= 0) for (const r of results.slice(firstDefinition)) assert.equal(r.score, Q.LIBRARY_LEVEL.definition);
    assert.equal(ids("RNA")[0], "bio-rna");
    assert.equal(ids("ATP")[0], "bc-atp");
    assert.equal(ids("SN2")[0], "org-sn2");
  });
  test("keywords and definition text are searched", () => {
    assert.ok(ids("lone pair").length >= 1);
    assert.ok(ids("double helix").includes("bio-dna"));
  });
  test("filters combine with the query and with each other", () => {
    const physics = Q.searchLibrary("", { subject: "physics" });
    assert.ok(physics.length > 0 && physics.every((r) => r.entry.subjects.includes("physics")));
    const constants = Q.searchLibrary("", { subject: "physics", category: "constant" });
    assert.ok(constants.length > 0 && constants.every((r) => r.entry.subjects.includes("physics") && r.entry.category === "constant"));
    assert.deepEqual(names("aldehyde", { subject: "physics" }), []);
    assert.equal(ids("aldehyde", { subject: "organic", category: "functionalGroup" })[0], "org-aldehyde");
    assert.deepEqual(names("aldehyde", { category: "constant" }), []);
  });
  test("empty query lists everything alphabetically; nonsense finds nothing; order is stable", () => {
    const all = Q.searchLibrary("");
    assert.equal(all.length, R.LIBRARY.length);
    const sorted = [...all].sort((a, b) => a.entry.name.localeCompare(b.entry.name, "en") || a.entry.id.localeCompare(b.entry.id, "en"));
    assert.deepEqual(all.map((r) => r.entry.id), sorted.map((r) => r.entry.id));
    assert.deepEqual(names("qzxv"), []);
    assert.deepEqual(names("!!!"), []);
    assert.deepEqual(ids("energy"), ids("energy"));
  });
});

describe("routes, global search and shortcut", () => {
  test("library routes round-trip and do not collide with subject routes", () => {
    assert.deepEqual(Route.parseLibraryHash("#/library"), { entryId: null });
    assert.deepEqual(Route.parseLibraryHash("#/library/org-aldehyde"), { entryId: "org-aldehyde" });
    assert.equal(Route.libraryHash({ entryId: "org-aldehyde" }), "#/library/org-aldehyde");
    assert.equal(Route.libraryHash({ entryId: null }), "#/library");
    for (const bad of ["", "#/organic/properties", "#/libraryx", "#/library/a/b", "#/library/%3Cscript%3E"]) assert.equal(Route.parseLibraryHash(bad), null, bad);
    assert.equal(S.parseRoute("#/library"), null);
    assert.equal(S.parseRoute("#/library/org-aldehyde"), null);
  });
  test("every concept result keeps its tool destination, and included ones have a Library entry", () => {
    assert.deepEqual(C.validateConceptIndex(), []);
    const top = Search.searchConcepts("pH")[0];
    assert.equal(top.title, "pH");
    assert.equal(top.destination.toolId, "gcAcidBase");
    assert.ok(R.libraryEntry(top.conceptId));
  });
  test("Alt+Shift+L opens the Library without taking another shortcut's keys", () => {
    assert.deepEqual(Sh.SHORTCUTS.library.combos, ["Alt+Shift+L"]);
    assert.ok(!Sh.SHORTCUTS.library.inText && !Sh.SHORTCUTS.library.inEditor);
    const others = Object.values(Sh.SHORTCUTS).filter((s) => s.id !== "library").flatMap((s) => [...s.combos, ...(s.macCombos ?? [])]);
    assert.ok(!others.includes("Alt+Shift+L"));
    assert.deepEqual(Sh.SHORTCUTS.search.combos, ["Mod+K", "Meta+K"]);
  });
});
