// Stage 29B-1E-4: the acyl azide name and the functional-group validator. Expected names are written here independently of the engine.
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { closeEngine, loadModule } from "./engine.mjs";

let Nom, Val, Patterns, A;
before(async () => {
  Nom = await loadModule("/src/utils/nomenclatureUtils.ts");
  Val = await loadModule("/src/utils/functionalGroups/validator.ts");
  Patterns = await loadModule("/src/utils/functionalGroups/patterns/index.ts");
  A = await loadModule("/src/utils/functionalGroups/analyzer.ts");
});
after(async () => { await closeEngine(); });

const nameOf = async (smiles) => (await Nom.analyzeNomenclatureAndProperties(smiles, [], null)).nomenclature.displayName;
const detected = async (smiles) => (await A.analyzeFunctionalGroupHierarchy(smiles)).functionalGroups.map((g) => g.name).sort();

describe("azide naming", () => {
  test("acetyl azide is ethanoyl azide in both resonance drawings, never azido plus oyl azide", async () => {
    assert.equal(await nameOf("CC(=O)N=[N+]=[N-]"), "ethanoyl azide");
    assert.equal(await nameOf("CC(=O)[N-][N+]#N"), "ethanoyl azide");
  });
  test("other acyl azides follow the same rule", async () => {
    assert.equal(await nameOf("CCC(=O)N=[N+]=[N-]"), "propanoyl azide");
    assert.equal(await nameOf("O=C(N=[N+]=[N-])C(C)C"), "2-methylpropanoyl azide");
  });
  test("an azido substituent on the acyl chain is still named", async () => {
    assert.equal(await nameOf("N(=[N+]=[N-])CC(=O)N=[N+]=[N-]"), "2-azidoethanoyl azide");
  });
  test("ordinary organic azides are unchanged and agree across the two drawings", async () => {
    for (const [a, b, expected] of [["CCN=[N+]=[N-]", "CC[N-][N+]#N", "azidoethane"], ["c1ccccc1N=[N+]=[N-]", "c1ccccc1[N-][N+]#N", "azidobenzene"], ["CC(C)N=[N+]=[N-]", "CC(C)[N-][N+]#N", "2-azidopropane"]]) {
      assert.equal(await nameOf(a), expected);
      assert.equal(await nameOf(b), expected);
    }
  });
  test("amines, acyl chlorides and esters are unchanged", async () => {
    assert.equal(await nameOf("CCN(C)C"), "N,N-dimethylethan-1-amine");
    assert.equal(await nameOf("CC(=O)Cl"), "ethanoyl chloride");
    assert.equal(await nameOf("CC[N-]C"), "N-methylethan-1-amine (ethylmethylamine)");
  });
  test("classification is the same for both drawings and the acyl azide is counted once", async () => {
    assert.deepEqual(await detected("CC(=O)N=[N+]=[N-]"), ["Acyl azide"]);
    assert.deepEqual(await detected("CC(=O)[N-][N+]#N"), ["Acyl azide"]);
    assert.deepEqual(await detected("CCN=[N+]=[N-]"), ["Azide"]);
    assert.deepEqual(await detected("CC[N-][N+]#N"), ["Azide"]);
  });
});

describe("functional-group validator", () => {
  const base = { priority: 1, nomenclaturePriority: 1, confidence: "High", suffix: "s", prefix: "p", mcatNote: "n", displaySmarts: "[#6]" };
  const errorsFor = (groups) => Val.validateFunctionalGroupPatterns(groups).errors.map((e) => e.message);

  test("the shipped patterns have no error", () => {
    assert.deepEqual(errorsFor(Patterns.FUNCTIONAL_GROUPS), []);
  });
  test("a declared alternate drawing with a different pattern is accepted", () => {
    assert.deepEqual(errorsFor([{ ...base, name: "X", smarts: "[#6]=[#7]" }, { ...base, name: "X", smarts: "[#6][#7]", alternateDrawingOf: "X" }]), []);
  });
  test("the same name without the declaration is still a duplicate", () => {
    assert.deepEqual(errorsFor([{ ...base, name: "X", smarts: "[#6]=[#7]" }, { ...base, name: "X", smarts: "[#6][#7]" }]), ["Duplicate functional group name"]);
  });
  test("an alternate that repeats an earlier pattern is a duplicate", () => {
    assert.deepEqual(errorsFor([{ ...base, name: "X", smarts: "[#6]=[#7]" }, { ...base, name: "X", smarts: "[#6]=[#7]", alternateDrawingOf: "X" }]), ["Duplicate functional group name"]);
  });
  test("a declaration naming a different group, or on the first definition, is an error", () => {
    assert.ok(errorsFor([{ ...base, name: "X", smarts: "[#6]=[#7]" }, { ...base, name: "Y", smarts: "[#6][#7]", alternateDrawingOf: "X" }]).length > 0);
    assert.ok(errorsFor([{ ...base, name: "X", smarts: "[#6]=[#7]", alternateDrawingOf: "X" }]).length > 0);
  });
  test("a third definition of the same name must also declare itself", () => {
    const groups = [{ ...base, name: "X", smarts: "a" }, { ...base, name: "X", smarts: "b", alternateDrawingOf: "X" }, { ...base, name: "X", smarts: "c" }];
    assert.deepEqual(errorsFor(groups), ["Duplicate functional group name"]);
  });
});
