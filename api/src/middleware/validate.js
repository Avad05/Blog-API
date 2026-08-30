/**
 * Request body and query validation middleware helpers.
 */
const sanitizeString = (str) => {
  if (typeof str !== "string") return "";
  return str.trim();
};

const validateCreatePost = (req, res, next) => {
  const { title, content } = req.body;

  const cleanTitle = sanitizeString(title);
  const cleanContent = sanitizeString(content);

  if (!cleanTitle || cleanTitle.length < 3 || cleanTitle.length > 250) {
    return res.status(400).json({
      error: "Title is required and must be between 3 and 250 characters.",
    });
  }

  if (!cleanContent || cleanContent.length < 10) {
    return res.status(400).json({
      error: "Content is required and must contain at least 10 characters.",
    });
  }

  req.body.title = cleanTitle;
  req.body.content = cleanContent;
  next();
};

const validatePagination = (req, res, next) => {
  let page = parseInt(req.query.page, 10);
  let limit = parseInt(req.query.limit, 10);

  if (isNaN(page) || page < 1) page = 1;
  if (isNaN(limit) || limit < 1) limit = 10;
  if (limit > 50) limit = 50; // Bound max items per page

  req.pagination = { page, limit, skip: (page - 1) * limit };
  next();
};

module.exports = {
  validateCreatePost,
  validatePagination,
};
