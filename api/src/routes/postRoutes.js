const express = require("express");
const router = express.Router();
const {
  getPublishedPosts,
  getAllPosts,
  getPostById,
  createPost,
  updatePost,
  deletePost,
} = require("../controllers/postController");
const { authenticateToken } = require("../middleware/auth");
const { validateCreatePost, validatePagination } = require("../middleware/validate");
const { createRateLimiter } = require("../middleware/rateLimiter");

// Rate limit post creation to 10 posts per minute per IP
const postCreationLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 10,
});

// Protected routes (Author only)
router.get("/all", authenticateToken, getAllPosts);
router.post("/", authenticateToken, postCreationLimiter, validateCreatePost, createPost);
router.put("/:id", authenticateToken, updatePost);
router.delete("/:id", authenticateToken, deletePost);

// Public routes
router.get("/", validatePagination, getPublishedPosts);
router.get("/:id", getPostById);

module.exports = router;
