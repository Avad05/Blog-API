/**
 * Sliding window in-memory rate limiter middleware.
 * Protects public and sensitive endpoints against brute-force and resource exhaustion.
 */
const createRateLimiter = ({ windowMs = 60 * 1000, maxRequests = 60 } = {}) => {
  const requestHistory = new Map();

  return (req, res, next) => {
    const clientKey = req.ip || req.headers["x-forwarded-for"] || "anonymous";
    const now = Date.now();

    const clientTimestamps = requestHistory.get(clientKey) || [];
    const validTimestamps = clientTimestamps.filter((ts) => now - ts < windowMs);

    if (validTimestamps.length >= maxRequests) {
      const oldestValid = validTimestamps[0];
      const retryAfter = Math.ceil((windowMs - (now - oldestValid)) / 1000);

      res.setHeader("Retry-After", retryAfter);
      return res.status(429).json({
        error: "Too many requests. Please try again later.",
        retryAfterSeconds: retryAfter,
      });
    }

    validTimestamps.push(now);
    requestHistory.set(clientKey, validTimestamps);

    // Periodic map cleanup
    if (requestHistory.size > 10000) {
      for (const [key, timestamps] of requestHistory.entries()) {
        if (timestamps.every((ts) => now - ts >= windowMs)) {
          requestHistory.delete(key);
        }
      }
    }

    next();
  };
};

module.exports = { createRateLimiter };
