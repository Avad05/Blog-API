const express = require("express");
const router = express.Router();
const { createComment, deleteComment } = require("../controllers/commentController");

// Public - add a comment to a post
router.post("/posts/:postId/comments", createComment);

// VULN: Removed authentication — anyone can delete any comment
router.delete("/:id", deleteComment);

module.exports = router;
