import React, { useMemo } from "react";
import { Calendar } from "lucide-react";

export const DATE_PERIOD_OPTIONS = [
  { key: "ALL", label: "All Time" },
  { key: "TODAY", label: "Today" },
  { key: "WEEKLY", label: "Weekly" },
  { key: "MONTHLY", label: "Monthly" },
  { key: "QUARTERLY", label: "Quarterly" },
  { key: "HALF_YEARLY", label: "Half-Yearly" },
  { key: "YEARLY", label: "Yearly" },
];

export function parseLocalDate(rawDate) {
  if (!rawDate) return null;
  const str = String(rawDate).trim();
  if (!str) return null;

  const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str);
  if (dateOnlyMatch) {
    const [, y, m, d] = dateOnlyMatch;
    return new Date(Number(y), Number(m) - 1, Number(d), 12, 0, 0, 0);
  }

  const dt = new Date(str);
  if (Number.isNaN(dt.getTime())) return null;
  return dt;
}

function formatShortDate(dt) {
  return dt.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function getPeriodRangeLabel(period, selectedYear) {
  if (!period || period === "ALL") return null;

  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  const d = now.getDate();

  switch (period) {
    case "TODAY": {
      const today = new Date(y, m, d);
      return formatShortDate(today);
    }
    case "WEEKLY": {
      const startOfToday = new Date(y, m, d);
      const dayOfWeek = startOfToday.getDay();
      const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
      const startOfWeek = new Date(startOfToday);
      startOfWeek.setDate(startOfToday.getDate() + diffToMonday);
      const endOfWeek = new Date(startOfWeek);
      endOfWeek.setDate(startOfWeek.getDate() + 6);
      return `${formatShortDate(startOfWeek)} – ${formatShortDate(endOfWeek)}`;
    }
    case "MONTHLY": {
      const start = new Date(y, m, 1);
      const end = new Date(y, m + 1, 0);
      return `${formatShortDate(start)} – ${formatShortDate(end)}`;
    }
    case "QUARTERLY": {
      const qStartMonth = Math.floor(m / 3) * 3;
      const start = new Date(y, qStartMonth, 1);
      const end = new Date(y, qStartMonth + 3, 0);
      return `${formatShortDate(start)} – ${formatShortDate(end)}`;
    }
    case "HALF_YEARLY": {
      const hStartMonth = m < 6 ? 0 : 6;
      const start = new Date(y, hStartMonth, 1);
      const end = new Date(y, hStartMonth + 6, 0);
      return `${formatShortDate(start)} – ${formatShortDate(end)}`;
    }
    case "YEARLY": {
      const yr = Number(selectedYear || y);
      const start = new Date(yr, 0, 1);
      const end = new Date(yr, 11, 31);
      return `${formatShortDate(start)} – ${formatShortDate(end)}`;
    }
    default:
      return null;
  }
}

export function matchesDatePeriod(rawDate, period, selectedYear) {
  if (!period || period === "ALL") return true;
  const dt = parseLocalDate(rawDate);
  if (!dt) return false;

  const now = new Date();
  const itemYear = dt.getFullYear();
  const itemMonth = dt.getMonth();
  const itemDay = dt.getDate();

  const todayYear = now.getFullYear();
  const todayMonth = now.getMonth();
  const todayDay = now.getDate();

  switch (period) {
    case "TODAY":
      return (
        itemYear === todayYear &&
        itemMonth === todayMonth &&
        itemDay === todayDay
      );

    case "WEEKLY": {
      const startOfToday = new Date(todayYear, todayMonth, todayDay);
      const dayOfWeek = startOfToday.getDay();
      const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
      const startOfWeek = new Date(startOfToday);
      startOfWeek.setDate(startOfToday.getDate() + diffToMonday);
      startOfWeek.setHours(0, 0, 0, 0);

      const endOfWeek = new Date(startOfWeek);
      endOfWeek.setDate(startOfWeek.getDate() + 6);
      endOfWeek.setHours(23, 59, 59, 999);

      return dt >= startOfWeek && dt <= endOfWeek;
    }

    case "MONTHLY":
      return itemYear === todayYear && itemMonth === todayMonth;

    case "QUARTERLY": {
      const currentQuarter = Math.floor(todayMonth / 3);
      const itemQuarter = Math.floor(itemMonth / 3);
      return itemYear === todayYear && itemQuarter === currentQuarter;
    }

    case "HALF_YEARLY": {
      const currentHalf = todayMonth < 6 ? 0 : 1;
      const itemHalf = itemMonth < 6 ? 0 : 1;
      return itemYear === todayYear && itemHalf === currentHalf;
    }

    case "YEARLY":
      return itemYear === Number(selectedYear || todayYear);

    default:
      return true;
  }
}

export default function DatePeriodFilterBar({
  selectedPeriod,
  selectedYear,
  onPeriodChange,
  onYearChange,
  counts = null,
}) {
  const years = useMemo(() => {
    const current = new Date().getFullYear();
    return Array.from({ length: 6 }, (_, i) => current - i);
  }, []);

  const rangeLabel = useMemo(
    () => getPeriodRangeLabel(selectedPeriod, selectedYear),
    [selectedPeriod, selectedYear]
  );

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-1.5">
        {DATE_PERIOD_OPTIONS.map((opt) => {
          const isActive = selectedPeriod === opt.key;
          const count = counts && typeof counts[opt.key] === "number" ? counts[opt.key] : null;
          const baseTitle =
            opt.key === "YEARLY" && isActive
              ? `${opt.label} (${selectedYear})`
              : opt.label;
          const displayLabel = count !== null ? `${baseTitle} (${count})` : baseTitle;

          return (
            <button
              key={opt.key}
              type="button"
              onClick={() => onPeriodChange(opt.key)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all ${
                isActive
                  ? "bg-[#1d4ed8] text-white border-[#1d4ed8] shadow-sm"
                  : "bg-white text-slate-700 border-blue-200 hover:bg-blue-50 hover:border-blue-300"
              }`}
            >
              {opt.key === "YEARLY" && <Calendar className="w-3.5 h-3.5" />}
              <span>{displayLabel}</span>
            </button>
          );
        })}

        {selectedPeriod === "YEARLY" && (
          <select
            value={selectedYear}
            onChange={(e) => onYearChange(Number(e.target.value))}
            aria-label="Select Year"
            className="h-8 px-2.5 rounded-full border border-[#1d4ed8] bg-blue-50 text-xs font-bold text-[#08205c] focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        )}
      </div>

      {rangeLabel && (
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-blue-50 text-blue-800 border border-blue-200 text-[11px] font-mono font-medium">
          <Calendar className="w-3 h-3 text-blue-600" />
          <span>Active Date Range: {rangeLabel}</span>
        </div>
      )}
    </div>
  );
}