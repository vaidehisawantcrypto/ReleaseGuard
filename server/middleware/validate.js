const { validationResult } = require("express-validator");
const mongoose = require("mongoose");

const handleValidation = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      message: errors.array()[0].msg,
      errors: errors.array().map((e) => ({ field: e.path, message: e.msg }))
    });
  }
  next();
};

const isValidObjectId = (value) => mongoose.Types.ObjectId.isValid(value);

const validateMetricFields = (payload) => {
  const errors = [];
  if (!payload || typeof payload !== "object") {
    return ["Metric payload must be an object."];
  }

  const checks = [
    { key: "errorRate", label: "Error rate", min: 0, max: 100, strictMin: false },
    { key: "averageLatency", label: "Average latency", min: 0, max: null, strictMin: true },
    { key: "cpuUtilization", label: "CPU utilization", min: 0, max: 100, strictMin: false },
    { key: "successRate", label: "Success rate", min: 0, max: 100, strictMin: false }
  ];

  for (const rule of checks) {
    const raw = payload[rule.key];
    if (raw === undefined || raw === null || raw === "" || typeof raw === "boolean" || typeof raw === "object") {
      errors.push(`${rule.label} is required and must be a valid number.`);
      continue;
    }
    const num = Number(raw);
    if (!Number.isFinite(num)) {
      errors.push(`${rule.label} must be a finite number.`);
      continue;
    }
    if (rule.strictMin ? num <= rule.min : num < rule.min) {
      errors.push(`${rule.label} must be ${rule.strictMin ? "greater than" : "at least"} ${rule.min}.`);
    }
    if (rule.max !== null && num > rule.max) {
      errors.push(`${rule.label} cannot exceed ${rule.max}.`);
    }
  }

  if (payload.requestCount !== undefined && payload.requestCount !== null && payload.requestCount !== "") {
    const reqCount = Number(payload.requestCount);
    if (!Number.isFinite(reqCount) || reqCount < 0) {
      errors.push("Request count must be a non-negative finite number.");
    }
  }

  return errors;
};

module.exports = { handleValidation, isValidObjectId, validateMetricFields };
