/** Biochemistry vocabulary. Amino-acid identities and structures come from the app's amino-acid data. */
import { AMINO_ACID_LIST } from "../../../biochem/aminoAcids";
import { metaboliteOf } from "../../../biochem/metabolism/network";
import type { LibraryEntry } from "../../types";
import { at, concrete, equation } from "../kit";
import { rows } from "./row";

const BC: ["biochemistry"] = ["biochemistry"];
const BB: ["biochemistry", "biology"] = ["biochemistry", "biology"];

const NONPOLAR = "Nonpolar side chain";
const AROMATIC = "Aromatic side chain";
const POLAR = "Polar, usually uncharged side chain";
const ACIDIC = "Acidic side chain, mostly negatively charged near pH 7";
const BASIC = "Basic side chain, mostly positively charged near pH 7";

/** [one-letter code, side-chain description, class, further note]. Glycine and L-alanine have their own entries. */
const SIDE_CHAINS: Array<[one: string, sideChain: string, group: string, note?: string]> = [
  ["V", "an isopropyl", NONPOLAR],
  ["L", "an isobutyl", NONPOLAR],
  ["I", "a sec-butyl", NONPOLAR, "It has a second stereocentre in the side chain."],
  ["P", "a ring that joins back to the backbone nitrogen as its", NONPOLAR, "Its secondary amine restricts the backbone."],
  ["M", "a thioether (–CH₂CH₂SCH₃)", NONPOLAR],
  ["F", "a benzyl", AROMATIC],
  ["W", "an indole-containing", AROMATIC],
  ["Y", "a phenol-containing", AROMATIC, "The phenol can be phosphorylated and ionises only at high pH."],
  ["S", "a hydroxymethyl", POLAR, "A common phosphorylation site."],
  ["T", "a 1-hydroxyethyl", POLAR, "It has a second stereocentre in the side chain."],
  ["C", "a thiol (–CH₂SH)", POLAR, "Two cysteines can form a disulfide bond. Its configuration is R because sulfur raises the side chain's priority, although it is still the L amino acid."],
  ["N", "a carboxamide (–CH₂CONH₂)", POLAR],
  ["Q", "a longer carboxamide (–CH₂CH₂CONH₂)", POLAR],
  ["D", "a carboxylic acid (–CH₂COOH)", ACIDIC, "The conjugate base form is aspartate."],
  ["E", "a longer carboxylic acid (–CH₂CH₂COOH)", ACIDIC, "The conjugate base form is glutamate."],
  ["K", "a four-carbon chain ending in an amino", BASIC],
  ["R", "a guanidinium-forming", BASIC],
  ["H", "an imidazole", "Basic side chain with a pKa near 6, so its protonated fraction is sensitive to pH and surroundings"],
];

const aminoAcids: LibraryEntry[] = SIDE_CHAINS.map(([one, sideChain, group, note]) => {
  const aa = AMINO_ACID_LIST.find((a) => a.one === one)!;
  const pKa = aa.groups.find((g) => g.id === "side-chain")?.pKa;
  return {
    id: `bc-aa-${aa.name.toLowerCase().replace(/[^a-z]+/g, "-")}`,
    name: aa.name,
    subjects: ["biochemistry", "biology", "organic"],
    category: "molecule",
    synonyms: [`L-${aa.name.toLowerCase()}`],
    abbreviations: [aa.three],
    keywords: [one, "amino acid"],
    definition: `A standard amino acid with ${sideChain} side chain.`,
    explanation: [`Three-letter code ${aa.three}, one-letter code ${one}.`, `${group}.`, pKa === undefined ? "" : `Typical free amino-acid side-chain pKa about ${pKa}.`, note ?? ""].filter(Boolean).join(" "),
    molecule: concrete(aa.smiles, "L enantiomer, drawn in the neutral form. The charge depends on pH."),
    limitations: "The pKa values and charge of a residue shift with its environment in a protein.",
    related: ["bc-amino-acids"],
    destinations: [at("biochemistry", "bcAminoAcids")],
  };
});

const stored = (id: string) => concrete(metaboliteOf(id)?.structure?.smiles ?? "", "Drawn as the neutral acid. Near pH 7 the carboxyl groups are mostly ionised.");

const molecules: LibraryEntry[] = rows(BB, [
  ["bc-alpha-ketoglutaric-acid", "α-Ketoglutarate", "A five-carbon dicarboxylic keto acid of the citric acid cycle and the usual partner in transamination.", { synonyms: ["alpha-ketoglutaric acid", "2-oxoglutarate"], abbreviations: ["α-KG", "AKG"], molecule: stored("akg"), related: ["bc-citric-acid-cycle", "bc-transamination"] }],
  ["bc-succinate", "Succinate", "A four-carbon dicarboxylate of the citric acid cycle, oxidised to fumarate.", { synonyms: ["succinic acid"], molecule: stored("succinate"), related: ["bc-fumarate", "bc-citric-acid-cycle"] }],
  ["bc-fumarate", "Fumarate", "The trans (E) four-carbon unsaturated dicarboxylate of the citric acid and urea cycles.", { synonyms: ["fumaric acid"], explanation: "Its cis isomer, maleate, is a different compound.", molecule: stored("fumarate"), related: ["bc-malate", "bc-urea-cycle"] }],
  ["bc-malate", "L-Malate", "A four-carbon hydroxy dicarboxylate of the citric acid cycle, oxidised to oxaloacetate.", { synonyms: ["malate", "malic acid"], molecule: stored("malate"), related: ["bc-oxaloacetate"] }],
  ["bc-oxaloacetate", "Oxaloacetate", "A four-carbon keto dicarboxylate that condenses with acetyl-CoA to start the citric acid cycle.", { synonyms: ["oxaloacetic acid"], abbreviations: ["OAA"], molecule: stored("oaa"), related: ["bc-citric-acid", "bc-gluconeogenesis"] }],
  ["bc-urea", "Urea", "The small, water-soluble compound in which mammals mainly excrete surplus nitrogen.", { molecule: concrete("NC(N)=O"), related: ["bc-urea-cycle"] }],
  ["bc-lactate", "Lactate", "The conjugate base of lactic acid, formed by reducing pyruvate.", { synonyms: ["lactic acid"], explanation: "Mammalian lactate dehydrogenase mainly forms L-lactate.", related: ["bc-cori-cycle", "bc-fermentation"] }],
  ["bc-fructose", "Fructose", "A six-carbon ketose, an isomer of glucose.", { synonyms: ["D-fructose", "fruit sugar"], explanation: "Mostly cyclic in water.", related: ["bc-d-glucose", "bc-monosaccharide"] }],
  ["bc-putrescine", "Putrescine", "A four-carbon diamine made by decarboxylating ornithine; a precursor of the larger polyamines.", { synonyms: ["1,4-diaminobutane"], molecule: concrete("NCCCCN", "Drawn neutral; protonated at physiological pH."), related: ["bc-spermidine", "bc-polyamine"] }],
  ["bc-spermidine", "Spermidine", "A polyamine with three nitrogens, made from putrescine.", { molecule: concrete("NCCCNCCCCN", "Drawn neutral; protonated at physiological pH."), related: ["bc-spermine", "bc-polyamine"] }],
  ["bc-spermine", "Spermine", "A polyamine with four nitrogens, made from spermidine.", { molecule: concrete("NCCCNCCCCNCCCN", "Drawn neutral; protonated at physiological pH."), related: ["bc-spermidine", "bc-polyamine"] }],
  ["bc-polyamine", "Polyamine", "A compound with several amine groups; in cells, mainly positively charged molecules that bind nucleic acids.", { related: ["bc-putrescine", "bc-spermidine", "bc-spermine"] }],
  ["bc-adp", "ADP", "Adenosine diphosphate: adenine, ribose and two phosphate groups.", { synonyms: ["adenosine diphosphate", "adenosine 5′-diphosphate"], related: ["bc-atp", "bc-amp"] }],
  ["bc-amp", "AMP", "Adenosine monophosphate: adenine, ribose and one phosphate group.", { synonyms: ["adenosine monophosphate", "adenylate"], explanation: "A signal of low cellular energy. Not the same as cyclic AMP.", related: ["bc-adp", "bc-camp"] }],
  ["bc-camp", "Cyclic AMP", "AMP whose phosphate links both the 3′ and 5′ oxygens of ribose; a second messenger made by adenylyl cyclase.", { synonyms: ["adenosine 3′,5′-cyclic monophosphate"], abbreviations: ["cAMP"], related: ["bio-camp", "bio-pka", "bc-amp"] }],
  ["bc-cgmp", "Cyclic GMP", "The 3′,5′-cyclic form of guanosine monophosphate, a second messenger made by guanylyl cyclases.", { abbreviations: ["cGMP"], related: ["bc-camp", "bio-second-messenger"] }],
  ["bc-nadh", "NADH", "The reduced form of NAD⁺; it carries a hydride, much of it to the electron transport chain.", { synonyms: ["reduced nicotinamide adenine dinucleotide"], related: ["bc-nad", "bc-electron-transport-chain"] }],
  ["bc-nadp", "NADP⁺", "The oxidised form of nicotinamide adenine dinucleotide phosphate.", { synonyms: ["nicotinamide adenine dinucleotide phosphate"], abbreviations: ["NADP+"], related: ["bc-nadph", "bc-nad"] }],
  ["bc-nadph", "NADPH", "The reduced form of NADP⁺, the main electron donor for reductive biosynthesis and antioxidant defence.", { related: ["bc-nadp", "bc-pentose-phosphate"] }],
  ["bc-fadh2", "FADH₂", "The fully reduced form of FAD, usually bound to its enzyme.", { abbreviations: ["FADH2"], related: ["bc-fad", "bc-electron-transport-chain"] }],
  ["bc-fmn", "FMN", "Flavin mononucleotide, a riboflavin-derived redox cofactor, present in respiratory complex I.", { synonyms: ["flavin mononucleotide"], related: ["bc-fad", "bc-vitamin"] }],
  ["bc-acetyl-coa", "Acetyl-CoA", "An acetyl group carried by coenzyme A as a thioester; the entry point of the citric acid cycle.", { synonyms: ["acetyl coenzyme A"], related: ["bc-coenzyme-a", "bc-pyruvate-oxidation"] }],
  ["bc-glutathione", "Glutathione", "A tripeptide of glutamate, cysteine and glycine that protects cells as a thiol reductant.", { abbreviations: ["GSH", "GSSG"], explanation: "Glutamate is joined through its side-chain carboxyl group. GSSG is the oxidised disulfide dimer.", related: ["bc-disulfide-bond", "bc-nadph"] }],
  ["bc-vitamin", "Vitamin", "An organic compound needed in small amounts that an organism cannot make in sufficient quantity.", { explanation: "Many B vitamins are precursors of coenzymes. Vitamins A, D, E and K are fat-soluble; B vitamins and C are water-soluble.", related: ["bc-coenzyme"] }],
  ["bc-lipid", "Lipid", "A broad class of hydrophobic or amphipathic biomolecules, including fats, phospholipids and steroids.", { related: ["bc-fatty-acid", "bc-triacylglycerol", "bc-phospholipid", "bc-steroid"] }],
  ["bc-fatty-acid", "Fatty acid", "A carboxylic acid with a long hydrocarbon chain.", { synonyms: ["saturated fatty acid", "unsaturated fatty acid"], explanation: "Natural unsaturated fatty acids usually have cis double bonds, which lower packing and melting point.", related: ["bc-lipid", "bc-beta-oxidation"] }],
  ["bc-triacylglycerol", "Triacylglycerol", "Glycerol esterified with three fatty acids; the main store of fat.", { synonyms: ["triglyceride", "fat"], related: ["bc-fatty-acid", "org-saponification"] }],
  ["bc-phospholipid", "Phospholipid", "An amphipathic lipid with a phosphate-containing head group and hydrophobic tails; a main membrane component.", { related: ["bio-bilayer", "bc-lipid"] }],
  ["bc-steroid", "Steroid", "A lipid built on a fused four-ring carbon skeleton.", { synonyms: ["cholesterol", "sterol"], related: ["bc-lipid"] }],
  ["bc-monosaccharide", "Monosaccharide", "A single sugar unit that cannot be hydrolysed to smaller sugars.", { synonyms: ["simple sugar", "aldose", "ketose"], related: ["bc-d-glucose", "bc-glycosidic-bond"] }],
  ["bc-polysaccharide", "Polysaccharide", "A polymer of many monosaccharide units joined by glycosidic bonds.", { synonyms: ["glycogen", "starch", "cellulose"], related: ["bc-glycosidic-bond"] }],
  ["bc-glycosidic-bond", "Glycosidic bond", "The link from the anomeric carbon of a sugar to another group, often another sugar.", { related: ["org-anomers", "bc-polysaccharide"] }],
  ["bc-nucleotide", "Nucleotide", "A nitrogenous base joined to a five-carbon sugar carrying one or more phosphate groups.", { synonyms: ["nucleoside", "purine", "pyrimidine"], explanation: "A nucleoside is the base and sugar without phosphate.", related: ["bio-dna", "bio-rna"] }],
], "molecule");

const proteins = rows(BB, [
  ["bc-primary-structure", "Primary structure", "The sequence of amino-acid residues in a polypeptide.", { related: ["bc-protein-structure", "bc-peptide-bond"], to: ["biochemistry/bcProteins"] }],
  ["bc-alpha-helix", "α-Helix", "A right-handed protein helix stabilised by backbone hydrogen bonds from each C=O to the N–H four residues ahead.", { synonyms: ["alpha helix"], related: ["bc-beta-sheet", "bc-secondary-structure"] }],
  ["bc-beta-sheet", "β-Sheet", "Extended polypeptide strands, parallel or antiparallel, held side by side by backbone hydrogen bonds.", { synonyms: ["beta sheet", "beta-pleated sheet", "beta strand"], related: ["bc-alpha-helix"] }],
  ["bc-tertiary-structure", "Tertiary structure", "The overall three-dimensional fold of one polypeptide chain.", { related: ["bc-protein-structure", "bc-quaternary-structure"] }],
  ["bc-quaternary-structure", "Quaternary structure", "The arrangement of two or more polypeptide subunits in one complex.", { synonyms: ["subunit", "oligomer"], related: ["bc-tertiary-structure"] }],
  ["bc-protein-domain", "Protein domain", "A part of a protein that folds, and often functions, semi-independently.", { related: ["bc-tertiary-structure"] }],
  ["bc-protein-folding", "Protein folding", "The process by which a polypeptide reaches its functional three-dimensional shape.", { category: "process", explanation: "The hydrophobic effect is a major driving force.", related: ["bc-chaperone", "bc-denaturation"] }],
  ["bc-chaperone", "Molecular chaperone", "A protein that helps others fold or assemble and prevents aggregation without becoming part of the final structure.", { synonyms: ["chaperonin", "heat shock protein"], related: ["bc-protein-folding"] }],
  ["bc-denaturation", "Denaturation", "Loss of a macromolecule's functional folded structure without necessarily breaking its covalent backbone.", { category: "process", synonyms: ["melting"], related: ["bc-protein-folding"] }],
  ["bc-disulfide-bond", "Disulfide bond", "A covalent S–S link between two cysteine residues, formed by oxidation.", { synonyms: ["disulphide bridge"], related: ["org-disulfide", "bc-aa-cysteine"] }],
  ["bc-ptm", "Post-translational modification", "A covalent change to a protein after or during its synthesis.", { abbreviations: ["PTM"], example: "Phosphorylation, glycosylation, acetylation, ubiquitination.", related: ["bio-protein-kinase", "bc-ubiquitin"] }],
  ["bc-ubiquitin", "Ubiquitination", "Attachment of the small protein ubiquitin to a target; some linkage patterns mark proteins for proteasomal degradation.", { category: "process", synonyms: ["ubiquitin", "proteasome"], related: ["bc-ptm"] }],
  ["bc-isoelectric-point", "Isoelectric point", "The pH at which a molecule has zero average net charge.", { abbreviations: ["pI"], synonyms: ["zwitterion"], explanation: "A zwitterion carries both charges yet is neutral overall.", related: ["org-pka"], to: ["biochemistry/bcProteins"] }],
  ["bc-hydrophobic-effect", "Hydrophobic effect", "The tendency of nonpolar groups to cluster in water, driven largely by the water's entropy.", { subjects: ["biochemistry", "general", "biology"], related: ["bc-protein-folding", "gc-enthalpy-entropy"] }],
]);

const enzymes = rows(BC, [
  ["bc-substrate", "Substrate", "The molecule on which an enzyme acts.", { related: ["bc-enzyme", "bc-active-site"] }],
  ["bc-active-site", "Active site", "The region of an enzyme that binds the substrate and carries out catalysis.", { related: ["bc-substrate", "bc-induced-fit"] }],
  ["bc-transition-state-stabilization", "Transition-state stabilisation", "Catalysis arising because an enzyme binds the transition state more tightly than the substrate, lowering the activation energy.", { category: "principle", synonyms: ["transition-state stabilization"], explanation: "The overall equilibrium is unchanged.", related: ["org-transition-state", "gc-catalyst"] }],
  ["bc-induced-fit", "Induced fit", "A model in which substrate binding changes the enzyme's shape into its catalytically competent form.", { synonyms: ["lock and key"], related: ["bc-active-site"] }],
  ["bc-coenzyme", "Coenzyme", "An organic cofactor, often vitamin-derived, that carries electrons or chemical groups.", { related: ["bc-cofactor", "bc-prosthetic-group"] }],
  ["bc-prosthetic-group", "Prosthetic group", "A cofactor bound tightly or covalently that stays with its enzyme through the catalytic cycle.", { related: ["bc-cofactor", "bc-coenzyme"] }],
  ["bc-apoenzyme", "Apoenzyme and holoenzyme", "The apoenzyme is the protein without its required cofactor; the holoenzyme is the complete, active form.", { synonyms: ["apoenzyme", "holoenzyme"], related: ["bc-cofactor"] }],
  ["bc-km", "Michaelis constant", "The substrate concentration at which a Michaelis–Menten enzyme works at half its maximum rate.", { category: "equation", abbreviations: ["Km", "KM"], equation: equation("Km = (k₋₁ + k_cat) / k₁", ["k₁", "association rate constant", "L mol⁻¹ s⁻¹"], ["k₋₁", "dissociation rate constant", "s⁻¹"], ["k_cat", "catalytic rate constant", "s⁻¹"]), limitations: "Km equals the substrate dissociation constant only when k_cat is much smaller than k₋₁.", related: ["bc-enzyme-kinetics", "bc-vmax"], to: ["biochemistry/bcEnzymes"] }],
  ["bc-vmax", "Maximum reaction velocity", "The limiting initial rate approached when an enzyme is saturated with substrate.", { category: "equation", abbreviations: ["Vmax"], equation: equation("Vmax = k_cat [E]_total", ["Vmax", "limiting rate", "mol L⁻¹ s⁻¹"], ["k_cat", "turnover number", "s⁻¹"], ["[E]_total", "total active-site concentration", "mol L⁻¹"]), related: ["bc-km", "bc-turnover-number"], to: ["biochemistry/bcEnzymes"] }],
  ["bc-turnover-number", "Turnover number", "The number of substrate molecules converted per active site per unit time at saturation.", { abbreviations: ["kcat"], synonyms: ["catalytic constant"], related: ["bc-vmax", "bc-catalytic-efficiency"] }],
  ["bc-catalytic-efficiency", "Catalytic efficiency", "The ratio k_cat/Km, the apparent second-order rate constant at low substrate concentration.", { synonyms: ["specificity constant"], abbreviations: ["kcat/Km"], explanation: "Its upper limit is set by diffusion.", related: ["bc-turnover-number", "bc-km"] }],
  ["bc-competitive-inhibition", "Competitive inhibition", "The inhibitor binds the free enzyme in competition with substrate: apparent Km rises and Vmax is unchanged.", { synonyms: ["competitive inhibitor"], explanation: "Enough substrate overcomes it.", related: ["bc-enzyme-inhibition", "bc-mixed-inhibition"], to: ["biochemistry/bcEnzymes"] }],
  ["bc-uncompetitive-inhibition", "Uncompetitive inhibition", "The inhibitor binds only the enzyme–substrate complex: apparent Km and Vmax fall by the same factor.", { synonyms: ["uncompetitive inhibitor"], related: ["bc-competitive-inhibition", "bc-mixed-inhibition"], to: ["biochemistry/bcEnzymes"] }],
  ["bc-mixed-inhibition", "Mixed inhibition", "The inhibitor binds both the free enzyme and the enzyme–substrate complex, lowering Vmax and generally changing apparent Km.", { synonyms: ["mixed inhibitor"], related: ["bc-noncompetitive-inhibition"], to: ["biochemistry/bcEnzymes"] }],
  ["bc-noncompetitive-inhibition", "Noncompetitive inhibition", "The special case of mixed inhibition with equal affinity for free enzyme and complex: Vmax falls and Km is unchanged.", { synonyms: ["pure noncompetitive inhibition", "non-competitive inhibition"], limitations: "Some texts use the word loosely for any mixed inhibition.", related: ["bc-mixed-inhibition"], to: ["biochemistry/bcEnzymes"] }],
  ["bc-cooperativity", "Cooperativity", "Binding of a ligand at one site changes the affinity of other sites, often giving a sigmoidal curve.", { synonyms: ["positive cooperativity", "Hill coefficient", "sigmoidal"], related: ["bc-allosteric-regulation"] }],
  ["bc-feedback-inhibition", "Feedback inhibition", "A pathway product inhibits an earlier enzyme, limiting its own production.", { category: "process", related: ["bc-allosteric-regulation", "bc-regulation"] }],
  ["bc-isozyme", "Isozymes", "Different protein forms that catalyse the same reaction but differ in properties or regulation.", { synonyms: ["isoenzyme", "isozyme"], related: ["bc-enzyme"] }],
  ["bc-zymogen", "Zymogen", "An inactive enzyme precursor activated by cleaving part of its chain.", { synonyms: ["proenzyme"], related: ["bc-enzyme", "bio-caspases"] }],
]);

const metabolism = rows(BB, [
  ["bc-metabolism", "Metabolism", "The whole set of chemical reactions of a living cell or organism.", { related: ["bc-anabolism", "bc-catabolism"] }],
  ["bc-anabolism", "Anabolism", "Pathways that build larger molecules from smaller ones, consuming energy and reducing power.", { related: ["bc-catabolism"] }],
  ["bc-catabolism", "Catabolism", "Pathways that break molecules down and capture energy and reducing power.", { related: ["bc-anabolism"] }],
  ["bc-glycogenesis", "Glycogenesis", "Synthesis of glycogen from glucose.", { related: ["bc-glycogenolysis", "bc-polysaccharide"] }],
  ["bc-glycogenolysis", "Glycogenolysis", "Breakdown of glycogen to glucose 1-phosphate and some free glucose.", { related: ["bc-glycogenesis"] }],
  ["bc-pentose-phosphate", "Pentose phosphate pathway", "A branch from glucose 6-phosphate that produces NADPH and ribose 5-phosphate.", { synonyms: ["hexose monophosphate shunt"], abbreviations: ["PPP"], related: ["bc-nadph", "bc-glycolysis"] }],
  ["bc-pyruvate-oxidation", "Pyruvate oxidation", "Conversion of pyruvate to acetyl-CoA, CO₂ and NADH by the pyruvate dehydrogenase complex.", { synonyms: ["pyruvate dehydrogenase", "PDH"], related: ["bc-acetyl-coa", "bc-citric-acid-cycle"], to: ["biochemistry/bcMetabolism"] }],
  ["bc-electron-transport-chain", "Electron transport chain", "Membrane carriers that pass electrons to an acceptor such as O₂ and use the energy to move protons.", { abbreviations: ["ETC"], synonyms: ["respiratory chain"], related: ["bc-oxphos", "bc-chemiosmosis"], to: ["biochemistry/bcMetabolism"] }],
  ["bc-chemiosmosis", "Chemiosmosis", "Use of an electrochemical proton gradient across a membrane to drive ATP synthesis or other work.", { synonyms: ["proton motive force", "ATP synthase"], related: ["bc-oxphos", "bio-electrochemical-gradient"] }],
  ["bc-substrate-level-phosphorylation", "Substrate-level phosphorylation", "ATP or GTP made by direct transfer of phosphoryl or energy from a reactive intermediate, without a membrane gradient.", { related: ["bc-oxphos", "bc-glycolysis"] }],
  ["bc-fermentation", "Fermentation", "Catabolism that regenerates NAD⁺ without an electron transport chain, using an organic acceptor.", { synonyms: ["anaerobic glycolysis", "lactic acid fermentation"], related: ["bc-lactate", "bc-nad"] }],
  ["bc-photosynthesis", "Photosynthesis", "Use of light energy to make organic compounds from CO₂.", { synonyms: ["light reactions", "Calvin cycle"], related: ["bio-chloroplast"] }],
  ["bc-deamination", "Deamination", "Removal of an amino group, releasing ammonia in oxidative deamination.", { related: ["bc-transamination", "bc-urea-cycle"] }],
  ["bc-cori-cycle", "Cori cycle", "Lactate from muscle returns to the liver, is rebuilt into glucose and is sent back.", { related: ["bc-lactate", "bc-gluconeogenesis"] }],
]);
for (const entry of metabolism) if (entry.category === "concept") entry.category = "process";
for (const id of ["bc-glycogenesis", "bc-glycogenolysis", "bc-pentose-phosphate", "bc-cori-cycle", "bc-electron-transport-chain"]) metabolism.find((e) => e.id === id)!.category = "pathway";

export const BIOCHEM_VOCAB: LibraryEntry[] = [...aminoAcids, ...molecules, ...proteins, ...enzymes, ...metabolism];
