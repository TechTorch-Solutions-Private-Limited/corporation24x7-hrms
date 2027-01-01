const ApprovalFlow = require("../Models/approvalFlow.model");
const Admin = require("../Models/Admin.model");

// requesterRole: "Employee" | "Manager"
// Returns null when the org has no active custom flow for this module/role,
// which tells the caller to run its existing default routing untouched.
const resolveCustomRouting = async ({
  organisation_id,
  module,
  requesterRole,
}) => {
  const flow = await ApprovalFlow.findOne({
    organisation_id,
    module,
    enabled: true,
  }).lean();
  if (!flow || flow.firstApprover !== "admin") return null;
  if (requesterRole === "Employee" && !flow.applyToEmployees) return null;
  if (requesterRole === "Manager" && !flow.applyToManagers) return null;

  // Keep only admins who still exist in this org and can log in.
  const admins = await Admin.find({
    _id: { $in: flow.admins || [] },
    organisation_id,
    working_status: "working",
  })
    .select("_id")
    .lean();
  const pool = admins.map((a) => a._id);
  if (!pool.length) return null; // misconfigured: fall back to default rather than strand requests

  return {
    pool,
    primary: pool[0],
    handlerModel: "Admin",
    status: "pending_admin",
  };
};

// Default Admin routing goes through the sole Co-Admin, when one exists.
// Keep multi-Co-Admin organisations on the current direct-to-Admin route
// because no manager-to-Co-Admin assignment is available to choose safely.
const resolveDefaultAdminHandler = async (adminId, organisation_id) => {
  if (!adminId || !organisation_id) return adminId;
  const targetAdmin = await Admin.findOne({ _id: adminId, organisation_id })
    .select("_id reporting_manager_model")
    .lean();
  if (!targetAdmin || targetAdmin.reporting_manager_model === "Admin")
    return adminId;

  const coAdmins = await Admin.find({
    organisation_id,
    reporting_manager: targetAdmin._id,
    reporting_manager_model: "Admin",
    working_status: "working",
  })
    .select("_id")
    .lean();
  return coAdmins.length === 1 ? coAdmins[0]._id : targetAdmin._id;
};

const resolveDefaultAdminRoute = async (adminId, organisation_id) => {
  const handler = await resolveDefaultAdminHandler(adminId, organisation_id);
  const target = handler
    ? await Admin.findOne({ _id: handler, organisation_id })
        .select("reporting_manager_model")
        .lean()
    : null;

  return {
    handler,
    status:
      target?.reporting_manager_model === "Admin"
        ? "pending_coadmin"
        : "pending_admin",
  };
};

const isInPool = (doc, adminId) =>
  !!doc?.approverPool?.some((id) => id.toString() === adminId.toString());

// Mongo filter for "requests in this admin's queue" for models that use
// directed_to / directed_to_model (Leave, ManagerLeave).
const directedOrPooled = (adminId) => ({
  $or: [
    { directed_to: adminId, directed_to_model: "Admin" },
    { approverPool: adminId },
  ],
});

// Leave / ManagerLeave: directed_to is this admin, or admin is in the pool.
const isAdminHandler = (doc, adminId) =>
  (doc?.directed_to?.toString() === adminId.toString() &&
    doc?.directed_to_model === "Admin") ||
  isInPool(doc, adminId);

// WFH: currentHandler is this admin, or admin is in the pool.
const isAdminHandlerCurrent = (doc, adminId) =>
  (doc?.currentHandler?.toString() === adminId.toString() &&
    doc?.currentHandlerModel === "Admin") ||
  isInPool(doc, adminId);

// ---- Notice-day rules for Earned Leave and WFH ----
const DEFAULTS = {
  elApply: 15,
  elManager: 15,
  elAdmin: 7,
  wfh: 2,
  wfhPerMonth: 1,
};
const EL_TYPES = ["el", "half_day_el"];

const getRules = async (organisation_id) => {
  const LeavePolicy = require("../Models/Leavepolicy.model");
  const doc = await LeavePolicy.findOne({ organisation_id })
    .select("noticeDays")
    .lean();
  return { ...DEFAULTS, ...(doc?.noticeDays || {}) };
};

// Whole calendar days (IST) from today to the start date.
const istKey = (d) =>
  new Date(d).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
const daysUntil = (start) =>
  Math.round(
    (Date.parse(istKey(start)) - Date.parse(istKey(Date.now()))) / 86400000,
  );

// role: "apply" | "Manager" | "Admin"
const requiredDays = (rules, { kind, leaveType, role }) => {
  if (kind === "wfh") return rules.wfh;
  if (!EL_TYPES.includes(leaveType)) return 0;
  if (role === "apply") return rules.elApply;
  return role === "Manager"
    ? rules.elManager
    : role === "Admin"
      ? rules.elAdmin
      : 0;
};

const isTooLate = (required, start) =>
  required > 0 && daysUntil(start) < required;

const leaveModel = (who) =>
  ({
    employee: () => require("../Models/leave.model"),
    manager: () => require("../Models/maleave.model"),
    admin: () => require("../Models/adleave.model"),
  })[who]?.();
const wfhModel = () => require("../Models/wfh.model");
const noticeFail = (next, message) =>
  next(Object.assign(new Error(message), { statusCode: 400 }));
const orgOf = (req) =>
  (req.employee || req.manager || req.admin).organisation_id;

// Blocks approve / reject once the approver's window has closed.
// getFor tells which leave collection the route's controller reads.
const decisionGate =
  (role, kind, getFor = () => "employee") =>
  async (req, res, next) => {
    try {
      const Model = kind === "wfh" ? wfhModel() : leaveModel(getFor(req));
      const id =
        kind === "wfh" ? req.body.wfhId : req.params.id || req.body.leaveId;
      if (!Model || !id) return next(); // the controller reports the bad input

      const doc = await Model.findOne({
        _id: id,
        organisation_id: orgOf(req),
      }).lean();
      if (!doc) return next();

      const need = requiredDays(await getRules(orgOf(req)), {
        kind,
        leaveType: doc.leaveType,
        role,
      });
      if (isTooLate(need, doc.startDate))
        return noticeFail(
          next,
          `Approval window closed: needs ${need} day(s) before the start date. Forward it to the next level.`,
        );
      next();
    } catch (err) {
      next(err);
    }
  };

const REJECTED = [
  "rejected_team_lead",
  "rejected_manager",
  "rejected_reporting_manager",
  "rejected_admin",
  "rejected_superadmin",
];

// IST month ("2027-01") of every day from start to end.
const monthsOf = (start, end) => {
  const list = [];
  for (
    let t = Date.parse(istKey(start));
    t <= Date.parse(istKey(end));
    t += 86400000
  )
    list.push(new Date(t).toISOString().slice(0, 7));
  return list;
};

// True if this request would take the person over the monthly WFH limit.
// Pending and approved requests both count.
const overWfhLimit = async ({
  organisation_id,
  requester,
  start,
  end,
  excludeId,
}) => {
  const { wfhPerMonth } = await getRules(organisation_id);
  if (!wfhPerMonth) return false;

  const wanted = monthsOf(start, end);
  if (!wanted.length) return false; // bad dates: the controller reports them

  const from = new Date(`${wanted[0]}-01T00:00:00+05:30`);
  const others = await wfhModel()
    .find({
      organisation_id,
      requester,
      status: { $nin: REJECTED },
      endDate: { $gte: from },
      ...(excludeId && { _id: { $ne: excludeId } }),
    })
    .select("startDate endDate")
    .lean();

  const used = [
    ...wanted,
    ...others.flatMap((o) => monthsOf(o.startDate, o.endDate)),
  ];
  return wanted.some(
    (month) => used.filter((m) => m === month).length > wfhPerMonth,
  );
};

// Blocks applying (or moving dates) with too little notice.
const applyGate =
  (kind, who = "employee") =>
  async (req, res, next) => {
    try {
      let { startDate, leaveType } = req.body;

      if (kind === "wfh" && startDate && req.body.endDate) {
        const me = req.employee || req.manager || req.admin;
        const over = await overWfhLimit({
          organisation_id: orgOf(req),
          requester: me._id,
          start: startDate,
          end: req.body.endDate,
          excludeId: req.params.id,
        });
        if (over)
          return noticeFail(next, "Monthly Work From Home limit reached.");
      }

      if (req.params.id) {
        const Model = kind === "wfh" ? wfhModel() : leaveModel(who);
        const doc = await Model.findOne({
          _id: req.params.id,
          organisation_id: orgOf(req),
        }).lean();
        if (!doc) return next();
        const newStart = req.body.endDate && startDate ? startDate : null;
        const sameDates =
          !newStart ||
          String(newStart).slice(0, 10) ===
            doc.startDate.toLocaleDateString("en-CA", {
              timeZone: "Asia/Kolkata",
            });
        if (sameDates && (!leaveType || leaveType === doc.leaveType))
          return next();
        startDate = newStart || doc.startDate;
        leaveType = leaveType || doc.leaveType;
      }
      if (!startDate) return next();

      const need = requiredDays(await getRules(orgOf(req)), {
        kind,
        leaveType,
        role: "apply",
      });
      if (isTooLate(need, startDate))
        return noticeFail(
          next,
          `${kind === "wfh" ? "Work From Home" : "Earned Leave"} must be applied at least ${need} day(s) before the start date.`,
        );
      next();
    } catch (err) {
      next(err);
    }
  };

module.exports = {
  NOTICE_DEFAULTS: DEFAULTS,
  getRules,
  requiredDays,
  isTooLate,
  overWfhLimit,
  decisionGate,
  applyGate,
  resolveCustomRouting,
  resolveDefaultAdminHandler,
  resolveDefaultAdminRoute,
  isInPool,
  directedOrPooled,
  isAdminHandler,
  isAdminHandlerCurrent,
};
