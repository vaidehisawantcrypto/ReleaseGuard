const mongoose = require("mongoose");

const assessmentSchema = new mongoose.Schema(
  {
    deploymentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Deployment",
      required: true
    },
    serviceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Service",
      required: true
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },
    beforeMetrics: {
      type: mongoose.Schema.Types.Mixed,
      default: null
    },
    afterMetrics: {
      type: mongoose.Schema.Types.Mixed,
      default: null
    },
    status: {
      type: String,
      enum: ["Evaluated", "Insufficient Data"],
      required: true
    },
    riskScore: {
      type: Number,
      min: 0,
      max: 100,
      default: null
    },
    riskLevel: {
      type: String,
      enum: ["Low", "Medium", "High", "Insufficient Data"],
      required: true
    },
    health: {
      type: String,
      enum: ["Healthy", "Investigate", "High Risk", "Insufficient Data"],
      required: true
    },
    recommendation: {
      type: String,
      required: true
    },
    issues: {
      type: [String],
      default: []
    },
    missingFields: {
      type: [String],
      default: []
    },
    deltas: {
      type: mongoose.Schema.Types.Mixed,
      default: null
    },
    triggeredRules: {
      type: [mongoose.Schema.Types.Mixed],
      default: []
    },
    thresholds: {
      type: mongoose.Schema.Types.Mixed,
      default: null
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [1000, "Notes cannot exceed 1000 characters"],
      default: ""
    },
    assessedAt: {
      type: Date,
      default: Date.now
    }
  },
  { timestamps: true }
);

assessmentSchema.index({ deploymentId: 1, assessedAt: -1 });
assessmentSchema.index({ createdBy: 1, assessedAt: -1 });

module.exports = mongoose.model("Assessment", assessmentSchema);
