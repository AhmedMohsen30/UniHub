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

export type Summary = { status: "empty" | "unsupported" } | {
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

export type Sheet = {
  enrollment: Enrollment & { policy_snapshot: { version: number } };
  revision: number;
  season: Term["season"];
  total: string | null;
  components: (Component & { id: number })[];
  summary: Summary;
};

export type GradeProps = { sheet: Sheet; t: Translate };
export const marksPath = (id: number) => "/me/enrollments/" + id;
