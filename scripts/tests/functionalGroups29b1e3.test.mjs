// Stage 29B-1E-3: ammonium and acyl azide detection defects reported by the functional-group validator.
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { closeEngine, loadModule } from "./engine.mjs";

let A, Patterns, V;
before(async () => {
  A = await loadModule("/src/utils/functionalGroups/analyzer.ts");
  Patterns = await loadModule("/src/utils/functionalGroups/patterns/index.ts");
  V = await loadModule("/src/utils/functionalGroups/validator.ts");
});
after(async () => { await closeEngine(); });

const detected = async (smiles) => (await A.analyzeFunctionalGroupHierarchy(smiles)).functionalGroups.map((g) => g.name);
const times = (names, name) => names.filter((n) => n === name).length;

describe("quaternary ammonium means nitrogen with four carbon neighbours", () => {
  for (const smiles of ["[NH4+]", "CC[NH3+]", "CC[NH2+]CC", "CC[NH+](CC)CC", "[NH3+]CC(=O)[O-]"]) {
    test(`${smiles} is not quaternary`, async () => {
      const names = await detected(smiles);
      assert.equal(times(names, "Quaternary ammonium"), 0, names.join(", "));
      assert.equal(times(names, "Ammonium ion"), 1, names.join(", "));
    });
  }
  for (const smiles of ["C[N+](C)(C)C", "C[N+](C)(C)CCO", "c1ccccc1[N+](C)(C)C"]) {
    test(`${smiles} is listed as quaternary once`, async () => {
      assert.equal(times(await detected(smiles), "Quaternary ammonium"), 1);
    });
  }
});

describe("acyl azide", () => {
  for (const smiles of ["CC(=O)N=[N+]=[N-]", "CC(=O)[N-][N+]#N"]) {
    test(`${smiles} is listed once and is not read as a carboxamide anion`, async () => {
      assert.deepEqual(await detected(smiles), ["Acyl azide"]);
    });
  }
  test("alkyl azides in either resonance drawing stay azides", async () => {
    assert.deepEqual(await detected("CN=[N+]=[N-]"), ["Azide"]);
    assert.deepEqual(await detected("C[N-][N+]#N"), ["Azide"]);
  });
});

test("the only remaining validator error is the intentional two-drawing Azide pair", () => {
  const { errors } = V.validateFunctionalGroupPatterns(Patterns.FUNCTIONAL_GROUPS);
  assert.deepEqual(errors.map((e) => `${e.message}: ${e.groupName}`), ["Duplicate functional group name: Azide"]);
});
