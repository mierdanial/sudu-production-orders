export interface FieldError {
  field: string;
  message: string;
}

/** An error whose message is safe to show to the client. */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: FieldError[],
  ) {
    super(message);
  }
}

export const validationError = (details: FieldError[]) =>
  new HttpError(400, 'VALIDATION_ERROR', details[0]?.message ?? 'The request is not valid', details);

export const unauthorized = (message: string) => new HttpError(401, 'UNAUTHORIZED', message);

export const notFound = (message: string) => new HttpError(404, 'NOT_FOUND', message);

export const conflict = (message: string) => new HttpError(409, 'CONFLICT', message);
