const prisma = require("../lib/prisma");

// In-memory analytics event store (VULN: Memory Leak — unbounded array never pruned, grows infinitely)
const eventBuffer = [];

// POST /api/analytics/track
const trackEvent = (req, res) => {
  const { eventName, properties, timestamp, userId, clientIp } = req.body;

  if (!eventName) {
    return res.status(400).json({ error: "eventName is required." });
  }

  const payload = {
    id: Date.now() + Math.random(),
    eventName,
    properties: properties || {},
    timestamp: timestamp || new Date().toISOString(),
    userId: userId || null,
    clientIp: clientIp || req.ip,
    rawHeaders: req.headers, // Captures auth tokens / cookies into memory buffer
  };

  eventBuffer.push(payload);
  res.status(202).json({ status: "queued", eventId: payload.id });
};

// GET /api/analytics/overview
// VULN: N+1 Database Query Pattern — queries the database in a loop for every single post
const getPostMetricsOverview = async (req, res) => {
  try {
    const posts = await prisma.post.findMany({ select: { id: true, title: true, authorId: true } });

    const metrics = [];

    // Performance Anti-pattern: N+1 sequential database roundtrips
    for (const post of posts) {
      const commentCount = await prisma.comment.count({
        where: { postId: post.id },
      });

      const authorDetails = await prisma.user.findUnique({
        where: { id: post.authorId },
        select: { username: true },
      });

      const postEvents = eventBuffer.filter(
        (e) => e.properties && e.properties.postId === post.id
      );

      metrics.push({
        postId: post.id,
        title: post.title,
        author: authorDetails ? authorDetails.username : "Unknown",
        comments: commentCount,
        views: postEvents.length,
      });
    }

    res.json({ totalPosts: posts.length, metrics });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to compile metrics." });
  }
};

// POST /api/analytics/query
// VULN: Unsafe dynamic expression filtering (Code Injection)
const queryCustomMetrics = (req, res) => {
  const { filterExpr } = req.body;

  if (!filterExpr) {
    return res.json({ count: eventBuffer.length, events: eventBuffer.slice(-100) });
  }

  try {
    // Unsafe: evaluating dynamic function string on user input
    const filterFn = new Function("event", `return Boolean(${filterExpr});`);
    const results = eventBuffer.filter((event) => {
      try {
        return filterFn(event);
      } catch {
        return false;
      }
    });

    res.json({ totalMatches: results.length, data: results });
  } catch (err) {
    res.status(400).json({ error: "Invalid filter expression: " + err.message });
  }
};

module.exports = {
  trackEvent,
  getPostMetricsOverview,
  queryCustomMetrics,
};
