const Service = require("../models/Service");
const Deployment = require("../models/Deployment");
const Metric = require("../models/Metric");
const Assessment = require("../models/Assessment");
const RISK_RULES = require("../config/riskRules");
const { isAssessmentOutdated, getHealthFromAssessment } = require("./assessmentService");

const buildDashboardData = async (userId) => {
  const [services, deployments, metrics, assessments] = await Promise.all([
    Service.find({ createdBy: userId }).sort({ createdAt: -1 }).lean(),
    Deployment.find({ createdBy: userId }).sort({ deployedAt: -1, createdAt: -1 }).lean(),
    Metric.find({ createdBy: userId }).lean(),
    Assessment.find({ createdBy: userId }).sort({ assessedAt: -1, createdAt: -1 }).lean()
  ]);

  const metricsByDeployment = new Map();
  for (const metric of metrics) {
    const key = metric.deploymentId.toString();
    if (!metricsByDeployment.has(key)) {
      metricsByDeployment.set(key, { before: null, after: null });
    }
    metricsByDeployment.get(key)[metric.period] = metric;
  }

  const latestAssessmentByDeployment = new Map();
  const assessmentCountByDeployment = new Map();
  for (const assessment of assessments) {
    const key = assessment.deploymentId.toString();
    assessmentCountByDeployment.set(key, (assessmentCountByDeployment.get(key) || 0) + 1);
    if (!latestAssessmentByDeployment.has(key)) {
      latestAssessmentByDeployment.set(key, assessment);
    }
  }

  const riskDistribution = {
    Low: 0,
    Medium: 0,
    High: 0,
    "Insufficient Data": 0,
    "Not Assessed": 0
  };

  const healthDistribution = {
    Healthy: 0,
    Investigate: 0,
    "High Risk": 0,
    "Insufficient Data": 0,
    "Not assessed": 0
  };

  let evaluatedScoreSum = 0;
  let evaluatedCount = 0;
  let outdatedCount = 0;

  const serviceStatsMap = new Map();
  for (const service of services) {
    serviceStatsMap.set(service._id.toString(), {
      _id: service._id,
      name: service.name,
      environment: service.environment,
      ownerTeam: service.ownerTeam,
      deploymentCount: 0,
      highRiskCount: 0,
      mediumRiskCount: 0,
      lowRiskCount: 0,
      insufficientDataCount: 0,
      latestVersion: null,
      latestHealth: "Not assessed",
      latestRiskLevel: null,
      latestRiskScore: null,
      latestDeployedAt: null
    });
  }

  const recentDeployments = deployments.map((dep) => {
    const depKey = dep._id.toString();
    const pair = metricsByDeployment.get(depKey) || { before: null, after: null };
    const latest = latestAssessmentByDeployment.get(depKey) || null;
    const assessmentCount = assessmentCountByDeployment.get(depKey) || 0;
    const outdated = isAssessmentOutdated(latest, pair.before, pair.after);
    const health = getHealthFromAssessment(latest);

    if (outdated) outdatedCount += 1;

    if (!latest) {
      riskDistribution["Not Assessed"] += 1;
      healthDistribution["Not assessed"] += 1;
    } else {
      riskDistribution[latest.riskLevel] = (riskDistribution[latest.riskLevel] || 0) + 1;
      healthDistribution[health] = (healthDistribution[health] || 0) + 1;
      if (latest.status === "Evaluated" && typeof latest.riskScore === "number") {
        evaluatedScoreSum += latest.riskScore;
        evaluatedCount += 1;
      }
    }

    const sStats = serviceStatsMap.get(dep.serviceId.toString());
    if (sStats) {
      sStats.deploymentCount += 1;
      if (!sStats.latestDeployedAt || new Date(dep.deployedAt) > new Date(sStats.latestDeployedAt)) {
        sStats.latestDeployedAt = dep.deployedAt;
        sStats.latestVersion = dep.version;
        sStats.latestHealth = health;
        sStats.latestRiskLevel = latest ? latest.riskLevel : null;
        sStats.latestRiskScore = latest ? latest.riskScore : null;
      }
      if (latest) {
        if (latest.riskLevel === "High") sStats.highRiskCount += 1;
        else if (latest.riskLevel === "Medium") sStats.mediumRiskCount += 1;
        else if (latest.riskLevel === "Low") sStats.lowRiskCount += 1;
        else if (latest.riskLevel === "Insufficient Data") sStats.insufficientDataCount += 1;
      }
    }

    return {
      _id: dep._id,
      serviceId: dep.serviceId,
      serviceName: dep.serviceName,
      version: dep.version,
      environment: dep.environment,
      status: dep.status,
      deployedAt: dep.deployedAt,
      health,
      hasBeforeMetrics: Boolean(pair.before),
      hasAfterMetrics: Boolean(pair.after),
      assessmentCount,
      outdated,
      latestAssessment: latest
        ? {
            _id: latest._id,
            status: latest.status,
            riskScore: latest.riskScore,
            riskLevel: latest.riskLevel,
            health: latest.health,
            recommendation: latest.recommendation,
            issues: latest.issues,
            deltas: latest.deltas,
            assessedAt: latest.assessedAt
          }
        : null
    };
  });

  const deploymentMap = new Map(deployments.map((d) => [d._id.toString(), d]));

  // Risk score trend across the latest 12 evaluated assessments (chronological)
  const riskTrend = assessments
    .filter((a) => a.status === "Evaluated" && typeof a.riskScore === "number")
    .slice(0, 12)
    .reverse()
    .map((a) => {
      const dep = deploymentMap.get(a.deploymentId.toString());
      return {
        assessmentId: a._id,
        label: dep ? `${dep.serviceName} ${dep.version}` : "Unknown",
        shortLabel: dep ? dep.version : "N/A",
        serviceName: dep ? dep.serviceName : "Unknown",
        riskScore: a.riskScore,
        riskLevel: a.riskLevel,
        assessedAt: a.assessedAt
      };
    });

  // High-priority alerts (latest assessment is High or Medium)
  const activeAlerts = recentDeployments
    .filter((d) => d.latestAssessment && (d.latestAssessment.riskLevel === "High" || d.latestAssessment.riskLevel === "Medium"))
    .sort((a, b) => (b.latestAssessment.riskScore || 0) - (a.latestAssessment.riskScore || 0))
    .slice(0, 6);

  return {
    summary: {
      totalServices: services.length,
      totalDeployments: deployments.length,
      totalAssessments: assessments.length,
      assessedDeployments: deployments.length - riskDistribution["Not Assessed"],
      notAssessedDeployments: riskDistribution["Not Assessed"],
      highRiskDeployments: riskDistribution.High,
      mediumRiskDeployments: riskDistribution.Medium,
      lowRiskDeployments: riskDistribution.Low,
      insufficientDataDeployments: riskDistribution["Insufficient Data"],
      outdatedCount,
      averageRiskScore: evaluatedCount > 0 ? Math.round((evaluatedScoreSum / evaluatedCount) * 10) / 10 : null
    },
    riskDistribution: [
      { name: "Low", value: riskDistribution.Low, color: "#10b981" },
      { name: "Medium", value: riskDistribution.Medium, color: "#f59e0b" },
      { name: "High", value: riskDistribution.High, color: "#ef4444" },
      { name: "Insufficient Data", value: riskDistribution["Insufficient Data"], color: "#64748b" },
      { name: "Not Assessed", value: riskDistribution["Not Assessed"], color: "#334155" }
    ],
    healthDistribution,
    riskTrend,
    activeAlerts,
    recentDeployments: recentDeployments.slice(0, 8),
    serviceBreakdown: Array.from(serviceStatsMap.values()),
    rules: {
      thresholds: RISK_RULES.thresholds,
      weights: RISK_RULES.weights,
      maxScore: RISK_RULES.maxScore,
      categories: RISK_RULES.categories,
      recommendations: RISK_RULES.recommendations
    }
  };
};

module.exports = { buildDashboardData };
