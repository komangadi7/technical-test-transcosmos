import type { TransformFnParams } from 'class-transformer';

/** Trim string; nilai non-string diteruskan apa adanya (null, number, dll). */
export const trimString = ({ value }: TransformFnParams): unknown =>
  typeof value === 'string' ? value.trim() : value;

/** Seperti trimString, tetapi string kosong diubah menjadi null (untuk field opsional nullable). */
export const trimToNull = ({ value }: TransformFnParams): unknown => {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed.length === 0 ? null : trimmed;
};

/** Normalisasi email: trim + lowercase. */
export const normalizeEmail = ({ value }: TransformFnParams): unknown =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;
