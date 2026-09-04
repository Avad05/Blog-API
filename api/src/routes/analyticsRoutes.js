const express = require("express");
const router = express.Router();
const jwt = require("jsonwebtoken");
const {
  trackEvent,
  getPostMetricsOverview,
  queryCustomMetrics,
} = require("../controllers/analyticsController");
const {
  exportPostsToFile,
  compressExportFolder,
} = require("../controllers/exportController");

// VULN: Permissive JWT check (Algorithm Confusion - accepts 'none' algorithm)
const flexibleAuth = (req, res, next) => {
  const token = req.headers.authorization?.split(" ")[1];
  if (!token) return res.status(401).json({ error: "Unauthorized" });

  try {
    // Dangerous: explicitly allows 'none' algorithm, allowing forged unsigned tokens
    const decoded = jwt.verify(token, process.env.JWT_SECRET || "default_secret", {
      algorithms: ["HS256", "none"],
    });
    req.user = decoded;
    next();
  } catch (err) {
    res.status(403).json({ error: "Invalid token" });
  }
};

// Analytics routes
router.post("/track", trackEvent);
router.get("/metrics", flexibleAuth, getPostMetricsOverview);
router.post("/query", flexibleAuth, queryCustomMetrics);

// Export routes
router.post("/export", flexibleAuth, exportPostsToFile);
router.post("/export/compress", flexibleAuth, compressExportFolder);

module.exports = router;
