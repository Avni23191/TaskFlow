import { ApiErrorCode } from '@taskflow/contracts';

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly errorCode: ApiErrorCode | string;
  public readonly details?: Array<{ field: string; message: string }>;
  public readonly isOperational: boolean;

  constructor(
    message: string,
    statusCode: number = 400,
    errorCode: ApiErrorCode | string = ApiErrorCode.BAD_REQUEST,
    details?: Array<{ field: string; message: string }>,
    isOperational: boolean = true
  ) {
    super(message);
    this.statusCode = statusCode;
    this.errorCode = errorCode;
    this.details = details;
    this.isOperational = isOperational;

    Object.setPrototypeOf(this, new.target.prototype);
    Error.captureStackTrace(this, this.constructor);
  }

  static badRequest(message: string, details?: Array<{ field: string; message: string }>) {
    return new AppError(message, 400, ApiErrorCode.BAD_REQUEST, details);
  }

  static unauthorized(message: string = 'Authentication required') {
    return new AppError(message, 401, ApiErrorCode.UNAUTHENTICATED);
  }

  static forbidden(message: string = 'Access denied') {
    return new AppError(message, 403, ApiErrorCode.FORBIDDEN);
  }

  static notFound(message: string = 'Resource not found') {
    return new AppError(message, 404, ApiErrorCode.NOT_FOUND);
  }

  static conflict(message: string = 'Conflict with current resource state') {
    return new AppError(message, 409, ApiErrorCode.CONFLICT);
  }

  static validation(details: Array<{ field: string; message: string }>, message: string = 'Validation failed') {
    return new AppError(message, 422, ApiErrorCode.VALIDATION_ERROR, details);
  }

  static internal(message: string = 'Internal server error') {
    return new AppError(message, 500, ApiErrorCode.INTERNAL_ERROR, undefined, false);
  }
}

