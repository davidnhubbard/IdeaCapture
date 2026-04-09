export function ok(res, req, data, status = 200) {
  return res.status(status).json({
    ok: true,
    request_id: req.requestId,
    data,
    timestamp: new Date().toISOString(),
  });
}

export function fail(res, req, err) {
  return res.status(err.status || 500).json({
    ok: false,
    request_id: req.requestId,
    error: {
      code: err.code || "INTERNAL_ERROR",
      message: err.message || "An unexpected error occurred.",
      source: err.source || "unknown",
      details: err.details || undefined,
    },
    timestamp: new Date().toISOString(),
  });
}
