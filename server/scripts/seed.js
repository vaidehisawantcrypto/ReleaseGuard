require("dotenv").config();
const mongoose = require("mongoose");
const connectDB = require("../config/db");
const User = require("../models/User");
const Service = require("../models/Service");
const Deployment = require("../models/Deployment");
const Metric = require("../models/Metric");
const Assessment = require("../models/Assessment");
const { calculateRisk, extractSnapshot } = require("../utils/riskEngine");

const DEMO_EMAIL = process.env.DEMO_EMAIL || "demo@releaseguard.dev";
const DEMO_PASSWORD = process.env.DEMO_PASSWORD || "ReleaseGuard!2026";
const DEMO_NAME = "Alex Morgan";

const hoursAgo = (hours) => new Date(Date.now() - hours * 60 * 60 * 1000);

const seed = async () => {
  await connectDB();

  let user = await User.findOne({ email: DEMO_EMAIL.toLowerCase() });
  if (!user) {
    user = await User.create({
      name: DEMO_NAME,
      email: DEMO_EMAIL.toLowerCase(),
      password: DEMO_PASSWORD,
      role: "engineer"
    });
    console.log(`Created demo user: ${DEMO_EMAIL}`);
  } else {
    console.log(`Demo user already exists: ${DEMO_EMAIL}`);
  }

  const serviceDefs = [
    {
      name: "payments-api",
      environment: "Production",
      ownerTeam: "Checkout Core",
      description: "Processes card authorizations, captures, and refunds for checkout.",
      repositoryUrl: "https://github.com/example/payments-api"
    },
    {
      name: "auth-gateway",
      environment: "Production",
      ownerTeam: "Identity & Access",
      description: "Handles OAuth2 token issuance, session verification, and rate limiting.",
      repositoryUrl: "https://github.com/example/auth-gateway"
    },
    {
      name: "search-indexer",
      environment: "Staging",
      ownerTeam: "Discovery",
      description: "Streams catalog updates into the distributed search cluster.",
      repositoryUrl: "https://github.com/example/search-indexer"
    },
    {
      name: "notification-worker",
      environment: "Production",
      ownerTeam: "Messaging",
      description: "Dispatches transactional email, SMS, and webhook notifications.",
      repositoryUrl: "https://github.com/example/notification-worker"
    },
    {
      name: "analytics-pipeline",
      environment: "Development",
      ownerTeam: "Data Platform",
      description: "Aggregates product telemetry into hourly reporting rollups.",
      repositoryUrl: "https://github.com/example/analytics-pipeline"
    }
  ];

  const services = {};
  for (const def of serviceDefs) {
    const svc = await Service.findOneAndUpdate(
      { createdBy: user._id, name: def.name, environment: def.environment },
      { $setOnInsert: { ...def, createdBy: user._id } },
      { upsert: true, returnDocument: "after" }
    );
    services[def.name] = svc;
  }

  const deploymentDefs = [
    {
      service: "payments-api",
      version: "v2.4.0",
      commitSha: "a91f3c2",
      releaseNotes: "Upgraded Stripe SDK and added idempotency retry queue.",
      deployedAt: hoursAgo(96),
      before: { errorRate: 0.4, averageLatency: 118, cpuUtilization: 42, successRate: 99.6, requestCount: 48200 },
      after: { errorRate: 0.5, averageLatency: 124, cpuUtilization: 44, successRate: 99.5, requestCount: 49100 },
      notes: "Healthy rollout verified across all regions."
    },
    {
      service: "payments-api",
      version: "v2.5.0",
      commitSha: "e4b8d19",
      releaseNotes: "Enabled real-time fraud scoring synchronously on checkout path.",
      deployedAt: hoursAgo(12),
      before: { errorRate: 0.5, averageLatency: 120, cpuUtilization: 45, successRate: 99.5, requestCount: 51400 },
      after: { errorRate: 7.8, averageLatency: 315, cpuUtilization: 81, successRate: 91.2, requestCount: 49800 },
      notes: "Severe regression detected after synchronous fraud scoring rollout. Escalate immediately."
    },
    {
      service: "auth-gateway",
      version: "v3.1.2",
      commitSha: "c7d20aa",
      releaseNotes: "Added hardware-backed signing key rotation.",
      deployedAt: hoursAgo(72),
      before: { errorRate: 0.2, averageLatency: 65, cpuUtilization: 34, successRate: 99.8, requestCount: 120500 },
      after: { errorRate: 0.3, averageLatency: 71, cpuUtilization: 37, successRate: 99.7, requestCount: 123000 },
      notes: "No anomalies observed during 24h observation window."
    },
    {
      service: "search-indexer",
      version: "v1.8.0",
      commitSha: "f3210b7",
      releaseNotes: "Switched to parallel batch tokenization worker pool.",
      deployedAt: hoursAgo(36),
      before: { errorRate: 0.8, averageLatency: 180, cpuUtilization: 38, successRate: 99.1, requestCount: 24500 },
      after: { errorRate: 1.4, averageLatency: 410, cpuUtilization: 72, successRate: 97.6, requestCount: 24100 },
      notes: "Latency more than doubled and CPU jumped significantly under batch load."
    },
    {
      service: "notification-worker",
      version: "v1.4.3",
      commitSha: "b88e50c",
      releaseNotes: "Migrated webhook retry backoff to exponential jitter.",
      deployedAt: hoursAgo(20),
      before: { errorRate: 1.1, averageLatency: 140, cpuUtilization: 30, successRate: 98.9, requestCount: 31200 },
      after: null,
      notes: "Post-deployment telemetry has not arrived yet."
    },
    {
      service: "analytics-pipeline",
      version: "v0.9.1",
      commitSha: "7a1d9e4",
      releaseNotes: "Experimental columnar compression for hourly aggregates.",
      deployedAt: hoursAgo(6),
      before: { errorRate: 0.6, averageLatency: 210, cpuUtilization: 50, successRate: 99.2, requestCount: 8400 },
      after: { errorRate: 0.7, averageLatency: 445, cpuUtilization: 56, successRate: 98.8, requestCount: 8600 },
      notes: "Moderate latency increase; monitor compression CPU trade-off."
    }
  ];

  for (const def of deploymentDefs) {
    const svc = services[def.service];
    const dep = await Deployment.findOneAndUpdate(
      { serviceId: svc._id, environment: svc.environment, version: def.version },
      {
        $setOnInsert: {
          serviceId: svc._id,
          serviceName: svc.name,
          environment: svc.environment,
          version: def.version,
          commitSha: def.commitSha,
          releaseNotes: def.releaseNotes,
          deployedAt: def.deployedAt,
          status: "Assessed",
          createdBy: user._id
        }
      },
      { upsert: true, returnDocument: "after" }
    );

    if (def.before) {
      await Metric.findOneAndUpdate(
        { deploymentId: dep._id, period: "before" },
        { $setOnInsert: { ...def.before, deploymentId: dep._id, period: "before", createdBy: user._id, recordedAt: def.deployedAt } },
        { upsert: true, returnDocument: "after" }
      );
    }
    if (def.after) {
      await Metric.findOneAndUpdate(
        { deploymentId: dep._id, period: "after" },
        { $setOnInsert: { ...def.after, deploymentId: dep._id, period: "after", createdBy: user._id, recordedAt: new Date(def.deployedAt.getTime() + 60 * 60 * 1000) } },
        { upsert: true, returnDocument: "after" }
      );
    }

    const existingAssessment = await Assessment.findOne({ deploymentId: dep._id, createdBy: user._id });
    if (!existingAssessment) {
      const result = calculateRisk(def.before, def.after);
      await Assessment.create({
        deploymentId: dep._id,
        serviceId: svc._id,
        createdBy: user._id,
        beforeMetrics: extractSnapshot(def.before),
        afterMetrics: extractSnapshot(def.after),
        status: result.status,
        riskScore: result.riskScore,
        riskLevel: result.riskLevel,
        health: result.health,
        recommendation: result.recommendation,
        issues: result.issues,
        missingFields: result.missingFields,
        deltas: result.deltas,
        triggeredRules: result.triggeredRules,
        thresholds: result.thresholds,
        notes: def.notes,
        assessedAt: new Date(def.deployedAt.getTime() + 75 * 60 * 1000)
      });
    }
  }

  console.log("Seed completed successfully.");
  await mongoose.disconnect();
};

seed().catch((err) => {
  console.error("Seed failed:", err.message);
  process.exit(1);
});
