import mongoose from "mongoose";
import { ZodError } from "zod";

/** An error that maps directly to an HTTP response. */
export class HttpError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const notFound = (message = "Resource not found") => new HttpError(404, "NOT_FOUND", message);

export function formatZodError(error) {
  return error.issues.map((issue) => ({
    field: issue.path.join(".") || "(root)",
    message: issue.message,
  }));
}

export function notFoundHandler(req, res) {
  res.status(404).json({
    error: { status: 404, code: "ROUTE_NOT_FOUND", message: `No route for ${req.method} ${req.path}` },
  });
}

// Express recognises error handlers by their four-argument signature.
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, _next) {
  let status = 500;
  let code = "INTERNAL_ERROR";
  let message = "Something went wrong on our side. Please try again later.";
  let details;

  if (err instanceof HttpError) {
    ({ status, code, message, details } = err);
  } else if (err instanceof ZodError) {
    status = 400;
    code = "VALIDATION_ERROR";
    message = "The request contains invalid values.";
    details = formatZodError(err);
  } else if (err?.type === "entity.parse.failed") {
    status = 400;
    code = "INVALID_JSON";
    message = "The request body is not valid JSON.";
  } else if (err?.type === "entity.too.large") {
    status = 413;
    code = "PAYLOAD_TOO_LARGE";
    message = "The request body is too large.";
  } else if (err instanceof mongoose.Error.ValidationError) {
    status = 400;
    code = "VALIDATION_ERROR";
    message = "The request contains invalid values.";
    details = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
  } else if (err instanceof mongoose.Error.CastError) {
    status = 400;
    code = "INVALID_ID";
    message = `Invalid value for ${err.path}.`;
  } else if (err?.code === 11000) {
    const field = Object.keys(err.keyValue ?? err.keyPattern ?? {})[0] ?? "value";
    status = 409;
    code = "DUPLICATE";
    message = `That ${field} is already in use.`;
    details = [{ field, message: `This ${field} is already in use. Choose a different one.` }];
  } else if (
    err?.name === "MongoServerSelectionError" ||
    err?.name === "MongoNetworkError" ||
    err?.name === "MongooseServerSelectionError"
  ) {
    status = 503;
    code = "DATABASE_UNAVAILABLE";
    message = "The database is temporarily unavailable. Please try again shortly.";
  }

  if (status >= 500 && !(err instanceof HttpError)) {
    console.error(`[api] ${req.method} ${req.originalUrl} failed:`, err);
  }

  res.status(status).json({ error: { status, code, message, ...(details ? { details } : {}) } });
}
