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
const { levelFromXp } = require("./gamification/catalog/levels");
const { migrateChatMeetingCallHistory } = require("./chat/roleTransitionHistory.utils");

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

  return { hasLeaveBalance: Boolean(sourceBalance || targetBalance) };
};

module.exports = { preserveRoleTransitionData };
