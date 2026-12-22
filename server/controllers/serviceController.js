const Service = require("../models/Service");
const Deployment = require("../models/Deployment");
const Assessment = require("../models/Assessment");
const { getHealthFromAssessment } = require("../services/assessmentService");

exports.createService = async (req, res, next) => {
  try {
    const { name, environment, description, ownerTeam, repositoryUrl } = req.body;
    const service = await Service.create({
      name,
      environment,
      description,
      ownerTeam,
      repositoryUrl,
      createdBy: req.user._id
    });
    res.status(201).json({
      ...service.toObject(),
      deploymentCount: 0,
      environmentLocked: false,
      latestHealth: "Not assessed",
      latestRiskLevel: null,
      latestRiskScore: null
    });
  } catch (error) {
    next(error);
  }
};

exports.getServices = async (req, res, next) => {
  try {
    const filter = { createdBy: req.user._id };
    if (req.query.environment && req.query.environment !== "All") {
      filter.environment = req.query.environment;
    }
    if (req.query.search && req.query.search.trim()) {
      const rx = new RegExp(req.query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      filter.$or = [{ name: rx }, { description: rx }, { ownerTeam: rx }];
    }

    const [services, deployments, assessments] = await Promise.all([
      Service.find(filter).sort({ createdAt: -1 }).lean(),
      Deployment.find({ createdBy: req.user._id }).sort({ deployedAt: -1, createdAt: -1 }).lean(),
      Assessment.find({ createdBy: req.user._id }).sort({ assessedAt: -1, createdAt: -1 }).lean()
    ]);

    const latestAssessmentByDeployment = new Map();
    for (const a of assessments) {
      const key = a.deploymentId.toString();
      if (!latestAssessmentByDeployment.has(key)) {
        latestAssessmentByDeployment.set(key, a);
      }
    }

    const deploymentsByService = new Map();
    for (const dep of deployments) {
      const key = dep.serviceId.toString();
      if (!deploymentsByService.has(key)) deploymentsByService.set(key, []);
      deploymentsByService.get(key).push(dep);
    }

    const enriched = services.map((service) => {
      const deps = deploymentsByService.get(service._id.toString()) || [];
      const latestDep = deps[0] || null;
      const latestAssessment = latestDep
        ? latestAssessmentByDeployment.get(latestDep._id.toString()) || null
        : null;

      return {
        ...service,
        deploymentCount: deps.length,
        environmentLocked: deps.length > 0,
        latestVersion: latestDep ? latestDep.version : null,
        latestDeployedAt: latestDep ? latestDep.deployedAt : null,
        latestHealth: getHealthFromAssessment(latestAssessment),
        latestRiskLevel: latestAssessment ? latestAssessment.riskLevel : null,
        latestRiskScore: latestAssessment ? latestAssessment.riskScore : null
      };
    });

    res.json(enriched);
  } catch (error) {
    next(error);
  }
};

exports.getServiceById = async (req, res, next) => {
  try {
    const service = await Service.findOne({ _id: req.params.id, createdBy: req.user._id }).lean();
    if (!service) {
      return res.status(404).json({ message: "Service not found." });
    }

    const deploymentCount = await Deployment.countDocuments({
      serviceId: service._id,
      createdBy: req.user._id
    });

    res.json({
      ...service,
      deploymentCount,
      environmentLocked: deploymentCount > 0
    });
  } catch (error) {
    next(error);
  }
};

exports.updateService = async (req, res, next) => {
  try {
    const service = await Service.findOne({ _id: req.params.id, createdBy: req.user._id });
    if (!service) {
      return res.status(404).json({ message: "Service not found." });
    }

    const deploymentCount = await Deployment.countDocuments({
      serviceId: service._id,
      createdBy: req.user._id
    });

    const { name, environment, description, ownerTeam, repositoryUrl } = req.body;

    // Lock environment once the service has deployments (ARCHITECTURE.md section 8)
    if (environment && environment !== service.environment && deploymentCount > 0) {
      return res.status(409).json({
        message: "Environment cannot be changed after deployments exist for this service."
      });
    }

    if (name !== undefined) service.name = name;
    if (environment !== undefined) service.environment = environment;
    if (description !== undefined) service.description = description;
    if (ownerTeam !== undefined) service.ownerTeam = ownerTeam;
    if (repositoryUrl !== undefined) service.repositoryUrl = repositoryUrl;

    await service.save();

    // Keep denormalized serviceName on deployments aligned
    if (name !== undefined) {
      await Deployment.updateMany(
        { serviceId: service._id, createdBy: req.user._id },
        { $set: { serviceName: service.name } }
      );
    }

    res.json({
      ...service.toObject(),
      deploymentCount,
      environmentLocked: deploymentCount > 0
    });
  } catch (error) {
    next(error);
  }
};

exports.deleteService = async (req, res, next) => {
  try {
    const service = await Service.findOne({ _id: req.params.id, createdBy: req.user._id });
    if (!service) {
      return res.status(404).json({ message: "Service not found." });
    }

    const deploymentCount = await Deployment.countDocuments({
      serviceId: service._id,
      createdBy: req.user._id
    });

    if (deploymentCount > 0) {
      return res.status(409).json({
        message: "Cannot delete a service that has deployments. Delete its unassessed deployments first."
      });
    }

    await service.deleteOne();
    res.json({ message: "Service deleted successfully." });
  } catch (error) {
    next(error);
  }
};
