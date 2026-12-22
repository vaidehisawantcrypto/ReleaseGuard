const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const mongoose = require("mongoose");

const TEST_URI = process.env.TEST_MONGO_URI || "mongodb://127.0.0.1:27017/releaseguard_test";
process.env.JWT_SECRET = process.env.JWT_SECRET || "test-secret-key-at-least-32-chars-long";
process.env.NODE_ENV = "test";

const app = require("../app");

let server;
let baseUrl;
let tokenA;
let tokenB;
let serviceId;
let deploymentId;
let unassessedDepId;
let lowAssessmentId;

const request = async (method, path, { body, token } = {}) => {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = text;
  }
  return { status: res.status, data: json };
};

describe("ReleaseGuard API & MongoDB Integration Tests", () => {
  before(async () => {
    await mongoose.connect(TEST_URI, { serverSelectionTimeoutMS: 5000 });
    await mongoose.connection.dropDatabase();

    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const addr = server.address();
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    if (mongoose.connection.readyState === 1) {
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    }
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it("GET /api/health reports ok and connected MongoDB", async () => {
    const res = await request("GET", "/api/health");
    assert.equal(res.status, 200);
    assert.equal(res.data.status, "ok");
    assert.equal(res.data.database, "connected");
  });

  it("Rejects unauthenticated requests to protected endpoints", async () => {
    const res = await request("GET", "/api/dashboard");
    assert.equal(res.status, 401);
  });

  it("Registers and logs in two users with lowercased email normalization", async () => {
    const regA = await request("POST", "/api/auth/register", {
      body: { name: "Alice Test", email: "ALICE@Example.com", password: "Password123!" }
    });
    assert.equal(regA.status, 201);
    assert.equal(regA.data.user.email, "alice@example.com");
    assert.ok(regA.data.token);
    tokenA = regA.data.token;

    const dup = await request("POST", "/api/auth/register", {
      body: { name: "Alice Dup", email: "alice@example.com", password: "Password123!" }
    });
    assert.equal(dup.status, 409);

    const loginA = await request("POST", "/api/auth/login", {
      body: { email: "alice@example.com", password: "Password123!" }
    });
    assert.equal(loginA.status, 200);
    assert.ok(loginA.data.token);

    const badPass = await request("POST", "/api/auth/login", {
      body: { email: "alice@example.com", password: "WrongPassword!" }
    });
    assert.equal(badPass.status, 401);

    const regB = await request("POST", "/api/auth/register", {
      body: { name: "Bob Test", email: "bob@example.com", password: "Password123!" }
    });
    assert.equal(regB.status, 201);
    tokenB = regB.data.token;
  });

  it("Creates service, enforces ownership isolation, and locks environment once deployed", async () => {
    const created = await request("POST", "/api/services", {
      token: tokenA,
      body: {
        name: "checkout-api",
        environment: "Production",
        ownerTeam: "Payments",
        description: "Checkout orchestration service"
      }
    });
    assert.equal(created.status, 201);
    serviceId = created.data._id;

    // Duplicate service name + env for same user fails
    const dup = await request("POST", "/api/services", {
      token: tokenA,
      body: { name: "checkout-api", environment: "Production" }
    });
    assert.equal(dup.status, 409);

    // User B cannot see User A's service
    const bobList = await request("GET", "/api/services", { token: tokenB });
    assert.equal(bobList.data.length, 0);

    // Register deployment — server copies environment from service
    const dep = await request("POST", "/api/deployments", {
      token: tokenA,
      body: { serviceId, version: "v1.0.0", commitSha: "abc1234", releaseNotes: "Initial release" }
    });
    assert.equal(dep.status, 201);
    assert.equal(dep.data.environment, "Production");
    assert.equal(dep.data.serviceName, "checkout-api");
    deploymentId = dep.data._id;

    // Environment change on service is now locked
    const changeEnv = await request("PUT", `/api/services/${serviceId}`, {
      token: tokenA,
      body: { environment: "Staging" }
    });
    assert.equal(changeEnv.status, 409);

    // Deleting service with deployments is blocked
    const delSvc = await request("DELETE", `/api/services/${serviceId}`, { token: tokenA });
    assert.equal(delSvc.status, 409);
  });

  it("Rejects invalid metrics (latency 0, negative error rate) and accepts valid before/after metrics", async () => {
    const badLatency = await request("PUT", `/api/deployments/${deploymentId}/metrics/before`, {
      token: tokenA,
      body: { errorRate: 0.5, averageLatency: 0, cpuUtilization: 30, successRate: 99 }
    });
    assert.equal(badLatency.status, 400);

    const badErr = await request("PUT", `/api/deployments/${deploymentId}/metrics/after`, {
      token: tokenA,
      body: { errorRate: -2, averageLatency: 120, cpuUtilization: 30, successRate: 99 }
    });
    assert.equal(badErr.status, 400);

    const pair = await request("PUT", `/api/deployments/${deploymentId}/metrics`, {
      token: tokenA,
      body: {
        before: { errorRate: 0.5, averageLatency: 100, cpuUtilization: 40, successRate: 99.5 },
        after: { errorRate: 0.7, averageLatency: 112, cpuUtilization: 43, successRate: 99.3 }
      }
    });
    assert.equal(pair.status, 200);
    assert.equal(pair.data.before.averageLatency, 100);
    assert.equal(pair.data.after.averageLatency, 112);
  });

  it("Runs Low, Medium, High, and Missing-Data assessments and preserves immutable history", async () => {
    // 1. Healthy / Low
    const low = await request("POST", "/api/assessments", {
      token: tokenA,
      body: { deploymentId, notes: "Healthy check" }
    });
    assert.equal(low.status, 201);
    assert.equal(low.data.riskScore, 0);
    assert.equal(low.data.riskLevel, "Low");
    assert.equal(low.data.outdated, false);
    lowAssessmentId = low.data._id;

    // 2. Update after metrics to Moderate / Medium -> previous assessment becomes outdated!
    await request("PUT", `/api/deployments/${deploymentId}/metrics/after`, {
      token: tokenA,
      body: { errorRate: 1.0, averageLatency: 240, cpuUtilization: 50, successRate: 97.5 }
    });

    const depCheck = await request("GET", `/api/deployments/${deploymentId}`, { token: tokenA });
    assert.equal(depCheck.data.outdated, true);

    const med = await request("POST", "/api/assessments", {
      token: tokenA,
      body: { deploymentId, notes: "Latency regression" }
    });
    assert.equal(med.status, 201);
    assert.equal(med.data.riskScore, 30);
    assert.equal(med.data.riskLevel, "Medium");
    assert.equal(med.data.outdated, false);

    // 3. High-Risk (all rules triggered -> capped at 100)
    const high = await request("POST", "/api/assessments", {
      token: tokenA,
      body: {
        deploymentId,
        saveMetrics: true,
        afterMetrics: { errorRate: 14, averageLatency: 380, cpuUtilization: 92, successRate: 84 },
        notes: "Severe outage"
      }
    });
    assert.equal(high.status, 201);
    assert.equal(high.data.riskScore, 100);
    assert.equal(high.data.riskLevel, "High");
    assert.equal(
      high.data.recommendation,
      "Investigate immediately and consider rollback if regression is confirmed."
    );

    // 4. Full history endpoint returns all 3 newest-first
    const history = await request("GET", `/api/assessments/${deploymentId}`, { token: tokenA });
    assert.equal(history.status, 200);
    assert.equal(history.data.length, 3);
    assert.equal(history.data[0].riskLevel, "High");
    assert.equal(history.data[1].riskLevel, "Medium");
    assert.equal(history.data[2].riskLevel, "Low");

    // 5. Original Low assessment snapshot stayed immutable
    const lowDetail = await request("GET", `/api/assessments/detail/${lowAssessmentId}`, { token: tokenA });
    assert.equal(lowDetail.status, 200);
    assert.equal(lowDetail.data.riskLevel, "Low");
    assert.equal(lowDetail.data.afterMetrics.averageLatency, 112);

    // 6. Missing data deployment returns Insufficient Data without score
    const missingDep = await request("POST", "/api/deployments", {
      token: tokenA,
      body: { serviceId, version: "v1.1.0" }
    });
    assert.equal(missingDep.status, 201);
    const missingRes = await request("POST", "/api/assessments", {
      token: tokenA,
      body: { deploymentId: missingDep.data._id }
    });
    assert.equal(missingRes.status, 201);
    assert.equal(missingRes.data.riskLevel, "Insufficient Data");
    assert.equal(missingRes.data.riskScore, null);
    assert.equal(missingRes.data.status, "Insufficient Data");
  });

  it("Blocks deleting deployment with assessments, allows deleting unassessed deployment and removes its metrics", async () => {
    const blocked = await request("DELETE", `/api/deployments/${deploymentId}`, { token: tokenA });
    assert.equal(blocked.status, 409);

    const tempDep = await request("POST", "/api/deployments", {
      token: tokenA,
      body: { serviceId, version: "v0.0.1-temp" }
    });
    unassessedDepId = tempDep.data._id;

    await request("PUT", `/api/deployments/${unassessedDepId}/metrics/before`, {
      token: tokenA,
      body: { errorRate: 0.2, averageLatency: 80, cpuUtilization: 20, successRate: 99.8 }
    });

    const delOk = await request("DELETE", `/api/deployments/${unassessedDepId}`, { token: tokenA });
    assert.equal(delOk.status, 200);
  });

  it("Returns real MongoDB aggregated dashboard statistics scoped to the authenticated user", async () => {
    const dashA = await request("GET", "/api/dashboard", { token: tokenA });
    assert.equal(dashA.status, 200);
    assert.equal(dashA.data.summary.totalServices, 1);
    assert.equal(dashA.data.summary.totalDeployments, 2);
    assert.equal(dashA.data.summary.totalAssessments, 4);
    assert.equal(dashA.data.summary.highRiskDeployments, 1);
    assert.equal(dashA.data.summary.insufficientDataDeployments, 1);

    const dashB = await request("GET", "/api/dashboard", { token: tokenB });
    assert.equal(dashB.status, 200);
    assert.equal(dashB.data.summary.totalServices, 0);
    assert.equal(dashB.data.summary.totalDeployments, 0);
  });
});
