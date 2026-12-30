const express = require("express");
const wfhRouter = express.Router();

const { applyGate, decisionGate } = require("../utils/approvalFlow.utils");
const asyncHandler = require("../middleware/errorhandling/asynchandler");
const managermiddleware = require("../middleware/auth/manager.middleware");
const employeemiddleware = require("../middleware/auth/employee.middleware");
const adminauthmiddleware = require("../middleware/auth/admin.middleware");
const superadminmiddleware = require("../middleware/auth/superadmin.middleware");

const {
  applyWFH,
  editWFH,
  deleteWFH,
  getMyWFH,
  getPendingWFH,
  getAllTeamWFH,
  approveWFH,
  rejectWFH,
  forwardWFH,
  managerApplyWFH,
  managerGetMyWFH,
  getForwardedWFH,
  approveForwardedWFH,
  rejectForwardedWFH,
  adminGetPendingWFH,
  adminApproveWFH,
  adminRejectWFH,
  adminForwardWFH,
  adminApplyWFH,
  adminGetMyWFH,
  superadminGetPendingWFH,
  superadminApproveWFH,
  superadminRejectWFH,
} = require("../controllers/wfh.controller");

wfhRouter.post(
  "/employee/applyWFH",
  employeemiddleware,
  applyGate("wfh"),
  asyncHandler(applyWFH),
);

wfhRouter.put(
  "/employee/editWFH/:id",
  employeemiddleware,
  applyGate("wfh"),
  asyncHandler(editWFH),
);

wfhRouter.delete(
  "/employee/deleteWFH/:id",
  employeemiddleware,
  asyncHandler(deleteWFH),
);

wfhRouter.get("/employee/getMyWFH", employeemiddleware, asyncHandler(getMyWFH));

wfhRouter.post(
  "/manager/applyWFH",
  managermiddleware,
  applyGate("wfh"),
  asyncHandler(managerApplyWFH),
);

wfhRouter.get(
  "/manager/getMyWFH",
  managermiddleware,
  asyncHandler(managerGetMyWFH),
);

wfhRouter.get(
  "/manager/getPendingWFH",
  managermiddleware,
  asyncHandler(getPendingWFH),
);

wfhRouter.get(
  "/manager/getAllTeamWFH",
  managermiddleware,
  asyncHandler(getAllTeamWFH),
);

wfhRouter.post(
  "/manager/approveWFH",
  managermiddleware,
  decisionGate("Manager", "wfh"),
  asyncHandler(approveWFH),
);

wfhRouter.post(
  "/manager/rejectWFH",
  managermiddleware,
  decisionGate("Manager", "wfh"),
  asyncHandler(rejectWFH),
);

wfhRouter.post(
  "/manager/forwardWFH",
  managermiddleware,
  asyncHandler(forwardWFH),
);

wfhRouter.post(
  "/admin/applyWFH",
  adminauthmiddleware,
  applyGate("wfh"),
  asyncHandler(adminApplyWFH),
);

wfhRouter.get(
  "/admin/getMyWFH",
  adminauthmiddleware,
  asyncHandler(adminGetMyWFH),
);

wfhRouter.get(
  "/admin/getPendingWFH",
  adminauthmiddleware,
  asyncHandler(adminGetPendingWFH),
);

wfhRouter.post(
  "/admin/approveWFH",
  adminauthmiddleware,
  decisionGate("Admin", "wfh"),
  asyncHandler(adminApproveWFH),
);

wfhRouter.post(
  "/admin/rejectWFH",
  adminauthmiddleware,
  decisionGate("Admin", "wfh"),
  asyncHandler(adminRejectWFH),
);

wfhRouter.post(
  "/admin/forwardWFH",
  adminauthmiddleware,
  asyncHandler(adminForwardWFH),
);

wfhRouter.get(
  "/superadmin/getPendingWFH",
  superadminmiddleware,
  asyncHandler(superadminGetPendingWFH),
);

wfhRouter.post(
  "/superadmin/approveWFH",
  superadminmiddleware,
  asyncHandler(superadminApproveWFH),
);

wfhRouter.post(
  "/superadmin/rejectWFH",
  superadminmiddleware,
  asyncHandler(superadminRejectWFH),
);
wfhRouter.get(
  "/manager/getForwardedWFH",
  managermiddleware,
  asyncHandler(getForwardedWFH),
);

wfhRouter.post(
  "/manager/approveForwardedWFH",
  managermiddleware,
  decisionGate("Manager", "wfh"),
  asyncHandler(approveForwardedWFH),
);

wfhRouter.post(
  "/manager/rejectForwardedWFH",
  managermiddleware,
  decisionGate("Manager", "wfh"),
  asyncHandler(rejectForwardedWFH),
);
module.exports = wfhRouter;
