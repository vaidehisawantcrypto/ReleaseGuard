const Deployment = require("../models/Deployment");
const Metric = require("../models/Metric");
const { validateMetricFields } = require("../middleware/validate");

const ensureOwnedDeployment = async (deploymentId, userId) => {
  return Deployment.findOne({ _id: deploymentId, createdBy: userId });
};

exports.getMetrics = async (req, res, next) => {
  try {
    const deployment = await ensureOwnedDeployment(req.params.deploymentId, req.user._id);
    if (!deployment) {
      return res.status(404).json({ message: "Deployment not found." });
    }

    const docs = await Metric.find({ deploymentId: deployment._id, createdBy: req.user._id }).lean();
    const pair = { before: null, after: null };
    for (const doc of docs) {
      pair[doc.period] = doc;
    }

    res.json(pair);
  } catch (error) {
    next(error);
  }
};

exports.upsertMetricByPeriod = async (req, res, next) => {
  try {
    const { deploymentId, period } = req.params;
    if (!["before", "after"].includes(period)) {
      return res.status(400).json({ message: "Metric period must be 'before' or 'after'." });
    }

    const deployment = await ensureOwnedDeployment(deploymentId, req.user._id);
    if (!deployment) {
      return res.status(404).json({ message: "Deployment not found." });
    }

    const validationErrors = validateMetricFields(req.body);
    if (validationErrors.length > 0) {
      return res.status(400).json({ message: validationErrors[0], errors: validationErrors });
    }

    const update = {
      errorRate: Number(req.body.errorRate),
      averageLatency: Number(req.body.averageLatency),
      cpuUtilization: Number(req.body.cpuUtilization),
      successRate: Number(req.body.successRate),
      requestCount:
        req.body.requestCount !== undefined && req.body.requestCount !== null && req.body.requestCount !== ""
          ? Number(req.body.requestCount)
          : null,
      recordedAt: req.body.recordedAt ? new Date(req.body.recordedAt) : new Date(),
      createdBy: req.user._id
    };

    const metric = await Metric.findOneAndUpdate(
      { deploymentId: deployment._id, period },
      { $set: update },
      { returnDocument: "after", upsert: true, runValidators: true, setDefaultsOnInsert: true }
    );

    if (deployment.status === "Deployed") {
      deployment.status = "Monitoring";
      await deployment.save();
    }

    res.json(metric);
  } catch (error) {
    next(error);
  }
};

exports.upsertMetricPair = async (req, res, next) => {
  try {
    const { deploymentId } = req.params;
    const { before, after } = req.body;

    const deployment = await ensureOwnedDeployment(deploymentId, req.user._id);
    if (!deployment) {
      return res.status(404).json({ message: "Deployment not found." });
    }

    if (!before && !after) {
      return res.status(400).json({ message: "Provide before and/or after metrics." });
    }

    const result = { before: null, after: null };

    for (const [period, payload] of [
      ["before", before],
      ["after", after]
    ]) {
      if (!payload) continue;
      const validationErrors = validateMetricFields(payload);
      if (validationErrors.length > 0) {
        return res.status(400).json({
          message: `${period === "before" ? "Before" : "After"} metrics: ${validationErrors[0]}`,
          errors: validationErrors
        });
      }

      result[period] = await Metric.findOneAndUpdate(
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
            recordedAt: payload.recordedAt ? new Date(payload.recordedAt) : new Date(),
            createdBy: req.user._id
          }
        },
        { returnDocument: "after", upsert: true, runValidators: true, setDefaultsOnInsert: true }
      );
    }

    if (deployment.status === "Deployed") {
      deployment.status = "Monitoring";
      await deployment.save();
    }

    // Fill unchanged side so client gets full pair
    if (!result.before || !result.after) {
      const all = await Metric.find({ deploymentId: deployment._id, createdBy: req.user._id }).lean();
      for (const doc of all) {
        if (!result[doc.period]) result[doc.period] = doc;
      }
    }

    res.json(result);
  } catch (error) {
    next(error);
  }
};
