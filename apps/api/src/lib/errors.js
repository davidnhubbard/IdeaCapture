export class AppError extends Error {
  constructor({
    code,
    message,
    status = 500,
    source = "unknown",
    details = null,
    ideaId = null,
    versionNumber = null,
  }) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.status = status;
    this.source = source;
    this.details = details;
    this.ideaId = ideaId;
    this.versionNumber = versionNumber;
  }
}

export function mapDbError(err) {
  if (!err || !err.code) return null;

  if (err.code === "23505") {
    return new AppError({
      code: "DB_UNIQUE_VIOLATION",
      message: "A record with this value already exists.",
      status: 409,
      source: "db",
      details: { constraint: err.constraint || null },
    });
  }

  if (err.code === "23503") {
    return new AppError({
      code: "DB_FOREIGN_KEY_VIOLATION",
      message: "Referenced data does not exist or is not allowed.",
      status: 409,
      source: "db",
      details: { constraint: err.constraint || null },
    });
  }

  if (err.code === "57014") {
    return new AppError({
      code: "DB_TIMEOUT",
      message: "Database request timed out.",
      status: 503,
      source: "db",
    });
  }

  return new AppError({
    code: "DB_QUERY_FAILED",
    message: "Database operation failed.",
    status: 500,
    source: "db",
  });
}
