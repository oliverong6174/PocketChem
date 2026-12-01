/** Chemistry collections: functional groups, amino acids, VSEPR shapes, stereochemistry and metabolic molecules. */
import { AMINO_ACID_LIST, type AminoAcid } from "../../biochem/aminoAcids";
import { vseprGeometry } from "../../generalChem/vsepr28";
import { CHEBI, CHEBI_RELEASE } from "./chebiStructures";
import type { MoleculePanel, VisualCollection, VisualItem, VisualSource } from "./types";

export const CHEBI_SOURCE: VisualSource = {
  title: `ChEBI release ${CHEBI_RELEASE}, EMBL-EBI`,
  ref: "https://www.ebi.ac.uk/chebi/",
  covers: "Identity, connectivity and stereochemistry of the real molecules",
  licence: "CC BY 4.0",
};

const at = (subject: "organic" | "general" | "biochemistry", toolId: string) => ({ subject, toolId });
const panel = (label: string, chebi: number): MoleculePanel => ({ label, chebi, smiles: CHEBI[chebi].smiles });

// ---- functional groups -----------------------------------------------------------------------------------------------

/** [entry id, condensed form, tags] */
const GROUPS: Array<[string, string, string]> = [
  ["org-alkane", "single bonds only", "hydrocarbon class"],
  ["org-alkene", "C=C", "hydrocarbon"],
  ["org-alkyne", "C≡C", "hydrocarbon"],
  ["org-arene", "aromatic ring", "hydrocarbon class"],
  ["org-haloalkane", "R–X", "halogen class"],
  ["org-alcohol", "R–OH", "oxygen"],
  ["org-phenol", "Ar–OH", "oxygen"],
  ["org-ether", "R–O–R′", "oxygen"],
  ["org-epoxide", "three-membered C–O–C ring", "oxygen"],
  ["org-hemiacetal", "C(OH)(OR)", "oxygen"],
  ["org-acetal", "C(OR)₂", "oxygen"],
  ["org-aldehyde", "R–CHO", "oxygen carbonyl"],
  ["org-ketone", "R–CO–R′", "oxygen carbonyl"],
  ["org-carboxylic-acid", "R–COOH", "oxygen carbonyl"],
  ["org-ester", "R–COOR′", "oxygen carbonyl"],
  ["org-acid-chloride", "R–COCl", "halogen carbonyl"],
  ["org-acid-anhydride", "R–CO–O–CO–R′", "oxygen carbonyl"],
  ["org-amide", "R–CONH₂", "nitrogen carbonyl"],
  ["org-carbamate", "N–CO–OR", "nitrogen carbonyl"],
  ["org-urea-group", "N–CO–N", "nitrogen carbonyl"],
  ["org-amine", "R–NH₂", "nitrogen"],
  ["org-imine", "C=N", "nitrogen"],
  ["org-enamine", "C=C–N", "nitrogen"],
  ["org-nitrile", "R–C≡N", "nitrogen"],
  ["org-nitro-group", "R–NO₂", "nitrogen"],
  ["org-thiol", "R–SH", "sulfur"],
  ["org-sulfide", "R–S–R′", "sulfur"],
  ["org-disulfide", "R–S–S–R′", "sulfur"],
  ["org-sulfoxide", "R–SO–R′", "sulfur"],
  ["org-sulfone", "R–SO₂–R′", "sulfur"],
  ["org-sulfonic-acid", "R–SO₃H", "sulfur"],
  ["org-sulfonamide", "R–SO₂–N", "sulfur nitrogen"],
  ["org-thioester", "R–CO–SR′", "sulfur carbonyl"],
  ["org-phosphate-ester", "R–O–PO₃H₂", "phosphorus"],
  ["org-phosphonate", "R–PO(OR)₂", "phosphorus"],
  ["org-phosphoanhydride", "P–O–P", "phosphorus"],
];

const CLASS_REMARK: Record<string, string> = {
  "org-alkane": "A compound class: an alkane has no functional group.",
  "org-arene": "A compound class defined by its aromatic ring; benzene is one member.",
  "org-haloalkane": "A compound class defined by a C–X bond.",
};

const GROUP_NAME: Record<string, string> = {
  "org-alkane": "Alkane", "org-alkene": "Alkene", "org-alkyne": "Alkyne", "org-arene": "Arene", "org-haloalkane": "Haloalkane",
  "org-alcohol": "Alcohol", "org-phenol": "Phenol", "org-ether": "Ether", "org-epoxide": "Epoxide", "org-hemiacetal": "Hemiacetal",
  "org-acetal": "Acetal", "org-aldehyde": "Aldehyde", "org-ketone": "Ketone", "org-carboxylic-acid": "Carboxylic acid",
  "org-ester": "Ester", "org-acid-chloride": "Acyl chloride", "org-acid-anhydride": "Acid anhydride", "org-amide": "Amide",
  "org-carbamate": "Carbamate", "org-urea-group": "Urea group", "org-amine": "Amine", "org-imine": "Imine", "org-enamine": "Enamine",
  "org-nitrile": "Nitrile", "org-nitro-group": "Nitro group", "org-thiol": "Thiol", "org-sulfide": "Sulfide",
  "org-disulfide": "Disulfide", "org-sulfoxide": "Sulfoxide", "org-sulfone": "Sulfone", "org-sulfonic-acid": "Sulfonic acid",
  "org-sulfonamide": "Sulfonamide", "org-thioester": "Thioester", "org-phosphate-ester": "Phosphate ester",
  "org-phosphonate": "Phosphonate", "org-phosphoanhydride": "Phosphoanhydride",
};

const functionalGroups: VisualCollection = {
  id: "functional-groups",
  label: "Functional groups",
  subjects: ["organic", "biochemistry"],
  tags: [["hydrocarbon", "Hydrocarbon"], ["halogen", "Halogen"], ["oxygen", "Oxygen"], ["carbonyl", "Carbonyl"], ["nitrogen", "Nitrogen"], ["sulfur", "Sulfur"], ["phosphorus", "Phosphorus"], ["class", "Compound classes"]],
  about: "Generic structures use R for the rest of the molecule; they are not compounds and cannot be copied or analysed. Each example is a real molecule.",
  sources: [{ ...CHEBI_SOURCE, covers: "The example molecules. The generic drawings were checked against the app's own structure patterns, not an external source." }],
  items: GROUPS.map(([id, note, tags]) => ({
    id, entryId: id, name: GROUP_NAME[id], note, tags: tags.split(" "), art: { type: "entry" },
    ...(CLASS_REMARK[id] ? { remarks: [CLASS_REMARK[id]] } : {}),
  })),
};

// ---- amino acids -----------------------------------------------------------------------------------------------------

export const AMINO_ENTRY_ID = (aa: AminoAcid): string =>
  aa.one === "G" ? "bc-glycine" : aa.one === "A" ? "bc-l-alanine" : `bc-aa-${aa.name.toLowerCase().replace(/ /g, "-")}`;

/** Side-chain classes. They overlap, and textbooks differ for G, C, P, Y and H; the choices here are descriptive. */
export const AMINO_TAGS: Record<string, string> = {
  G: "nonpolar", A: "nonpolar aliphatic", V: "nonpolar aliphatic branched", L: "nonpolar aliphatic branched",
  I: "nonpolar aliphatic branched", P: "nonpolar cyclic", M: "nonpolar sulfur", F: "nonpolar aromatic", W: "nonpolar aromatic",
  S: "polar hydroxyl", T: "polar hydroxyl branched", C: "polar sulfur", Y: "polar aromatic hydroxyl", N: "polar amide",
  Q: "polar amide", D: "polar acidic", E: "polar acidic", K: "polar basic", R: "polar basic", H: "polar basic aromatic",
};

const AMINO_REMARKS: Record<string, string> = {
  G: "No stereocentre: the side chain is a second hydrogen on Cα, so there is no D or L form.",
  C: "L-Cysteine is R. The spatial arrangement matches the other L amino acids; sulfur raises the side chain's CIP priority.",
  T: "Two stereocentres: L-threonine is (2S,3R). Its (2S,3S) diastereomer is L-allothreonine.",
  I: "Two stereocentres: L-isoleucine is (2S,3S).",
  P: "The side chain closes a ring onto nitrogen, so the α-amine is secondary.",
  H: "The imidazole side chain has a pKa near 6: it is mostly neutral at pH 7.4, and the neutral ring has two N–H tautomers (one is drawn).",
  M: "Often classed as nonpolar; the sulfur is a thioether and does not ionise.",
};

/** Net charge of the free amino acid from its pKa values (independent sites, Henderson–Hasselbalch). */
export const netChargeAt = (aa: AminoAcid, ph: number): number =>
  aa.groups.reduce((sum, g) => sum + (g.type === "base" ? 1 / (1 + 10 ** (ph - g.pKa)) : -1 / (1 + 10 ** (g.pKa - ph))), 0);

const chargeText = (aa: AminoAcid): string => {
  const charge = netChargeAt(aa, 7.4);
  const whole = Math.round(charge);
  const value = whole > 0 ? `+${whole}` : whole < 0 ? `−${-whole}` : "0";
  return `about ${value} for the free amino acid at pH 7.4 (calculated from the listed pKa values)`;
};

const stereoText = (aa: AminoAcid): string => {
  const entries = Object.entries(aa.stereo);
  if (!entries.length) return "Achiral";
  return entries.length === 1 ? `L, ${entries[0][1]} at Cα` : `L, (2${aa.stereo["Cα"]},3${aa.stereo["Cβ"]})`;
};

const aminoAcids: VisualCollection = {
  id: "amino-acids",
  label: "Amino acids",
  subjects: ["biochemistry", "biology"],
  tags: [["nonpolar", "Nonpolar"], ["polar", "Polar"], ["acidic", "Acidic"], ["basic", "Basic"], ["aromatic", "Aromatic"], ["aliphatic", "Aliphatic"], ["branched", "Branched"], ["hydroxyl", "Hydroxyl"], ["sulfur", "Sulfur"], ["amide", "Amide"], ["cyclic", "Cyclic backbone"]],
  about: "Free L-amino acids drawn uncharged, not as peptide residues. Near pH 7 they exist mainly as zwitterions and other charged forms. Classes overlap.",
  sources: [{ ...CHEBI_SOURCE, covers: "Structures and stereochemistry (compared with the ChEBI L records). pKa values are the app's textbook values and are approximate." }],
  items: AMINO_ACID_LIST.map((aa) => ({
    id: AMINO_ENTRY_ID(aa),
    entryId: AMINO_ENTRY_ID(aa),
    name: aa.one === "A" ? "L-Alanine" : aa.name,
    note: `${aa.three} · ${aa.one}`,
    tags: AMINO_TAGS[aa.one].split(" "),
    art: { type: "entry" } as const,
    facts: [
      ["Codes", `${aa.three}, ${aa.one}`],
      ["Side chain", AMINO_TAGS[aa.one].split(" ").join(", ")],
      ["Stereochemistry", stereoText(aa)],
      ["Ionisable groups", aa.groups.map((g) => `${g.label} (pKa ≈ ${g.pKa})`).join("; ")],
      ["Net charge", chargeText(aa)],
    ] as Array<[string, string]>,
    ...(AMINO_REMARKS[aa.one] ? { remarks: [AMINO_REMARKS[aa.one]] } : {}),
    tool: at("biochemistry", "bcAminoAcids"),
  })),
};

// ---- molecular geometries --------------------------------------------------------------------------------------------

/** [X, E, central atom, ligand, molecule] */
const SHAPES: Array<[number, number, string, string, string]> = [
  [2, 0, "C", "O", "CO₂"], [3, 0, "B", "F", "BF₃"], [2, 1, "S", "O", "SO₂"], [4, 0, "C", "H", "CH₄"], [3, 1, "N", "H", "NH₃"],
  [2, 2, "O", "H", "H₂O"], [5, 0, "P", "Cl", "PCl₅"], [4, 1, "S", "F", "SF₄"], [3, 2, "Cl", "F", "ClF₃"], [2, 3, "Xe", "F", "XeF₂"],
  [6, 0, "S", "F", "SF₆"], [5, 1, "Br", "F", "BrF₅"], [4, 2, "Xe", "F", "XeF₄"],
];

/** Measured angles already used by the app's bonding data (textbook values). */
const OBSERVED: Record<string, string> = { "H₂O": "H–O–H about 104.5°", "NH₃": "H–N–H about 107°" };

export const axe = (X: number, E: number): string => `AX${X > 1 ? "₀₁₂₃₄₅₆"[X] : ""}${E ? `E${E > 1 ? "₀₁₂₃"[E] : ""}` : ""}`;
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

const shapeItems: VisualItem[] = SHAPES.map(([X, E, center, ligand, molecule]) => {
  const outcome = vseprGeometry(X, E);
  if (!outcome.ok) throw new Error(`unsupported VSEPR case ${X},${E}`);
  const { entry, angleClasses } = outcome.value;
  const ideal = angleClasses.map((a) => `${a.deg % 1 === 0 ? a.deg : a.deg.toFixed(1)}°`).join(", ");
  return {
    id: `shape-ax${X}e${E}`,
    entryId: "gc-vsepr",
    name: `${capital(entry.molecularGeometry)}, ${axe(X, E)}`,
    note: `${molecule} · ${ideal}`,
    tags: [`domains-${entry.domains}`, E ? "lone-pairs" : "no-lone-pairs"],
    art: { type: "geometry", X, E, center, ligand },
    facts: [
      ["Notation", axe(X, E)],
      ["Electron-domain geometry", capital(entry.domainGeometry)],
      ["Molecular geometry", capital(entry.molecularGeometry)],
      ["Bonding domains", String(X)],
      ["Lone pairs on the central atom", String(E)],
      ["Ideal angles", ideal],
      ["Example", molecule],
      ...(OBSERVED[molecule] ? [["Observed", OBSERVED[molecule]] as [string, string]] : []),
    ],
    remarks: [
      entry.note,
      E ? "The drawing uses ideal electron-domain angles. Lone pairs distort real molecules, by different amounts in different molecules." : "An idealised VSEPR drawing, not an optimised molecular structure.",
    ],
    tool: at("general", "gcBonding"),
  };
});

const geometries: VisualCollection = {
  id: "molecular-geometries",
  label: "Molecular geometries",
  subjects: ["general", "organic"],
  tags: [["domains-2", "2 domains"], ["domains-3", "3 domains"], ["domains-4", "4 domains"], ["domains-5", "5 domains"], ["domains-6", "6 domains"], ["no-lone-pairs", "No lone pairs"], ["lone-pairs", "With lone pairs"]],
  about: "Ideal VSEPR directions from the Bonding & geometry tool's model. Angles are ideal values unless marked observed.",
  sources: [],
  items: shapeItems,
};

// ---- stereochemistry -------------------------------------------------------------------------------------------------

const conformations = at("organic", "conformations");
const stereo = (id: string, entryId: string, name: string, note: string, tags: string, art: VisualItem["art"], remarks: string[], extra: Partial<VisualItem> = {}): VisualItem =>
  ({ id, entryId, name, note, tags: tags.split(" "), art, remarks, ...extra });
const molecules = (...panels: MoleculePanel[]): VisualItem["art"] => ({ type: "molecules", panels });

const stereochemistry: VisualCollection = {
  id: "stereochemistry",
  label: "Stereochemistry",
  subjects: ["organic", "biochemistry"],
  tags: [["isomers", "Isomer relationships"], ["descriptors", "Descriptors"], ["projections", "Projections"], ["conformations", "Conformations"]],
  about: "Reference comparisons, not stereochemistry calculations. Use the Conformations and Properties tools for your own molecules.",
  sources: [
    { ...CHEBI_SOURCE, covers: "The compared molecules and their descriptors" },
    { title: "IUPAC-IUBMB Nomenclature of Carbohydrates, 2-Carb-5", ref: "https://iupac.qmul.ac.uk/2carb/05.html", covers: "Haworth orientation: groups on the right in the Fischer projection lie below the ring", licence: "no open licence stated; cited only" },
  ],
  items: [
    stereo("stereo-constitutional", "org-constitutional-isomers", "Constitutional isomers", "C₂H₆O, different connectivity", "isomers",
      molecules(panel("Ethanol", 16236), panel("Dimethyl ether", 28887)), ["Same formula, different atom-to-atom connections."]),
    stereo("stereo-enantiomers", "org-enantiomers", "Enantiomers", "Non-superimposable mirror images", "isomers",
      molecules(panel("L-Alanine (S)", 16977), panel("D-Alanine (R)", 15570)), ["Every stereocentre is inverted."]),
    stereo("stereo-diastereomers", "org-diastereomers", "Diastereomers", "Stereoisomers that are not mirror images", "isomers",
      molecules(panel("L-Threonine (2S,3R)", 16857), panel("L-Allothreonine (2S,3S)", 28718)), ["One stereocentre is the same and the other is inverted."]),
    stereo("stereo-meso", "org-meso", "Meso compound", "Stereocentres, yet achiral", "isomers",
      molecules(panel("meso-Tartaric acid (2R,3S)", 15673)), ["An internal mirror plane (in a suitable conformation) relates the two halves, so the molecule is superimposable on its mirror image."]),
    stereo("stereo-racemic", "org-racemic-mixture", "Racemic mixture", "1 : 1 mixture of both enantiomers", "isomers",
      molecules(panel("(R)-Lactic acid, 50 %", 42111), panel("(S)-Lactic acid, 50 %", 422)), ["The sample contains both molecules in equal amounts; neither drawing alone represents it. Net optical rotation is zero."]),
    stereo("stereo-rs", "org-rs-configuration", "R and S configuration", "(S)-Lactic acid", "descriptors",
      molecules(panel("(S)-Lactic acid", 422)), ["With H pointing away, OH → COOH → CH₃ runs anticlockwise: S."], { facts: [["Priorities", "OH > COOH > CH₃ > H"]] }),
    stereo("stereo-ez", "org-ez-configuration", "E and Z configuration", "But-2-ene", "descriptors",
      molecules(panel("(E)-But-2-ene", 48365), panel("(Z)-But-2-ene", 48366)), ["On each alkene carbon CH₃ outranks H. Z: the higher-priority groups are on the same side; E: opposite sides. E/Z is not always the same as trans/cis."]),
    stereo("stereo-fischer", "org-fischer-projection", "Fischer projection", "D-Glyceraldehyde", "projections",
      { type: "diagram", diagram: "fischer", panels: [panel("D-Glyceraldehyde (R)", 17378)] }, ["Horizontal bonds come toward the viewer; vertical bonds go away. The most oxidised carbon is drawn at the top, and OH on the right marks the D series."]),
    stereo("stereo-haworth", "org-haworth-projection", "Haworth projection", "α- and β-D-Glucopyranose", "projections",
      { type: "diagram", diagram: "haworth", panels: [panel("α-D-Glucopyranose", 17925), panel("β-D-Glucopyranose", 15903)] }, ["The anomers differ only at C1: for a D sugar, α has the C1 OH below the ring and β above.", "The flat ring is a drawing convention; pyranoses are mostly chairs."]),
    stereo("stereo-newman", "org-newman-projection", "Newman projection", "Ethane: staggered and eclipsed", "projections conformations",
      { type: "diagram", diagram: "newman-ethane" }, ["View along the C–C bond. The front carbon is the point where three lines meet; the rear carbon is the circle.", "Eclipsed bonds are drawn slightly offset so that both can be seen."], { tool: conformations }),
    stereo("stereo-gauche-anti", "org-gauche-anti", "Anti and gauche", "Butane along C2–C3", "conformations",
      { type: "diagram", diagram: "newman-butane" }, ["Anti: CH₃–C–C–CH₃ dihedral 180°. Gauche: 60°. Both are staggered; anti is lower in energy for butane."], { tool: conformations }),
    stereo("stereo-chair", "org-chair-conformation", "Chair flip", "Methylcyclohexane", "conformations",
      { type: "diagram", diagram: "chair-flip" }, ["A ring flip turns equatorial into axial and the reverse. A group that is up stays up.", "The equatorial conformer is favoured for methylcyclohexane."], { tool: conformations }),
    stereo("stereo-axial", "org-axial-equatorial", "Axial and equatorial", "Every ring carbon has one of each", "conformations",
      { type: "diagram", diagram: "chair-positions" }, ["Axial bonds are parallel to the ring axis and alternate up and down. Equatorial bonds point outward."], { tool: conformations }),
  ],
};

// ---- metabolic molecules ---------------------------------------------------------------------------------------------

/** [entry id, name, note, tags] */
const METABOLITES: Array<[string, string, string, string]> = [
  ["bc-atp", "ATP", "adenine, ribose, 3 phosphates", "nucleotide"],
  ["bc-adp", "ADP", "2 phosphates", "nucleotide"],
  ["bc-amp", "AMP", "1 phosphate", "nucleotide"],
  ["bc-camp", "Cyclic AMP", "3′,5′-cyclic phosphate", "nucleotide"],
  ["bc-cgmp", "Cyclic GMP", "guanine, cyclic phosphate", "nucleotide"],
  ["bc-nad", "NAD⁺", "oxidised, pyridinium ring", "redox"],
  ["bc-nadh", "NADH", "reduced, dihydropyridine", "redox"],
  ["bc-nadp", "NADP⁺", "oxidised, extra 2′-phosphate", "redox"],
  ["bc-nadph", "NADPH", "reduced, extra 2′-phosphate", "redox"],
  ["bc-fad", "FAD", "oxidised flavin", "redox"],
  ["bc-fadh2", "FADH₂", "reduced flavin", "redox"],
  ["bc-fmn", "FMN", "flavin without AMP", "redox"],
  ["bc-coenzyme-a", "Coenzyme A", "free thiol", "carrier"],
  ["bc-acetyl-coa", "Acetyl-CoA", "acetyl thioester", "carrier"],
  ["bc-glutathione", "Glutathione", "γ-Glu–Cys–Gly", "redox"],
  ["bc-spermidine", "Spermidine", "3 nitrogens", "polyamine"],
  ["bc-spermine", "Spermine", "4 nitrogens", "polyamine"],
  ["bc-d-glucose", "D-Glucose", "aldohexose, open chain", "sugar"],
  ["bc-fructose", "Fructose", "ketohexose, open chain", "sugar"],
  ["bc-pyruvic-acid", "Pyruvic acid", "3-carbon keto acid", "carbon"],
  ["bc-lactate", "Lactate", "L, drawn as the acid", "carbon"],
  ["bc-citric-acid", "Citric acid", "tricarboxylic acid", "tca carbon"],
  ["bc-alpha-ketoglutaric-acid", "α-Ketoglutarate", "5-carbon keto diacid", "tca carbon"],
  ["bc-succinate", "Succinate", "4-carbon saturated diacid", "tca carbon"],
  ["bc-fumarate", "Fumarate", "trans alkene diacid", "tca carbon"],
  ["bc-malate", "L-Malate", "hydroxy diacid", "tca carbon"],
  ["bc-oxaloacetate", "Oxaloacetate", "keto diacid", "tca carbon"],
];

const metabolic: VisualCollection = {
  id: "metabolic-molecules",
  label: "Metabolic molecules",
  subjects: ["biochemistry", "biology"],
  tags: [["nucleotide", "Nucleotides"], ["redox", "Redox cofactors"], ["carrier", "Acyl carriers"], ["polyamine", "Polyamines"], ["sugar", "Sugars"], ["carbon", "Carbon metabolites"], ["tca", "Citric acid cycle"]],
  about: "One protonation state is drawn for each molecule; the caption names it. Charges near pH 7 usually differ.",
  sources: [CHEBI_SOURCE],
  items: METABOLITES.map(([id, name, note, tags]) => ({ id, entryId: id, name, note, tags: tags.split(" "), art: { type: "entry" } })),
};

export const CHEMISTRY_COLLECTIONS: VisualCollection[] = [functionalGroups, aminoAcids, geometries, stereochemistry];
export const METABOLIC_COLLECTION = metabolic;
