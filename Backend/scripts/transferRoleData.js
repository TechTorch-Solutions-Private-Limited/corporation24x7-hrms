require("dotenv").config();
const mongoose = require("mongoose");
const User = require("../Models/user.model");
const Manager = require("../Models/manager.model");
const Admin = require("../Models/Admin.model");
const { preserveRoleTransitionData } = require("../utils/roleTransitionData.utils");

const models = { User, Manager, Admin };
const [fromModel, fromId, toModel, toId, ...flags] = process.argv.slice(2);
const apply = flags.includes("--apply");

const fail = (message) => {
  console.error(message);
  process.exitCode = 1;
};

const run = async () => {
  if (
    !models[fromModel] ||
    !models[toModel] ||
    flags.some((flag) => flag !== "--apply")
  ) {
    fail(
      "Usage: node scripts/transferRoleData.js <User|Manager|Admin> <oldId> <User|Manager|Admin> <newId> [--apply]",
    );
    return;
  }
  if (!mongoose.isValidObjectId(fromId) || !mongoose.isValidObjectId(toId)) {
    fail(
      "Invalid MongoDB ObjectId. Replace OLD_MANAGER_ID with the old account's actual 24-character _id; do not type the placeholder literally. No database changes were made.",
    );
    return;
  }
  if (!process.env.LINK) throw new Error("LINK is required in Backend/.env");

  await mongoose.connect(process.env.LINK);
  const source = await models[fromModel].findById(fromId).lean();
  const target = await models[toModel].findById(toId).lean();
  if (!target) {
    fail("Target account was not found.");
    return;
  }
  if (
    source &&
    String(source.organisation_id) !== String(target.organisation_id)
  ) {
    fail("Source and target accounts must belong to the same organisation.");
    return;
  }
  const doj = source?.date_of_joining || target.date_of_joining || null;

  const session = await mongoose.startSession();
  let retryCount = 0;
  try {
    while (true) {
      session.startTransaction();
      try {
        const accountFields = {};
        if (source?.date_of_joining) {
          accountFields.date_of_joining = source.date_of_joining;
        }
        for (const field of [
          "profile_image",
          "resume",
          "aadhaar_card",
          "pan_card",
          "experience_letter",
        ]) {
          if (source?.[field]) accountFields[field] = source[field];
        }
        if (Object.keys(accountFields).length) {
          await models[toModel].updateOne(
            { _id: toId, organisation_id: target.organisation_id },
            { $set: accountFields },
            { session },
          );
        }
        await preserveRoleTransitionData({
          organisation_id: target.organisation_id,
          fromModel,
          fromId,
          toModel,
          toId,
          session,
          replaceTargetLeaveBalance: true,
        });
        if (apply) {
          await session.commitTransaction();
          console.log("Transfer completed successfully.");
        } else {
          await session.abortTransaction();
          console.log(
            `Preflight passed. Would transfer leave balance, payroll, reimbursements, files, assets, chats, meetings, calls, and gamification from ${fromModel}:${fromId} to ${toModel}:${toId}.`,
          );
          if (!source) {
            console.log(
              "Source account is deleted; linked historical records can still be migrated.",
            );
          }
          if (doj) console.log(`DOJ to preserve: ${doj.toISOString()}`);
          else console.log("Warning: no source or target DOJ is available to copy.");
          console.log("Dry run aborted without saving. Add --apply to commit.");
        }
        break;
      } catch (error) {
        if (session.inTransaction()) {
          try {
            await session.abortTransaction();
          } catch (abortError) {
            console.error(
              "Failed to abort transfer transaction:",
              abortError.message,
            );
          }
        }
        if (
          error.hasErrorLabel?.("TransientTransactionError") &&
          retryCount < 2
        ) {
          retryCount += 1;
          console.warn(
            `Transient database conflict; retrying preflight/transfer (${retryCount}/2).`,
          );
          continue;
        }
        throw error;
      }
    }
  } finally {
    await session.endSession();
  }
};

run()
  .catch((error) => {
    console.error("Transfer failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (mongoose.connection.readyState) await mongoose.disconnect();
  });
