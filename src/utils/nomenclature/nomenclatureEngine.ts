import { getRDKit } from "../rdkit";
import { assessNameConsistency, assessNamingSupport } from "./nameBuilder/namingSupport";
import type { FunctionalGroupResult } from "../functionalGroups/types";

import type {
  MoleculeIdentityResult,
  NomenclatureResult,
  ParentDescriptor,
  ParsedMol,
} from "./types";

export type {
  AtomCount,
  PropertyTendencyLevel,
  PropertyTendencyResult,
  MoleculePropertyResult,
  NomenclatureResult,
  NomenclatureStereoDescriptor,
  StereoDescriptorKind,
  StereoDescriptorValue,
  MoleculeIdentityResult,
  NamingStatus,
} from "./types";

import { parseMolBlock } from "./molParser";

import {
  buildEstimatedIupacName,

} from "./nameBuilder";

import {
   formatDisplayName,
} from "./displayName";

import { getCommonNameMatch } from "./nameBuilder/commonNames";
import { getSimpleSaltName } from "./nameBuilder/saltNames";
import { getHeterocycleNomenclature } from "./nameBuilder/heterocycleNomenclature";

import {
  buildProperties,
  safeParseDescriptors,
} from "./properties";

import { getNamingConfidence } from "./confidence";
import { buildLimitations } from "./limitations";

import { detectAromaticMotifs } from "./motifs";
import { analyzeStereoNomenclature, applyStereoPrefix, groupedStereoPrefix } from "./stereoNomenclature";
import { readStereoStatus, type StereoStatus } from "./stereoStatus";
import { v2000Molblock } from "../v2000Molblock";

function isMolBlockInput(input: string) {
  return (
    input.includes("M  END") ||
    input.includes("V2000") ||
    input.includes("V3000")
  );
}

function normalizeMoleculeInput(input: string) {
  const raw = input.trim();

  if (isMolBlockInput(raw)) {
    return raw;
  }

  return raw.replace(/\s+/g, "");
}

export async function analyzeNomenclatureAndProperties(
  moleculeInput: string,
  functionalGroups: FunctionalGroupResult[],
  mainGroup: FunctionalGroupResult | null,
  /** Molfiles of the drawing, one per molecule: its enhanced stereo groups are lost from plain SMILES. */
  stereoSources: readonly string[] = [],
): Promise<MoleculeIdentityResult> {
  const RDKit = await getRDKit();

  const cleanInput = normalizeMoleculeInput(moleculeInput);
  const inputKind = isMolBlockInput(cleanInput) ? "molblock" : "smiles";

  const mol = RDKit.get_mol(cleanInput);

  if (!mol) {
    console.error("Nomenclature RDKit failed for molecule input:", {
      inputKind,
      raw: moleculeInput,
      cleaned: cleanInput,
    });

    throw new Error(
      "Could not create molecule for nomenclature/property analysis."
    );
  }

  try {
    const parsedMol = parseMolBlock(v2000Molblock(RDKit, mol));

    const molWithHelpers = mol as {
      get_descriptors?: () => unknown;
      get_smiles?: () => string;
    };

    let canonicalSmiles: string | null = null;
    try {
      canonicalSmiles = molWithHelpers.get_smiles?.() ?? null;
    } catch {
      canonicalSmiles = inputKind === "smiles" ? cleanInput : null;
    }

    const molWithDescriptors = molWithHelpers;

    const descriptors = safeParseDescriptors(
      molWithDescriptors.get_descriptors?.()
    );

    return {
      structureKey: canonicalSmiles?.split(".").sort().join("."),
      nomenclature: estimateNomenclature(
        RDKit,
        mol as unknown as { get_substruct_matches: (query: { delete?: () => void }) => string },
        parsedMol,
        functionalGroups,
        mainGroup,
        canonicalSmiles,
        readStereoStatus(RDKit, stereoSources.length > 0 ? stereoSources : [cleanInput])
      ),
      properties: buildProperties(parsedMol, descriptors, functionalGroups),
    };
  } finally {
    mol.delete?.();
  }
}

function getPrefixes(
  functionalGroups: FunctionalGroupResult[],
  mainGroup: FunctionalGroupResult | null
) {
  return functionalGroups
    .filter((group) => group.name !== mainGroup?.name)
    .map((group) => `${group.prefix}${group.count > 1 ? ` ×${group.count}` : ""}`)
    .filter(
      (prefix) => prefix && !prefix.toLowerCase().includes("never suffix")
    );
}


type NomenclatureArgs = Parameters<typeof estimateNomenclatureCore>;

/**
 * Runs the builders, then withholds a name the builders are known to get wrong for the structure (see assessNamingSupport) instead of
 * presenting it with the builder's own confidence.
 */
function estimateNomenclature(...args: NomenclatureArgs): NomenclatureResult {
  const result = estimateNomenclatureCore(...args);
  const [RDKit, mol, parsedMol, , , canonicalSmiles] = args;
  const salt = getSimpleSaltName(canonicalSmiles, result);
  if (salt) {
    return {
      ...result,
      estimatedName: salt.name,
      commonName: salt.commonName,
      displayName: formatDisplayName(salt.name, salt.commonName),
      namingStatus: "functional-class",
      namingConfidence: "Medium",
      parentChain: null,
      parentChainLength: 0,
      explanation: "Named as a salt: cation first, then anion (IUPAC 2013 P-73). Only monatomic or ammonium cations with monatomic anions, or with one organic anion named by the ordinary builders, are handled.",
      limitations: [...result.limitations, "Ionic compounds are named from their written ions; solvates, hydrates and lattice stoichiometry are not described."],
    };
  }
  const reason =
    assessNamingSupport(RDKit, mol, parsedMol, canonicalSmiles, result) ?? assessNameConsistency(RDKit, mol, parsedMol, result);
  if (!reason) return result;
  return {
    ...result,
    estimatedName: "Name not available (unsupported structure)",
    commonName: null,
    displayName: "Name not available (unsupported structure)",
    namingConfidence: "Low",
    namingStatus: "unsupported",
    parentChain: null,
    parentChainLength: 0,
    explanation: `PocketChem withheld a name because ${reason}. An automatic attempt gave "${result.displayName}", which is not shown as an answer.`,
    limitations: [...result.limitations, reason],
  };
}

function estimateNomenclatureCore(
  RDKit: { get_qmol: (smarts: string) => { delete?: () => void } | null },
  mol: {
    get_substruct_matches: (query: { delete?: () => void }) => string;
    get_stereo_tags?: () => string;
  },
  parsedMol: ParsedMol,
  functionalGroups: FunctionalGroupResult[],
  mainGroup: FunctionalGroupResult | null,
  canonicalSmiles: string | null,
  stereoStatus: StereoStatus | null
): NomenclatureResult {
  // Structure recognition supplies the common/biological identity, but it no
  // longer replaces the systematic name.  This lets glucose display a normal
  // chain name + "glucose", and lets adenine display 6-aminopurine + adenine.
  const structureCommonName = getCommonNameMatch(
    null,
    parsedMol,
    // The exact-stereo identities (D-sugars and the like) name one enantiomer, not a mixture or an unknown one.
    stereoStatus ? null : canonicalSmiles
  );

  // Retained heterocyclic parents must be resolved before the generic feature
  // engine. Otherwise aromatic/Kekule N=C bonds can be misread as standalone
  // imines and a purine/pyrimidine ring gets flattened into an acyclic chain.
  const heterocycleResult = getHeterocycleNomenclature(
    RDKit,
    mol,
    parsedMol
  );

  const prefixes = getPrefixes(functionalGroups, mainGroup);
  const motifs = detectAromaticMotifs(parsedMol);

  const finalize = (
    result: NomenclatureResult,
    parent: ParentDescriptor | null,
    applyToName = true,
  ): NomenclatureResult => {
    const stereo = analyzeStereoNomenclature(mol, parsedMol, parent);
    if (stereo.descriptors.length === 0 && !stereoStatus) return result;

    const prefix = stereoStatus ? groupedStereoPrefix(stereo, stereoStatus.kind) : stereo.prefix;
    if (!applyToName || !prefix) {
      return {
        ...result,
        stereodescriptors: stereo.descriptors,
        stereoPrefix: null,
        ...(stereoStatus ? { stereoStatus, explanation: `${result.explanation} ${stereoStatus.note}` } : {}),
        limitations: [...result.limitations, ...stereo.limitations],
      };
    }

    const decoratedEstimatedName = applyStereoPrefix(
      result.estimatedName,
      prefix,
    );
    const commonAlias =
      result.commonName && result.commonName !== result.estimatedName
        ? result.commonName
        : null;

    return {
      ...result,
      estimatedName: decoratedEstimatedName,
      displayName: formatDisplayName(decoratedEstimatedName, commonAlias),
      stereodescriptors: stereo.descriptors,
      stereoPrefix: prefix,
      ...(stereoStatus ? { stereoStatus } : {}),
      explanation: stereoStatus
        ? `${result.explanation} ${stereoStatus.note}`
        : `${result.explanation} Assigned ${stereo.descriptors
            .map((descriptor) =>
              descriptor.locant === null
                ? descriptor.descriptor
                : `${descriptor.locant}${descriptor.descriptor}`,
            )
            .join(", ")} stereochemistry from the molecular structure.`,
      limitations: [...result.limitations, ...stereo.limitations],
    };
  };

  // Whole-molecule carbohydrate recognition has priority over generic
  // saturated O-heterocycle naming.  Otherwise a perfectly recognized sugar
  // or disaccharide gets flattened into a huge substituted oxane/oxolane name.
  //
  // This priority is intentionally narrow: nucleobases such as adenine still
  // continue through retained heterocycle nomenclature so PocketChem can show
  // "6-aminopurine (adenine)" instead of only "adenine".
  const structureFirstCarbohydrates = new Set([
    "glucose",
    "galactose",
    "mannose",
    "ribose",
    "arabinose",
    "xylose",
    "fructose",
    "2-deoxyribose",
    "sucrose",
    "lactose",
    "maltose",
    "cellobiose",
    "trehalose",
    "isomaltose",
  ]);

  const recognizedWholeCarbohydrate =
    structureCommonName?.source === "structure" &&
    structureFirstCarbohydrates.has(structureCommonName.name);

  if (recognizedWholeCarbohydrate && structureCommonName) {
    return finalize({
      estimatedName: structureCommonName.name,
      commonName: structureCommonName.name,
      displayName: structureCommonName.name,
      namingConfidence: "High",
      namingStatus: "common",
      parentChain: heterocycleResult?.parentName ?? null,
      parentChainLength: 0,
      mainSuffix: null,
      prefixes,
      motifs,
      explanation:
        `Recognized the complete stereochemically specified carbohydrate structure as ${structureCommonName.name}.`,
      limitations: [],
    }, null, false);
  }

  if (heterocycleResult) {
    const aliasMatch = getCommonNameMatch(heterocycleResult.name);
    const commonName =
      structureCommonName?.name ?? aliasMatch?.name ?? null;
    const displayName = formatDisplayName(
      heterocycleResult.name,
      commonName && commonName !== heterocycleResult.name ? commonName : null
    );

    return finalize({
      estimatedName: heterocycleResult.name,
      commonName,
      displayName,
      namingConfidence:
        heterocycleResult.confidence === "high" ? "High" : "Medium",
      namingStatus: "retained",
      parentChain: heterocycleResult.parentName,
      parentChainLength: 0,
      mainSuffix: heterocycleResult.mainSuffix,
      prefixes,
      motifs,
      explanation: heterocycleResult.explanation,
      limitations: heterocycleResult.limitations,
    }, null);
  }

  const namingResult = buildEstimatedIupacName(
    parsedMol,
    functionalGroups,
    mainGroup
  );

  if (!namingResult) {
    if (structureCommonName?.name) {
      return finalize({
        estimatedName: structureCommonName.name,
        commonName: structureCommonName.name,
        displayName: structureCommonName.name,
        namingConfidence: "High",
        namingStatus: "common",
        parentChain: null,
        parentChainLength: 0,
        mainSuffix: mainGroup?.suffix ?? null,
        prefixes,
        motifs,
        explanation:
          `Recognized this molecular structure as ${structureCommonName.name}; a systematic parent name is not yet available for this structure.`,
        limitations: [],
      }, null);
    }

    const fallbackName = mainGroup
      ? `${mainGroup.name} derivative`
      : "Name not estimated yet";

    return finalize({
      estimatedName: fallbackName,
      commonName: null,
      displayName: fallbackName,
      namingConfidence: "Low",
      namingStatus: "unsupported",
      parentChain: null,
      parentChainLength: 0,
      mainSuffix: mainGroup?.suffix ?? null,
      prefixes,
      motifs,
      explanation:
        "PocketChem could not build a parent-based name for this structure yet.",
      limitations: [
        "Complex branching, fused rings, stereochemistry, and full IUPAC tie-breaking are still in development.",
      ],
    }, null, false);
  }

  const estimatedName = namingResult.estimatedName ?? "Name not estimated yet";
  const parent = namingResult.parent ?? null;
  const features = namingResult.features ?? [];
  const primaryFeature = namingResult.primaryFeature ?? null;
  const substituents = namingResult.substituents ?? [];

  const aliasMatch = getCommonNameMatch(estimatedName);
  const commonName = structureCommonName?.name ?? aliasMatch?.name ?? null;
  const displayName = formatDisplayName(
    estimatedName,
    commonName && commonName !== estimatedName ? commonName : null
  );

  if (!parent) {
    return finalize({
      estimatedName,
      commonName,
      displayName,
      namingConfidence: namingResult.confidence === "high"
        ? "High"
        : namingResult.confidence === "medium"
        ? "Medium"
        : "Low",
      namingStatus: namingResult.status,
      parentChain: null,
      parentChainLength: 0,
      mainSuffix: primaryFeature ? `-${primaryFeature.suffix}` : mainGroup?.suffix ?? null,
      prefixes,
      motifs,
      explanation:
        namingResult.reason ??
        "PocketChem estimated a name but could not resolve a parent chain or ring.",
      limitations: namingResult.status === "unsupported"
        ? [namingResult.reason]
        : namingResult.parentIndependent
        ? []
        : ["Parent-chain/ring resolution is incomplete for this structure."],
    }, null);
  }

  const lowerPriorityFeatures = features.filter(
    (feature) => feature !== primaryFeature
  );

  const limitations = buildLimitations(parent, features, substituents);

  const namingConfidence = getNamingConfidence(
    parent,
    lowerPriorityFeatures
  );

  const explanationLines: string[] = [];

  explanationLines.push(
    parent.aromaticRing
      ? parent.parentHydrocarbon === "benzene"
        ? "Detected benzene-like aromatic ring as the parent structure."
        : `Detected retained aromatic heterocycle ${parent.parentHydrocarbon} as the parent structure.`
      : parent.kind === "ring"
      ? `Detected ${parent.parentHydrocarbon} as the parent ring.`
      : `Parent chain contains ${parent.carbonCount} carbons.`
  );

  if (primaryFeature) {
    explanationLines.push(
      `${primaryFeature.type} chosen as highest-priority functional group.`
    );
  }

  if (substituents.length > 0) {
    explanationLines.push(`Detected ${substituents.length} substituent(s).`);
  }

  return finalize({
    estimatedName,
    commonName,
    displayName,
    namingConfidence,
    namingStatus: namingResult.status,
    parentChain: parent.parentHydrocarbon,
    parentChainLength: parent.carbonCount,
    mainSuffix: primaryFeature ? `-${primaryFeature.suffix}` : mainGroup?.suffix ?? null,
    prefixes,
    motifs,
    explanation: explanationLines.join(" "),
    limitations:
      limitations.length > 0
        ? limitations
        : [
            "This is an estimated learning name, not a full IUPAC engine yet.",
          ],
  }, parent);
}
