import type { Enrollment, Term, Translate } from "./academic";

export type Component = {
  name: string;
  state: "graded" | "pending" | "exempt";
  earned: string | null;
  maximum: string;
  step: string;
  minimum: string;
  is_final: boolean;
};

export type Summary = { status: "empty"; bands: string[] } | { status: "unsupported" } | {
  status: "ready" | "pending" | "exempt" | "complete" | "impossible";
  bands: string[];
  earned: string;
  courseworkMax: string;
  passPoints: string;
  finalMinimum: string;
  finalMax: string;
  step: string;
  rounding: string;
  missing: number[];
  exempt: number[];
  hurdles: { id: number; shortfall: string }[];
  passed?: boolean;
  actualPoints?: string;
  actualBand?: string;
  finalShortfall?: string;
};

export type Preview = {
  status: "attainable" | "impossible";
  targetPoints: string;
  passFloorApplied: boolean;
  minimumBinding: boolean;
  finalMinimum: string;
  earned: string;
  gap: string;
  requiredFinal: string;
  finalMax: string;
  shortfall?: string;
};

export type TargetChoice = { kind: "percent" | "band"; value: string } | { kind: "just_pass" };
export type TargetResult =
  | (Preview & { status: "attainable" })
  | (Preview & { status: "impossible"; reason: "maximum" })
  | { status: "impossible"; reason: "hurdle" }
  | { status: "empty" | "unsupported" | "pending" | "exempt" }
  | { status: "complete"; passed: boolean; actualPoints: string; total: string; actualBand: string; targetMet: boolean };
export type SavedTarget = { choice: TargetChoice; result: TargetResult };

export type Sheet = {
  enrollment: Enrollment & { policy_snapshot: { version: number } };
  revision: number;
  season: Term["season"];
  total: string | null;
  components: (Component & { id: number })[];
  summary: Summary;
  saved_target: SavedTarget | null;
};

export type GradeProps = { sheet: Sheet; t: Translate };
export const marksPath = (id: number) => "/me/enrollments/" + id;

export function targetLabel(target: TargetChoice, t: Translate) {
  if (target.kind === "just_pass") return t("Just Pass", "النجاح بس");
  return target.value + (target.kind === "percent" ? "%" : "");
}

export function targetStatus(result: TargetResult, t: Translate) {
  switch (result.status) {
    case "attainable": return t("Required on the final exam", "المطلوب في الفاينل");
    case "impossible": return t("Target impossible", "الهدف غير ممكن");
    case "empty": return t("Enter your marks to calculate this target.", "سجّل درجاتك علشان تحسب الهدف.");
    case "pending": return t("Missing marks", "في درجات ناقصة");
    case "exempt": return t("Revise the distribution for exempt components.", "عدّل توزيع الدرجات للبنود المعفاة.");
    case "unsupported": return t("This grading policy is not supported.", "الحاسبة مش بتدعم اللائحة دي.");
    case "complete": return result.targetMet ? t("Target met", "حققت الهدف") : t("Target not met", "الهدف ما اتحققش");
  }
}
