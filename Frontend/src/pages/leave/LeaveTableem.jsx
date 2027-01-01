import React, { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import LeaveDatePicker, {
  isWeekendStr,
  minLeaveStart,
  isSickType,
} from "../../components/leave/LeaveDatePicker";
import {
  useApplyLeave,
  useGetAllLeaves,
  useDeleteLeave,
  useEditLeave,
  useGetAllLeaveHistory,
} from "../../auth/server-state/employee/employeeleave/employeeleave.hook";
import {
  LeaveTrackerDropdown,
  getLeaveStatusLabel,
} from "../../components/leave/LeaveTracker";
import { useGetMeUser } from "../../auth/server-state/employee/employeeauth/employeeauth.hook";
import {
  useApplyWFH,
  useEditWFH,
  useDeleteWFH,
  useGetMyWFH,
} from "../../auth/server-state/employee/employeewfh/employeewfh.hook";
import RejectReasonModal from "../../components/leave/RejectReasonModal";
import axios from "axios";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

const FontLoader = () => (
  <link
    rel="stylesheet"
    href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@600;700&family=DM+Sans:wght@300;400;500;600&display=swap"
  />
);

const LEAVE_META = {
  el: {
    label: "Earned Leave",
    bg: "bg-[#DCFCE7]",
    text: "text-[#14803D]",
    dot: "bg-[#16A34A]",
  },
  sl: {
    label: "Sick Leave",
    bg: "bg-[#DBEAFE]",
    text: "text-[#1D4ED8]",
    dot: "bg-[#2563EB]",
  },
  ml: {
    label: "Maternity Leave",
    bg: "bg-[#F3E8FF]",
    text: "text-[#6B21A8]",
    dot: "bg-[#7C3AED]",
  },
  pl: {
    label: "Paternity Leave",
    bg: "bg-[#FEF3C7]",
    text: "text-[#92400E]",
    dot: "bg-[#D97706]",
  },
  comp_off: {
    label: "Compensatory Leave",
    bg: "bg-[#F3E8FF]",
    text: "text-[#6B21A8]",
    dot: "bg-[#9333EA]",
  },
  half_day_el: {
    label: "Half Day EL",
    bg: "bg-[#ECFDF5]",
    text: "text-[#065F46]",
    dot: "bg-[#059669]",
  },
  half_day_sl: {
    label: "Half Day SL",
    bg: "bg-[#EFF6FF]",
    text: "text-[#1E40AF]",
    dot: "bg-[#3B82F6]",
  },
  lwp: {
    label: "Leave Without Pay",
    bg: "bg-[#FCE7F3]",
    text: "text-[#9D174D]",
    dot: "bg-[#DB2777]",
  },
};
const META_FALLBACK = {
  bg: "bg-[#F3F4F6]",
  text: "text-[#374151]",
  dot: "bg-[#9CA3AF]",
};

const LEAVE_STATUS_META = {
  pending_team_lead: {
    label: "Pending Team Lead",
    bg: "bg-[#FFFBEB]",
    text: "text-[#92400E]",
    dot: "bg-[#F59E0B]",
  },
  rejected_team_lead: {
    label: "Rejected by Team Lead",
    bg: "bg-[#FEF2F2]",
    text: "text-[#B91C1C]",
    dot: "bg-[#EF4444]",
  },
  pending_manager: {
    label: "Pending Manager",
    bg: "bg-[#FFFBEB]",
    text: "text-[#92400E]",
    dot: "bg-[#F59E0B]",
  },
  forwarded_reporting_manager: {
    label: "Forwarded to Reporting Mgr",
    bg: "bg-[#EFF6FF]",
    text: "text-[#1D4ED8]",
    dot: "bg-[#3B82F6]",
  },
  approved_manager: {
    label: "Approved by Manager",
    bg: "bg-[#F0FDF4]",
    text: "text-[#14803D]",
    dot: "bg-[#22C55E]",
  },
  approved_reporting_manager: {
    label: "Approved by Reporting Mgr",
    bg: "bg-[#F0FDF4]",
    text: "text-[#14803D]",
    dot: "bg-[#22C55E]",
  },
  rejected_manager: {
    label: "Rejected by Manager",
    bg: "bg-[#FEF2F2]",
    text: "text-[#991B1B]",
    dot: "bg-[#EF4444]",
  },
  rejected_reporting_manager: {
    label: "Rejected by Reporting Mgr",
    bg: "bg-[#FEF2F2]",
    text: "text-[#991B1B]",
    dot: "bg-[#EF4444]",
  },
  approved_admin: {
    label: "Approved by Admin",
    bg: "bg-[#F0FDF4]",
    text: "text-[#14803D]",
    dot: "bg-[#22C55E]",
  },
  rejected_admin: {
    label: "Rejected by Admin",
    bg: "bg-[#FEF2F2]",
    text: "text-[#991B1B]",
    dot: "bg-[#EF4444]",
  },
  approved_superadmin: {
    label: "Approved by Super Admin",
    bg: "bg-[#F0FDF4]",
    text: "text-[#14803D]",
    dot: "bg-[#22C55E]",
  },
  rejected_superadmin: {
    label: "Rejected by Super Admin",
    bg: "bg-[#FEF2F2]",
    text: "text-[#991B1B]",
    dot: "bg-[#EF4444]",
  },
  pending_admin: {
    label: "Pending Admin",
    bg: "bg-[#FFFBEB]",
    text: "text-[#92400E]",
    dot: "bg-[#F59E0B]",
  },
  pending_coadmin: {
    label: "Pending Co-Admin",
    bg: "bg-[#F5F3FF]",
    text: "text-[#6D28D9]",
    dot: "bg-[#8B5CF6]",
  },
  pending_superadmin: {
    label: "Pending Super Admin",
    bg: "bg-[#FFFBEB]",
    text: "text-[#92400E]",
    dot: "bg-[#F59E0B]",
  },
};

const WFH_STATUS_META = {
  pending_manager: {
    label: "Pending Manager",
    bg: "bg-[#FFFBEB]",
    text: "text-[#92400E]",
    dot: "bg-[#F59E0B]",
  },
  approved_manager: {
    label: "Approved by Manager",
    bg: "bg-[#F0FDF4]",
    text: "text-[#14803D]",
    dot: "bg-[#22C55E]",
  },
  rejected_manager: {
    label: "Rejected by Manager",
    bg: "bg-[#FEF2F2]",
    text: "text-[#991B1B]",
    dot: "bg-[#EF4444]",
  },
  forwarded_reporting_manager: {
    label: "Forwarded to Reporting Mgr",
    bg: "bg-[#EFF6FF]",
    text: "text-[#1D4ED8]",
    dot: "bg-[#3B82F6]",
  },
  pending_reporting_manager: {
    label: "Pending Reporting Mgr",
    bg: "bg-[#FFFBEB]",
    text: "text-[#92400E]",
    dot: "bg-[#F59E0B]",
  },
  approved_reporting_manager: {
    label: "Approved by Reporting Mgr",
    bg: "bg-[#F0FDF4]",
    text: "text-[#14803D]",
    dot: "bg-[#22C55E]",
  },
  rejected_reporting_manager: {
    label: "Rejected by Reporting Mgr",
    bg: "bg-[#FEF2F2]",
    text: "text-[#991B1B]",
    dot: "bg-[#EF4444]",
  },
  pending_admin: {
    label: "Pending Admin",
    bg: "bg-[#FFFBEB]",
    text: "text-[#92400E]",
    dot: "bg-[#F59E0B]",
  },
  approved_admin: {
    label: "Approved by Admin",
    bg: "bg-[#F0FDF4]",
    text: "text-[#14803D]",
    dot: "bg-[#22C55E]",
  },
  rejected_admin: {
    label: "Rejected by Admin",
    bg: "bg-[#FEF2F2]",
    text: "text-[#991B1B]",
    dot: "bg-[#EF4444]",
  },
  pending_superadmin: {
    label: "Pending Super Admin",
    bg: "bg-[#FFFBEB]",
    text: "text-[#92400E]",
    dot: "bg-[#F59E0B]",
  },
  approved_superadmin: {
    label: "Approved by Super Admin",
    bg: "bg-[#F0FDF4]",
    text: "text-[#14803D]",
    dot: "bg-[#22C55E]",
  },
  rejected_superadmin: {
    label: "Rejected by Super Admin",
    bg: "bg-[#FEF2F2]",
    text: "text-[#991B1B]",
    dot: "bg-[#EF4444]",
  },
};

const fmt = (d) =>
  d
    ? new Date(d).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        timeZone: "Asia/Kolkata",
      })
    : "—";

const daysBetween = (s, e) => {
  if (!s || !e) return 0;
  const n = Math.floor((new Date(e) - new Date(s)) / 86400000) + 1;
  return n > 0 ? n : 0;
};

const todayStr = () => new Date().toISOString().split("T")[0];
const LEAVE_BLANK = {
  leaveType: "",
  startDate: "",
  endDate: "",
  reason: "",
  supportingDocument: null,
};
const WFH_BLANK = { startDate: "", endDate: "", reason: "" };

const humanize = (s) =>
  (s || "").replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

const DELAY_CLASSES = [
  "delay-0",
  "delay-75",
  "delay-150",
  "delay-200",
  "delay-300",
];

const Spinner = () => (
  <div className="flex flex-col items-center justify-center py-[70px] gap-[14px]">
    <div className="w-[38px] h-[38px] border-[3px] border-[#EDE6F5] border-t-[#8B3A8A] rounded-full animate-spin" />
    <p className="text-[13px] text-[#9B8BAE] font-['DM_Sans'] font-medium">
      Loading…
    </p>
  </div>
);

const EmptyState = ({ msg = "No records found" }) => (
  <div className="flex flex-col items-center py-14 gap-3">
    <div className="w-[60px] h-[60px] rounded-[18px] bg-gradient-to-br from-[#F4EEF9] to-[#EDE4F5] flex items-center justify-center">
      <svg width="26" height="26" viewBox="0 0 28 28" fill="none">
        <rect
          x="4"
          y="5"
          width="20"
          height="19"
          rx="4"
          stroke="#C4AADA"
          strokeWidth="1.5"
          fill="none"
        />
        <path d="M4 11h20" stroke="#C4AADA" strokeWidth="1.5" />
        <path
          d="M9 8V5M19 8V5"
          stroke="#C4AADA"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M9 16h6M9 20h10"
          stroke="#D4BFEA"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
      </svg>
    </div>
    <p className="text-[13px] text-[#9B8BAE] font-medium font-['DM_Sans'] text-center px-4">
      {msg}
    </p>
  </div>
);

const Toast = ({ toast }) => {
  const colors = {
    success: {
      bg: "bg-[rgba(240,253,244,0.95)]",
      text: "text-[#14803D]",
      border: "border-[#86EFAC]",
      icon: "bg-[#22C55E]",
    },
    error: {
      bg: "bg-[rgba(254,242,242,0.95)]",
      text: "text-[#991B1B]",
      border: "border-[#FCA5A5]",
      icon: "bg-[#EF4444]",
    },
    info: {
      bg: "bg-[rgba(239,246,255,0.95)]",
      text: "text-[#1D4ED8]",
      border: "border-[#93C5FD]",
      icon: "bg-[#3B82F6]",
    },
  };
  const c = colors[toast.type] || colors.info;
  return (
    <div
      className={`fixed bottom-4 right-4 sm:bottom-[30px] sm:right-[30px] left-4 sm:left-auto max-w-[calc(100vw-32px)] sm:max-w-[360px] px-[22px] py-[14px] rounded-[14px] text-[13px] font-medium font-['DM_Sans'] shadow-[0_8px_30px_rgba(0,0,0,0.14)] z-[9999] flex items-center gap-[10px] transition-all duration-300 backdrop-blur-[8px] border ${c.bg} ${c.text} ${c.border} ${
        toast.visible
          ? "translate-y-0 scale-100 opacity-100"
          : "translate-y-6 scale-95 opacity-0 pointer-events-none"
      }`}
    >
      <div
        className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${c.icon}`}
      >
        {toast.type === "success" && (
          <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
            <path
              d="M2 5l2 2 4-4"
              stroke="#fff"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
        )}
        {toast.type === "error" && (
          <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
            <path
              d="M3 3l4 4M7 3l-4 4"
              stroke="#fff"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
        )}
        {toast.type === "info" && (
          <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
            <path
              d="M5 4v4M5 3v.5"
              stroke="#fff"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
        )}
      </div>
      <span className="break-words">{toast.message}</span>
    </div>
  );
};

const LeaveTypeBadge = ({ type }) => {
  const m = LEAVE_META[type] || { label: humanize(type), ...META_FALLBACK };
  return (
    <span
      className={`inline-flex items-center gap-[5px] px-[10px] py-[3px] rounded-full text-[11px] font-semibold font-['DM_Sans'] whitespace-nowrap ${m.bg} ${m.text}`}
    >
      <span className={`w-[5px] h-[5px] rounded-full shrink-0 ${m.dot}`} />
      {m.label}
    </span>
  );
};

const StatusBadge = ({ status, meta, labelOverride }) => {
  const m = (meta || {})[status] || {
    label: humanize(status),
    ...META_FALLBACK,
  };
  return (
    <span
      className={`inline-flex items-center gap-[5px] px-[10px] py-[3px] rounded-full text-[11px] font-semibold font-['DM_Sans'] whitespace-nowrap ${m.bg} ${m.text}`}
    >
      <span className={`w-[5px] h-[5px] rounded-full shrink-0 ${m.dot}`} />
      {labelOverride || m.label}
    </span>
  );
};

const FormField = ({ label, error, children }) => (
  <div className="flex flex-col gap-[7px] min-w-0">
    <label className="text-[11px] font-semibold text-[#6B5080] uppercase tracking-[0.5px] font-['DM_Sans']">
      {label} <span className="text-[#CD166E]">*</span>
    </label>
    {children}
    {error && (
      <span className="text-[11px] text-[#EF4444] font-['DM_Sans']">
        {error}
      </span>
    )}
  </div>
);

const SectionBox = ({ title, children, rightEl }) => (
  <div className="bg-white rounded-[20px] border border-[rgba(200,185,220,0.3)] overflow-hidden shadow-[0_2px_12px_rgba(80,40,100,0.07)] mb-5">
    <div className="px-4 sm:px-[22px] pt-[18px] pb-[14px] border-b border-[#F0EAF8] flex items-center justify-between flex-wrap gap-2">
      <div className="flex items-center gap-2">
        <span className="inline-block w-[3px] h-[18px] bg-gradient-to-b from-[#6B1A4A] to-[#A8295E] rounded-[3px] align-middle" />
        <span className="text-[14px] font-semibold text-[#1C1028] font-['DM_Sans']">
          {title}
        </span>
      </div>
      {rightEl}
    </div>
    <div className="px-4 sm:px-[22px] pt-5 pb-6">{children}</div>
  </div>
);

const getLeaveJourneyConfig = (status, item) => {
  // Manager-stage statuses are final at the manager: a leave that is still
  // pending with / approved / rejected by the manager was never forwarded, so
  // never show the Co-Admin / Admin / HR "forward" steps for it (even if a
  // stale `forwardedBy` value is present on the record).
  if (
    ["pending_manager", "approved_manager", "rejected_manager"].includes(status)
  ) {
    return [
      { key: "submitted", label: "Submitted" },
      { key: "manager_review", label: "Manager Review" },
      { key: "final", label: "Final Decision" },
    ];
  }

  const coAdminInvolved =
    ["pending_coadmin", "forwarded_admin"].includes(status) ||
    item?.approvedByRoleLabel === "Co-Admin" ||
    (status !== "forwarded_admin" && !!item?.forwardedBy);

  if (coAdminInvolved) {
    const wasForwardedToAdmin =
      status === "forwarded_admin" || !!item?.forwardedBy;
    return [
      { key: "submitted", label: "Submitted" },
      { key: "manager_review", label: "Manager Review" },
      { key: "coadmin_review", label: "Co-Admin" },
      ...(wasForwardedToAdmin ? [{ key: "admin_review", label: "Admin" }] : []),
      { key: "final", label: "Final Decision" },
    ];
  }

  const isForwardedToReporting =
    status === "forwarded_reporting_manager" ||
    status === "approved_reporting_manager" ||
    status === "rejected_reporting_manager";

  const isAdminInvolved =
    status === "pending_admin" ||
    status === "forwarded_admin" ||
    status === "pending_coadmin" ||
    status === "approved_admin" ||
    status === "rejected_admin" ||
    status === "approved_superadmin" ||
    status === "rejected_superadmin" ||
    status === "pending_superadmin";

  if (isAdminInvolved || isForwardedToReporting) {
    return [
      { key: "submitted", label: "Submitted" },
      { key: "manager_review", label: "Manager Review" },
      { key: "reporting_manager", label: "HR / Admin" },
      { key: "final", label: "Final Decision" },
    ];
  }

  return [
    { key: "submitted", label: "Submitted" },
    { key: "manager_review", label: "Manager Review" },
    { key: "final", label: "Final Decision" },
  ];
};

const getWFHJourneyConfig = (status) => {
  const isForwardedToReporting =
    status === "forwarded_reporting_manager" ||
    status === "pending_reporting_manager" ||
    status === "approved_reporting_manager" ||
    status === "rejected_reporting_manager";

  const isAdminInvolved =
    status === "pending_admin" ||
    status === "approved_admin" ||
    status === "rejected_admin" ||
    status === "approved_superadmin" ||
    status === "rejected_superadmin" ||
    status === "pending_superadmin";

  if (isAdminInvolved || isForwardedToReporting) {
    return [
      { key: "submitted", label: "Submitted" },
      { key: "manager_review", label: "Manager Review" },
      { key: "reporting_manager", label: "HR / Admin" },
      { key: "final", label: "Final Decision" },
    ];
  }

  return [
    { key: "submitted", label: "Submitted" },
    { key: "manager_review", label: "Manager Review" },
    { key: "final", label: "Final Decision" },
  ];
};

const getJourneyActiveIdx = (status, steps) => {
  if (!status) return 0;

  if (status === "pending_coadmin")
    return steps.findIndex((step) => step.key === "coadmin_review");
  if (status === "forwarded_admin")
    return steps.findIndex((step) => step.key === "admin_review");
  if (status.startsWith("approved") || status.startsWith("rejected"))
    return steps.length - 1;

  const keyMap = {
    pending_manager: { 3: 1, 4: 1 },
    forwarded_reporting_manager: { 4: 2 },
    pending_reporting_manager: { 4: 2 },
    approved_manager: { 3: 2, 4: 3 },
    rejected_manager: { 3: 2, 4: 3 },
    approved_reporting_manager: { 4: 3 },
    rejected_reporting_manager: { 4: 3 },
    pending_admin: { 4: 2 },
    pending_coadmin: { 4: 2 },
    forwarded_admin: { 5: 3 },
    approved_admin: { 4: 3 },
    rejected_admin: { 4: 3 },
    pending_superadmin: { 4: 2, 5: 3 },
    approved_superadmin: { 4: 3 },
    rejected_superadmin: { 4: 3 },
  };

  const len = steps.length;
  if (keyMap[status] && keyMap[status][len] !== undefined)
    return keyMap[status][len];
  return 0;
};

const JourneyTracker = ({
  item,
  statusMeta,
  getJourneyConfig,
  titleLabel,
  isWFH = false,
}) => {
  if (!item)
    return (
      <EmptyState
        msg={isWFH ? "No WFH applications yet" : "No leave applications yet"}
      />
    );

  const leaveMeta = !isWFH ? LEAVE_META[item.leaveType] || {} : {};
  const itemLabel = isWFH
    ? "Work From Home"
    : leaveMeta.label || humanize(item.leaveType);

  const steps = getJourneyConfig(item.status, item);
  const activeIdx = getJourneyActiveIdx(item.status, steps);
  const isRejected = (item.status || "").startsWith("rejected");

  return (
    <div>
      <div className="flex items-start justify-between flex-wrap gap-3 mb-7">
        <div className="min-w-0">
          <p className="text-[10.5px] font-medium tracking-[0.12em] uppercase text-[#9B8BAE] mb-1 font-['DM_Sans']">
            Latest Application
          </p>
          <h3 className="font-['Playfair_Display'] text-[20px] font-bold text-[#1C1028] mb-[3px]">
            {itemLabel}
          </h3>
          <p className="text-[12px] text-[#9B8BAE] m-0 font-['DM_Sans'] break-words">
            {fmt(item.startDate)} → {fmt(item.endDate)} · {item.days} day
            {item.days !== 1 ? "s" : ""}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <StatusBadge
            status={item.status}
            meta={statusMeta}
            labelOverride={
              (!isWFH && getLeaveStatusLabel(item)) ||
              (item.approvedByRoleLabel &&
              (item.status === "approved_admin" ||
                item.status === "rejected_admin")
                ? `${item.status === "approved_admin" ? "Approved" : "Rejected"} by ${item.approvedByRoleLabel}`
                : undefined)
            }
          />
          {!isWFH && <LeaveTrackerDropdown leave={item} />}
        </div>
      </div>

      <div className="flex items-start overflow-x-auto pb-1">
        {steps.map((step, i) => {
          const isLast = i === steps.length - 1;
          const done = i < activeIdx;
          const current = i === activeIdx;
          const isFinalStep = isLast && current;

          let circleBg;
          if (isFinalStep && isRejected) circleBg = "bg-[#BE123C]";
          else if (isFinalStep && !isRejected) circleBg = "bg-[#15803D]";
          else if (done) circleBg = "bg-[#730042]";
          else if (current) circleBg = "bg-[#CD166E]";
          else circleBg = "bg-[rgba(115,0,66,0.08)]";

          const borderCol = current
            ? "border-[#730042]"
            : done
              ? "border-transparent"
              : "border-[rgba(115,0,66,0.15)]";
          const labelColor = isFinalStep
            ? isRejected
              ? "text-[#BE123C]"
              : "text-[#15803D]"
            : done
              ? "text-[#730042]"
              : current
                ? "text-[#CD166E]"
                : "text-[rgba(115,0,66,0.4)]";

          const displayLabel = isFinalStep
            ? isRejected
              ? "Rejected"
              : "Approved"
            : step.label;

          return (
            <React.Fragment key={step.key}>
              <div className="flex flex-col items-center gap-2 flex-1 min-w-[48px] sm:min-w-[64px]">
                <div
                  className={`w-[32px] h-[32px] sm:w-[38px] sm:h-[38px] rounded-full flex items-center justify-center transition-all duration-250 border-[2.5px] ${circleBg} ${borderCol} shadow-[0_0_0_3px_rgba(205,22,110,0.15)] sm:shadow-[0_0_0_5px_rgba(205,22,110,0.15)]`}
                >
                  {done || current ? (
                    <svg
                      width="15"
                      height="15"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="#fff"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      {isFinalStep && isRejected ? (
                        <>
                          <line x1="18" y1="6" x2="6" y2="18" />
                          <line x1="6" y1="6" x2="18" y2="18" />
                        </>
                      ) : (
                        <polyline points="20 6 9 17 4 12" />
                      )}
                    </svg>
                  ) : (
                    <div className="w-2 h-2 rounded-full bg-[rgba(115,0,66,0.25)]" />
                  )}
                </div>
                <span
                  className={`text-[10px] sm:text-[11px] text-center leading-[1.3] px-[2px] font-['DM_Sans'] ${current ? "font-semibold" : "font-normal"} ${labelColor}`}
                >
                  {displayLabel}
                </span>
              </div>
              {!isLast && (
                <div className="flex-[2] h-[2.5px] mt-[15px] sm:mt-[18px] rounded-[4px] bg-[rgba(115,0,66,0.1)] relative overflow-hidden min-w-[12px] sm:min-w-[24px]">
                  {i < activeIdx && (
                    <div
                      className={`absolute inset-0 rounded-[4px] ${isRejected && i === activeIdx - 1 ? "bg-[#BE123C]" : "bg-[#730042]"}`}
                    />
                  )}
                </div>
              )}
            </React.Fragment>
          );
        })}
      </div>

      {item.reason && (
        <div className="mt-5 px-4 py-3 bg-[rgba(249,248,242,0.9)] border-l-2 border-[#CD166E] rounded-r-[10px] text-[13px] text-[rgba(115,0,66,0.55)] leading-[1.65] font-['DM_Sans'] break-words">
          <span className="font-medium text-[#730042] mr-1">Reason:</span>
          {item.reason}
        </div>
      )}
    </div>
  );
};

const BalCard = ({ label, value, accent }) => (
  <div className="min-w-0 bg-white rounded-[20px] border border-[rgba(200,185,220,0.3)] px-3 sm:px-[22px] pt-[22px] pb-[18px] relative overflow-hidden shadow-[0_2px_12px_rgba(80,40,100,0.07)] transition-all duration-300 hover:shadow-[0_8px_28px_rgba(80,40,100,0.12)] hover:-translate-y-[2px]">
    <div
      className={`absolute top-0 left-0 right-0 h-[3px] rounded-t-[20px] ${accent}`}
    />
    <p className="text-[11px] text-[#9B8BAE] font-semibold uppercase tracking-[0.5px] mb-[6px] font-['DM_Sans'] break-words">
      {label}
    </p>
    <p className="font-['Playfair_Display'] text-[32px] sm:text-[40px] font-bold text-[#1C1028] leading-none m-0 tracking-[-0.5px]">
      {value ?? 0}
    </p>
    <p className="text-[11px] text-[#9B8BAE] mt-1 font-['DM_Sans']">
      days available
    </p>
  </div>
);

const LeaveBalanceTab = ({ employee, balance, isLoading }) => {
  if (isLoading) return <Spinner />;

  const isFemaleMarried =
    employee?.gender === "female" && employee?.marital_status === "married";
  const isMaleMarried =
    employee?.gender === "male" && employee?.marital_status === "married";

  const slRemaining =
    balance.SL?.available ??
    Math.max(
      0,
      Number(balance.SL?.entitled ?? 0) - Number(balance.SL?.availed ?? 0),
    );

  const cards = [
    {
      label: "Earned Leave",
      value: balance.EL?.available ?? 0,
      accent: "bg-[#22C55E]",
    },
    { label: "Sick Leave", value: slRemaining, accent: "bg-[#3B82F6]" },
    ...(isFemaleMarried
      ? [
          {
            label: "Maternity Leave",
            value: balance.ML,
            accent: "bg-[#A855F7]",
          },
        ]
      : []),
    ...(isMaleMarried
      ? [
          {
            label: "Paternity Leave",
            value: balance.PL,
            accent: "bg-[#F59E0B]",
          },
        ]
      : []),
    { label: "Paid Balance", value: balance.pbc, accent: "bg-[#6B1A4A]" },
    { label: "Leave Without Pay", value: balance.lwp, accent: "bg-[#CD166E]" },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-[repeat(auto-fill,minmax(155px,1fr))] gap-[14px]">
      {cards.map((c) => (
        <BalCard key={c.label} {...c} />
      ))}
    </div>
  );
};

const inputBase =
  "w-full box-border px-[15px] py-[11px] rounded-[12px] text-[13px] text-[#1C1028] bg-[#FDFBFF] outline-none transition-all duration-200 font-['DM_Sans'] border-[1.5px] focus:border-[#8B3A8A] focus:shadow-[0_0_0_3px_rgba(139,58,138,0.10)]";
const btnPrimary =
  "w-full sm:w-auto px-[26px] py-[11px] rounded-[12px] text-[13px] font-semibold bg-gradient-to-br from-[#6B1A4A] to-[#9B2458] text-white border-none cursor-pointer shadow-[0_4px_16px_rgba(107,26,74,0.35)] transition-all duration-[180ms] tracking-[0.3px] font-['DM_Sans'] hover:-translate-y-px hover:shadow-[0_6px_22px_rgba(107,26,74,0.4)] active:translate-y-0 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0";
const btnSecondary =
  "w-full sm:w-auto px-[26px] py-[11px] rounded-[12px] text-[13px] font-medium bg-[#F4EEF9] text-[#6B1A4A] border-[1.5px] border-[#DFD0EC] cursor-pointer transition-all duration-[180ms] font-['DM_Sans'] hover:bg-[#EDE4F5]";
const actionBtn =
  "inline-flex items-center gap-[5px] px-[13px] py-[6px] rounded-[9px] text-[12px] font-semibold cursor-pointer border-none tracking-[0.2px] transition-all duration-[180ms] font-['DM_Sans'] hover:-translate-y-px hover:brightness-105 active:translate-y-0 disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:translate-y-0";

const LeaveApplyTab = ({ employee, showToast }) => {
  const [form, setForm] = useState(LEAVE_BLANK);
  const [errors, setErrors] = useState({});
  const [editTarget, setEditTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const { data: historyData, isLoading: histLoading } = useGetAllLeaveHistory();
  const applyMut = useApplyLeave();
  const editMut = useEditLeave();
  const deleteMut = useDeleteLeave();

  const history = historyData?.leaves || [];

  const isFemaleMarried =
    employee?.gender === "female" && employee?.marital_status === "married";
  const isMaleMarried =
    employee?.gender === "male" && employee?.marital_status === "married";

  const availTypes = [
    { value: "el", label: "Earned Leave" },
    { value: "sl", label: "Sick Leave" },
    { value: "ml", label: "Maternity Leave" },
    { value: "pl", label: "Paternity Leave" },
    { value: "half_day_el", label: "Half Day EL" },
    { value: "half_day_sl", label: "Half Day SL" },
    { value: "comp_off", label: "Compensatory Leave" },
    { value: "lwp", label: "Leave Without Pay" },
  ].filter((t) => {
    if (t.value === "ml") return isFemaleMarried;
    if (t.value === "pl") return isMaleMarried;
    return true;
  });

  const set = (k, v) => setForm((p) => ({ ...p, [k]: v }));

  const validate = () => {
    const e = {};
    if (!form.leaveType) e.leaveType = "Select a leave type";
    if (!form.startDate) e.startDate = "Required";
    else if (isWeekendStr(form.startDate))
      e.startDate = "Leave cannot start on a Saturday or Sunday";
    else if (form.startDate < minLeaveStart(form.leaveType))
      e.startDate = isSickType(form.leaveType)
        ? "Sick leave can be applied only up to 7 days back"
        : "Back-dated leave is allowed only for Sick Leave";
    if (!form.endDate) e.endDate = "Required";
    else if (isWeekendStr(form.endDate))
      e.endDate = "Leave cannot end on a Saturday or Sunday";
    if ((form.reason || "").trim().length < 10)
      e.reason = "Minimum 10 characters";
    if (
      form.startDate &&
      form.endDate &&
      new Date(form.endDate) < new Date(form.startDate)
    )
      e.endDate = "End date cannot precede start date";
    const selectedDays = daysBetween(form.startDate, form.endDate);
    const needsDocument = form.leaveType === "sl" && selectedDays > 3;
    if (
      needsDocument &&
      !form.supportingDocument &&
      !editTarget?.supportingDocument?.url
    ) {
      e.supportingDocument =
        "Supporting document is mandatory for Sick Leave of more than 3 days";
    }
    setErrors(e);
    return !Object.keys(e).length;
  };

  const handleSubmit = async () => {
    if (!validate()) return;
    try {
      if (editTarget) {
        await editMut.mutateAsync({ id: editTarget._id, ...form });
        showToast("Leave updated successfully", "success");
      } else {
        await applyMut.mutateAsync(form);
        showToast("Leave request submitted", "success");
      }
      setForm(LEAVE_BLANK);
      setEditTarget(null);
      setErrors({});
    } catch (err) {
      showToast(
        err?.response?.data?.message || err?.message || "Something went wrong",
        "error",
      );
    }
  };

  const openEdit = (leave) => {
    setEditTarget(leave);
    setForm({
      leaveType: leave.leaveType,
      startDate: new Date(leave.startDate).toISOString().split("T")[0],
      endDate: new Date(leave.endDate).toISOString().split("T")[0],
      reason: leave.reason,
      supportingDocument: null,
    });
  };

  const handleDelete = (leave) => {
    setDeleteTarget(leave);
  };

  const confirmDelete = async () => {
    if (!deleteTarget?._id) return;
    try {
      await deleteMut.mutateAsync(deleteTarget._id);
      setDeleteTarget(null);
      showToast("Leave deleted", "info");
    } catch (err) {
      setDeleteTarget(null);
      showToast(
        err?.response?.data?.message || err?.message || "Delete failed",
        "error",
      );
    }
  };

  const days = daysBetween(form.startDate, form.endDate);
  const ib = (k) => (errors[k] ? "border-[#FCA5A5]" : "border-[#E2D8EE]");

  return (
    <div>
      <SectionBox
        title={editTarget ? "Edit Leave Request" : "New Leave Request"}
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-[18px] mb-[18px]">
          <FormField label="Leave Type" error={errors.leaveType}>
            <select
              value={form.leaveType}
              onChange={(e) => set("leaveType", e.target.value)}
              className={`${inputBase} ${ib("leaveType")}`}
            >
              <option value="">Select a type…</option>
              {availTypes.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </FormField>
          <FormField label="Start Date" error={errors.startDate}>
            <LeaveDatePicker
              value={form.startDate}
              onChange={(v) => set("startDate", v)}
              min={minLeaveStart(form.leaveType)}
              className={`${inputBase} ${ib("startDate")}`}
            />
          </FormField>
          <FormField label="End Date" error={errors.endDate}>
            <LeaveDatePicker
              value={form.endDate}
              onChange={(v) => set("endDate", v)}
              min={form.startDate || minLeaveStart(form.leaveType)}
              className={`${inputBase} ${ib("endDate")}`}
            />
          </FormField>
        </div>

        {days > 0 && (
          <div className="bg-gradient-to-br from-[#F9EFF5] to-[#F2E8F5] border border-[#DFD0EC] rounded-[12px] px-4 sm:px-[18px] py-3 text-[13px] text-[#6B1A4A] font-semibold mb-[18px] flex items-center gap-2 font-['DM_Sans'] flex-wrap">
            <svg
              width="14"
              height="14"
              viewBox="0 0 14 14"
              fill="none"
              className="shrink-0"
            >
              <rect
                x="1"
                y="2"
                width="12"
                height="11"
                rx="3"
                stroke="#9B2458"
                strokeWidth="1.3"
              />
              <path d="M1 6h12" stroke="#9B2458" strokeWidth="1.3" />
              <path
                d="M4 1v2M10 1v2"
                stroke="#9B2458"
                strokeWidth="1.3"
                strokeLinecap="round"
              />
            </svg>
            <span className="break-words">
              <strong className="font-['Playfair_Display'] text-[15px]">
                {days}
              </strong>
              &nbsp;day{days > 1 ? "s" : ""}&nbsp;·&nbsp;
              {(LEAVE_META[form.leaveType] || {}).label || ""}
            </span>
          </div>
        )}

        <FormField label="Reason" error={errors.reason}>
          <textarea
            value={form.reason}
            onChange={(e) => set("reason", e.target.value)}
            placeholder="Briefly explain the reason for your leave…"
            className={`${inputBase} ${ib("reason")} min-h-[88px] resize-y leading-[1.6]`}
          />
        </FormField>
        <p className="text-[11px] text-[#9B8BAE] mt-1 mb-[18px] font-['DM_Sans']">
          {(form.reason || "").length} / 500 chars (min 10)
        </p>

        {form.leaveType === "sl" && days > 3 && (
          <FormField
            label="Supporting Document *"
            error={errors.supportingDocument}
          >
            <div
              className={`rounded-[12px] border border-dashed ${errors.supportingDocument ? "border-red-500" : "border-blue-300"} bg-[#EFF6FF] p-4`}
            >
              <div className="text-[13px] font-semibold text-[#1E3A8A]">
                Upload Sick Leave supporting document
              </div>
              <p className="text-[11px] text-[#475569] mt-1 mb-3">
                Attach a medical certificate or other supporting file. Required
                for requests longer than 3 days.
              </p>
              <input
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
                onChange={(e) =>
                  set("supportingDocument", e.target.files?.[0] || null)
                }
                className="w-full text-[12px] text-[#4A3860] font-['DM_Sans'] file:mr-3 file:rounded-md file:border-0 file:bg-white file:px-3 file:py-2 file:font-semibold file:text-[#1D4ED8]"
              />
              <p className="text-[11px] text-[#64748B] mt-2">
                PDF, JPG or PNG · Maximum 2MB
              </p>
              {editTarget?.supportingDocument?.originalName &&
                !form.supportingDocument && (
                  <p className="text-[11px] text-[#14803D] mt-1.5">
                    Existing document:{" "}
                    {editTarget.supportingDocument.originalName}
                  </p>
                )}
              {form.supportingDocument && (
                <p className="text-[11px] text-[#14803D] mt-1.5">
                  Selected: {form.supportingDocument.name}
                </p>
              )}
            </div>
          </FormField>
        )}

        <div className="flex flex-col sm:flex-row justify-end gap-[10px]">
          {editTarget && (
            <button
              className={btnSecondary}
              onClick={() => {
                setForm(LEAVE_BLANK);
                setEditTarget(null);
                setErrors({});
              }}
            >
              Cancel Edit
            </button>
          )}
          <button
            className={btnPrimary}
            style={{ marginTop: "10px" }}
            onClick={handleSubmit}
            disabled={applyMut.isPending || editMut.isPending}
          >
            {applyMut.isPending || editMut.isPending
              ? "Submitting…"
              : editTarget
                ? "Update Request →"
                : "Submit Request →"}
          </button>
        </div>
      </SectionBox>

      <SectionBox
        title="Leave History"
        rightEl={
          history.length > 0 ? (
            <span className="bg-gradient-to-br from-[#F9EFF5] to-[#F4E6F0] text-[#6B1A4A] text-[11px] font-bold px-[10px] py-[3px] rounded-full font-['DM_Sans'] whitespace-nowrap">
              {history.length} record{history.length !== 1 ? "s" : ""}
            </span>
          ) : null
        }
      >
        {histLoading ? (
          <Spinner />
        ) : history.length === 0 ? (
          <EmptyState msg="No leave records yet" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse">
              <thead>
                <tr>
                  {[
                    "Type",
                    "Duration",
                    "Days",
                    "Reason",
                    "Status",
                    "Applied",
                    "Actions",
                  ].map((h) => (
                    <th
                      key={h}
                      className="text-left px-[14px] py-[10px] text-[11px] font-semibold text-[#9B8BAE] uppercase tracking-[0.7px] bg-[#FAF7FD] border-b border-[#EDE6F5] font-['DM_Sans'] whitespace-nowrap"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {history.map((leave, i) => (
                  <tr key={leave._id || i} className="group">
                    <td className="px-[14px] py-[13px] border-b border-[#F5F0FA] align-middle group-hover:bg-[#FDFBFF]">
                      <LeaveTypeBadge type={leave.leaveType} />
                    </td>
                    <td className="px-[14px] py-[13px] border-b border-[#F5F0FA] align-middle group-hover:bg-[#FDFBFF]">
                      <div className="font-medium text-[#1C1028] text-[13px] font-['DM_Sans'] whitespace-nowrap">
                        {fmt(leave.startDate)}
                      </div>
                      <div className="text-[11.5px] text-[#9B8BAE] mt-[2px] whitespace-nowrap">
                        → {fmt(leave.endDate)}
                      </div>
                    </td>
                    <td className="px-[14px] py-[13px] border-b border-[#F5F0FA] align-middle group-hover:bg-[#FDFBFF] font-['Playfair_Display'] text-[28px] font-bold text-[#1C1028]">
                      {leave.days}
                    </td>
                    <td className="px-[14px] py-[13px] border-b border-[#F5F0FA] align-middle group-hover:bg-[#FDFBFF] max-w-[180px]">
                      <span
                        className="text-[13px] text-[rgba(115,0,66,0.55)] line-clamp-2 font-['DM_Sans']"
                        title={leave.reason}
                      >
                        {leave.reason}
                      </span>
                      {leave.supportingDocument?.url && (
                        <a
                          href={leave.supportingDocument.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 mt-1 text-[11px] font-semibold text-[#1D4ED8] hover:underline"
                        >
                          View document
                        </a>
                      )}
                    </td>
                    <td className="px-[14px] py-[13px] border-b border-[#F5F0FA] align-middle group-hover:bg-[#FDFBFF]">
                      <div className="flex flex-col items-start gap-1.5">
                        <StatusBadge
                          status={leave.status}
                          meta={LEAVE_STATUS_META}
                          labelOverride={
                            getLeaveStatusLabel(leave) || undefined
                          }
                        />
                        <LeaveTrackerDropdown leave={leave} />
                      </div>
                    </td>
                    <td className="px-[14px] py-[13px] border-b border-[#F5F0FA] align-middle group-hover:bg-[#FDFBFF] text-[12px] text-[#9B8BAE] whitespace-nowrap font-['DM_Sans']">
                      {fmt(leave.createdAt)}
                    </td>
                    <td className="px-[14px] py-[13px] border-b border-[#F5F0FA] align-middle group-hover:bg-[#FDFBFF]">
                      {["pending_team_lead", "pending_manager"].includes(
                        leave.status,
                      ) && (
                        <div className="flex gap-[6px]">
                          <button
                            className={`${actionBtn} bg-[#F0F9FF] text-[#0369A1]`}
                            onClick={() => openEdit(leave)}
                          >
                            <svg
                              width="12"
                              height="12"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                            </svg>
                            Edit
                          </button>
                          <button
                            className={`${actionBtn} bg-[#FFF1F2] text-[#991B1B]`}
                            onClick={() => handleDelete(leave)}
                            disabled={deleteMut.isPending}
                          >
                            <svg
                              width="12"
                              height="12"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <polyline points="3 6 5 6 21 6" />
                              <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                              <path d="M10 11v6M14 11v6M9 6V4h6v2" />
                            </svg>
                            Delete
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SectionBox>

      {deleteTarget && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-[rgba(28,16,40,0.45)] backdrop-blur-[3px] px-4">
          <div className="w-full max-w-[420px] bg-white rounded-[20px] shadow-[0_20px_60px_rgba(28,16,40,0.22)] border border-[#EDE6F5] overflow-hidden">
            <div className="px-5 sm:px-6 pt-6 pb-4">
              <div className="w-11 h-11 rounded-[13px] bg-[#FFF1F2] text-[#BE123C] flex items-center justify-center mb-4">
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <polyline points="3 6 5 6 21 6" />
                  <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                  <path d="M10 11v6M14 11v6M9 6V4h6v2" />
                </svg>
              </div>
              <h3 className="text-[18px] font-semibold text-[#1C1028] font-['DM_Sans'] m-0">
                Delete Leave Request?
              </h3>
              <p className="text-[13px] leading-[1.6] text-[#9B8BAE] mt-2 mb-0 font-['DM_Sans']">
                This leave application will be permanently removed from your
                leave history.
              </p>
            </div>
            <div className="px-5 sm:px-6 py-4 bg-[#FAF7FD] border-t border-[#F0EAF8] flex flex-col-reverse sm:flex-row justify-end gap-2">
              <button
                type="button"
                className={btnSecondary}
                onClick={() => setDeleteTarget(null)}
                disabled={deleteMut.isPending}
              >
                Cancel
              </button>
              <button
                type="button"
                className="w-full sm:w-auto px-[24px] py-[11px] rounded-[12px] text-[13px] font-semibold bg-[#BE123C] text-white border-none cursor-pointer shadow-[0_4px_14px_rgba(190,18,60,0.25)] transition-all duration-[180ms] hover:bg-[#9F1239] disabled:opacity-50 disabled:cursor-not-allowed font-['DM_Sans']"
                onClick={confirmDelete}
                disabled={deleteMut.isPending}
              >
                {deleteMut.isPending ? "Deleting…" : "Delete Request"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const WFHTab = ({ showToast }) => {
  const [form, setForm] = useState(WFH_BLANK);
  const [errors, setErrors] = useState({});
  const [editTarget, setEditTarget] = useState(null);

  const { data: wfhData, isLoading } = useGetMyWFH();
  const applyMut = useApplyWFH();
  const editMut = useEditWFH();
  const deleteMut = useDeleteWFH();

  const wfhList = wfhData?.wfhList || [];

  const set = (k, v) => setForm((p) => ({ ...p, [k]: v }));

  const validate = () => {
    const e = {};
    if (!form.startDate) e.startDate = "Required";
    if (!form.endDate) e.endDate = "Required";
    if (!form.reason || form.reason.trim().length < 5)
      e.reason = "Minimum 5 characters";
    if (
      form.startDate &&
      form.endDate &&
      new Date(form.endDate) < new Date(form.startDate)
    )
      e.endDate = "End date cannot precede start date";
    setErrors(e);
    return !Object.keys(e).length;
  };

  const handleSubmit = async () => {
    if (!validate()) return;
    try {
      if (editTarget) {
        await editMut.mutateAsync({ id: editTarget._id, data: form });
        showToast("WFH request updated", "success");
      } else {
        await applyMut.mutateAsync(form);
        showToast("WFH request submitted", "success");
      }
      setForm(WFH_BLANK);
      setEditTarget(null);
      setErrors({});
    } catch (err) {
      showToast(
        err?.response?.data?.message || err?.message || "Something went wrong",
        "error",
      );
    }
  };

  const openEdit = (wfh) => {
    setEditTarget(wfh);
    setForm({
      startDate: new Date(wfh.startDate).toISOString().split("T")[0],
      endDate: new Date(wfh.endDate).toISOString().split("T")[0],
      reason: wfh.reason,
    });
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this WFH request?")) return;
    try {
      await deleteMut.mutateAsync(id);
      showToast("WFH request deleted", "info");
    } catch (err) {
      showToast(
        err?.response?.data?.message || err?.message || "Delete failed",
        "error",
      );
    }
  };

  const days = daysBetween(form.startDate, form.endDate);
  const ib = (k) => (errors[k] ? "border-[#FCA5A5]" : "border-[#E2D8EE]");

  return (
    <div>
      <SectionBox title={editTarget ? "Edit WFH Request" : "New WFH Request"}>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-[18px] mb-[18px]">
          <FormField label="Start Date" error={errors.startDate}>
            <input
              type="date"
              value={form.startDate}
              onChange={(e) => set("startDate", e.target.value)}
              min={todayStr()}
              className={`${inputBase} ${ib("startDate")}`}
            />
          </FormField>
          <FormField label="End Date" error={errors.endDate}>
            <input
              type="date"
              value={form.endDate}
              onChange={(e) => set("endDate", e.target.value)}
              min={form.startDate || todayStr()}
              className={`${inputBase} ${ib("endDate")}`}
            />
          </FormField>
        </div>

        {days > 0 && (
          <div className="bg-gradient-to-br from-[#EFF6FF] to-[#DBEAFE] border border-[#BFDBFE] rounded-[12px] px-4 sm:px-[18px] py-3 text-[13px] text-[#1D4ED8] font-semibold mb-[18px] flex items-center gap-2 font-['DM_Sans'] flex-wrap">
            <svg
              width="14"
              height="14"
              viewBox="0 0 14 14"
              fill="none"
              className="shrink-0"
            >
              <rect
                x="1"
                y="1"
                width="12"
                height="12"
                rx="3"
                stroke="#3B82F6"
                strokeWidth="1.3"
              />
              <path
                d="M4 7h2v4M8 4v7"
                stroke="#3B82F6"
                strokeWidth="1.2"
                strokeLinecap="round"
              />
            </svg>
            <span className="break-words">
              <strong className="font-['Playfair_Display'] text-[15px]">
                {days}
              </strong>
              &nbsp;day{days > 1 ? "s" : ""}&nbsp;·&nbsp;Work From Home
            </span>
          </div>
        )}

        <FormField label="Reason" error={errors.reason}>
          <textarea
            value={form.reason}
            onChange={(e) => set("reason", e.target.value)}
            placeholder="Briefly explain why you need to work from home…"
            className={`${inputBase} ${ib("reason")} min-h-[88px] resize-y leading-[1.6]`}
          />
        </FormField>

        <div className="flex flex-col sm:flex-row justify-end gap-[10px] mt-[18px]">
          {editTarget && (
            <button
              className={btnSecondary}
              onClick={() => {
                setForm(WFH_BLANK);
                setEditTarget(null);
                setErrors({});
              }}
            >
              Cancel Edit
            </button>
          )}
          <button
            className={btnPrimary}
            onClick={handleSubmit}
            disabled={applyMut.isPending || editMut.isPending}
          >
            {applyMut.isPending || editMut.isPending
              ? "Submitting…"
              : editTarget
                ? "Update Request →"
                : "Submit WFH Request →"}
          </button>
        </div>
      </SectionBox>

      <SectionBox
        title="WFH History"
        rightEl={
          wfhList.length > 0 ? (
            <span className="bg-gradient-to-br from-[#EFF6FF] to-[#DBEAFE] text-[#1D4ED8] text-[11px] font-bold px-[10px] py-[3px] rounded-full font-['DM_Sans'] whitespace-nowrap">
              {wfhList.length} record{wfhList.length !== 1 ? "s" : ""}
            </span>
          ) : null
        }
      >
        {isLoading ? (
          <Spinner />
        ) : wfhList.length === 0 ? (
          <EmptyState msg="No WFH records yet" />
        ) : (
          <div className="flex flex-col">
            {wfhList.map((wfh, i) => {
              const canEdit = wfh.status === "pending_manager";
              const d = wfh.days || daysBetween(wfh.startDate, wfh.endDate);
              return (
                <div
                  key={wfh._id || i}
                  className={`bg-white rounded-[16px] border border-[rgba(200,185,220,0.28)] px-4 sm:px-[18px] py-4 mb-[10px] shadow-[0_2px_10px_rgba(80,40,100,0.06)] transition-all duration-[220ms] hover:shadow-[0_6px_22px_rgba(80,40,100,0.11)] hover:-translate-y-px relative overflow-hidden ${DELAY_CLASSES[i % DELAY_CLASSES.length]}`}
                >
                  <div className="absolute top-0 left-0 w-[3px] bottom-0 bg-[#3B82F6] rounded-l-[16px]" />
                  <div className="flex flex-col sm:flex-row justify-between items-start gap-[14px] pl-2">
                    <div className="flex-1 min-w-0 w-full">
                      <div className="flex gap-[6px] flex-wrap mb-[10px]">
                        <span className="inline-flex items-center gap-[5px] px-[10px] py-[3px] rounded-full text-[11px] font-semibold bg-[#DBEAFE] text-[#1D4ED8] font-['DM_Sans']">
                          <span className="w-[5px] h-[5px] rounded-full bg-[#3B82F6] shrink-0" />{" "}
                          WFH
                        </span>
                        <StatusBadge
                          status={wfh.status}
                          meta={WFH_STATUS_META}
                        />
                        <span className="inline-flex items-center gap-1 px-[10px] py-[3px] rounded-full text-[11px] font-semibold bg-[#F0F9FF] text-[#0369A1] font-['DM_Sans']">
                          {d} day{d > 1 ? "s" : ""}
                        </span>
                      </div>
                      <div className="flex items-center gap-[6px] text-[12px] text-[#9B8BAE] font-['DM_Sans'] flex-wrap">
                        <svg
                          width="13"
                          height="13"
                          viewBox="0 0 13 13"
                          fill="none"
                          className="shrink-0"
                        >
                          <rect
                            x="1"
                            y="2"
                            width="11"
                            height="10"
                            rx="2.5"
                            stroke="#C4AADA"
                            strokeWidth="1"
                          />
                          <path d="M1 6h11" stroke="#C4AADA" strokeWidth="1" />
                          <path
                            d="M4 1v2M9 1v2"
                            stroke="#C4AADA"
                            strokeWidth="1"
                            strokeLinecap="round"
                          />
                        </svg>
                        <span className="font-medium text-[#4A3860]">
                          {fmt(wfh.startDate)}
                        </span>
                        <span className="text-[#D4BFEA] text-[10px]">→</span>
                        <span className="font-medium text-[#4A3860]">
                          {fmt(wfh.endDate)}
                        </span>
                      </div>
                      {wfh.reason && (
                        <div className="bg-[#F0F9FF] rounded-[10px] px-[13px] py-2 text-[12px] text-[#1E3A5F] mt-[10px] border-l-[3px] border-[#93C5FD] leading-[1.6] font-['DM_Sans'] break-words">
                          <span className="text-[#1D4ED8] font-semibold">
                            Reason —{" "}
                          </span>
                          {wfh.reason}
                        </div>
                      )}
                      {wfh.decidedBy?.name && (
                        <div
                          style={{
                            marginTop: 8,
                            display: "inline-flex",
                            alignItems: "center",
                            flexWrap: "wrap",
                            gap: 5,
                            padding: "5px 10px",
                            borderRadius: 10,
                            fontSize: 11.5,
                            fontFamily: "'DM Sans',sans-serif",
                            background: wfh.decidedBy.action === "approved" ? "#F0FDF4" : "#FFF1F2",
                            color: wfh.decidedBy.action === "approved" ? "#14803D" : "#991B1B",
                          }}
                        >
                          <b>{wfh.decidedBy.action === "approved" ? "Approved by" : "Rejected by"}</b>
                          <span style={{ fontWeight: 600 }}>{wfh.decidedBy.name}</span>
                          <span style={{ opacity: 0.8 }}>
                            · {wfh.decidedBy.role}{wfh.decidedBy.designation ? ` (${wfh.decidedBy.designation})` : ""}
                          </span>
                        </div>
                      )}
                    </div>
                    <div className="flex flex-row sm:flex-col items-center sm:items-end gap-2 shrink-0 w-full sm:w-auto justify-between sm:justify-start">
                      {canEdit && (
                        <div className="flex gap-[6px]">
                          <button
                            className={`${actionBtn} bg-[#F0F9FF] text-[#0369A1]`}
                            onClick={() => openEdit(wfh)}
                          >
                            <svg
                              width="12"
                              height="12"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                            </svg>
                            Edit
                          </button>
                          <button
                            className={`${actionBtn} bg-[#FFF1F2] text-[#991B1B]`}
                            onClick={() => handleDelete(wfh._id)}
                            disabled={deleteMut.isPending}
                          >
                            <svg
                              width="12"
                              height="12"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <polyline points="3 6 5 6 21 6" />
                              <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                              <path d="M10 11v6M14 11v6M9 6V4h6v2" />
                            </svg>
                            Delete
                          </button>
                        </div>
                      )}
                      {wfh.createdAt && (
                        <div className="text-[10px] text-[#9B8BAE] text-right leading-[1.4] font-['DM_Sans']">
                          Applied
                          <br />
                          <span className="font-semibold text-[#7B6890]">
                            {fmt(wfh.createdAt)}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </SectionBox>
    </div>
  );
};

const LeaveStatusTab = ({ histLoading, history, wfhLoading, wfhList }) => {
  const [activeTracker, setActiveTracker] = useState("leave");

  if (histLoading || wfhLoading) return <Spinner />;

  return (
    <div>
      <div className="flex gap-1 bg-[rgba(235,228,245,0.5)] rounded-[12px] p-1 mb-5 w-fit max-w-full border border-[rgba(200,185,220,0.25)] flex-wrap">
        {[
          { key: "leave", label: "Leave Status" },
          { key: "wfh", label: "WFH Status" },
        ].map((t) => {
          const active = activeTracker === t.key;
          return (
            <button
              key={t.key}
              className={`px-[18px] py-[7px] rounded-[9px] text-[12px] font-['DM_Sans'] border-none cursor-pointer transition-all duration-200 whitespace-nowrap ${
                active
                  ? "text-white font-semibold bg-gradient-to-br from-[#6B1A4A] to-[#9B2458] shadow-[0_3px_12px_rgba(107,26,74,0.32)]"
                  : "text-[#9B8BAE] font-normal bg-transparent"
              }`}
              onClick={() => setActiveTracker(t.key)}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {activeTracker === "leave" && (
        <SectionBox title="Latest Leave Status">
          <JourneyTracker
            item={history[0] || null}
            statusMeta={LEAVE_STATUS_META}
            getJourneyConfig={getLeaveJourneyConfig}
            isWFH={false}
          />
        </SectionBox>
      )}

      {activeTracker === "wfh" && (
        <SectionBox title="Latest WFH Status">
          <JourneyTracker
            item={wfhList[0] || null}
            statusMeta={WFH_STATUS_META}
            getJourneyConfig={getWFHJourneyConfig}
            isWFH={true}
          />
        </SectionBox>
      )}
    </div>
  );
};

// ─── Team Lead approvals (same screen and actions as the manager) ───

const TLGlobalStyles = () => (
  <style>{`
    @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@600;700&family=DM+Sans:wght@300;400;500;600&display=swap');

    *, *::before, *::after { box-sizing: border-box; }

    @keyframes spin { to { transform: rotate(360deg); } }
    @keyframes fadeSlideUp { from { opacity:0; transform:translateY(14px); } to { opacity:1; transform:translateY(0); } }
    @keyframes progressIn { from { width:0; } }

    html, body { overflow-x: hidden; max-width: 100%; }

    .mlw-root {
      min-height: 100vh;
      width: 100%;
      max-width: 100vw;
      overflow-x: hidden;
      position: relative;
      background: linear-gradient(160deg,#F7F3FC 0%,#F0EBF8 50%,#F4F0FA 100%);
      font-family: 'DM Sans', sans-serif;
      padding: clamp(14px, 3vw, 32px);
    }

    .mlw-bg-blob {
      position: absolute;
      pointer-events: none;
      z-index: 0;
    }

    .mlw-inner { position: relative; z-index: 1; max-width: 1100px; margin: 0 auto; width: 100%; }
    @media (min-width: 1440px) { .mlw-inner { max-width: 1240px; } }

    .mlw-header {
      display: flex; align-items: center; justify-content: space-between;
      margin-bottom: clamp(18px, 3vw, 26px); flex-wrap: wrap; gap: 14px;
      animation: fadeSlideUp .3s ease both;
    }
    .mlw-header-left  { display: flex; align-items: center; gap: 14px; min-width: 0; flex: 1 1 240px; }
    .mlw-header-text  { min-width: 0; }
    .mlw-header-text h1 { max-width: 100%; overflow-wrap: break-word; font-size: clamp(17px, 2.4vw, 21px); }
    .mlw-header-icon  {
      width: 48px; height: 48px; border-radius: 14px; flex-shrink: 0;
      background: linear-gradient(135deg,#6B1A4A,#A8295E);
      display: flex; align-items: center; justify-content: center;
      box-shadow: 0 5px 18px rgba(107,26,74,0.38);
    }
    @media (max-width: 480px) {
      .mlw-header-icon { width: 40px; height: 40px; border-radius: 12px; }
    }
    .mlw-manager-chip {
      background: #fff; border: 1px solid rgba(200,185,220,0.45);
      border-radius: 12px; padding: 9px 14px;
      display: flex; align-items: center; gap: 10px;
      box-shadow: 0 2px 10px rgba(80,40,100,0.08);
      max-width: 100%;
    }
    @media (max-width: 480px) {
      .mlw-manager-chip { padding: 7px 11px; gap: 8px; width: 100%; }
      .mlw-manager-chip > div:last-child > div:first-child { font-size: 11px !important; }
      .mlw-manager-chip > div:last-child > div:last-child  { font-size: 9px !important; }
    }
    .mlw-manager-avatar {
      width: 32px; height: 32px; border-radius: 9px; flex-shrink: 0;
      background: linear-gradient(135deg,#6B1A4A,#A8295E);
      color: #fff; font-size: 11px; font-weight: 700;
      display: flex; align-items: center; justify-content: center;
    }

    .mlw-tabs-wrap {
      display: flex; gap: 3px;
      background: rgba(235,228,245,0.75);
      backdrop-filter: blur(8px);
      border-radius: 13px; padding: 4px;
      margin-bottom: clamp(18px, 3vw, 26px);
      border: 1px solid rgba(200,185,220,0.3);
      box-shadow: 0 2px 8px rgba(80,40,100,0.06);
      overflow-x: auto; -webkit-overflow-scrolling: touch;
      scrollbar-width: none;
      max-width: 100%;
    }
    .mlw-tabs-wrap::-webkit-scrollbar { display: none; }
    .mlw-tab-btn {
      padding: 10px 18px; min-height: 42px; border-radius: 10px; font-size: 13px; font-weight: 500;
      font-family: 'DM Sans', sans-serif; border: none; cursor: pointer;
      transition: all .2s ease; white-space: nowrap; flex-shrink: 0;
    }
    @media (max-width: 640px) { .mlw-tab-btn { padding: 9px 13px; font-size: 12px; min-height: 40px; } }
    @media (max-width: 400px) { .mlw-tab-btn { padding: 8px 10px; font-size: 11px; } }

    .mlw-card {
      background: #fff; border-radius: 18px; border: 1px solid rgba(200,185,220,0.3);
      padding: 18px 20px; margin-bottom: 12px;
      box-shadow: 0 2px 10px rgba(80,40,100,0.07),0 1px 3px rgba(0,0,0,0.04);
      transition: box-shadow .22s ease, transform .22s ease;
      animation: fadeSlideUp .33s ease both; position: relative; overflow: hidden;
    }
    @media (max-width: 480px) { .mlw-card { padding: 14px 14px; border-radius: 15px; } }
    .mlw-card:hover { box-shadow: 0 7px 24px rgba(80,40,100,0.13),0 2px 6px rgba(0,0,0,0.06); transform: translateY(-1px); }

    .mlw-card-body {
      display: flex; justify-content: space-between;
      align-items: flex-start; gap: 14px; padding-left: 6px;
    }
    @media (max-width: 700px) {
      .mlw-card-body { flex-direction: column; gap: 14px; padding-left: 0; }
      .mlw-card-actions { flex-direction: row !important; flex-wrap: wrap; width: 100%; }
      .mlw-card-actions button { flex: 1 1 100px; justify-content: center; min-height: 40px; }
    }

    .mlw-action-btn {
      display: inline-flex; align-items: center; justify-content: center; gap: 5px;
      padding: 8px 14px; border-radius: 9px; font-size: 12px; font-weight: 600;
      cursor: pointer; border: none; font-family: 'DM Sans', sans-serif;
      letter-spacing: .2px; transition: all .17s ease; white-space: nowrap;
    }
    .mlw-action-btn:hover  { transform: translateY(-1px); filter: brightness(1.06); }
    .mlw-action-btn:active { transform: translateY(0); }
    .mlw-action-btn:disabled { opacity: .45; cursor: not-allowed; transform: none !important; }

    .mlw-chip-btn {
      border-radius: 20px; font-size: 12px; font-weight: 500; cursor: pointer;
      font-family: 'DM Sans', sans-serif; transition: all .18s ease;
      display: inline-flex; align-items: center; gap: 5px; padding: 6px 13px;
      min-height: 34px;
    }
    @media (max-width: 420px) { .mlw-chip-btn { font-size: 11px; padding: 6px 10px; } }

    .mlw-input {
      padding: 10px 14px; min-height: 42px; border-radius: 11px; font-size: 13px;
      font-family: 'DM Sans', sans-serif; color: #1C1028; background: #FDFBFF;
      outline: none; transition: border .2s, box-shadow .2s;
      width: 100%; box-sizing: border-box;
    }
    .mlw-input:focus { border-color: #8B3A8A !important; box-shadow: 0 0 0 3px rgba(139,58,138,0.10); }

    .mlw-btn-primary {
      padding: 11px 24px; min-height: 44px; border-radius: 11px; font-size: 13px; font-weight: 600;
      font-family: 'DM Sans', sans-serif;
      background: linear-gradient(135deg,#6B1A4A,#9B2458);
      color: #fff; border: none; cursor: pointer;
      box-shadow: 0 4px 14px rgba(107,26,74,0.35);
      transition: all .18s ease; letter-spacing: .3px;
    }
    .mlw-btn-primary:hover    { transform: translateY(-1px); box-shadow: 0 6px 20px rgba(107,26,74,0.4); }
    .mlw-btn-primary:disabled { opacity: .5; cursor: not-allowed; transform: none !important; }

    .mlw-btn-secondary {
      padding: 11px 24px; min-height: 44px; border-radius: 11px; font-size: 13px; font-weight: 500;
      font-family: 'DM Sans', sans-serif; background: #F4EEF9; color: #6B1A4A;
      border: 1.5px solid #DFD0EC; cursor: pointer; transition: all .18s ease;
    }
    .mlw-btn-secondary:hover { background: #EDE4F5; }

    .mlw-section-box {
      background: #fff; border-radius: 18px; border: 1px solid rgba(200,185,220,0.3);
      overflow: hidden; box-shadow: 0 2px 10px rgba(80,40,100,0.07); margin-bottom: 18px;
    }
    .mlw-section-header {
      padding: 16px 20px 13px; border-bottom: 1px solid #F0EAF8;
      display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px;
    }
    .mlw-section-body { padding: 18px 20px 22px; }
    @media (max-width: 480px) {
      .mlw-section-body { padding: 14px 14px 18px; }
      .mlw-section-header { padding: 13px 14px 11px; }
    }

    .mlw-divider {
      display: inline-block; width: 3px; height: 17px;
      background: linear-gradient(180deg,#6B1A4A,#A8295E);
      border-radius: 3px; margin-right: 8px; vertical-align: middle;
    }

    .mlw-stat-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
      gap: 14px; margin-bottom: 22px;
    }
    @media (max-width: 560px) { .mlw-stat-grid { grid-template-columns: repeat(2, 1fr); gap: 10px; } }
    @media (max-width: 340px) { .mlw-stat-grid { grid-template-columns: 1fr; } }

    .mlw-stat-card {
      background: #fff; border-radius: 18px; border: 1px solid rgba(200,185,220,0.3);
      padding: 18px 18px 15px; position: relative; overflow: hidden;
      box-shadow: 0 2px 10px rgba(80,40,100,0.07);
      transition: all .22s ease; animation: fadeSlideUp .4s ease both;
    }
    @media (max-width: 480px) { .mlw-stat-card { padding: 14px 14px 12px; border-radius: 15px; } }
    .mlw-stat-card:hover { box-shadow: 0 7px 24px rgba(80,40,100,0.12); transform: translateY(-2px); }
    .mlw-stat-num { font-size: clamp(24px, 5vw, 36px); font-weight: 700; line-height: 1; margin: 5px 0 2px; font-family: 'Playfair Display', serif; }
    .mlw-stat-watermark { font-size: clamp(30px, 6vw, 46px); font-weight: 800; opacity: .06; font-family: 'Playfair Display', serif; line-height: 1; user-select: none; pointer-events: none; }

    .mlw-form-grid {
      display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 16px;
    }
    @media (max-width: 640px) { .mlw-form-grid { grid-template-columns: 1fr; } }

    .mlw-form-actions {
      display: flex; justify-content: flex-end; gap: 10px; margin-top: 16px; flex-wrap: wrap;
    }
    @media (max-width: 460px) {
      .mlw-form-actions { flex-direction: column-reverse; }
      .mlw-form-actions button { width: 100%; }
    }

    .mlw-summary-counters {
      display: grid; grid-template-columns: repeat(auto-fit, minmax(110px, 1fr));
      gap: 10px; margin-bottom: 20px;
    }
    @media (max-width: 380px) { .mlw-summary-counters { grid-template-columns: repeat(2, 1fr); } }

    .mlw-filter-bar {
      display: flex; gap: 10px; margin-bottom: 20px; flex-wrap: wrap; align-items: flex-end;
    }
    .mlw-filter-field { flex: 1 1 150px; min-width: 0; }
    @media (max-width: 560px) { .mlw-filter-field { flex-basis: 100%; } }
    .mlw-filter-export-btn { flex: 0 0 auto; }
    @media (max-width: 560px) { .mlw-filter-export-btn { flex: 1 1 100%; } .mlw-filter-export-btn button { width: 100%; } }

    .mlw-progress-fill { height: 100%; border-radius: 8px; animation: progressIn .8s ease both; }

    .mlw-history-card {
      background: #fff; border-radius: 15px; border: 1px solid rgba(200,185,220,0.28);
      padding: 14px 16px; margin-bottom: 10px;
      box-shadow: 0 2px 9px rgba(80,40,100,0.06);
      transition: box-shadow .2s ease, transform .2s ease;
      animation: fadeSlideUp .3s ease both; position: relative; overflow: hidden;
    }
    @media (max-width: 480px) { .mlw-history-card { padding: 12px 12px; } }
    .mlw-history-card:hover { box-shadow: 0 5px 20px rgba(80,40,100,0.11); transform: translateY(-1px); }

    .mlw-table-wrap { overflow-x: auto; -webkit-overflow-scrolling: touch; max-width: 100%; }
    .mlw-table { width: 100%; border-collapse: collapse; min-width: 480px; }
    .mlw-table th {
      text-align: left; padding: 9px 13px; font-size: 11px; font-weight: 600;
      color: #9B8BAE; text-transform: uppercase; letter-spacing: .7px;
      background: #FAF7FD; border-bottom: 1px solid #EDE6F5;
      font-family: 'DM Sans', sans-serif;
    }
    .mlw-table td {
      padding: 12px 13px; border-bottom: 1px solid #F5F0FA;
      color: #1C1028; vertical-align: middle;
      font-family: 'DM Sans', sans-serif; font-size: 13px;
    }
    .mlw-table tr:last-child td { border-bottom: none; }
    .mlw-table tr:hover td { background: #FDFBFF; }

    .mlw-toast {
      position: fixed; top: 26px; right: 22px; padding: 13px 20px;
      border-radius: 13px; font-size: 13px; font-weight: 500;
      font-family: 'DM Sans', sans-serif;
      box-shadow: 0 8px 28px rgba(0,0,0,0.13); z-index: 9999;
      display: flex; align-items: center; gap: 9px;
      transition: all .33s cubic-bezier(.34,1.56,.64,1);
      backdrop-filter: blur(8px);
      max-width: calc(100vw - 44px);
    }
    @media (max-width: 480px) { .mlw-toast { top: 16px; right: 14px; left: 14px; max-width: none; } }

    .mlw-info-banner {
      background: linear-gradient(135deg,#EFF6FF,#DBEAFE);
      border: 1px solid #BFDBFE; border-radius: 13px;
      padding: 11px 16px; margin-bottom: 18px;
      display: flex; align-items: flex-start; gap: 9px;
    }
    .mlw-inner-tabs { display: flex; gap: 7px; margin-bottom: 20px; flex-wrap: wrap; }

    .mlw-overlay {
      position: absolute; inset: 0; border-radius: 18px;
      background: rgba(255,255,255,0.72);
      display: flex; align-items: center; justify-content: center;
      backdrop-filter: blur(2px);
    }
    .mlw-spinner-sm {
      width: 20px; height: 20px; border-radius: 50%;
      border: 2px solid #EDE6F5; border-top-color: #8B3A8A;
      animation: spin .6s linear infinite;
    }
    .mlw-spinner-lg {
      width: 36px; height: 36px; border-radius: 50%;
      border: 3px solid #EDE6F5; border-top-color: #8B3A8A;
      animation: spin .7s linear infinite;
    }
  `}</style>
);

const TL_LEAVE_META = {
  el: {
    label: "Earned Leave",
    short: "EL",
    bg: "#DCFCE7",
    color: "#14803D",
    accent: "#22C55E",
    dot: "#16A34A",
  },
  sl: {
    label: "Sick Leave",
    short: "SL",
    bg: "#DBEAFE",
    color: "#1D4ED8",
    accent: "#3B82F6",
    dot: "#2563EB",
  },
  ml: {
    label: "Maternity Leave",
    short: "ML",
    bg: "#F3E8FF",
    color: "#6B21A8",
    accent: "#A855F7",
    dot: "#7C3AED",
  },
  pl: {
    label: "Paternity Leave",
    short: "PL",
    bg: "#FEF3C7",
    color: "#92400E",
    accent: "#F59E0B",
    dot: "#D97706",
  },
  comp_off: {
    label: "Compensatory Leave",
    short: "CO",
    bg: "#F3E8FF",
    color: "#6B21A8",
    accent: "#A855F7",
    dot: "#9333EA",
  },
  half_day_el: {
    label: "Half Day EL",
    short: "½EL",
    bg: "#ECFDF5",
    color: "#065F46",
    accent: "#10B981",
    dot: "#059669",
  },
  half_day_sl: {
    label: "Half Day SL",
    short: "½SL",
    bg: "#EFF6FF",
    color: "#1E40AF",
    accent: "#60A5FA",
    dot: "#3B82F6",
  },
  lwp: {
    label: "Leave Without Pay",
    short: "LWP",
    bg: "#FCE7F3",
    color: "#9D174D",
    accent: "#DB2777",
    dot: "#DB2777",
  },
};

const TL_LEAVE_STATUS_META = {
  pending_team_lead: {
    label: "Pending Team Lead",
    bg: "#FFFBEB",
    color: "#92400E",
    dot: "#F59E0B",
  },
  rejected_team_lead: {
    label: "Rejected by Team Lead",
    bg: "#FEF2F2",
    color: "#991B1B",
    dot: "#EF4444",
  },
  pending_manager: {
    label: "Pending Manager",
    bg: "#FFFBEB",
    color: "#92400E",
    dot: "#F59E0B",
  },
  pending_reporting_manager: {
    label: "Pending Reporting Mgr",
    bg: "#FFFBEB",
    color: "#92400E",
    dot: "#F59E0B",
  },
  forwarded_reporting_manager: {
    label: "Forwarded Reporting Mgr",
    bg: "#EFF6FF",
    color: "#1D4ED8",
    dot: "#3B82F6",
  },
  approved_manager: {
    label: "Approved by Manager",
    bg: "#F0FDF4",
    color: "#14803D",
    dot: "#22C55E",
  },
  approved_reporting_manager: {
    label: "Approved Reporting Mgr",
    bg: "#F0FDF4",
    color: "#14803D",
    dot: "#22C55E",
  },
  rejected_manager: {
    label: "Rejected by Manager",
    bg: "#FEF2F2",
    color: "#991B1B",
    dot: "#EF4444",
  },
  rejected_reporting_manager: {
    label: "Rejected Reporting Mgr",
    bg: "#FEF2F2",
    color: "#991B1B",
    dot: "#EF4444",
  },
  forwarded_admin: {
    label: "Forwarded to Admin",
    bg: "#EFF6FF",
    color: "#1D4ED8",
    dot: "#3B82F6",
  },
  approved_admin: {
    label: "Approved by Admin",
    bg: "#F0FDF4",
    color: "#14803D",
    dot: "#22C55E",
  },
  rejected_admin: {
    label: "Rejected by Admin",
    bg: "#FEF2F2",
    color: "#991B1B",
    dot: "#EF4444",
  },
  approved_superadmin: {
    label: "Approved Super Admin",
    bg: "#F0FDF4",
    color: "#14803D",
    dot: "#22C55E",
  },
  rejected_superadmin: {
    label: "Rejected Super Admin",
    bg: "#FEF2F2",
    color: "#991B1B",
    dot: "#EF4444",
  },
  pending_admin: {
    label: "Pending Admin",
    bg: "#FFFBEB",
    color: "#92400E",
    dot: "#F59E0B",
  },
  pending_coadmin: {
    label: "Pending Co-Admin",
    bg: "#F5F3FF",
    color: "#6D28D9",
    dot: "#8B5CF6",
  },
  pending_superadmin: {
    label: "Pending Super Admin",
    bg: "#FFFBEB",
    color: "#92400E",
    dot: "#F59E0B",
  },
};

const tlIsForwardedToMePending = (leave, leaveFor) =>
  leave?.actionableByMe !== false &&
  (leaveFor === "manager"
    ? leave?.status === "pending_reporting_manager"
    : leave?.status === "forwarded_reporting_manager");

const tlCountForwardedToMePending = (data, kind) =>
  (kind === "manager"
    ? 0
    : (data?.employeeLeaves?.leaves || []).filter((l) =>
        tlIsForwardedToMePending(l, "employee"),
      ).length) +
  (kind === "employee"
    ? 0
    : (data?.managerLeaves?.leaves || []).filter((l) =>
        tlIsForwardedToMePending(l, "manager"),
      ).length);

const TL_AVATAR_COLORS = [
  "linear-gradient(135deg,#6B1A4A,#A8295E)",
  "linear-gradient(135deg,#1D4ED8,#3B82F6)",
  "linear-gradient(135deg,#065F46,#10B981)",
  "linear-gradient(135deg,#92400E,#F59E0B)",
  "linear-gradient(135deg,#6B21A8,#A855F7)",
];

const tlFmt = (d) =>
  d
    ? new Date(d).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        timeZone: "Asia/Kolkata",
      })
    : "—";

const tlHumanizeStatus = (s = "") =>
  s
    .split("_")
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");

const tlCsvEscape = (val) => `"${String(val ?? "").replace(/"/g, '""')}"`;

const tlExportLeavesToCSV = (leaves, filename, personKey = "employee") => {
  const headers = [
    "Name",
    "Employee ID",
    "Email",
    "Leave Type",
    "Status",
    "Start Date",
    "End Date",
    "Days",
    "Reason",
    "Remarks",
    "Applied On",
  ];
  const rows = leaves.map((l) => {
    const person = l[personKey] || l.employee || l.manager || l.admin || {};
    return [
      tlCsvEscape(
        `${person.f_name || ""} ${person.l_name || ""}`.trim() || "—",
      ),
      tlCsvEscape(person.empid || "—"),
      tlCsvEscape(person.work_email || "—"),
      tlCsvEscape(
        (TL_LEAVE_META[l.leaveType] || {}).label || l.leaveType || "—",
      ),
      tlCsvEscape(
        (TL_LEAVE_STATUS_META[l.status] || {}).label ||
          tlHumanizeStatus(l.status),
      ),
      tlCsvEscape(tlFmt(l.startDate)),
      tlCsvEscape(tlFmt(l.endDate)),
      l.days || tlDaysDiff(l.startDate, l.endDate),
      tlCsvEscape(l.reason || ""),
      tlCsvEscape(l.remarks || ""),
      tlCsvEscape(tlFmt(l.createdAt)),
    ].join(",");
  });
  const csvContent = [headers.join(","), ...rows].join("\n");
  const blob = new Blob(["\uFEFF" + csvContent], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

const tlDaysDiff = (s, e) => {
  if (!s || !e) return 0;
  const n = Math.floor((new Date(e) - new Date(s)) / 86400000) + 1;
  return n > 0 ? n : 0;
};

const tlAvatarColor = (name = "") =>
  TL_AVATAR_COLORS[name.charCodeAt(0) % TL_AVATAR_COLORS.length];

const tlExtractArray = (data) => {
  if (!data) return [];
  if (Array.isArray(data)) return data;
  if (Array.isArray(data.leaves)) return data.leaves;
  if (Array.isArray(data.data)) return data.data;
  if (Array.isArray(data.records)) return data.records;
  if (Array.isArray(data.list)) return data.list;
  if (data.leave && Array.isArray(data.leave)) return data.leave;
  return [];
};

const TLSpinner = () => (
  <div
    style={{
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      padding: "60px 0",
      gap: 12,
    }}
  >
    <div className="mlw-spinner-lg" />
    <p
      style={{
        fontSize: 13,
        color: "#9B8BAE",
        fontFamily: "'DM Sans',sans-serif",
        fontWeight: 500,
        margin: 0,
      }}
    >
      Loading…
    </p>
  </div>
);

const TLEmptyState = ({ msg = "No records found" }) => (
  <div
    style={{
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      padding: "50px 0",
      gap: 11,
    }}
  >
    <div
      style={{
        width: 56,
        height: 56,
        borderRadius: 16,
        background: "linear-gradient(135deg,#F4EEF9,#EDE4F5)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <svg width="24" height="24" viewBox="0 0 28 28" fill="none">
        <rect
          x="4"
          y="5"
          width="20"
          height="19"
          rx="4"
          stroke="#C4AADA"
          strokeWidth="1.5"
          fill="none"
        />
        <path d="M4 11h20" stroke="#C4AADA" strokeWidth="1.5" />
        <path
          d="M9 8V5M19 8V5"
          stroke="#C4AADA"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M9 16h6M9 20h10"
          stroke="#D4BFEA"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
      </svg>
    </div>
    <p
      style={{
        fontSize: 13,
        color: "#9B8BAE",
        fontWeight: 500,
        fontFamily: "'DM Sans',sans-serif",
        margin: 0,
        textAlign: "center",
        padding: "0 16px",
      }}
    >
      {msg}
    </p>
  </div>
);

const TLFilterExportBar = ({
  search,
  setSearch,
  dateFrom,
  setDateFrom,
  dateTo,
  setDateTo,
  onExport,
  exportDisabled,
}) => (
  <div className="mlw-filter-bar">
    <div className="mlw-filter-field">
      <label
        style={{
          display: "block",
          fontSize: 10,
          fontWeight: 700,
          color: "#9B8BAE",
          marginBottom: 4,
          textTransform: "uppercase",
          letterSpacing: ".03em",
        }}
      >
        Search
      </label>
      <input
        type="text"
        placeholder="Name or reason…"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="mlw-input"
        style={{ border: "1.5px solid #E5DAF0", color: "#4A3860" }}
      />
    </div>
    <div className="mlw-filter-field">
      <label
        style={{
          display: "block",
          fontSize: 10,
          fontWeight: 700,
          color: "#9B8BAE",
          marginBottom: 4,
          textTransform: "uppercase",
          letterSpacing: ".03em",
        }}
      >
        From
      </label>
      <input
        type="date"
        value={dateFrom}
        onChange={(e) => setDateFrom(e.target.value)}
        className="mlw-input"
        style={{ border: "1.5px solid #E5DAF0", color: "#4A3860" }}
      />
    </div>
    <div className="mlw-filter-field">
      <label
        style={{
          display: "block",
          fontSize: 10,
          fontWeight: 700,
          color: "#9B8BAE",
          marginBottom: 4,
          textTransform: "uppercase",
          letterSpacing: ".03em",
        }}
      >
        To
      </label>
      <input
        type="date"
        value={dateTo}
        onChange={(e) => setDateTo(e.target.value)}
        className="mlw-input"
        style={{ border: "1.5px solid #E5DAF0", color: "#4A3860" }}
      />
    </div>
    <div className="mlw-filter-export-btn">
      <button
        onClick={onExport}
        disabled={exportDisabled}
        style={{
          padding: "10px 16px",
          minHeight: 42,
          borderRadius: 10,
          fontSize: 13,
          fontWeight: 700,
          color: "#fff",
          cursor: exportDisabled ? "not-allowed" : "pointer",
          background: "linear-gradient(135deg,#6B1A4A,#9B2458)",
          boxShadow: "0 3px 12px rgba(107,26,74,0.3)",
          opacity: exportDisabled ? 0.4 : 1,
          border: "none",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 6,
          whiteSpace: "nowrap",
        }}
      >
        <svg width="13" height="13" viewBox="0 0 13 13" fill="none">
          <path
            d="M6.5 1v8M3.5 6l3 3 3-3M2 11.5h9"
            stroke="#fff"
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        Export CSV
      </button>
    </div>
  </div>
);

const TLPagination = ({ page, setPage, totalPages }) => {
  if (totalPages <= 1) return null;
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        marginTop: 18,
        paddingTop: 14,
        borderTop: "1px solid rgba(200,185,220,0.28)",
        flexWrap: "wrap",
      }}
    >
      <button
        onClick={() => setPage((p) => Math.max(1, p - 1))}
        disabled={page === 1}
        style={{
          padding: "8px 14px",
          minHeight: 38,
          borderRadius: 10,
          fontSize: 12,
          fontWeight: 700,
          background: "#F4EEF9",
          color: "#6B1A4A",
          border: "none",
          cursor: page === 1 ? "not-allowed" : "pointer",
          opacity: page === 1 ? 0.4 : 1,
        }}
      >
        ← Prev
      </button>
      {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
        <button
          key={p}
          onClick={() => setPage(p)}
          style={{
            width: 34,
            height: 34,
            borderRadius: 10,
            fontSize: 12,
            fontWeight: 700,
            border: "none",
            cursor: "pointer",
            background:
              p === page
                ? "linear-gradient(135deg,#6B1A4A,#9B2458)"
                : "#F4EEF9",
            color: p === page ? "#fff" : "#6B1A4A",
          }}
        >
          {p}
        </button>
      ))}
      <button
        onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
        disabled={page === totalPages}
        style={{
          padding: "8px 14px",
          minHeight: 38,
          borderRadius: 10,
          fontSize: 12,
          fontWeight: 700,
          background: "#F4EEF9",
          color: "#6B1A4A",
          border: "none",
          cursor: page === totalPages ? "not-allowed" : "pointer",
          opacity: page === totalPages ? 0.4 : 1,
        }}
      >
        Next →
      </button>
    </div>
  );
};

const TLTypeBadge = ({ type }) => {
  const m = TL_LEAVE_META[type] || {
    label: (type || "Leave")
      .replace(/_/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase()),
    bg: "#F3F4F6",
    color: "#374151",
    dot: "#9CA3AF",
  };
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 5,
        padding: "3px 9px",
        borderRadius: 18,
        fontSize: 11,
        fontWeight: 600,
        background: m.bg,
        color: m.color,
        fontFamily: "'DM Sans',sans-serif",
        whiteSpace: "nowrap",
      }}
    >
      <span
        style={{
          width: 5,
          height: 5,
          borderRadius: "50%",
          background: m.dot,
          flexShrink: 0,
        }}
      />
      {m.label}
    </span>
  );
};

const TLStatusBadge = ({ status, meta, label }) => {
  const pool = meta || TL_LEAVE_STATUS_META;
  const m = pool[status] || {
    label: (status || "Unknown")
      .replace(/_/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase()),
    bg: "#F3F4F6",
    color: "#374151",
    dot: "#9CA3AF",
  };
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 5,
        padding: "3px 9px",
        borderRadius: 18,
        fontSize: 11,
        fontWeight: 600,
        background: m.bg,
        color: m.color,
        fontFamily: "'DM Sans',sans-serif",
        whiteSpace: "nowrap",
      }}
    >
      <span
        style={{
          width: 5,
          height: 5,
          borderRadius: "50%",
          background: m.dot,
          flexShrink: 0,
        }}
      />
      {label || m.label}
    </span>
  );
};

const TLIconCheck = () => (
  <svg width="11" height="11" viewBox="0 0 12 12" fill="none">
    <path
      d="M2 6l2.5 2.5 5.5-5"
      stroke="#14803D"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const TLIconX = () => (
  <svg width="11" height="11" viewBox="0 0 12 12" fill="none">
    <path
      d="M3 3l6 6M9 3l-6 6"
      stroke="#991B1B"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
  </svg>
);

const TLIconForward = () => (
  <svg width="11" height="11" viewBox="0 0 12 12" fill="none">
    <path
      d="M2 6h8M7 3l3 3-3 3"
      stroke="#1D4ED8"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const TLIconCal = () => (
  <svg width="13" height="13" viewBox="0 0 13 13" fill="none">
    <rect
      x="1"
      y="2"
      width="11"
      height="10"
      rx="2.5"
      stroke="#C4AADA"
      strokeWidth="1"
    />
    <path d="M1 6h11" stroke="#C4AADA" strokeWidth="1" />
    <path
      d="M4 1v2M9 1v2"
      stroke="#C4AADA"
      strokeWidth="1"
      strokeLinecap="round"
    />
  </svg>
);

const TLDateRange = ({ startDate, endDate }) => (
  <div
    style={{
      display: "flex",
      alignItems: "center",
      gap: 6,
      fontSize: 12,
      color: "#9B8BAE",
      fontFamily: "'DM Sans',sans-serif",
      flexWrap: "wrap",
    }}
  >
    <TLIconCal />
    <span style={{ fontWeight: 500, color: "#4A3860" }}>
      {tlFmt(startDate)}
    </span>
    <span style={{ color: "#D4BFEA", fontSize: 10 }}>→</span>
    <span style={{ fontWeight: 500, color: "#4A3860" }}>{tlFmt(endDate)}</span>
  </div>
);

const TLReasonBox = ({ reason, accent, accentBorder, accentLabel }) =>
  reason ? (
    <div
      style={{
        background: accent || "#FAF7FD",
        borderRadius: 9,
        padding: "8px 13px",
        fontSize: 12,
        color: "#4A3860",
        marginTop: 10,
        borderLeft: `3px solid ${accentBorder || "#D4AECB"}`,
        lineHeight: 1.6,
        fontFamily: "'DM Sans',sans-serif",
        overflowWrap: "break-word",
      }}
    >
      <span style={{ color: accentLabel || "#6B1A4A", fontWeight: 600 }}>
        Reason —{" "}
      </span>
      {reason}
    </div>
  ) : null;

const TLSupportingDocumentBox = ({ document }) =>
  document?.url ? (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 8,
        marginTop: 8,
        padding: "8px 10px",
        borderRadius: 10,
        background: "#EFF6FF",
        border: "1px solid #BFDBFE",
        fontFamily: "'DM Sans',sans-serif",
      }}
    >
      <span
        style={{
          fontSize: 11,
          color: "#1D4ED8",
          fontWeight: 600,
          minWidth: 0,
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
        }}
      >
        {document.originalName || "Supporting document"}
      </span>
      <a
        href={document.url}
        target="_blank"
        rel="noreferrer"
        style={{
          marginLeft: "auto",
          flexShrink: 0,
          fontSize: 11,
          fontWeight: 700,
          color: "#1D4ED8",
          textDecoration: "none",
        }}
      >
        View
      </a>
    </div>
  ) : null;

const TLAvatarBox = ({ name, subtext }) => {
  const cleanName = (name || "").trim();
  const displayName = cleanName || "Unknown";
  const displaySubtext = subtext || (cleanName ? "" : "Profile unavailable");
  return (
    <div
      style={{ display: "flex", alignItems: "center", gap: 13, minWidth: 0 }}
    >
      <div
        style={{
          width: 42,
          height: 42,
          borderRadius: 13,
          background: tlAvatarColor(cleanName || "A"),
          color: "#fff",
          fontSize: 13,
          fontWeight: 700,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
          fontFamily: "'DM Sans',sans-serif",
          boxShadow: "0 3px 9px rgba(0,0,0,0.14)",
        }}
      >
        {cleanName.charAt(0)?.toUpperCase() || "?"}
      </div>
      <div style={{ minWidth: 0 }}>
        <div
          style={{
            fontSize: 14,
            fontWeight: 600,
            color: cleanName ? "#1C1028" : "#9B8BAE",
            fontStyle: cleanName ? "normal" : "italic",
            fontFamily: "'DM Sans',sans-serif",
            overflowWrap: "break-word",
          }}
        >
          {displayName}
        </div>
        {subtext && (
          <div
            style={{
              fontSize: 11,
              color: "#9B8BAE",
              marginTop: 2,
              fontFamily: "'DM Sans',sans-serif",
              overflowWrap: "break-word",
            }}
          >
            {subtext}
          </div>
        )}
      </div>
    </div>
  );
};

const TLDaysBadge = ({ days, color, bg }) => (
  <span
    style={{
      display: "inline-flex",
      alignItems: "center",
      gap: 4,
      padding: "3px 9px",
      borderRadius: 18,
      fontSize: 11,
      fontWeight: 600,
      background: bg || "#F4EEF9",
      color: color || "#6B1A4A",
      fontFamily: "'DM Sans',sans-serif",
    }}
  >
    {days} day{days > 1 ? "s" : ""}
  </span>
);

const TLEmployeeLeavesPanel = ({ showToast, flow }) => {
  const [filter, setFilter] = useState("all");
  const [processingId, setProcessingId] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [localOverrides, setLocalOverrides] = useState({}); // leaveId -> status (optimistic)
  const [search, setSearch] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 5;

  const { data: rawLeaves, isLoading, refetch } = flow.useList();
  const { data: fwdToMeData } = flow.useForwarded();
  const fwdToMePending = tlCountForwardedToMePending(fwdToMeData, "employee");
  const acceptMut = flow.useAccept();
  const rejectMut = flow.useReject();
  const forwardMut = flow.useForward();

  const rawList = tlExtractArray(rawLeaves);
  // apply optimistic overrides so UI updates instantly after an action
  const leaves = rawList.map((l) =>
    localOverrides[l._id] ? { ...l, status: localOverrides[l._id] } : l,
  );

  const matchesFilter = (l, key) => (key === "all" ? true : flow.match(l, key));
  const statusFiltered = leaves.filter((l) => matchesFilter(l, filter));
  // "Pending" = waiting on this manager: own team's pending leaves + leaves forwarded to him
  const count = (key) =>
    leaves.filter((l) => matchesFilter(l, key)).length +
    (key === flow.pendingKey || key === "all" ? fwdToMePending : 0);

  const filtered = statusFiltered.filter((l) => {
    const emp = l.employee || {};
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      `${emp.f_name || ""} ${emp.l_name || ""}`.toLowerCase().includes(q) ||
      (l.reason || "").toLowerCase().includes(q);
    const start = l.startDate ? new Date(l.startDate) : null;
    const matchesFrom = !dateFrom || (start && start >= new Date(dateFrom));
    const matchesTo = !dateTo || (start && start <= new Date(dateTo));
    return matchesSearch && matchesFrom && matchesTo;
  });
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const handleAction = async (leaveId, action, reason) => {
    if (action === "reject" && !reason) {
      setRejectTarget(leaveId);
      return;
    }
    setProcessingId(leaveId);
    try {
      if (action === "accept") {
        await acceptMut.mutateAsync({ leaveId });
        setLocalOverrides((p) => ({ ...p, [leaveId]: flow.approvedKey }));
        showToast("Leave approved", "success");
      }
      if (action === "reject") {
        await rejectMut.mutateAsync({ leaveId, remarks: reason });
        setLocalOverrides((p) => ({ ...p, [leaveId]: flow.rejectedKey }));
        showToast("Leave rejected", "error");
      }
      if (action === "forward") {
        await forwardMut.mutateAsync({ leaveId });
        setLocalOverrides((p) => ({
          ...p,
          [leaveId]: flow.forwardedKey,
        }));
        showToast("Forwarded to reporting manager", "info");
      }
      refetch();
    } catch (err) {
      showToast(
        err?.response?.data?.message || err?.message || "Action failed",
        "error",
      );
    } finally {
      setProcessingId(null);
    }
  };

  const handleExport = () => {
    if (filtered.length === 0) {
      showToast("No records to export", "info");
      return;
    }
    tlExportLeavesToCSV(
      filtered,
      `team-leaves-${tlFmt(new Date()).replace(/\s/g, "-")}.csv`,
      "employee",
    );
    showToast("Export started", "success");
  };

  if (isLoading) return <TLSpinner />;

  return (
    <div>
      {/* Summary cards (Total / Pending / Approved / Forwarded) - hidden for now.
         The pending count is shown on the 'Employee Leaves' tab and in the sidebar instead.
      <div className="mlw-summary-counters">
        {[
          {
            label: "Total",
            val: leaves.length,
            color: "#6B1A4A",
            bg: "linear-gradient(135deg,#F9EFF5,#F4E6F0)",
          },
          {
            label: "Pending",
            val: leaves.filter((l) => l.status === "pending_manager").length,
            color: "#92400E",
            bg: "linear-gradient(135deg,#FFFBEB,#FEF3C7)",
          },
          {
            label: "Approved",
            val: leaves.filter((l) => l.status?.startsWith("approved")).length,
            color: "#14803D",
            bg: "linear-gradient(135deg,#F0FDF4,#DCFCE7)",
          },
          {
            label: "Forwarded",
            val: leaves.filter((l) => FORWARDED_STATUSES.includes(l.status))
              .length,
            color: "#1D4ED8",
            bg: "linear-gradient(135deg,#EFF6FF,#DBEAFE)",
          },
        ].map((s, i) => (
          <div
            key={s.label}
            style={{
              background: s.bg,
              borderRadius: 13,
              padding: "10px 14px",
              display: "flex",
              alignItems: "center",
              gap: 9,
              border: "1px solid rgba(0,0,0,0.05)",
              boxShadow: "0 2px 7px rgba(0,0,0,0.04)",
              animation: `fadeSlideUp .3s ease ${i * 0.06}s both`,
              minWidth: 0,
            }}
          >
            <span
              style={{
                fontSize: "clamp(19px,4vw,24px)",
                fontWeight: 800,
                color: s.color,
                fontFamily: "'Playfair Display',serif",
                lineHeight: 1,
              }}
            >
              {s.val}
            </span>
            <span
              style={{
                fontSize: 11,
                color: s.color,
                fontWeight: 600,
                fontFamily: "'DM Sans',sans-serif",
                opacity: 0.8,
                lineHeight: 1.3,
              }}
            >
              {s.label}
            </span>
          </div>
        ))}
      </div>
      */}

      <TLFilterExportBar
        search={search}
        setSearch={(v) => {
          setSearch(v);
          setPage(1);
        }}
        dateFrom={dateFrom}
        setDateFrom={(v) => {
          setDateFrom(v);
          setPage(1);
        }}
        dateTo={dateTo}
        setDateTo={(v) => {
          setDateTo(v);
          setPage(1);
        }}
        onExport={handleExport}
        exportDisabled={filtered.length === 0}
      />

      <div
        style={{ display: "flex", gap: 7, marginBottom: 20, flexWrap: "wrap" }}
      >
        {flow.filters.map((f) => {
          const active = filter === f.key;
          return (
            <button
              key={f.key}
              className="mlw-chip-btn"
              style={{
                border: active ? "1.5px solid #8B3A8A" : "1.5px solid #E5DAF0",
                background: active
                  ? "linear-gradient(135deg,#6B1A4A,#9B2458)"
                  : "#fff",
                color: active ? "#fff" : "#8B7FA0",
                boxShadow: active ? "0 2px 9px rgba(107,26,74,0.28)" : "none",
              }}
              onClick={() => {
                setFilter(f.key);
                setPage(1);
              }}
            >
              {f.label}
              <span
                style={{
                  background: active ? "rgba(255,255,255,0.22)" : "#EDE6F5",
                  color: active ? "#fff" : "#9B8BAE",
                  borderRadius: 9,
                  padding: "1px 7px",
                  fontSize: 10,
                  fontWeight: 700,
                }}
              >
                {count(f.key)}
              </span>
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        (filter === flow.pendingKey || filter === "all") &&
        fwdToMePending > 0 ? null : (
          <TLEmptyState msg="No leave requests found" />
        )
      ) : (
        paged.map((leave, idx) => {
          const emp = leave.employee || {};
          const isActionable = flow.isActionable(leave);
          const isProcessing = processingId === leave._id;
          const days = leave.days || tlDaysDiff(leave.startDate, leave.endDate);
          const accent = (
            TL_LEAVE_META[leave.leaveType] || { accent: "#8B3A8A" }
          ).accent;
          return (
            <div
              key={leave._id || idx}
              className="mlw-card"
              style={{
                opacity: isProcessing ? 0.6 : 1,
                pointerEvents: isProcessing ? "none" : "auto",
                animationDelay: `${idx * 0.05}s`,
              }}
            >
              <div
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  width: 3,
                  bottom: 0,
                  background: accent,
                  borderRadius: "18px 0 0 18px",
                }}
              />
              <div className="mlw-card-body">
                <div style={{ flex: 1, minWidth: 0 }}>
                  <TLAvatarBox
                    name={`${emp.f_name || ""} ${emp.l_name || ""}`}
                    subtext={emp.role || emp.work_email}
                  />
                  <div
                    style={{
                      display: "flex",
                      gap: 6,
                      flexWrap: "wrap",
                      marginTop: 11,
                    }}
                  >
                    <TLTypeBadge type={leave.leaveType} />
                    <TLStatusBadge
                      status={leave.status}
                      meta={TL_LEAVE_STATUS_META}
                      label={getLeaveStatusLabel(leave)}
                    />
                    <LeaveTrackerDropdown leave={leave} />
                    <TLDaysBadge days={days} />
                  </div>
                  <div style={{ marginTop: 10 }}>
                    <TLDateRange
                      startDate={leave.startDate}
                      endDate={leave.endDate}
                    />
                  </div>
                  <>
                    <TLReasonBox reason={leave.reason} />
                    <TLSupportingDocumentBox
                      document={leave.supportingDocument}
                    />
                  </>
                </div>
                {isActionable && (
                  <div
                    className="mlw-card-actions"
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: 7,
                      flexShrink: 0,
                    }}
                  >
                    <button
                      className="mlw-action-btn"
                      style={{
                        background: "#F0FDF4",
                        color: "#14803D",
                        boxShadow: "0 2px 7px rgba(34,197,94,0.14)",
                      }}
                      onClick={() => handleAction(leave._id, "accept")}
                    >
                      <TLIconCheck />
                      Approve
                    </button>
                    <button
                      className="mlw-action-btn"
                      style={{
                        background: "#FFF1F2",
                        color: "#991B1B",
                        boxShadow: "0 2px 7px rgba(239,68,68,0.11)",
                      }}
                      onClick={() => handleAction(leave._id, "reject")}
                    >
                      <TLIconX />
                      Reject
                    </button>
                    <button
                      className="mlw-action-btn"
                      style={{
                        background: "#EFF6FF",
                        color: "#1D4ED8",
                        boxShadow: "0 2px 7px rgba(59,130,246,0.11)",
                      }}
                      onClick={() => handleAction(leave._id, "forward")}
                    >
                      <TLIconForward />
                      Forward
                    </button>
                  </div>
                )}
              </div>
              {isProcessing && (
                <div className="mlw-overlay">
                  <div className="mlw-spinner-sm" />
                </div>
              )}
            </div>
          );
        })
      )}
      <TLPagination page={page} setPage={setPage} totalPages={totalPages} />
      <RejectReasonModal
        open={!!rejectTarget}
        loading={rejectMut.isPending}
        onClose={() => setRejectTarget(null)}
        onConfirm={async (reason) => {
          const target = rejectTarget;
          await handleAction(target, "reject", reason);
          setRejectTarget(null);
        }}
      />
    </div>
  );
};

const tlApi = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/",
  withCredentials: true,
});

const TL_KEY = ["teamLeadLeaves"];

const useTLList = () =>
  useQuery({
    queryKey: TL_KEY,
    queryFn: async () => (await tlApi.get("user/team-lead/leaves")).data,
    refetchOnMount: "always",
  });

const useTLDecision = (decision) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ leaveId, remarks }) =>
      (
        await tlApi.post("user/team-lead/leaves/decide", {
          leaveId,
          decision,
          remarks,
        })
      ).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: TL_KEY }),
  });
};

const tlByLead = (l) =>
  l.status.startsWith("approved_") && l.approvedByModel === "User";

const TL_MATCH = {
  pending_team_lead: (l) => l.status === "pending_team_lead",
  approved_manager: tlByLead,
  rejected_team_lead: (l) => l.status === "rejected_team_lead",
  forwarded: (l) =>
    !tlByLead(l) &&
    !["pending_team_lead", "rejected_team_lead"].includes(l.status),
};

const TL_TEAM_LEAD_FLOW = {
  useList: useTLList,
  useForwarded: () => ({}),
  useAccept: () => useTLDecision("approve"),
  useReject: () => useTLDecision("reject"),
  useForward: () => useTLDecision("forward"),
  pendingKey: "pending_team_lead",
  approvedKey: "approved_manager",
  rejectedKey: "rejected_team_lead",
  forwardedKey: "pending_manager",
  filters: [
    { key: "all", label: "All" },
    { key: "pending_team_lead", label: "Pending" },
    { key: "approved_manager", label: "Approved" },
    { key: "rejected_team_lead", label: "Rejected" },
    { key: "forwarded", label: "Forwarded" },
  ],
  match: (l, key) => TL_MATCH[key](l),
  isActionable: (l) => l.status === "pending_team_lead",
};

function TLTeamLeadLeaves({ showToast }) {
  return (
    <>
      <TLGlobalStyles />
      <TLEmployeeLeavesPanel showToast={showToast} flow={TL_TEAM_LEAD_FLOW} />
    </>
  );
}

const EmployeeLeaveWFH = () => {
  const [tab, setTab] = useState("status");
  // Opening a notification adds ?tab=team to the address.
  const [searchParams] = useSearchParams();
  useEffect(() => {
    if (searchParams.get("tab") === "team") setTab("team");
  }, [searchParams]);
  const [toast, setToast] = useState({
    visible: false,
    message: "",
    type: "success",
  });

  const { data: meData } = useGetMeUser();
  const { data: balanceData, isLoading: balLoading } = useGetAllLeaves();
  const { data: historyData, isLoading: histLoading } = useGetAllLeaveHistory();
  const { data: wfhData, isLoading: wfhLoading } = useGetMyWFH();

  const employee = meData?.employee ?? null;
  const balance = balanceData || {};
  const history = historyData?.leaves || [];
  const wfhList = wfhData?.wfhList || [];

  const showToast = (message, type = "success") => {
    setToast({ visible: true, message, type });
    setTimeout(() => setToast((p) => ({ ...p, visible: false })), 3400);
  };

  const TABS = [
    { key: "status", label: "Leave Status" },
    { key: "balance", label: "Leave Balance" },
    { key: "apply", label: "Apply Leave" },
    { key: "wfh", label: "Work From Home" },
    ...(employee?.employeeType === "Team Lead" || employee?.isTeamLead
      ? [{ key: "team", label: "Team Approvals" }]
      : []),
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#F7F3FC] via-[#F0EBF8] to-[#F4F0FA] font-['DM_Sans'] px-4 py-6 sm:px-6 sm:py-8 md:px-9 md:py-8 overflow-x-hidden relative">
      <FontLoader />

      <div className="fixed -top-20 -right-20 w-[220px] h-[220px] sm:w-[360px] sm:h-[360px] rounded-full bg-[radial-gradient(circle,rgba(168,41,94,0.07)_0%,transparent_70%)] pointer-events-none z-0" />
      <div className="fixed -bottom-16 -left-16 w-[180px] h-[180px] sm:w-[280px] sm:h-[280px] rounded-full bg-[radial-gradient(circle,rgba(107,26,74,0.06)_0%,transparent_70%)] pointer-events-none z-0" />

      <div className="relative z-[1] max-w-[1100px] mx-auto">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-[30px] flex-wrap gap-4">
          <div className="flex items-center gap-4">
            <div className="w-[50px] h-[50px] rounded-[16px] bg-gradient-to-br from-[#6B1A4A] to-[#A8295E] flex items-center justify-center shadow-[0_6px_20px_rgba(107,26,74,0.38)] shrink-0">
              <svg width="22" height="22" viewBox="0 0 22 22" fill="none">
                <rect
                  x="3"
                  y="4"
                  width="16"
                  height="15"
                  rx="3"
                  stroke="white"
                  strokeWidth="1.5"
                />
                <path d="M3 9h16" stroke="white" strokeWidth="1.5" />
                <path
                  d="M7 2v4M15 2v4"
                  stroke="white"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
                <path
                  d="M7 13h4M7 16h8"
                  stroke="white"
                  strokeWidth="1.2"
                  strokeLinecap="round"
                />
              </svg>
            </div>
            <div className="min-w-0">
              <h1 className="text-[20px] sm:text-[22px] font-bold text-[#1C1028] m-0 font-['Playfair_Display'] tracking-[-0.3px]">
                Leave & WFH
              </h1>
              <p className="text-[12px] text-[#9B8BAE] mt-[3px] font-normal">
                Apply · Track balance · Request work from home
              </p>
            </div>
          </div>
          {employee && (
            <div className="bg-white border border-[rgba(200,185,220,0.4)] rounded-[14px] px-4 py-[10px] flex items-center gap-[10px] shadow-[0_2px_12px_rgba(80,40,100,0.08)] w-full sm:w-auto">
              <div className="w-[34px] h-[34px] rounded-[10px] bg-gradient-to-br from-[#6B1A4A] to-[#A8295E] text-white text-[12px] font-bold flex items-center justify-center shrink-0">
                {employee.f_name?.[0] || ""}
                {employee.l_name?.[0] || ""}
              </div>
              <div className="min-w-0">
                <div className="font-semibold text-[12px] text-[#1C1028] truncate">
                  {employee.f_name} {employee.l_name}
                </div>
                <div className="text-[10px] text-[#9B8BAE] mt-[1px] truncate">
                  {employee.designation || employee.role}
                </div>
              </div>
            </div>
          )}
        </div>

        <div
          data-tour="leave-tabs"
          className="flex flex-wrap gap-1 bg-[rgba(235,228,245,0.7)] backdrop-blur-[8px] rounded-[14px] p-1 mb-7 w-full sm:w-fit border border-[rgba(200,185,220,0.3)] shadow-[0_2px_8px_rgba(80,40,100,0.06)]"
        >
          {TABS.map((t) => {
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                className={`flex-1 sm:flex-none px-[14px] sm:px-[22px] py-[9px] rounded-[10px] text-[13px] font-['DM_Sans'] border-none cursor-pointer transition-all duration-200 whitespace-nowrap ${
                  active
                    ? "text-white font-semibold bg-gradient-to-br from-[#6B1A4A] to-[#9B2458] shadow-[0_3px_12px_rgba(107,26,74,0.32)]"
                    : "text-[#9B8BAE] font-normal bg-transparent"
                }`}
                onClick={() => setTab(t.key)}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        {tab === "status" && (
          <LeaveStatusTab
            histLoading={histLoading}
            history={history}
            wfhLoading={wfhLoading}
            wfhList={wfhList}
          />
        )}
        {tab === "balance" && (
          <LeaveBalanceTab
            employee={employee}
            balance={balance}
            isLoading={balLoading}
          />
        )}
        {tab === "apply" && (
          <LeaveApplyTab employee={employee} showToast={showToast} />
        )}
        {tab === "wfh" && <WFHTab showToast={showToast} />}
        {tab === "team" && <TLTeamLeadLeaves showToast={showToast} />}
      </div>

      <Toast toast={toast} />
    </div>
  );
};

export default EmployeeLeaveWFH;
