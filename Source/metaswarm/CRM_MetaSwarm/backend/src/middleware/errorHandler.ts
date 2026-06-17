import { Request, Response, NextFunction } from "express";

// ---------------------------------------------------------------------------
// Typed error classes
// ---------------------------------------------------------------------------

/**
 * Base class for all application-level errors.
 * Carries an HTTP status code and an optional `details` payload.
 */
export class AppError extends Error {
  constructor(
    /** Short error name used as the `error` field in the response body. */
    public readonly errorName: string,
    message: string,
    public readonly statusCode: number,
    /** Optional structured details — omitted in production. */
    public readonly details?: unknown
  ) {
    super(message);
    this.name = errorName;
  }
}

/** 400 – the request body / query failed schema validation. */
export class ValidationError extends AppError {
  constructor(message: string, details?: unknown) {
    super("ValidationError", message, 400, details);
  }
}

/** 401 – the request lacks valid authentication credentials. */
export class AuthError extends AppError {
  constructor(message: string, details?: unknown) {
    super("AuthError", message, 401, details);
  }
}

/** 403 – the authenticated user is not authorised to perform this action. */
export class ForbiddenError extends AppError {
  constructor(message: string, details?: unknown) {
    super("ForbiddenError", message, 403, details);
  }
}

/** 404 – the requested resource was not found. */
export class NotFoundError extends AppError {
  constructor(message: string, details?: unknown) {
    super("NotFoundError", message, 404, details);
  }
}

/** 400 – the request is malformed or cannot be processed as-is. */
export class BadRequestError extends AppError {
  constructor(message: string, details?: unknown) {
    super("BadRequestError", message, 400, details);
  }
}

/** 409 – the request conflicts with the current state of a resource. */
export class ConflictError extends AppError {
  constructor(message: string, details?: unknown) {
    super("ConflictError", message, 409, details);
  }
}

/** 422 – the request was well-formed but contained semantic errors. */
export class UnprocessableError extends AppError {
  constructor(message: string, details?: unknown) {
    super("UnprocessableError", message, 422, details);
  }
}

// ---------------------------------------------------------------------------
// Standard error response shape
// ---------------------------------------------------------------------------

interface ErrorResponseBody {
  error: string;
  message: string;
  details?: unknown;
}

// ---------------------------------------------------------------------------
// Global error handler
// ---------------------------------------------------------------------------

/**
 * Express 4-argument error handler.
 * Must be registered AFTER all routes:  `app.use(errorHandler)`
 *
 * - Maps known AppError subclasses to their HTTP status codes.
 * - Returns `{ error, message, details? }`.
 * - Never leaks stack traces in production (`NODE_ENV === 'production'`).
 */
// The `_next` parameter is required for Express to recognise this as an error
// handler — even though we never call it. The leading underscore suppresses the
// unused-variable lint warning.
export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  const isProduction = process.env["NODE_ENV"] === "production";

  if (err instanceof AppError) {
    const body: ErrorResponseBody = {
      error: err.errorName,
      message: err.message,
    };

    if (!isProduction && err.details !== undefined) {
      body.details = err.details;
    }

    res.status(err.statusCode).json(body);
    return;
  }

  // Unrecognised / unexpected errors → 500 Internal Server Error
  const body: ErrorResponseBody = {
    error: "InternalServerError",
    message: "An unexpected error occurred",
  };

  res.status(500).json(body);
}
