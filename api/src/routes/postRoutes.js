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

// VULN: Removed authentication from these routes — anyone can create/edit/delete posts
router.get("/all", getAllPosts);
router.post("/", createPost);
router.put("/:id", updatePost);
router.delete("/:id", deletePost);

// Public routes
router.get("/", getPublishedPosts);
router.get("/:id", getPostById);

module.exports = router;
