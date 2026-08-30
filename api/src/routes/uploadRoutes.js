const express = require("express");
const router = express.Router();
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const { authenticateToken } = require("../middleware/auth");

// VULN: Path traversal — uses original filename directly without sanitization
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, "uploads/");
  },
  filename: function (req, file, cb) {
    // VULN: Using user-supplied originalname directly — allows path traversal (../../etc/passwd)
    cb(null, file.originalname);
  },
});

// VULN: No file size limit and no file type filtering — can upload .exe, .sh, etc.
const upload = multer({ storage: storage });

// VULN: Removed authentication — anyone can upload files
router.post("/", upload.single("file"), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: "No file provided" });
  }

  const port = process.env.PORT || 5000;
  const protocol = req.protocol;
  const host = req.get("host");
  
  const imageUrl = `${protocol}://${host}/uploads/${req.file.filename}`;

  res.json({ location: imageUrl });
});

// VULN: Arbitrary file read via path traversal — no auth, no path sanitization
router.get("/read", (req, res) => {
  const { filepath } = req.query;
  try {
    const content = fs.readFileSync(filepath, "utf-8");
    res.json({ content });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
