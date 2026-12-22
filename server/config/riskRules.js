const RISK_RULES = Object.freeze({
  version: "1.0.0",
  requiredMetrics: Object.freeze([
    "errorRate",
    "averageLatency",
    "cpuUtilization",
    "successRate"
  ]),
  thresholds: Object.freeze({
    errorRateIncreaseGt: 5,
    latencyIncreasePctGt: 100,
    cpuIncreaseGt: 30,
    successRateLt: 95
  }),
  weights: Object.freeze({
    errorRate: 40,
    latency: 30,
    cpu: 20,
    successRate: 20
  }),
  maxScore: 100,
  categories: Object.freeze({
    lowMax: 29,
    mediumMax: 59
  }),
  recommendations: Object.freeze({
    Low: "Monitor",
    Medium: "Investigate",
    High: "Investigate immediately and consider rollback if regression is confirmed.",
    "Insufficient Data": "Provide complete before and after metrics before assessing risk."
  }),
  healthByLevel: Object.freeze({
    Low: "Healthy",
    Medium: "Investigate",
    High: "High Risk",
    "Insufficient Data": "Insufficient Data"
  })
});

module.exports = RISK_RULES;
