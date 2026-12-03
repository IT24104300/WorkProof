/** Every error code the API returns. docs/openapi.yaml must list the same set (tested). */
export const ERROR_CODES = [
  'VALIDATION_ERROR',
  'UNAUTHENTICATED',
  'FORBIDDEN',
  'NOT_FOUND',
  'CONFLICT',
  'INVALID_TRANSITION',
  'RATE_LIMITED',
  'INTERNAL_ERROR',
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];

const STATUS: Record<ErrorCode, number> = {
  VALIDATION_ERROR: 400,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  INVALID_TRANSITION: 409,
  RATE_LIMITED: 429,
  INTERNAL_ERROR: 500,
};

export interface ErrorDetail {
  field?: string;
  issue: string;
  /** Extra facts for the client, e.g. which jobs clash with a new schedule. */
  meta?: Record<string, unknown>;
}

/** An expected error. Its message is safe to show to the user. */
export class AppError extends Error {
  readonly status: number;

  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly details?: ErrorDetail[],
  ) {
    super(message);
    this.name = 'AppError';
    this.status = STATUS[code];
  }

  static notFound(what = 'Resource') {
    return new AppError('NOT_FOUND', `${what} not found.`);
  }

  static forbidden() {
    return new AppError('FORBIDDEN', 'You do not have permission to do this.');
  }

  static unauthenticated() {
    return new AppError('UNAUTHENTICATED', 'Please sign in.');
  }
}
