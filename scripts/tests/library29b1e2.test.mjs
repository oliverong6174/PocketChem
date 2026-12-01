// Stage 29B-1E-2: vocabulary expansion. Expected formulas, codes, matches and equation checks are written here independently
// of the entry data. These are structural and internal checks; they do not replace reading the cited sources.
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { closeEngine, getRdkit, loadModule } from "./engine.mjs";

let R, Q, Ref, rd;
before(async () => {
  R = await loadModule("/src/utils/library/registry.ts");
  Q = await loadModule("/src/utils/library/search.ts");
  Ref = await loadModule("/src/utils/library/referenceData.ts");
  rd = await getRdkit();
});
after(async () => { await closeEngine(); });

const entry = (id) => { const e = R.libraryEntry(id); assert.ok(e, `missing entry ${id}`); return e; };
const top = (query, filters) => Q.searchLibrary(query, filters)[0]?.entry.id;
/** Molecular formula (C, H, N, O, P, S) computed by RDKit's descriptors from the molblock-free JSON. */
const formula = (smiles) => {
  const m = rd.get_mol(smiles);
  assert.ok(m, smiles);
  try {
    const mol = JSON.parse(m.get_json()).molecules[0];
    const table = { 6: "C", 1: "H", 7: "N", 8: "O", 15: "P", 16: "S" };
    const counts = {};
    for (const atom of mol.atoms) {
      const key = table[atom.z ?? 6];
      counts[key] = (counts[key] ?? 0) + 1;
      if (atom.impHs) counts.H = (counts.H ?? 0) + atom.impHs;
    }
    return ["C", "H", "N", "O", "P", "S"].filter((k) => counts[k]).map((k) => `${k}${counts[k] > 1 ? counts[k] : ""}`).join("");
  } finally { m.delete(); }
};

describe("expanded registry", () => {
  test("is valid, unique and substantially larger in every subject", () => {
    assert.deepEqual(R.validateLibrary(), []);
    assert.ok(R.LIBRARY.length >= 600, String(R.LIBRARY.length));
    assert.equal(new Set(R.LIBRARY.map((e) => e.id)).size, R.LIBRARY.length);
    const names = R.LIBRARY.map((e) => Q.normalizeLibraryText(e.name));
    assert.deepEqual(names.filter((n, i) => names.indexOf(n) !== i), []);
    for (const [subject, minimum] of [["organic", 150], ["general", 120], ["physics", 120], ["biology", 200], ["biochemistry", 180]]) {
      assert.ok(R.LIBRARY.filter((e) => e.subjects.includes(subject)).length >= minimum, subject);
    }
  });
  test("no two entries have the same definition", () => {
    const seen = R.LIBRARY.map((e) => Q.normalizeLibraryText(e.definition));
    assert.deepEqual(seen.filter((d, i) => seen.indexOf(d) !== i), []);
  });
  test("references name an existing entry, a real https page and what they cover", () => {
    for (const id of Object.keys(Ref.REFERENCE_DATA)) entry(id);
    let checked = 0;
    for (const e of R.LIBRARY) {
      if (!e.sources?.length) continue;
      checked += 1;
      for (const s of e.sources) {
        assert.ok(s.title && s.covers && s.retrieved, e.id);
        assert.ok(!s.ref.includes("undefined") && !s.ref.includes("/pages/-"), `${e.id} ${s.ref}`);
      }
    }
    assert.ok(checked >= 400, String(checked));
  });
  test("passages rejected on reading are not cited", () => {
    for (const id of ["bio-pka", "ph-polarization", "bio-nernst", "org-acid-anhydride", "org-axial-equatorial"]) assert.equal(entry(id).sources, undefined, id);
  });
});

describe("amino acids and molecules", () => {
  const STANDARD = "Ala A,Arg R,Asn N,Asp D,Cys C,Gln Q,Glu E,Gly G,His H,Ile I,Leu L,Lys K,Met M,Phe F,Pro P,Ser S,Thr T,Trp W,Tyr Y,Val V".split(",").map((p) => p.split(" "));
  test("all twenty standard amino acids have codes, a structure and a source", () => {
    for (const [three, one] of STANDARD) {
      const found = R.LIBRARY.filter((e) => e.abbreviations?.includes(three) && e.subjects.includes("biochemistry"));
      assert.equal(found.length, 1, three);
      assert.ok(found[0].keywords.includes(one), `${three} ${one}`);
      assert.ok(found[0].molecule?.smiles, three);
      assert.ok(found[0].sources?.length, three);
    }
  });
  test("structures have the textbook formulas", () => {
    const expected = {
      "bc-aa-lysine": "C6H14N2O2", "bc-aa-cysteine": "C3H7NO2S", "bc-aa-tryptophan": "C11H12N2O2", "bc-aa-arginine": "C6H14N4O2", "bc-aa-aspartic-acid": "C4H7NO4",
      "bc-aa-isoleucine": "C6H13NO2", "bc-aa-proline": "C5H9NO2", "bc-alpha-ketoglutaric-acid": "C5H6O5", "bc-succinate": "C4H6O4", "bc-fumarate": "C4H4O4", "bc-malate": "C4H6O5",
      "bc-oxaloacetate": "C4H4O5", "bc-urea": "CH4N2O", "bc-putrescine": "C4H12N2", "bc-spermidine": "C7H19N3", "bc-spermine": "C10H26N4", "org-phenol": "C6H6O",
    };
    for (const [id, want] of Object.entries(expected)) assert.equal(formula(entry(id).molecule.smiles), want, id);
  });
  test("compounds without validated structure data are not drawn", () => {
    // Stage 29B-1E-3 added ChEBI structures for the cofactors that used to be listed here.
    for (const id of ["bc-vitamin", "bc-lipid", "bc-steroid", "bc-phospholipid", "bc-triacylglycerol", "bc-polysaccharide", "bio-dna", "bio-rna"]) assert.equal(entry(id).molecule, undefined, id);
  });
});

describe("search", () => {
  test("realistic student queries reach the intended entry first", () => {
    const expected = {
      "alpha ketoglutarate": "bc-alpha-ketoglutaric-acid", "α-ketoglutarate": "bc-alpha-ketoglutaric-acid", cAMP: "bc-camp", "NAD+": "bc-nad", NADH: "bc-nadh", NADPH: "bc-nadph",
      pKa: "org-pka", PKA: "bio-pka", SN2: "org-sn2", "X chromosome inactivation": "bio-x-inactivation", ICR: "bio-icr", "linkage disequilibrium": "bio-linkage-disequilibrium",
      Km: "bc-km", Vmax: "bc-vmax", lysine: "bc-aa-lysine", Lys: "bc-aa-lysine", AMP: "bc-amp", "Hardy Weinberg": "bio-hardy-weinberg", "Snell's law": "ph-refraction",
      torque: "ph-torque", "Okazaki fragments": "bio-okazaki", buffer: "gc-buffer",
    };
    for (const [query, id] of Object.entries(expected)) assert.equal(top(query), id, query);
  });
  test("distinct species stay distinct", () => {
    assert.notEqual(top("NADP+"), top("NAD+"));
    assert.equal(Q.searchLibrary("L-glucose").some((r) => r.entry.id === "bc-d-glucose"), false);
  });
  test("subject and category filters combine", () => {
    assert.equal(top("resonance", { subject: "physics" }), "ph-resonance");
    assert.equal(top("resonance", { subject: "general" }), "gc-resonance");
    const biologyProcesses = Q.searchLibrary("", { subject: "biology", category: "process" });
    assert.ok(biologyProcesses.length > 20 && biologyProcesses.every((r) => r.entry.category === "process" && r.entry.subjects.includes("biology")));
  });
  test("stays fast with the larger registry", () => {
    Q.searchLibrary("warm");
    const queries = ["a", "enz", "dna", "potential energy", "the rate of change", "alpha ketoglutarate", "zzzz", ""];
    const start = performance.now();
    for (let i = 0; i < 25; i += 1) for (const q of queries) Q.searchLibrary(q);
    const mean = (performance.now() - start) / (25 * queries.length);
    assert.ok(mean < 20, `${mean.toFixed(2)} ms per query`);
  });
});

describe("equations", () => {
  test("every equation defines symbols and the stated forms are standard", () => {
    for (const e of R.LIBRARY.filter((x) => x.equation)) assert.ok(e.equation.variables.length > 0, e.id);
    const forms = {
      "gc-arrhenius": "k = A exp(−Ea / RT)", "gc-henderson-hasselbalch": "pH = pKa + log₁₀([A⁻] / [HA])", "gc-half-life": "t½ = ln 2 / k", "ph-lorentz-force": "F = q(E + v × B)",
      "ph-faraday-law": "ε = −N dΦ_B/dt", "ph-focal-length": "1/f = 1/d_o + 1/d_i", "ph-total-internal-reflection": "sin θ_c = n₂ / n₁", "ph-torque": "τ = r F sin θ",
      "ph-centripetal": "a_c = v² / r", "bc-vmax": "Vmax = k_cat [E]_total", "bc-km": "Km = (k₋₁ + k_cat) / k₁", "org-chemical-shift": "× 10⁶", "gc-osmotic-pressure": "Π = i c R T",
    };
    for (const [id, text] of Object.entries(forms)) assert.ok(entry(id).equation.text.includes(text), `${id}: ${entry(id).equation?.text}`);
  });
  test("SI units where a wrong unit would change a result", () => {
    const unit = (id, symbol) => entry(id).equation.variables.find((v) => v.symbol === symbol)?.unit;
    assert.equal(unit("gc-osmotic-pressure", "c"), "mol m⁻³"); // Pa needs mol m⁻³, not mol L⁻¹
    assert.equal(unit("gc-arrhenius", "Ea"), "J mol⁻¹");
    assert.equal(unit("ph-torque", "τ"), "N m");
    assert.equal(unit("ph-inductance", "L"), "H");
  });
});
