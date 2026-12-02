import type { FunctionalGroupPattern } from "./types";

type ValidationIssueLevel = "error" | "warning";

type ValidationIssue = {
  level: ValidationIssueLevel;
  message: string;
  groupName?: string;
  detail?: string;
};

function addIssue(
  issues: ValidationIssue[],
  level: ValidationIssueLevel,
  message: string,
  groupName?: string,
  detail?: string
) {
  issues.push({ level, message, groupName, detail });
}

function findDuplicates(items: string[]) {
  const seen = new Set<string>();
  const duplicates = new Set<string>();

  for (const item of items) {
    if (seen.has(item)) duplicates.add(item);
    seen.add(item);
  }

  return [...duplicates];
}

export function validateFunctionalGroupPatterns(
  groups: FunctionalGroupPattern[]
) {
  const issues: ValidationIssue[] = [];

  // A repeated name is an error unless every later definition declares itself an alternate drawing of the first
  // (alternateDrawingOf) and detects with a different pattern. Two definitions with the same name and no such
  // declaration, or an alternate whose pattern repeats an earlier one, are still duplicates.
  const firstByName = new Map<string, FunctionalGroupPattern>();
  const patternsByName = new Map<string, Set<string>>();
  const reportedNames = new Set<string>();
  for (const group of groups) {
    const first = firstByName.get(group.name);
    if (!first) {
      firstByName.set(group.name, group);
      patternsByName.set(group.name, new Set([group.smarts]));
      continue;
    }
    const declared = group.alternateDrawingOf === group.name;
    const distinct = !patternsByName.get(group.name)?.has(group.smarts);
    if (!(declared && distinct) && !reportedNames.has(group.name)) {
      reportedNames.add(group.name);
      addIssue(issues, "error", "Duplicate functional group name", group.name);
    }
    patternsByName.get(group.name)?.add(group.smarts);
  }
  for (const group of groups) {
    if (group.alternateDrawingOf !== undefined && (group.alternateDrawingOf !== group.name || firstByName.get(group.name) === group)) {
      addIssue(issues, "error", "alternateDrawingOf must name an earlier definition with the same name", group.name);
    }
  }

  const smarts = groups.map((group) => group.smarts).filter(Boolean);
  const duplicateSmarts = findDuplicates(smarts);

  duplicateSmarts.forEach((smartsPattern) =>
    addIssue(
      issues,
      "warning",
      "Duplicate detection SMARTS",
      undefined,
      smartsPattern
    )
  );

  for (const group of groups) {
    if (!group.smarts || group.smarts.trim() === "") {
      addIssue(issues, "error", "Missing detection SMARTS", group.name);
    }

    if (!group.displaySmarts || group.displaySmarts.trim() === "") {
      addIssue(issues, "warning", "Missing display SMARTS", group.name);
    }

    if (!group.suffix || group.suffix.trim() === "") {
      addIssue(issues, "warning", "Missing suffix", group.name);
    }

    if (!group.prefix || group.prefix.trim() === "") {
      addIssue(issues, "warning", "Missing prefix", group.name);
    }

    if (!group.mcatNote || group.mcatNote.trim() === "") {
      addIssue(issues, "warning", "Missing MCAT note", group.name);
    }

    if (group.priority === undefined || Number.isNaN(group.priority)) {
      addIssue(issues, "error", "Invalid priority", group.name);
    }

    if (
      group.nomenclaturePriority === undefined ||
      Number.isNaN(group.nomenclaturePriority)
    ) {
      addIssue(issues, "error", "Invalid nomenclature priority", group.name);
    }
  }

  const errors = issues.filter((issue) => issue.level === "error");
  const warnings = issues.filter((issue) => issue.level === "warning");

  console.groupCollapsed(
    `%cPocketChem Functional Group Validator: ${errors.length} errors, ${warnings.length} warnings`,
    errors.length > 0 ? "color: red; font-weight: bold;" : "color: orange;"
  );

  console.log(`Groups loaded: ${groups.length}`);

  for (const issue of issues) {
    const method = issue.level === "error" ? console.error : console.warn;

    method(
      `[${issue.level.toUpperCase()}] ${issue.message}`,
      issue.groupName ? `Group: ${issue.groupName}` : "",
      issue.detail ? `Detail: ${issue.detail}` : ""
    );
  }

  if (issues.length === 0) {
    console.log("No functional group pattern issues found.");
  }

  console.groupEnd();

  return {
    issues,
    errors,
    warnings,
  };
}