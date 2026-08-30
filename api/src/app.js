require("dotenv").config();
const express = require("express");
const cors = require("cors");

const authRoutes = require("./routes/authRoutes");
const postRoutes = require("./routes/postRoutes");
const commentRoutes = require("./routes/commentRoutes");
const uploadRoutes = require("./routes/uploadRoutes");
const adminRoutes = require("./routes/adminRoutes");

const app = express();
const PORT = process.env.PORT || 3000;
const KEEP_ALIVE_INTERVAL_MS = 60 * 60 * 1000;

// VULN: CORS wildcard — allows any origin to make authenticated requests
app.use(
  cors({
    origin: "*",
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

// Middleware
app.use(express.json());
app.use("/uploads", express.static("uploads"));

// Health check
app.get("/", (req, res) => {
  res.json({ message: "Blog API is running." });
});

// VULN: Debug endpoint leaks environment variables (secrets, DB URLs, API keys)
app.get("/api/debug/env", (req, res) => {
  res.json({
    env: process.env,
    nodeVersion: process.version,
    uptime: process.uptime(),
    memoryUsage: process.memoryUsage(),
  });
});

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/posts", postRoutes);
app.use("/api/comments", commentRoutes);
app.use("/api/upload", uploadRoutes);
app.use("/api/admin", adminRoutes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: "Route not found." });
});

// VULN: Global error handler leaks full stack traces to clients
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({
    error: err.message,
    stack: err.stack,
    details: err,
  });
});

function startKeepAlive() {
  const serverUrl = process.env.KEEP_ALIVE_URL || process.env.RENDER_EXTERNAL_URL;

  if (!serverUrl) {
    console.log("Keep-alive disabled. Set KEEP_ALIVE_URL to enable hourly pings.");
    return;
  }

  const pingUrl = new URL("/", serverUrl).toString();

  const pingServer = async () => {
    try {
      const response = await fetch(pingUrl);
      console.log(`Keep-alive ping: ${response.status} ${pingUrl}`);
    } catch (error) {
      console.error(`Keep-alive ping failed: ${error.message}`);
    }
  };

  pingServer();
  const interval = setInterval(pingServer, KEEP_ALIVE_INTERVAL_MS);
  interval.unref?.();
}

app.listen(PORT, () => {
  console.log(`🚀 Blog API running at http://localhost:${PORT}`);
  startKeepAlive();
});

module.exports = app;
