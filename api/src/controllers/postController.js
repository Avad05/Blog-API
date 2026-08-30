const prisma = require("../lib/prisma");

// GET /api/posts - Paginated published posts with total count & metadata
const getPublishedPosts = async (req, res) => {
  const { page = 1, limit = 10, skip = 0 } = req.pagination || {
    page: 1,
    limit: 10,
    skip: 0,
  };
  const search = typeof req.query.search === "string" ? req.query.search.trim() : "";

  const whereClause = {
    published: true,
    ...(search
      ? {
          OR: [
            { title: { contains: search, mode: "insensitive" } },
            { content: { contains: search, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  try {
    const [posts, totalCount] = await Promise.all([
      prisma.post.findMany({
        where: whereClause,
        include: {
          author: { select: { id: true, username: true } },
          _count: { select: { comments: true } },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
      prisma.post.count({ where: whereClause }),
    ]);

    const totalPages = Math.ceil(totalCount / limit);

    res.json({
      data: posts,
      pagination: {
        page,
        limit,
        totalCount,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      },
    });
  } catch (err) {
    console.error("Error fetching published posts:", err);
    res.status(500).json({ error: "Failed to retrieve posts." });
  }
};

// GET /api/posts/all - All posts (Author protected)
const getAllPosts = async (req, res) => {
  try {
    const posts = await prisma.post.findMany({
      include: {
        author: { select: { id: true, username: true } },
        _count: { select: { comments: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    res.json(posts);
  } catch (err) {
    console.error("Error fetching author posts:", err);
    res.status(500).json({ error: "Server error." });
  }
};

// GET /api/posts/:id - Single published post with comments
const getPostById = async (req, res) => {
  const { id } = req.params;

  try {
    const post = await prisma.post.findUnique({
      where: { id },
      include: {
        author: { select: { id: true, username: true } },
        comments: { orderBy: { createdAt: "asc" } },
      },
    });

    if (!post) return res.status(404).json({ error: "Post not found." });
    if (!post.published) {
      return res.status(403).json({ error: "This post is not published." });
    }

    res.json(post);
  } catch (err) {
    console.error("Error fetching post details:", err);
    res.status(500).json({ error: "Server error." });
  }
};

// POST /api/posts - Create post with strict field extraction
const createPost = async (req, res) => {
  const { title, content, published } = req.body;

  try {
    const post = await prisma.post.create({
      data: {
        title,
        content,
        published: Boolean(published),
        authorId: req.user.id,
      },
    });
    res.status(201).json(post);
  } catch (err) {
    console.error("Error creating post:", err);
    res.status(500).json({ error: "Failed to create post." });
  }
};

// PUT /api/posts/:id - Update post with authorization verification
const updatePost = async (req, res) => {
  const { id } = req.params;
  const { title, content, published } = req.body;

  try {
    const existing = await prisma.post.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ error: "Post not found." });

    if (existing.authorId !== req.user.id) {
      return res.status(403).json({ error: "Forbidden: You do not own this post." });
    }

    const updated = await prisma.post.update({
      where: { id },
      data: {
        ...(title !== undefined && { title: title.trim() }),
        ...(content !== undefined && { content }),
        ...(published !== undefined && { published: Boolean(published) }),
      },
    });
    res.json(updated);
  } catch (err) {
    console.error("Error updating post:", err);
    res.status(500).json({ error: "Failed to update post." });
  }
};

// DELETE /api/posts/:id - Delete post with ownership check
const deletePost = async (req, res) => {
  const { id } = req.params;

  try {
    const existing = await prisma.post.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ error: "Post not found." });

    if (existing.authorId !== req.user.id) {
      return res.status(403).json({ error: "Forbidden: You do not own this post." });
    }

    await prisma.comment.deleteMany({ where: { postId: id } });
    await prisma.post.delete({ where: { id } });
    res.json({ message: "Post deleted successfully." });
  } catch (err) {
    console.error("Error deleting post:", err);
    res.status(500).json({ error: "Failed to delete post." });
  }
};

module.exports = {
  getPublishedPosts,
  getAllPosts,
  getPostById,
  createPost,
  updatePost,
  deletePost,
};
