export type FunctionalGroupConfidence = "High" | "Medium" | "Low";

export type FunctionalGroupMatch = {
  atoms: number[];
  bonds: number[];
};

export type ChemicalPatternCategory =
  | "functionalGroup"
  | "substituent"
  | "motif"
  | "scaffold"
  | "ion";

export type FunctionalGroupResult = {
  name: string;
  priority: number;
  nomenclaturePriority: number;
  confidence: FunctionalGroupConfidence;
  suffix: string;
  prefix: string;
  equivalentNames?: string[];
  count: number;
  mcatNote: string;

  matches: FunctionalGroupMatch[];
  displayMatches?: FunctionalGroupMatch[];
  displaySmarts?: string;
  category?: ChemicalPatternCategory;
};

export type FunctionalGroupPattern = Omit<
  FunctionalGroupResult,
  "count" | "matches" | "displayMatches"
> & {
  smarts: string;
  displaySmarts?: string;
  category?: ChemicalPatternCategory;
  /**
   * Set on a second definition that draws the same group another way (the other resonance form of an azide). The name
   * is then deliberately shared with the first definition; the validator accepts that only when this field names it.
   */
  alternateDrawingOf?: string;
};

export type FunctionalGroupHierarchy = {
  mainGroup: FunctionalGroupResult | null;
  primaryGroups: FunctionalGroupResult[];
  functionalGroups: FunctionalGroupResult[];
};