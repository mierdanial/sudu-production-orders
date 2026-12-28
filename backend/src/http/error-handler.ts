import type { ErrorRequestHandler, RequestHandler } from 'express';
import { HttpError, notFound } from './errors.ts';

export const unknownRoute: RequestHandler = (req) => {
  throw notFound(`No such endpoint: ${req.method} ${req.originalUrl}`);
};

export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  const { status, code, message, details } = toHttpError(error);
  res.status(status).json({ error: { code, message, details } });
};

function toHttpError(error: unknown): HttpError {
  if (error instanceof HttpError) return error;

  // Raised by express.json() before a route runs.
  const bodyError = (error as { type?: string } | null)?.type;
  if (bodyError === 'entity.parse.failed') {
    return new HttpError(400, 'INVALID_JSON', 'The request body is not valid JSON');
  }
  if (bodyError === 'entity.too.large') {
    return new HttpError(413, 'BODY_TOO_LARGE', 'The request body is too large');
  }

  // Unexpected: log the cause, keep internals out of the response.
  console.error(error);
  return new HttpError(500, 'INTERNAL_ERROR', 'Something went wrong on the server');
}
