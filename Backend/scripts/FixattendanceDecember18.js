// Correct one employee's existing attendance punches for 2026-12-18 (IST).
//
// Defaults: check-in 10:00 IST, check-out 19:00 IST. A blank agent-created
// attendance stub is converted to a manual, present record. The employee's
// December attendance summary is then rebuilt using the existing leave-aware
// rules; approved leave may override the record's final status.
// Leave balances and generated payroll documents are not changed.
//
// Usage (from Backend):
//   node scripts/FixattendanceDecember18.js                 # dry run
//   node scripts/FixattendanceDecember18.js --apply         # save the correction
//   node scripts/FixattendanceDecember18.js <employeeId> --apply
//
// A backup of the original attendance document is saved before applying.
const path = require("path");
const mongoose = require("mongoose");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

const Attendance = require("../Models/attendance.model");
const { startOfISTDay, toISTKey } = require("../utils/Istdate.utils");
const { recomputeSummaries } = require("./Reconcileattendancesummaryleaveaware");

const DATE = "2026-12-18";
const CHECK_IN = "10:00";
const CHECK_OUT = "19:00";
const DEFAULT_EMPLOYEE_ID = "6a4fcbe1a0a9ab5ebcdf1ac9";
const BACKUP_COLLECTION = "attendance_backup_before_dec18_time_fix";
const APPLY = process.argv.includes("--apply");
const positional = process.argv.slice(2).filter((arg) => !arg.startsWith("--"));
const employeeId = positional[0] || DEFAULT_EMPLOYEE_ID;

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

const makeISTTime = (dayStart, time) => {
  const [hours, minutes] = time.split(":").map(Number);
  return new Date(dayStart.getTime() + (hours * 60 + minutes) * 60_000);
};

const timestampGuard = (field, value) =>
  value == null
    ? { $or: [{ [field]: { $exists: false } }, { [field]: null }] }
    : { [field]: value };

const run = async () => {
  if (!process.env.LINK) throw new Error("Missing LINK in Backend/.env");
  if (!mongoose.isValidObjectId(employeeId)) throw new Error("Invalid employeeId.");

  const dayStart = startOfISTDay(new Date(`${DATE}T00:00:00+05:30`));
  if (toISTKey(dayStart) !== DATE) throw new Error(`Invalid attendance date: ${DATE}`);
  const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);
  const newCheckIn = makeISTTime(dayStart, CHECK_IN);
  const newCheckOut = makeISTTime(dayStart, CHECK_OUT);

  console.log(`Database: ${mongoose.connection.name}`);
  console.log(`Employee: ${employeeId}`);
  console.log(`Date: ${DATE} (IST)`);
  console.log(APPLY ? "Mode: APPLY" : "Mode: DRY RUN (no changes)");

  const records = await Attendance.find({
    employee: employeeId,
    date: { $gte: dayStart, $lt: dayEnd },
  }).lean();

  if (records.length !== 1) {
    throw new Error(
      records.length === 0
        ? "No attendance record found for this employee and date."
        : `Found ${records.length} attendance records for this employee and date; refusing to choose one.`
    );
  }

  const record = records[0];
  console.log(`Record: ${record._id} | source=${record.source || "unknown"} | status=${record.status}`);
  console.log(`Check-in:  ${formatIST(record.checkIn)} -> ${formatIST(newCheckIn)}`);
  console.log(`Check-out: ${formatIST(record.checkOut)} -> ${formatIST(newCheckOut)}`);

  const blankAgentStub =
    record.source === "agent" &&
    record.status === "absent" &&
    !record.checkIn &&
    !record.checkOut;
  const completedManualRecord =
    ["manual", "face"].includes(record.source) &&
    record.checkIn &&
    record.checkOut;
  if (!blankAgentStub && !completedManualRecord) {
    throw new Error(
      "Expected either a blank absent agent record or a completed manual/face record; refusing to change this record."
    );
  }
  if (!["employee", "manager", "admin"].includes(record.role)) {
    throw new Error(`Unsupported attendance role "${record.role}".`);
  }
  if (newCheckOut <= newCheckIn) throw new Error("Check-out must be later than check-in.");
  if (
    record.checkIn &&
    record.checkOut &&
    new Date(record.checkIn).getTime() === newCheckIn.getTime() &&
    new Date(record.checkOut).getTime() === newCheckOut.getTime() &&
    record.status === "present"
  ) {
    console.log("Timestamps already match. Nothing to do.");
    return;
  }

  if (!APPLY) {
    console.log("\nDry run only. Add --apply to save the correction.");
    return;
  }

  await mongoose.connection.collection(BACKUP_COLLECTION).replaceOne(
    { _id: record._id },
    record,
    { upsert: true }
  );
  console.log(`Backup saved to ${BACKUP_COLLECTION}.`);

  const correctedSource = blankAgentStub ? "manual" : record.source;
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
    {
      $set: {
        checkIn: newCheckIn,
        checkOut: newCheckOut,
        status: "present",
        source: correctedSource,
      },
    }
  );
  if (result.modifiedCount !== 1) {
    throw new Error("Attendance changed after it was read; no correction was applied.");
  }

  try {
    await recomputeSummaries(true, null, {
      employeeId: String(record.employee),
      role: record.role,
      months: ["2026-12"],
    });
  } catch (error) {
    throw new Error(
      `Punches were saved, but attendance summary reconciliation failed: ${error.message}`
    );
  }

  const updated = await Attendance.findById(record._id).select("checkIn checkOut status source").lean();
  console.log("Updated:");
  console.log(`Check-in:  ${formatIST(updated.checkIn)}`);
  console.log(`Check-out: ${formatIST(updated.checkOut)}`);
  console.log(`Status: ${updated.status} | source: ${updated.source}`);
  console.log("December attendance summary reconciled.");
  console.log("LeaveBalance.lwp and already-generated payroll documents were not changed.");
};

mongoose
  .connect(process.env.LINK)
  .then(run)
  .catch((error) => {
    console.error("Attendance correction failed:", error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
