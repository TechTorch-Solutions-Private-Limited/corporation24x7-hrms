const cron = require("node-cron");
const mongoose = require("mongoose");
const LeaveBalance = require("../Models/leavebalance.model");
const { autoCheckoutAll } = require("../controllers/attendance.controller");

const runMonthlyLeaveCredit = async () => {
  try {
    const today = new Date();
    const year = today.getFullYear();
    const month = today.getMonth();
    const isJanuary = month === 0;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const monthStart = new Date(year, month, 1);
    const monthEnd = new Date(year, month, daysInMonth);

    const balances = await LeaveBalance.find().lean();
    let accrualsPrepared = 0;
    let carryForwardDaysPrepared = 0;
    const ops = balances.map((balance) => {
      const $set = {};

      const lastAccrualDate = balance.lastAccrualDate ? new Date(balance.lastAccrualDate) : null;
      const needsMonthlyAccrual = !lastAccrualDate || lastAccrualDate < monthStart;

      // Process each balance once per month, even after a restart or on
      // multiple instances. This also lets January catch up a missed run.
      if (!needsMonthlyAccrual) return null;

      if (
        balance.mlStartDate &&
        balance.mlEndDate &&
        today >= new Date(balance.mlStartDate) &&
        today <= new Date(balance.mlEndDate)
      ) {
        const actualStart = new Date(balance.mlStartDate) > monthStart ? new Date(balance.mlStartDate) : monthStart;
        const actualEnd = new Date(balance.mlEndDate) < monthEnd ? new Date(balance.mlEndDate) : monthEnd;
        $set.pbc = Math.floor((actualEnd - actualStart) / (1000 * 60 * 60 * 24)) + 1;
      } else {
        $set.pbc = 0;
      }

      const el = balance.EL || {};
      const sl = balance.SL || {};
      const elYearly = Number(el.yearlyEntitled ?? el.entitled);
      let elEntitled = Number(el.entitled);
      let elAccrued = Number(el.accrued || 0);

      if (!Number.isFinite(elYearly) || !Number.isFinite(elEntitled)) {
        console.warn(`[AutoEL] skipped balance ${balance._id}: EL entitlement is missing or invalid`);
        return null;
      }

      const elMonthlyCredit = Number((elYearly / 12).toFixed(2));
      let carryForwardDays = 0;
      if (isJanuary) {
        carryForwardDays = Math.max(0, Number(((elAccrued - Number(el.availed || 0)) * 0.5).toFixed(2)));
        carryForwardDaysPrepared += carryForwardDays;
        elEntitled = elYearly;
        elAccrued = carryForwardDays;
        $set["EL.availed"] = 0;
        $set["EL.entitled"] = elEntitled;

        const slYearly = Number(sl.yearlyEntitled ?? sl.entitled);
        if (Number.isFinite(slYearly)) {
          $set["SL.entitled"] = slYearly;
          $set["SL.availed"] = 0;
        }
      }

      if (elAccrued < elEntitled) {
        elAccrued = Math.min(Number((elAccrued + elMonthlyCredit).toFixed(2)), elEntitled);
        accrualsPrepared += 1;
      }
      if (Number.isFinite(elAccrued)) $set["EL.accrued"] = elAccrued;
      $set.lastAccrualDate = today;

      const filter = { _id: balance._id };
      filter.$or = [
        { lastAccrualDate: { $lt: monthStart } },
        { lastAccrualDate: null },
      ];
      return {
        updateOne: {
          // Atomic monthly guard prevents duplicate accrual after restarts.
          filter,
          update: { $set },
        },
      };
    });

    const writes = ops.filter(Boolean);
    const result = writes.length ? await LeaveBalance.bulkWrite(writes, { ordered: false }) : null;
    console.log(`[AutoEL] monthly maintenance done: ${result?.modifiedCount || 0} balance(s) updated, ${accrualsPrepared} EL accrual(s) due${isJanuary ? `, ${Number(carryForwardDaysPrepared.toFixed(2))} EL carry-forward days to EL` : ""}`);
  } catch (error) {
    console.error("[AutoEL] monthly cron error:", error.message);
  }
};

// Catch up a missed month after the database connects. The per-balance month
// guard makes this safe on restarts; the daily run also catches a missed tick.
const runAfterDatabaseConnect = () => {
  runMonthlyLeaveCredit();
};

if (mongoose.connection.readyState === 1) {
  runAfterDatabaseConnect();
} else {
  mongoose.connection.once("connected", runAfterDatabaseConnect);
}

cron.schedule("0 0 * * *", runMonthlyLeaveCredit, { timezone: "Asia/Kolkata" });

// Every 5 minutes - see the comment on autoCheckoutAll() in
// attendance.controller.js. A fixed once-a-day time can't catch every
// shift's own "end + maxOvertimeMinutes" instant, and any missed run left
// open sessions stuck for a full extra day.
cron.schedule("*/5 * * * *", () => {
  autoCheckoutAll();
});

