/**
 * The name field after Undo or Redo. It follows the restored drawing only while it shows the last
 * submitted text (or nothing); text the user is still typing is theirs and stays.
 */
export function restoredFieldText(current: string, lastSubmitted: string, restored: string): string {
  const typed = current.trim();
  return typed === "" || typed === lastSubmitted ? restored : current;
}
