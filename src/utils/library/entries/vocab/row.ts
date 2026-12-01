/** One compact row per vocabulary entry (Stage 29B-1E-2). The group supplies subjects and category; a row may override. */
import type { SubjectId } from "../../../../navigation/subjects";
import type { LibraryCategory, LibraryEntry } from "../../types";
import { at } from "../kit";

export type Extra = Partial<Omit<LibraryEntry, "id" | "name" | "definition">> & { /** "subject/toolId" links. */ to?: string[] };
export type Row = [id: string, name: string, definition: string, extra?: Extra];

export const rows = (subjects: SubjectId[], list: Row[], category: LibraryCategory = "concept"): LibraryEntry[] =>
  list.map(([id, name, definition, extra = {}]) => {
    const { to, ...rest } = extra;
    const links = to?.map((path) => {
      const [subject, toolId] = path.split("/");
      return at(subject as SubjectId, toolId);
    });
    return { id, name, definition, subjects, category, ...rest, ...(links ? { destinations: links } : {}) };
  });
