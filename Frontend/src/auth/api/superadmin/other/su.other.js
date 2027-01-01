import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/",
  withCredentials: true,
});

// Default approval rules matching the backend configuration.
const DEFAULT_NOTICE_RULES = {
  elApply: 15,
  elManager: 15,
  elAdmin: 7,
  wfh: 2,
  wfhPerMonth: 1,
};

export const reviewToAdmin = async (data) => {
  const res = await api.post("superadmin/reviewtoadmin", data);
  return res.data;
};

export const getAllReviews = async (params = {}) => {
  const res = await api.get("superadmin/allreviews", { params });
  return res.data;
};

export const setAdminHRRole = async (data) => {
  const res = await api.post("superadmin/set-hr-role", data);
  return res.data;
};

export const superAdminAcknowledgeReview = async (data) => {
  const res = await api.post("superadmin/review/acknowledge", data);
  return res.data;
};

export const getTodayCheckins = async () => {
  const res = await api.get("superadmin/getTodayCheckins");
  return res.data;
};

// Powers the Attendance Details modal.
export const getAttendanceOverview = async ({
  type = "today",
  month,
  year,
} = {}) => {
  const params = { type };

  if (type === "monthly") {
    if (month) params.month = month;
    if (year) params.year = year;
  }

  const res = await api.get("superadmin/attendance-overview", { params });
  return res.data;
};

// Attendance history.
export const getAttendanceHistory = async (
  employeeId,
  { startDate, endDate } = {},
) => {
  const params = {};

  if (startDate) params.startDate = startDate;
  if (endDate) params.endDate = endDate;

  const res = await api.get(`superadmin/attendance-history/${employeeId}`, {
    params,
  });

  return res.data;
};

export const getOrgInfo = async () => {
  const res = await api.get("superadmin/getorginfo");
  return res.data;
};

// Storage usage.
export const getStorageUsage = async (refresh = false) => {
  const res = await api.get("superadmin/storage-usage", {
    params: refresh ? { refresh: 1 } : {},
  });

  return res.data;
};

export const getStorageFiles = async (params) => {
  const res = await api.get("superadmin/storage-usage/files", { params });
  return res.data;
};

export const changeSuperAdminPassword = async (data) => {
  const res = await api.put("superadmin/changepassword", data);
  return res.data;
};

export const forgotPasswordSuperAdmin = async (data) => {
  const res = await api.post("superadmin/forgot-password", data);
  return res.data;
};

export const verifySuperAdminOtp = async (data) => {
  const res = await api.post("superadmin/verify-otp", data);
  return res.data;
};

export const resetSuperAdminPassword = async (data) => {
  const res = await api.post("superadmin/resetpassword", data);
  return res.data;
};

// Admin management.
export const createAdmin = async (data) => {
  const res = await api.post("superadmin/admin/create", data);
  return res.data;
};

export const updateAdmin = async (id, data) => {
  const res = await api.put(`superadmin/admin/update/${id}`, data);
  return res.data;
};

export const deleteAdmin = async (id) => {
  const res = await api.delete(`superadmin/admin/delete/${id}`);
  return res.data;
};

export const getAllAdmins = async () => {
  const res = await api.get("superadmin/admin/all");
  return res.data;
};

export const addManager = async (data) => {
  const res = await api.post("superadmin/addmanager", data);
  return res.data;
};

export const addEmployee = async (data) => {
  const res = await api.post("superadmin/addemployee", data);
  return res.data;
};

export const getAllManagers = async () => {
  const res = await api.get("superadmin/findallmanagers");
  return res.data;
};

export const getAllEmployees = async () => {
  const res = await api.get("superadmin/getallemployee");
  return res.data;
};

// ==========================================
// TEAM LEAD MANAGEMENT APIs
// ==========================================

// Promote Employee to Team Lead.
export const promoteEmployeeToTeamLead = async (employeeId) => {
  const res = await api.patch(
    `superadmin/employee/${employeeId}/promote-team-lead`,
  );

  return res.data;
};

// Assign Employee to Team Lead.
export const assignEmployeeToTeamLead = async (data) => {
  const res = await api.patch("superadmin/employee/assign-team-lead", data);

  return res.data;
};

// Get all employees assigned to a Team Lead.
export const getTeamLeadMembers = async (teamLeadId) => {
  const res = await api.get(`superadmin/team-lead/${teamLeadId}/members`);

  return res.data;
};

// Remove Employee from Team Lead.
export const removeEmployeeFromTeamLead = async (employeeId) => {
  const res = await api.patch(
    `superadmin/employee/${employeeId}/remove-team-lead`,
  );

  return res.data;
};

// Demote Team Lead back to Regular Employee.
export const demoteTeamLeadToEmployee = async (employeeId) => {
  const res = await api.patch(
    `superadmin/employee/${employeeId}/demote-team-lead`,
  );

  return res.data;
};

export const editEmployee = async (uid, data) => {
  const res = await api.put(`superadmin/editemployee/${uid}`, data);
  return res.data;
};

export const getParticularEmployee = async (uid) => {
  const res = await api.get(`superadmin/getperticularemployee/${uid}`);

  return res.data;
};

export const getParticularManager = async (uid) => {
  const res = await api.get(`superadmin/getperticularemanager/${uid}`);

  return res.data;
};

export const deleteEmployee = async (uid) => {
  const res = await api.delete(`superadmin/deleteuser/${uid}`);
  return res.data;
};

export const getNoOfEmployees = async () => {
  const res = await api.get("superadmin/noofemployee");
  return res.data;
};

export const getAllPersonalDocumentsSuperAdmin = async () => {
  const res = await api.get("superadmin/getallpersonaldocuments");

  return res.data;
};

export const getAllExpenseDocumentsSuperAdmin = async () => {
  const res = await api.get("superadmin/getallexpensedocuments");

  return res.data;
};

export const getDocumentDetailsSuperAdmin = async (documentId) => {
  const res = await api.get(`superadmin/getdocumentdetails/${documentId}`);

  return res.data;
};

export const getPermissions = async (id, user_model) => {
  const res = await api.get(`superadmin/getpermissions/${id}`, {
    params: { user_model },
  });

  return res.data;
};

export const updatePermissions = async ({ id, data }) => {
  const res = await api.put(`superadmin/updatepermissions/${id}`, data);

  return res.data;
};

export const setAdminWorkingStatus = async (id, working_status, extra = {}) => {
  const res = await api.patch(`superadmin/admin/${id}/working-status`, {
    working_status,
    ...extra,
  });

  return res.data;
};

export const getInactiveUsers = async () => {
  const res = await api.get("superadmin/inactive-users");
  return res.data;
};

export const getActiveUserCount = async () => {
  const res = await api.get("superadmin/active-user-count");
  return res.data;
};

// ==========================================
// LEAVE POLICY APIs
// ==========================================

// Get organisation leave policy.
export const getLeavePolicy = async () => {
  const res = await api.get("superadmin/leave-policy");
  return res.data;
};

// Update organisation leave policy.
export const setLeavePolicy = async (data) => {
  const res = await api.post("superadmin/leave-policy", data);
  return res.data;
};

// ==========================================
// KIOSK PASSWORD APIs
// ==========================================

export const getKioskPasswordStatus = async () => {
  const res = await api.get("superadmin/kiosk-password/status");

  return res.data;
};

export const setKioskPassword = async (data) => {
  const res = await api.put("superadmin/kiosk-password", data);

  return res.data;
};

// ==========================================
// ADMIN ROLE MANAGEMENT APIs
// ==========================================

export const promoteAdminToSuperAdmin = async (id) => {
  const res = await api.post(`superadmin/admin/${id}/promote/super-admin`);

  return res.data;
};

export const demoteSuperAdminToAdmin = async (id) => {
  const res = await api.post(`superadmin/admin/${id}/demote/super-admin`);

  return res.data;
};

export const demoteAdminToManager = async (id) => {
  const res = await api.post(`superadmin/admin/${id}/demote/manager`);

  return res.data;
};

export const getParticularAdmin = async (uid) => {
  const res = await api.get(`superadmin/getperticularadmin/${uid}`);

  return res.data;
};

// ==========================================
// LEAVE & WFH APPROVAL RULES APIs
// ==========================================

// Fetch Leave and WFH approval rules.
export const getNoticeRules = async () => {
  const res = await api.get("superadmin/notice-rules");

  // Backend response format:
  // { success: true, rules: { elApply, elManager, elAdmin, wfh, wfhPerMonth } }

  const rules = res?.data?.rules;

  // Prevent React Query from receiving undefined.
  // Use backend-compatible default values when rules are absent.
  if (!rules || typeof rules !== "object" || Array.isArray(rules)) {
    return { ...DEFAULT_NOTICE_RULES };
  }

  return {
    ...DEFAULT_NOTICE_RULES,
    ...rules,
  };
};

// Save Leave and WFH approval rules.
export const setNoticeRules = async (body) => {
  const payload = {
    ...DEFAULT_NOTICE_RULES,
    ...body,
  };

  const res = await api.put("superadmin/notice-rules", payload);

  const rules = res?.data?.rules;

  return {
    ...DEFAULT_NOTICE_RULES,
    ...(rules && typeof rules === "object" ? rules : payload),
  };
};
