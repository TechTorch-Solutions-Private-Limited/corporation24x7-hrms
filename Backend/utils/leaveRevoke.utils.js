const Leave = require("../Models/leave.model");
const ManagerLeave = require("../Models/maleave.model");
const AdminLeave = require("../Models/adleave.model");
const LeaveBalance = require("../Models/leavebalance.model");
const Attendance = require("../Models/attendance.model");
const Shift = require("../Models/shift.model");
const { startOfDay } = require("../automatic/weekoffcalendar");
const { calculateStatus } = require("../automatic/monthattendanceupdate");
const { getShiftThresholds, calculateFaceStatus } = require("./shift.utils");
const { applyLatePenaltyToStatus, refreshLateStanding, lateForgiveMinutes } = require("./Laterule.utils");
const { getISTDateParts, toISTKey } = require("./Istdate.utils");
const { resolveHistoryActor } = require("./leaveHistory.plugin");
const { notifyLeaveDecision } = require("./notify.utils");

const DAY = 24 * 60 * 60 * 1000;

const KINDS = {
  employee: { Model: Leave, field: "employee", person: "User", approved: ["approved_manager", "approved_reporting_manager", "approved_admin", "approved_superadmin"] },
  manager: { Model: ManagerLeave, field: "manager", person: "Manager", approved: ["approved_reporting_manager", "approved_admin", "approved_superadmin"] },
  admin: { Model: AdminLeave, field: "admin", person: "Admin", approved: ["approved_reporting_manager", "approved_superadmin"] },
};

const httpError = (message, statusCode) => Object.assign(new Error(message), { statusCode });

const round = (n) => Number(n.toFixed(2));

const revokedStatus = (kind, actorModel) => {
  if (actorModel === "SuperAdmin") return "rejected_superadmin";
  if (actorModel === "Admin" && kind !== "admin") return "rejected_admin";
  return "rejected_reporting_manager";
};

const approvedOn = (leave) => {
  const entry = [...(leave.statusHistory || [])].reverse().find((h) => h.action === "approved");
  return entry?.at || leave.approvedAt || leave.createdAt;
};

const buildRefund = (leave, full) => {
  const charged = leave.leaveType.startsWith("half_day") ? 0.5 : leave.days;
  const credit = full ? charged : Math.min(1, charged);
  const lwp = leave.leaveType === "lwp" ? credit : Math.min(leave.lwpDays || 0, credit);
  const paid = round(credit - lwp);
  const bucket = leave.leaveType.replace("half_day_", "").toUpperCase();
  const approved = getISTDateParts(approvedOn(leave));
  const now = getISTDateParts(new Date());

  if (paid > 0 && ["EL", "SL"].includes(bucket) && approved.year < now.year) {
    throw httpError("This leave was deducted from a previous year's balance and cannot be auto credited", 400);
  }

  return { credit, lwp, paid, bucket, sameMonth: approved.year === now.year && approved.month === now.month };
};

const creditBalance = async (personId, refund, full) => {
  const { lwp, paid, bucket, sameMonth } = refund;
  const minus = (path, value) => ({ $max: [0, { $round: [{ $subtract: [{ $ifNull: [path, 0] }, value] }, 2] }] });
  const set = {};

  if (lwp > 0) set.lwp = minus("$lwp", lwp);
  if (paid > 0) {
    if (bucket === "EL" || bucket === "SL") set[`${bucket}.availed`] = minus(`$${bucket}.availed`, paid);
    if (bucket === "ML" || bucket === "PL") set[bucket] = { $add: [{ $ifNull: [`$${bucket}`, 0] }, paid] };
    if (sameMonth) set.pbc = minus("$pbc", paid);
  }

  const pipeline = [];
  if (Object.keys(set).length) pipeline.push({ $set: set });
  if (full && bucket === "ML") pipeline.push({ $unset: ["mlStartDate", "mlEndDate"] });
  if (pipeline.length) await LeaveBalance.updateOne({ employee: personId }, pipeline, { updatePipeline: true });
};

const restoreAttendance = async (personId, role, from, to) => {
  const records = await Attendance.find({
    employee: personId,
    role,
    date: { $gte: startOfDay(from), $lte: new Date(startOfDay(to).getTime() + DAY - 1) },
    status: { $in: ["absent", "half_day"] },
    checkIn: { $ne: null },
    checkOut: { $ne: null },
  });

  for (const record of records) {
    if (record.checkoutRemark === "missed_checkout" || !record.shift) continue;
    const shift = await Shift.findById(record.shift).lean();
    if (!shift) continue;
    const forgive = lateForgiveMinutes(record, shift, await refreshLateStanding(record));
    const elapsed = (record.checkOut - record.checkIn) / 60000;
    const status = record.source === "face"
      ? calculateFaceStatus(elapsed + forgive, shift)
      : calculateStatus((record.activeMinutes || 0) + forgive, getShiftThresholds(shift));
    await Attendance.updateOne({ _id: record._id }, { $set: { status: applyLatePenaltyToStatus(record, status) } });
  }
};

const revokeLeave = async ({ kind, leave, actor, reason, holidayDate = null }) => {
  const { Model, field, person, approved } = KINDS[kind];
  if (!approved.includes(leave.status)) throw httpError("Only approved leaves can be revoked", 400);

  const charged = leave.leaveType.startsWith("half_day") ? 0.5 : leave.days;
  const full = !holidayDate || charged <= 1;
  const refund = buildRefund(leave, full);
  const by = await resolveHistoryActor(actor.id, actor.model);
  const status = full ? revokedStatus(kind, actor.model) : leave.status;
  const note = holidayDate && !full
    ? `${toISTKey(holidayDate)} credited back: ${reason}`
    : `Revoked: ${reason}`;

  const set = { remarks: note.slice(0, 500), deleteAt: null };
  const push = {
    statusHistory: {
      action: "rejected",
      status,
      byId: by.id,
      byModel: by.model,
      byName: by.name,
      byRole: by.role,
      note,
      at: new Date(),
    },
  };

  if (full) {
    Object.assign(set, {
      status,
      revokedAt: new Date(),
      revokedBy: actor.id,
      revokeReason: reason,
      rejectedBy: actor.id,
      rejectedByModel: actor.model,
    });
  } else {
    set.days = round(leave.days - refund.credit);
    set.lwpDays = round((leave.lwpDays || 0) - Math.min(leave.lwpDays || 0, refund.lwp));
    delete push.statusHistory;
  }
  if (holidayDate) push.holidayCreditedDates = startOfDay(holidayDate);

  const filter = { _id: leave._id, status: leave.status, days: leave.days };
  if (holidayDate) filter.holidayCreditedDates = { $ne: startOfDay(holidayDate) };

  const update = { $set: set };
  if (Object.keys(push).length) update.$push = push;

  const updated = await Model.findOneAndUpdate(filter, update, { returnDocument: "after" });
  if (!updated) throw httpError("Leave was already changed, please refresh", 409);

  await creditBalance(leave[field], refund, full);

  const from = full ? leave.startDate : holidayDate;
  const to = full ? leave.endDate : holidayDate;
  await restoreAttendance(leave[field], kind, from, to);

  notifyLeaveDecision({
    recipientModel: person,
    recipientId: leave[field],
    leaveType: leave.leaveType,
    startDate: from,
    endDate: to,
    days: refund.credit,
    decision: "revoked",
    decidedByName: by.name || by.role || "Admin",
    remarks: note,
  });

  return updated;
};

const creditHolidayLeaves = async ({ organisation_id, dates, actor }) => {
  const result = { credited: 0, failed: [] };

  for (const date of [...dates].sort((a, b) => a - b)) {
    const day = startOfDay(date);
    for (const [kind, { Model, approved }] of Object.entries(KINDS)) {
      const leaves = await Model.find({
        organisation_id,
        status: { $in: approved },
        leaveType: { $ne: "ml" },
        startDate: { $lte: new Date(day.getTime() + DAY - 1) },
        endDate: { $gte: day },
        holidayCreditedDates: { $ne: day },
      }).lean();

      for (const leave of leaves) {
        try {
          await revokeLeave({ kind, leave, actor, reason: "Company holiday declared", holidayDate: day });
          result.credited += 1;
        } catch (error) {
          result.failed.push({ leaveId: leave._id, name: leave.applicantName, reason: error.message });
        }
      }
    }
  }

  return result;
};

module.exports = { KINDS, revokeLeave, creditHolidayLeaves };
