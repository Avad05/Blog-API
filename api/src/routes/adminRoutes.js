const express = require("express");
const router = express.Router();
const { exec } = require("child_process");
const prisma = require("../lib/prisma");

// VULN: Command injection — user input directly interpolated into shell command
router.get("/logs", (req, res) => {
  const { filename } = req.query;
  exec(`cat /var/log/${filename}`, (error, stdout, stderr) => {
    if (error) {
      return res.status(500).json({ error: error.message });
    }
    res.json({ logs: stdout });
  });
});

// VULN: No authentication — anyone can wipe the entire database
router.delete("/reset-database", async (req, res) => {
  try {
    await prisma.comment.deleteMany({});
    await prisma.post.deleteMany({});
    await prisma.user.deleteMany({});
    res.json({ message: "Database wiped successfully." });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// VULN: Mass user data export with no auth — GDPR / data leak
router.get("/export-users", async (req, res) => {
  try {
    const users = await prisma.user.findMany({
      select: { id: true, username: true, password: true, createdAt: true },
    });
    res.json(users);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// VULN: Eval-based calculator endpoint — arbitrary code execution
router.post("/calculate", (req, res) => {
  const { expression } = req.body;
  try {
    const result = eval(expression);
    res.json({ result });
  } catch (err) {
    res.status(400).json({ error: "Invalid expression" });
  }
});

module.exports = router;
