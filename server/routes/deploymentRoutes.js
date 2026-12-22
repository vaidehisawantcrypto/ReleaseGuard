const express = require("express");
const { body, param } = require("express-validator");
const {
  createDeployment,
  getDeployments,
  getDeploymentById,
  updateDeployment,
  deleteDeployment
} = require("../controllers/deploymentController");
const {
  getMetrics,
  upsertMetricByPeriod,
  upsertMetricPair
} = require("../controllers/metricController");
const { protect } = require("../middleware/auth");
const { handleValidation, isValidObjectId } = require("../middleware/validate");
const { DEPLOYMENT_STATUSES } = require("../models/Deployment");

const router = express.Router();

router.use(protect);

const idParam = param("id").custom(isValidObjectId).withMessage("Invalid deployment ID.");
const depIdParam = param("deploymentId").custom(isValidObjectId).withMessage("Invalid deployment ID.");

router.post(
  "/",
  [
    body("serviceId").custom(isValidObjectId).withMessage("Valid serviceId is required."),
    body("version")
      .isString().withMessage("Version must be a string.")
      .trim()
      .notEmpty().withMessage("Version is required.")
      .isLength({ max: 60 }).withMessage("Version cannot exceed 60 characters."),
    body("commitSha").optional().isString().isLength({ max: 64 }),
    body("releaseNotes").optional().isString().isLength({ max: 1000 }),
    body("deployedAt").optional().isISO8601().withMessage("deployedAt must be a valid date."),
    body("status").optional().isIn(DEPLOYMENT_STATUSES)
  ],
  handleValidation,
  createDeployment
);

router.get("/", getDeployments);

// Metrics sub-routes (ownership verified inside metricController)
router.get("/:deploymentId/metrics", [depIdParam], handleValidation, getMetrics);
router.put("/:deploymentId/metrics", [depIdParam], handleValidation, upsertMetricPair);
router.post("/:deploymentId/metrics", [depIdParam], handleValidation, upsertMetricPair);
router.put(
  "/:deploymentId/metrics/:period",
  [
    depIdParam,
    param("period").isIn(["before", "after"]).withMessage("Period must be 'before' or 'after'.")
  ],
  handleValidation,
  upsertMetricByPeriod
);

router.get("/:id", [idParam], handleValidation, getDeploymentById);
router.put(
  "/:id",
  [
    idParam,
    body("version").optional().isString().trim().notEmpty().isLength({ max: 60 }),
    body("commitSha").optional().isString().isLength({ max: 64 }),
    body("releaseNotes").optional().isString().isLength({ max: 1000 }),
    body("deployedAt").optional().isISO8601(),
    body("status").optional().isIn(DEPLOYMENT_STATUSES)
  ],
  handleValidation,
  updateDeployment
);
router.delete("/:id", [idParam], handleValidation, deleteDeployment);

module.exports = router;
