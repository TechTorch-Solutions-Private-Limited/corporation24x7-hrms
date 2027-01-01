import { useState, useRef, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { Country, State, City } from "country-state-city";
import { useAuth } from "../../auth/store/getmeauth/getmeauth";
import {
  FaEdit,
  FaTrash,
  FaSearch,
  FaFilter,
  FaTimes,
  FaUserTie,
  FaUserPlus,
  FaChevronLeft,
  FaChevronRight,
  FaFileExcel,
  FaArrowUp,
  FaArrowDown,
  FaEllipsisV,
  FaEnvelope,
  FaPhone,
  FaBuilding,
  FaMapMarkerAlt,
  FaIdCard,
  FaStar,
  FaUser,
  FaBriefcase,
  FaUniversity,
  FaFileAlt,
  FaShieldAlt,
  FaLock,
  FaToggleOn,
  FaToggleOff,
  FaKey,
  FaBan,
  FaExclamationTriangle,
  FaEye,
  FaEyeSlash,
  FaCalendarAlt,
} from "react-icons/fa";
import {
  useAddManager,
  useAddEmployee,
  useFindAllManagers,
  useFindAllManagerswithoutAdmin,
  useFindAllEmployeesFull,
  useGetMeAdmin,
} from "../../auth/server-state/adminauth/adminauth.hook";
import { uploadDocument } from "../../auth/api/adminapi/document/addocument.api";
import { prepareUploadFile } from "../../lib/prepareUploadFile";
import BulkOnboardingModal from "./BulkOnboardingModal";
import {
  getOrgTeams,
  assignTeamLead,
} from "../../auth/api/orgteam/orgteam.api";
import {
  useGetAllEmployee,
  useDeleteUser,
  useEditEmployee,
  useEditManager,
  usePromoteEmployeeToManager,
  usePromoteEmployeeToAdmin,
  usePromoteManagerToAdmin,
  useDemoteManagerToEmployee,
  useDemoteAdminToManager,
  useDemoteAdminToEmployee,
  useGetParticularEmployee,
  useGetParticularManager,
  useSetEmployeeWorkingStatus,
  useSetManagerWorkingStatus,
  useAdminInactiveUsers,
  useGetActiveUserCount,
} from "../../auth/server-state/adminother/adminother.hook";
import { useGetAllDepartments } from "../../auth/server-state/department/department.hook";
import { useFieldTeams } from "../../auth/server-state/fieldOperations/fieldOperations.hook";
import axios from "axios";
import * as XLSX from "xlsx";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/talent/api/",
  withCredentials: true,
});

export const DEPT_OPTIONS = ["OPR", "BPO", "ENG", "HR", "MGMT"];

export const DEPT_FULL_FORMS = {
  OPR: "Operations",
  BPO: "Business Process Outsourcing",
  ENG: "Engineering",
  HR: "Human Resources",
  MGMT: "Management",
};

export function useDepartmentOptions() {
  const { data, isLoading } = useGetAllDepartments();
  const departments = data?.departments;

  const options =
    departments && departments.length
      ? departments.map((d) => ({ value: d.code || d.name, label: d.name }))
      : DEPT_OPTIONS.map((code) => ({
          value: code,
          label: DEPT_FULL_FORMS[code],
        }));

  return { options, loading: isLoading };
}

const LOCATIONS = [
  "Noida",
  "Bareilly",
  "Delhi",
  "Mumbai",
  "Gurugram",
  "Bengaluru",
  "Hyderabad",
  "Pune",
  "Chennai",
  "Kolkata",
  "Ahmedabad",
  "Jaipur",
  "Lucknow",
  "Chandigarh",
  "Indore",
  "Nagpur",
  "Surat",
  "Kochi",
  "Coimbatore",
  "Bhopal",
  "Vadodara",
  "Visakhapatnam",
  "Nashik",
  "Kanpur",
  "Patna",
  "Ludhiana",
  "Agra",
  "Meerut",
  "Faridabad",
  "Ghaziabad",
  "Thane",
  "Navi Mumbai",
  "Vijayawada",
  "Mysuru",
  "Ranchi",
  "Raipur",
  "Dehradun",
  "Amritsar",
  "Varanasi",
  "Guwahati",
];

const WORKING_STATUSES = ["working", "resigned", "fired", "terminated"];
const IRREVERSIBLE_STATUSES = ["resigned", "terminated"];
const ALL_COUNTRIES = Country.getAllCountries();

const EMPTY_EMP = {
  empid: "",
  f_name: "",
  l_name: "",
  work_email: "",
  password: "",
  confirm_password: "",
  gender: "",
  marital_status: "single",
  personal_contact: "",
  e_contact: "",
  department: "",
  designation: "",
  role: "employee",
  employeeType: "Regular Employee",
  office_location_country: "IN",
  office_location_state: "",
  office_location: "",
  Under_manager: "",
  address: "",
  city: "",
  state: "",
  pincode: "",
  country: "IN",
  same_as_residential: false,
  permanent_address: "",
  permanent_city: "",
  permanent_state: "",
  permanent_pincode: "",
  permanent_country: "IN",
  aadhaar_number: "",
  pan_number: "",
  is_fresher: true,
  total_experience: "",
  previous_company: "",
  previous_designation: "",
  bank_name: "",
  account_holder_name: "",
  account_number: "",
  ifsc_code: "",
  resume: "",
  aadhaar_card: "",
  pan_card: "",
  experience_letter: "",
  isFieldEmployee: false,
  fieldTeamId: "",
  fieldTerritory: "",
  workerType: "employee",
  contract_kind: "individual",
  contract_vendorName: "",
  contract_gstNumber: "",
  contract_startDate: "",
  contract_endDate: "",
  contract_rateType: "monthly",
  contract_rate: "",
  contract_tdsPercent: "10",
  contract_scope: "",
};

const EMPTY_MGR = {
  empid: "",
  f_name: "",
  l_name: "",
  work_email: "",
  password: "",
  confirm_password: "",
  gender: "",
  marital_status: "single",
  personal_contact: "",
  e_contact: "",
  department: "",
  designation: "",
  role: "manager",
  office_location_country: "IN",
  office_location_state: "",
  office_location: "",
  reporting_manager: "",
  address: "",
  city: "",
  state: "",
  pincode: "",
  country: "IN",
  same_as_residential: false,
  permanent_address: "",
  permanent_city: "",
  permanent_state: "",
  permanent_pincode: "",
  permanent_country: "IN",
  aadhaar_number: "",
  pan_number: "",
  is_fresher: true,
  total_experience: "",
  previous_company: "",
  previous_designation: "",
  bank_name: "",
  account_holder_name: "",
  account_number: "",
  ifsc_code: "",
  resume: "",
  aadhaar_card: "",
  pan_card: "",
  experience_letter: "",
};

const BASE_PERMISSIONS = {
  leave: { can_apply_leave: true },
  reimbursement: { can_submit_claim: true },
  timesheet: { can_access: true },
  review: { can_access: true },
  navigation: {
    can_view_dashboard: true,
    can_view_self_service: true,
    can_view_organisation: true,
    can_view_settings: true,
    can_view_policies: true,
    can_view_training: true,
    can_view_field_operations: true,
  },
  adminAccess: {
    can_manage_policy_management: false,
    can_manage_torchx_management: false,
    can_manage_onboarding: false,
    can_manage_timesheet_admin: false,
    can_manage_asset_management: false,
  },
  payroll: { can_view_own_payslips: true, can_manage_payroll: false },
  reports: {
    can_view_reports: false,
    can_export_reports: false,
    can_view_all_employees: false,
    can_view_hr_reports: false,
    can_view_attendance_reports: false,
    can_view_leave_reports: false,
    can_view_timesheet_reports: false,
    can_view_expense_reports: false,
    can_view_performance_reports: false,
  },
};

const EMP_DEFAULT_PERMISSIONS = {
  ...BASE_PERMISSIONS,
  announcements: {
    can_view_announcements: true,
    can_create_announcement: false,
    can_edit_announcement: false,
    can_delete_announcement: false,
  },
  documents: { can_upload_documents: true, can_view_all_documents: false },
  tickets: {
    can_raise_ticket: true,
    can_view_all_tickets: false,
    can_resolve_ticket: false,
    can_rate_ticket: true,
  },
  recruitment: {
    can_view_hiring_requisitions: false,
    can_create_hiring_requisition: false,
    can_view_candidates: false,
    can_add_candidate: false,
  },
};

const MGR_DEFAULT_PERMISSIONS = {
  ...BASE_PERMISSIONS,
  announcements: {
    can_view_announcements: true,
    can_create_announcement: false,
    can_edit_announcement: false,
    can_delete_announcement: false,
  },
  documents: { can_upload_documents: true, can_view_all_documents: true },
  tickets: {
    can_raise_ticket: true,
    can_view_all_tickets: true,
    can_resolve_ticket: true,
    can_rate_ticket: true,
  },
  recruitment: {
    can_view_hiring_requisitions: true,
    can_create_hiring_requisition: true,
    can_view_candidates: false,
    can_add_candidate: false,
  },
};

const ADMIN_PERMISSIONS = {
  ...BASE_PERMISSIONS,
  announcements: {
    can_view_announcements: true,
    can_create_announcement: true,
    can_edit_announcement: true,
    can_delete_announcement: true,
  },
  documents: { can_upload_documents: true, can_view_all_documents: true },
  tickets: {
    can_raise_ticket: true,
    can_view_all_tickets: true,
    can_resolve_ticket: true,
    can_rate_ticket: true,
  },
  recruitment: {
    can_view_hiring_requisitions: true,
    can_create_hiring_requisition: true,
    can_view_candidates: true,
    can_add_candidate: true,
  },
};

const EMP_STEPS = [
  { label: "Basic Info", icon: "👤" },
  { label: "Work", icon: "💼" },
  { label: "Address", icon: "🏠" },
  { label: "Identity", icon: "🪪" },
  { label: "Experience", icon: "📋" },
  { label: "Bank & Docs", icon: "🏦" },
  { label: "Permissions", icon: "🔐" },
];

const inputCls =
  "w-full px-3 py-2.5 rounded-lg border border-[#F4C0D1] bg-[#F9F8F2] text-sm text-[#730042] " +
  "focus:outline-none focus:border-[#CD166E] focus:ring-2 focus:ring-[#CD166E]/20 transition-all placeholder-[#993556]/50 " +
  "font-['DM_Sans',system-ui,sans-serif] disabled:opacity-50 disabled:cursor-not-allowed";

const PWD_REGEX =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[6-9]\d{9}$/;
const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;
const AADHAAR_REGEX = /^\d{12}$/;
const PINCODE_REGEX = /^\d{6}$/;
const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/;
const ACCOUNT_REGEX = /^\d{9,18}$/;
const URL_REGEX = /^https?:\/\/.+/;
const GST_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const RATE_TYPE_LABELS = {
  hourly: "per hour",
  daily: "per day",
  monthly: "per month",
  fixed: "fixed fee",
};
const NAME_REGEX = /^[A-Za-z\s.'-]{2,50}$/;

function generatePassword() {
  const upper = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const lower = "abcdefghijklmnopqrstuvwxyz";
  const digits = "0123456789";
  const special = "@$!%*?&";
  const all = upper + lower + digits + special;
  const chars = [
    upper[Math.floor(Math.random() * upper.length)],
    lower[Math.floor(Math.random() * lower.length)],
    digits[Math.floor(Math.random() * digits.length)],
    special[Math.floor(Math.random() * special.length)],
  ];
  for (let i = 0; i < 8; i += 1) {
    chars.push(all[Math.floor(Math.random() * all.length)]);
  }
  return chars.sort(() => Math.random() - 0.5).join("");
}

const numericOnly = (value) => value.replace(/\D/g, "");

const formatDate = (value) => {
  if (!value || Number.isNaN(new Date(value).getTime())) return null;
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
};

function exportToCSV(data) {
  const dateStamp = new Date().toISOString().slice(0, 10);
  const FULL_HEADERS = [
    "Employee ID",
    "First Name",
    "Last Name",
    "Work Email",
    "Gender",
    "Marital Status",
    "Personal Contact",
    "Emergency Contact",
    "Role",
    "Department",
    "Designation",
    "Office Location",
    "Reporting / Under Manager",
    "Is Fresher",
    "Total Experience",
    "Previous Company",
    "Previous Designation",
    "Residential Address",
    "Residential City",
    "Residential State",
    "Residential Pincode",
    "Residential Country",
    "PAN Number",
    "Bank Name",
    "Account Holder Name",
    "Account Number",
    "IFSC Code",
    "Resume URL",
    "PAN Card URL",
    "Experience Letter URL",
    "Status",
    "Working Status",
  ];

  const buildRow = (u) => {
    const reportingPerson = u.Under_manager || u.reporting_manager;
    return [
      u.empid ?? "",
      u.f_name ?? "",
      u.l_name ?? "",
      u.work_email ?? "",
      u.gender ?? "",
      u.marital_status ?? "",
      u.personal_contact ?? "",
      u.e_contact ?? "",
      u.role ?? "",
      DEPT_FULL_FORMS[u.department] ?? u.department ?? "",
      u.designation ?? "",
      u.office_location ?? "",
      reportingPerson
        ? `${reportingPerson.f_name ?? ""} ${reportingPerson.l_name ?? ""}`.trim()
        : "",
      u.is_fresher ? "Yes" : "No",
      u.total_experience ?? "",
      u.previous_company ?? "",
      u.previous_designation ?? "",
      u.address ?? "",
      u.city ?? "",
      u.state ?? "",
      u.pincode ?? "",
      u.country ?? "",
      u.pan_number ?? "",
      u.bank_name ?? "",
      u.account_holder_name ?? "",
      u.account_number ?? "",
      u.ifsc_code ?? "",
      u.resume ?? "",
      u.pan_card ?? "",
      u.experience_letter ?? "",
      u.status ?? "",
      u.working_status ?? "",
    ];
  };

  const downloadXLSX = (rows, filename, sheetName) => {
    const worksheet = XLSX.utils.aoa_to_sheet([FULL_HEADERS, ...rows]);
    worksheet["!cols"] = FULL_HEADERS.map((header, colIdx) => {
      let maxLen = header.length;
      rows.forEach((row) => {
        maxLen = Math.max(maxLen, String(row[colIdx] ?? "").length);
      });
      return { wch: Math.min(Math.max(maxLen + 2, 10), 45) };
    });
    worksheet["!freeze"] = { xSplit: 0, ySplit: 1 };
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
    XLSX.writeFile(workbook, filename);
  };

  const getType = (u) =>
    u.type ||
    (u.role === "manager" || u.role === "senior_manager"
      ? "manager"
      : "employee");

  const employees = data.filter((u) => getType(u) === "employee");
  const managers = data.filter((u) => getType(u) === "manager");

  if (employees.length > 0) {
    downloadXLSX(
      employees.map(buildRow),
      `Torchx-Talent-Employee-${dateStamp}.xlsx`,
      "Employees",
    );
  }
  if (managers.length > 0) {
    downloadXLSX(
      managers.map(buildRow),
      `Torchx-Talent-Manager-${dateStamp}.xlsx`,
      "Managers",
    );
  }
}

function Field({ label, error, children, required, span2 }) {
  return (
    <div className={`flex flex-col gap-1 ${span2 ? "sm:col-span-2" : ""}`}>
      <label className="text-[11px] font-semibold uppercase tracking-wider text-[#993556]">
        {label}
        {required && <span className="text-[#CD166E] ml-0.5">*</span>}
      </label>
      {children}
      {error && (
        <span className="text-[11px] text-[#A32D2D] flex items-center gap-1">
          ⚠ {error}
        </span>
      )}
    </div>
  );
}

function PasswordField({
  label,
  name,
  value,
  onChange,
  error,
  required = true,
  onGenerate,
}) {
  const [show, setShow] = useState(false);
  return (
    <Field label={label} required={required} error={error}>
      <div className="relative">
        <input
          name={name}
          type={show ? "text" : "password"}
          placeholder={label}
          value={value}
          onChange={onChange}
          className={inputCls}
        />
        <button
          type="button"
          onClick={() => setShow((prev) => !prev)}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-[#993556]"
        >
          {show ? <FaEyeSlash size={13} /> : <FaEye size={13} />}
        </button>
      </div>
      {onGenerate && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onGenerate}
            className="text-xs font-semibold text-[#CD166E] hover:underline mt-1"
          >
            Generate Password
          </button>
        </div>
      )}
    </Field>
  );
}

function FileUploadField({
  label,
  name,
  value,
  onChange,
  error,
  accept = ".pdf,.jpg,.jpeg,.png",
}) {
  const inputRef = useRef();
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const fileName = value
    ? decodeURIComponent(value.split("/").pop().split("?")[0])
    : "";

  const handleFileSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadError("");
    try {
      const formData = new FormData();
      const prepared = await prepareUploadFile(file);
      formData.append("file", prepared);
      formData.append("title", label);
      formData.append("fileType", "personal");
      const res = await uploadDocument(formData);
      const url =
        res?.url ||
        res?.data?.url ||
        res?.document?.url ||
        res?.data?.document?.url ||
        res?.fileUrl ||
        res?.data?.fileUrl;
      if (!url) throw new Error("No URL returned from upload");
      onChange({ target: { name, value: url } });
    } catch (err) {
      setUploadError(err?.message || "Upload failed. Try again.");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <Field label={label} error={error || uploadError}>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        onChange={handleFileSelect}
        className="hidden"
        id={`file-${name}`}
      />
      {value ? (
        <div className="flex items-center gap-2 px-3 py-2.5 rounded-lg border border-[#F4C0D1] bg-[#F9F8F2]">
          <FaFileAlt size={12} className="text-[#730042] flex-shrink-0" />
          <a
            href={value}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm text-[#730042] truncate flex-1 hover:underline"
          >
            {fileName || "View file"}
          </a>
          <button
            type="button"
            onClick={() => {
              onChange({ target: { name, value: "" } });
              setUploadError("");
            }}
            className="text-[#993556] hover:text-[#CD166E] flex-shrink-0"
          >
            <FaTimes size={12} />
          </button>
        </div>
      ) : (
        <label
          htmlFor={`file-${name}`}
          className={`${inputCls} flex items-center justify-center gap-2 cursor-pointer ${uploading ? "opacity-60 pointer-events-none" : ""}`}
        >
          {uploading ? "Uploading…" : "+ Upload file"}
        </label>
      )}
    </Field>
  );
}

function Avatar({ name, size = "md", image }) {
  const safe = name || "??";
  const initials = safe
    .split(" ")
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
  const colors = ["#CD166E", "#730042", "#993556", "#72243E", "#A0186A"];
  const color = colors[safe.charCodeAt(0) % colors.length];
  const sz =
    size === "lg"
      ? "w-16 h-16 text-xl"
      : size === "sm"
        ? "w-7 h-7 text-[10px]"
        : "w-8 h-8 text-xs";
  return (
    <div
      className={`${sz} relative overflow-hidden rounded-full flex items-center justify-center font-bold text-white flex-shrink-0`}
      style={{ background: color }}
    >
      {initials}
      {image && (
        <img
          src={image}
          alt=""
          className="absolute inset-0 h-full w-full rounded-full object-cover"
          onError={(event) => event.currentTarget.remove()}
        />
      )}
    </div>
  );
}

function Badge({ label, type = "dept" }) {
  const styles = {
    dept: "bg-[#FBEAF0] text-[#730042]",
    role: "bg-[#FEF3E8] text-[#7A3500]",
    manager: "bg-[#EEEDFE] text-[#3C3489]",
    smgr: "bg-[#E1F5EE] text-[#085041]",
    admin: "bg-[#FEF3C7] text-[#92400E]",
    teamlead: "bg-[#730042] text-white",
    contractor: "bg-[#E6F1FB] text-[#0C447C]",
    active: "bg-[#D1FAE5] text-[#065F46]",
    inactive: "bg-[#F3F4F6] text-[#6B7280]",
    suspended: "bg-[#FEE2E2] text-[#991B1B]",
    working: "bg-[#D1FAE5] text-[#065F46]",
    resigned: "bg-[#FEF3C7] text-[#92400E]",
    fired: "bg-[#FEE2E2] text-[#991B1B]",
    terminated: "bg-[#F3F4F6] text-[#374151]",
  };
  return (
    <span
      className={`px-2 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap ${styles[type] ?? styles.dept}`}
    >
      {label}
    </span>
  );
}

function WorkingStatusBadge({ status }) {
  if (!status || status === "working")
    return <Badge label="Working" type="working" />;
  if (status === "resigned") return <Badge label="Resigned" type="resigned" />;
  if (status === "fired") return <Badge label="Fired" type="fired" />;
  if (status === "terminated")
    return <Badge label="Terminated" type="terminated" />;
  return <Badge label={status} type="inactive" />;
}

function validateContactInfo(form) {
  const err = {};
  if (!form.empid?.trim()) err.empid = "Required";
  if (!form.f_name) err.f_name = "Required";
  else if (!NAME_REGEX.test(form.f_name)) err.f_name = "Enter a valid name";
  if (form.l_name && !NAME_REGEX.test(form.l_name))
    err.l_name = "Enter a valid name";
  if (!form.work_email) err.work_email = "Required";
  else if (!EMAIL_REGEX.test(form.work_email))
    err.work_email = "Invalid email address";
  if (!form.password) err.password = "Required";
  else if (!PWD_REGEX.test(form.password))
    err.password =
      "Min 8 chars, 1 uppercase, 1 lowercase, 1 number, 1 special character";
  if (!form.confirm_password) err.confirm_password = "Required";
  else if (form.confirm_password !== form.password)
    err.confirm_password = "Passwords do not match";
  if (!form.gender) err.gender = "Required";
  if (!form.personal_contact) err.personal_contact = "Required";
  else if (!PHONE_REGEX.test(form.personal_contact))
    err.personal_contact = "Must be a valid 10-digit Indian mobile number";
  if (!form.e_contact) err.e_contact = "Required";
  else if (!PHONE_REGEX.test(form.e_contact))
    err.e_contact = "Must be a valid 10-digit Indian mobile number";
  else if (form.personal_contact && form.e_contact === form.personal_contact)
    err.e_contact = "Emergency contact must be different from personal contact";
  return err;
}

function validateWorkInfo(form) {
  const err = {};
  if (!form.department) err.department = "Required";
  if (!form.designation?.trim()) err.designation = "Required";
  if (!form.office_location_country) err.office_location_country = "Required";
  if (!form.office_location_state) err.office_location_state = "Required";
  if (!form.office_location) err.office_location = "Required";
  return err;
}

function validateAddressInfo(form) {
  const err = {};
  if (!form.address?.trim()) err.address = "Required";
  if (!form.country) err.country = "Required";
  if (!form.state) err.state = "Required";
  if (!form.city) err.city = "Required";
  if (!form.pincode) err.pincode = "Required";
  else if (!PINCODE_REGEX.test(form.pincode))
    err.pincode = "Must be a valid 6-digit pincode";
  if (form.permanent_pincode && !PINCODE_REGEX.test(form.permanent_pincode))
    err.permanent_pincode = "Must be a valid 6-digit pincode";
  return err;
}

function validateIdentityInfo(form) {
  const err = {};
  if (form.aadhaar_number && !AADHAAR_REGEX.test(form.aadhaar_number))
    err.aadhaar_number = "Must be exactly 12 digits";
  if (form.pan_number && !PAN_REGEX.test(form.pan_number))
    err.pan_number = "Invalid PAN format (e.g. ABCDE1234F)";
  if (form.workerType === "contractor" && !form.pan_number)
    err.pan_number = "PAN is required for contractors (needed for TDS)";
  return err;
}

function validateContractInfo(form) {
  const err = {};
  if (form.workerType !== "contractor") return err;
  if (form.contract_kind === "agency" && !form.contract_vendorName?.trim())
    err.contract_vendorName = "Required";
  if (!form.contract_startDate) err.contract_startDate = "Required";
  if (!form.contract_endDate) err.contract_endDate = "Required";
  else if (
    form.contract_startDate &&
    form.contract_endDate <= form.contract_startDate
  )
    err.contract_endDate = "Must be after start date";
  if (!form.contract_rate || Number(form.contract_rate) <= 0)
    err.contract_rate = "Enter a valid rate";
  if (form.contract_tdsPercent !== "" && form.contract_tdsPercent != null) {
    const tds = Number(form.contract_tdsPercent);
    if (Number.isNaN(tds) || tds < 0 || tds > 30)
      err.contract_tdsPercent = "Must be between 0 and 30";
  }
  if (form.contract_gstNumber && !GST_REGEX.test(form.contract_gstNumber))
    err.contract_gstNumber = "Invalid GST number";
  return err;
}

function buildContractPayload(form) {
  return {
    contractorKind: form.contract_kind || "individual",
    vendorName:
      form.contract_kind === "agency"
        ? form.contract_vendorName?.trim() || ""
        : "",
    gstNumber: form.contract_gstNumber || "",
    startDate: form.contract_startDate,
    endDate: form.contract_endDate,
    rateType: form.contract_rateType || "monthly",
    rate: Number(form.contract_rate),
    tdsPercent:
      form.contract_tdsPercent === "" || form.contract_tdsPercent == null
        ? undefined
        : Number(form.contract_tdsPercent),
    scope: form.contract_scope || "",
  };
}

function validateExperienceInfo(form) {
  const err = {};
  if (!form.is_fresher && form.total_experience) {
    const exp = parseFloat(form.total_experience);
    if (Number.isNaN(exp) || exp < 0 || exp > 50)
      err.total_experience = "Enter a valid experience (0-50 years)";
  }
  return err;
}

function validateBankInfo(form) {
  const err = {};
  const fields = [
    form.bank_name,
    form.account_holder_name,
    form.account_number,
    form.ifsc_code,
  ];
  if (fields.some(Boolean) && !fields.every(Boolean))
    err.bank_group = "Fill all bank details together or leave all blank";
  if (form.account_holder_name && !NAME_REGEX.test(form.account_holder_name))
    err.account_holder_name = "Only letters allowed, no numbers";
  if (form.account_number && !ACCOUNT_REGEX.test(form.account_number))
    err.account_number = "Account number must be 9-18 digits";
  if (form.ifsc_code && !IFSC_REGEX.test(form.ifsc_code))
    err.ifsc_code = "Invalid IFSC code format (e.g. SBIN0001234)";
  for (const docField of [
    "resume",
    "aadhaar_card",
    "pan_card",
    "experience_letter",
  ]) {
    if (form[docField] && !URL_REGEX.test(form[docField]))
      err[docField] = "Must be a valid URL starting with https://";
  }
  return err;
}

function ModalShell({
  title,
  subtitle,
  icon,
  onClose,
  onSubmit,
  steps,
  currentStep,
  setCurrentStep,
  children,
  accentColor = "#CD166E",
}) {
  const totalSteps = steps?.length ?? 0;
  const isStepMode = totalSteps > 0;
  const isFirst = !isStepMode || currentStep === 0;
  const isLast = !isStepMode || currentStep === totalSteps - 1;

  return (
    <div
      className="fixed inset-0 flex items-end sm:items-center justify-center z-50 p-0 sm:p-4"
      style={{ background: "rgba(115,0,66,0.40)", backdropFilter: "blur(3px)" }}
    >
      <div className="bg-white w-full sm:max-w-2xl rounded-t-2xl sm:rounded-2xl flex flex-col max-h-[96vh] sm:max-h-[92vh] border-t sm:border border-[#F4C0D1] shadow-2xl">
        <div
          className="flex items-center justify-between px-4 sm:px-6 py-3 sm:py-4 rounded-t-2xl flex-shrink-0"
          style={{ background: accentColor }}
        >
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <span className="text-white text-lg sm:text-xl flex-shrink-0">
              {icon}
            </span>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-white truncate">
                {title}
              </h2>
              <p
                className="text-[11px] sm:text-xs"
                style={{ color: "rgba(255,255,255,0.75)" }}
              >
                {isStepMode
                  ? `Step ${currentStep + 1} of ${totalSteps} — ${steps[currentStep].label}`
                  : subtitle || "Fill in all required fields"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-white flex-shrink-0 ml-2"
            style={{ background: "rgba(255,255,255,0.18)" }}
          >
            <FaTimes size={13} />
          </button>
        </div>

        {isStepMode && (
          <div className="px-3 sm:px-6 pt-3 pb-2 bg-white border-b border-[#F4C0D1] flex-shrink-0">
            <div className="flex items-center gap-1 overflow-x-auto pb-1">
              {steps.map((s, i) => (
                <div
                  key={s.label}
                  className="flex items-center gap-1 flex-shrink-0"
                >
                  <button
                    type="button"
                    onClick={() => setCurrentStep(i)}
                    className="flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold transition-all"
                    style={
                      i === currentStep
                        ? { background: accentColor, color: "#fff" }
                        : i < currentStep
                          ? { background: "#FBEAF0", color: "#730042" }
                          : { background: "#F9F8F2", color: "#993556" }
                    }
                  >
                    <span>{s.icon}</span>
                    <span className="hidden sm:inline">{s.label}</span>
                  </button>
                  {i < totalSteps - 1 && (
                    <div
                      className="w-2 sm:w-3 h-0.5 rounded-full flex-shrink-0"
                      style={{
                        background: i < currentStep ? accentColor : "#F4C0D1",
                      }}
                    />
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="overflow-y-auto p-3 sm:p-6 flex-1 bg-[#F9F8F2]">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
            {children}
          </div>
        </div>

        <div className="px-3 sm:px-6 py-3 sm:py-4 border-t border-[#F4C0D1] flex flex-col-reverse sm:flex-row justify-between gap-2 bg-[#F9F8F2] flex-shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-3 sm:px-5 py-2 sm:py-2.5 rounded-xl border border-[#F4C0D1] text-[#730042] text-xs sm:text-sm font-semibold hover:bg-[#FBEAF0]"
          >
            Cancel
          </button>
          <div className="flex gap-2">
            {isStepMode && !isFirst && (
              <button
                type="button"
                onClick={() => setCurrentStep((s) => s - 1)}
                className="flex-1 sm:flex-none flex items-center justify-center gap-1 sm:gap-1.5 px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl border border-[#F4C0D1] text-[#730042] text-xs sm:text-sm font-semibold hover:bg-[#FBEAF0]"
              >
                <FaChevronLeft size={10} />
                <span>Prev</span>
              </button>
            )}
            {isStepMode && !isLast ? (
              <button
                type="button"
                onClick={() => setCurrentStep((s) => s + 1)}
                className="flex-1 sm:flex-none flex items-center justify-center gap-1 sm:gap-1.5 px-3 sm:px-5 py-2 sm:py-2.5 rounded-xl text-white text-xs sm:text-sm font-semibold hover:opacity-90"
                style={{ background: accentColor }}
              >
                <span>Next</span>
                <FaChevronRight size={10} />
              </button>
            ) : (
              <button
                type="button"
                onClick={onSubmit}
                className="flex-1 sm:flex-none px-4 sm:px-6 py-2 sm:py-2.5 rounded-xl text-white text-xs sm:text-sm font-semibold hover:opacity-90"
                style={{ background: accentColor }}
              >
                Submit
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function ConfirmModal({
  title,
  message,
  icon,
  confirmLabel,
  confirmColor,
  onConfirm,
  onCancel,
  children,
}) {
  return (
    <div
      className="fixed inset-0 flex items-end sm:items-center justify-center z-50 p-0 sm:p-4"
      style={{ background: "rgba(115,0,66,0.40)", backdropFilter: "blur(3px)" }}
    >
      <div className="bg-white rounded-t-2xl sm:rounded-2xl w-full sm:max-w-sm p-5 sm:p-6 flex flex-col gap-4 border-t sm:border border-[#F4C0D1] shadow-2xl max-h-[92vh] overflow-y-auto">
        <div className="text-center">
          <div className="text-3xl sm:text-4xl mb-2">{icon}</div>
          <h3 className="text-base sm:text-lg font-bold text-[#730042]">
            {title}
          </h3>
          <p className="text-xs sm:text-sm text-[#993556] mt-1">{message}</p>
        </div>
        {children}
        <div className="flex flex-col-reverse sm:flex-row gap-3 justify-center">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 sm:px-5 py-2 rounded-xl border border-[#F4C0D1] text-xs sm:text-sm font-semibold text-[#730042] hover:bg-[#FBEAF0]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="px-4 sm:px-5 py-2 rounded-xl text-white text-xs sm:text-sm font-semibold hover:opacity-90"
            style={{ background: confirmColor || "#A32D2D" }}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

function Popup({ type = "success", message, onClose }) {
  const colors = {
    success: "#22C55E",
    error: "#DC2626",
    info: "#185FA5",
  };
  return (
    <div className="fixed top-4 right-4 sm:top-5 sm:right-5 z-[100] max-w-[calc(100vw-2rem)]">
      <div
        className="min-w-[240px] sm:min-w-[280px] max-w-sm px-3 sm:px-4 py-2.5 sm:py-3 rounded-xl bg-white border-2 flex items-start justify-between gap-3 shadow-lg"
        style={{ borderColor: "#730042" }}
      >
        <span
          className="text-xs sm:text-sm font-semibold"
          style={{ color: colors[type] || colors.success }}
        >
          {message}
        </span>
        <button
          type="button"
          onClick={onClose}
          className="flex-shrink-0 hover:opacity-70"
          style={{ color: colors[type] || colors.success }}
        >
          ✕
        </button>
      </div>
    </div>
  );
}

function TeamLeadField({ employeeId }) {
  const [data, setData] = useState(null);
  const [value, setValue] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    getOrgTeams()
      .then((res) => {
        if (!active) return;
        setData(res);
        const me = res.people?.find((p) => p._id === employeeId);
        setValue(me?.teamLeadId || "");
      })
      .catch((err) => active && setMessage(err.message));
    return () => {
      active = false;
    };
  }, [employeeId]);

  const me = data?.people?.find((p) => p._id === employeeId);
  const isLead = me?.employeeType === "Team Lead" || me?.isTeamLead;
  const leads = (data?.teamLeads ?? []).filter((t) => t._id !== employeeId);

  const save = async () => {
    setSaving(true);
    setMessage("");
    try {
      await assignTeamLead({ employeeId, teamLeadId: value || null });
      setMessage("Team Lead saved.");
    } catch (err) {
      setMessage(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (isLead) return null;

  return (
    <div className="col-span-1 sm:col-span-2">
      <Field label="Team Lead">
        <div className="flex gap-2">
          <select
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              setMessage("");
            }}
            disabled={!data}
            className={inputCls}
          >
            <option value="">No Team Lead</option>
            {leads.map((t) => (
              <option key={t._id} value={t._id}>
                {t.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={save}
            disabled={!data || saving}
            className="px-4 rounded-lg bg-[#730042] text-white text-xs font-semibold shrink-0 disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save Team Lead"}
          </button>
        </div>
        {message && <p className="text-xs text-gray-600 mt-1">{message}</p>}
      </Field>
    </div>
  );
}

export default function EmployeeTable() {
  const { data: actorAuth } = useAuth();
  const canGrantAdminModules = ["admin", "senior_admin", "official"].includes(
    actorAuth?.role,
  );
  const { options: deptOptions } = useDepartmentOptions();

  const [open, setOpen] = useState(false);
  const [openBulkOnboard, setOpenBulkOnboard] = useState(false);
  const [openManager, setOpenManager] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [popup, setPopup] = useState({
    show: false,
    type: "success",
    message: "",
  });
  const [empStep, setEmpStep] = useState(0);
  const [mgrStep, setMgrStep] = useState(0);
  const [empForm, setEmpForm] = useState(EMPTY_EMP);
  const [mgrForm, setMgrForm] = useState(EMPTY_MGR);
  const [empErrors, setEmpErrors] = useState({});
  const [mgrErrors, setMgrErrors] = useState({});
  const [empPerms, setEmpPerms] = useState(EMP_DEFAULT_PERMISSIONS);
  const [mgrPerms, setMgrPerms] = useState(MGR_DEFAULT_PERMISSIONS);
  const [editTarget, setEditTarget] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [editErrors, setEditErrors] = useState({});
  const [editLockMessage, setEditLockMessage] = useState("");
  const [openEdit, setOpenEdit] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [showInactive, setShowInactive] = useState(false);
  const [filters, setFilters] = useState({
    search: "",
    department: "",
    role: "",
    location: "",
    gender: "",
    type: "",
    status: "",
    working_status: "",
  });

  const { data: adminData } = useGetMeAdmin();
  const currentAdminId = adminData?.user?._id || adminData?._id;
  const { mutate: addEmployeeApi } = useAddEmployee();
  const { mutate: addManagerApi } = useAddManager();
  const { data: managersOnly } = useFindAllManagerswithoutAdmin();
  const { data: managersWithAdmin } = useFindAllManagers();
  const { data: employeesFull } = useFindAllEmployeesFull();
  const {
    data: employeeData,
    isLoading: listLoading,
    refetch: refetchList,
  } = useGetAllEmployee();
  const { data: inactiveData } = useAdminInactiveUsers();
  const { data: activeUserCountData } = useGetActiveUserCount();
  const { mutate: editUserApi } = useEditEmployee(editTarget?._id);
  const { mutate: editManagerApi } = useEditManager(editTarget?._id);
  const { mutate: deleteUserApi } = useDeleteUser();

  const showPopup = (type, message) => {
    setPopup({ show: true, type, message });
    setTimeout(() => setPopup({ show: false, type: "", message: "" }), 3500);
  };

  const activeUsers = employeeData?.users ?? [];
  const inactiveUsers = inactiveData?.users ?? [];
  const inactiveCount = inactiveData?.count ?? 0;

  const allUsers = useMemo(() => {
    if (!showInactive) return activeUsers;
    const ids = new Set(activeUsers.map((u) => u._id));
    const merged = [...activeUsers];
    inactiveUsers.forEach((u) => {
      if (!ids.has(u._id)) merged.push(u);
    });
    return merged;
  }, [showInactive, activeUsers, inactiveUsers]);

  const filtered = useMemo(() => {
    const q = filters.search.toLowerCase();
    return allUsers
      .filter((u) => {
        const name = `${u.f_name ?? ""} ${u.l_name ?? ""}`.toLowerCase();
        const effectiveType =
          u.type ||
          (u.role === "manager" || u.role === "senior_manager"
            ? "manager"
            : "employee");
        const matchType = filters.type
          ? filters.type === "employee"
            ? effectiveType === "employee"
            : filters.type === "manager"
              ? effectiveType === "manager"
              : u.role === filters.type
          : true;
        return (
          (name.includes(q) ||
            (u.work_email ?? "").toLowerCase().includes(q) ||
            (u.empid ?? "").toLowerCase().includes(q) ||
            (u.designation ?? "").toLowerCase().includes(q)) &&
          (!filters.department || u.department === filters.department) &&
          (!filters.role || u.role === filters.role) &&
          (!filters.location || u.office_location === filters.location) &&
          (!filters.gender || u.gender === filters.gender) &&
          (!filters.status || u.status === filters.status) &&
          (!filters.working_status ||
            u.working_status === filters.working_status) &&
          matchType
        );
      })
      .sort((a, b) =>
        `${a.f_name ?? ""} ${a.l_name ?? ""}`
          .trim()
          .localeCompare(
            `${b.f_name ?? ""} ${b.l_name ?? ""}`.trim(),
            undefined,
            {
              sensitivity: "base",
            },
          ),
      );
  }, [allUsers, filters]);

  const isLimitReached = activeUserCountData?.is_limit_reached ?? false;
  const remainingSlots = activeUserCountData?.remaining_slots ?? null;
  const allowedUsers = activeUserCountData?.allowed_users ?? null;

  const makeChangeHandler = (setter) => (e) => {
    const { name, value } = e.target;
    let nextValue = value;
    if (
      [
        "personal_contact",
        "e_contact",
        "aadhaar_number",
        "pincode",
        "permanent_pincode",
      ].includes(name)
    ) {
      nextValue = numericOnly(value);
    }
    if (
      ["f_name", "l_name", "account_holder_name"].includes(name) &&
      value &&
      !/^[A-Za-z\s.'-]*$/.test(value)
    ) {
      return;
    }
    setter((prev) => {
      const next = { ...prev, [name]: nextValue };
      if (name === "country") next.state = "";
      if (name === "state") next.city = "";
      if (name === "permanent_country") next.permanent_state = "";
      if (name === "permanent_state") next.permanent_city = "";
      if (name === "office_location_country") {
        next.office_location_state = "";
        next.office_location = "";
      }
      if (name === "office_location_state") next.office_location = "";
      return next;
    });
  };

  const handleEmpSubmit = () => {
    const err = {
      ...validateContactInfo(empForm),
      ...validateWorkInfo(empForm),
      ...validateAddressInfo(empForm),
      ...validateIdentityInfo(empForm),
      ...validateExperienceInfo(empForm),
      ...validateBankInfo(empForm),
      ...validateContractInfo(empForm),
    };
    setEmpErrors(err);
    if (Object.keys(err).length > 0) {
      showPopup("error", "Please fix the highlighted fields before submitting");
      return;
    }
    addEmployeeApi(
      {
        ...empForm,
        role: "employee",
        workerType:
          empForm.workerType === "contractor" ? "contractor" : undefined,
        contract:
          empForm.workerType === "contractor"
            ? buildContractPayload(empForm)
            : undefined,
        permissions: empPerms,
      },
      {
        onSuccess: (res) => {
          showPopup("success", res?.message || "Employee added successfully");
          setOpen(false);
          setEmpForm(EMPTY_EMP);
          setEmpErrors({});
          setEmpStep(0);
          refetchList();
        },
        onError: (err) =>
          showPopup(
            "error",
            err?.response?.data?.message ||
              err?.message ||
              "Failed to add employee",
          ),
      },
    );
  };

  const handleMgrSubmit = () => {
    const err = {
      ...validateContactInfo(mgrForm),
      ...validateWorkInfo(mgrForm),
      ...validateAddressInfo(mgrForm),
      ...validateIdentityInfo(mgrForm),
      ...validateExperienceInfo(mgrForm),
      ...validateBankInfo(mgrForm),
    };
    setMgrErrors(err);
    if (Object.keys(err).length > 0) {
      showPopup("error", "Please fix the highlighted fields before submitting");
      return;
    }
    addManagerApi(
      { ...mgrForm, permissions: mgrPerms },
      {
        onSuccess: (res) => {
          showPopup("success", res?.message || "Manager added successfully");
          setOpenManager(false);
          setMgrForm(EMPTY_MGR);
          setMgrErrors({});
          setMgrStep(0);
          refetchList();
        },
        onError: (err) =>
          showPopup(
            "error",
            err?.response?.data?.message ||
              err?.message ||
              "Failed to add manager",
          ),
      },
    );
  };

  const handleEditSubmit = () => {
    const err = {};
    if (!editForm.f_name?.trim()) err.f_name = "Required";
    if (!editForm.work_email?.trim()) err.work_email = "Required";
    else if (!EMAIL_REGEX.test(editForm.work_email))
      err.work_email = "Invalid email address";
    if (!editForm.designation?.trim()) err.designation = "Required";
    if (!editForm.department) err.department = "Required";
    Object.assign(err, validateContractInfo(editForm));
    setEditErrors(err);
    if (Object.keys(err).length > 0) {
      showPopup("error", "Please fix the errors in the form");
      return;
    }
    const isManager =
      editTarget?.role === "manager" || editTarget?.role === "senior_manager";
    const mutate = isManager ? editManagerApi : editUserApi;
    const payload =
      !isManager && editForm.workerType === "contractor"
        ? { ...editForm, contract: buildContractPayload(editForm) }
        : editForm;

    mutate(payload, {
      onSuccess: (res) => {
        showPopup("success", res?.message || "Updated successfully");
        setOpenEdit(false);
        setEditTarget(null);
        refetchList();
      },
      onError: (err) => {
        if (err?.response?.data?.code === "DPDP_EDIT_UNLOCK_REQUIRED") {
          setEditLockMessage(err.response.data.message);
          return;
        }
        showPopup(
          "error",
          err?.response?.data?.message || err?.message || "Update failed",
        );
      },
    });
  };

  const handleExportCSV = () => {
    const managerMap = new Map(
      (managersWithAdmin?.managers ?? []).map((m) => [m._id, m]),
    );
    const employeeMap = new Map(
      (employeesFull?.employees ?? []).map((e) => [e._id, e]),
    );
    const enriched = filtered.map((u) => {
      const effType =
        u.type ||
        (u.role === "manager" || u.role === "senior_manager"
          ? "manager"
          : "employee");
      if (effType === "manager" && managerMap.has(u._id))
        return { ...u, ...managerMap.get(u._id), type: u.type };
      if (effType === "employee" && employeeMap.has(u._id))
        return { ...u, ...employeeMap.get(u._id), type: u.type };
      return u;
    });
    exportToCSV(enriched);
  };

  return (
    <div
      className="h-full flex flex-col overflow-y-auto overflow-x-hidden p-4 sm:p-6 font-['DM_Sans',system-ui,sans-serif]"
      style={{ background: "#F9F8F2" }}
    >
      <div className="max-w-7xl w-full mx-auto flex flex-col flex-1 min-h-0">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between mb-4">
          <h1 className="text-2xl sm:text-3xl font-bold text-[#730042]">
            Employee Directory
          </h1>
          <div className="flex flex-wrap gap-2">
            {inactiveCount > 0 && (
              <button
                type="button"
                onClick={() => setShowInactive((v) => !v)}
                className="h-11 inline-flex items-center gap-2 px-4 rounded-xl border-2 border-[#6B7280] text-sm font-semibold"
              >
                <FaBan size={13} />
                <span>{showInactive ? "Hide Inactive" : "Show Inactive"}</span>
                <span>({inactiveCount})</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleExportCSV}
              className="h-11 inline-flex items-center gap-2 px-4 rounded-xl border-2 border-[#085041] text-[#085041] text-sm font-semibold"
            >
              <FaFileExcel size={14} />
              <span>Export CSV</span>
            </button>
            {!isLimitReached && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setOpenManager(true);
                    setMgrStep(0);
                  }}
                  className="h-11 inline-flex items-center gap-2 px-4 rounded-xl border-2 border-[#730042] text-[#730042] text-sm font-semibold"
                >
                  <FaUserTie size={14} />
                  <span>Add Manager</span>
                </button>
                <button
                  type="button"
                  onClick={() => setOpenBulkOnboard(true)}
                  className="h-11 inline-flex items-center gap-2 px-4 rounded-xl border-2 border-[#085041] text-[#085041] text-sm font-semibold"
                >
                  <FaFileExcel size={14} />
                  <span>Bulk Onboard</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(true);
                    setEmpStep(0);
                  }}
                  className="h-11 inline-flex items-center gap-2 px-4 rounded-xl text-white text-sm font-semibold"
                  style={{ background: "#730042" }}
                >
                  <FaUserPlus size={14} />
                  <span>Add Employee</span>
                </button>
              </>
            )}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#F4C0D1] overflow-hidden flex flex-col flex-1">
          <div className="p-3 sm:p-4 border-b border-[#F4C0D1] bg-[#F9F8F2] flex gap-2">
            <div className="relative flex-1">
              <FaSearch
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[#993556]"
                size={12}
              />
              <input
                placeholder="Search name, email, Employee ID or designation…"
                className={`${inputCls} pl-9`}
                value={filters.search}
                onChange={(e) =>
                  setFilters({ ...filters, search: e.target.value })
                }
              />
            </div>
            <button
              type="button"
              onClick={() => setShowFilters((v) => !v)}
              className="px-3 py-2 rounded-lg border border-[#F4C0D1] text-xs font-semibold text-[#730042]"
            >
              <FaFilter size={11} />
            </button>
          </div>

          <div className="overflow-x-auto flex-1">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-[#F9F8F2] border-b border-[#F4C0D1]">
                <tr>
                  {[
                    "Employee",
                    "Department",
                    "Designation",
                    "Location",
                    "Role",
                    "Employment",
                    "Actions",
                  ].map((h) => (
                    <th
                      key={h}
                      className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-[#993556]"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#FBEAF0]">
                {listLoading ? (
                  <tr>
                    <td colSpan={7} className="p-6 text-center text-[#993556]">
                      Loading…
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-10 text-center text-[#993556]">
                      No employees found
                    </td>
                  </tr>
                ) : (
                  filtered.map((u) => (
                    <tr key={u._id} className="hover:bg-[#FEF4F9]">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar
                            name={`${u.f_name ?? ""} ${u.l_name ?? ""}`}
                            image={u.profile_image}
                          />
                          <div>
                            <p className="font-semibold text-[#730042]">
                              {u.f_name} {u.l_name}
                            </p>
                            <p className="text-xs text-[#993556]">
                              {u.work_email}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          label={
                            DEPT_FULL_FORMS[u.department] || u.department || "—"
                          }
                        />
                      </td>
                      <td className="px-4 py-3 text-[#730042]">
                        {u.designation || "—"}
                      </td>
                      <td className="px-4 py-3 text-[#730042]">
                        {u.office_location || "—"}
                      </td>
                      <td className="px-4 py-3">
                        <Badge label={u.role || "employee"} type="role" />
                      </td>
                      <td className="px-4 py-3">
                        <WorkingStatusBadge status={u.working_status} />
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditLockMessage("");
                              setEditTarget(u);
                              setEditForm({
                                f_name: u.f_name ?? "",
                                l_name: u.l_name ?? "",
                                work_email: u.work_email ?? "",
                                gender: u.gender ?? "",
                                marital_status: u.marital_status ?? "single",
                                personal_contact: u.personal_contact ?? "",
                                e_contact: u.e_contact ?? "",
                                role: u.role ?? "employee",
                                office_location: u.office_location ?? "",
                                designation: u.designation ?? "",
                                department: u.department ?? "",
                              });
                              setEditErrors({});
                              setOpenEdit(true);
                            }}
                            className="p-2 rounded-lg text-[#730042] hover:bg-[#FBEAF0]"
                            title="Edit"
                          >
                            <FaEdit size={12} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(u)}
                            className="p-2 rounded-lg text-[#A32D2D] hover:bg-[#FCEBEB]"
                            title="Delete"
                          >
                            <FaTrash size={12} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {open && (
        <ModalShell
          title="Add Employee"
          icon={<FaUserPlus />}
          steps={EMP_STEPS}
          currentStep={empStep}
          setCurrentStep={setEmpStep}
          onClose={() => {
            setOpen(false);
            setEmpErrors({});
            setEmpStep(0);
            setEmpForm(EMPTY_EMP);
          }}
          onSubmit={handleEmpSubmit}
          accentColor="#730042"
        >
          {empStep === 0 && (
            <>
              <Field label="Employee ID" required error={empErrors.empid}>
                <input
                  name="empid"
                  value={empForm.empid}
                  onChange={makeChangeHandler(setEmpForm)}
                  className={inputCls}
                />
              </Field>
              <Field label="First Name" required error={empErrors.f_name}>
                <input
                  name="f_name"
                  value={empForm.f_name}
                  onChange={makeChangeHandler(setEmpForm)}
                  className={inputCls}
                />
              </Field>
              <Field label="Last Name" error={empErrors.l_name}>
                <input
                  name="l_name"
                  value={empForm.l_name}
                  onChange={makeChangeHandler(setEmpForm)}
                  className={inputCls}
                />
              </Field>
              <Field label="Work Email" required error={empErrors.work_email}>
                <input
                  name="work_email"
                  type="email"
                  value={empForm.work_email}
                  onChange={makeChangeHandler(setEmpForm)}
                  className={inputCls}
                />
              </Field>
              <PasswordField
                label="Password"
                name="password"
                value={empForm.password}
                onChange={makeChangeHandler(setEmpForm)}
                error={empErrors.password}
                onGenerate={() => {
                  const pwd = generatePassword();
                  setEmpForm((p) => ({
                    ...p,
                    password: pwd,
                    confirm_password: pwd,
                  }));
                }}
              />
              <PasswordField
                label="Confirm Password"
                name="confirm_password"
                value={empForm.confirm_password}
                onChange={makeChangeHandler(setEmpForm)}
                error={empErrors.confirm_password}
              />
              <Field label="Gender" required error={empErrors.gender}>
                <select
                  name="gender"
                  value={empForm.gender}
                  onChange={makeChangeHandler(setEmpForm)}
                  className={inputCls}
                >
                  <option value="">Select Gender</option>
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                </select>
              </Field>
              <Field
                label="Personal Contact"
                required
                error={empErrors.personal_contact}
              >
                <input
                  name="personal_contact"
                  maxLength={10}
                  value={empForm.personal_contact}
                  onChange={makeChangeHandler(setEmpForm)}
                  className={inputCls}
                />
              </Field>
              <Field
                label="Emergency Contact"
                required
                error={empErrors.e_contact}
              >
                <input
                  name="e_contact"
                  maxLength={10}
                  value={empForm.e_contact}
                  onChange={makeChangeHandler(setEmpForm)}
                  className={inputCls}
                />
              </Field>
            </>
          )}
          {empStep === 1 && (
            <>
              <Field label="Department" required error={empErrors.department}>
                <select
                  name="department"
                  value={empForm.department}
                  onChange={makeChangeHandler(setEmpForm)}
                  className={inputCls}
                >
                  <option value="">Select Department</option>
                  {deptOptions.map((d) => (
                    <option key={d.value} value={d.value}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Designation" required error={empErrors.designation}>
                <input
                  name="designation"
                  value={empForm.designation}
                  onChange={makeChangeHandler(setEmpForm)}
                  className={inputCls}
                />
              </Field>
              <Field
                label="Office Location"
                required
                error={empErrors.office_location}
              >
                <select
                  name="office_location"
                  value={empForm.office_location}
                  onChange={makeChangeHandler(setEmpForm)}
                  className={inputCls}
                >
                  <option value="">Select Location</option>
                  {LOCATIONS.map((loc) => (
                    <option key={loc} value={loc}>
                      {loc}
                    </option>
                  ))}
                </select>
              </Field>
            </>
          )}
          {empStep >= 2 && (
            <div className="sm:col-span-2 text-xs text-[#993556]">
              Complete remaining optional details or click Submit.
            </div>
          )}
        </ModalShell>
      )}

      {openEdit && editTarget && (
        <ModalShell
          title="Edit User"
          icon={<FaEdit />}
          onClose={() => {
            setOpenEdit(false);
            setEditTarget(null);
            setEditErrors({});
            setEditLockMessage("");
          }}
          onSubmit={handleEditSubmit}
          accentColor="#CD166E"
        >
          <Field label="First Name" required error={editErrors.f_name}>
            <input
              name="f_name"
              value={editForm.f_name || ""}
              onChange={makeChangeHandler(setEditForm)}
              className={inputCls}
            />
          </Field>
          <Field label="Last Name" error={editErrors.l_name}>
            <input
              name="l_name"
              value={editForm.l_name || ""}
              onChange={makeChangeHandler(setEditForm)}
              className={inputCls}
            />
          </Field>
          <Field label="Work Email" required error={editErrors.work_email}>
            <input
              name="work_email"
              value={editForm.work_email || ""}
              onChange={makeChangeHandler(setEditForm)}
              className={inputCls}
            />
          </Field>
          <Field label="Designation" required error={editErrors.designation}>
            <input
              name="designation"
              value={editForm.designation || ""}
              onChange={makeChangeHandler(setEditForm)}
              className={inputCls}
            />
          </Field>
          <Field label="Department" required error={editErrors.department}>
            <select
              name="department"
              value={editForm.department || ""}
              onChange={makeChangeHandler(setEditForm)}
              className={inputCls}
            >
              <option value="">Select Department</option>
              {deptOptions.map((d) => (
                <option key={d.value} value={d.value}>
                  {d.label}
                </option>
              ))}
            </select>
          </Field>
          {editTarget.role === "employee" && (
            <TeamLeadField key={editTarget._id} employeeId={editTarget._id} />
          )}
        </ModalShell>
      )}

      {openEdit && editLockMessage && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[#730042]/40 p-4 backdrop-blur-sm"
          role="alertdialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-2xl border border-[#F4C0D1] bg-white p-5 shadow-2xl">
            <div className="mb-3 flex items-center gap-3 text-[#730042]">
              <FaLock className="text-xl" />
              <h2 className="text-base font-bold">Employee edit is locked</h2>
            </div>
            <p className="text-sm text-[#6B4B58]">{editLockMessage}</p>
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setEditLockMessage("")}
                className="rounded-xl bg-[#730042] px-4 py-2 text-sm font-semibold text-white"
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}

      {deleteTarget && (
        <ConfirmModal
          title="Delete User?"
          icon="🗑️"
          message={`Are you sure you want to delete ${deleteTarget.f_name} ${deleteTarget.l_name}? This cannot be undone.`}
          confirmLabel="Delete"
          confirmColor="#A32D2D"
          onConfirm={() => {
            deleteUserApi(deleteTarget._id, {
              onSuccess: () => {
                showPopup("success", "User deleted successfully");
                setDeleteTarget(null);
                refetchList();
              },
              onError: (err) => {
                showPopup(
                  "error",
                  err?.response?.data?.message ||
                    err?.message ||
                    "Delete failed",
                );
                setDeleteTarget(null);
              },
            });
          }}
          onCancel={() => setDeleteTarget(null)}
        />
      )}

      <BulkOnboardingModal
        open={openBulkOnboard}
        onClose={() => setOpenBulkOnboard(false)}
      />

      {popup.show && (
        <Popup
          type={popup.type}
          message={popup.message}
          onClose={() => setPopup({ show: false, type: "", message: "" })}
        />
      )}
    </div>
  );
}
