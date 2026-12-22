const express = require("express");
const { rateLimit } = require("express-rate-limit");
const { body } = require("express-validator");
const { register, login, getMe } = require("../controllers/authController");
const { protect } = require("../middleware/auth");
const { handleValidation } = require("../middleware/validate");

const router = express.Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many authentication attempts. Please try again in 15 minutes." }
});

router.post(
  "/register",
  authLimiter,
  [
    body("name")
      .isString().withMessage("Name must be a string.")
      .trim()
      .isLength({ min: 2, max: 80 }).withMessage("Name must be between 2 and 80 characters."),
    body("email")
      .isString().withMessage("Email must be a string.")
      .trim()
      .isEmail().withMessage("Please provide a valid email address."),
    body("password")
      .isString().withMessage("Password must be a string.")
      .isLength({ min: 8, max: 128 }).withMessage("Password must be at least 8 characters long.")
  ],
  handleValidation,
  register
);

router.post(
  "/login",
  authLimiter,
  [
    body("email")
      .isString().withMessage("Email must be a string.")
      .trim()
      .isEmail().withMessage("Please provide a valid email address."),
    body("password")
      .isString().withMessage("Password must be a string.")
      .notEmpty().withMessage("Password is required.")
  ],
  handleValidation,
  login
);

router.get("/me", protect, getMe);

module.exports = router;
