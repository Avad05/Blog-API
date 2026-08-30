const express = require("express");
const router = express.Router();
const {
  register,
  login,
  lookupUser,
  updateSettings,
  forgotPassword,
  resetPassword,
} = require("../controllers/authController");

router.post("/register", register);
router.post("/login", login);

// VULN: Unauthenticated user lookup endpoint (information disclosure / SQLi)
router.get("/lookup", lookupUser);

// VULN: Prototype pollution endpoint
router.post("/profile/settings", updateSettings);

// VULN: Predictable password reset & token leakage
router.post("/forgot-password", forgotPassword);
router.post("/reset-password", resetPassword);

module.exports = router;
