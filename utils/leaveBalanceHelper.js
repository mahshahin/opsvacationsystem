const DEFAULT_CASUAL_QUOTA = 7;

/**
 * Extract local calendar year, month (0-based), and day as a UTC timestamp
 * so date arithmetic is completely immune to DST transitions.
 */
const toCalendarUtc = (dateInput) => {
  if (!dateInput) return null;
  if (typeof dateInput === "string") {
    const match = dateInput.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (match) {
      return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    }
  }
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return null;
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
};

/**
 * Split an inclusive date range into days per calendar year.
 * Example: 2026-12-30..2027-01-02 => { "2026": 2, "2027": 2 }
 */
const getDaysByYear = (startDate, endDate) => {
  const startUtc = toCalendarUtc(startDate);
  const endUtc = toCalendarUtc(endDate);
  if (startUtc === null || endUtc === null || endUtc < startUtc) {
    return {};
  }

  const startD = new Date(startUtc);
  const endD = new Date(endUtc);
  const startYear = startD.getUTCFullYear();
  const endYear = endD.getUTCFullYear();
  const MS_PER_DAY = 1000 * 60 * 60 * 24;

  const breakdown = {};
  for (let year = startYear; year <= endYear; year++) {
    const yearStartUtc = Date.UTC(year, 0, 1);
    const yearEndUtc = Date.UTC(year, 11, 31);
    const segStart = Math.max(startUtc, yearStartUtc);
    const segEnd = Math.min(endUtc, yearEndUtc);
    const days = Math.floor((segEnd - segStart) / MS_PER_DAY) + 1;
    if (days > 0) {
      breakdown[String(year)] = days;
    }
  }

  return breakdown;
};

const LEGACY_BASE_YEAR = 2026;

const getBaseYear = (user) => {
  const parsed = Number(user?.balanceBaseYear);
  return Number.isInteger(parsed) && parsed >= 2000 && parsed <= 2100
    ? parsed
    : LEGACY_BASE_YEAR;
};

/**
 * Read-only effective balance for a user in a specific year.
 * - Existing saved entry in balancesByYear[year] always wins.
 * - For year <= balanceBaseYear (2026 for existing users) without an entry,
 *   falls back to legacy leaveBalances so existing 2026 balances are preserved.
 * - For any newer year (> balanceBaseYear) without an entry, returns fresh
 *   annual entitlement automatically (even after Jan 1 arrives!).
 */
const getYearBalance = (user, year) => {
  const targetYear = Number(year) || new Date().getFullYear();
  const baseYear = getBaseYear(user);
  const yearKey = String(targetYear);
  const isAdmin = user?.role === "admin";
  const baseQuota = isAdmin
    ? 0
    : Number.isFinite(Number(user?.annualLeaveQuota))
      ? Number(user.annualLeaveQuota)
      : 21;

  const stored =
    user?.balancesByYear && typeof user.balancesByYear === "object"
      ? user.balancesByYear[yearKey]
      : null;

  if (stored && typeof stored === "object") {
    const quota = isAdmin
      ? 0
      : Number.isFinite(Number(stored.annualLeaveQuota))
        ? Number(stored.annualLeaveQuota)
        : baseQuota;
    return {
      annualLeaveQuota: quota,
      annual: Number(stored.annual ?? quota) || 0,
      casual: Number(stored.casual ?? (isAdmin ? 0 : DEFAULT_CASUAL_QUOTA)) || 0,
      compensation: Number(stored.compensation ?? 0) || 0,
    };
  }

  if (targetYear <= baseYear) {
    return {
      annualLeaveQuota: baseQuota,
      annual: Number(user?.leaveBalances?.annual ?? baseQuota) || 0,
      casual:
        Number(user?.leaveBalances?.casual ?? (isAdmin ? 0 : DEFAULT_CASUAL_QUOTA)) || 0,
      compensation: Number(user?.leaveBalances?.compensation ?? 0) || 0,
    };
  }

  // New year not yet initialized => fresh annual entitlement
  return {
    annualLeaveQuota: baseQuota,
    annual: baseQuota,
    casual: isAdmin ? 0 : DEFAULT_CASUAL_QUOTA,
    compensation: 0,
  };
};

/**
 * Ensure user.balancesByYear[year] exists as a mutable object on a Mongoose doc.
 */
const ensureYearBalance = (user, year) => {
  const yearKey = String(Number(year) || new Date().getFullYear());
  if (!user.balancesByYear || typeof user.balancesByYear !== "object") {
    user.balancesByYear = {};
  }
  if (!user.balancesByYear[yearKey] || typeof user.balancesByYear[yearKey] !== "object") {
    user.balancesByYear[yearKey] = getYearBalance(user, year);
    user.markModified("balancesByYear");
  }
  return user.balancesByYear[yearKey];
};

/**
 * Keep legacy user.leaveBalances & user.annualLeaveQuota synchronized
 * with the current calendar year for backward compatibility.
 */
const syncLegacyBalances = (user, referenceYear = new Date().getFullYear()) => {
  const currentYear = new Date().getFullYear();
  if (Number(referenceYear) !== currentYear) return;

  // Snapshot the previous base year first so historical data is never lost when rolling over
  const prevBaseYear = getBaseYear(user);
  if (prevBaseYear !== currentYear) {
    ensureYearBalance(user, prevBaseYear);
  }

  const currentBal = getYearBalance(user, currentYear);
  user.balanceBaseYear = currentYear;
  user.annualLeaveQuota = currentBal.annualLeaveQuota;
  user.leaveBalances = {
    annual: currentBal.annual,
    casual: currentBal.casual,
    compensation: currentBal.compensation,
  };
  user.markModified("leaveBalances");
};

/**
 * Check if a user has sufficient balance across every year in daysByYear.
 */
const checkSufficientBalance = (user, leaveType, daysByYear) => {
  for (const [yearKey, required] of Object.entries(daysByYear)) {
    if (!required || required <= 0) continue;
    const bal = getYearBalance(user, yearKey);
    const available = Number(bal[leaveType] ?? 0);
    if (available < required) {
      return {
        ok: false,
        year: Number(yearKey),
        available,
        required,
      };
    }
  }
  return { ok: true };
};

/**
 * Apply balance deltas per year.
 * Positive delta deducts balance; negative delta refunds balance.
 */
const applyBalanceDelta = (user, leaveType, deltaByYear) => {
  const currentYear = new Date().getFullYear();
  let touchedCurrentYear = false;

  for (const [yearKey, delta] of Object.entries(deltaByYear)) {
    if (!delta) continue;
    const entry = ensureYearBalance(user, yearKey);
    entry[leaveType] = (Number(entry[leaveType]) || 0) - delta;
    if (Number(yearKey) === currentYear) {
      touchedCurrentYear = true;
    }
  }

  user.markModified("balancesByYear");
  if (touchedCurrentYear) {
    syncLegacyBalances(user, currentYear);
  }
};

/**
 * Compute per-year diff (newDays - oldDays) when editing an approved leave.
 */
const getBalanceDiffByYear = (oldDaysByYear, newDaysByYear) => {
  const years = new Set([
    ...Object.keys(oldDaysByYear || {}),
    ...Object.keys(newDaysByYear || {}),
  ]);
  const diff = {};
  for (const y of years) {
    const d = (newDaysByYear[y] || 0) - (oldDaysByYear[y] || 0);
    if (d !== 0) diff[y] = d;
  }
  return diff;
};

/**
 * Serialize a user document/object with leaveBalances and annualLeaveQuota
 * resolved for the requested year (without mutating the database).
 */
const formatUserForYear = (userDoc, year) => {
  const targetYear = Number(year) || new Date().getFullYear();
  const obj = typeof userDoc.toObject === "function" ? userDoc.toObject() : { ...userDoc };
  const bal = getYearBalance(obj, targetYear);
  obj.selectedYear = targetYear;
  obj.annualLeaveQuota = bal.annualLeaveQuota;
  obj.leaveBalances = {
    annual: bal.annual,
    casual: bal.casual,
    compensation: bal.compensation,
  };
  return obj;
};

module.exports = {
  DEFAULT_CASUAL_QUOTA,
  toCalendarUtc,
  getDaysByYear,
  getYearBalance,
  ensureYearBalance,
  syncLegacyBalances,
  checkSufficientBalance,
  applyBalanceDelta,
  getBalanceDiffByYear,
  formatUserForYear,
};
