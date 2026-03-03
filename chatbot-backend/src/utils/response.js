/**
 * Standardized API response helpers
 */

const successResponse = (message, data = null) => ({
  success: true,
  message,
  ...(data !== null && { data }),
  timestamp: new Date().toISOString(),
});

const errorResponse = (res, error) => {
  const status = error.status || 500;
  const code = error.code || 'INTERNAL_ERROR';
  const message = error.message || 'An unexpected error occurred';

  return res.status(status).json({
    success: false,
    error: message,
    code,
    timestamp: new Date().toISOString(),
  });
};

module.exports = { successResponse, errorResponse };
