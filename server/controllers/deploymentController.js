const Deployment = require("../models/Deployment");
const Service = require("../models/Service");
const Metric = require("../models/Metric");
const Assessment = require("../models/Assessment");
const { isAssessmentOutdated, getHealthFromAssessment } = require("../services/assessmentService");

exports.createDeployment = async (req, res, next) => {
  try {
    const { serviceId, version, commitSha, releaseNotes, deployedAt, status } = req.body;

    const service = await Service.findOne({ _id: serviceId, createdBy: req.user._id });
    if (!service) {
      return res.status(404).json({ message: "Service not found or you do not have access to it." });
    }

    // Server copies environment and serviceName from parent service (ARCHITECTURE.md section 4)
    const deployment = await Deployment.create({
      serviceId: service._id,
      serviceName: service.name,
      environment: service.environment,
      version,
      commitSha,
      releaseNotes,
      deployedAt: deployedAt || Date.now(),
      status: status || "Deployed",
      createdBy: req.user._id
    });

    res.status(201).json({
      ...deployment.toObject(),
      metrics: { before: null, after: null },
      latestAssessment: null,
      assessmentCount: 0,
      outdated: false,
      health: "Not assessed"
    });
  } catch (error) {
    next(error);
  }
};

exports.getDeployments = async (req, res, next) => {
  try {
    const filter = { createdBy: req.user._id };
    if (req.query.serviceId) filter.serviceId = req.query.serviceId;
    if (req.query.environment && req.query.environment !== "All") {
      filter.environment = req.query.environment;
    }
    if (req.query.search && req.query.search.trim()) {
      const rx = new RegExp(req.query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      filter.$or = [{ serviceName: rx }, { version: rx }, { commitSha: rx }, { releaseNotes: rx }];
    }

    const [deployments, metrics, assessments] = await Promise.all([
      Deployment.find(filter).sort({ deployedAt: -1, createdAt: -1 }).lean(),
      Metric.find({ createdBy: req.user._id }).lean(),
      Assessment.find({ createdBy: req.user._id }).sort({ assessedAt: -1, createdAt: -1 }).lean()
    ]);

    const metricsByDep = new Map();
    for (const m of metrics) {
      const key = m.deploymentId.toString();
      if (!metricsByDep.has(key)) metricsByDep.set(key, { before: null, after: null });
      metricsByDep.get(key)[m.period] = m;
    }

    const latestByDep = new Map();
    const countByDep = new Map();
    for (const a of assessments) {
      const key = a.deploymentId.toString();
      countByDep.set(key, (countByDep.get(key) || 0) + 1);
      if (!latestByDep.has(key)) latestByDep.set(key, a);
    }

    let results = deployments.map((dep) => {
      const key = dep._id.toString();
      const pair = metricsByDep.get(key) || { before: null, after: null };
      const latest = latestByDep.get(key) || null;
      return {
        ...dep,
        metrics: pair,
        latestAssessment: latest,
        assessmentCount: countByDep.get(key) || 0,
        outdated: isAssessmentOutdated(latest, pair.before, pair.after),
        health: getHealthFromAssessment(latest)
      };
    });

    if (req.query.riskLevel && req.query.riskLevel !== "All") {
      results = results.filter((d) => {
        if (req.query.riskLevel === "Not Assessed") return !d.latestAssessment;
        return d.latestAssessment && d.latestAssessment.riskLevel === req.query.riskLevel;
      });
    }

    res.json(results);
  } catch (error) {
    next(error);
  }
};

exports.getDeploymentById = async (req, res, next) => {
  try {
    const deployment = await Deployment.findOne({
      _id: req.params.id,
      createdBy: req.user._id
    }).lean();

    if (!deployment) {
      return res.status(404).json({ message: "Deployment not found." });
    }

    const [service, metricDocs, assessments] = await Promise.all([
      Service.findOne({ _id: deployment.serviceId, createdBy: req.user._id }).lean(),
      Metric.find({ deploymentId: deployment._id, createdBy: req.user._id }).lean(),
      Assessment.find({ deploymentId: deployment._id, createdBy: req.user._id })
        .sort({ assessedAt: -1, createdAt: -1 })
        .lean()
    ]);

    const metrics = { before: null, after: null };
    for (const m of metricDocs) {
      metrics[m.period] = m;
    }

    const latestAssessment = assessments[0] || null;

    res.json({
      ...deployment,
      service,
      metrics,
      assessments,
      latestAssessment,
      assessmentCount: assessments.length,
      outdated: isAssessmentOutdated(latestAssessment, metrics.before, metrics.after),
      health: getHealthFromAssessment(latestAssessment)
    });
  } catch (error) {
    next(error);
  }
};

exports.updateDeployment = async (req, res, next) => {
  try {
    const deployment = await Deployment.findOne({
      _id: req.params.id,
      createdBy: req.user._id
    });

    if (!deployment) {
      return res.status(404).json({ message: "Deployment not found." });
    }

    const { version, commitSha, releaseNotes, deployedAt, status } = req.body;
    if (version !== undefined) deployment.version = version;
    if (commitSha !== undefined) deployment.commitSha = commitSha;
    if (releaseNotes !== undefined) deployment.releaseNotes = releaseNotes;
    if (deployedAt !== undefined) deployment.deployedAt = deployedAt;
    if (status !== undefined) deployment.status = status;

    await deployment.save();
    res.json(deployment);
  } catch (error) {
    next(error);
  }
};

exports.deleteDeployment = async (req, res, next) => {
  try {
    const deployment = await Deployment.findOne({
      _id: req.params.id,
      createdBy: req.user._id
    });

    if (!deployment) {
      return res.status(404).json({ message: "Deployment not found." });
    }

    const assessmentCount = await Assessment.countDocuments({
      deploymentId: deployment._id,
      createdBy: req.user._id
    });

    if (assessmentCount > 0) {
      return res.status(409).json({
        message: "Cannot delete a deployment that has assessment history."
      });
    }

    // Delete associated metrics when removing an unassessed deployment (ARCHITECTURE.md section 8)
    await Metric.deleteMany({ deploymentId: deployment._id, createdBy: req.user._id });
    await deployment.deleteOne();

    res.json({ message: "Deployment and its metrics deleted successfully." });
  } catch (error) {
    next(error);
  }
};
