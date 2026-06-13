/**
 * Wraps an async Express route handler to automatically catch errors
 * and forward them as a 500 JSON response.
 *
 * Eliminates the repetitive try-catch pattern across all endpoints.
 */
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch((error) => {
    res.status(500).json({ message: error.message });
  });
};

export default asyncHandler;
