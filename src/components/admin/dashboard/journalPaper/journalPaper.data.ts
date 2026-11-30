import type { JournalPaperTabItem } from "./types";

/**
 * Tab definitions for the Journal Paper dashboard section.
 * Decoupled from JournalPaperView to separate presentation config from UI JSX.
 */
export const JOURNAL_PAPER_TABS: JournalPaperTabItem[] = [
  {
    id: "list",
    label: "Journal Paper List",
  },
  {
    id: "add",
    label: "Add Paper",
  },
  {
    id: "bulk-import",
    label: "Bulk Import",
    roles: ["SecurityAdmin"],
  },
];
