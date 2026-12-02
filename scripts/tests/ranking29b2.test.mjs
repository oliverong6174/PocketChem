// Stage 29B-2: Ranking presentation, input history and scientific fixtures. Expected values come from textbook facts or from the
// structure itself (a long chain far from a site does not change that site), never from the code's own output.
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { closeEngine, loadEngine, loadModule } from "./engine.mjs";

let analysis, display, groups, present, modes, history, library, persistence, pka;
before(async () => {
  await loadEngine();
  [analysis, display, groups, present, modes, history, library, persistence, pka] = await Promise.all([
    "/src/utils/ranking/comparisonAnalysis.ts",
    "/src/utils/ranking/rankingDisplay.ts",
    "/src/utils/functionalGroups/index.ts",
    "/src/utils/ranking/rankingPresentation.ts",
    "/src/utils/ranking/comparisonModes.ts",
    "/src/utils/history/operationHistory.ts",
    "/src/utils/library/registry.ts",
    "/src/utils/persistence/rankingWorkspace.ts",
    "/src/utils/pkaReference.ts",
  ].map(loadModule));
});
after(async () => { await closeEngine(); });

const profile = async (smiles) => analysis.analyzeComparisonMolecule(smiles, await groups.analyzeFunctionalGroupHierarchy(smiles));
async function rank(mode, smilesList) {
  const molecules = [];
  for (let i = 0; i < smilesList.length; i += 1) molecules.push({ id: i, profile: await profile(smilesList[i]) });
  const { rankById, rankedRows } = display.deriveRanking(molecules, mode);
  return { ranks: smilesList.map((_, i) => rankById.get(i)), order: rankedRows.map((row) => row.molecule.id), rows: rankedRows };
}

describe("presentation: every comparison states its direction and what its numbers are", () => {
  test("each mode has a direction phrase, and one of them names no order", () => {
    for (const mode of modes.COMPARISON_MODES) {
      assert.ok(present.orderPhrase(mode.id).length > 8, mode.id);
      assert.ok(present.natureCaption(mode.id).length > 3, mode.id);
      if (mode.direction !== "none") assert.match(present.orderPhrase(mode.id), /first$/, mode.id);
    }
    assert.match(present.orderPhrase("massFragments"), /no order implied/);
  });
  test("direction phrases agree with the mode's own direction", () => {
    assert.equal(present.orderPhrase("acidity"), "Strongest acid first");
    assert.equal(present.orderPhrase("basicity"), "Strongest base first");
    assert.match(present.orderPhrase("mostUpfieldProton"), /Lowest/);
    assert.match(present.orderPhrase("mostDownfieldProton"), /Highest/);
    assert.equal(modes.getComparisonMode("mostUpfieldProton").direction, "asc");
  });
  test("a dimensionless heuristic is never described as measured, an estimated pKa is labelled estimated", () => {
    for (const id of ["nucleophilicity", "sn2Reactivity", "stericBulk", "meltingPoint", "resonanceStabilization"]) {
      assert.equal(present.valueNature(id), id === "resonanceStabilization" ? "index" : "index", id);
      assert.match(present.natureCaption(id), /no unit/);
    }
    assert.match(present.natureCaption("acidity"), /estimated.*not measured/);
    assert.match(present.natureCaption("boilingPoint"), /group-contribution estimate/);
    assert.match(present.natureCaption("mostDownfieldProton"), /predicted, not measured/);
    assert.match(present.natureCaption("ewgStrength"), /tabulated/);
  });
  test("the tie rule is the existing tolerance, not a new one", () => {
    assert.match(present.tieRule("acidity"), /0\.15 pKa units/);
    assert.match(present.tieRule("sn2Reactivity"), /only when their values are equal/);
  });
});

describe("presentation: wording of engine phrases", () => {
  test("one approximation sign, a true minus, plural forms, no atom numbers", () => {
    assert.equal(present.tidyHeadline("pKa ≈ ~4.8"), "pKa ≈ 4.8");
    assert.equal(present.tidyHeadline("conjugate-acid pKa ≈ ~-6.0"), "conjugate-acid pKa ≈ −6.0");
    assert.equal(present.tidyHeadline("1 donor(s), 2 acceptor(s)"), "1 donor, 2 acceptors");
    assert.equal(present.tidyHeadline("O at atom 3 · score 2.8"), "O site · index 2.8");
    assert.equal(present.tidyHeadline("Atom 111 · aromatic ring"), "Aromatic ring");
  });
  test("the reason is the engine's explanation, never a repeat of the value", () => {
    assert.equal(present.reasonLine({ score: 1, headline: "pKa ≈ ~4.8", detail: "pKa ≈ 4.8" }), "");
    assert.equal(present.reasonLine({ score: 1, headline: "x", detail: "First sentence. Second one. Third one." }), "First sentence. Second one.");
    assert.deepEqual(present.furtherDetail({ score: 1, headline: "x", detail: "First sentence. Second one. Third one.", factors: ["Third one.", "Other factor"] }), ["Third one.", "Other factor"]);
  });
  test("an unranked molecule gets a plain reason", () => {
    assert.match(present.unrankedReason({ score: null, headline: "Not detected", detail: "" }), /No applicable structural feature/);
    assert.equal(present.unrankedReason({ score: null, headline: "No aromatic ring detected", detail: "" }), "No aromatic ring detected");
  });
});

describe("contextual Library references", () => {
  test("every concept the page can link exists in the Library, under its own name", () => {
    const ids = new Set([...Object.values(present.MODE_CONCEPT), ...present.CONCEPT_PATTERNS.map((concept) => concept.id)]);
    for (const id of ids) assert.ok(library.libraryEntry(id), `missing Library entry ${id}`);
    assert.ok(ids.size >= 20);
  });
  test("text names its concepts, at most two are linked in a sentence, each once, in reading order", () => {
    const parts = present.linkConcepts("Two equivalent resonance contributors strongly stabilize the carboxylate conjugate base through inductive effects.");
    const linked = parts.filter((part) => part.concept);
    assert.deepEqual(linked.map((part) => part.concept), ["org-resonance-contributor", "gc-conjugate-pair"], "the first two in reading order; the later mention is left as text");
    assert.equal(parts.map((part) => part.text).join(""), "Two equivalent resonance contributors strongly stabilize the carboxylate conjugate base through inductive effects.");
    assert.ok(linked.length <= 2);
    assert.deepEqual(present.linkConcepts("Alcohols form localized alkoxide bases.").filter((part) => part.concept), []);
  });
  test("steric hindrance, hyperconjugation and aromaticity are recognised", () => {
    const ids = present.conceptsIn(["Hyperconjugation and steric hindrance in an aromatic ring."]).map((concept) => concept.id);
    assert.deepEqual(ids, ["org-hyperconjugation", "org-steric-hindrance", "org-aromaticity"]);
  });
});

describe("molecule input: names, identity, list equality", () => {
  test("a resolved name becomes the display name, with the form it was entered as", () => {
    assert.equal(present.nameFromResolution({ title: "acetic acid", query: "vinegar acid" }), "acetic acid");
    assert.equal(present.nameFromResolution({ title: null, query: "phenol" }), "phenol");
    assert.equal(present.nameFromResolution({ title: "alanine", query: "alanine", variantLabel: "L-form" }), "alanine (L-form)");
    assert.equal(present.nameFromResolution(null), null);
  });
  test("a molecule with no name is shown under its label, never an invented name", () => {
    assert.equal(present.displayName({ label: "Molecule B" }), "Molecule B");
    assert.equal(present.displayName({ label: "Molecule B", name: "  " }), "Molecule B");
    assert.equal(present.displayName({ label: "Molecule B", name: "phenol" }), "phenol");
  });
  test("list equality distinguishes stereoisomers, order and names", () => {
    const r = { id: 1, smiles: "C[C@H](O)CC" }, s = { id: 1, smiles: "C[C@@H](O)CC" };
    assert.equal(present.sameMoleculeList([r], [r]), true);
    assert.equal(present.sameMoleculeList([r], [s]), false);
    assert.equal(present.sameMoleculeList([r, { id: 2, smiles: "CCO" }], [{ id: 2, smiles: "CCO" }, r]), false);
    assert.equal(present.sameMoleculeList([{ ...r, name: "a" }], [{ ...r, name: "b" }]), false);
  });
  test("a saved comparison keeps the entered name and rejects a malformed one", async () => {
    const p = await profile("CCO");
    const base = { id: 1, label: "Molecule A", smiles: "CCO", profile: p };
    const kept = persistence.validateRankingResults({ molecules: [{ ...base, name: "ethanol" }], displayed: null });
    assert.equal(kept.molecules[0].name, "ethanol");
    assert.equal(persistence.validateRankingResults({ molecules: [base], displayed: null }).molecules[0].name, undefined);
    assert.equal(persistence.validateRankingResults({ molecules: [{ ...base, name: 5 }], displayed: null }), null);
    assert.equal(persistence.validateRankingResults({ molecules: [{ ...base, name: "x".repeat(300) }], displayed: null }), null);
  });
  test("enantiomers stay two molecules and tie on an achiral property", async () => {
    const { ranks } = await rank("boilingPoint", ["C[C@H](O)CC", "C[C@@H](O)CC", "CCCCO"]);
    assert.equal(ranks[0], ranks[1], "mirror images have equal estimates");
    assert.ok(ranks[2] < ranks[0], "n-butanol boils higher than sec-butanol");
  });
});

describe("history: bounded, ordered, restores molecules and their order", () => {
  const same = (a, b) => present.sameMoleculeList(a.molecules, b.molecules);
  const make = (limit) => new history.OperationHistory({ same, limit });
  let state;
  const run = (h, label, next) => h.run(label, async () => ({ molecules: state }), async () => { state = next; }, { molecules: next });
  const step = (h, dir) => h[dir](async () => ({ molecules: state }), async (target) => { state = target.molecules; return true; });
  const m = (id, smiles, name) => ({ id, smiles, ...(name ? { name } : {}) });

  test("add, remove and replace undo in reverse order and redo in order", async () => {
    const h = make(20);
    state = [];
    const a = m(1, "CCO", "ethanol"), b = m(2, "c1ccccc1O", "phenol"), c = m(3, "CC(=O)O", "acetic acid");
    await run(h, "adding ethanol", [a]);
    await run(h, "adding phenol", [a, b]);
    await run(h, "adding acetic acid", [a, b, c]);
    await run(h, "removing phenol", [a, c]);
    await run(h, "replacing ethanol", [m(1, "CCN", "ethylamine"), c]);
    assert.equal(h.getState().undoLabel, "replacing ethanol");
    await step(h, "undo"); assert.deepEqual(state.map((x) => x.id), [1, 3]); assert.equal(state[0].name, "ethanol");
    await step(h, "undo"); assert.deepEqual(state.map((x) => x.id), [1, 2, 3], "the removed molecule returns to its place");
    await step(h, "redo"); assert.deepEqual(state.map((x) => x.id), [1, 3]);
    await step(h, "undo"); await step(h, "undo"); await step(h, "undo"); await step(h, "undo");
    assert.deepEqual(state, []);
    assert.equal(h.getState().undoLabel, null);
    assert.equal(await step(h, "undo"), null, "nothing left to undo");
  });
  test("a new change after Undo ends Redo; stereoisomers are different states", async () => {
    const h = make(20);
    state = [];
    await run(h, "adding R", [m(1, "C[C@H](O)CC")]);
    await run(h, "replacing R", [m(1, "C[C@@H](O)CC")]);
    assert.equal(h.getState().undoLabel, "replacing R", "a change of stereochemistry is recorded");
    await step(h, "undo");
    assert.equal(h.getState().redoLabel, "replacing R");
    await run(h, "adding ethanol", [m(1, "C[C@H](O)CC"), m(2, "CCO")]);
    assert.equal(h.getState().redoLabel, null);
  });
  test("the history keeps at most the configured number of steps", async () => {
    const h = make(3);
    state = [];
    for (let i = 1; i <= 6; i += 1) await run(h, `adding ${i}`, Array.from({ length: i }, (_, k) => m(k + 1, `C${"C".repeat(k)}`)));
    let undone = 0;
    while (await step(h, "undo")) undone += 1;
    assert.equal(undone, 3);
    assert.equal(state.length, 3);
  });
  test("an operation that changes nothing is not recorded", async () => {
    const h = make(20);
    state = [m(1, "CCO")];
    await run(h, "replacing ethanol", [m(1, "CCO")]);
    assert.equal(h.getState().undoLabel, null);
  });
});

describe("ordering direction, ties and score meaning on real structures", () => {
  test("acidity: strongest acid first, ties share a rank, the ammonium ion is an acid and a quaternary ion is not", async () => {
    const list = ["CCO", "CC(=O)O", "Oc1ccccc1", "CC[NH3+]", "C[N+](C)(C)C"];
    const { ranks } = await rank("acidity", list);
    const [ethanol, acetic, phenol, ethylammonium, tetramethyl] = ranks;
    assert.ok(acetic < phenol && phenol < ethylammonium && ethylammonium < ethanol && ethanol < tetramethyl, JSON.stringify(ranks));
    const e = await profile("CC[NH3+]"), q = await profile("C[N+](C)(C)C");
    assert.match(e.metrics.conjugateBaseStability.headline, /ammonium N–H/);
    assert.doesNotMatch(q.metrics.conjugateBaseStability.headline, /ammonium N–H/);
  });
  test("acidity values are shown as estimated pKa, the more acidic acid has the lower number", async () => {
    const a = await profile("CC(=O)O"), p = await profile("Oc1ccccc1");
    const number = (metric) => Number(/≈ ~?(-?[\d.]+)/.exec(metric.headline)[1]);
    assert.ok(number(a.metrics.acidity) < number(p.metrics.acidity));
    assert.equal(present.tidyHeadline(a.metrics.acidity.headline), "pKa ≈ 4.8");
  });
  test("basicity: aliphatic amine above aniline above a carboxylic acid (strongest base first)", async () => {
    const { ranks } = await rank("basicity", ["CC(=O)O", "Nc1ccccc1", "CCN"]);
    assert.ok(ranks[2] < ranks[1] && ranks[1] < ranks[0], JSON.stringify(ranks));
  });
  test("an ascending comparison puts the lowest value first", async () => {
    const { order, rows } = await rank("mostUpfieldProton", ["Oc1ccccc1", "CC(=O)O"]);
    assert.deepEqual(order, [1, 0]);
    assert.ok(rows[0].metric.score < rows[1].metric.score);
  });
  test("a molecule with no value is left unranked, not given an invented one", async () => {
    const { ranks } = await rank("aromaticStabilization", ["CCO", "c1ccccc1"]);
    assert.equal(ranks[0], undefined);
    assert.equal(ranks[1], 1);
  });
  test("close pKa estimates share a rank only inside the tolerance", async () => {
    const { ranks } = await rank("acidity", ["CC(=O)O", "O=C(O)c1ccccc1", "Oc1ccccc1"]);
    assert.equal(ranks[0], ranks[1]);
    assert.ok(ranks[2] > ranks[0]);
  });
});

describe("aromatic comparisons count the aromatic bonds RDKit perceives (a Kekulé mol block has none)", () => {
  test("aromatic stabilization counts bonds in benzene, phenol and naphthalene", async () => {
    assert.equal((await profile("c1ccccc1")).metrics.aromaticStabilization.score, 6);
    assert.equal((await profile("Oc1ccccc1")).metrics.aromaticStabilization.score, 6);
    assert.equal((await profile("c1ccc2ccccc2c1")).metrics.aromaticStabilization.score, 11);
    assert.equal((await profile("C1=CC=CCC1")).metrics.aromaticStabilization.score, null);
  });
  test("EAS reactivity: phenol > benzene > chlorobenzene > nitrobenzene (textbook activating to deactivating)", async () => {
    const { ranks } = await rank("easReactivity", ["O=[N+]([O-])c1ccccc1", "Clc1ccccc1", "c1ccccc1", "Oc1ccccc1"]);
    assert.ok(ranks[3] < ranks[2] && ranks[2] < ranks[1] && ranks[1] < ranks[0], JSON.stringify(ranks));
  });
  test("directing influence is reported for aromatic substituents", async () => {
    assert.match((await profile("Oc1ccccc1")).metrics.easDirecting.headline, /ortho\/para/);
    assert.match((await profile("O=[N+]([O-])c1ccccc1")).metrics.easDirecting.headline, /meta/);
    assert.equal((await profile("CCO")).metrics.easReactivity.score, null);
  });
  test("resonance and conjugation scores keep their Kekulé-based values", async () => {
    assert.ok(Math.abs((await profile("Oc1ccccc1")).metrics.resonanceStabilization.score - 3.6) < 1e-9);
    assert.equal((await profile("Oc1ccccc1")).metrics.conjugation.score, 3);
  });
});

describe("stability metrics above 99 atoms (V2000 columns touch: '100101  1')", () => {
  const chain = "C".repeat(110);
  const cases = [
    ["cationStability", "CC[C+](C)c1ccccc1", `${chain}[C+](C)c1ccccc1`],
    ["cationStability", "CC[CH+]C=C", `${chain}[CH+]C=C`],
    ["anionStability", "CCC(=O)[CH2-]", `${chain}C(=O)[CH2-]`],
    ["anionStability", "CC[CH-]C#N", `${chain}[CH-]C#N`],
    ["radicalStability", "C[CH]c1ccccc1", `${chain}[CH]c1ccccc1`],
    ["radicalStability", "C[CH]C=C", `${chain}[CH]C=C`],
  ];
  for (const [mode, small, large] of cases) {
    test(`${mode}: ${small} and the same site in a molecule of more than 110 atoms score alike`, async () => {
      const a = (await profile(small)).metrics[mode], b = (await profile(large)).metrics[mode];
      assert.notEqual(a.score, null);
      assert.equal(b.score, a.score);
      assert.equal(present.tidyHeadline(b.headline), present.tidyHeadline(a.headline));
    });
  }
  test("a large natural product (cholesterol) is analysed and ordered without error", async () => {
    const cholesterol = "C[C@H](CCCC(C)C)[C@H]1CC[C@@H]2[C@@]1(CC[C@H]3[C@H]2CC=C4[C@@]3(CC[C@@H](C4)O)C)C";
    const { ranks } = await rank("lipophilicity", [cholesterol, "CCO"]);
    assert.deepEqual(ranks, [1, 2]);
  });
});

describe("measured pKa references (optional dataset, existing infrastructure)", () => {
  test("only the pKa-based comparisons ask for a reference, and for the right kind", () => {
    assert.equal(present.referenceKind("acidity"), "acid");
    assert.equal(present.referenceKind("conjugateBaseStability"), "acid");
    assert.equal(present.referenceKind("basicity"), "conjugateAcid");
    assert.equal(present.referenceKind("stericBulk"), null);
  });
  test("a measured constant is summarised without averaging conflicting measurements", () => {
    const agree = pka.summarizeConstants([["a1", 4.76, 25, "Reliable", "R1", ""], ["a1", 4.74, 25, "Reliable", "R2", ""]]);
    assert.equal(agree[0].conflict, false);
    assert.equal(pka.formatConstant(agree[0]), "4.75");
    const clash = pka.summarizeConstants([["a1", 3.0, 25, "Reliable", "R1", ""], ["a1", 5.0, 25, "Reliable", "R2", ""]]);
    assert.equal(clash[0].conflict, true);
    assert.equal(pka.formatConstant(clash[0]), "3 to 5");
  });
});
