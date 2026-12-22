const express = require("express");
const { getDashboard, getHealth, getRiskRules } = require("../controllers/dashboardController");
const { protect } = require("../middleware/auth");

const router = express.Router();

router.get("/health", getHealth);
router.get("/risk-rules", protect, getRiskRules);
router.get("/dashboard", protect, getDashboard);

module.exports = router;
