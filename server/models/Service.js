const mongoose = require("mongoose");

const ENVIRONMENTS = ["Development", "Staging", "Production"];

const serviceSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Service name is required"],
      trim: true,
      minlength: [2, "Service name must be at least 2 characters"],
      maxlength: [100, "Service name cannot exceed 100 characters"]
    },
    environment: {
      type: String,
      enum: ENVIRONMENTS,
      required: [true, "Environment is required"],
      default: "Production"
    },
    description: {
      type: String,
      trim: true,
      maxlength: [400, "Description cannot exceed 400 characters"],
      default: ""
    },
    ownerTeam: {
      type: String,
      trim: true,
      maxlength: [80, "Owner team cannot exceed 80 characters"],
      default: "Platform Engineering"
    },
    repositoryUrl: {
      type: String,
      trim: true,
      maxlength: [300, "Repository URL cannot exceed 300 characters"],
      default: ""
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

serviceSchema.index({ createdBy: 1, name: 1, environment: 1 }, { unique: true });

module.exports = mongoose.model("Service", serviceSchema);
module.exports.ENVIRONMENTS = ENVIRONMENTS;
