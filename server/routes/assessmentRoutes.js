const express = require("express");
const { body, param } = require("express-validator");
const {
  createAssessment,
  getAssessments,
  getAssessmentHistoryByDeployment,
  getAssessmentById
} = require("../controllers/assessmentController");
const { protect } = require("../middleware/auth");
const { handleValidation, isValidObjectId } = require("../middleware/validate");

const router = express.Router();

router.use(protect);

router.post(
  "/",
  [
    body("deploymentId").custom(isValidObjectId).withMessage("Valid deploymentId is required."),
    body("notes").optional().isString().isLength({ max: 1000 }),
    body("saveMetrics").optional().isBoolean()
  ],
  handleValidation,
  createAssessment
);

router.get("/", getAssessments);

// Must come before /:deploymentId so "detail" is not treated as an ObjectId
router.get(
  "/detail/:id",
  [param("id").custom(isValidObjectId).withMessage("Invalid assessment ID.")],
  handleValidation,
  getAssessmentById
);

router.get(
  "/:deploymentId",
  [param("deploymentId").custom(isValidObjectId).withMessage("Invalid deployment ID.")],
  handleValidation,
  getAssessmentHistoryByDeployment
);

module.exports = router;
