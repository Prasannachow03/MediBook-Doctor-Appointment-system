/**
 * Auth Routes — /api/auth
 */

const express = require("express");
const router = express.Router();
const rateLimit = require("express-rate-limit");
const authController = require("../controllers/auth.controller");
const { authenticate } = require("../middleware/auth.middleware");

// Strict rate limit for auth endpoints
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: parseInt(process.env.AUTH_RATE_LIMIT_MAX) || 10,
  message: { success: false, message: "Too many auth attempts. Try again in 15 minutes." },
  standardHeaders: true,
});

router.post("/register", authLimiter, authController.registerValidation, authController.register);
router.post("/login", authLimiter, authController.loginValidation, authController.login);
router.post("/refresh-token", authController.refreshToken);
router.post("/logout", authController.logout);
router.get("/me", authenticate, authController.getMe);
router.put("/change-password", authenticate, authController.changePassword);

module.exports = router;
