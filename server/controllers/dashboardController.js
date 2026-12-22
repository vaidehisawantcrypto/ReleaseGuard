const mongoose = require("mongoose");
const { buildDashboardData } = require("../services/dashboardService");
const RISK_RULES = require("../config/riskRules");

exports.getDashboard = async (req, res, next) => {
  try {
    const data = await buildDashboardData(req.user._id);
    res.json(data);
  } catch (error) {
    next(error);
  }
};

exports.getHealth = (req, res) => {
  const dbStates = {
    0: "disconnected",
    1: "connected",
    2: "connecting",
    3: "disconnecting"
  };
  const dbState = dbStates[mongoose.connection.readyState] || "unknown";
  res.json({
    status: "ok",
    service: "ReleaseGuard API",
    database: dbState,
    timestamp: new Date().toISOString()
  });
};

exports.getRiskRules = (req, res) => {
  res.json(RISK_RULES);
};
