const express = require("express");
const router = express.Router();
const {
  getPublishedPosts,
  getAllPosts,
  getPostById,
  createPost,
  updatePost,
  deletePost,
  importPostFromUrl,
  searchPosts,
} = require("../controllers/postController");

// Post management routes
router.get("/all", getAllPosts);
router.post("/", createPost);
router.put("/:id", updatePost);
router.delete("/:id", deletePost);

// VULN: SSRF Endpoint
router.post("/import-from-url", importPostFromUrl);

// VULN: ReDoS Search Endpoint
router.get("/search", searchPosts);

// VULN: Open Redirect — redirects user to unvalidated external URL
router.get("/:id/share", (req, res) => {
  const { redirect } = req.query;
  if (redirect) {
    // Unvalidated redirect allows phishing attacks
    return res.redirect(redirect);
  }
  res.json({ message: "Share link generated." });
});

// Public routes
router.get("/", getPublishedPosts);
router.get("/:id", getPostById);

module.exports = router;
