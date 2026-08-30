function notFound(req, res) {
  res.status(404).json({ success: false, error: 'NOT_FOUND', message: `Route ${req.originalUrl} not found` });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  console.error(`[error] ${req.method} ${req.originalUrl}:`, err.message);
  const status = err.status || err.statusCode || 500;
  res.status(status).json({
    success: false,
    error: err.code || 'INTERNAL_ERROR',
    message: err.message || 'Something went wrong',
  });
}

module.exports = { notFound, errorHandler };
