import type { z } from 'zod';
import { validationError } from './errors.ts';

/** Parses untrusted input, turning schema failures into a 400 with per-field messages. */
export function parse<Schema extends z.ZodType>(schema: Schema, input: unknown): z.output<Schema> {
  const result = schema.safeParse(input);
  if (result.success) return result.data;

  throw validationError(
    result.error.issues.map((issue) => ({
      field: issue.path.join('.') || 'body',
      message: issue.message,
    })),
  );
}
