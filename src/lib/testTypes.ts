// Central definitions for the operation/digit choices a student picks
// before a test is generated. Used by both the selection page (client)
// and the question generator (server), so the two never drift apart.

export type OperationType = "addition_subtraction" | "multiplication" | "division" | "mixed";

export interface VariantOption {
  value: string;
  label: string;
  example: string;
}

export interface OperationDef {
  value: OperationType;
  label: string;
  icon: string;
  description: string;
  variants: VariantOption[];
}

export const OPERATIONS: OperationDef[] = [
  {
    value: "addition_subtraction",
    label: "Addition & Subtraction",
    icon: "➕",
    description: "A running total of 3 numbers, added or subtracted.",
    variants: [
      { value: "1-digit", label: "1-Digit", example: "5 + 3 - 2" },
      { value: "2-digit", label: "2-Digit", example: "45 + 27 - 13" },
      { value: "3-digit", label: "3-Digit", example: "245 + 127 - 63" },
    ],
  },
  {
    value: "multiplication",
    label: "Multiplication",
    icon: "✖️",
    description: "A multi-digit number times a single digit.",
    variants: [
      { value: "1x1", label: "1 x 1", example: "7 x 5" },
      { value: "2x1", label: "2 x 1", example: "45 x 3" },
      { value: "3x1", label: "3 x 1", example: "345 x 2" },
    ],
  },
  {
    value: "division",
    label: "Division",
    icon: "➗",
    description: "A multi-digit number divided evenly by a single digit.",
    variants: [
      { value: "1x1", label: "1 x 1", example: "8 / 4" },
      { value: "2x1", label: "2 x 1", example: "84 / 4" },
      { value: "3x1", label: "3 x 1", example: "846 / 6" },
    ],
  },
  {
    value: "mixed",
    label: "Mixed",
    icon: "🔀",
    description: "A blend of running-total add/subtract rows and multiplication, in one test.",
    variants: [
      { value: "2-digit", label: "2-Digit", example: "45 + 27 - 13, then 34 x 5" },
      { value: "3-digit", label: "3-Digit", example: "245 + 127 - 63, then 234 x 5" },
    ],
  },
];

export const DEFAULT_OPERATION: OperationType = "addition_subtraction";
export const DEFAULT_VARIANT = "2-digit";

/** The digit size to use when none, or a wrong one, is asked for. */
export function defaultVariant(op: OperationType): string {
  return isValidVariant(op, DEFAULT_VARIANT) ? DEFAULT_VARIANT : getOperation(op).variants[0].value;
}

export type TestMode = "practice" | "exam";
export const DEFAULT_MODE: TestMode = "exam";

export function isValidMode(mode: string | undefined): mode is TestMode {
  return mode === "practice" || mode === "exam";
}

export const QUESTION_COUNTS = [25, 50, 100] as const;
export type QuestionCount = (typeof QUESTION_COUNTS)[number];
export const DEFAULT_QUESTION_COUNT: QuestionCount = 100;

export function isValidQuestionCount(n: number | undefined): n is QuestionCount {
  return QUESTION_COUNTS.includes(n as QuestionCount);
}

// How many operands make up each running-total row - only meaningful for
// the standalone "Addition & Subtraction" operation (Mixed picks its own
// varying 2-4 rows per question automatically).
export const ROW_COUNTS = [2, 3, 4] as const;
export type RowCount = (typeof ROW_COUNTS)[number];
export const DEFAULT_ROW_COUNT: RowCount = 3;

export function isValidRowCount(n: number | undefined): n is RowCount {
  return ROW_COUNTS.includes(n as RowCount);
}

/** Exam mode duration - roughly 6 seconds per question, same pace as the
 * original 100 questions / 10 minutes. Practice mode is untimed. */
export function durationForQuestionCount(count: number): number {
  return Math.max(1, Math.round((count * 6) / 60));
}

export function getOperation(op: string | undefined): OperationDef {
  return OPERATIONS.find((o) => o.value === op) ?? OPERATIONS[0];
}

export function getVariant(op: string | undefined, variant: string | undefined): VariantOption {
  const def = getOperation(op);
  return def.variants.find((v) => v.value === variant) ?? def.variants[0];
}

export function isValidOperation(op: string | undefined): op is OperationType {
  return OPERATIONS.some((o) => o.value === op);
}

export function isValidVariant(op: string | undefined, variant: string | undefined): boolean {
  return getOperation(op).variants.some((v) => v.value === variant);
}

/** Human label shown on results, e.g. "Addition & Subtraction (2-Digit)". */
export function operationLabel(op: string | undefined, variant: string | undefined): string {
  const def = getOperation(op);
  const v = getVariant(op, variant);
  return def.variants.length > 1 ? `${def.label} (${v.label})` : def.label;
}
