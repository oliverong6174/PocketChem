// Stage 29B-3: Spectroscopy aromatic IR fixtures and presentation helpers. Expectations come from textbook facts
// (aromatic C-H stretches sit above 3000 cm-1; saturated and non-aromatic carbons have none), not from the code's output.
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { closeEngine, loadEngine, loadModule } from "./engine.mjs";

let eng, groups, pres, library;
before(async () => {
  await loadEngine();
  [eng, groups, pres, library] = await Promise.all([
    "/src/utils/spectroscopy/spectroscopyEngine.ts",
    "/src/utils/functionalGroups/index.ts",
    "/src/utils/spectroscopy/spectroscopyPresentation.ts",
    "/src/utils/library/registry.ts",
  ].map(loadModule));
});
after(async () => { await closeEngine(); });

async function ir(smiles) {
  const h = await groups.analyzeFunctionalGroupHierarchy(smiles);
  return (await eng.analyzeMolecularSpectroscopy({ structure: smiles, functionalGroups: h.functionalGroups, formula: "", exactMass: null })).ir;
}
const has = (peaks, re) => peaks.some((p) => re.test(p.label));
const stretch = /Aromatic sp² C–H stretch/;
const oop = /Aromatic C–H out-of-plane/;

describe("aromatic IR assignments", () => {
  for (const [name, smiles] of [["benzene", "c1ccccc1"], ["toluene", "Cc1ccccc1"], ["phenol", "Oc1ccccc1"], ["chlorobenzene", "Clc1ccccc1"], ["p-xylene", "Cc1ccc(C)cc1"], ["pyridine", "c1ccncc1"], ["thiophene", "c1ccsc1"]]) {
    test(`${name} has an aromatic C–H stretch above 3000`, async () => {
      const peaks = (await ir(smiles)).filter((p) => stretch.test(p.label));
      assert.ok(peaks.length > 0);
      assert.ok(peaks.every((p) => p.center > 3000 && p.center < 3150));
    });
  }
  test("substituted benzenes report out-of-plane bends in the fingerprint region", async () => {
    for (const smiles of ["Cc1ccccc1", "Oc1ccccc1", "Clc1ccccc1", "Cc1ccc(C)cc1"]) {
      const peaks = (await ir(smiles)).filter((p) => oop.test(p.label));
      assert.ok(peaks.length > 0, smiles);
      assert.ok(peaks.every((p) => p.center > 650 && p.center < 900), smiles);
    }
  });
  test("a fully substituted ring has no aromatic C–H", async () => {
    const peaks = await ir("Cc1c(C)c(C)c(C)c(C)c1C");
    assert.equal(has(peaks, stretch), false);
    assert.equal(has(peaks, oop), false);
  });
  test("non-aromatic molecules are not given aromatic bands", async () => {
    for (const smiles of ["C1CCCCC1", "C=CC", "CC=O", "CCO"]) {
      const peaks = await ir(smiles);
      assert.equal(has(peaks, stretch), false, smiles);
      assert.equal(has(peaks, oop), false, smiles);
    }
  });
  test("alkene C–H remains vinylic", async () => {
    assert.ok(has(await ir("C=CC"), /Vinylic sp² C–H stretch/));
  });
});

describe("presentation helpers", () => {
  test("axes carry units and conventional directions", () => {
    assert.equal(pres.AXES.proton.direction, "decreasing");
    assert.equal(pres.AXES.ir.x, "Wavenumber (cm⁻¹)");
    assert.equal(pres.AXES.mass.direction, "increasing");
    assert.equal(pres.AXES.proton.y, null);
  });
  test("band positions are shown to the nearest 5 cm⁻¹", () => {
    assert.equal(pres.formatWavenumber(1717.4), "1715 cm⁻¹");
    assert.equal(pres.formatWavenumber(3031), "3030 cm⁻¹");
  });
  test("mass formatting", () => {
    assert.equal(pres.formatMz(88.2), "88");
    assert.equal(pres.formatAbundance(100), "100%");
    assert.equal(pres.formatAbundance(4.26), "4.3%");
  });
  test("keyboard stepping stays in range and starts at an end", () => {
    assert.equal(pres.stepIndex(0, -1, 1), -1);
    assert.equal(pres.stepIndex(5, -1, 1), 0);
    assert.equal(pres.stepIndex(5, -1, -1), 4);
    assert.equal(pres.stepIndex(5, 4, 1), 4);
    assert.equal(pres.stepIndex(5, 0, -1), 0);
    assert.equal(pres.stepIndex(5, 2, 1), 3);
  });
  test("visual order follows the printed axis", () => {
    const items = [{ x: 1 }, { x: 9 }, { x: 5 }];
    assert.deepEqual(pres.visualOrder(items, (i) => i.x, "proton").map((i) => i.x), [9, 5, 1]);
    assert.deepEqual(pres.visualOrder(items, (i) => i.x, "mass").map((i) => i.x), [1, 5, 9]);
  });
  test("every method-note Library term exists in the Library", () => {
    const ids = new Set(Object.values(pres.METHOD_NOTES).flat().flatMap((n) => (n.terms ?? []).map((t) => t.id)));
    for (const id of ids) assert.ok(library.libraryEntry(id), id);
  });
});
