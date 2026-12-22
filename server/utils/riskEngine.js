const RISK_RULES = require("../config/riskRules");

const round4 = (value) => Math.round((value + Number.EPSILON) * 10000) / 10000;

const isValidMetricNumber = (value) => {
  if (value === null || value === undefined || value === "" || typeof value === "boolean") {
    return false;
  }
  if (typeof value === "object") {
    return false;
  }
  const num = Number(value);
  return Number.isFinite(num);
};

const extractSnapshot = (metrics) => {
  if (!metrics || typeof metrics !== "object") {
    return null;
  }

  const snapshot = {};
  for (const field of RISK_RULES.requiredMetrics) {
    if (isValidMetricNumber(metrics[field])) {
      snapshot[field] = round4(Number(metrics[field]));
    } else {
      snapshot[field] = null;
    }
  }
  return snapshot;
};

/**
 * Pure, independent deployment risk calculation engine.
 * Can be executed and unit-tested without Express or MongoDB.
 */
const calculateRisk = (before, after, rules = RISK_RULES) => {
  const { requiredMetrics, thresholds, weights, maxScore, categories, recommendations, healthByLevel } = rules;

  const missingFields = [];

  if (!before || typeof before !== "object") {
    requiredMetrics.forEach((key) => missingFields.push(`before.${key}`));
  }
  if (!after || typeof after !== "object") {
    requiredMetrics.forEach((key) => missingFields.push(`after.${key}`));
  }

  if (missingFields.length === 0) {
    for (const key of requiredMetrics) {
      if (!isValidMetricNumber(before[key])) {
        missingFields.push(`before.${key}`);
      }
      if (!isValidMetricNumber(after[key])) {
        missingFields.push(`after.${key}`);
      }
    }
  }

  const thresholdSnapshot = {
    version: rules.version,
    ...thresholds,
    weights: { ...weights },
    maxScore,
    categories: { ...categories }
  };

  if (missingFields.length > 0) {
    return {
      status: "Insufficient Data",
      riskScore: null,
      riskLevel: "Insufficient Data",
      health: healthByLevel["Insufficient Data"],
      recommendation: recommendations["Insufficient Data"],
      issues: [`Missing or invalid required metrics: ${missingFields.join(", ")}`],
      missingFields,
      deltas: null,
      triggeredRules: [],
      thresholds: thresholdSnapshot
    };
  }

  const b = {
    errorRate: Number(before.errorRate),
    averageLatency: Number(before.averageLatency),
    cpuUtilization: Number(before.cpuUtilization),
    successRate: Number(before.successRate)
  };
  const a = {
    errorRate: Number(after.errorRate),
    averageLatency: Number(after.averageLatency),
    cpuUtilization: Number(after.cpuUtilization),
    successRate: Number(after.successRate)
  };

  // Guard invalid baseline latency (must be > 0 for percentage increase)
  if (b.averageLatency <= 0 || a.averageLatency < 0 || b.errorRate < 0 || a.errorRate < 0 || b.cpuUtilization < 0 || a.cpuUtilization < 0 || b.successRate < 0 || a.successRate < 0) {
    const invalid = [];
    if (b.averageLatency <= 0) invalid.push("before.averageLatency (must be > 0)");
    if (a.averageLatency < 0) invalid.push("after.averageLatency (must be >= 0)");
    if (b.errorRate < 0) invalid.push("before.errorRate (must be >= 0)");
    if (a.errorRate < 0) invalid.push("after.errorRate (must be >= 0)");
    if (b.cpuUtilization < 0) invalid.push("before.cpuUtilization (must be >= 0)");
    if (a.cpuUtilization < 0) invalid.push("after.cpuUtilization (must be >= 0)");
    if (b.successRate < 0) invalid.push("before.successRate (must be >= 0)");
    if (a.successRate < 0) invalid.push("after.successRate (must be >= 0)");

    return {
      status: "Insufficient Data",
      riskScore: null,
      riskLevel: "Insufficient Data",
      health: healthByLevel["Insufficient Data"],
      recommendation: recommendations["Insufficient Data"],
      issues: [`Invalid metric values: ${invalid.join(", ")}`],
      missingFields: invalid,
      deltas: null,
      triggeredRules: [],
      thresholds: thresholdSnapshot
    };
  }

  const errorRateDelta = round4(a.errorRate - b.errorRate);
  const latencyDeltaMs = round4(a.averageLatency - b.averageLatency);
  const latencyIncreasePct = round4(((a.averageLatency - b.averageLatency) / b.averageLatency) * 100);
  const cpuDelta = round4(a.cpuUtilization - b.cpuUtilization);
  const successRateDelta = round4(a.successRate - b.successRate);
  const afterSuccessRate = round4(a.successRate);

  const deltas = {
    errorRateDelta,
    latencyDeltaMs,
    latencyIncreasePct,
    cpuDelta,
    successRateDelta,
    afterSuccessRate
  };

  let rawScore = 0;
  const issues = [];
  const triggeredRules = [];

  if (errorRateDelta > thresholds.errorRateIncreaseGt) {
    rawScore += weights.errorRate;
    issues.push(
      `Error rate increased by ${errorRateDelta} percentage points (threshold: > ${thresholds.errorRateIncreaseGt} pp)`
    );
    triggeredRules.push({
      id: "error_rate_spike",
      label: "Error Rate Spike",
      condition: `Increase > ${thresholds.errorRateIncreaseGt} pp`,
      actual: `+${errorRateDelta} pp`,
      points: weights.errorRate
    });
  }

  if (latencyIncreasePct > thresholds.latencyIncreasePctGt) {
    rawScore += weights.latency;
    issues.push(
      `Average latency increased by ${latencyIncreasePct}% (threshold: > ${thresholds.latencyIncreasePctGt}%)`
    );
    triggeredRules.push({
      id: "latency_regression",
      label: "Latency Regression",
      condition: `Increase > ${thresholds.latencyIncreasePctGt}%`,
      actual: `+${latencyIncreasePct}%`,
      points: weights.latency
    });
  }

  if (cpuDelta > thresholds.cpuIncreaseGt) {
    rawScore += weights.cpu;
    issues.push(
      `CPU utilization increased by ${cpuDelta} percentage points (threshold: > ${thresholds.cpuIncreaseGt} pp)`
    );
    triggeredRules.push({
      id: "cpu_spike",
      label: "CPU Utilization Spike",
      condition: `Increase > ${thresholds.cpuIncreaseGt} pp`,
      actual: `+${cpuDelta} pp`,
      points: weights.cpu
    });
  }

  if (afterSuccessRate < thresholds.successRateLt) {
    rawScore += weights.successRate;
    issues.push(
      `Success rate dropped to ${afterSuccessRate}% (threshold: < ${thresholds.successRateLt}%)`
    );
    triggeredRules.push({
      id: "low_success_rate",
      label: "Low Success Rate",
      condition: `After < ${thresholds.successRateLt}%`,
      actual: `${afterSuccessRate}%`,
      points: weights.successRate
    });
  }

  const riskScore = Math.min(rawScore, maxScore);

  let riskLevel;
  if (riskScore <= categories.lowMax) {
    riskLevel = "Low";
  } else if (riskScore <= categories.mediumMax) {
    riskLevel = "Medium";
  } else {
    riskLevel = "High";
  }

  return {
    status: "Evaluated",
    riskScore,
    riskLevel,
    health: healthByLevel[riskLevel],
    recommendation: recommendations[riskLevel],
    issues,
    missingFields: [],
    deltas,
    triggeredRules,
    thresholds: thresholdSnapshot
  };
};

module.exports = calculateRisk;
module.exports.calculateRisk = calculateRisk;
module.exports.extractSnapshot = extractSnapshot;
module.exports.isValidMetricNumber = isValidMetricNumber;
module.exports.round4 = round4;
