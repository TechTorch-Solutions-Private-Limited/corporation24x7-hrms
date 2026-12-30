// Correct 2026-12-18 attendance for employee 6a4f817eaefa81a0f12f7543.
// Defaults: 10:00-19:00 IST. Dry run unless --apply is provided.
//
// Usage (from Backend):
//   node scripts/FixattendanceDecember18Single.js
//   node scripts/FixattendanceDecember18Single.js --apply
//
// Existing records are backed up before replacement; every correction is
// written to attendance_admin_corrections_log.
const path = require("path");
const mongoose = require("mongoose");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

const Attendance = require("../Models/attendance.model");
const User = require("../Models/user.model");
const Leave = require("../Models/leave.model");
const Shift = require("../Models/shift.model");
const { startOfISTDay, toISTKey } = require("../utils/Istdate.utils");
const { evaluateCheckinWindow } = require("../utils/shift.utils");
const { computeLateStanding } = require("../utils/Laterule.utils");
const { resolveLeaveDayOverride } = require("../utils/Leavelwpday.utils");
const { recomputeSummaries } = require("./Reconcileattendancesummaryleaveaware");

const EMPLOYEE_ID = "6a4f817eaefa81a0f12f7543";
const DATE = "2026-12-18";
const CHECK_IN = "10:00";
const CHECK_OUT = "19:00";
const BACKUP_COLLECTION = "attendance_backup_before_dec18_time_fix";
const CORRECTION_LOG_COLLECTION = "attendance_admin_corrections_log";
const APPLY = process.argv.includes("--apply");

const makeISTTime = (dayStart, time) => {
  const [hours, minutes] = time.split(":").map(Number);
  return new Date(dayStart.getTime() + (hours * 60 + minutes) * 60_000);
};

const formatIST = (date) =>
  date
    ? `${new Date(date).toLocaleString("en-IN", {
        timeZone: "Asia/Kolkata",
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      })} IST`
    : "-";

const timestampGuard = (field, value) =>
  value == null
    ? { $or: [{ [field]: { $exists: false } }, { [field]: null }] }
    : { [field]: value };

const findShift = async (user, record) => {
  const assignedShiftId = record?.shift || user.shift;
  const assignedShift = assignedShiftId
    ? await Shift.findOne({
        _id: assignedShiftId,
        organisation_id: user.organisation_id,
      }).lean()
    : null;
  if (assignedShift) return assignedShift;

  const defaultShift = await Shift.findOne({
    organisation_id: user.organisation_id,
    isDefault: true,
  }).lean();
  if (!defaultShift) throw new Error("No assigned or default shift found for this employee.");
  return defaultShift;
};

const run = async () => {
  if (!process.env.LINK) throw new Error("Missing LINK in Backend/.env");

  const user = await User.findById(EMPLOYEE_ID)
    .select("organisation_id shift role")
    .lean();
  if (!user) throw new Error(`Employee account ${EMPLOYEE_ID} was not found.`);
  if (!user.organisation_id || user.role !== "employee") {
    throw new Error("Expected an employee account with an organisation.");
  }

  const dayStart = startOfISTDay(new Date(`${DATE}T00:00:00+05:30`));
  if (toISTKey(dayStart) !== DATE) throw new Error(`Invalid attendance date: ${DATE}`);
  const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);
  const checkIn = makeISTTime(dayStart, CHECK_IN);
  const checkOut = makeISTTime(dayStart, CHECK_OUT);
  if (checkOut <= checkIn) throw new Error("Check-out must be later than check-in.");

  const approvedLeaves = await Leave.find({
    employee: user._id,
    startDate: { $lte: dayStart },
    endDate: { $gte: dayStart },
    status: { $in: ["approved_manager", "approved_reporting_manager", "approved_admin"] },
  }).select("leaveType lwpDays startDate endDate").lean();
  if (approvedLeaves.length !== 1 || approvedLeaves[0].leaveType !== "half_day_el") {
    throw new Error("Expected exactly one approved half-day EL covering this date; refusing to apply.");
  }
  const leaveOverride = resolveLeaveDayOverride(approvedLeaves[0], dayStart);
  if (!leaveOverride.isPaidForThisDate) {
    throw new Error("The half-day EL is not paid for this date; refusing to count it as a full day.");
  }

  const records = await Attendance.find({
    employee: EMPLOYEE_ID,
    date: { $gte: dayStart, $lt: dayEnd },
  }).lean();
  if (records.length > 1) {
    throw new Error(`Found ${records.length} attendance records; refusing to choose one.`);
  }

  const record = records[0] || null;
  if (record && record.source === "field") {
    throw new Error("This employee has a field-duty record; refusing to overwrite field attendance.");
  }
  if (
    record &&
    String(record.organisation_id) !== String(user.organisation_id)
  ) {
    throw new Error("Existing attendance belongs to a different organisation.");
  }

  const shift = await findShift(user, record);
  const { isLate, lateMinutes } = evaluateCheckinWindow(shift, checkIn);
  const { lateCountInMonth, latePenalty } = await computeLateStanding({
    organisation_id: user.organisation_id,
    employee: EMPLOYEE_ID,
    role: "employee",
    date: dayStart,
    isLate,
    lateMinutes,
  });
  const changes = {
    checkIn,
    checkOut,
    status: leaveOverride.status,
    source: "manual",
    shift: shift._id,
    isLate,
    lateMinutes,
    lateCountInMonth,
    latePenalty: !!latePenalty,
  };
  const alreadyCorrect =
    record &&
    new Date(record.checkIn || 0).getTime() === checkIn.getTime() &&
    new Date(record.checkOut || 0).getTime() === checkOut.getTime() &&
    record.status === leaveOverride.status &&
    record.source === "manual" &&
    !!record.isLate === isLate &&
    (record.lateMinutes || 0) === lateMinutes &&
    (record.lateCountInMonth || 0) === lateCountInMonth &&
    !!record.latePenalty === !!latePenalty;

  console.log(`Database: ${mongoose.connection.name}`);
  console.log(`Employee: ${EMPLOYEE_ID}`);
  console.log(`Date: ${DATE} (IST)`);
  console.log(APPLY ? "Mode: APPLY" : "Mode: DRY RUN (no changes)");
  console.log(`Record: ${record ? `${record._id} | ${record.source || "unknown"} | ${record.status}` : "missing (will create)"}`);
  console.log(`Check-in:  ${formatIST(record?.checkIn)} -> ${formatIST(checkIn)}`);
  console.log(`Check-out: ${formatIST(record?.checkOut)} -> ${formatIST(checkOut)}`);
  console.log("Approved leave: half_day_el (paid); worked half + leave half = 1 full day.");
  console.log(`Final attendance status: ${changes.status}`);
  console.log(`Shift: ${shift.name} | late=${isLate} (${lateMinutes} min)`);

  if (alreadyCorrect) {
    console.log("Attendance already matches. Nothing to do.");
    return;
  }
  if (!APPLY) {
    console.log("\nDry run only. Add --apply to save the correction.");
    return;
  }

  let attendanceId;
  if (record) {
    await mongoose.connection.collection(BACKUP_COLLECTION).replaceOne(
      { _id: record._id },
      record,
      { upsert: true }
    );
    const result = await Attendance.updateOne(
      {
        _id: record._id,
        source: record.source,
        status: record.status,
        $and: [
          timestampGuard("checkIn", record.checkIn),
          timestampGuard("checkOut", record.checkOut),
        ],
      },
      { $set: changes }
    );
    if (result.modifiedCount !== 1) {
      throw new Error("Attendance changed after it was read; no correction was applied.");
    }
    attendanceId = record._id;
  } else {
    try {
      const created = await Attendance.create({
        organisation_id: user.organisation_id,
        employee: user._id,
        onModel: "User",
        role: "employee",
        date: dayStart,
        ...changes,
      });
      attendanceId = created._id;
    } catch (error) {
      if (error.code === 11000) {
        throw new Error("An attendance record was created concurrently; no duplicate was added.");
      }
      throw error;
    }
  }

  try {
    await mongoose.connection.collection(CORRECTION_LOG_COLLECTION).insertOne({
      action: record ? "attendance_overwritten" : "attendance_created",
      attendanceId,
      employee: user._id,
      role: "employee",
      date: dayStart,
      checkIn,
      checkOut,
      source: "manual",
      previousRecord: record,
      at: new Date(),
      by: "scripts/FixattendanceDecember18Single.js",
    });
  } catch (error) {
    throw new Error(`Attendance was saved, but correction audit logging failed: ${error.message}`);
  }

  try {
    await recomputeSummaries(true, null, {
      employeeId: String(user._id),
      role: "employee",
      months: ["2026-12"],
    });
  } catch (error) {
    throw new Error(`Attendance was saved, but summary reconciliation failed: ${error.message}`);
  }

  console.log(`Saved and reconciled attendance for ${EMPLOYEE_ID}.`);
  console.log(`Backup: ${BACKUP_COLLECTION} | Audit: ${CORRECTION_LOG_COLLECTION}`);
  console.log("Leave balance and already-generated payroll documents were not changed.");
};

mongoose
  .connect(process.env.LINK)
  .then(run)
  .catch((error) => {
    console.error("Attendance correction failed:", error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
