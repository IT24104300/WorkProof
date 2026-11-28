import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import { logger } from '../logger';
import { AppError, type ErrorDetail } from './app-error';

/** Unknown routes return the standard error shape. */
export const notFoundHandler: RequestHandler = (_req, _res, next) => {
  next(AppError.notFound('Route'));
};

/**
 * Converts every error to the spec §13 format:
 * { error: { code, message, details?, requestId } }
 * Unexpected errors are logged and never leak internals to the client.
 */
export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  let appError: AppError;

  if (err instanceof AppError) {
    appError = err;
  } else if (err instanceof ZodError) {
    const details: ErrorDetail[] = err.issues.map((i) => ({
      field: i.path.join('.') || undefined,
      issue: i.message,
    }));
    appError = new AppError('VALIDATION_ERROR', 'Please correct the highlighted fields.', details);
  } else if (isBodyParseError(err)) {
    appError = new AppError('VALIDATION_ERROR', 'Request body is not valid JSON.');
  } else {
    logger.error({ err, requestId: req.id }, 'Unhandled error');
    appError = new AppError('INTERNAL_ERROR', 'Something went wrong. Please try again.');
  }

  res.status(appError.status).json({
    error: {
      code: appError.code,
      message: appError.message,
      ...(appError.details ? { details: appError.details } : {}),
      requestId: req.id,
    },
  });
};

function isBodyParseError(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'type' in err &&
    (err as { type?: string }).type === 'entity.parse.failed'
  );
}
