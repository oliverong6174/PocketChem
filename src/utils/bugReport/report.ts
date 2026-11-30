/**
 * Turns the reporter's form into a GitHub issue draft. Nothing here sends anything: the person opens the link and
 * submits the issue on GitHub.
 */
export const CATEGORIES = [
  { id: "science", label: "Scientific accuracy" },
  { id: "behavior", label: "Unexpected behavior" },
  { id: "interface", label: "Interface or layout" },
  { id: "performance", label: "Performance" },
  { id: "missing", label: "Missing molecule or concept" },
  { id: "feature", label: "Feature suggestion" },
] as const;

export type CategoryId = (typeof CATEGORIES)[number]["id"];

export type ReportDraft = {
  category: CategoryId;
  title: string;
  description: string;
  steps: string;
  expected: string;
  includeDiagnostics: boolean;
};

export const EMPTY_DRAFT: ReportDraft = { category: "behavior", title: "", description: "", steps: "", expected: "", includeDiagnostics: false };

export const ISSUES_URL = "https://github.com/oliverong6174/PocketChem/issues/new";
/** GitHub refuses longer links (around 8,000 characters), so stay under that. */
export const MAX_URL_LENGTH = 7000;

export function validateDraft(draft: ReportDraft): { title?: string; description?: string } {
  return {
    ...(draft.title.trim() ? {} : { title: "Add a short title." }),
    ...(draft.description.trim() ? {} : { description: "Describe the problem." }),
  };
}

const clean = (value: string) => value.replace(/\r\n?/g, "\n").trim();

const issueUrl = (parameters: Record<string, string>) => `${ISSUES_URL}?${new URLSearchParams(parameters)}`;

export type PreparedIssue = {
  title: string;
  body: string;
  /** Title and body together, for copying. */
  text: string;
  /** Prefilled new-issue link, or null when the report is too long for one. */
  url: string | null;
  titleOnlyUrl: string;
};

export function prepareIssue(draft: ReportDraft, diagnostics: string[]): PreparedIssue {
  const category = CATEGORIES.find((entry) => entry.id === draft.category) ?? CATEGORIES[1];
  const title = `[${category.label}] ${clean(draft.title)}`;
  const sections: [string, string][] = [
    ["Description", clean(draft.description)],
    ["Steps to reproduce", clean(draft.steps)],
    ["Expected behavior", clean(draft.expected)],
    ["Diagnostics", draft.includeDiagnostics ? diagnostics.map((line) => `- ${line}`).join("\n") : ""],
  ];
  const body = sections.filter(([, value]) => value).map(([heading, value]) => `### ${heading}\n${value}`).join("\n\n");
  const url = issueUrl({ title, body });
  return { title, body, text: `${title}\n\n${body}`, url: url.length > MAX_URL_LENGTH ? null : url, titleOnlyUrl: issueUrl({ title }) };
}
