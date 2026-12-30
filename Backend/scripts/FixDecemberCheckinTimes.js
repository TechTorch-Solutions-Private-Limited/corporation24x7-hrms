// Correct check-in timestamps and rederive late tracking for one employee
// on two IST dates, then rebuild that employee's December attendance summary.
//
// Usage (from Backend):
//   node scripts/FixDecemberCheckinTimes.js
//   node scripts/FixDecemberCheckinTimes.js --apply
//   node scripts/FixDecemberCheckinTimes.js <employeeId> --apply
//
// Dry run is the default. Before applying, the original attendance document
// is preserved in attendance_backup_before_december_checkin_time_fix.
// Late fields and status are recalculated from the stored shift and existing
// attendance rules. Leave balances and generated payroll are not changed.
const path = require("path");
const mongoose = require("mongoose");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

const Attendance = require("../Models/attendance.model");
const Shift = require("../Models/shift.model");
const { istDateFromYMD, toISTKey, getISTDateParts } = require("../utils/Istdate.utils");
const { evaluateCheckinWindow, resolveEmployeeShift } = require("../utils/shift.utils");
const { recomputeLatePenalties } = require("../utils/Laterule.utils");
const { recomputeSummaries } = require("./Reconcileattendancesummaryleaveaware");

const DEFAULT_EMPLOYEE_ID = "6a4fcbe1a0a9ab5ebcdf1ac9";
const BACKUP_COLLECTION = "attendance_backup_before_december_checkin_time_fix";
const FIXES = [
  { date: "2026-12-07", time: "10:00" },
  { date: "2026-12-16", time: "10:02" },
];
const APPLY = process.argv.includes("--apply");
const positional = process.argv.slice(2).filter((arg) => !arg.startsWith("--"));
const employeeId = positional[0] || DEFAULT_EMPLOYEE_ID;

const parseDate = (dateKey) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) throw new Error(`Invalid date: ${dateKey}`);
  const dayStart = istDateFromYMD(Number(match[1]), Number(match[2]), Number(match[3]));
  if (toISTKey(dayStart) !== dateKey) throw new Error(`Invalid date: ${dateKey}`);
  return dayStart;
};

const makeISTTime = (dayStart, time) => {
  const match = /^(\d{2}):(\d{2})$/.exec(time);
  if (!match || Number(match[1]) > 23 || Number(match[2]) > 59) {
    throw new Error(`Invalid time: ${time}`);
  }
  return new Date(dayStart.getTime() + (Number(match[1]) * 60 + Number(match[2])) * 60_000);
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

const run = async () => {
  if (!process.env.LINK) throw new Error("Missing LINK in Backend/.env");
  if (!mongoose.isValidObjectId(employeeId)) throw new Error("Invalid employeeId.");

  const plans = [];
  for (const fix of FIXES) {
    const dayStart = parseDate(fix.date);
    const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);
    const records = await Attendance.find({
      employee: employeeId,
      date: { $gte: dayStart, $lt: dayEnd },
    }).lean();

    if (records.length !== 1) {
      throw new Error(
        records.length === 0
          ? `No attendance record found for ${fix.date}.`
          : `Found ${records.length} attendance records for ${fix.date}; refusing to choose one.`
      );
    }
    if (!records[0].checkIn) throw new Error(`The ${fix.date} record has no check-in to correct.`);

    const record = records[0];
    const shift = (record.shift && await Shift.findById(record.shift).lean()) ||
      await resolveEmployeeShift({}, record.organisation_id);
    const newCheckIn = makeISTTime(dayStart, fix.time);
    const checkinWindow = evaluateCheckinWindow(shift, newCheckIn);
    if (!checkinWindow.allowed) throw new Error(`The ${fix.date} check-in is outside the allowed shift window.`);

    plans.push({
      date: fix.date,
      record,
      newCheckIn,
      isLate: checkinWindow.isLate,
      lateMinutes: checkinWindow.lateMinutes,
    });
  }

  console.log(`Database: ${mongoose.connection.name}`);
  console.log(`Employee: ${employeeId}`);
  console.log(APPLY ? "Mode: APPLY" : "Mode: DRY RUN (no changes)");
  plans.forEach(({ date, record, newCheckIn, isLate, lateMinutes }) => {
    console.log(
      `${date}: ${formatIST(record.checkIn)} -> ${formatIST(newCheckIn)} ` +
      `| isLate ${record.isLate ? `yes (${record.lateMinutes || 0}m)` : "no"} -> ` +
      `${isLate ? `yes (${lateMinutes}m)` : "no"}`
    );
  });

  if (!APPLY) {
    console.log("\nDry run only. Add --apply to update timestamps and recalculate late tracking.");
    return;
  }

  const appliedDates = [];
  for (const { date, record, newCheckIn, isLate, lateMinutes } of plans) {
    await mongoose.connection.collection(BACKUP_COLLECTION).updateOne(
      { _id: record._id },
      { $setOnInsert: record },
      { upsert: true }
    );

    const result = await Attendance.updateOne(
      { _id: record._id, checkIn: record.checkIn },
      {
        $set: {
          checkIn: newCheckIn,
          isLate,
          lateMinutes,
          lateCountInMonth: 0,
          latePenalty: false,
        },
      },
      { timestamps: false }
    );
    if (result.matchedCount !== 1) {
      throw new Error(
        `The ${date} record changed after it was read. Already updated: ${appliedDates.join(", ") || "none"}.`
      );
    }
    appliedDates.push(date);
  }

  const { year, month } = getISTDateParts(parseDate("2026-12-01"));
  const rangeStart = istDateFromYMD(year, month, 1);
  const rangeEndExclusive = istDateFromYMD(year + (month === 12 ? 1 : 0), month === 12 ? 1 : month + 1, 1);

  try {
    await recomputeLatePenalties({
      rangeStart,
      rangeEndExclusive,
      organisation_id: plans[0].record.organisation_id,
      employee: employeeId,
    });
    await recomputeSummaries(true, null, {
      employeeId,
      role: plans[0].record.role,
      months: [`${year}-${month}`],
    });
  } catch (error) {
    throw new Error(
      `Check-ins were saved (${appliedDates.join(", ")}), but late/summary recalculation failed: ${error.message}`
    );
  }

  for (const { date, record } of plans) {
    const updated = await Attendance.findById(record._id)
      .select("checkIn isLate lateMinutes lateCountInMonth latePenalty status")
      .lean();
    console.log(
      `${date}: check-in ${formatIST(updated.checkIn)} | ` +
      `isLate=${updated.isLate} lateMinutes=${updated.lateMinutes} ` +
      `lateCountInMonth=${updated.lateCountInMonth} latePenalty=${updated.latePenalty} ` +
      `status=${updated.status}`
    );
  }
  console.log(`Original records backed up in ${BACKUP_COLLECTION}.`);
  console.log("Late flags/counts and December attendance summary were recalculated using shift rules.");
  console.log("LeaveBalance.lwp and already-generated payroll documents were not changed.");
};

mongoose
  .connect(process.env.LINK)
  .then(run)
  .catch((error) => {
    console.error("Check-in correction failed:", error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
