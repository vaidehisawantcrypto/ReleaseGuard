const Assessment = require("../models/Assessment");
const Deployment = require("../models/Deployment");
const Metric = require("../models/Metric");
const { calculateRisk, extractSnapshot } = require("../utils/riskEngine");
const { validateMetricFields } = require("../middleware/validate");
const { isAssessmentOutdated } = require("../services/assessmentService");

exports.createAssessment = async (req, res, next) => {
  try {
    const { deploymentId, beforeMetrics, afterMetrics, notes, saveMetrics } = req.body;

    const deployment = await Deployment.findOne({ _id: deploymentId, createdBy: req.user._id });
    if (!deployment) {
      return res.status(404).json({ message: "Deployment not found." });
    }

    // Fetch stored metrics for this deployment
    const storedDocs = await Metric.find({
      deploymentId: deployment._id,
      createdBy: req.user._id
    }).lean();
    const storedPair = { before: null, after: null };
    for (const doc of storedDocs) {
      storedPair[doc.period] = doc;
    }

    const useProvidedBefore = beforeMetrics !== undefined;
    const useProvidedAfter = afterMetrics !== undefined;

    const beforeInput = useProvidedBefore ? beforeMetrics : storedPair.before;
    const afterInput = useProvidedAfter ? afterMetrics : storedPair.after;

    // Optionally persist valid provided metrics into the metrics collection
    if (saveMetrics) {
      for (const [period, payload] of [
        ["before", beforeInput],
        ["after", afterInput]
      ]) {
        if (!payload || typeof payload !== "object") continue;
        if (validateMetricFields(payload).length === 0) {
          const saved = await Metric.findOneAndUpdate(
            { deploymentId: deployment._id, period },
            {
              $set: {
                errorRate: Number(payload.errorRate),
                averageLatency: Number(payload.averageLatency),
                cpuUtilization: Number(payload.cpuUtilization),
                successRate: Number(payload.successRate),
                requestCount:
                  payload.requestCount !== undefined && payload.requestCount !== null && payload.requestCount !== ""
                    ? Number(payload.requestCount)
                    : null,
                recordedAt: new Date(),
                createdBy: req.user._id
              }
            },
            { returnDocument: "after", upsert: true, runValidators: true, setDefaultsOnInsert: true }
          );
          storedPair[period] = saved;
        }
      }
    }

    // Run independent, pure risk engine (never performs an actual rollback)
    const result = calculateRisk(beforeInput, afterInput);

    // Always append a new immutable assessment record for full audit history
    const assessment = await Assessment.create({
      deploymentId: deployment._id,
      serviceId: deployment.serviceId,
      createdBy: req.user._id,
      beforeMetrics: extractSnapshot(beforeInput),
      afterMetrics: extractSnapshot(afterInput),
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
      notes: notes || "",
      assessedAt: new Date()
    });

    deployment.status = "Assessed";
    await deployment.save();

    const populated = await Assessment.findById(assessment._id)
      .populate("deploymentId", "serviceName version environment deployedAt status")
      .populate("serviceId", "name environment ownerTeam")
      .lean();

    res.status(201).json({
      ...populated,
      outdated: isAssessmentOutdated(populated, storedPair.before, storedPair.after)
    });
  } catch (error) {
    next(error);
  }
};

exports.getAssessments = async (req, res, next) => {
  try {
    const filter = { createdBy: req.user._id };
    if (req.query.riskLevel && req.query.riskLevel !== "All") {
      filter.riskLevel = req.query.riskLevel;
    }
    if (req.query.status && req.query.status !== "All") {
      filter.status = req.query.status;
    }
    if (req.query.serviceId) {
      filter.serviceId = req.query.serviceId;
    }

    const [assessments, metrics] = await Promise.all([
      Assessment.find(filter)
        .populate("deploymentId", "serviceName version environment deployedAt status")
        .populate("serviceId", "name environment ownerTeam")
        .sort({ assessedAt: -1, createdAt: -1 })
        .lean(),
      Metric.find({ createdBy: req.user._id }).lean()
    ]);

    const metricsByDep = new Map();
    for (const m of metrics) {
      const key = m.deploymentId.toString();
      if (!metricsByDep.has(key)) metricsByDep.set(key, { before: null, after: null });
      metricsByDep.get(key)[m.period] = m;
    }

    // Track latest assessment per deployment to mark outdated flag accurately
    const seenLatest = new Set();
    let enriched = assessments.map((a) => {
      const depId = a.deploymentId ? a.deploymentId._id.toString() : "";
      const isLatest = depId && !seenLatest.has(depId);
      if (depId) seenLatest.add(depId);
      const pair = metricsByDep.get(depId) || { before: null, after: null };
      return {
        ...a,
        isLatest,
        outdated: isLatest ? isAssessmentOutdated(a, pair.before, pair.after) : false
      };
    });

    if (req.query.search && req.query.search.trim()) {
      const q = req.query.search.trim().toLowerCase();
      enriched = enriched.filter((a) => {
        const sName = a.deploymentId?.serviceName?.toLowerCase() || "";
        const ver = a.deploymentId?.version?.toLowerCase() || "";
        const rec = a.recommendation?.toLowerCase() || "";
        const env = a.deploymentId?.environment?.toLowerCase() || "";
        return sName.includes(q) || ver.includes(q) || rec.includes(q) || env.includes(q);
      });
    }

    res.json(enriched);
  } catch (error) {
    next(error);
  }
};

exports.getAssessmentHistoryByDeployment = async (req, res, next) => {
  try {
    const deployment = await Deployment.findOne({
      _id: req.params.deploymentId,
      createdBy: req.user._id
    }).lean();

    if (!deployment) {
      return res.status(404).json({ message: "Deployment not found." });
    }

    const [assessments, metricDocs] = await Promise.all([
      Assessment.find({ deploymentId: deployment._id, createdBy: req.user._id })
        .populate("deploymentId", "serviceName version environment deployedAt status")
        .populate("serviceId", "name environment ownerTeam")
        .sort({ assessedAt: -1, createdAt: -1 })
        .lean(),
      Metric.find({ deploymentId: deployment._id, createdBy: req.user._id }).lean()
    ]);

    const pair = { before: null, after: null };
    for (const m of metricDocs) pair[m.period] = m;

    res.json(
      assessments.map((a, idx) => ({
        ...a,
        isLatest: idx === 0,
        outdated: idx === 0 ? isAssessmentOutdated(a, pair.before, pair.after) : false
      }))
    );
  } catch (error) {
    next(error);
  }
};

exports.getAssessmentById = async (req, res, next) => {
  try {
    const assessment = await Assessment.findOne({
      _id: req.params.id,
      createdBy: req.user._id
    })
      .populate("deploymentId", "serviceName version environment deployedAt commitSha releaseNotes status")
      .populate("serviceId", "name environment ownerTeam description")
      .lean();

    if (!assessment) {
      return res.status(404).json({ message: "Assessment not found." });
    }

    const metricDocs = await Metric.find({
      deploymentId: assessment.deploymentId?._id,
      createdBy: req.user._id
    }).lean();
    const pair = { before: null, after: null };
    for (const m of metricDocs) pair[m.period] = m;

    res.json({
      ...assessment,
      currentMetrics: pair,
      outdated: isAssessmentOutdated(assessment, pair.before, pair.after)
    });
  } catch (error) {
    next(error);
  }
};
