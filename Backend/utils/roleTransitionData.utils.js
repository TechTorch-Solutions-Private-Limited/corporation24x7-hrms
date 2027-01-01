const LeaveBalance = require("../Models/leavebalance.model");
const Payroll = require("../Models/payroll.model");
const Reimbursement = require("../Models/reimbursement.model");
const Document = require("../Models/document.model");
const Asset = require("../Models/asset.model");
const GamProfile = require("../Models/gamification/gamprofile.model");
const PointTx = require("../Models/gamification/pointtransaction.model");
const UserBadge = require("../Models/gamification/userbadge.model");
const GamRedemption = require("../Models/gamification/redemption.model");
const GamQuestProgress = require("../Models/gamification/questprogress.model");
const GamChallengeClaim = require("../Models/gamification/challengeclaim.model");
const GamChallenge = require("../Models/gamification/challenge.model");
const GamKudos = require("../Models/gamification/kudos.model");
const { GamQuizAttempt } = require("../Models/gamification/quizquestion.model");
const Attendance = require("../Models/attendance.model");
const AttendanceSummary = require("../Models/attendancesummary.model");
const NoShowLog = require("../Models/noshowlog.model");
const BiometricPunch = require("../Models/biometricpunch.model");
const BiometricUserMap = require("../Models/biometricusermap.model");
const FaceProfile = require("../Models/faceprofile.model");
const User = require("../Models/user.model");
const Manager = require("../Models/manager.model");
const Admin = require("../Models/Admin.model");
const Leave = require("../Models/leave.model");
const ManagerLeave = require("../Models/maleave.model");
const AdminLeave = require("../Models/adleave.model");
const { levelFromXp } = require("./gamification/catalog/levels");
const { migrateChatMeetingCallHistory } = require("./chat/roleTransitionHistory.utils");
const { getISTDateParts } = require("./Istdate.utils");

const roleByModel = { User: "employee", Manager: "manager", Admin: "admin" };
const leaveConfigs = {
  User: { Account: User, LeaveModel: Leave, applicantField: "employee" },
  Manager: {
    Account: Manager,
    LeaveModel: ManagerLeave,
    applicantField: "manager",
  },
  Admin: { Account: Admin, LeaveModel: AdminLeave, applicantField: "admin" },
};
const leaveStatuses = {
  User: new Set([
    "pending_manager",
    "approved_manager",
    "rejected_manager",
    "forwarded_reporting_manager",
    "approved_reporting_manager",
    "rejected_reporting_manager",
    "pending_admin",
    "pending_coadmin",
    "forwarded_admin",
    "approved_admin",
    "rejected_admin",
    "pending_superadmin",
    "approved_superadmin",
    "rejected_superadmin",
  ]),
  Manager: new Set([
    "pending_reporting_manager",
    "pending_admin",
    "pending_coadmin",
    "pending_superadmin",
    "forwarded_admin",
    "approved_reporting_manager",
    "approved_admin",
    "approved_superadmin",
    "rejected_reporting_manager",
    "rejected_admin",
    "rejected_superadmin",
  ]),
  Admin: new Set([
    "pending_superadmin",
    "pending_reporting_manager",
    "approved_superadmin",
    "approved_reporting_manager",
    "rejected_superadmin",
    "rejected_reporting_manager",
  ]),
};
const leaveStatusMaps = {
  User: {
    pending_reporting_manager: "pending_manager",
  },
  Manager: {
    pending_manager: "pending_reporting_manager",
    approved_manager: "approved_reporting_manager",
    rejected_manager: "rejected_reporting_manager",
    forwarded_reporting_manager: "pending_reporting_manager",
  },
  Admin: {
    pending_manager: "pending_reporting_manager",
    pending_admin: "pending_reporting_manager",
    pending_coadmin: "pending_reporting_manager",
    forwarded_reporting_manager: "pending_reporting_manager",
    forwarded_admin: "pending_reporting_manager",
    approved_manager: "approved_reporting_manager",
    approved_admin: "approved_reporting_manager",
    rejected_manager: "rejected_reporting_manager",
    rejected_admin: "rejected_reporting_manager",
  },
};

const addNumericMaps = (source = {}, target = {}) => {
  const merged = { ...source, ...target };
  for (const key of new Set([...Object.keys(source), ...Object.keys(target)])) {
    if (typeof source[key] === "number" || typeof target[key] === "number") {
      merged[key] = (source[key] || 0) + (target[key] || 0);
    }
  }
  return merged;
};

const mergeDaily = (source = {}, target = {}) => {
  if (!source.key) return target;
  if (!target.key) return source;
  if (source.key !== target.key) return source.key > target.key ? source : target;
  return {
    ...source,
    ...target,
    xp: (source.xp || 0) + (target.xp || 0),
    counts: addNumericMaps(source.counts, target.counts),
  };
};

const mergeBudget = (source = {}, target = {}) => {
  if (!Object.keys(source).length) return target;
  if (!Object.keys(target).length) return source;
  if (source.monthKey !== target.monthKey) {
    return String(source.monthKey || "") > String(target.monthKey || "")
      ? source
      : target;
  }
  return {
    ...source,
    ...target,
    ...addNumericMaps(source, target),
    monthKey: target.monthKey,
  };
};

const mergeStreaks = (source = {}, target = {}) => {
  const merged = { ...source, ...target };
  for (const key of new Set([...Object.keys(source), ...Object.keys(target)])) {
    const oldStreak = source[key];
    const newStreak = target[key];
    if (!oldStreak) continue;
    if (!newStreak) {
      merged[key] = oldStreak;
      continue;
    }
    const latest =
      String(oldStreak.lastKey || "") > String(newStreak.lastKey || "")
        ? oldStreak
        : newStreak;
    merged[key] = {
      ...oldStreak,
      ...newStreak,
      ...latest,
      longest: Math.max(oldStreak.longest || 0, newStreak.longest || 0),
    };
  }
  return merged;
};

const mergeGamProfiles = (source, target) => {
  const xp = (source.xp || 0) + (target.xp || 0);
  return {
    xp,
    level: levelFromXp(xp).level,
    coins: (source.coins || 0) + (target.coins || 0),
    lifetimeCoins: (source.lifetimeCoins || 0) + (target.lifetimeCoins || 0),
    spentCoins: (source.spentCoins || 0) + (target.spentCoins || 0),
    stats: addNumericMaps(source.stats, target.stats),
    streaks: mergeStreaks(source.streaks, target.streaks),
    badgeKeys: [...new Set([...(source.badgeKeys || []), ...(target.badgeKeys || [])])],
    daily: mergeDaily(source.daily, target.daily),
    questKeys: { ...(source.questKeys || {}), ...(target.questKeys || {}), sig: "" },
    kudosBudget: mergeBudget(source.kudosBudget, target.kudosBudget),
    awardBudget: mergeBudget(source.awardBudget, target.awardBudget),
    optedOut: Boolean(source.optedOut || target.optedOut),
    showOnLeaderboard:
      source.showOnLeaderboard !== false && target.showOnLeaderboard !== false,
    frozenAccount: Boolean(source.frozenAccount || target.frozenAccount),
    lastActiveAt:
      source.lastActiveAt && target.lastActiveAt
        ? new Date(source.lastActiveAt) > new Date(target.lastActiveAt)
          ? source.lastActiveAt
          : target.lastActiveAt
        : source.lastActiveAt || target.lastActiveAt || null,
  };
};

const mergeBadges = async ({ organisation_id, fromKey, toKey, session }) => {
  const [sourceBadges, targetBadges] = await Promise.all([
    UserBadge.find({ organisation_id, personKey: fromKey }).session(session).lean(),
    UserBadge.find({ organisation_id, personKey: toKey }).session(session).lean(),
  ]);
  const targetByKey = new Map(targetBadges.map((badge) => [badge.badgeKey, badge]));
  for (const source of sourceBadges) {
    const target = targetByKey.get(source.badgeKey);
    if (!target) {
      await UserBadge.updateOne(
        { _id: source._id, organisation_id },
        { $set: { personKey: toKey } },
        { session },
      );
      continue;
    }
    const earnedAt =
      source.earnedAt && target.earnedAt
        ? new Date(source.earnedAt) < new Date(target.earnedAt)
          ? source.earnedAt
          : target.earnedAt
        : source.earnedAt || target.earnedAt;
    await UserBadge.updateOne(
      { _id: target._id, organisation_id },
      {
        $set: {
          seen: Boolean(source.seen && target.seen),
          earnedAt,
          grantedBy: target.grantedBy || source.grantedBy,
          note: target.note || source.note,
        },
      },
      { session },
    );
    await UserBadge.deleteOne({ _id: source._id, organisation_id }, { session });
  }
};

const mergeQuestProgress = async ({ organisation_id, fromKey, toKey, session }) => {
  const [sourceQuests, targetQuests] = await Promise.all([
    GamQuestProgress.find({ organisation_id, personKey: fromKey }).session(session).lean(),
    GamQuestProgress.find({ organisation_id, personKey: toKey }).session(session).lean(),
  ]);
  const targetByKey = new Map(
    targetQuests.map((quest) => [`${quest.questKey}:${quest.periodKey}`, quest]),
  );
  const statusRank = { active: 0, completed: 1, claimed: 2 };
  for (const source of sourceQuests) {
    const key = `${source.questKey}:${source.periodKey}`;
    const target = targetByKey.get(key);
    if (!target) {
      await GamQuestProgress.updateOne(
        { _id: source._id, organisation_id },
        { $set: { personKey: toKey } },
        { session },
      );
      continue;
    }
    const latestStatus =
      (statusRank[source.status] || 0) > (statusRank[target.status] || 0)
        ? source
        : target;
    await GamQuestProgress.updateOne(
      { _id: target._id, organisation_id },
      {
        $set: {
          progress: Math.min(
            target.target,
            (source.progress || 0) + (target.progress || 0),
          ),
          status: latestStatus.status,
          completedAt: latestStatus.completedAt || target.completedAt || source.completedAt,
          claimedAt: latestStatus.claimedAt || target.claimedAt || source.claimedAt,
          xp: Math.max(source.xp || 0, target.xp || 0),
          coins: Math.max(source.coins || 0, target.coins || 0),
        },
      },
      { session },
    );
    await GamQuestProgress.deleteOne(
      { _id: source._id, organisation_id },
      { session },
    );
  }
};

const mergeUniqueClaims = async ({
  Model,
  organisation_id,
  fromKey,
  toKey,
  uniqueField,
  session,
}) => {
  const sourceDocs = await Model.find({
    organisation_id,
    personKey: fromKey,
  })
    .session(session)
    .lean();
  for (const source of sourceDocs) {
    const target = await Model.findOne({
      organisation_id,
      personKey: toKey,
      [uniqueField]: source[uniqueField],
    })
      .session(session)
      .lean();
    if (target) {
      await Model.deleteOne({ _id: source._id, organisation_id }, { session });
    } else {
      await Model.updateOne(
        { _id: source._id, organisation_id },
        { $set: { personKey: toKey } },
        { session },
      );
    }
  }
};

const migrateAttendanceHistory = async ({
  organisation_id,
  fromModel,
  fromId,
  toModel,
  toId,
  session,
}) => {
  const fromRole = roleByModel[fromModel];
  const toRole = roleByModel[toModel];
  const sourceAttendance = await Attendance.find({
    organisation_id,
    employee: fromId,
  })
    .select("date")
    .session(session)
    .lean();
  if (sourceAttendance.length) {
    const targetAttendance = await Attendance.find({
      organisation_id,
      employee: toId,
      role: toRole,
      date: { $in: sourceAttendance.map(({ date }) => date) },
    })
      .select("date")
      .session(session)
      .lean();
    if (targetAttendance.length) {
      throw new Error(
        `Cannot transfer attendance: target already has a record for ${targetAttendance
          .map(({ date }) => date.toISOString().slice(0, 10))
          .join(", ")}`,
      );
    }
  }

  await Attendance.updateMany(
    { organisation_id, employee: fromId },
    { $set: { employee: toId, onModel: toModel, role: toRole } },
    { session },
  );
  await BiometricPunch.updateMany(
    { organisation_id, employee: fromId },
    { $set: { employee: toId, onModel: toModel, role: toRole } },
    { session },
  );
  await BiometricUserMap.updateMany(
    { organisation_id, employee: fromId },
    { $set: { employee: toId, onModel: toModel, role: toRole } },
    { session },
  );
  await FaceProfile.updateMany(
    { organisation_id, employee: fromId },
    { $set: { employee: toId, onModel: toModel, role: toRole } },
    { session },
  );

  const sourceNoShows = await NoShowLog.find({
    employee: fromId,
    role: fromRole,
  })
    .session(session)
    .lean();
  if (sourceNoShows.length) {
    const targetNoShows = await NoShowLog.find({
      employee: toId,
      role: toRole,
      date: { $in: sourceNoShows.map(({ date }) => date) },
    })
      .select("date")
      .session(session)
      .lean();
    const targetDates = new Set(targetNoShows.map(({ date }) => date.getTime()));
    const duplicateDates = sourceNoShows
      .filter(({ date }) => targetDates.has(date.getTime()))
      .map(({ date }) => date);
    if (duplicateDates.length) {
      await NoShowLog.deleteMany(
        { employee: fromId, role: fromRole, date: { $in: duplicateDates } },
        { session },
      );
    }
    await NoShowLog.updateMany(
      {
        employee: fromId,
        role: fromRole,
        ...(duplicateDates.length ? { date: { $nin: duplicateDates } } : {}),
      },
      { $set: { employee: toId, role: toRole } },
      { session },
    );
  }

  const sourceSummaries = await AttendanceSummary.find({
    organisation_id,
    employee: fromId,
    role: fromRole,
  })
    .session(session)
    .lean();
  const targetSummaries = await AttendanceSummary.find({
    organisation_id,
    employee: toId,
    role: toRole,
  })
    .select("year month")
    .session(session)
    .lean();
  const targetPeriods = new Set(
    targetSummaries.map(({ year, month }) => `${year}-${month}`),
  );
  const conflicts = sourceSummaries.filter(({ year, month }) =>
    targetPeriods.has(`${year}-${month}`),
  );
  const transferable = sourceSummaries.filter(
    ({ year, month }) => !targetPeriods.has(`${year}-${month}`),
  );

  if (conflicts.length) {
    await AttendanceSummary.deleteMany(
      { _id: { $in: conflicts.map(({ _id }) => _id) }, organisation_id },
      { session },
    );
    console.warn(
      `[RoleTransition] Existing target attendance summaries will be rebuilt for ${conflicts
        .map(({ year, month }) => `${year}-${month}`)
        .join(", ")}.`,
    );
  }
  if (transferable.length) {
    await AttendanceSummary.updateMany(
      { _id: { $in: transferable.map(({ _id }) => _id) }, organisation_id },
      { $set: { employee: toId, role: toRole } },
      { session },
    );
  }

  return {
    summaryMonthsToRebuild: [
      ...new Set(
        [...sourceSummaries, ...targetSummaries].map(
          ({ year, month }) => `${year}-${month}`,
        ),
      ),
    ],
  };
};

const resolvePendingLeaveRoute = ({
  toModel,
  toAccount,
  organisation_id,
  leave,
}) => {
  if (toModel === "User") {
    if (toAccount.Under_manager) {
      return {
        status: "pending_manager",
        directed_to: toAccount.Under_manager,
        directed_to_model: "Manager",
      };
    }
    if (leave.directed_to && leave.directed_to_model) {
      return {
        status:
          leave.directed_to_model === "SuperAdmin"
            ? "pending_superadmin"
            : leave.directed_to_model === "Admin"
              ? "pending_admin"
              : "pending_manager",
        directed_to: leave.directed_to,
        directed_to_model: leave.directed_to_model,
      };
    }
    return {
      status: "pending_superadmin",
      directed_to: organisation_id,
      directed_to_model: "SuperAdmin",
    };
  }

  const reportingManager = toAccount.reporting_manager;
  const reportingManagerModel = toAccount.reporting_manager_model;
  if (reportingManager && reportingManagerModel) {
    if (toModel === "Manager") {
      return {
        status:
          reportingManagerModel === "Admin"
            ? "pending_admin"
            : reportingManagerModel === "SuperAdmin"
              ? "pending_superadmin"
              : "pending_reporting_manager",
        directed_to: reportingManager,
        directed_to_model: reportingManagerModel,
      };
    }
    return {
      status:
        reportingManagerModel === "SuperAdmin"
          ? "pending_superadmin"
          : "pending_reporting_manager",
      directed_to: reportingManager,
      directed_to_model: reportingManagerModel,
    };
  }
  return {
    status: "pending_superadmin",
    directed_to: organisation_id,
    directed_to_model: "SuperAdmin",
  };
};

const leaveMonths = (startDate, endDate) => {
  const start = getISTDateParts(startDate);
  const end = getISTDateParts(endDate);
  const months = [];
  let year = start.year;
  let month = start.month;
  while (year < end.year || (year === end.year && month <= end.month)) {
    months.push(`${year}-${month}`);
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }
  return months;
};

const migrateLeaveHistory = async ({
  organisation_id,
  fromModel,
  fromId,
  toModel,
  toId,
  session,
}) => {
  const sourceConfig = leaveConfigs[fromModel];
  const targetConfig = leaveConfigs[toModel];
  const sourceLeaves = await sourceConfig.LeaveModel.find({
    organisation_id,
    [sourceConfig.applicantField]: fromId,
  })
    .session(session)
    .lean();
  if (!sourceLeaves.length) return [];

  const [sourceAccount, targetAccount] = await Promise.all([
    sourceConfig.Account.findById(fromId)
      .select("f_name l_name work_email")
      .session(session)
      .lean(),
    targetConfig.Account.findById(toId)
      .select("f_name l_name work_email Under_manager reporting_manager reporting_manager_model")
      .session(session)
      .lean(),
  ]);
  const sourceName = `${sourceAccount?.f_name || ""} ${sourceAccount?.l_name || ""}`.trim();
  const targetRoleLabel = {
    User: "Employee",
    Manager: "Manager",
    Admin: "Admin",
  }[toModel];
  const months = new Set();

  for (const leave of sourceLeaves) {
    const status =
      leaveStatusMaps[toModel][leave.status] || leave.status;
    if (!leaveStatuses[toModel].has(status)) {
      throw new Error(
        `Cannot transfer leave ${leave._id}: status '${leave.status}' is not supported for ${toModel}`,
      );
    }
    const existing = await targetConfig.LeaveModel.findById(leave._id)
      .session(session)
      .lean();
    if (existing) {
      throw new Error(
        `Cannot transfer leave ${leave._id}: it already exists in the ${toModel} leave collection`,
      );
    }

    const values = { ...leave, status };
    delete values[sourceConfig.applicantField];
    values[targetConfig.applicantField] = toId;
    values.applicantName =
      values.applicantName || sourceName || "Former employee";
    values.applicantEmail =
      values.applicantEmail || sourceAccount?.work_email || "";
    values.applicantRole = values.applicantRole || targetRoleLabel;

    if (toModel === "User") {
      const sourceManager =
        leave.directed_to_model === "Manager" ? leave.directed_to : null;
      values.manager = targetAccount?.Under_manager || sourceManager || null;
    }

    const isPending =
      status.startsWith("pending_") || status.startsWith("forwarded_");
    if (
      isPending &&
      (status !== leave.status ||
        ["pending_manager", "pending_reporting_manager", "forwarded_reporting_manager"].includes(
          leave.status,
        ))
    ) {
      Object.assign(
        values,
        resolvePendingLeaveRoute({
          toModel,
          toAccount: targetAccount || {},
          organisation_id,
          leave: { ...leave, status },
        }),
      );
    }

    const targetDocument = new targetConfig.LeaveModel(values);
    const targetValues = targetDocument.toObject({ depopulate: true });
    await targetConfig.LeaveModel.collection.insertOne(targetValues, {
      session,
    });
    await sourceConfig.LeaveModel.deleteOne(
      { _id: leave._id, organisation_id },
      { session },
    );
    for (const month of leaveMonths(leave.startDate, leave.endDate)) {
      months.add(month);
    }
  }

  return [...months];
};

const preserveRoleTransitionData = async ({
  organisation_id,
  fromModel,
  fromId,
  toModel,
  toId,
  session,
  replaceTargetLeaveBalance = false,
}) => {
  const fromKey = `${fromModel}:${String(fromId)}`;
  const toKey = `${toModel}:${String(toId)}`;
  const sourceBalance = await LeaveBalance.findOne({
    organisation_id,
    employee: fromId,
  })
    .session(session)
    .lean();
  const targetBalance = await LeaveBalance.findOne({
    organisation_id,
    employee: toId,
  })
    .session(session)
    .lean();
  const sourceProfile = await GamProfile.findOne({
    organisation_id,
    personKey: fromKey,
  })
    .session(session)
    .lean();
  const targetProfile = await GamProfile.findOne({
    organisation_id,
    personKey: toKey,
  })
    .session(session)
    .lean();

  if (sourceBalance && targetBalance && !replaceTargetLeaveBalance) {
    throw new Error(`Both accounts have leave balances (${fromKey} -> ${toKey})`);
  }

  if (sourceBalance) {
    if (targetBalance) {
      await LeaveBalance.deleteOne(
        { _id: targetBalance._id, organisation_id },
        { session },
      );
    }
    await LeaveBalance.updateOne(
      { _id: sourceBalance._id, organisation_id },
      { $set: { employee: toId } },
      { session },
    );
  }
  if (sourceProfile) {
    if (targetProfile) {
      await GamProfile.updateOne(
        { _id: targetProfile._id, organisation_id },
        { $set: mergeGamProfiles(sourceProfile, targetProfile) },
        { session },
      );
      await GamProfile.deleteOne(
        { _id: sourceProfile._id, organisation_id },
        { session },
      );
    } else {
      await GamProfile.updateOne(
        { _id: sourceProfile._id, organisation_id },
        { $set: { personModel: toModel, person: toId, personKey: toKey } },
        { session },
      );
    }
  }

  await Payroll.updateMany(
    { organisation_id, employee: fromId, employeeModel: fromModel },
    { $set: { employee: toId, employeeModel: toModel } },
    { session },
  );
  await Reimbursement.updateMany(
    { organisation_id, submittedBy: fromId, submitterModel: fromModel },
    { $set: { submittedBy: toId, submitterModel: toModel } },
    { session },
  );
  await Document.updateMany(
    { organisation_id, uploader: fromId, uploaderModel: fromModel },
    { $set: { uploader: toId, uploaderModel: toModel } },
    { session },
  );
  await Asset.updateMany(
    {
      organisation_id,
      "assignments.assigned_to": fromId,
      "assignments.assigned_to_model": fromModel,
    },
    {
      $set: {
        "assignments.$[assignment].assigned_to": toId,
        "assignments.$[assignment].assigned_to_model": toModel,
      },
    },
    {
      arrayFilters: [
        {
          "assignment.assigned_to": fromId,
          "assignment.assigned_to_model": fromModel,
        },
      ],
      session,
    },
  );

  const { summaryMonthsToRebuild } = await migrateAttendanceHistory({
    organisation_id,
    fromModel,
    fromId,
    toModel,
    toId,
    session,
  });
  const leaveMonthsToRebuild = await migrateLeaveHistory({
    organisation_id,
    fromModel,
    fromId,
    toModel,
    toId,
    session,
  });

  await PointTx.updateMany(
    { organisation_id, personKey: fromKey },
    { $set: { personKey: toKey, personModel: toModel, person: toId } },
    { session },
  );
  await mergeBadges({ organisation_id, fromKey, toKey, session });
  await GamRedemption.updateMany(
    { organisation_id, personKey: fromKey },
    { $set: { personKey: toKey } },
    { session },
  );
  await mergeQuestProgress({ organisation_id, fromKey, toKey, session });
  await mergeUniqueClaims({
    Model: GamChallengeClaim,
    organisation_id,
    fromKey,
    toKey,
    uniqueField: "challenge",
    session,
  });
  await mergeUniqueClaims({
    Model: GamQuizAttempt,
    organisation_id,
    fromKey,
    toKey,
    uniqueField: "dateKey",
    session,
  });

  const challenges = await GamChallenge.find({
    organisation_id,
    participants: fromKey,
  })
    .select("_id")
    .session(session)
    .lean();
  if (challenges.length) {
    const challengeIds = challenges.map(({ _id }) => _id);
    await GamChallenge.updateMany(
      { _id: { $in: challengeIds } },
      { $pull: { participants: fromKey } },
      { session },
    );
    await GamChallenge.updateMany(
      { _id: { $in: challengeIds } },
      { $addToSet: { participants: toKey } },
      { session },
    );
  }

  const kudosDocs = await GamKudos.find({
    organisation_id,
    $or: [{ fromKey }, { toKey }, { reactions: { $exists: true } }],
  })
    .session(session)
    .lean();
  for (const kudos of kudosDocs) {
    const update = {};
    if (kudos.fromKey === fromKey) update.fromKey = toKey;
    if (kudos.toKey === fromKey) update.toKey = toKey;

    const reactions = kudos.reactions || {};
    let reactionsChanged = false;
    for (const [reaction, keys] of Object.entries(reactions)) {
      if (!Array.isArray(keys) || !keys.includes(fromKey)) continue;
      reactions[reaction] = [
        ...new Set(keys.map((key) => (key === fromKey ? toKey : key))),
      ];
      reactionsChanged = true;
    }
    if (reactionsChanged) update.reactions = reactions;
    if (Object.keys(update).length) {
      await GamKudos.updateOne(
        { _id: kudos._id, organisation_id },
        { $set: update },
        { session },
      );
    }
  }

  await migrateChatMeetingCallHistory({
    organisation_id,
    fromModel,
    fromId,
    toModel,
    toId,
    session,
  });

  return {
    hasLeaveBalance: Boolean(sourceBalance || targetBalance),
    summaryMonthsToRebuild: [
      ...new Set([...summaryMonthsToRebuild, ...leaveMonthsToRebuild]),
    ],
  };
};

module.exports = { preserveRoleTransitionData };
