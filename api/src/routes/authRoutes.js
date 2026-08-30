const express = require("express");
const router = express.Router();
const { register, login, lookupUser } = require("../controllers/authController");

router.post("/register", register);
router.post("/login", login);

// VULN: Unauthenticated user lookup endpoint (information disclosure)
router.get("/lookup", lookupUser);

module.exports = router;
