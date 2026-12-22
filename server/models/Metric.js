const mongoose = require("mongoose");

const PERIODS = ["before", "after"];

const metricSchema = new mongoose.Schema(
  {
    deploymentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Deployment",
      required: true,
      index: true
    },
    period: {
      type: String,
      enum: PERIODS,
      required: true
    },
    errorRate: {
      type: Number,
      required: true,
      min: [0, "Error rate must be >= 0"],
      max: [100, "Error rate must be <= 100"],
      validate: {
        validator: Number.isFinite,
        message: "Error rate must be a finite number"
      }
    },
    averageLatency: {
      type: Number,
      required: true,
      min: [0.0001, "Average latency must be > 0"],
      validate: {
        validator: (v) => Number.isFinite(v) && v > 0,
        message: "Average latency must be a finite number greater than 0"
      }
    },
    cpuUtilization: {
      type: Number,
      required: true,
      min: [0, "CPU utilization must be >= 0"],
      max: [100, "CPU utilization must be <= 100"],
      validate: {
        validator: Number.isFinite,
        message: "CPU utilization must be a finite number"
      }
    },
    successRate: {
      type: Number,
      required: true,
      min: [0, "Success rate must be >= 0"],
      max: [100, "Success rate must be <= 100"],
      validate: {
        validator: Number.isFinite,
        message: "Success rate must be a finite number"
      }
    },
    requestCount: {
      type: Number,
      min: [0, "Request count must be >= 0"],
      default: null
    },
    recordedAt: {
      type: Date,
      default: Date.now
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    }
  },
  { timestamps: true }
);

metricSchema.index({ deploymentId: 1, period: 1 }, { unique: true });

module.exports = mongoose.model("Metric", metricSchema);
module.exports.PERIODS = PERIODS;
