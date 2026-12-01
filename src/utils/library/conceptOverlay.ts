/**
 * Which concept-index entries appear in the Library, and what the Library adds to each. Names, definitions, aliases and the
 * primary tool link stay in the concept index. A concept not listed here (a tool-like or very narrow topic) is still found by
 * global search and still opens its tool; it simply has no Library entry yet.
 */
import type { SubjectId } from "../../navigation/subjects";
import type { LibraryCategory, LibraryEntry } from "./types";

export type ConceptOverlay = Partial<Omit<LibraryEntry, "id" | "name" | "definition" | "subjects" | "category">> & {
  category?: LibraryCategory;
  /** Subjects besides the concept's own. */
  also?: SubjectId[];
};

const process = { category: "process" } as const;
const principle = { category: "principle" } as const;
const pathway = { category: "pathway" } as const;
const equation = (text: string, ...variables: Array<[string, string, string?]>) => ({
  text,
  variables: variables.map(([symbol, meaning, unit]) => ({ symbol, meaning, ...(unit ? { unit } : {}) })),
});

export const CONCEPT_OVERLAY: Record<string, ConceptOverlay> = {
  // Organic Chemistry
  "org-functional-groups": { related: ["org-alcohol", "org-aldehyde", "org-ketone", "org-carboxylic-acid", "org-amine"] },
  "org-stereochemistry": { also: ["biochemistry"], related: ["org-chirality", "org-enantiomers", "org-diastereomers"] },
  "org-conformations": {},
  "org-spectroscopy": {},

  // General Chemistry
  "gc-ph": { also: ["biochemistry"], equation: equation("pH = −log₁₀ a(H⁺) ≈ −log₁₀([H⁺] / 1 mol L⁻¹)", ["a(H⁺)", "activity of the hydrogen ion", "dimensionless"], ["[H⁺]", "hydrogen-ion concentration", "mol L⁻¹"]), limitations: "The concentration form is an approximation for dilute solutions.", related: ["org-pka", "org-bronsted-acid-base"] },
  "gc-acid-base-titration": {},
  "gc-equilibrium": { also: ["biochemistry", "organic"], equation: equation("Q = Π a(products)^ν / Π a(reactants)^ν ; at equilibrium Q = K", ["Q", "reaction quotient", "dimensionless"], ["K", "equilibrium constant at one temperature", "dimensionless"], ["a", "activity of a species", "dimensionless"], ["ν", "stoichiometric coefficient"]), related: ["gc-gibbs"] },
  "gc-kinetics": { also: ["biochemistry", "organic"], related: ["gc-activation-energy", "gc-catalyst"] },
  "gc-mole-molar-mass": { also: ["biochemistry"], related: ["gc-avogadro-constant"] },
  "gc-ideal-gas": { ...principle, also: ["physics"], equation: equation("PV = nRT", ["P", "absolute pressure", "Pa"], ["V", "volume", "m³"], ["n", "amount of gas", "mol"], ["R", "gas constant", "J mol⁻¹ K⁻¹"], ["T", "absolute temperature", "K"]), example: "1 mol of an ideal gas at 273.15 K and 101 325 Pa occupies about 22.4 L.", limitations: "Real gases deviate at high pressure and near condensation.", related: ["gc-gas-constant"] },
  "gc-redox-galvanic": { ...process, also: ["biochemistry"] },
  "gc-nernst": { category: "equation", also: ["biochemistry", "biology"], equation: equation("E = E° − (RT / nF) ln Q", ["E", "cell potential", "V"], ["E°", "standard cell potential", "V"], ["n", "moles of electrons transferred per mole of reaction"], ["F", "Faraday constant", "C mol⁻¹"], ["Q", "reaction quotient", "dimensionless"]), related: ["gc-faraday-constant", "bio-nernst"] },
  "gc-gibbs": { also: ["biochemistry", "physics"], equation: equation("ΔG = ΔH − TΔS", ["ΔG", "change in Gibbs energy", "J mol⁻¹"], ["ΔH", "change in enthalpy", "J mol⁻¹"], ["T", "absolute temperature", "K"], ["ΔS", "change in entropy", "J K⁻¹ mol⁻¹"]), limitations: "The sign of ΔG decides spontaneity at constant temperature and pressure only.", related: ["gc-equilibrium", "bc-atp-coupling"] },
  "gc-enthalpy-entropy": { also: ["physics", "biochemistry"], keywords: ["enthalpy", "entropy", "ΔH", "ΔS", "H = U + pV"], explanation: "Enthalpy is H = U + pV; at constant pressure with only pressure–volume work its change equals the heat exchanged. Entropy S increases with the number of microscopic arrangements available.", related: ["gc-state-function", "gc-internal-energy", "gc-gibbs"] },
  "gc-quantum-numbers": { also: ["physics"] },
  "gc-atomic-orbital": { also: ["organic", "physics"] },
  "gc-electron-configuration": {},
  "gc-lewis-structure": { also: ["organic"] },
  "gc-resonance": { also: ["organic"], related: ["org-aromaticity"] },
  "gc-vsepr": { ...principle, also: ["organic"] },
  "gc-molecular-polarity": { also: ["organic"], related: ["gc-electronegativity"] },
  "gc-hybridization": { also: ["organic"] },
  "gc-pi-bond": { also: ["organic"] },

  // Physics
  "ph-newton": { ...principle, related: ["ph-force"] },
  "ph-friction": {},
  "ph-mechanical-energy": { related: ["ph-kinetic-energy", "ph-potential-energy", "ph-work"] },
  "ph-momentum": { ...principle, equation: equation("p = mv", ["p", "linear momentum", "kg m s⁻¹"], ["m", "mass", "kg"], ["v", "velocity", "m s⁻¹"]), related: ["ph-force"] },
  "ph-waves": { related: ["ph-wave-speed"] },
  "ph-refraction": { ...principle, equation: equation("n₁ sin θ₁ = n₂ sin θ₂", ["n₁, n₂", "refractive indices of the two media", "dimensionless"], ["θ₁, θ₂", "angles measured from the normal", "rad or degrees"]), diagram: "refraction", example: "Light entering glass (n = 1.50) from air at 45° is refracted to about 28°.", related: ["ph-speed-of-light"] },
  "ph-electric-field": { also: ["general"], related: ["ph-electric-potential", "ph-coulomb-law", "ph-capacitance"] },
  "ph-magnetic": { related: ["ph-vacuum-permeability"] },
  "ph-induction": process,
  "ph-circuits": { related: ["ph-ohm-law"] },
  "ph-rc": { equation: equation("τ = RC", ["τ", "time constant", "s"], ["R", "resistance", "Ω"], ["C", "capacitance", "F"]), related: ["ph-capacitance"] },

  // Biology
  "bio-replication": { ...process, also: ["biochemistry"], related: ["bio-dna", "bio-mitosis"] },
  "bio-transcription": { ...process, also: ["biochemistry"], related: ["bio-dna", "bio-rna", "bio-gene-expression"] },
  "bio-translation": { ...process, also: ["biochemistry"], related: ["bio-rna", "bc-peptide-bond"] },
  "bio-central-dogma": { ...principle, also: ["biochemistry"] },
  "bio-gene-regulation": { related: ["bio-gene-expression", "bio-chromatin", "bio-dna-methylation"] },
  "bio-mendelian": principle,
  "bio-meiosis": { ...process, related: ["bio-mitosis"] },
  "bio-plasma-membrane": { related: ["bio-diffusion", "bio-osmosis"] },
  "bio-diffusion": { ...process, also: ["general", "physics", "biochemistry"] },
  "bio-osmosis": { ...process, also: ["general"] },
  "bio-nernst": { category: "equation", also: ["general", "physics"], equation: equation("E = (RT / zF) ln([ion]out / [ion]in)", ["E", "equilibrium potential of one ion, inside relative to outside", "V"], ["z", "charge number of the ion, with sign"], ["T", "absolute temperature", "K"]) },
  "bio-nak-pump": { ...process, also: ["biochemistry"] },
  "bio-gpcr": { also: ["biochemistry"] },
  "bio-resting-potential": {},
  "bio-action-potential": process,
  "bio-organelles": { also: ["biochemistry"], related: ["bio-nucleus", "bio-mitochondrion"] },
  "bio-cell-cycle": { ...process, related: ["bio-mitosis"] },
  "bio-apoptosis": process,

  // Biochemistry
  "bc-amino-acids": { also: ["biology", "organic"], related: ["bc-glycine", "bc-l-alanine", "bc-protein-structure"] },
  "bc-peptide-bond": { also: ["biology", "organic"], related: ["org-amide", "bc-protein-structure"] },
  "bc-secondary-structure": { also: ["biology"], related: ["bc-protein-structure"] },
  "bc-enzyme-kinetics": { category: "equation", equation: equation("v = Vmax[S] / (Km + [S])", ["v", "initial rate", "mol L⁻¹ s⁻¹"], ["Vmax", "limiting rate at saturating substrate", "mol L⁻¹ s⁻¹"], ["[S]", "free substrate concentration", "mol L⁻¹"], ["Km", "Michaelis constant: [S] giving v = Vmax/2", "mol L⁻¹"]), diagram: "michaelis-menten", example: "When [S] = 9 Km the rate is 90% of Vmax.", limitations: "Initial rates, one substrate, steady state, and substrate in large excess over enzyme. Cooperative enzymes do not follow it.", related: ["bc-enzyme"] },
  "bc-enzyme-inhibition": { related: ["bc-allosteric-regulation"] },
  "bc-glycolysis": { ...pathway, also: ["biology"], related: ["bc-d-glucose", "bc-pyruvic-acid", "bc-atp", "bc-nad"] },
  "bc-citric-acid-cycle": { ...pathway, also: ["biology"], related: ["bc-citric-acid", "bc-coenzyme-a", "bc-nad", "bc-fad"] },
  "bc-oxphos": { ...pathway, also: ["biology"], related: ["bio-mitochondrion", "bc-atp"] },
  "bc-atp-coupling": { ...principle, also: ["biology"], related: ["bc-atp", "gc-gibbs"] },
  "bc-beta-oxidation": pathway,
  "bc-urea-cycle": pathway,

  // ---- added in Stage 29B-1E-2 --------------------------------------------------------------------------------------
  "org-acidity-basicity": { also: ["biochemistry"], related: ["org-pka", "org-inductive-effect"] },
  "gc-balancing": { related: ["gc-stoichiometry"] },
  "gc-limiting-reagent": { related: ["gc-stoichiometry"] },
  "gc-partial-pressure": { ...principle, also: ["physics"], related: ["gc-mole-fraction", "gc-ideal-gas"] },
  "gc-kinetic-theory": { also: ["physics"], related: ["gc-ideal-gas"] },
  "gc-electrolysis": { ...process, related: ["gc-electrolytic-cell", "gc-faraday-constant"] },
  "gc-hund-rule": { ...principle, related: ["gc-aufbau", "gc-electron-configuration"] },
  "gc-pauli-exclusion": { ...principle, also: ["physics"], related: ["gc-aufbau", "gc-quantum-numbers"] },
  "gc-atomic-spectra": { also: ["physics"], related: ["ph-photon"] },
  "gc-photon-emission": { ...process, also: ["physics"], related: ["ph-photon"] },
  "gc-formal-charge": { also: ["organic"], related: ["gc-lewis-structure"] },
  "gc-molecular-geometry": { also: ["organic"], related: ["gc-vsepr"] },
  "gc-sigma-bond": { also: ["organic"], related: ["gc-pi-bond", "gc-covalent-bond"] },
  "gc-molecular-orbital": { also: ["organic"], related: ["gc-bond-order", "gc-paramagnetism"] },
  "gc-bond-order": { related: ["gc-molecular-orbital"] },
  "gc-paramagnetism": { also: ["physics"], related: ["gc-molecular-orbital"] },
  "ph-projectile": { related: ["ph-velocity", "ph-acceleration"] },
  "ph-standing-waves": { related: ["ph-resonance", "ph-wavelength"] },
  "ph-doppler": { related: ["ph-frequency", "ph-waves"] },
  "ph-optics": { related: ["ph-focal-length", "ph-real-virtual-image"] },
  "ph-interference": { related: ["ph-diffraction", "ph-phase"] },
  "ph-inductor-rl": { related: ["ph-inductance", "ph-rc"] },
  "bio-bilayer": { also: ["biochemistry"], related: ["bc-phospholipid", "bio-plasma-membrane"] },
  "bio-tonicity": { related: ["bio-osmosis"] },
  "bio-electrochemical-gradient": { also: ["biochemistry"], related: ["bc-chemiosmosis", "bio-nernst"] },
  "bio-camp": { ...process, also: ["biochemistry"], related: ["bc-camp", "bio-pka", "bio-gpcr"] },
  "bio-pka": { abbreviations: ["PKA"], also: ["biochemistry"], related: ["bio-camp", "bio-protein-kinase"] },
  "bio-ip3": { ...process, also: ["biochemistry"], related: ["bio-second-messenger"] },
  "bio-rtk": { also: ["biochemistry"], related: ["bio-receptor", "bio-mapk"] },
  "bio-mapk": { ...pathway, also: ["biochemistry"], related: ["bio-rtk", "bio-signal-transduction"] },
  "bio-refractory": { related: ["bio-action-potential"] },
  "bio-synapse": { ...process, related: ["bio-action-potential"] },
  "bio-protein-targeting": { ...process, also: ["biochemistry"], related: ["bio-srp", "bio-nuclear-import", "bio-mito-import"] },
  "bio-srp": { also: ["biochemistry"], related: ["bio-er", "bio-protein-targeting"] },
  "bio-secretory-pathway": { ...pathway, related: ["bio-er", "bio-golgi", "bio-exocytosis"] },
  "bio-vesicle-transport": { ...process, related: ["bio-secretory-pathway"] },
  "bio-endocytosis": { ...process, related: ["bio-exocytosis", "bio-lysosome"] },
  "bio-nuclear-import": { ...process, related: ["bio-nucleus"] },
  "bio-mito-import": { ...process, related: ["bio-mitochondrion"] },
  "bio-er-quality-control": { ...process, related: ["bio-er", "bc-ubiquitin"] },
  "bio-g1s-rb": { related: ["bio-checkpoint", "bio-cdk"] },
  "bio-replication-licensing": { related: ["bio-replication", "bio-cdk"] },
  "bio-dna-damage-checkpoint": { related: ["bio-checkpoint", "bio-dna-repair"] },
  "bio-spindle-checkpoint": { related: ["bio-checkpoint", "bio-mitosis"] },
  "bio-bcl2": { related: ["bio-apoptosis", "bio-caspases"] },
  "bio-caspases": { also: ["biochemistry"], related: ["bio-apoptosis"] },
  "bio-autophagy": { ...process, also: ["biochemistry"], related: ["bio-lysosome"] },
  "bc-gluconeogenesis": { ...pathway, also: ["biology"], related: ["bc-glycolysis", "bc-cori-cycle"] },
  "bc-fatty-acid-activation": { ...process, related: ["bc-beta-oxidation"] },
  "bc-fatty-acid-synthesis": { ...pathway, related: ["bc-fatty-acid", "bc-nadph"] },
  "bc-ketone-bodies": { ...pathway, also: ["biology"], keywords: ["ketogenesis", "ketolysis"], related: ["bc-acetyl-coa"] },
  "bc-amino-acid-catabolism": { ...pathway, related: ["bc-deamination", "bc-urea-cycle"] },
  "bc-transamination": { ...process, related: ["bc-alpha-ketoglutaric-acid", "bc-deamination"] },
  "bc-glutamate-dehydrogenase": { ...process, related: ["bc-deamination"] },
  "bc-regulation": { related: ["bc-feedback-inhibition", "bc-allosteric-regulation"] },
};
