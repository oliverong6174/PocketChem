/** Physics and Biology collections. All drawings are original schematics (components/library/visual). */
import type { ConceptDestination } from "../../concepts/conceptIndex";
import type { SubjectId } from "../../../navigation/subjects";
import type { CellDiagramId, MolBioDiagramId, PhysicsDiagramId, SymbolId, VisualCollection, VisualItem } from "./types";

const at = (subject: SubjectId, toolId: string): ConceptDestination => ({ subject, toolId });
const circuits = at("physics", "phCircuits");

// ---- electrical components and field diagrams ------------------------------------------------------------------------

type Part = [symbol: SymbolId, name: string, entryId: string, note: string, equation: string, ideal: string, real: string, tool?: ConceptDestination];

const PARTS: Part[] = [
  ["resistor", "Resistor", "ph-resistance", "V = IR", "V = IR; P = VI", "Constant resistance.", "Resistance changes with temperature; power rating is limited.", circuits],
  ["variable-resistor", "Variable resistor", "ph-resistance", "adjustable R", "V = IR with adjustable R", "Resistance set to any value in range.", "Wiper contact and range limits.", circuits],
  ["capacitor", "Capacitor", "ph-capacitance", "Q = CV", "Q = CV; i = C dV/dt", "Stores energy ½CV²; no current flows through it at steady DC.", "Leakage, series resistance and a voltage limit.", at("physics", "phRc")],
  ["inductor", "Inductor", "ph-inductance", "v = L di/dt", "v = L di/dt", "Stores energy ½LI²; no voltage across it at steady current.", "The winding has resistance and the core can saturate."],
  ["battery", "Battery", "ph-emf", "long plate is +", "V = ℰ − Ir while supplying current", "Fixed emf ℰ.", "Internal resistance r lowers the terminal voltage under load.", circuits],
  ["voltage-source", "DC voltage source", "ph-emf", "fixed voltage", "V fixed for any current", "Holds its voltage whatever the load.", "A real supply has a current limit and output resistance.", circuits],
  ["current-source", "Current source", "ph-electric-current", "fixed current", "I fixed for any voltage", "Drives its current whatever the load.", "A real source works only within a voltage range."],
  ["ground", "Ground", "ph-electric-potential", "0 V reference", "V = 0 by definition", "The reference point for potentials.", "Real earth connections have impedance and may carry current."],
  ["switch", "Switch", "ph-circuits", "drawn open", "open: I = 0; closed: V = 0", "No resistance when closed, infinite when open.", "Contact resistance and bounce."],
  ["ammeter", "Ammeter", "ph-electric-current", "in series", "connected in series", "Zero resistance.", "A small resistance changes the current slightly.", circuits],
  ["voltmeter", "Voltmeter", "ph-electric-potential", "in parallel", "connected in parallel", "Infinite resistance.", "A large resistance draws a small current.", circuits],
  ["diode", "Diode", "ph-circuits", "one-way conduction", "current flows anode → cathode", "Conducts one way only, with no voltage drop.", "A silicon diode drops roughly 0.6–0.7 V and leaks a little in reverse."],
  ["led", "Light-emitting diode", "ph-photon", "diode that emits light", "photon energy is near the band gap, E = hf", "Emits light when forward biased.", "Forward voltage depends on colour; needs a current limit."],
  ["transformer", "Transformer", "ph-faraday-law", "Vs/Vp = Ns/Np", "Vs/Vp = Ns/Np; Ip Vp = Is Vs (ideal)", "No losses; all flux links both coils. Works with changing current only.", "Winding resistance, flux leakage and core losses."],
];

type Field = [diagram: PhysicsDiagramId, id: string, entryId: string, name: string, note: string, remarks: string, tool: ConceptDestination];

const FIELDS: Field[] = [
  ["field-lines", "ph-electric-field", "ph-electric-field", "Electric field of two charges", "from + to −", "Lines are tangent to E and are closer where the field is stronger. The drawing is computed for two equal and opposite point charges in one plane.", at("physics", "phEfield")],
  ["equipotentials", "ph-equipotential", "ph-equipotential", "Equipotential surfaces", "perpendicular to field lines", "Equal potential steps around a positive point charge, V = kQ/r: the circles are farther apart where the field is weaker. Each circle is a section of a sphere.", at("physics", "phEfield")],
  ["wire-field", "ph-magnetic", "ph-magnetic", "Magnetic field of a straight wire", "concentric circles", "Current out of the page: B circles anticlockwise (right-hand rule). B = μ₀I/(2πr) for a long straight wire.", at("physics", "phMagnetic")],
  ["lenz", "ph-induction", "ph-induction", "Electromagnetic induction", "induced current opposes change", "A north pole approaching a loop increases the flux. The induced current makes the near face of the loop a north pole, which repels the magnet. No change in flux, no emf.", at("physics", "phInduction")],
  ["superposition", "ph-interference", "ph-interference", "Wave interference", "in phase adds, out of phase cancels", "Displacements add. Equal amplitudes cancel completely only when exactly half a wavelength out of step.", at("physics", "phInterference")],
  ["reflect-refract", "reflection-refraction", "ph-refraction", "Reflection and refraction", "θᵣ = θ₁; n₁ sin θ₁ = n₂ sin θ₂", "Angles are measured from the normal. Computed for air to glass; the relative intensities of the two rays are not shown.", at("physics", "phOptics")],
];

const electrical: VisualCollection = {
  id: "circuits-and-fields",
  label: "Circuits and fields",
  subjects: ["physics"],
  tags: [["symbols", "Circuit symbols"], ["fields", "Fields and induction"], ["waves", "Waves and light"]],
  about: "Circuit symbols follow the common American (ANSI/IEEE) style, with a zigzag resistor; IEC drawings use a rectangle. Component equations describe ideal models.",
  sources: [],
  items: [
    ...PARTS.map(([symbol, name, entryId, note, equation, ideal, real, tool]): VisualItem => ({
      id: `symbol-${symbol}`, entryId, name, note, tags: ["symbols"], art: { type: "symbol", symbol },
      facts: [["Relation", equation], ["Ideal model", ideal], ["Real component", real]],
      ...(tool ? { tool } : {}),
    })),
    ...FIELDS.map(([diagram, id, entryId, name, note, remarks, tool]): VisualItem => ({
      id, entryId, name, note, tags: [diagram === "superposition" || diagram === "reflect-refract" ? "waves" : "fields"], art: { type: "diagram", diagram }, remarks: [remarks], tool,
    })),
  ],
};

// ---- cell structures -------------------------------------------------------------------------------------------------

const organelles = at("biology", "bioOrganelles");
type Structure = [diagram: CellDiagramId, id: string, entryId: string, name: string, note: string, tags: string, remarks: string, tool?: ConceptDestination];

const STRUCTURES: Structure[] = [
  ["plasma-membrane", "bio-plasma-membrane", "bio-plasma-membrane", "Plasma membrane", "phospholipid bilayer with proteins", "membrane", "Hydrophilic heads face water; hydrophobic tails face each other. Carbohydrate chains are on the outer face.", at("biology", "bioMembrane")],
  ["nucleus", "bio-nucleus", "bio-nucleus", "Nucleus", "double membrane with pores", "membrane", "The outer membrane is continuous with the rough endoplasmic reticulum. Red blood cells of mammals lose their nucleus.", organelles],
  ["nucleolus", "nucleolus", "bio-nucleus", "Nucleolus", "ribosome subunit assembly", "non-membrane", "A region inside the nucleus with no membrane of its own, where rRNA is made and ribosomal subunits are assembled.", organelles],
  ["mitochondrion", "bio-mitochondrion", "bio-mitochondrion", "Mitochondrion", "folded inner membrane", "membrane energy", "Cristae are folds of the inner membrane. The matrix holds its own DNA and ribosomes.", organelles],
  ["chloroplast", "bio-chloroplast", "bio-chloroplast", "Chloroplast", "thylakoids in stroma", "membrane energy", "Found in plants and algae, not in animal cells. Thylakoid stacks are called grana.", organelles],
  ["ribosome", "bio-ribosome", "bio-ribosome", "Ribosome", "large and small subunits", "non-membrane", "An RNA–protein machine with no membrane: 80S in the eukaryotic cytosol, 70S in bacteria. Svedberg values do not add.", at("biology", "bioTranslation")],
  ["rough-er", "rough-er", "bio-er", "Rough endoplasmic reticulum", "ribosomes on the membrane", "membrane", "Flattened sacs whose cytosolic face carries ribosomes making secreted and membrane proteins.", organelles],
  ["smooth-er", "smooth-er", "bio-er", "Smooth endoplasmic reticulum", "tubules without ribosomes", "membrane", "Functions vary with cell type and include lipid synthesis, calcium storage and detoxification.", organelles],
  ["golgi", "bio-golgi", "bio-golgi", "Golgi apparatus", "cis to trans stacks", "membrane", "Cargo arrives from the ER at the cis face and leaves from the trans face.", organelles],
  ["lysosome", "bio-lysosome", "bio-lysosome", "Lysosome", "acidic digestive compartment", "membrane", "Typical of animal cells; plant and fungal vacuoles do related work.", at("biology", "bioCellDeath")],
  ["peroxisome", "bio-peroxisome", "bio-peroxisome", "Peroxisome", "oxidative enzymes, catalase", "membrane", "A single membrane. Oxidations here produce H₂O₂, which catalase breaks down.", organelles],
  ["cytoskeleton", "bio-cytoskeleton", "bio-cytoskeleton", "Cytoskeleton", "three filament types", "non-membrane", "Widths are approximate: actin filaments about 7 nm, intermediate filaments about 10 nm, microtubules about 25 nm."],
  ["chromosome", "bio-chromosome", "bio-chromosome", "Chromosome", "replicated, with sister chromatids", "genome", "The X shape is a duplicated chromosome condensed for division. Before replication a chromosome is a single chromatid.", at("biology", "bioDivision")],
  ["nucleosome", "bio-nucleosome", "bio-nucleosome", "Nucleosome", "DNA around a histone octamer", "genome", "About 147 base pairs wrap about 1.7 turns around two each of H2A, H2B, H3 and H4. Histone H1 binds outside the core.", at("biology", "bioRegulation")],
];

const SCHEMATIC = "Schematic drawings, not to scale with one another or within one drawing.";

const cell: VisualCollection = {
  id: "cell-structures",
  label: "Cell structures",
  subjects: ["biology", "biochemistry"],
  tags: [["membrane", "Membranes"], ["non-membrane", "Not membrane-bounded"], ["energy", "Energy conversion"], ["genome", "Genome packaging"]],
  about: SCHEMATIC,
  sources: [],
  items: STRUCTURES.map(([diagram, id, entryId, name, note, tags, remarks, tool]) => ({
    id, entryId, name, note, tags: tags.split(" "), art: { type: "diagram", diagram }, remarks: [remarks], ...(tool ? { tool } : {}),
  })),
};

// ---- molecular biology -----------------------------------------------------------------------------------------------

type Process = [diagram: MolBioDiagramId, id: string, entryId: string, name: string, note: string, tags: string, remarks: string, tool?: ConceptDestination];
const regulation = at("biology", "bioRegulation");

const PROCESSES: Process[] = [
  ["double-helix", "bio-dna", "bio-dna", "DNA double helix", "antiparallel strands", "information", "B-form DNA is a right-handed helix with major and minor grooves and about 10.5 base pairs per turn. A pairs with T and G with C.", at("biology", "bioReplication")],
  ["replication", "bio-replication", "bio-replication", "DNA replication fork", "leading and lagging strands", "information", "New DNA grows 5′ → 3′. The lagging strand is made as Okazaki fragments, each started by an RNA primer.", at("biology", "bioReplication")],
  ["transcription", "bio-transcription", "bio-transcription", "Transcription", "RNA made from a DNA template", "information", "RNA polymerase reads the template strand 3′ → 5′ and makes RNA 5′ → 3′. The RNA matches the coding strand with U in place of T.", at("biology", "bioTranscription")],
  ["translation", "bio-translation", "bio-translation", "Translation", "ribosome reads mRNA", "information", "The ribosome moves 5′ → 3′ along mRNA. tRNA anticodons pair with codons at the A, P and E sites.", at("biology", "bioTranslation")],
  ["splicing", "bio-splicing", "bio-splicing", "RNA splicing", "introns removed, exons joined", "information", "Typical of eukaryotic pre-mRNA. Alternative splicing can join different exons.", at("biology", "bioTranscription")],
  ["dna-methylation", "bio-dna-methylation", "bio-dna-methylation", "DNA methylation", "methyl groups on CpG cytosines", "epigenetic", "In mammals, 5-methylcytosine in promoter CpG islands is associated with silencing; its effect depends on where it lies, and some organisms have little or none.", regulation],
  ["histone-modification", "histone-modification", "bio-histone-methylation", "Histone modification", "marks on histone tails", "epigenetic", "Acetylation usually goes with open, active chromatin. Methylation can mark active or repressed chromatin, depending on the residue and the number of methyl groups: H3K4me3 is found at active promoters; H3K9me3 and H3K27me3 with repression.", regulation],
  ["chromatin-states", "chromatin-states", "bio-heterochromatin", "Euchromatin and heterochromatin", "open versus compact", "epigenetic", "Euchromatin is more accessible and gene-rich; heterochromatin is compact and mostly silent. Chromatin states form a range and can change.", regulation],
  ["imprinting", "bio-imprinting", "bio-imprinting", "Genomic imprinting", "expression depends on parent of origin", "epigenetic", "A small set of genes in placental mammals and flowering plants. Which parental copy is expressed differs from gene to gene; the example shows a paternally expressed gene.", regulation],
  ["x-inactivation", "bio-x-inactivation", "bio-x-inactivation", "X-chromosome inactivation", "one X silenced per cell", "epigenetic", "In female placental mammals one X is silenced early in development, at random in most tissues, and the choice is inherited by daughter cells. Some genes escape. Marsupials silence the paternal X; many organisms compensate dosage differently or not at all.", regulation],
];

const molecularBiology: VisualCollection = {
  id: "molecular-biology",
  label: "Molecular biology",
  subjects: ["biology", "biochemistry"],
  tags: [["information", "Information flow"], ["epigenetic", "Chromatin and epigenetics"]],
  about: SCHEMATIC,
  sources: [
    { title: "MedlinePlus Genetics: genomic imprinting", ref: "https://medlineplus.gov/genetics/understanding/inheritance/updimprinting/", covers: "Imprinting: one parental copy active, depending on the gene; only some human genes", licence: "US National Library of Medicine; cited only" },
    { title: "MedlinePlus Genetics: X chromosome", ref: "https://medlineplus.gov/genetics/chromosome/x/", covers: "X-inactivation in humans: early, random, with genes that escape", licence: "US National Library of Medicine; cited only" },
  ],
  items: PROCESSES.map(([diagram, id, entryId, name, note, tags, remarks, tool]) => ({
    id, entryId, name, note, tags: tags.split(" "), art: { type: "diagram", diagram }, remarks: [remarks], ...(tool ? { tool } : {}),
  })),
};

export const SCIENCE_COLLECTIONS: VisualCollection[] = [electrical, cell, molecularBiology];
