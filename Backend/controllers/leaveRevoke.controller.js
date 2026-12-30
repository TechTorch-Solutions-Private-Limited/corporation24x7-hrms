const { KINDS, revokeLeave } = require("../utils/leaveRevoke.utils");

const httpError = (message, statusCode) => Object.assign(new Error(message), { statusCode });

const ACTORS = {
  manager: (req) => ({ id: req.manager._id, model: "Manager", organisation_id: req.manager.organisation_id }),
  admin: (req) => ({ id: req.admin._id, model: "Admin", organisation_id: req.admin.organisation_id }),
  superadmin: (req) => ({ id: req.superAdmin._id, model: "SuperAdmin", organisation_id: req.superAdmin._id }),
};

const scopeFor = (actor, kind) => {
  const base = { organisation_id: actor.organisation_id };
  if (actor.model === "SuperAdmin") return base;
  if (actor.model === "Admin") return kind === "admin" ? { ...base, approvedBy: actor.id, admin: { $ne: actor.id } } : base;
  if (kind === "employee") return { ...base, $or: [{ manager: actor.id }, { approvedBy: actor.id }] };
  if (kind === "manager") return { ...base, approvedBy: actor.id, manager: { $ne: actor.id } };
  return null;
};

const list = (role) => async (req, res) => {
  const actor = ACTORS[role](req);
  const groups = await Promise.all(
    Object.entries(KINDS).map(async ([kind, { Model, approved }]) => {
      const scope = scopeFor(actor, kind);
      if (!scope) return [];
      const leaves = await Model.find({ ...scope, status: { $in: approved } })
        .select("applicantName leaveType startDate endDate days reason")
        .sort({ startDate: -1 })
        .limit(200)
        .lean();
      return leaves.map((leave) => ({ ...leave, kind }));
    }),
  );
  res.status(200).json({ success: true, leaves: groups.flat().sort((a, b) => b.startDate - a.startDate) });
};

const revoke = (role) => async (req, res, next) => {
  const actor = ACTORS[role](req);
  const { leaveId, kind } = req.body;
  const reason = String(req.body.reason || "").trim();

  if (!leaveId || !Object.hasOwn(KINDS, kind)) return next(httpError("leaveId and a valid kind are required", 400));
  if (!reason || reason.length > 450) return next(httpError("Reason is required (max 450 characters)", 400));

  const scope = scopeFor(actor, kind);
  const leave = scope && (await KINDS[kind].Model.findOne({ $and: [{ _id: leaveId }, scope] }).lean());
  if (!leave) return next(httpError("Leave not found or you cannot revoke it", 404));

  await revokeLeave({ kind, leave, actor, reason });
  res.status(200).json({ success: true, message: "Leave revoked and balance credited back" });
};

module.exports = { list, revoke };
