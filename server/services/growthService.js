const thresholdService = require("./thresholdService");

/* =========================================================
   PER-CROP GROWTH
   The stage shown for every farm crop is built here:
   - Tomato (HG012) and Capsicum (HG014) have a trained
     photo classifier, so the latest verified stage wins.
   - Every other crop follows its planting date schedule.
   Each crop is computed independently.
   ========================================================= */

const GROWTH_STAGE_NAMES = [
  "Seedling",
  "Vegetative",
  "Flowering",
  "Fruiting",
  "Mature",
];

const PHOTO_VERIFIED_CROPS = ["HG012", "HG014"];

const DEFAULT_CYCLE_DAYS = 45;

const clampStage = (value) => {
  const stage = Math.round(Number(value));

  if (!Number.isFinite(stage)) {
    return 1;
  }

  return Math.min(Math.max(stage, 1), 5);
};

const stageNameFor = (stage) =>
  GROWTH_STAGE_NAMES[clampStage(stage) - 1];

const stageFromProgress = (progress) => {
  const ratio = Number(progress);

  if (!Number.isFinite(ratio) || ratio < 0.12) {
    return 1;
  }

  if (ratio < 0.4) {
    return 2;
  }

  if (ratio < 0.65) {
    return 3;
  }

  if (ratio < 0.85) {
    return 4;
  }

  return 5;
};

const growthStatusFor = (stage, expectedStage) => {
  if (!expectedStage || stage === expectedStage) {
    return "ON_TRACK";
  }

  return stage > expectedStage ? "AHEAD" : "BEHIND";
};

const daysSince = (plantingDate) => {
  if (!plantingDate) {
    return 1;
  }

  const start = new Date(`${plantingDate}T00:00:00`);

  if (Number.isNaN(start.getTime())) {
    return 1;
  }

  return Math.max(
    Math.floor((Date.now() - start.getTime()) / 86400000) + 1,
    1
  );
};

const cycleDaysFor = (growthCycle) => {
  const range = thresholdService.parseRange(growthCycle);

  return range?.max || range?.min || DEFAULT_CYCLE_DAYS;
};

const harvestDaysFor = (harvestStart, cycleDays) => {
  const range = thresholdService.parseRange(harvestStart);

  return (
    range?.min ||
    range?.max ||
    Math.max(Math.round(cycleDays * 0.7), 1)
  );
};

const supportsPhotoVerification = (cropKey) =>
  PHOTO_VERIFIED_CROPS.includes(String(cropKey || "").trim());

const normalizeVerification = (verification, cropKey) => {
  if (
    !verification ||
    !supportsPhotoVerification(cropKey) ||
    verification.stage === undefined ||
    verification.stage === null
  ) {
    return null;
  }

  return verification;
};

const buildCropGrowth = ({
  plantingDate,
  growthCycle,
  harvestStart,
  cropKey = "",
  verification = null,
} = {}) => {
  const cycleDays = cycleDaysFor(growthCycle);

  const harvestDays = harvestDaysFor(harvestStart, cycleDays);

  const currentDay = daysSince(plantingDate);

  const progress = currentDay / cycleDays;

  const expectedStage = stageFromProgress(progress);

  const verified = normalizeVerification(verification, cropKey);

  const activeStage = verified
    ? clampStage(verified.stage)
    : expectedStage;

  return {
    currentDay,

    progressPercent:
      Math.round(Math.min(Math.max(progress, 0), 1) * 1000) / 10,

    currentStage: stageNameFor(activeStage),

    stageIndex: activeStage,

    stageName: stageNameFor(activeStage),

    scheduleStage: expectedStage,

    scheduleStageName: stageNameFor(expectedStage),

    source: verified ? "PHOTO_VERIFICATION" : "SCHEDULE",

    confidence: verified ? verified.confidence ?? null : null,

    verifiedAt: verified ? verified.verifiedAt || null : null,

    expectedStage,

    expectedStageName: stageNameFor(expectedStage),

    status: verified
      ? growthStatusFor(activeStage, expectedStage)
      : "ON_TRACK",

    estimatedDaysRemaining: Math.max(cycleDays - currentDay, 0),

    harvestReady: currentDay >= harvestDays,

    lastUpdated: new Date(),
  };
};

module.exports = {
  GROWTH_STAGE_NAMES,
  PHOTO_VERIFIED_CROPS,
  stageNameFor,
  stageFromProgress,
  growthStatusFor,
  supportsPhotoVerification,
  buildCropGrowth,
};
