/** A typed application error carrying an HTTP status code. */
export class AppError extends Error {
  statusCode: number;
  details?: unknown;
  constructor(message: string, statusCode = 400, details?: unknown) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
    this.name = "AppError";
  }
}

export const badRequest = (m: string, details?: unknown) => new AppError(m, 400, details);
export const unauthorized = (m = "Unauthorized") => new AppError(m, 401);
export const forbidden = (m = "Forbidden") => new AppError(m, 403);
export const notFound = (m = "Not found") => new AppError(m, 404);
export const conflict = (m: string) => new AppError(m, 409);
