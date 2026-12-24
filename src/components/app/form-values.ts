import type { SubmittedValues } from "./form-dialog";

type V = SubmittedValues[string] | undefined;

export const asText = (v: V): string => (typeof v === "string" ? v : "");
export const asNullableText = (v: V): string | null => (typeof v === "string" && v !== "" ? v : null);
export const asNullableNumber = (v: V): number | null => (typeof v === "number" ? v : null);
export const asList = (v: V): string[] => (Array.isArray(v) ? v : []);
export const numText = (n: number | null): string => (n === null ? "" : String(n));