/* =========================================================
   DEMO SEED — four crops at four lifecycle stages
   Lettuce   → day 4   (Seedling, schedule-based)
   Spinach   → day 18  (Vegetative, schedule-based)
   Tomato    → day 90  (Fruiting, photo-verified)
   Capsicum  → day 110 (Mature / harvest ready, photo-verified)

   Also seeds 72 h of per-crop sensor history, alerts,
   automation rules and growth verifications so every page
   (dashboard, farm, monitoring, alerts, analytics, sensor
   history, automation) has coherent data for the demo.

   Run: node scripts/demoSeed.js
   ========================================================= */

require("dotenv").config();

const mongoose = require("mongoose");

const User = require("../models/User");
const UserCrop = require("../models/UserCrop");
const GrowthRecord = require("../models/GrowthRecord");
const SensorReading = require("../models/SensorReading");
const Alert = require("../models/Alert");
const AutomationRule = require("../models/AutomationRule");
const growthService = require("../services/growthService");
const thresholdService = require("../services/thresholdService");
const alertService = require("../services/alertService");

const DEVICE_ID = "HYDROGROW-SIM-001";
const DEMO_EMAIL = "hydrogrow@hydrogrow.app";
const DEMO_USERNAME = "hydrogrow";

/* Farm crops the demo story needs, with setup defaults. */
const DEMO_FARM_SETUP = {
  HG001: { farmUnit: "NFT Rack 1", plantCount: 24, notes: "Demo lettuce bed — NFT channels." },
  HG002: { farmUnit: "DWC Bed 2", plantCount: 16, notes: "Baby spinach — DWC bed." },
  HG012: { farmUnit: "Dutch Bucket 3", plantCount: 12, notes: "Tomato — photo growth verification." },
  HG014: { farmUnit: "Dutch Bucket 4", plantCount: 10, notes: "Capsicum — photo growth verification." },
};

const HOUR = 60 * 60 * 1000;

const localDate = (date) => {
  const y = date.getFullYear();

  const m = String(date.getMonth() + 1).padStart(2, "0");

  const d = String(date.getDate()).padStart(2, "0");

  return `${y}-${m}-${d}`;
};

const plantingDateForDay = (targetDay) => {
  const date = new Date();

  date.setHours(0, 0, 0, 0);

  date.setDate(date.getDate() - (targetDay - 1));

  return localDate(date);
};

const midpoint = (range, fallback) => {
  const parsed = thresholdService.parseRange(range);

  return parsed ? (parsed.min + parsed.max) / 2 : fallback;
};

const baseSensorsFor = (requirements = {}) => ({
  ph: Number(midpoint(requirements.ph, 6.1).toFixed(2)),
  ec: Number(midpoint(requirements.ec, 1.4).toFixed(2)),
  temperature: Number(midpoint(requirements.temperature, 22).toFixed(1)),
  humidity: Number(midpoint(requirements.humidity, 65).toFixed(0)),
  ppfd: Number(midpoint(requirements.ppfd, 300).toFixed(0)),
  moisture: 70,
  nitrogen: 118,
  phosphorus: 52,
  potassium: 172,
});

const wobble = (index, phase, amplitude) =>
  Math.sin(index * 0.9 + phase) * amplitude;

const round = (value, decimals) => {
  const factor = 10 ** decimals;

  return Math.round(value * factor) / factor;
};

const buildReadingSensors = (base, index, cropKey) => {
  const sensors = {
    ph: round(base.ph + wobble(index, 1, 0.12), 2),
    ec: round(base.ec + wobble(index, 2, 0.08), 2),
    temperature: round(base.temperature + wobble(index, 3, 1.2), 1),
    humidity: round(base.humidity + wobble(index, 4, 3), 0),
    ppfd: Math.max(
      80,
      round(base.ppfd + wobble(index, 5, 25), 0)
    ),
    moisture: round(base.moisture + wobble(index, 6, 4), 0),
    nitrogen: round(base.nitrogen + wobble(index, 7, 8), 0),
    phosphorus: round(base.phosphorus + wobble(index, 8, 5), 0),
    potassium: round(base.potassium + wobble(index, 9, 10), 0),
  };

  /* Lettuce had a short water-level dip ~30 h ago. */
  if (cropKey === "HG001" && index >= 28 && index <= 30) {
    sensors.moisture = [52, 51, 52][index - 28];
  }

  /* Tomato potassium is trending low over the last hours. */
  if (cropKey === "HG012" && index <= 2) {
    sensors.potassium = 112;
  }

  return sensors;
};

(async () => {
  await mongoose.connect(process.env.MONGODB_URI);

  const user =
    (await User.findOne({ email: DEMO_EMAIL })) ||
    (await User.findOne({ username: DEMO_USERNAME }));

  if (!user) {
    throw new Error(
      `Demo user not found (${DEMO_EMAIL} / ${DEMO_USERNAME}). Run npm run seed first.`
    );
  }

  /* Ensure every crop in the demo story exists on the farm. */

  for (const [cropKey, setup] of Object.entries(DEMO_FARM_SETUP)) {
    const existing = await UserCrop.findOne({
      userId: user._id,
      cropKey,
      isActive: true,
    });

    if (existing) {
      continue;
    }

    const crop = await Crop.findOne({ cropId: cropKey });

    if (!crop) {
      throw new Error(`Knowledge crop ${cropKey} missing. Run npm run seed first.`);
    }

    const profile = crop.profile || {};

    await UserCrop.create({
      userId: user._id,
      cropKey: crop.cropId,
      cropRef: crop._id,
      name: crop.name,
      category: crop.category,
      scientificName: crop.scientificName,
      cropType: crop.cropType,
      hydroponicSystem: crop.recommendedSystem,
      growthCycle: profile.growthCycle || "",
      harvestStart: profile.harvestStart || "",
      difficulty: profile.difficulty || "",
      demand: profile.demand || "",
      phase: profile.phase || "",
      description: crop.description || profile.description || "",
      harvestGuidance: profile.harvestGuidance || "",
      requirements: {
        ph: profile.ph || "",
        ec: profile.ec || "",
        temperature: profile.temperature || "",
        humidity: profile.humidity || "",
        photoperiod: profile.photoperiod || "",
        ppfd: profile.ppfd || "",
      },
      farmUnit: setup.farmUnit,
      plantCount: setup.plantCount,
      plantingDate: localDate(new Date()),
      notes: setup.notes,
      device: {
        deviceId: DEVICE_ID,
        source: "INPUT_SIMULATOR",
        connected: false,
        lastUpdate: null,
      },
    });

    console.log(`Farm crop created: ${cropKey} ${crop.name}`);
  }

  const farmCrops = await UserCrop.find({
    userId: user._id,
    isActive: true,
    cropKey: { $in: Object.keys(DEMO_FARM_SETUP) },
  }).sort({ createdAt: 1 });

  if (farmCrops.length !== 4) {
    throw new Error(
      `Expected 4 demo farm crops, found ${farmCrops.length}.`
    );
  }

  const byKey = new Map(farmCrops.map((crop) => [crop.cropKey, crop]));

  const plan = {
    HG001: { day: 4, verification: null },
    HG002: { day: 18, verification: null },
    HG012: { day: 90, verification: { stage: 4, confidence: 96 } },
    HG014: { day: 110, verification: { stage: 5, confidence: 98 } },
  };

  /* ---------------------------------------------
     CLEAN PREVIOUS DEMO DATA
     --------------------------------------------- */

  await Promise.all([
    SensorReading.deleteMany({ userId: user._id }),
    Alert.deleteMany({ userId: user._id }),
    GrowthRecord.deleteMany({ userId: user._id }),
    AutomationRule.deleteMany({ userId: user._id }),
  ]);

  const now = new Date();

  /* ---------------------------------------------
     PLANTING DATES + PHOTO VERIFICATIONS
     --------------------------------------------- */

  for (const [cropKey, target] of Object.entries(plan)) {
    const farmCrop = byKey.get(cropKey);

    if (!farmCrop) {
      throw new Error(`Farm crop ${cropKey} missing.`);
    }

    farmCrop.plantingDate = plantingDateForDay(target.day);

    farmCrop.device = {
      ...(farmCrop.device ? farmCrop.device.toObject() : {}),
      deviceId: DEVICE_ID,
      source: "INPUT_SIMULATOR",
      connected: true,
      lastUpdate: now,
    };

    farmCrop.markModified("device");

    let verification = null;

    if (target.verification) {
      const growthBefore = growthService.buildCropGrowth({
        plantingDate: farmCrop.plantingDate,
        growthCycle: farmCrop.growthCycle,
        harvestStart: farmCrop.harvestStart,
        cropKey,
      });

      verification = await GrowthRecord.create({
        userId: user._id,
        cropId: farmCrop._id,
        deviceId: DEVICE_ID,
        cropKey,
        cropName: farmCrop.name,
        stage: target.verification.stage,
        stageName: growthService.stageNameFor(target.verification.stage),
        confidence: target.verification.confidence,
        expectedStage: growthBefore.scheduleStage,
        expectedStageName: growthBefore.scheduleStageName,
        dayNumber: growthBefore.currentDay,
        status: growthService.growthStatusFor(
          target.verification.stage,
          growthBefore.scheduleStage
        ),
        source: "PHOTO_ANALYSIS",
        verifiedAt: new Date(now.getTime() - 3 * HOUR),
      });
    }

    farmCrop.growth = growthService.buildCropGrowth({
      plantingDate: farmCrop.plantingDate,
      growthCycle: farmCrop.growthCycle,
      harvestStart: farmCrop.harvestStart,
      cropKey,
      verification,
    });

    farmCrop.markModified("growth");

    if (cropKey === "HG014") {
      farmCrop.automation = {
        ...(farmCrop.automation ? farmCrop.automation.toObject() : {}),
        lastAction: "Night irrigation → PUMP_ON",
        lastActionAt: new Date(now.getTime() - 22 * HOUR),
      };

      farmCrop.markModified("automation");
    }

    await farmCrop.save();

    console.log(
      `${farmCrop.name.padEnd(24)} day ${farmCrop.growth.currentDay} · ` +
        `${farmCrop.growth.progressPercent}% · ${farmCrop.growth.currentStage} ` +
        `(${farmCrop.growth.source}${verification ? ` ${verification.confidence}%` : ""
        }) · harvestReady=${farmCrop.growth.harvestReady}`
    );
  }

  /* ---------------------------------------------
     SENSOR HISTORY — 72 hours per crop
     --------------------------------------------- */

  const readingDocs = [];

  for (const farmCrop of farmCrops) {
    const requirements = farmCrop.requirements
      ? farmCrop.requirements.toObject()
      : {};

    const base = baseSensorsFor(requirements);

    for (let index = 72; index >= 0; index -= 1) {
      const sensors = buildReadingSensors(base, index, farmCrop.cropKey);

      const findings = thresholdService.evaluateReading(sensors, requirements);

      const status = thresholdService.overallStatus(findings);

      readingDocs.push({
        userId: user._id,
        deviceId: DEVICE_ID,
        cropId: farmCrop.cropRef,
        cropKey: farmCrop.cropKey,
        cropName: farmCrop.name,
        sensors,
        status,
        statusReasons: findings.map((item) => item.message),
        source: "INPUT_SIMULATOR",
        timestamp: new Date(now.getTime() - index * HOUR),
      });
    }
  }

  await SensorReading.insertMany(readingDocs);

  console.log(`\nSensor readings seeded: ${readingDocs.length}`);

  /* ---------------------------------------------
     ALERTS
     --------------------------------------------- */

  const alertDocs = [
    {
      userId: user._id,
      deviceId: DEVICE_ID,
      cropId: byKey.get("HG001")._id,
      type: "SENSOR",
      severity: "WARNING",
      title: "Water level out of range",
      message:
        "Water level was 51% — target range 55–85% (below the ideal band).",
      sensor: "moisture",
      value: 51,
      isRead: true,
      isResolved: true,
      createdAt: new Date(now.getTime() - 30 * HOUR),
      resolvedAt: new Date(now.getTime() - 27 * HOUR),
    },
    {
      userId: user._id,
      deviceId: DEVICE_ID,
      cropId: byKey.get("HG002")._id,
      type: "SENSOR",
      severity: "INFO",
      title: "pH adjusted to target band",
      message:
        "Spinach pH was 5.4 and is now stable at 6.4 after dosing.",
      sensor: "ph",
      value: 6.4,
      isRead: true,
      isResolved: true,
      createdAt: new Date(now.getTime() - 65 * HOUR),
      resolvedAt: new Date(now.getTime() - 63 * HOUR),
    },
    {
      userId: user._id,
      deviceId: DEVICE_ID,
      cropId: byKey.get("HG012")._id,
      type: "SENSOR",
      severity: "CRITICAL",
      title: "Temperature critical",
      message:
        "Canopy temperature reached 33.4°C — target range 18–27°C (above the ideal band).",
      sensor: "temperature",
      value: 33.4,
      isRead: true,
      isResolved: true,
      createdAt: new Date(now.getTime() - 50 * HOUR),
      resolvedAt: new Date(now.getTime() - 49 * HOUR),
    },
    {
      userId: user._id,
      deviceId: DEVICE_ID,
      cropId: byKey.get("HG012")._id,
      type: "CROP",
      severity: "WARNING",
      title: "Calcium check recommended",
      message:
        "Tomato is in the fruiting stage — verify calcium dosing and EC stability to avoid blossom-end rot.",
      sensor: "",
      value: null,
      isRead: false,
      isResolved: false,
      createdAt: new Date(now.getTime() - 4 * HOUR),
    },
    {
      userId: user._id,
      deviceId: DEVICE_ID,
      cropId: byKey.get("HG014")._id,
      type: "CROP",
      severity: "INFO",
      title: "Harvest window open",
      message:
        "Capsicum has reached maturity. Harvest within 5–7 days for best fruit quality.",
      sensor: "",
      value: null,
      isRead: false,
      isResolved: false,
      createdAt: new Date(now.getTime() - 2 * HOUR),
    },
    {
      userId: user._id,
      deviceId: DEVICE_ID,
      cropId: byKey.get("HG014")._id,
      type: "AUTOMATION",
      severity: "INFO",
      title: "Automation triggered: Night irrigation",
      message:
        "moisture was 58 (less than 65). Action: PUMP_ON for 6 minutes.",
      sensor: "moisture",
      value: 58,
      isRead: true,
      isResolved: true,
      createdAt: new Date(now.getTime() - 22 * HOUR),
      resolvedAt: new Date(now.getTime() - 22 * HOUR + 6 * 60 * 1000),
    },
  ];

  await Alert.insertMany(alertDocs);

  for (const farmCrop of farmCrops) {
    await alertService.syncCropAlertSummary(farmCrop._id);
  }

  console.log(`Alerts seeded: ${alertDocs.length}`);

  /* ---------------------------------------------
     AUTOMATION RULES
     --------------------------------------------- */

  await AutomationRule.insertMany([
    {
      name: "Low moisture irrigation",
      userId: user._id,
      deviceId: DEVICE_ID,
      sensor: "moisture",
      condition: "LESS_THAN",
      threshold: 55,
      action: "PUMP_ON",
      enabled: true,
      lastTriggeredAt: new Date(now.getTime() - 22 * HOUR),
    },
    {
      name: "High temperature ventilation",
      userId: user._id,
      deviceId: DEVICE_ID,
      sensor: "temperature",
      condition: "GREATER_THAN",
      threshold: 30,
      action: "FAN_ON",
      enabled: true,
    },
    {
      name: "Low light supplement",
      userId: user._id,
      deviceId: DEVICE_ID,
      sensor: "ppfd",
      condition: "LESS_THAN",
      threshold: 250,
      action: "LIGHT_ON",
      enabled: true,
    },
    {
      name: "Low EC nutrient dosing",
      userId: user._id,
      deviceId: DEVICE_ID,
      sensor: "ec",
      condition: "LESS_THAN",
      threshold: 1.2,
      action: "ALERT",
      enabled: true,
    },
  ]);

  console.log("Automation rules seeded: 4");

  await mongoose.disconnect();

  console.log("\nDemo data ready.");
})().catch(async (error) => {
  console.error(error);

  try {
    await mongoose.disconnect();
  } catch {
    // ignore
  }

  process.exit(1);
});
