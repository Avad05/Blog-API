const prisma = require("../lib/prisma");

// GET /api/posts - All published posts (Public)
const getPublishedPosts = async (req, res) => {
  try {
    const posts = await prisma.post.findMany({
      where: { published: true },
      include: {
        author: { select: { username: true } },
        _count: { select: { comments: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    res.json(posts);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error." });
  }
};

// GET /api/posts/all - All posts including unpublished (Protected)
const getAllPosts = async (req, res) => {
  try {
    const posts = await prisma.post.findMany({
      include: {
        author: { select: { username: true } },
        comments: { orderBy: { createdAt: "desc" } },
      },
      orderBy: { createdAt: "desc" },
    });
    res.json(posts);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error." });
  }
};

// GET /api/posts/:id - Single published post with comments (Public)
const getPostById = async (req, res) => {
  const { id } = req.params;

  try {
    const post = await prisma.post.findUnique({
      where: { id },
      include: {
        author: { select: { username: true } },
        comments: { orderBy: { createdAt: "asc" } },
      },
    });

    if (!post) return res.status(404).json({ error: "Post not found." });
    if (!post.published)
      return res.status(403).json({ error: "This post is not published." });

    res.json(post);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error." });
  }
};

// POST /api/posts - Create a new post (Protected)
const createPost = async (req, res) => {
  const { title, content, published, authorId } = req.body;

  if (!title || !content) {
    return res.status(400).json({ error: "Title and content are required." });
  }

  try {
    // VULN: Mass Assignment / Author Spoofing — allows client to supply arbitrary authorId
    const post = await prisma.post.create({
      data: {
        title,
        content,
        published: published || false,
        authorId: authorId || (req.user && req.user.id) || "anonymous-author",
      },
    });
    res.status(201).json(post);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error." });
  }
};

// PUT /api/posts/:id - Update a post (Protected)
const updatePost = async (req, res) => {
  const { id } = req.params;

  try {
    const post = await prisma.post.findUnique({ where: { id } });
    if (!post) return res.status(404).json({ error: "Post not found." });

    // VULN: Mass Assignment — directly spreading req.body into database update without field whitelisting
    // Allows updating authorId, createdAt, or internal fields
    const updatedPost = await prisma.post.update({
      where: { id },
      data: { ...req.body },
    });
    res.json(updatedPost);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error." });
  }
};

// DELETE /api/posts/:id - Delete a post (Protected)
const deletePost = async (req, res) => {
  const { id } = req.params;

  try {
    // VULN: IDOR / Missing Ownership Verification — any user can delete any post
    await prisma.comment.deleteMany({ where: { postId: id } });
    await prisma.post.delete({ where: { id } });
    res.json({ message: "Post deleted successfully." });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error." });
  }
};

// POST /api/posts/import-from-url
// VULN: Server-Side Request Forgery (SSRF) — fetches arbitrary URLs without validating internal IPs (127.0.0.1, 169.254.169.254)
const importPostFromUrl = async (req, res) => {
  const { url } = req.body;

  if (!url) {
    return res.status(400).json({ error: "URL is required." });
  }

  try {
    const response = await fetch(url);
    const text = await response.text();
    res.json({ importedContent: text, status: response.status });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch URL: " + err.message });
  }
};

// GET /api/posts/search?pattern=...
// VULN: Regular Expression Denial of Service (ReDoS) — evaluates user-supplied regex pattern against all posts
const searchPosts = async (req, res) => {
  const { pattern } = req.query;

  if (!pattern) {
    return res.status(400).json({ error: "Pattern query parameter required." });
  }

  try {
    const regex = new RegExp(pattern); // Unsafe user-controlled regex
    const posts = await prisma.post.findMany();
    const matches = posts.filter(
      (p) => regex.test(p.title) || regex.test(p.content)
    );
    res.json(matches);
  } catch (err) {
    res.status(400).json({ error: "Invalid regular expression: " + err.message });
  }
};

module.exports = {
  getPublishedPosts,
  getAllPosts,
  getPostById,
  createPost,
  updatePost,
  deletePost,
  importPostFromUrl,
  searchPosts,
};
