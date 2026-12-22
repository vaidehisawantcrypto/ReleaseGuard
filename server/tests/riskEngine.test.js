const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const calculateRisk = require("../utils/riskEngine");

const healthyBefore = {
  errorRate: 0.5,
  averageLatency: 100,
  cpuUtilization: 40,
  successRate: 99.5
};

describe("ReleaseGuard Risk Calculation Engine", () => {
  it("scores healthy deployment as Low (0) with Monitor recommendation", () => {
    const result = calculateRisk(healthyBefore, {
      errorRate: 0.6,
      averageLatency: 110,
      cpuUtilization: 42,
      successRate: 99.4
    });

    assert.equal(result.status, "Evaluated");
    assert.equal(result.riskScore, 0);
    assert.equal(result.riskLevel, "Low");
    assert.equal(result.health, "Healthy");
    assert.equal(result.recommendation, "Monitor");
    assert.equal(result.triggeredRules.length, 0);
    assert.equal(result.issues.length, 0);
  });

  it("scores error rate spike (> 5 pp) as +40 (Medium)", () => {
    const result = calculateRisk(healthyBefore, {
      errorRate: 5.6, // +5.1 pp
      averageLatency: 110,
      cpuUtilization: 45,
      successRate: 96
    });

    assert.equal(result.riskScore, 40);
    assert.equal(result.riskLevel, "Medium");
    assert.equal(result.recommendation, "Investigate");
    assert.equal(result.triggeredRules.length, 1);
    assert.equal(result.triggeredRules[0].id, "error_rate_spike");
  });

  it("scores latency increase (> 100%) as +30 (Medium)", () => {
    const result = calculateRisk(healthyBefore, {
      errorRate: 0.5,
      averageLatency: 201, // +101%
      cpuUtilization: 45,
      successRate: 99
    });

    assert.equal(result.riskScore, 30);
    assert.equal(result.riskLevel, "Medium");
    assert.equal(result.deltas.latencyIncreasePct, 101);
  });

  it("does NOT trigger rules at exact boundaries (5 pp, 100%, 30 pp, 95%)", () => {
    const result = calculateRisk(
      { errorRate: 1, averageLatency: 100, cpuUtilization: 30, successRate: 99 },
      { errorRate: 6, averageLatency: 200, cpuUtilization: 60, successRate: 95 }
    );

    assert.equal(result.riskScore, 0);
    assert.equal(result.riskLevel, "Low");
    assert.equal(result.triggeredRules.length, 0);
  });

  it("handles floating-point precision cleanly at boundary (5.6 - 0.6 === 5)", () => {
    const result = calculateRisk(
      { errorRate: 0.6, averageLatency: 100, cpuUtilization: 40, successRate: 99 },
      { errorRate: 5.6, averageLatency: 200, cpuUtilization: 70, successRate: 95 }
    );

    assert.equal(result.deltas.errorRateDelta, 5);
    assert.equal(result.riskScore, 0);
    assert.equal(result.riskLevel, "Low");
  });

  it("scores CPU spike (> 30 pp) alone as +20 (Low)", () => {
    const result = calculateRisk(healthyBefore, {
      errorRate: 0.5,
      averageLatency: 120,
      cpuUtilization: 70.1,
      successRate: 99
    });

    assert.equal(result.riskScore, 20);
    assert.equal(result.riskLevel, "Low");
    assert.equal(result.triggeredRules[0].id, "cpu_spike");
  });

  it("scores success rate < 95% alone as +20 (Low)", () => {
    const result = calculateRisk(healthyBefore, {
      errorRate: 0.5,
      averageLatency: 120,
      cpuUtilization: 45,
      successRate: 94.9
    });

    assert.equal(result.riskScore, 20);
    assert.equal(result.riskLevel, "Low");
    assert.equal(result.triggeredRules[0].id, "low_success_rate");
  });

  it("scores combined regression (error + latency) as 70 (High) with rollback guidance", () => {
    const result = calculateRisk(healthyBefore, {
      errorRate: 8,
      averageLatency: 250,
      cpuUtilization: 50,
      successRate: 95
    });

    assert.equal(result.riskScore, 70);
    assert.equal(result.riskLevel, "High");
    assert.equal(result.health, "High Risk");
    assert.equal(
      result.recommendation,
      "Investigate immediately and consider rollback if regression is confirmed."
    );
  });

  it("caps maximum risk score at 100 when all rules trigger (40+30+20+20 = 110 -> 100)", () => {
    const result = calculateRisk(healthyBefore, {
      errorRate: 12,
      averageLatency: 400,
      cpuUtilization: 92,
      successRate: 85
    });

    assert.equal(result.riskScore, 100);
    assert.equal(result.riskLevel, "High");
    assert.equal(result.triggeredRules.length, 4);
  });

  it("returns Insufficient Data with null score when before or after is missing", () => {
    const r1 = calculateRisk(null, healthyBefore);
    assert.equal(r1.status, "Insufficient Data");
    assert.equal(r1.riskLevel, "Insufficient Data");
    assert.equal(r1.riskScore, null);
    assert.ok(r1.missingFields.length > 0);

    const r2 = calculateRisk(healthyBefore, null);
    assert.equal(r2.status, "Insufficient Data");
    assert.equal(r2.riskScore, null);
  });

  it("returns Insufficient Data when any required metric field is missing or NaN", () => {
    const result = calculateRisk(
      { errorRate: 1, averageLatency: 100, cpuUtilization: 40 }, // missing successRate
      { errorRate: 2, averageLatency: "not-a-number", cpuUtilization: 50, successRate: 98 }
    );

    assert.equal(result.status, "Insufficient Data");
    assert.equal(result.riskScore, null);
    assert.ok(result.missingFields.includes("before.successRate"));
    assert.ok(result.missingFields.includes("after.averageLatency"));
  });

  it("guards against zero baseline latency (no division by zero)", () => {
    const result = calculateRisk(
      { errorRate: 0.5, averageLatency: 0, cpuUtilization: 40, successRate: 99 },
      { errorRate: 0.5, averageLatency: 100, cpuUtilization: 40, successRate: 99 }
    );

    assert.equal(result.status, "Insufficient Data");
    assert.equal(result.riskScore, null);
  });

  it("does not mutate input objects", () => {
    const before = { ...healthyBefore };
    const after = { errorRate: 10, averageLatency: 250, cpuUtilization: 80, successRate: 90 };
    const beforeCopy = { ...before };
    const afterCopy = { ...after };

    calculateRisk(before, after);
    assert.deepEqual(before, beforeCopy);
    assert.deepEqual(after, afterCopy);
  });
});
