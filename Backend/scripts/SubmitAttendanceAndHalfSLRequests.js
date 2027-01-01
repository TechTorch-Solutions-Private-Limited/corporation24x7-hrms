// Submit pending attendance regularization and half-day SL requests through
// the employee API. The API validates permissions and routes each request for
// approval; this script never writes attendance or approves leave directly.
//
// From Backend:
//   node scripts/SubmitAttendanceAndHalfSLRequests.js
//   HRMS_API_BASE_URL=https://host/talent/api HRMS_EMPLOYEE_TOKEN=<token> `
//     node scripts/SubmitAttendanceAndHalfSLRequests.js --submit
//
// The employee token is read from the local environment; do not commit it.
const path = require("path");
const axios = require("axios");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

const EMPLOYEE_ID = "6b0eff8fbbeb85200b2e10b1";
const REGULARIZATIONS = [
  {
    date: "2026-12-01",
    checkIn: "10:00",
    checkOut: "19:00",
    reason: "Employee reports missed punches; please verify before approval.",
  },
  {
    date: "2026-12-02",
    checkIn: "10:00",
    checkOut: "19:00",
    reason: "Employee reports missed punches; please verify before approval.",
  },
];
const HALF_SL = {
  leaveType: "half_day_sl",
  startDate: "2026-12-21",
  endDate: "2026-12-21",
  reason: "Half-day sick leave request; please review before approval.",
};
const submit = process.argv.includes("--submit");
const attendanceOnly = process.argv.includes("--attendance-only");

const run = async () => {
  console.log(`Employee: ${EMPLOYEE_ID}`);
  console.log("Attendance requests: Dec 1 and 2, 2026, 10:00–19:00 IST");
  if (!attendanceOnly) console.log("Leave request: half-day SL on Dec 21, 2026");

  if (!submit) {
    console.log("\nDry run only. Add --submit to send these requests for approval.");
    return;
  }

  const baseUrl = String(process.env.HRMS_API_BASE_URL || "").replace(/\/+$/, "");
  const token = process.env.HRMS_EMPLOYEE_TOKEN;
  if (!baseUrl) throw new Error("HRMS_API_BASE_URL is required when using --submit.");
  if (!token) throw new Error("HRMS_EMPLOYEE_TOKEN is required when using --submit.");

  const client = axios.create({
    baseURL: baseUrl,
    timeout: 15000,
    headers: { Authorization: `Bearer ${token}` },
  });

  const me = await client.get("/user/getme");
  const authenticatedEmployeeId = me.data && me.data.employee && String(me.data.employee._id);
  if (authenticatedEmployeeId !== EMPLOYEE_ID) {
    throw new Error("The supplied employee token does not belong to the requested employee.");
  }

  const submitted = [];
  for (const request of REGULARIZATIONS) {
    const response = await client.post("/regularization/employee", request);
    submitted.push({
      type: "attendance regularization",
      date: request.date,
      id: response.data && response.data.request && response.data.request._id,
    });
    console.log(`Submitted ${request.date} regularization for approval.`);
  }

  if (!attendanceOnly) {
    const leaveResponse = await client.post("/user/applyleave", HALF_SL);
    submitted.push({
      type: "half-day SL",
      date: HALF_SL.startDate,
      id: leaveResponse.data && leaveResponse.data.leave && leaveResponse.data.leave._id,
    });
    console.log(`Submitted ${HALF_SL.startDate} half-day SL for approval.`);
  }

  console.log(`\n${attendanceOnly ? "Both attendance requests" : "All three requests"} were submitted; none was approved by this script.`);
  if (!attendanceOnly) {
    console.log("If both attendance requests are approved as full days and the half-day SL is approved, total = 2.5 days.");
  }
  console.log(JSON.stringify(submitted, null, 2));
};

run().catch((error) => {
  const message = error.response && error.response.data
    ? JSON.stringify(error.response.data)
    : error.message;
  console.error("Request submission failed:", message);
  process.exitCode = 1;
});
