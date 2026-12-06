import type { ReportSection } from "./types";

export const extraSections: ReportSection[] = [];

/** Register an extra report block (e.g. a medal row). Returns an unregister function. */
export function addReportSection(s: ReportSection): () => void {
  extraSections.push(s);
  return () => {
    const i = extraSections.indexOf(s);
    if (i >= 0) extraSections.splice(i, 1);
  };
}
