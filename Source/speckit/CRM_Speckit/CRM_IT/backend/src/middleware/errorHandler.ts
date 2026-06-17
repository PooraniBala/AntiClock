import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import multer from 'multer';

export interface AppError extends Error {
  statusCode?: number;
  code?: string;
  details?: Record<string, unknown>;
}

export function errorHandler(
  err: AppError | ZodError | Error,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  // Handle multer file size errors
  if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
    res.status(413).json({ error: 'FILE_TOO_LARGE', message: 'File exceeds the 25 MB limit' });
    return;
  }

  // Handle Zod validation errors
  if (err instanceof ZodError) {
    const fields: Record<string, string> = {};
    err.errors.forEach((e) => { fields[e.path.join('.')] = e.message; });
    res.status(422).json({ error: 'VALIDATION_ERROR', message: 'Validation failed', fields });
    return;
  }

  const appErr = err as AppError;
  const statusCode = appErr.statusCode ?? 500;
  const errorCode = appErr.code ?? 'INTERNAL_ERROR';

  if (statusCode >= 500) {
    console.error('[ERROR]', err);
  }

  res.status(statusCode).json({
    error: errorCode,
    message: err.message ?? 'An unexpected error occurred',
    details: appErr.details ?? {},
  });
}

export function createError(
  message: string,
  statusCode: number,
  code: string,
  details?: Record<string, unknown>
): AppError {
  const err: AppError = new Error(message);
  err.statusCode = statusCode;
  err.code = code;
  err.details = details;
  return err;
}
