/**
 * Structures added to existing Library entries in Stage 29B-1E-3. Generic drawings are written here (CXSMILES: one label per
 * atom, in SMILES order); every concrete molecule comes from the generated ChEBI table. The registry attaches a row only to
 * an entry that has no structure of its own.
 */
import type { EntryMolecule } from "../types";
import { CHEBI } from "./chebiStructures";

const R_CARBON = "Generic structure. R, R′ and R″ stand for carbon groups.";

/** [generic CXSMILES, caption, ChEBI id of a real member or 0] */
type GroupRow = [smiles: string, caption: string, example: number];

const GROUP_ROWS: Record<string, GroupRow> = {
  "org-epoxide": ["*C1(*)OC1(*)* |$R1;;R2;;;R3;R4$|", "Generic structure. Each R is hydrogen or a carbon group.", 27561],
  "org-acid-anhydride": ["*C(=O)OC(*)=O |$R;;;;;R′;$|", "Generic structure. R and R′ stand for carbon groups.", 36610],
  "org-hemiacetal": ["*C(*)(O)O* |$R;;R′;;;R″$|", "Generic structure. R and R′ are hydrogen or carbon groups; R″ is a carbon group.", 15903],
  "org-acetal": ["*C(*)(O*)O* |$R;;R′;;R″;;R‴$|", "Generic structure. R and R′ are hydrogen or carbon groups; R″ and R‴ are carbon groups.", 179533],
  "org-imine": ["*C(*)=N* |$R;;R′;;R″$|", "Generic structure. Each R is hydrogen or a carbon group.", 19092],
  "org-enamine": ["*C(*)=C(*)N(*)* |$R1;;R2;;R3;;R4;R5$|", "Generic structure. R1–R3 are hydrogen or carbon groups; R4 and R5 are often carbon groups.", 0],
  "org-nitro-group": ["*[N+](=O)[O-] |$R;;;$|", "Generic structure. One of two equivalent resonance drawings: N carries +1 and one O carries −1.", 77701],
  "org-sulfide": ["*S* |$R;;R′$|", R_CARBON, 17437],
  "org-disulfide": ["*SS* |$R;;;R′$|", R_CARBON, 4608],
  "org-sulfoxide": ["*S(*)=O |$R;;R′;$|", "Generic structure. Drawn with S=O; the bond is also written S⁺–O⁻.", 28262],
  "org-sulfone": ["*S(*)(=O)=O |$R;;R′;;$|", R_CARBON, 9349],
  "org-sulfonic-acid": ["*S(=O)(=O)O |$R;;;;$|", "Generic structure. R is a carbon group.", 27376],
  "org-thioester": ["*C(=O)S* |$R;;;;R′$|", "Generic structure. R may be hydrogen or carbon; R′ is a carbon group.", 179440],
  "org-phosphate-ester": ["*OP(=O)(O)O |$R;;;;;$|", "Generic monoester, drawn fully protonated. It is ionised near pH 7.", 340824],
  "org-phosphoanhydride": ["*OP(=O)(O)OP(=O)(O)O* |$R;;;;;;;;;;R′$|", "Generic structure, drawn fully protonated. R′ may be hydrogen. Ionised near pH 7.", 16761],
  "org-sulfonamide": ["*S(=O)(=O)N(*)* |$R;;;;;R′;R″$|", "Generic structure. R is a carbon group; R′ and R″ are hydrogen or carbon groups.", 191017],
  "org-phosphonate": ["*P(=O)(O*)O* |$R;;;;R′;;R″$|", "Generic structure. R is bonded to P through carbon; R′ and R″ may be hydrogen (phosphonic acid) or carbon groups.", 45129],
  "org-carbamate": ["*N(*)C(=O)O* |$R;;R′;;;;R″$|", "Generic structure. R and R′ are hydrogen or carbon groups; R″ is a carbon group.", 17967],
  "org-urea-group": ["*N(*)C(=O)N(*)* |$R1;;R2;;;;R3;R4$|", "Generic structure. Each R is hydrogen or a carbon group. Urea itself has four H.", 16199],
};

/** Real members of the classes that already had a drawing: entry id -> ChEBI id, so the example can be checked. */
export const GROUP_EXAMPLE_CHEBI: Record<string, number> = {
  "org-alcohol": 16236, "org-ether": 35702, "org-amine": 15862, "org-haloalkane": 47232, "org-thiol": 46511,
  "org-alkene": 18153, "org-alkyne": 27518, "org-aldehyde": 15343, "org-ketone": 15347, "org-carboxylic-acid": 15366,
  "org-ester": 27750, "org-amide": 27856, "org-acid-chloride": 37580, "org-nitrile": 38472, "org-arene": 16716,
  "org-phenol": 15882, "org-alkane": 42266,
  ...Object.fromEntries(Object.entries(GROUP_ROWS).filter(([, row]) => row[2]).map(([id, row]) => [id, row[2]])),
};

const PROTONATION = "Phosphates are drawn protonated; they are ionised near pH 7.";
const FLAVIN = "Oxidised flavin.";

/** Biochemical molecules: entry id -> [ChEBI id, what the drawing represents]. */
export const BIOCHEM_STRUCTURES: Record<string, [chebi: number, caption: string]> = {
  "bc-adp": [16761, PROTONATION],
  "bc-amp": [16027, `Adenosine 5′-monophosphate. ${PROTONATION}`],
  "bc-camp": [17489, "3′,5′-Cyclic AMP, drawn with the phosphate protonated; it is an anion near pH 7."],
  "bc-cgmp": [16356, "3′,5′-Cyclic GMP, drawn with the phosphate protonated; it is an anion near pH 7."],
  "bc-nad": [15846, "Oxidised form: the nicotinamide ring is a positively charged pyridinium. Phosphates are drawn protonated; with them ionised the molecule is a net anion near pH 7."],
  "bc-nadh": [16908, `Reduced form: the nicotinamide ring is a 1,4-dihydropyridine with two H at C4. ${PROTONATION}`],
  "bc-nadp": [18009, "Oxidised form with the extra phosphate on the adenosine 2′-oxygen. Phosphates are drawn protonated; they are ionised near pH 7."],
  "bc-nadph": [16474, `Reduced form with the extra 2′-phosphate. ${PROTONATION}`],
  "bc-fad": [16238, `${FLAVIN} ${PROTONATION}`],
  "bc-fadh2": [17877, `Fully reduced flavin (two N–H added). ${PROTONATION}`],
  "bc-fmn": [17621, `${FLAVIN} ${PROTONATION}`],
  "bc-coenzyme-a": [15346, `Free thiol form. ${PROTONATION}`],
  "bc-acetyl-coa": [15351, `The acetyl group is a thioester on the coenzyme A sulfur. ${PROTONATION}`],
  "bc-glutathione": [16856, "Reduced form (GSH), drawn neutral. Glutamate is joined through its side-chain carboxyl group."],
  "bc-fructose": [48095, "D-Fructose drawn in its open-chain keto form. In water it is mostly cyclic."],
  "bc-lactate": [422, "(S)-Lactic acid (L), drawn as the neutral acid. Lactate is its anion, the main form near pH 7."],
};

/** Where ChEBI's own name is not the one a student would look for. */
const EXAMPLE_NAMES: Record<string, string> = {
  "org-hemiacetal": "β-D-Glucose (a cyclic hemiacetal)", "org-phosphoanhydride": "ADP", "org-sulfone": "Dimethyl sulfone", "org-carbamate": "Ethyl carbamate (urethane)",
};
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export function structureFor(id: string): EntryMolecule | undefined {
  const group = GROUP_ROWS[id];
  if (group) {
    const [smiles, caption, chebi] = group;
    const example = chebi ? CHEBI[chebi] : undefined;
    return { smiles, kind: "generic", caption, ...(example ? { exampleName: EXAMPLE_NAMES[id] ?? capital(example.name), exampleSmiles: example.smiles } : {}) };
  }
  const biochem = BIOCHEM_STRUCTURES[id];
  return biochem ? { smiles: CHEBI[biochem[0]].smiles, kind: "concrete", caption: biochem[1] } : undefined;
}
