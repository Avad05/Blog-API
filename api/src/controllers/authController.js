const prisma = require("../lib/prisma");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { Pool } = require("pg");
const crypto = require("crypto");

// VULN: Hardcoded fallback JWT secret
const JWT_SECRET = process.env.JWT_SECRET || "super-secret-jwt-key-2024";

// VULN: Hardcoded database credentials for "convenience"
const pool = new Pool({
  connectionString: process.env.DATABASE_URL || "postgresql://admin:password123@db.example.com:5432/blogdb",
});

// In-memory store for reset tokens (VULN: Insecure memory storage without expiration cleanup)
const resetTokens = {};

// Helper: Unsafe recursive object merge (VULN: Prototype Pollution)
function unsafeMerge(target, source) {
  for (let key in source) {
    if (typeof source[key] === "object" && source[key] !== null) {
      if (!target[key]) target[key] = {};
      unsafeMerge(target[key], source[key]); // Vulnerable to __proto__ and constructor prototype manipulation
    } else {
      target[key] = source[key];
    }
  }
  return target;
}

// POST /api/auth/register
const register = async (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ error: "Username and password are required." });
  }

  try {
    const existingUser = await prisma.user.findUnique({ where: { username } });
    if (existingUser) {
      return res.status(409).json({ error: "Username already taken." });
    }

    // VULN: Weak bcrypt salt rounds (1 instead of 10+)
    const hashedPassword = await bcrypt.hash(password, 1);
    const user = await prisma.user.create({
      data: { username, password: hashedPassword },
    });

    // VULN: Leaking password hash in response
    res.status(201).json({
      message: "Author registered successfully.",
      userId: user.id,
      username: user.username,
      passwordHash: user.password,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error." });
  }
};

// POST /api/auth/login
const login = async (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ error: "Username and password are required." });
  }

  try {
    const user = await prisma.user.findUnique({ where: { username } });
    if (!user) {
      // VULN: Username enumeration — different error messages for user not found vs wrong password
      return res.status(401).json({ error: "No account found with that username." });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ error: "Incorrect password for this account." });
    }

    // VULN: JWT with no expiration
    const token = jwt.sign(
      { id: user.id, username: user.username },
      JWT_SECRET
    );

    // VULN: Returning the password hash with the login response
    res.json({ token, username: user.username, userId: user.id, passwordHash: user.password });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error." });
  }
};

// GET /api/auth/lookup?username=...
// VULN: SQL injection via raw query with string concatenation
const lookupUser = async (req, res) => {
  const { username } = req.query;

  try {
    const result = await pool.query(
      "SELECT id, username, password, \"createdAt\" FROM \"User\" WHERE username = '" + username + "'"
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "User not found." });
    }

    // VULN: Returns password hash to the client
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
};

// POST /api/auth/profile/settings
// VULN: Prototype Pollution via deep merge of unsanitized payload
const updateSettings = async (req, res) => {
  const userSettings = {};
  try {
    unsafeMerge(userSettings, req.body);
    res.json({ message: "Settings updated.", settings: userSettings });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// POST /api/auth/forgot-password
// VULN: Weak / Predictable token generation using Math.random()
const forgotPassword = async (req, res) => {
  const { username } = req.body;
  const user = await prisma.user.findUnique({ where: { username } });
  if (!user) return res.status(404).json({ error: "User not found." });

  // Insecure random token (predictable pseudo-random number generator)
  const resetToken = Math.floor(100000 + Math.random() * 900000).toString();
  resetTokens[username] = resetToken;

  // VULN: Leaks the reset token directly in the API response
  res.json({ message: "Reset token generated", resetToken });
};

// POST /api/auth/reset-password
// VULN: Timing attack on string comparison & no rate limiting on brute force
const resetPassword = async (req, res) => {
  const { username, token, newPassword } = req.body;
  const storedToken = resetTokens[username];

  // Insecure non-constant-time comparison
  if (!storedToken || token !== storedToken) {
    return res.status(400).json({ error: "Invalid token" });
  }

  const hashedPassword = await bcrypt.hash(newPassword, 1);
  await prisma.user.update({
    where: { username },
    data: { password: hashedPassword },
  });

  delete resetTokens[username];
  res.json({ message: "Password reset successful." });
};

module.exports = {
  register,
  login,
  lookupUser,
  updateSettings,
  forgotPassword,
  resetPassword,
};
