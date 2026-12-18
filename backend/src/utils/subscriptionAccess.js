const MS_PER_DAY = 24 * 60 * 60 * 1000;
const ALERT_WINDOW_DAYS = 15;
const DEFAULT_TRIAL_MONTHS = 3;

function toUtcDayStart(value) {
  if (!value) return null;
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

function diffCalendarDays(targetDate, nowDate = new Date()) {
  const targetDay = toUtcDayStart(targetDate);
  const nowDay = toUtcDayStart(nowDate);
  if (targetDay === null || nowDay === null) return null;
  return Math.round((targetDay - nowDay) / MS_PER_DAY);
}

function addMonthsUtc(dateInput, months = DEFAULT_TRIAL_MONTHS) {
  const d = dateInput instanceof Date ? new Date(dateInput.getTime()) : new Date(dateInput);
  if (Number.isNaN(d.getTime())) return null;
  const targetMonth = d.getUTCMonth() + months;
  const year = d.getUTCFullYear() + Math.floor(targetMonth / 12);
  const month = ((targetMonth % 12) + 12) % 12;
  const day = d.getUTCDate();
  const lastDayOfTargetMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(day, lastDayOfTargetMonth), 0, 0, 0, 0));
}

function formatExpiryAlertMessage(planLabel, daysRemaining, expiresAt) {
  const iso = expiresAt ? new Date(expiresAt).toISOString().slice(0, 10) : '';
  if (daysRemaining === 0) {
    return `Your ${planLabel} expires today (${iso}). Please renew immediately to avoid portal access interruption.`;
  }
  if (daysRemaining === 1) {
    return `Your ${planLabel} expires in 1 day (${iso}). Please renew your membership to avoid portal access interruption.`;
  }
  return `Your ${planLabel} expires in ${daysRemaining} days (${iso}). Please renew your membership before expiry.`;
}

function isWindowActive(startDate, endDate, now) {
  if (!startDate || !endDate) return { validDates: false, active: false, daysRemaining: null, notStarted: false, expired: false };
  const daysSinceStart = diffCalendarDays(now, startDate);
  const daysRemaining = diffCalendarDays(endDate, now);
  const totalSpan = diffCalendarDays(endDate, startDate);
  if (daysSinceStart === null || daysRemaining === null || totalSpan === null || totalSpan < 0) {
    return { validDates: false, active: false, daysRemaining: null, notStarted: false, expired: false };
  }
  if (daysSinceStart < 0) {
    return { validDates: true, active: false, daysRemaining, notStarted: true, expired: false };
  }
  if (daysRemaining < 0) {
    return { validDates: true, active: false, daysRemaining, notStarted: false, expired: true };
  }
  return { validDates: true, active: true, daysRemaining, notStarted: false, expired: false };
}

/**
 * Evaluate whether a warehouse tenant (and its warehouse admin / customer users)
 * can access the portal at `now`.
 * - Requires an active Trial (freeTrialEnabled + trialStartDate + trialEndDate covering `now`)
 *   OR an active Membership (membershipStartDate + membershipEndDate covering `now`).
 * - If neither is configured/active, blocks access with "Plan is expired".
 */
function evaluateWarehouseAccess(warehouse, now = new Date()) {
  if (!warehouse || warehouse.isDeleted) {
    return {
      allowed: false,
      code: 'WAREHOUSE_NOT_FOUND',
      state: 'WAREHOUSE_NOT_FOUND',
      planType: null,
      daysRemaining: null,
      expiresAt: null,
      showExpiryAlert: false,
      alertMessage: null,
      reason: 'Warehouse account no longer exists.',
    };
  }

  if (warehouse.status !== 'ACTIVE') {
    return {
      allowed: false,
      code: 'WAREHOUSE_DISABLED',
      state: 'WAREHOUSE_DISABLED',
      planType: null,
      daysRemaining: null,
      expiresAt: null,
      showExpiryAlert: false,
      alertMessage: null,
      reason: 'Warehouse account is disabled. Please contact support.',
    };
  }

  const membershipCheck = isWindowActive(warehouse.membershipStartDate, warehouse.membershipEndDate, now);
  const trialCheck = warehouse.freeTrialEnabled
    ? isWindowActive(warehouse.trialStartDate, warehouse.trialEndDate, now)
    : { validDates: false, active: false, daysRemaining: null, notStarted: false, expired: false };

  // 1. Active Membership covering current date
  if (membershipCheck.active) {
    const daysRemaining = membershipCheck.daysRemaining;
    const showExpiryAlert = daysRemaining >= 0 && daysRemaining <= ALERT_WINDOW_DAYS;
    return {
      allowed: true,
      code: 'OK',
      state: showExpiryAlert ? 'MEMBERSHIP_EXPIRING_SOON' : 'MEMBERSHIP_ACTIVE',
      planType: 'MEMBERSHIP',
      daysRemaining,
      expiresAt: warehouse.membershipEndDate,
      showExpiryAlert,
      alertMessage: showExpiryAlert
        ? formatExpiryAlertMessage('membership', daysRemaining, warehouse.membershipEndDate)
        : null,
      reason: null,
    };
  }

  // 2. Active Free Trial covering current date
  if (trialCheck.active) {
    const daysRemaining = trialCheck.daysRemaining;
    const showExpiryAlert = daysRemaining >= 0 && daysRemaining <= ALERT_WINDOW_DAYS;
    return {
      allowed: true,
      code: 'OK',
      state: showExpiryAlert ? 'TRIAL_EXPIRING_SOON' : 'TRIAL_ACTIVE',
      planType: 'TRIAL',
      daysRemaining,
      expiresAt: warehouse.trialEndDate,
      showExpiryAlert,
      alertMessage: showExpiryAlert
        ? formatExpiryAlertMessage('free trial', daysRemaining, warehouse.trialEndDate)
        : null,
      reason: null,
    };
  }

  // 3. Neither membership nor trial is currently active -> block access
  if (membershipCheck.expired) {
    return {
      allowed: false,
      code: 'MEMBERSHIP_EXPIRED',
      state: 'MEMBERSHIP_EXPIRED',
      planType: 'MEMBERSHIP',
      daysRemaining: membershipCheck.daysRemaining,
      expiresAt: warehouse.membershipEndDate,
      showExpiryAlert: false,
      alertMessage: null,
      reason: 'Plan is expired',
    };
  }

  if (trialCheck.expired) {
    return {
      allowed: false,
      code: 'TRIAL_EXPIRED',
      state: 'TRIAL_EXPIRED',
      planType: 'TRIAL',
      daysRemaining: trialCheck.daysRemaining,
      expiresAt: warehouse.trialEndDate,
      showExpiryAlert: false,
      alertMessage: null,
      reason: 'Plan is expired',
    };
  }

  if (membershipCheck.notStarted || trialCheck.notStarted) {
    return {
      allowed: false,
      code: membershipCheck.notStarted ? 'MEMBERSHIP_NOT_STARTED' : 'TRIAL_NOT_STARTED',
      state: membershipCheck.notStarted ? 'MEMBERSHIP_NOT_STARTED' : 'TRIAL_NOT_STARTED',
      planType: membershipCheck.notStarted ? 'MEMBERSHIP' : 'TRIAL',
      daysRemaining: null,
      expiresAt: membershipCheck.notStarted ? warehouse.membershipEndDate : warehouse.trialEndDate,
      showExpiryAlert: false,
      alertMessage: null,
      reason: 'Plan is expired',
    };
  }

  // No trial enabled and missing membership start/end dates -> no active plan
  return {
    allowed: false,
    code: 'PLAN_EXPIRED',
    state: 'PLAN_EXPIRED',
    planType: null,
    daysRemaining: null,
    expiresAt: null,
    showExpiryAlert: false,
    alertMessage: null,
    reason: 'Plan is expired',
  };
}

module.exports = {
  ALERT_WINDOW_DAYS,
  DEFAULT_TRIAL_MONTHS,
  addMonthsUtc,
  diffCalendarDays,
  evaluateWarehouseAccess,
};
