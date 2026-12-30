// Rebuild only the December 2026 monthly check-in and punctuality quest
// progress from the employee's attendance records.
//
// Usage (from Backend):
//   node scripts/RebuildDecemberAttendanceQuests.js
//   node scripts/RebuildDecemberAttendanceQuests.js --apply
//   node scripts/RebuildDecemberAttendanceQuests.js <employeeId> --apply
//
// Dry run is the default. This does not directly grant XP or coins; completed
// quests become claimable through the normal gamification flow.
const path = require("path");
const mongoose = require("mongoose");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

const Attendance = require("../Models/attendance.model");
const Shift = require("../Models/shift.model");
const GamProfile = require("../Models/gamification/gamprofile.model");
const QuestProgress = require("../Models/gamification/questprogress.model");
const engine = require("../utils/gamification/engine");
const { istDateFromYMD } = require("../utils/Istdate.utils");
const { evaluateCheckinWindow } = require("../utils/shift.utils");

const YEAR = 2026;
const MONTH = 12;
const PERIOD_KEY = "2026-12";
const DEFAULT_EMPLOYEE_ID = "6a4fcbe1a0a9ab5ebcdf1ac9";
const QUEST_KEYS = ["m_checkins", "m_ontime"];
const BACKUP_COLLECTION = "gamification_questprogress_backup_dec2026_attendance";
const APPLY = process.argv.includes("--apply");
const positional = process.argv.slice(2).filter((arg) => !arg.startsWith("--"));
const employeeId = positional[0] || DEFAULT_EMPLOYEE_ID;

const formatIST = (date) =>
  date
    ? new Date(date).toLocaleString("en-IN", {
        timeZone: "Asia/Kolkata",
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }) + " IST"
    : "-";

const run = async () => {
  if (!process.env.LINK) throw new Error("Missing LINK in Backend/.env");
  if (!mongoose.isValidObjectId(employeeId)) throw new Error("Invalid employeeId.");

  const from = istDateFromYMD(YEAR, MONTH, 1);
  const to = istDateFromYMD(YEAR + (MONTH === 12 ? 1 : 0), MONTH === 12 ? 1 : MONTH + 1, 1);
  const monthRecords = await Attendance.find({
    employee: employeeId,
    date: { $gte: from, $lt: to },
  }).sort({ checkIn: 1 }).lean();
  if (!monthRecords.length) throw new Error(`No attendance records found for ${PERIOD_KEY}.`);

  const ownerModels = [...new Set(monthRecords.map((record) => record.onModel).filter(Boolean))];
  const organisationIds = [...new Set(monthRecords.map((record) => String(record.organisation_id)))];
  if (organisationIds.length !== 1) {
    throw new Error(`Attendance records resolve to ${organisationIds.length} organisations; refusing to guess.`);
  }

  const profiles = await GamProfile.find({
    person: employeeId,
    organisation_id: monthRecords[0].organisation_id,
  }).lean();
  if (profiles.length !== 1) {
    const found = profiles.map((profile) => profile.personKey).join(", ") || "none";
    throw new Error(
      `Expected one gamification profile for this attendance identity; found ${found}. ` +
      `Attendance model(s): ${ownerModels.join(", ") || "unknown"}.`
    );
  }
  const profile = profiles[0];
  if (!ownerModels.includes(profile.personModel)) {
    throw new Error(
      `Attendance owner model(s) (${ownerModels.join(", ") || "unknown"}) do not include ` +
      `gamification profile model (${profile.personModel}); refusing to update another profile's quests.`
    );
  }
  const personModel = profile.personModel;
  const personKey = profile.personKey;
  const role = { User: "employee", Manager: "manager", Admin: "admin" }[personModel];
  if (!role) throw new Error(`Unsupported gamification profile model: ${personModel}.`);

  const [employee, questDocs, attendance] = await Promise.all([
    require(`../Models/${personModel === "Admin" ? "Admin" : personModel.toLowerCase()}.model`)
      .findById(employeeId).select("shift").lean(),
    QuestProgress.find({
      personKey,
      period: "monthly",
      periodKey: PERIOD_KEY,
      questKey: { $in: QUEST_KEYS },
    }).lean(),
    Attendance.find({
      organisation_id: profile.organisation_id,
      employee: employeeId,
      role,
      onModel: personModel,
      date: { $gte: from, $lt: to },
      checkIn: { $exists: true, $ne: null },
      source: { $ne: "agent" },
    }).sort({ checkIn: 1 }).lean(),
  ]);
  if (!employee) throw new Error(`${personModel} account not found.`);
  if (questDocs.length !== QUEST_KEYS.length) {
    throw new Error(
      `Expected both monthly attendance quests for ${PERIOD_KEY}; found ${questDocs.length}.`
    );
  }

  const shiftCache = new Map();
  const getShift = async (record) => {
    const shiftId = record.shift || employee.shift || null;
    const cacheKey = String(shiftId || `default:${record.organisation_id}`);
    if (!shiftCache.has(cacheKey)) {
      const shift = shiftId
        ? await Shift.findById(shiftId).lean()
        : await Shift.findOne({ organisation_id: record.organisation_id, isDefault: true }).lean();
      if (!shift) throw new Error(`No usable shift found for attendance record ${record._id}.`);
      shiftCache.set(cacheKey, shift);
    }
    return shiftCache.get(cacheKey);
  };

  const punctualRecords = [];
  for (const record of attendance) {
    const shift = await getShift(record);
    const evaluated = evaluateCheckinWindow(shift, new Date(record.checkIn));
    if (!evaluated.isLate) punctualRecords.push(record);
  }

  const counts = {
    m_checkins: attendance.length,
    m_ontime: punctualRecords.length,
  };
  const plans = questDocs.map((quest) => {
    const progress = Math.min(counts[quest.questKey], quest.target);
    const reachedAt = (quest.questKey === "m_checkins" ? attendance : punctualRecords)[quest.target - 1];
    const status =
      quest.status === "claimed"
        ? "claimed"
        : progress >= quest.target
          ? "completed"
          : "active";
    const completedAt =
      status === "completed"
        ? quest.completedAt || (reachedAt && reachedAt.checkIn) || new Date()
        : status === "active"
          ? null
          : quest.completedAt;
    return { quest, progress, status, completedAt };
  });

  console.log(`Database: ${mongoose.connection.name}`);
  console.log(`Employee: ${employeeId}`);
  console.log(`Month: ${PERIOD_KEY} (IST)`);
  console.log(APPLY ? "Mode: APPLY" : "Mode: DRY RUN (no changes)");
  console.log(`Eligible check-ins: ${counts.m_checkins}`);
  console.log(`On-time check-ins (re-evaluated using each record's shift): ${counts.m_ontime}`);
  plans.forEach(({ quest, progress, status }) => {
    console.log(
      `${quest.title}: ${quest.progress}/${quest.target} -> ` +
      `${progress}/${quest.target} | ${quest.status} -> ${status}`
    );
  });

  if (!APPLY) {
    console.log("\nDry run only. Add --apply to rebuild the two monthly quest counters.");
    return;
  }

  for (const { quest, progress, status, completedAt } of plans) {
    await mongoose.connection.collection(BACKUP_COLLECTION).updateOne(
      { _id: quest._id },
      { $setOnInsert: quest },
      { upsert: true }
    );
    const updated = await QuestProgress.findOneAndUpdate(
      { _id: quest._id, progress: quest.progress, status: quest.status },
      { $set: { progress, status, completedAt } },
      { returnDocument: "after" }
    ).lean();
    if (!updated) throw new Error(`Quest ${quest.questKey} changed during repair; stopping.`);
  }

  for (const { quest, status } of plans) {
    if (status !== "completed") continue;
    const result = await engine.award({
      organisation_id: profile.organisation_id,
      model: personModel,
      id: employeeId,
      event: "quest_completed",
      dedupeKey: `qc:${quest._id}`,
      meta: { quest: quest.questKey, countOnly: true },
      silent: true,
      force: true,
    });
    if (!result.ok && result.skipped !== "duplicate") {
      console.error(`Quest completion event not recorded for ${quest.questKey}:`, result);
    }
  }

  const finalQuests = await QuestProgress.find({
    _id: { $in: questDocs.map((quest) => quest._id) },
  }).select("questKey title progress target status").lean();
  finalQuests.forEach((quest) => {
    console.log(`${quest.title}: ${quest.progress}/${quest.target} | ${quest.status}`);
  });
  console.log(`Backup saved in ${BACKUP_COLLECTION}.`);
  console.log("No XP or coins were granted directly; claim completed goals through the app.");
};

mongoose
  .connect(process.env.LINK)
  .then(run)
  .catch((error) => {
    console.error("Gamification quest rebuild failed:", error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
