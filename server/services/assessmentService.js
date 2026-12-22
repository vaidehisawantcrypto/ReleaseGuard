const RISK_RULES = require("../config/riskRules");
const { round4 } = require("../utils/riskEngine");

const snapshotsMatch = (snapshot, metricDoc) => {
  if (!snapshot && !metricDoc) return true;
  if (!snapshot || !metricDoc) return false;

  for (const field of RISK_RULES.requiredMetrics) {
    const sVal = snapshot[field];
    const mVal = metricDoc[field];
    if (sVal === null || sVal === undefined) {
      if (mVal !== null && mVal !== undefined) return false;
      continue;
    }
    if (mVal === null || mVal === undefined) return false;
    if (round4(Number(sVal)) !== round4(Number(mVal))) {
      return false;
    }
  }
  return true;
};

/**
 * Determine whether the latest assessment for a deployment is outdated
 * relative to the currently stored before/after metric documents.
 */
const isAssessmentOutdated = (latestAssessment, beforeMetric, afterMetric) => {
  if (!latestAssessment) return false;

  const beforeChanged = !snapshotsMatch(latestAssessment.beforeMetrics, beforeMetric);
  const afterChanged = !snapshotsMatch(latestAssessment.afterMetrics, afterMetric);

  return beforeChanged || afterChanged;
};

const getHealthFromAssessment = (latestAssessment) => {
  if (!latestAssessment) return "Not assessed";
  return latestAssessment.health || RISK_RULES.healthByLevel[latestAssessment.riskLevel] || "Not assessed";
};

module.exports = {
  isAssessmentOutdated,
  getHealthFromAssessment,
  snapshotsMatch
};
