const express = require("express");
const asyncHandler = require("../middleware/errorhandling/asynchandler");
const managerAuth = require("../middleware/auth/manager.middleware");
const adminAuth = require("../middleware/auth/admin.middleware");
const superAdminAuth = require("../middleware/auth/superadmin.middleware");
const { list, revoke } = require("../controllers/leaveRevoke.controller");

const router = express.Router();

for (const [role, auth] of Object.entries({ manager: managerAuth, admin: adminAuth, superadmin: superAdminAuth })) {
  router.get(`/${role}`, auth, asyncHandler(list(role)));
  router.post(`/${role}`, auth, asyncHandler(revoke(role)));
}

module.exports = router;
