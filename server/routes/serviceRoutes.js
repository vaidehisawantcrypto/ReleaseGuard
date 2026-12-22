const express = require("express");
const { body, param } = require("express-validator");
const {
  createService,
  getServices,
  getServiceById,
  updateService,
  deleteService
} = require("../controllers/serviceController");
const { protect } = require("../middleware/auth");
const { handleValidation, isValidObjectId } = require("../middleware/validate");
const { ENVIRONMENTS } = require("../models/Service");

const router = express.Router();

router.use(protect);

const idParam = param("id").custom(isValidObjectId).withMessage("Invalid service ID.");

router.post(
  "/",
  [
    body("name")
      .isString().withMessage("Service name must be a string.")
      .trim()
      .isLength({ min: 2, max: 100 }).withMessage("Service name must be between 2 and 100 characters."),
    body("environment")
      .isIn(ENVIRONMENTS).withMessage(`Environment must be one of: ${ENVIRONMENTS.join(", ")}.`),
    body("description").optional().isString().isLength({ max: 400 }),
    body("ownerTeam").optional().isString().isLength({ max: 80 }),
    body("repositoryUrl").optional().isString().isLength({ max: 300 })
  ],
  handleValidation,
  createService
);

router.get("/", getServices);
router.get("/:id", [idParam], handleValidation, getServiceById);

router.put(
  "/:id",
  [
    idParam,
    body("name").optional().isString().trim().isLength({ min: 2, max: 100 }),
    body("environment").optional().isIn(ENVIRONMENTS),
    body("description").optional().isString().isLength({ max: 400 }),
    body("ownerTeam").optional().isString().isLength({ max: 80 }),
    body("repositoryUrl").optional().isString().isLength({ max: 300 })
  ],
  handleValidation,
  updateService
);

router.delete("/:id", [idParam], handleValidation, deleteService);

module.exports = router;
