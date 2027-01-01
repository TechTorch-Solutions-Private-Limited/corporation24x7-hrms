// Submit one manager's half-day SL request through the existing manager
// leave controller, preserving its approval routing and notifications.
//
// From Backend:
//   node scripts/SubmitHalfDaySLRequest.js
//   node scripts/SubmitHalfDaySLRequest.js --apply
//
// Dry run is the default. This creates a pending request only; it does not
// approve leave or deduct a leave balance.
const path = require("path");
const mongoose = require("mongoose");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

const Manager = require("../Models/manager.model");
const ManagerLeave = require("../Models/maleave.model");
require("../Models/policy.model");
require("../Models/policyVersion.model");
const notifyUtils = require("../utils/notify.utils");
const { requirePolicyAcknowledged } = require("../middleware/auth/policyGate.middleware");
const { parseISTDateOnly } = require("../utils/Istdate.utils");

const notificationTasks = [];
const originalNotifyLeaveApplied = notifyUtils.notifyLeaveApplied;
notifyUtils.notifyLeaveApplied = (payload) => {
  const task = originalNotifyLeaveApplied(payload);
  notificationTasks.push(task);
  return task;
};
const { applyleavem } = require("../controllers/manager.controller");

const EMPLOYEE_ID = "6b0eff8fbbeb85200b2e10b1";
const ORGANISATION_ID = "6a4d34617113a285bf08dd96";
const EMPLOYEE_NUMBER = "ENG17";
const REQUEST = {
  leaveType: "half_day_sl",
  startDate: "2026-12-21",
  endDate: "2026-12-21",
  reason: "Half-day SL requested; please confirm the reason with the employee before approval.",
};
const REJECTED_STATUSES = [
  "rejected_reporting_manager",
  "rejected_admin",
  "rejected_superadmin",
];
const APPLY = process.argv.includes("--apply");

const runMiddleware = (middleware, req) =>
  new Promise((resolve, reject) => {
    const res = {
      statusCode: 200,
      status(code) {
        this.statusCode = code;
        return this;
      },
      json(body) {
        resolve({ allowed: false, statusCode: this.statusCode, body });
      },
    };
    Promise.resolve(
      middleware(req, res, (error) => {
        if (error) reject(error);
        else resolve({ allowed: true });
      })
    ).catch(reject);
  });

const submitThroughController = (manager) =>
  new Promise((resolve, reject) => {
    const req = { manager, user: manager, body: REQUEST };
    const res = {
      statusCode: 200,
      status(code) {
        this.statusCode = code;
        return this;
      },
      json(body) {
        resolve({ statusCode: this.statusCode, body });
      },
    };
    Promise.resolve(
      applyleavem(req, res, (error) => reject(error || new Error("Leave submission failed.")))
    ).catch(reject);
  });

const run = async () => {
  if (!process.env.LINK) throw new Error("Missing LINK in Backend/.env");
  if (!mongoose.isValidObjectId(EMPLOYEE_ID) || !mongoose.isValidObjectId(ORGANISATION_ID)) {
    throw new Error("Configured employee or organisation ID is invalid.");
  }

  const manager = await Manager.findOne({
    _id: EMPLOYEE_ID,
    organisation_id: ORGANISATION_ID,
    empid: EMPLOYEE_NUMBER,
  });
  if (!manager) throw new Error("The configured manager and organisation did not match.");
  if (manager.working_status !== "working") {
    throw new Error("Manager is not currently marked as working; refusing to submit.");
  }

  const policyGate = await runMiddleware(requirePolicyAcknowledged, {
    manager,
    user: manager,
  });
  if (!policyGate.allowed) {
    throw new Error(policyGate.body?.message || "Manager has pending mandatory policy acknowledgements.");
  }

  const start = parseISTDateOnly(REQUEST.startDate);
  const end = parseISTDateOnly(REQUEST.endDate);
  const overlap = await ManagerLeave.findOne({
    manager: EMPLOYEE_ID,
    organisation_id: ORGANISATION_ID,
    status: { $nin: REJECTED_STATUSES },
    startDate: { $lte: end },
    endDate: { $gte: start },
  })
    .select("_id status leaveType")
    .lean();
  if (overlap) {
    throw new Error(`An existing non-rejected leave request overlaps these dates (${overlap.status}).`);
  }

  console.log(`Database: ${mongoose.connection.name}`);
  console.log(`Manager: ${EMPLOYEE_NUMBER}`);
  console.log(`Request: half-day SL on ${REQUEST.startDate}`);
  console.log(APPLY ? "Mode: APPLY" : "Mode: DRY RUN (no changes)");

  if (!APPLY) {
    console.log("\nDry run only. Add --apply to submit the request for approval.");
    return;
  }

  const result = await submitThroughController(manager);
  await Promise.all(notificationTasks);
  if (result.statusCode !== 200 || !result.body?.leave || !String(result.body.leave.status).startsWith("pending")) {
    throw new Error(`Leave request was not submitted successfully: ${JSON.stringify(result.body)}`);
  }

  console.log(`Submitted request ${result.body.leave._id} with status ${result.body.leave.status}.`);
  console.log("The request is pending approval; this script did not approve it or deduct leave balance.");
};

mongoose
  .connect(process.env.LINK)
  .then(run)
  .catch((error) => {
    console.error("Half-day SL request failed:", error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
