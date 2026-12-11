export function notFound(req, res, next) {
  const error = new Error(`Route not found: ${req.method} ${req.originalUrl}`);
  error.status = 404;
  next(error);
}

export function errorHandler(err, req, res, next) {
  const status = err.status || 500;

  if (status === 500) {
    console.error(err); // log full details server-side only
  }

  res.status(status).json({
    success: false,
    message: status === 500 ? "Internal server error" : err.message,
  });
}