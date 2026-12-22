const mongoose = require("mongoose");

const ENVIRONMENTS = ["Development", "Staging", "Production"];
const DEPLOYMENT_STATUSES = ["Deployed", "Monitoring", "Assessed"];

const deploymentSchema = new mongoose.Schema(
  {
    serviceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Service",
      required: [true, "Service is required"],
      index: true
    },
    serviceName: {
      type: String,
      required: true,
      trim: true
    },
    version: {
      type: String,
      required: [true, "Version is required"],
      trim: true,
      maxlength: [60, "Version cannot exceed 60 characters"]
    },
    environment: {
      type: String,
      enum: ENVIRONMENTS,
      required: true
    },
    commitSha: {
      type: String,
      trim: true,
      maxlength: [64, "Commit SHA cannot exceed 64 characters"],
      default: ""
    },
    releaseNotes: {
      type: String,
      trim: true,
      maxlength: [1000, "Release notes cannot exceed 1000 characters"],
      default: ""
    },
    deployedAt: {
      type: Date,
      default: Date.now
    },
    status: {
      type: String,
      enum: DEPLOYMENT_STATUSES,
      default: "Deployed"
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

deploymentSchema.index({ serviceId: 1, environment: 1, version: 1 }, { unique: true });
deploymentSchema.index({ createdBy: 1, deployedAt: -1 });

module.exports = mongoose.model("Deployment", deploymentSchema);
module.exports.DEPLOYMENT_STATUSES = DEPLOYMENT_STATUSES;
