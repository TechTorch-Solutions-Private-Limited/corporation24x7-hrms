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
const User = require("../Models/user.model");
const Manager = require("../Models/manager.model");
const Admin = require("../Models/Admin.model");
const Shift = require("../Models/shift.model");
const { startOfISTDay, toISTKey } = require("../utils/Istdate.utils");
const { evaluateCheckinWindow } = require("../utils/shift.utils");
const { computeLateStanding } = require("../utils/Laterule.utils");
const { recomputeSummaries } = require("./Reconcileattendancesummaryleaveaware");

const DATE = "2026-12-18";
const CHECK_IN = "10:00";
const CHECK_OUT = "19:00";
const DEFAULT_EMPLOYEE_IDS = [
  "6b0eff8fbbeb85200b2e10b1",
];
const BACKUP_COLLECTION = "attendance_backup_before_dec18_time_fix";
const CORRECTION_LOG_COLLECTION = "attendance_admin_corrections_log";
const APPLY = process.argv.includes("--apply");
const positional = process.argv.slice(2).filter((arg) => !arg.startsWith("--"));
const employeeIds = positional.length ? positional : DEFAULT_EMPLOYEE_IDS;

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

const normalizeRole = (role) => {
  if (role === "admin" || role === "senior_admin") return "admin";
  if (["manager", "senior_manager", "official"].includes(role)) return "manager";
  if (role === "employee") return "employee";
  return null;
};

const findAccount = async (employeeId) => {
  const candidates = await Promise.all([
    User.findById(employeeId).select("organisation_id shift role").lean()
      .then((doc) => doc && { doc, onModel: "User", defaultRole: "employee" }),
    Manager.findById(employeeId).select("organisation_id shift role").lean()
      .then((doc) => doc && { doc, onModel: "Manager", defaultRole: "manager" }),
    Admin.findById(employeeId).select("organisation_id shift role").lean()
      .then((doc) => doc && { doc, onModel: "Admin", defaultRole: "admin" }),
  ]);
  const matches = candidates.filter(Boolean);
  if (matches.length !== 1) {
    throw new Error(
      matches.length === 0
        ? `No employee account found for ${employeeId}.`
        : `Employee ID ${employeeId} exists in multiple account collections; refusing to choose one.`
    );
  }

  const account = matches[0];
  const role = normalizeRole(account.doc.role || account.defaultRole);
  if (!role) throw new Error(`Unsupported role for employee ${employeeId}.`);
  if (!account.doc.organisation_id) {
    throw new Error(`No organisation is set for employee ${employeeId}.`);
  }
  return { ...account, role };
};

const findShift = async (account, record) => {
  const assignedShiftId = record?.shift || account.doc.shift;
  const assignedShift = assignedShiftId
    ? await Shift.findOne({
        _id: assignedShiftId,
        organisation_id: account.doc.organisation_id,
      }).lean()
    : null;
  if (assignedShift) return assignedShift;

  const defaultShift = await Shift.findOne({
    organisation_id: account.doc.organisation_id,
    isDefault: true,
  }).lean();
  if (!defaultShift) {
    throw new Error(`No assigned or default shift found for employee ${String(account.doc._id)}.`);
  }
  return defaultShift;
};

const run = async () => {
  if (!process.env.LINK) throw new Error("Missing LINK in Backend/.env");
  if (!employeeIds.length) throw new Error("Provide at least one employeeId.");
  for (const employeeId of employeeIds) {
    if (!mongoose.isValidObjectId(employeeId)) {
      throw new Error(`Invalid employeeId: ${employeeId}`);
    }
  }
  if (new Set(employeeIds).size !== employeeIds.length) {
    throw new Error("Duplicate employeeIds were supplied.");
  }

  const dayStart = startOfISTDay(new Date(`${DATE}T00:00:00+05:30`));
  if (toISTKey(dayStart) !== DATE) throw new Error(`Invalid attendance date: ${DATE}`);
  const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);
  const newCheckIn = makeISTTime(dayStart, CHECK_IN);
  const newCheckOut = makeISTTime(dayStart, CHECK_OUT);

  console.log(`Database: ${mongoose.connection.name}`);
  console.log(`Employees: ${employeeIds.join(", ")}`);
  console.log(`Date: ${DATE} (IST)`);
  console.log(APPLY ? "Mode: APPLY" : "Mode: DRY RUN (no changes)");

  if (newCheckOut <= newCheckIn) throw new Error("Check-out must be later than check-in.");

  const plans = [];
  for (const employeeId of employeeIds) {
    const account = await findAccount(employeeId);
    const records = await Attendance.find({
      employee: employeeId,
      date: { $gte: dayStart, $lt: dayEnd },
    }).lean();
    if (records.length > 1) {
      throw new Error(`Found ${records.length} attendance records for ${employeeId}; refusing to choose one.`);
    }
    const record = records[0] || null;
    if (record && record.source === "field") {
      throw new Error(`Employee ${employeeId} has a field-duty record; refusing to overwrite field attendance.`);
    }
    if (record && (
      String(record.organisation_id) !== String(account.doc.organisation_id) ||
      record.role !== account.role
    )) {
      throw new Error(`Existing attendance role/organisation does not match account ${employeeId}.`);
    }
    const shift = await findShift(account, record);
    const { isLate, lateMinutes } = evaluateCheckinWindow(shift, newCheckIn);
    const { lateCountInMonth, latePenalty } = await computeLateStanding({
      organisation_id: account.doc.organisation_id,
      employee: employeeId,
      role: account.role,
      date: dayStart,
      isLate,
      lateMinutes,
    });
    const changes = {
      checkIn: newCheckIn,
      checkOut: newCheckOut,
      status: "present",
      source: "manual",
      shift: shift._id,
      isLate,
      lateMinutes,
      lateCountInMonth,
      latePenalty: !!latePenalty,
    };
    const alreadyCorrect = record &&
      new Date(record.checkIn || 0).getTime() === newCheckIn.getTime() &&
      new Date(record.checkOut || 0).getTime() === newCheckOut.getTime() &&
      record.status === changes.status &&
      record.source === changes.source &&
      !!record.isLate === isLate &&
      (record.lateMinutes || 0) === lateMinutes &&
      (record.lateCountInMonth || 0) === lateCountInMonth &&
      !!record.latePenalty === !!latePenalty;
    plans.push({ employeeId, account, record, shift, changes, alreadyCorrect });
  }

  for (const plan of plans) {
    console.log(`\nEmployee: ${plan.employeeId} | role=${plan.account.role}`);
    console.log(`Record: ${plan.record ? `${plan.record._id} | source=${plan.record.source || "unknown"} | status=${plan.record.status}` : "missing (will create)"}`);
    console.log(`Check-in:  ${formatIST(plan.record?.checkIn)} -> ${formatIST(newCheckIn)}`);
    console.log(`Check-out: ${formatIST(plan.record?.checkOut)} -> ${formatIST(newCheckOut)}`);
    console.log(`Shift: ${plan.shift.name} | late=${plan.changes.isLate} (${plan.changes.lateMinutes} min)`);
    if (plan.alreadyCorrect) console.log("Already matches. No update needed.");
  }

  if (!APPLY) {
    console.log("\nDry run only. Add --apply to save the corrections.");
    return;
  }

  for (const plan of plans) {
    if (plan.alreadyCorrect) continue;
    let attendanceId;
    if (plan.record) {
      await mongoose.connection.collection(BACKUP_COLLECTION).replaceOne(
        { _id: plan.record._id },
        plan.record,
        { upsert: true }
      );

      const result = await Attendance.updateOne(
        {
          _id: plan.record._id,
          source: plan.record.source,
          status: plan.record.status,
          $and: [
            timestampGuard("checkIn", plan.record.checkIn),
            timestampGuard("checkOut", plan.record.checkOut),
          ],
        },
        { $set: plan.changes }
      );
      if (result.modifiedCount !== 1) {
        throw new Error(`Attendance for ${plan.employeeId} changed after it was read; correction stopped.`);
      }
      attendanceId = plan.record._id;
    } else {
      try {
        const created = await Attendance.create({
          organisation_id: plan.account.doc.organisation_id,
          employee: plan.account.doc._id,
          onModel: plan.account.onModel,
          role: plan.account.role,
          date: dayStart,
          ...plan.changes,
        });
        attendanceId = created._id;
      } catch (error) {
        if (error.code === 11000) {
          throw new Error(`Attendance for ${plan.employeeId} was created concurrently; correction stopped.`);
        }
        throw error;
      }
    }

    try {
      await mongoose.connection.collection(CORRECTION_LOG_COLLECTION).insertOne({
        action: plan.record ? "attendance_overwritten" : "attendance_created",
        attendanceId,
        employee: plan.account.doc._id,
        role: plan.account.role,
        date: dayStart,
        checkIn: newCheckIn,
        checkOut: newCheckOut,
        source: "manual",
        previousRecord: plan.record,
        at: new Date(),
        by: "scripts/FixattendanceDecember18.js",
      });
    } catch (error) {
      throw new Error(`Attendance for ${plan.employeeId} was saved, but correction audit logging failed: ${error.message}`);
    }

    try {
      await recomputeSummaries(true, null, {
        employeeId: String(plan.account.doc._id),
        role: plan.account.role,
        months: ["2026-12"],
      });
    } catch (error) {
      throw new Error(
        `Attendance for ${plan.employeeId} was saved, but summary reconciliation failed: ${error.message}`
      );
    }
    console.log(`Saved and reconciled attendance for ${plan.employeeId}.`);
  }

  console.log(`\nBackups: ${BACKUP_COLLECTION} | Audit: ${CORRECTION_LOG_COLLECTION}`);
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
