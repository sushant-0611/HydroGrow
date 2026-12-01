const asyncHandler = require("../utils/asyncHandler");
const ApiError = require("../utils/ApiError");
const SensorReading = require("../models/SensorReading");
const sensorService = require("../services/sensorService");
const growthService = require("../services/growthService");
const UserCrop = require("../models/UserCrop");
const Crop = require("../models/Crop");
const AutomationRule = require("../models/AutomationRule");
const Alert = require("../models/Alert");

const ingestReading = asyncHandler(async (req, res) => {
  const payload = req.body || {};

  const result = await sensorService.saveReading({
    payload,
    userId: req.user ? req.user._id : null,
  });

  res.status(201).json({
    success: true,
    message: "Reading stored.",
    reading: result.reading,
    status: result.status,
    findings: result.findings,
    triggeredRules: result.triggeredRules.map((rule) => rule.name),
  });
});

const ingestBatch = asyncHandler(async (req, res) => {
  const { readings } = req.body || {};

  if (!Array.isArray(readings) || readings.length === 0) {
    throw new ApiError(400, "readings array is required.");
  }

  let stored = 0;

  for (const payload of readings.slice(0, 100)) {
    await sensorService.saveReading({
      payload,
      userId: req.user ? req.user._id : null,
    });

    stored += 1;
  }

  res.status(201).json({ success: true, message: `${stored} readings stored.` });
});

const latest = asyncHandler(async (req, res) => {
  const deviceId = req.query.deviceId || "HYDROGROW-SIM-001";

  const reading = await sensorService.getLatestReading(deviceId);

  res.status(200).json({ success: true, reading });
});

const history = asyncHandler(async (req, res) => {
  const deviceId = req.query.deviceId || "HYDROGROW-SIM-001";

  const readings = await sensorService.getHistory({
    deviceId,
    hours: req.query.hours || 24,
    limit: req.query.limit || 500,
    cropKey: req.query.cropKey || "",
  });

  res.status(200).json({
    success: true,
    count: readings.length,
    readings,
  });
});

const deviceStats = asyncHandler(async (req, res) => {
  const deviceId = req.query.deviceId || "HYDROGROW-SIM-001";

  const [readingCount, openAlerts, ruleCount, activeCrops] = await Promise.all([
    SensorReading.countDocuments({ deviceId }),
    Alert.countDocuments({ deviceId, isResolved: false }),
    AutomationRule.countDocuments({ deviceId }),
    UserCrop.countDocuments({
      "device.deviceId": deviceId,
      isActive: true,
    }),
  ]);

  res.status(200).json({
    success: true,
    stats: {
      deviceId,
      readingCount,
      openAlerts,
      ruleCount,
      activeCrops,
    },
  });
});

/* The crop the grower is currently viewing on the dashboard is
   carried by the latest device reading. The hardware unit asks
   this endpoint to mirror that selection, including the full
   farm crop list shown on the dashboard. */
const formatFarmCrop = (userCrop, image = "") => {
  const growth = growthService.buildCropGrowth({
    plantingDate: userCrop.plantingDate,
    growthCycle: userCrop.growthCycle,
    harvestStart: userCrop.harvestStart,
    cropKey: userCrop.cropKey,
  });

  return {
    id: userCrop.cropKey,
    code: userCrop.cropKey,
    name: userCrop.name,
    scientificName: userCrop.scientificName || "",
    farmUnit: userCrop.farmUnit || "",
    plantCount: userCrop.plantCount || 0,
    status: userCrop.status || "healthy",
    day: growth.currentDay,
    stage: growth.stageName,
    image: image || "",
  };
};

const activeCrop = asyncHandler(async (req, res) => {
  const deviceId = req.query.deviceId || "HYDROGROW-SIM-001";

  const reading = await SensorReading.findOne({
    deviceId,
    cropName: { $ne: "" },
  }).sort({ timestamp: -1 });

  let userId = reading ? reading.userId : null;

  let crop = reading && reading.cropId
    ? await Crop.findById(reading.cropId)
    : null;

  let selected = null;

  if (crop && userId) {
    selected = await UserCrop.findOne({
      userId,
      cropKey: crop.cropId,
      isActive: true,
    });
  }

  if (!crop) {
    selected = await UserCrop.findOne({
      "device.deviceId": deviceId,
      isActive: true,
    }).sort({ updatedAt: -1 });

    if (selected && selected.cropRef) {
      crop = await Crop.findById(selected.cropRef);
    }

    if (selected) {
      userId = selected.userId;
    }
  }

  const crops = userId
    ? (
        await UserCrop.find({
          userId,
          isActive: true,
        })
          .sort({ createdAt: 1 })
          .populate("cropRef", "image")
      ).map((userCrop) =>
        formatFarmCrop(userCrop, userCrop.cropRef?.image || "")
      )
    : [];

  if (!crop) {
    return res.status(200).json({
      success: true,
      crop: null,
      crops,
    });
  }

  res.status(200).json({
    success: true,
    crop: {
      code: crop.cropId,
      name: crop.name,
      readingAt: reading ? reading.timestamp : null,
      image: crop.image || "",
      ...(selected
        ? formatFarmCrop(selected, crop.image || "")
        : {}),
    },
    crops,
  });
});

module.exports = {
  ingestReading,
  ingestBatch,
  latest,
  history,
  deviceStats,
  activeCrop,
};
