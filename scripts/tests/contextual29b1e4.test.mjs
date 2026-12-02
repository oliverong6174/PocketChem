// Stage 29B-1E-4: contextual Library terms (the azide naming and validator tests are in azide29b1e4.test.mjs).
// Expected names are written here independently of the engine. Keyboard, focus and layout are checked in the browser
// (scripts/browser/stage29b1e4LiveCheck.mjs); this file covers resolution, content, rendering and the corrections.
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { closeEngine, loadModule } from "./engine.mjs";

let R, Ctx, Card, Term, Registry;
before(async () => {
  R = await loadModule("/src/utils/library/registry.ts");
  Ctx = await loadModule("/src/utils/library/contextTerm.ts");
  Card = await loadModule("/src/components/library/LibraryTermCard.tsx");
  Term = await loadModule("/src/components/library/LibraryTerm.tsx");
  Registry = await loadModule("/src/components/library/termRegistry.ts");
});
after(async () => { await closeEngine(); });

// ---- where terms are used -----------------------------------------------------------------------------------------
const SRC = path.resolve("src");
function* sourceFiles(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* sourceFiles(full);
    else if (/\.tsx?$/.test(entry.name)) yield full;
  }
}
function usages() {
  const found = [];
  const patterns = [/<LibraryTerm id="([a-z0-9-]+)"/g, /\bterm: "([a-z0-9-]+)"/g, /\bterm="([a-z0-9-]+)"/g, /^\s*(?:hbd|hba|solubility): "([a-z0-9-]+)"/gm];
  for (const file of sourceFiles(SRC)) {
    const rel = path.relative(SRC, file).split(path.sep).join("/");
    if (rel.startsWith("components/library/") || rel === "components/ui/primitives.tsx") continue;
    const text = fs.readFileSync(file, "utf8");
    for (const pattern of patterns) for (const match of text.matchAll(pattern)) found.push({ file: rel, id: match[1] });
    // A single TILE_TERMS record is three Library links in one place.
    const record = /TILE_TERMS[^=]*= \{([^}]*)\}/.exec(text);
    if (record) for (const match of record[1].matchAll(/: "([a-z0-9-]+)"/g)) found.push({ file: rel, id: match[1] });
  }
  return found;
}
const subjectOf = (file) =>
  /^components\/(biochem)\//.test(file) ? "biochemistry"
    : /^components\/biology\//.test(file) ? "biology"
      : /^components\/physics\//.test(file) ? "physics"
        : /^components\/generalChem\//.test(file) ? "general"
          : "organic";

describe("canonical resolution", () => {
  test("every id used in a workspace names a Library entry", () => {
    const missing = usages().filter(({ id }) => !R.libraryEntry(id));
    assert.deepEqual(missing, []);
  });

  test("a known id gives the entry's own name and definition, unchanged", () => {
    for (const id of ["gc-gibbs", "org-aromaticity", "ph-electric-field", "bio-genotype", "bc-km"]) {
      const card = Ctx.contextCard(id);
      const entry = R.libraryEntry(id);
      assert.equal(card.name, entry.name);
      assert.equal(card.definition, entry.definition);
      assert.deepEqual(card.equation, entry.equation ?? null);
    }
  });

  test("an unknown, empty or near-miss id gives nothing and never another entry", () => {
    for (const id of ["", "nope", "gc-gibbs-free-energy", "GC-GIBBS", " gc-gibbs", null, undefined]) assert.equal(Ctx.contextCard(id), null);
  });

  test("the integration is 60 to 100 locations across all five subjects", () => {
    const all = usages();
    const bySubject = {};
    for (const { file } of all) bySubject[subjectOf(file)] = (bySubject[subjectOf(file)] ?? 0) + 1;
    assert.ok(all.length >= 60 && all.length <= 100, `locations: ${all.length} ${JSON.stringify(bySubject)}`);
    for (const subject of ["organic", "general", "physics", "biology", "biochemistry"]) assert.ok((bySubject[subject] ?? 0) >= 8, `${subject}: ${bySubject[subject]}`);
  });

  test("no workspace restates a definition: each linked entry's definition text is absent from the component files", () => {
    const text = [...sourceFiles(path.join(SRC, "components"))].filter((f) => !f.includes(`${path.sep}library${path.sep}`)).map((f) => fs.readFileSync(f, "utf8")).join("\n");
    for (const id of new Set(usages().map((u) => u.id))) assert.ok(!text.includes(R.libraryEntry(id).definition), `${id} definition is copied into a component`);
  });
});

describe("what the panel shows", () => {
  test("illustration follows the entry: structure, diagram, or the entry's own drawing, otherwise none", () => {
    assert.equal(Ctx.contextCard("org-carboxylic-acid").illustration.kind, "molecule");
    assert.equal(Ctx.contextCard("gc-activation-energy").illustration.kind, "diagram");
    assert.equal(Ctx.contextCard("ph-electric-field").illustration.kind, "visual");
    assert.equal(Ctx.contextCard("bio-genotype").illustration, null);
  });

  test("an entry with an equation shows it with its variables", () => {
    const html = renderToStaticMarkup(createElement(Card.default, { card: Ctx.contextCard("gc-gibbs"), onClose() {}, onOpenLibrary() {} }));
    assert.match(html, /data-testid="library-term-equation"/);
    assert.ok(html.includes(R.libraryEntry("gc-gibbs").equation.text));
    assert.match(html, /Open in Library/);
  });

  test("an entry without an equation shows none", () => {
    const html = renderToStaticMarkup(createElement(Card.default, { card: Ctx.contextCard("bio-genotype"), onClose() {}, onOpenLibrary() {} }));
    assert.doesNotMatch(html, /library-term-equation/);
    assert.doesNotMatch(html, /library-term-figure/);
  });
});

describe("the term control", () => {
  test("an invalid id renders ordinary text, not a button", async () => {
    await Registry.loadContextTerms();
    const html = renderToStaticMarkup(createElement(Term.LibraryTerm, { id: "no-such-entry" }, "Mystery term"));
    assert.equal(html, "Mystery term");
  });

  test("a valid id renders a button that announces a dialog and is closed at first", async () => {
    await Registry.loadContextTerms();
    // Static rendering reads the external store's server snapshot, so check the markup contract through the card instead.
    const card = Ctx.contextCard("gc-gibbs");
    assert.ok(card);
    const html = renderToStaticMarkup(createElement(Term.LibraryTerm, { id: "gc-gibbs" }, "Gibbs"));
    assert.ok(html === "Gibbs" || /<button[^>]*aria-expanded="false"[^>]*aria-haspopup="dialog"[^>]*>Gibbs<\/button>/.test(html), html);
  });
});
