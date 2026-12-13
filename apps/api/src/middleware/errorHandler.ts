import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { ApiErrorCode, ApiErrorResponse } from '@taskflow/contracts';
import { AppError } from '../errors/AppError.js';
import { env } from '../config/env.js';

export function errorHandler(
  err: Error,
  req: Request,
  res: Response,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  next: NextFunction
) {
  const correlationId = req.correlationId;

  // 1. Operational application errors (AppError)
  if (err instanceof AppError) {
    const errorResponse: ApiErrorResponse = {
      success: false,
      error: {
        code: err.errorCode,
        message: err.message,
        details: err.details,
        correlationId,
      },
    };
    return res.status(err.statusCode).json(errorResponse);
  }

  // 2. Zod validation errors
  if (err instanceof ZodError) {
    const details = err.errors.map((e) => ({
      field: e.path.join('.'),
      message: e.message,
    }));

    const errorResponse: ApiErrorResponse = {
      success: false,
      error: {
        code: ApiErrorCode.VALIDATION_ERROR,
        message: 'Input validation failed',
        details,
        correlationId,
      },
    };
    return res.status(422).json(errorResponse);
  }

  // 3. Catch-all unexpected server errors
  console.error(`[UNHANDLED ERROR] [${correlationId}]`, err);

  const errorResponse: ApiErrorResponse = {
    success: false,
    error: {
      code: ApiErrorCode.INTERNAL_ERROR,
      message:
        env.NODE_ENV === 'production'
          ? 'An unexpected error occurred. Please try again later.'
          : err.message || 'An unexpected error occurred.',
      correlationId,
    },
  };

  return res.status(500).json(errorResponse);
}

