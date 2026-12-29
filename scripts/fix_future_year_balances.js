/**
 * Safe migration script to move approved 2027+ leave deductions
 * that were previously subtracted from legacy 2026 leaveBalances
 * into their proper year entries under user.balancesByYear.
 *
 * Usage:
 *   Dry run (preview only): node scripts/fix_future_year_balances.js
 *   Apply changes:          node scripts/fix_future_year_balances.js --apply
 */

const dns = require("dns");
dns.setServers(["8.8.8.8", "8.8.4.4"]);

const mongoose = require("mongoose");
require("dotenv").config();

const User = require("../models/User");
const LeaveRequest = require("../models/LeaveRequest");
const {
  getDaysByYear,
  ensureYearBalance,
  syncLegacyBalances,
} = require("../utils/leaveBalanceHelper");

const APPLY = process.argv.includes("--apply");
const BASE_YEAR = 2026;

async function main() {
  if (!process.env.MONGO_URI) {
    throw new Error("MONGO_URI is missing in .env");
  }

  await mongoose.connect(process.env.MONGO_URI);
  console.log(
    APPLY
      ? "=== RUNNING IN APPLY MODE ==="
      : "=== RUNNING IN DRY-RUN MODE (no changes saved) ==="
  );

  // Find all approved leaves that end on or after 2027-01-01
  const futureLeaves = await LeaveRequest.find({
    status: "approved",
    endDate: { $gte: new Date("2026-12-31T20:00:00.000Z") },
  }).sort({ startDate: 1 });

  // Group future-year days per employee & leaveType & year
  const adjustments = new Map(); // userId -> { [year]: { annual, casual, compensation } }

  // Track which approved future-year compensation leaves should be converted to annual
  const leavesToConvert = new Map(); // userId -> LeaveRequest[]

  for (const leave of futureLeaves) {
    const breakdown = getDaysByYear(leave.startDate, leave.endDate);
    for (const [yearKey, days] of Object.entries(breakdown)) {
      const yearNum = Number(yearKey);
      if (yearNum <= BASE_YEAR || !days) continue;

      const uid = String(leave.employeeId);
      if (!adjustments.has(uid)) adjustments.set(uid, {});
      const byYear = adjustments.get(uid);
      if (!byYear[yearKey]) {
        byYear[yearKey] = { annual: 0, casual: 0, compensation: 0 };
      }
      byYear[yearKey][leave.leaveType] =
        (byYear[yearKey][leave.leaveType] || 0) + days;

      if (leave.leaveType === "compensation") {
        if (!leavesToConvert.has(uid)) leavesToConvert.set(uid, []);
        leavesToConvert.get(uid).push(leave);
      }
    }
  }

  if (adjustments.size === 0) {
    console.log("No approved 2027+ leaves found. Nothing to adjust.");
    await mongoose.disconnect();
    return;
  }

  for (const [userId, byYear] of adjustments.entries()) {
    const user = await User.findById(userId);
    if (!user) continue;

    // Skip users who already have a balancesByYear entry for these future years
    const totalRefundTo2026 = { annual: 0, casual: 0, compensation: 0 };
    const yearsToMigrate = [];

    for (const [yearKey, counts] of Object.entries(byYear)) {
      const alreadyHasYear =
        user.balancesByYear &&
        typeof user.balancesByYear === "object" &&
        user.balancesByYear[yearKey];
      if (alreadyHasYear) {
        console.log(
          `[SKIP] ${user.name} (${user.employeeCode}) already has balancesByYear["${yearKey}"]`
        );
        continue;
      }
      yearsToMigrate.push([yearKey, counts]);
      totalRefundTo2026.annual += counts.annual;
      totalRefundTo2026.casual += counts.casual;
      totalRefundTo2026.compensation += counts.compensation;
    }

    if (yearsToMigrate.length === 0) continue;

    const before2026 = { ...(user.leaveBalances || {}) };
    console.log(`\nEmployee: ${user.name} (${user.employeeCode})`);
    console.log(`  2026 BEFORE: ${JSON.stringify(before2026)}`);
    console.log(`  Refund to 2026: ${JSON.stringify(totalRefundTo2026)}`);

    const bal2026 = ensureYearBalance(user, BASE_YEAR);
    bal2026.annual = (Number(bal2026.annual) || 0) + totalRefundTo2026.annual;
    bal2026.casual = (Number(bal2026.casual) || 0) + totalRefundTo2026.casual;
    bal2026.compensation =
      (Number(bal2026.compensation) || 0) + totalRefundTo2026.compensation;

    console.log(`  2026 AFTER:  ${JSON.stringify(bal2026)}`);

    const convertedLeavesForUser = [];
    for (const [yearKey, counts] of yearsToMigrate) {
      const balFuture = ensureYearBalance(user, Number(yearKey));
      balFuture.annual = (Number(balFuture.annual) || 0) - counts.annual;
      balFuture.casual = (Number(balFuture.casual) || 0) - counts.casual;

      if (counts.compensation > 0 && (Number(balFuture.compensation) || 0) < counts.compensation) {
        const deficit = counts.compensation - (Number(balFuture.compensation) || 0);
        balFuture.compensation = 0;
        balFuture.annual -= deficit;
        const userCompLeaves = (leavesToConvert.get(userId) || []).filter(
          (l) => getDaysByYear(l.startDate, l.endDate)[yearKey] > 0
        );
        convertedLeavesForUser.push(...userCompLeaves);
        console.log(
          `  ${yearKey}: compensation balance was 0 => converted ${deficit} compensation day(s) to annual`
        );
      } else {
        balFuture.compensation =
          (Number(balFuture.compensation) || 0) - counts.compensation;
      }

      console.log(
        `  ${yearKey} NEW (orig ${JSON.stringify(counts)}): ${JSON.stringify(balFuture)}`
      );
    }

    if (APPLY) {
      for (const compLeave of convertedLeavesForUser) {
        compLeave.leaveType = "annual";
        await compLeave.save();
        console.log(`  -> Converted LeaveRequest ${compLeave._id} to annual`);
      }
      user.balanceBaseYear = BASE_YEAR;
      user.markModified("balancesByYear");
      syncLegacyBalances(user, new Date().getFullYear());
      await user.save();
      console.log("  -> SAVED!");
    }
  }

  if (!APPLY) {
    console.log(
      "\nDry run complete. Re-run with --apply to save these adjustments to MongoDB."
    );
  }

  await mongoose.disconnect();
}

main().catch((err) => {
  console.error("Migration error:", err);
  process.exit(1);
});
