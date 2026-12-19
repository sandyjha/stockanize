import React, { useState, useMemo, useEffect } from "react";
import "./reports-motion.css";
import { AnimatedText, ReportSkeleton } from "./ReportsMotion";
import { useQuery } from "@tanstack/react-query";
import API, { downloadAuthenticatedFile } from "@/lib/api";
import PageHeader from "@/components/PageHeader";
import DatePeriodFilterBar, {
  DATE_PERIOD_OPTIONS,
  getPeriodRangeLabel,
  matchesDatePeriod,
  parseLocalDate,
} from "@/components/DatePeriodFilterBar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import {
  FileSpreadsheet, FileText, Download, RotateCcw, Package, Truck, Users,
  Calendar, Layers, Info, CheckCircle2, AlertTriangle, Receipt, ArrowLeft, ChevronRight,
} from "lucide-react";
import { toast } from "sonner";

/* ============================ helpers ============================ */

const fmt = (n) => Number(n || 0).toLocaleString("en-IN");
const fmtMoney = (n) => `₹ ${Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const pct = (part, whole) => (whole > 0 ? Math.min(100, Math.round((part / whole) * 100)) : 0);
const isApproved = (s) => s === "APPROVED" || s === "DISPATCHED" || s === "COMPLETED";
const isDispatched = (s) => s === "DISPATCHED" || s === "COMPLETED";
const isCancelled = (s) => s === "CANCELLED" || s === "REJECTED";
const sum = (arr, f) => arr.reduce((s, r) => s + f(r), 0);
const uniq = (arr, f) => new Set(arr.map(f));

function formatDate(val) {
  if (!val) return "—";
  const d = parseLocalDate(val) || new Date(val);
  if (Number.isNaN(d.getTime())) return String(val);
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

function escapeCsvCell(value) {
  const str = String(value ?? "");
  return str.includes(",") || str.includes('"') || str.includes("\n") ? `"${str.replace(/"/g, '""')}"` : str;
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#039;");
}


function downloadCsvRows(filename, allRows) {
  const lines = allRows.map((r) => r.map(escapeCsvCell).join(","));
  const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

const visibleGroups = (groups) => groups.map((g) => ({ ...g, cols: g.cols.filter((c) => !c.csvOnly) }));

const commonUnit = (rows) => {
  const units = new Set(rows.map((r) => r.unit).filter(Boolean));
  return units.size === 1 ? Array.from(units)[0] : "";
};
const totalText = (c, rows) => {
  if (!c.total) return "";
  const v = c.total(rows);
  if (typeof v === "string") return v;
  if (c.money) return fmtMoney(v);
  return c.align === "right" ? `${fmt(v)} ${commonUnit(rows)}`.trim() : fmt(v);
};

const stageDefs = (t) => [
  { title: "Requested", color: "#b45309", bar: "#f59e0b", count: t.requestCount, qty: t.requestQuantity, note: `${fmt(t.pendingApprovalQty)} pending` },
  { title: "Approved", color: "#0369a1", bar: "#0ea5e9", count: t.approvedCount, qty: t.approvedQuantity, note: `${fmt(t.approvedAwaitingDispatchQty)} awaiting dispatch` },
  { title: "Dispatched", color: "#4338ca", bar: "#6366f1", count: t.dispatchCount, qty: t.dispatchQuantity, note: "" },
  { title: "Cancelled / rejected", color: "#be123c", bar: "#f43f5e", count: t.cancelledCount, qty: t.cancelledQuantity, note: "not deducted" },
];

const baseStatDefs = (t, reportType, isClientDetail = false) => {
  if (reportType === "PAYMENT") {
    return [
      {
        label: isClientDetail ? "Invoices for client" : "Clients in view",
        value: fmt(isClientDetail ? t.invoiceCount : t.clientCount),
        sub: `${fmt(t.paidCount)} paid · ${fmt(t.unpaidCount)} unpaid`,
      },
      {
        label: "Paid vs Unpaid",
        value: fmtMoney(t.paidAmount),
        sub: `Unpaid / Due: ${fmtMoney(t.unpaidAmount)}`,
      },
      {
        label: "Charges & GST",
        value: fmtMoney(t.chargesTotal + t.gstTotal),
        sub: `Charges ${fmtMoney(t.chargesTotal)} · GST ${fmtMoney(t.gstTotal)}`,
      },
      {
        label: "Total collection (Grand)",
        value: fmtMoney(t.grandTotal),
        sub: `Net pre-tax: ${fmtMoney(t.netTotal)}`,
      },
    ];
  }
  return [
    { label: reportType === "STOCK" ? "Stocks / batches" : "Stocks involved", value: `${fmt(t.stockCount)} / ${fmt(t.stockBatchCount)}` },
    { label: "Received quantity", value: fmt(t.receiveQuantity) },
    { label: "Currently available", value: fmt(t.currentAvailable), sub: `${fmt(t.freeUnallocatedStock)} free to allocate` },
    {
      label: "Needs action",
      value: fmt(t.pendingApprovalCount + t.approvedAwaitingDispatchCount),
      sub: `${fmt(t.pendingApprovalCount)} to approve, ${fmt(t.approvedAwaitingDispatchCount)} to dispatch`,
    },
  ];
};

const csvSummary = (t, reportType, isClientDetail = false) => {
  if (reportType === "PAYMENT") {
    return [
      [isClientDetail ? "CLIENT PAYMENT DETAIL SUMMARY" : "CLIENT PAYMENT SUMMARY"],
      [isClientDetail ? "Invoices" : "Clients", isClientDetail ? t.invoiceCount : t.clientCount, "Paid", t.paidCount, "Unpaid", t.unpaidCount],
      ["Paid amount", t.paidAmount, "Unpaid / due amount", t.unpaidAmount],
      ["Storage subtotal", t.storageTotal, "Charges amount", t.chargesTotal, "Net total (pre-tax)", t.netTotal],
      ["GST amount", t.gstTotal, "Grand total collection", t.grandTotal],
    ];
  }
  return [
    ["SUMMARY"],
    [reportType === "STOCK" ? "Stocks" : "Stocks involved", t.stockCount, "Batches", t.stockBatchCount],
    ["Received quantity", t.receiveQuantity],
    ["Currently available", t.currentAvailable, "Free to allocate", t.freeUnallocatedStock],
    [],
    ["Stage", "Requests", "Quantity", "% of received"],
    ...stageDefs(t).map((x) => [x.title, x.count, x.qty, `${pct(x.qty, t.receiveQuantity)}%`]),
    ["Pending approval", t.pendingApprovalCount, t.pendingApprovalQty],
    ["Approved, awaiting dispatch", t.approvedAwaitingDispatchCount, t.approvedAwaitingDispatchQty],
  ];
};

const PDF_STATUS = {
  PENDING: ["#fffbeb", "#92400e", "#fde68a"],
  APPROVED: ["#f0f9ff", "#075985", "#bae6fd"],
  DISPATCHED: ["#eef2ff", "#3730a3", "#c7d2fe"],
  COMPLETED: ["#ecfdf5", "#065f46", "#a7f3d0"],
  PAID: ["#ecfdf5", "#065f46", "#a7f3d0"],
  PARTIAL: ["#eff6ff", "#1d4ed8", "#bfdbfe"],
  UNPAID: ["#fffbeb", "#92400e", "#fde68a"],
  REJECTED: ["#fff1f2", "#9f1239", "#fecdd3"],
  CANCELLED: ["#fff1f2", "#9f1239", "#fecdd3"],
};

function openStructuredPdfWindow({ title, subtitle, clientName, periodText, warehouseName, tally: t, reportType, groups, rows, isClientDetail = false }) {
  const w = window.open("", "_blank", "width=1180,height=820");
  if (!w) {
    toast.error("Please allow pop-ups to generate the PDF report");
    return;
  }
  const generatedOn = new Date().toLocaleString("en-IN", {
    day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
  });
  const esc = escapeHtml;
  const gb = (gi, ci) => (gi && ci === 0 ? " gb" : "");

  const statsHtml = baseStatDefs(t, reportType, isClientDetail)
    .map((x) => `<div class="stat"><div class="sl">${esc(x.label)}</div><div class="sv">${esc(x.value)}</div>${x.sub ? `<div class="ss">${esc(x.sub)}</div>` : ""}</div>`)
    .join("");

  const stagesHtml =
    reportType === "PAYMENT"
      ? ""
      : `<div class="stages">${stageDefs(t)
          .map(
            (x) => `<div class="stage"><div class="st"><i style="background:${x.bar}"></i>${esc(x.title)}</div>
<div class="sg"><div><div class="sl">Requests</div><div class="sn" style="color:${x.color}">${fmt(x.count)}</div></div>
<div><div class="sl">Quantity</div><div class="sn">${fmt(x.qty)}</div></div></div>
<div class="bar"><b style="width:${pct(x.qty, t.receiveQuantity)}%;background:${x.bar}"></b></div>
<div class="sf"><span>${pct(x.qty, t.receiveQuantity)}% of received</span><span>${esc(x.note)}</span></div></div>`
          )
          .join("")}</div>`;

  const groupHead = groups
    .map((g, gi) => `<th colspan="${g.cols.length}" class="gh${gi ? " gb" : ""}"${g.pdfColor ? ` style="color:${g.pdfColor}"` : ""}>${esc(g.label)}</th>`)
    .join("");
  const subHead = groups
    .flatMap((g, gi) => g.cols.map((c, ci) => `<th class="${c.align || ""}${gb(gi, ci)}">${esc(c.h)}</th>`))
    .join("");

  const body = rows
    .map(
      (r) =>
        `<tr>${groups
          .flatMap((g, gi) =>
            g.cols.map((c, ci) => {
              const rawVal = c.pdfText ? c.pdfText(r) : c.text(r);
              const val = String(rawVal ?? "");
              let inner = c.html ? val : esc(val);
              if (c.badge) {
                const statusKey = (r.status || val).toUpperCase();
                const [bg, fg, bd] = PDF_STATUS[statusKey] || ["#f8fafc", "#334155", "#e2e8f0"];
                inner = `<span class="badge" style="background:${bg};color:${fg};border-color:${bd}">${inner}</span>`;
              }
              const color = g.pdfColor && !c.badge ? ` style="color:${g.pdfColor}"` : "";
              return `<td class="${c.align || ""}${gb(gi, ci)}"${color}>${inner}</td>`;
            })
          )
          .join("")}</tr>`
    )
    .join("");

  const foot = `<tr class="tot">${groups
    .flatMap((g, gi) =>
      g.cols.map((c, ci) => {
        const isLabel = gi === 0 && ci === 0;
        const v = isLabel ? `Total (${rows.length})` : totalText(c, rows);
        const color = g.pdfColor && !isLabel ? ` style="color:${g.pdfColor}"` : "";
        return `<td class="${c.align || ""}${gb(gi, ci)}"${color}>${esc(v)}</td>`;
      })
    )
    .join("")}</tr>`;

  const html = `<!DOCTYPE html><html><head><meta charset="utf-8" />
<title>${esc(title)} - ${esc(clientName)}</title>
<style>
@page{size:A4 landscape;margin:10mm}*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;color:#0f172a;margin:0;font-size:9px}
.header{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #0f172a;padding-bottom:8px;margin-bottom:10px}
.brand{font-size:15px;font-weight:800;color:#002661}.brand-sub{font-size:8.5px;color:#475569;margin-top:2px}
.report-title{font-size:14px;font-weight:800;text-align:right}.report-meta{font-size:8.5px;color:#475569;text-align:right;margin-top:3px;line-height:1.4}
.stats{display:grid;grid-template-columns:repeat(4,1fr);border:1px solid #e4e4e7;border-radius:8px;margin-bottom:8px}
.stat{padding:7px 10px;border-left:1px solid #f4f4f5}.stat:first-child{border-left:0}
.sl{font-size:8px;color:#71717a}.sv{font-size:15px;font-weight:800;font-family:ui-monospace,Menlo,Consolas,monospace;margin-top:1px}.ss{font-size:8px;color:#71717a;margin-top:1px}
.stages{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:10px}
.stage{border:1px solid #e4e4e7;border-radius:8px;padding:8px 10px}
.st{font-size:9.5px;font-weight:700;display:flex;align-items:center;gap:5px}.st i{width:7px;height:7px;border-radius:50%;display:inline-block}
.sg{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:6px 0}
.sn{font-size:18px;font-weight:800;font-family:ui-monospace,Menlo,Consolas,monospace}
.bar{height:5px;background:#f4f4f5;border-radius:3px;overflow:hidden}.bar b{display:block;height:100%}
.sf{display:flex;justify-content:space-between;font-size:8px;color:#71717a;margin-top:4px}
table{width:100%;border-collapse:collapse}
thead{display:table-header-group}tr{page-break-inside:avoid}
th{background:#f4f4f5;color:#52525b;font-size:8px;font-weight:700;padding:5px;text-align:left;border:1px solid #d4d4d8;white-space:nowrap}
th.gh{text-align:center;font-size:9px;color:#27272a;background:#e4e4e7}
td{border:1px solid #e4e4e7;padding:4px 5px;font-size:8.5px;vertical-align:top}
tbody tr:nth-child(even) td{background:#fafafa}
.right{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}.center{text-align:center}
.gb{border-left:2px solid #a1a1aa}
tfoot{display:table-row-group}.tot td{background:#f4f4f5!important;font-weight:800;border-top:2px solid #52525b}
.badge{display:inline-block;border:1px solid;border-radius:9px;padding:1px 6px;font-weight:700;font-size:8px}
.mini-tbl{width:100%;border-collapse:collapse;margin:0}
.mini-tbl td{border:0;border-bottom:1px solid #e4e4e7;padding:2px 3px;font-size:8px;background:transparent!important}
.mini-tbl tr:last-child td{border-bottom:0}
.footer{margin-top:10px;padding-top:6px;border-top:1px solid #d4d4d8;display:flex;justify-content:space-between;font-size:8px;color:#71717a}
</style></head><body>
<div class="header"><div>
<div class="brand">Stockanize — ${esc(warehouseName || "Warehouse Operations")}</div>
<div class="brand-sub">${esc(subtitle)}</div></div>
<div><div class="report-title">${esc(title)}</div>
<div class="report-meta">Client: <strong>${esc(clientName)}</strong> | Period: <strong>${esc(periodText)}</strong><br/>
Generated: ${esc(generatedOn)} | Total Records: ${rows.length}</div></div></div>
<div class="stats">${statsHtml}</div>
${stagesHtml}
<table><thead><tr>${groupHead}</tr><tr>${subHead}</tr></thead><tbody>${body}</tbody><tfoot>${foot}</tfoot></table>
<div class="footer"><span>System-Generated Warehouse Audit & Billing Summary</span><span>Authorized Warehouse Copy</span></div>
<script>window.onload=function(){setTimeout(function(){window.print();},250);};</script>
</body></html>`;

  w.document.open();
  w.document.write(html);
  w.document.close();
}

/* ====================== metrics cards ====================== */

const TONES = {
  amber: { bar: "bg-amber-500", text: "text-amber-700", dot: "bg-amber-500" },
  sky: { bar: "bg-sky-500", text: "text-sky-700", dot: "bg-sky-500" },
  indigo: { bar: "bg-indigo-500", text: "text-indigo-700", dot: "bg-indigo-500" },
  rose: { bar: "bg-rose-500", text: "text-rose-700", dot: "bg-rose-500" },
};

function StageCard({ title, tone, count, qty, received, note }) {
  const t = TONES[tone];
  return (
    <div className="bg-white border border-blue-100 rounded-xl shadow-sm overflow-hidden flex flex-col">
      <div className="flex items-center gap-2 px-4 pt-3.5">
        <span className={`w-2 h-2 rounded-full ${t.dot}`} />
        <span className="text-xs font-semibold text-slate-800">{title}</span>
      </div>
      <div className="grid grid-cols-2 divide-x divide-blue-50 py-3">
        <div className="px-4">
          <div className="text-[11px] text-slate-500">Requests</div>
          <div className={`text-2xl font-bold font-mono tabular-nums ${t.text}`}>{fmt(count)}</div>
        </div>
        <div className="px-4">
          <div className="text-[11px] text-slate-500">Quantity</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#08205c]">{fmt(qty)}</div>
        </div>
      </div>
      <div className="mt-auto px-4 pb-3.5 space-y-1.5">
        <div className="h-1.5 rounded-full bg-blue-50 overflow-hidden">
          <div className={`h-full ${t.bar}`} style={{ width: `${pct(qty, received)}%` }} />
        </div>
        <div className="flex justify-between text-[11px] text-slate-500">
          <span>{pct(qty, received)}% of received</span>
          {note && <span className="font-medium text-slate-600">{note}</span>}
        </div>
      </div>
    </div>
  );
}

function BaseStat({ label, value, sub }) {
  return (
    <div className="px-4 py-3">
      <div className="text-[11px] text-slate-500">{label}</div>
      <div className="text-xl font-bold font-mono tabular-nums text-[#08205c]">{value}</div>
      {sub && <div className="text-[11px] text-slate-500 mt-0.5">{sub}</div>}
    </div>
  );
}

function MetricsSection({ tally: t, reportType, isClientDetail = false, onOpenTally }) {
  const received = t.receiveQuantity;
  return (
    <section className="space-y-3" aria-label="Summary">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-[#08205c]">Summary</h2>
        {reportType !== "PAYMENT" && (
          <button type="button" onClick={onOpenTally} className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:underline">
            <Info className="w-3.5 h-3.5" />
            <span>How figures tally</span>
          </button>
        )}
      </div>

      <div className="bg-white border border-blue-100 rounded-xl shadow-sm grid grid-cols-2 sm:grid-cols-4 divide-x divide-blue-50">
        {baseStatDefs(t, reportType, isClientDetail).map((s) => (
          <BaseStat key={s.label} label={s.label} value={s.value} sub={s.sub} />
        ))}
      </div>

      {reportType !== "PAYMENT" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
          <StageCard title="Requested" tone="amber" received={received} count={t.requestCount} qty={t.requestQuantity} note={`${fmt(t.pendingApprovalQty)} pending`} />
          <StageCard title="Approved" tone="sky" received={received} count={t.approvedCount} qty={t.approvedQuantity} note={`${fmt(t.approvedAwaitingDispatchQty)} awaiting dispatch`} />
          <StageCard title="Dispatched" tone="indigo" received={received} count={t.dispatchCount} qty={t.dispatchQuantity} />
          <StageCard title="Cancelled / rejected" tone="rose" received={received} count={t.cancelledCount} qty={t.cancelledQuantity} note="not deducted" />
        </div>
      )}
    </section>
  );
}

/* ================= grouped-column tables ================= */

const BORDER = "border-l border-blue-100";
const TH = "px-3 py-2.5 text-[11px] font-semibold text-slate-500 whitespace-nowrap";
const ALIGN = { right: "text-right", center: "text-center" };
const STICKY_TH = "sticky right-0 z-10 bg-blue-50/60 border-l border-blue-100";
const STICKY_TD = "sticky right-0 z-10 bg-white group-hover:bg-blue-50/50 border-l border-blue-100";
const STICKY_TOT = "sticky right-0 z-10 bg-blue-50 border-l border-blue-100";

function Qty({ value, unit, className = "" }) {
  return (
    <span className={`font-mono tabular-nums ${className}`}>
      {fmt(value)} <span className="text-[10px] text-slate-400 font-normal">{unit}</span>
    </span>
  );
}

function GroupedTable({ groups: allGroups, rows, totalRows, getKey }) {
  const groups = visibleGroups(allGroups);
  const paged = rows.length !== totalRows.length;

  const totalRow = (label, data, cls) => (
    <tr className={cls}>
      {groups.flatMap((g, gi) =>
        g.cols.map((c, ci) => {
          const isLabel = gi === 0 && ci === 0;
          return (
            <td
              key={`${g.label}-${c.h}-${ci}`}
              className={`px-3 py-2.5 whitespace-nowrap font-bold ${ALIGN[c.align] || ""} ${gi && ci === 0 ? BORDER : ""} ${
                c.sticky ? STICKY_TOT : ""
              } ${isLabel ? "text-[#08205c]" : g.tone || "text-[#08205c]"}`}
            >
              {isLabel ? label : <span className="font-mono tabular-nums">{totalText(c, data)}</span>}
            </td>
          );
        })
      )}
    </tr>
  );

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs">
        <thead className="bg-blue-50/60 border-b border-blue-100">
          <tr className="border-b border-blue-100">
            {groups.map((g, gi) => (
              <th key={g.label} colSpan={g.cols.length} className={`px-3 py-2 text-center text-xs font-bold ${gi ? BORDER : ""} ${g.tone || "text-slate-800"}`}>
                {g.label}
              </th>
            ))}
          </tr>
          <tr>
            {groups.flatMap((g, gi) =>
              g.cols.map((c, ci) => (
                <th
                  key={`${g.label}-${c.h}-${ci}`}
                  className={`${TH} ${ALIGN[c.align] || ""} ${gi && ci === 0 ? BORDER : ""} ${c.sticky ? STICKY_TH : ""}`}
                >
                  {c.h}
                </th>
              ))
            )}
          </tr>
        </thead>
        <tbody className="divide-y divide-blue-50">
          {rows.map((r) => (
            <tr key={getKey(r)} className="group hover:bg-blue-50/40">
              {groups.flatMap((g, gi) =>
                g.cols.map((c, ci) => (
                  <td
                    key={`${g.label}-${c.h}-${ci}`}
                    className={`px-3 py-3 whitespace-nowrap ${ALIGN[c.align] || ""} ${gi && ci === 0 ? BORDER : ""} ${c.sticky ? STICKY_TD : ""}`}
                  >
                    {c.cell(r)}
                  </td>
                ))
              )}
            </tr>
          ))}
        </tbody>
        <tfoot className="border-t-2 border-blue-200">
          {paged && totalRow(`Page total (${rows.length})`, rows, "bg-blue-50/60 border-b border-blue-100")}
          {totalRow(paged ? `Grand total (${totalRows.length})` : `Total (${totalRows.length})`, totalRows, "bg-blue-50")}
        </tfoot>
      </table>
    </div>
  );
}

const pageList = (page, count) => {
  if (count <= 7) return Array.from({ length: count }, (_, i) => i + 1);
  const nums = Array.from(new Set([1, count, page - 1, page, page + 1]))
    .filter((n) => n >= 1 && n <= count)
    .sort((a, b) => a - b);
  const out = [];
  nums.forEach((n, i) => {
    if (i && n - nums[i - 1] > 1) out.push("…");
    out.push(n);
  });
  return out;
};

function Pagination({ page, pageCount, total, pageSize, onPage, onPageSize }) {
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-blue-100 bg-blue-50/50 text-xs text-slate-600">
      <div className="flex flex-wrap items-center gap-4">
        <span>
          Showing <strong className="text-[#08205c]">{from}–{to}</strong> of <strong className="text-[#08205c]">{total}</strong>
        </span>
        <div className="flex items-center gap-2">
          <span>Rows per page</span>
          <Select value={String(pageSize)} onValueChange={(v) => onPageSize(Number(v))}>
            <SelectTrigger className="h-8 w-[76px] text-xs bg-white"><SelectValue /></SelectTrigger>
            <SelectContent className="bg-white">
              {[10, 25, 50, 100].map((n) => (
                <SelectItem key={n} value={String(n)}>{n}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="flex items-center gap-1">
        <Button type="button" variant="outline" size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)} className="h-8 px-3 text-xs">
          Previous
        </Button>
        {pageList(page, pageCount).map((p, i) =>
          p === "…" ? (
            <span key={`gap-${i}`} className="px-1.5 text-slate-400">…</span>
          ) : (
            <button
              key={p}
              type="button"
              onClick={() => onPage(p)}
              aria-current={p === page ? "page" : undefined}
              className={`h-8 min-w-8 px-2 rounded-md border text-xs font-semibold ${
                p === page ? "bg-[#1d4ed8] text-white border-[#1d4ed8]" : "bg-white border-blue-100 text-slate-700 hover:bg-blue-50"
              }`}
            >
              {p}
            </button>
          )
        )}
        <Button type="button" variant="outline" size="sm" disabled={page >= pageCount} onClick={() => onPage(page + 1)} className="h-8 px-3 text-xs">
          Next
        </Button>
      </div>
    </div>
  );
}

const countCol = (h, key, tone) => ({
  h, align: "center",
  cell: (r) => <span className={`font-mono font-bold ${tone}`}>{r[key]}</span>,
  text: (r) => String(r[key]),
  csv: (r) => r[key],
  total: (rows) => sum(rows, (r) => r[key]),
});
const qtyCol = (h, key, tone) => ({
  h, align: "right",
  cell: (r) => <Qty value={r[key]} unit={r.unit} className={tone} />,
  text: (r) => `${fmt(r[key])} ${r.unit}`,
  csv: (r) => r[key],
  total: (rows) => sum(rows, (r) => r[key]),
});
const moneyCol = (h, key, tone = "text-[#08205c] font-semibold") => ({
  h, align: "right", money: true,
  cell: (r) => <span className={`font-mono tabular-nums ${tone}`}>{fmtMoney(r[key])}</span>,
  text: (r) => fmtMoney(r[key]),
  csv: (r) => Number(r[key] || 0).toFixed(2),
  total: (rows) => sum(rows, (r) => Number(r[key] || 0)),
});
const textCol = (h, get, cls, align) => ({ h, align, cell: (r) => <span className={cls}>{get(r)}</span>, text: get });
const dateCol = (h, key, cls) => textCol(h, (r) => formatDate(r[key]), cls);
const unitCol = { h: "Unit", csvOnly: true, cell: () => null, text: (r) => r.unit, total: commonUnit };

const STATUS_STYLES = {
  PENDING: "bg-amber-50 text-amber-800 border-amber-200",
  APPROVED: "bg-sky-50 text-sky-800 border-sky-200",
  DISPATCHED: "bg-indigo-50 text-indigo-800 border-indigo-200",
  COMPLETED: "bg-emerald-50 text-emerald-800 border-emerald-200",
  PAID: "bg-emerald-50 text-emerald-800 border-emerald-200",
  PARTIAL: "bg-blue-50 text-blue-800 border-blue-200",
  UNPAID: "bg-amber-50 text-amber-800 border-amber-200",
  REJECTED: "bg-rose-50 text-rose-800 border-rose-200",
  CANCELLED: "bg-rose-50 text-rose-800 border-rose-200",
};

const stockGroups = (onView) => [
  {
    label: "Stock",
    cols: [
      {
        h: "Stock ID",
        cell: (r) => (
          <button type="button" onClick={() => onView(r)} className="font-mono font-bold text-blue-600 hover:underline" title="View dispatches for this stock">
            {r.stockBusinessId}
          </button>
        ),
        text: (r) => r.stockBusinessId,
      },
      textCol("Batch", (r) => r.batchNumber, "font-mono text-slate-700"),
      textCol("Client", (r) => r.customerName, "font-medium text-[#08205c]"),
      {
        h: "Product",
        cell: (r) => (
          <>
            <div className="font-semibold text-[#08205c]">{r.productName}</div>
            <div className="text-[11px] text-slate-500">{r.companyName}</div>
            {r.approvalStatus === "REJECTED" && r.rejectionReason && (
              <div className="text-[10px] text-rose-700 mt-0.5 max-w-[220px] whitespace-normal break-words">
                Rejected: {r.rejectionReason}
              </div>
            )}
          </>
        ),
        text: (r) => `${r.productName} (${r.companyName})`,
      },
      unitCol,
    ],
  },
  { label: "Received", cols: [qtyCol("Qty", "totalReceivedQty", "text-[#08205c] font-semibold")] },
  { label: "Requested", tone: "text-amber-700", pdfColor: "#b45309", cols: [countCol("Count", "requestCount", "text-amber-700"), qtyCol("Qty", "totalRequestedQty", "text-amber-700")] },
  { label: "Approved", tone: "text-sky-700", pdfColor: "#0369a1", cols: [countCol("Count", "approvedCount", "text-sky-700"), qtyCol("Qty", "approvedQty", "text-sky-700")] },
  { label: "Dispatched", tone: "text-indigo-700", pdfColor: "#4338ca", cols: [countCol("Count", "dispatchCount", "text-indigo-700"), qtyCol("Qty", "dispatchedQty", "text-indigo-700")] },
  { label: "Cancelled", tone: "text-rose-700", pdfColor: "#be123c", cols: [countCol("Count", "cancelledCount", "text-rose-700"), qtyCol("Qty", "cancelledQty", "text-rose-700")] },
  { label: "Balance", tone: "text-emerald-700", pdfColor: "#047857", cols: [qtyCol("Available", "availableQty", "text-emerald-700 font-bold")] },
  {
    label: "Closing",
    cols: [
      dateCol("Created", "createdDate", "font-mono text-slate-600"),
      dateCol("Final dispatch", "finalDispatchDate", "font-mono text-slate-700"),
      textCol("Invoice", (r) => r.billingInvoices, "font-mono text-[11px] text-emerald-700 font-semibold"),
    ],
  },
];

const dispatchGroups = (countByStock) => [
  {
    label: "Dispatch",
    cols: [
      textCol("Dispatch ID", (r) => r.dispatchBusinessId, "font-mono font-bold text-[#08205c]"),
      textCol("Dispatch inv.", (r) => r.dispatchInvoiceNumber, "font-mono font-semibold text-indigo-700"),
      textCol("Billing inv.", (r) => r.billingInvoiceNumber, "font-mono font-semibold text-emerald-700"),
    ],
  },
  {
    label: "Stock and client",
    cols: [
      textCol("Stock ID", (r) => r.stockBusinessId, "font-mono font-semibold text-blue-600"),
      {
        h: "Requests on stock", align: "center",
        cell: (r) => <span className="font-mono font-bold text-slate-800">{countByStock.get(r.stockBusinessId) || 1}</span>,
        text: (r) => String(countByStock.get(r.stockBusinessId) || 1),
        csv: (r) => countByStock.get(r.stockBusinessId) || 1,
      },
      {
        h: "Client and product",
        cell: (r) => (
          <>
            <div className="font-semibold text-[#08205c]">{r.customerName}</div>
            <div className="text-[11px] text-slate-500">{r.productName}, {r.companyName} (batch {r.batchNumber})</div>
          </>
        ),
        text: (r) => `${r.customerName} — ${r.productName} (${r.companyName}), batch ${r.batchNumber}`,
      },
    ],
  },
  {
    label: "Quantity",
    cols: [
      unitCol,
      qtyCol("Requested", "requestedQty", "text-amber-700 font-semibold"),
      qtyCol("Dispatched", "dispatchedQty", "text-indigo-700 font-semibold"),
      {
        h: "Available now", align: "right",
        cell: (r) => (r.currentAvailableStock != null ? <Qty value={r.currentAvailableStock} unit={r.unit} className="text-emerald-700 font-bold" /> : "—"),
        text: (r) => (r.currentAvailableStock != null ? `${fmt(r.currentAvailableStock)} ${r.unit}` : "—"),
        csv: (r) => (r.currentAvailableStock != null ? r.currentAvailableStock : "—"),
        total: (rows) => {
          const byStock = new Map();
          rows.forEach((r) => {
            if (r.currentAvailableStock != null) byStock.set(r.stockBusinessId, r.currentAvailableStock);
          });
          return Array.from(byStock.values()).reduce((a, v) => a + v, 0);
        },
      },
    ],
  },
  {
    label: "Timeline",
    cols: [
      dateCol("Requested", "requestedDate", "font-mono text-slate-600"),
      dateCol("Expected", "expectedDate", "font-mono text-slate-600"),
      dateCol("Approved", "approvedDate", "font-mono text-slate-600"),
      dateCol("Dispatched", "dispatchedDate", "font-mono font-semibold text-slate-800"),
    ],
  },
  {
    label: "Status & payment",
    cols: [
      {
        h: "Status", badge: true,
        cell: (r) => (
          <span className={`inline-block px-2 py-0.5 rounded-full border text-[11px] font-semibold ${STATUS_STYLES[r.status] || "bg-blue-50/60 text-slate-700 border-blue-100"}`}>
            {r.status}
          </span>
        ),
        text: (r) => r.status,
      },
      {
        h: "Reason",
        cell: (r) =>
          r.reason ? (
            <span className="text-[11px] text-rose-700 max-w-[220px] block whitespace-normal break-words" title={r.reason}>
              {r.reason}
            </span>
          ) : (
            <span className="text-slate-400">—</span>
          ),
        text: (r) => r.reason || "—",
      },
      dateCol("Paid date", "paidAt", "font-mono text-slate-600"),
      textCol(
        "Payment mode",
        (r) =>
          r.status === "PAID"
            ? `${r.paymentMethod || "—"}${r.paymentReference ? ` (${r.paymentReference})` : ""}`
            : "—",
        "font-mono text-[11px] text-slate-700"
      ),
    ],
  },
];

/* Client Payment Summary (Screen 1): clean client-level columns + sticky Detail Report button */
const clientPaymentGroups = (onOpenDetail) => [
  {
    label: "Client",
    cols: [
      textCol("Client name", (r) => r.customerName, "font-semibold text-[#08205c]"),
      countCol("Invoices", "invoiceCount", "text-slate-800"),
    ],
  },
  {
    label: "Collection & payment",
    cols: [
      moneyCol("Total amount", "grandTotal", "text-[#08205c] font-bold"),
      moneyCol("Paid amount", "paidAmount", "text-emerald-700 font-semibold"),
      moneyCol("Unpaid amount", "unpaidAmount", "text-amber-700 font-semibold"),
    ],
  },
  {
    label: "Charges & tax",
    cols: [
      moneyCol("Charges amt", "chargesTotal", "text-slate-700 font-medium"),
      moneyCol("GST amt", "gstTotal", "text-indigo-700 font-semibold"),
    ],
  },
  {
    label: "Status & report",
    cols: [
      dateCol("Last paid", "lastPaidAt", "font-mono text-slate-600"),
      textCol("Modes", (r) => r.paymentModesText || "—", "font-mono text-[11px] text-slate-700"),
      {
        h: "Status", badge: true,
        cell: (r) => (
          <span className={`inline-block px-2 py-0.5 rounded-full border text-[11px] font-semibold ${STATUS_STYLES[r.status] || "bg-blue-50/60 text-slate-700 border-blue-100"}`}>
            {r.status}
          </span>
        ),
        text: (r) => r.status,
      },
      {
        h: "Action", align: "right", sticky: true,
        cell: (r) => (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onOpenDetail(r.customerKey)}
            className="h-7 px-2.5 text-[11px] font-semibold gap-1 border-blue-200 bg-white hover:bg-[#1d4ed8] hover:text-white transition"
          >
            <span>Detail Report</span>
            <ChevronRight className="w-3 h-3" />
          </Button>
        ),
        text: () => "",
      },
    ],
  },
];

/* Client Detail Report (Screen 2): structured table columns for PDF / CSV */
const clientInvoiceDetailGroups = [
  {
    label: "Invoice & stock refs",
    cols: [
      textCol("Invoice #", (r) => r.invoiceNumber, "font-mono font-bold text-[#08205c]"),
      dateCol("Bill date", "reportDate", "font-mono text-slate-600"),
      textCol("Stock IDs", (r) => r.stockIdsText, "font-mono text-[11px] text-amber-800"),
      countCol("Dispatches", "dispatchCount", "text-indigo-700"),
    ],
  },
  {
    label: "Dispatch (Inv #) (Weeks) @ Rate/w",
    cols: [
      {
        h: "Dispatch | Inv # | Weeks | Rate/w",
        html: true,
        cell: (r) =>
          !r.dispatchesList || r.dispatchesList.length === 0 ? (
            <span className="text-slate-400">—</span>
          ) : (
            <div className="border border-blue-100 rounded overflow-hidden bg-white min-w-[260px]">
              <table className="w-full text-[11px] font-mono border-collapse">
                <thead>
                  <tr className="bg-blue-50 text-[10px] text-slate-600 border-b border-blue-100">
                    <th className="px-2 py-1 text-left font-semibold">Dispatch</th>
                    <th className="px-2 py-1 text-left font-semibold">Inv #</th>
                    <th className="px-2 py-1 text-center font-semibold">Weeks</th>
                    <th className="px-2 py-1 text-right font-semibold">Rate/w</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-blue-50">
                  {r.dispatchesList.map((d, idx) => (
                    <tr key={`${d.dispatchId}-${idx}`}>
                      <td className="px-2 py-1 font-semibold text-sky-900">{d.dispatchId}</td>
                      <td className="px-2 py-1 text-indigo-800">{d.dispatchInvoiceNumber || "—"}</td>
                      <td className="px-2 py-1 text-center text-slate-800">{d.weeks}w</td>
                      <td className="px-2 py-1 text-right text-[#08205c]">{fmtMoney(d.rate)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ),
        pdfText: (r) =>
          !r.dispatchesList || r.dispatchesList.length === 0
            ? "—"
            : `<table class="mini-tbl"><tbody>${r.dispatchesList
                .map(
                  (d) =>
                    `<tr><td><strong>${escapeHtml(d.dispatchId)}</strong></td><td>${escapeHtml(
                      d.dispatchInvoiceNumber || "—"
                    )}</td><td class="center">${escapeHtml(`${d.weeks}w`)}</td><td class="right">${escapeHtml(
                      fmtMoney(d.rate)
                    )}</td></tr>`
                )
                .join("")}</tbody></table>`,
        text: (r) => r.dispatchRateSummaryText || "—",
        csv: (r) => r.dispatchRateSummaryText || "—",
      },
    ],
  },
  {
    label: "Duration (inDate → dispatchDate)",
    cols: [
      dateCol("Start (inDate)", "startInDate", "font-mono text-slate-600"),
      dateCol("Last dispatch", "lastDispatchDate", "font-mono font-semibold text-slate-800"),
    ],
  },
  {
    label: "Amount breakdown",
    cols: [
      moneyCol("Storage amt", "storageSubtotal", "text-slate-700 font-medium"),
      moneyCol("Charges amt", "chargesAmount", "text-amber-700 font-semibold"),
      moneyCol("Net total", "netTotal", "text-[#08205c] font-bold"),
      moneyCol("GST amt", "gstAmount", "text-indigo-700 font-semibold"),
      moneyCol("Grand total", "grandTotal", "text-emerald-700 font-bold"),
    ],
  },
  {
    label: "Status & payment",
    cols: [
      {
        h: "Status", badge: true,
        cell: (r) => (
          <span className={`inline-block px-2 py-0.5 rounded-full border text-[11px] font-semibold ${STATUS_STYLES[r.status] || "bg-blue-50/60 text-slate-700 border-blue-100"}`}>
            {r.status}
          </span>
        ),
        text: (r) => r.status,
      },
      {
        h: "Reason",
        cell: (r) =>
          r.reason ? (
            <span className="text-[11px] text-rose-700 max-w-[220px] block whitespace-normal break-words" title={r.reason}>
              {r.reason}
            </span>
          ) : (
            <span className="text-slate-400">—</span>
          ),
        text: (r) => r.reason || "—",
      },
      dateCol("Paid date", "paidAt", "font-mono text-slate-600"),
      textCol(
        "Payment mode",
        (r) =>
          r.status === "PAID"
            ? `${r.paymentMethod || "—"}${r.paymentReference ? ` (${r.paymentReference})` : ""}`
            : "—",
        "font-mono text-[11px] text-slate-700"
      ),
    ],
  },
];

/* ===================== tally dialog helpers ===================== */

const DOT = {
  indigo: "bg-indigo-500", sky: "bg-sky-500", amber: "bg-amber-500",
  rose: "bg-rose-500", emerald: "bg-emerald-500", slate: "bg-slate-400",
};

function TallySection({ title, hint, children }) {
  return (
    <section className="rounded-xl border border-blue-100 bg-white overflow-hidden shadow-sm">
      <div className="px-4 py-3 border-b border-blue-100 bg-blue-50/60">
        <h3 className="text-sm font-semibold text-[#08205c]">{title}</h3>
        {hint && <p className="text-xs text-slate-500 mt-0.5">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

function GridRow({ cols, head, className = "", children }) {
  return (
    <div
      className={`grid ${cols} items-center gap-3 px-4 ${
        head ? "py-2 text-[11px] font-semibold text-slate-500 border-b border-blue-50" : "py-2.5 text-xs border-b border-blue-50 last:border-b-0"
      } ${className}`}
    >
      {children}
    </div>
  );
}

const NumCell = ({ children, className = "" }) => (
  <div className={`text-right font-mono tabular-nums ${className}`}>{children}</div>
);

function RowLabel({ dot, title, sub }) {
  return (
    <div className="flex items-start gap-2.5 min-w-0">
      <span className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${DOT[dot] || DOT.slate}`} />
      <div className="min-w-0">
        <div className="font-medium text-[#08205c]">{title}</div>
        {sub && <div className="text-[11px] text-slate-500 font-mono">{sub}</div>}
      </div>
    </div>
  );
}

function Chip({ icon: Icon, label, children }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-100 bg-blue-50/60 px-2.5 py-1 text-[11px] text-slate-600">
      {Icon && <Icon className="w-3 h-3 text-slate-400" />}
      <span>{label}</span>
      <strong className="font-semibold text-[#08205c]">{children}</strong>
    </span>
  );
}

const LBL = "block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1";

/* ============================== page ============================== */

export function ReportsPage() {
  const [reportType, setReportType] = useState("STOCK"); // "STOCK" | "DISPATCH" | "PAYMENT"
  const [detailClientKey, setDetailClientKey] = useState(null);
  const [customerId, setCustomerId] = useState("");
  const [selectedStockId, setSelectedStockId] = useState("");
  const [selectedPeriod, setSelectedPeriod] = useState("ALL");
  const [selectedYear, setSelectedYear] = useState(() => new Date().getFullYear());
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [tallyInfoOpen, setTallyInfoOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  const warehouseQ = useQuery({
    queryKey: ["report-warehouse"],
    queryFn: () => API.get("/warehouses/me").then((r) => r.data?.data || r.data || {}).catch(() => ({})),
  });
  const customersQ = useQuery({
    queryKey: ["report-customers"],
    queryFn: () => API.get("/customers", { params: { limit: 100 } }).then((r) => r.data?.data || r.data || []),
  });
  const inventoryQ = useQuery({
    queryKey: ["report-inventory"],
    queryFn: () => API.get("/inventory", { params: { page: 1, limit: 100 } }).then((r) => r.data?.data || r.data || []),
  });
  const dispatchesQ = useQuery({
    queryKey: ["report-dispatches"],
    queryFn: () => API.get("/dispatch-requests").then((r) => r.data?.data || r.data || []),
  });
  const invoicesQ = useQuery({
    queryKey: ["report-invoices"],
    queryFn: () => API.get("/invoices", { params: { page: 1, limit: 100 } }).then((r) => r.data?.data?.items || r.data?.data || []),
  });

  const customerMap = useMemo(() => {
    const map = new Map();
    (customersQ.data || []).forEach((c) => {
      const id = c.id || c._id;
      if (id) map.set(id, c.businessName || c.name || "Customer");
    });
    return map;
  }, [customersQ.data]);

  const inventoryLookup = useMemo(() => {
    const byId = new Map();
    const byBizId = new Map();
    (inventoryQ.data || []).forEach((inv) => {
      if (inv.id) byId.set(inv.id, inv);
      if (inv.businessId) byBizId.set(inv.businessId.trim().toUpperCase(), inv);
    });
    return { byId, byBizId };
  }, [inventoryQ.data]);

  const dispatchToInvoiceMap = useMemo(() => {
    const map = new Map();
    (invoicesQ.data || []).forEach((inv) => {
      const info = { invoiceNumber: inv.invoiceNumber || "—", invoiceStatus: inv.status || "UNPAID" };
      if (inv.dispatchRequest?.id) map.set(inv.dispatchRequest.id, info);
      if (inv.dispatchRequest?.businessId) map.set(inv.dispatchRequest.businessId.toUpperCase(), info);
      (inv.items || []).forEach((it) => {
        if (it.dispatchId) map.set(it.dispatchId, info);
        if (it.dispatchBusinessId) map.set(it.dispatchBusinessId.toUpperCase(), info);
      });
    });
    return map;
  }, [invoicesQ.data]);

  const enrichedDispatchItems = useMemo(() => {
    const rows = [];
    (dispatchesQ.data || []).forEach((d) => {
      const status = (d.status || "PENDING").toUpperCase();
      const dispBizId = d.businessId || d.dispatchId || (d.id ? `DSP-${String(d.id).slice(0, 6)}` : "—");
      const dispInvNo = d.dispatchInvoiceNumber || d.dispatchInvNo || "—";
      const invInfo = dispatchToInvoiceMap.get(d.id) || dispatchToInvoiceMap.get(dispBizId.toUpperCase()) || null;
      const billingInvNo = isDispatched(status)
        ? d.invoice?.invoiceNumber || d.invoiceNumber || invInfo?.invoiceNumber || "—"
        : "—";

      const items = Array.isArray(d.items) && d.items.length > 0 ? d.items : [{}];
      items.forEach((it) => {
        const invId = it.inventoryId || it.inventory?.id || "";
        const stkBizIdRaw = it.stockBusinessId || it.inventory?.businessId || "";
        const parentStock =
          (invId && inventoryLookup.byId.get(invId)) ||
          (stkBizIdRaw && inventoryLookup.byBizId.get(stkBizIdRaw.trim().toUpperCase())) ||
          null;

        const resolvedStockBizId = parentStock?.businessId || stkBizIdRaw || "—";
        const resolvedParentId = parentStock?.id || invId || resolvedStockBizId;
        const reqQ = Number(it.requestedQuantity || it.quantity || 0);
        const dispQty = isDispatched(status) ? Number(it.dispatchedQuantity ?? it.actualDispatchedQuantity ?? reqQ) : 0;
        const unit = it.unit || parentStock?.unit || "CTN";

        rows.push({
          rowKey: `${d.id}_${it.id || resolvedParentId}_${rows.length}`,
          dispatchId: d.id,
          dispatchBusinessId: dispBizId,
          dispatchInvoiceNumber: dispInvNo,
          billingInvoiceNumber: billingInvNo,
          status,
          customerId: d.customerId || d.customer?.id || parentStock?.customerId || "",
          customerName: d.customer?.businessName || d.customerName || customerMap.get(d.customerId) || parentStock?.customerName || "—",
          parentStockId: resolvedParentId,
          stockBusinessId: resolvedStockBizId,
          productName: it.productName || parentStock?.productName || "—",
          companyName: it.companyName || parentStock?.companyName || "—",
          batchNumber: it.batchNumber || parentStock?.batchNumber || "—",
          unit,
          requestedQty: reqQ,
          approvedQty: isApproved(status) ? reqQ : 0,
          dispatchedQty: dispQty,
          currentAvailableStock: parentStock != null ? Number(parentStock.availableQuantity ?? 0) : null,
          parentTotalStock: parentStock != null ? Number(parentStock.cartonQuantity ?? 0) : null,
          stockInDate: parentStock?.inDate || it.inDate || null,
          requestedDate: d.requestedAt || d.createdAt || null,
          expectedDate: d.requestedDispatchDate || d.expectedDispatchDate || null,
          approvedDate: d.approvedAt || d.approvedDate || null,
          dispatchedDate: d.dispatchDate || d.dispatchedAt || d.completedAt || null,
          reason: (d.rejectionReason || d.cancellationNote || d.cancellationReason || "").trim(),
        });
      });
    });
    return rows;
  }, [dispatchesQ.data, inventoryLookup, dispatchToInvoiceMap, customerMap]);

  const dispatchCountByStock = useMemo(() => {
    const map = new Map();
    const seen = new Map();
    enrichedDispatchItems.forEach((r) => {
      const key = r.stockBusinessId !== "—" ? r.stockBusinessId : r.parentStockId;
      if (!seen.has(key)) seen.set(key, new Set());
      seen.get(key).add(r.dispatchBusinessId);
    });
    seen.forEach((set, key) => map.set(key, set.size));
    return map;
  }, [enrichedDispatchItems]);

  const enrichedStockRows = useMemo(() => {
    return (inventoryQ.data || []).map((inv) => {
      const stkKey = inv.businessId || inv.id;
      const child = enrichedDispatchItems.filter(
        (r) => (inv.businessId && r.stockBusinessId === inv.businessId) || (inv.id && r.parentStockId === inv.id)
      );
      const approvedItems = child.filter((r) => isApproved(r.status));
      const dispatchedItems = child.filter((r) => isDispatched(r.status));
      const cancelledItems = child.filter((r) => isCancelled(r.status));

      const completedDates = dispatchedItems
        .filter((r) => r.dispatchedDate)
        .map((r) => new Date(r.dispatchedDate).getTime())
        .filter((t) => !Number.isNaN(t));
      const finalDispatchDate = completedDates.length > 0 ? new Date(Math.max(...completedDates)).toISOString() : null;

      const invoicesList = Array.from(new Set(child.map((r) => r.billingInvoiceNumber).filter((x) => x && x !== "—")));

      return {
        id: inv.id,
        stockBusinessId: inv.businessId || inv.id,
        batchNumber: inv.batchNumber || "—",
        createdDate: inv.inDate || inv.createdAt,
        customerId: inv.customerId || "",
        customerName: inv.customerName || customerMap.get(inv.customerId) || "—",
        productName: inv.productName || "—",
        companyName: inv.companyName || "—",
        unit: inv.unit || "CTN",
        approvalStatus: inv.approvalStatus || "APPROVED",
        rejectionReason: inv.rejectionReason || "",
        totalReceivedQty: Number(inv.cartonQuantity || 0),
        totalRequestedQty: sum(child, (r) => r.requestedQty),
        requestCount: uniq(child, (r) => r.dispatchBusinessId).size,
        approvedCount: uniq(approvedItems, (r) => r.dispatchBusinessId).size,
        approvedQty: sum(approvedItems, (r) => r.requestedQty),
        dispatchCount: uniq(dispatchedItems, (r) => r.dispatchBusinessId).size,
        dispatchedQty: sum(dispatchedItems, (r) => r.dispatchedQty),
        cancelledCount: uniq(cancelledItems, (r) => r.dispatchBusinessId).size,
        cancelledQty: sum(cancelledItems, (r) => r.requestedQty),
        availableQty: Number(inv.availableQuantity ?? 0),
        dispatchRequestCount: dispatchCountByStock.get(stkKey) || 0,
        finalDispatchDate,
        billingInvoices: invoicesList.length > 0 ? invoicesList.join(", ") : "—",
      };
    });
  }, [inventoryQ.data, enrichedDispatchItems, customerMap, dispatchCountByStock]);

  const enrichedInvoiceRows = useMemo(() => {
    return (invoicesQ.data || []).map((inv) => {
      const items = Array.isArray(inv.items) ? inv.items : [];
      const charges = Array.isArray(inv.additionalCharges) ? inv.additionalCharges : [];
      const status = (inv.status || "UNPAID").toUpperCase();

      const inDates = items
        .map((it) => it.inDate)
        .filter(Boolean)
        .map((d) => new Date(d).getTime())
        .filter((t) => !Number.isNaN(t));

      const dispatchDates = [
        ...items.map((it) => it.dispatchDate).filter(Boolean),
        inv.dispatchDate,
        inv.dispatchRequest?.dispatchDate,
      ]
        .filter(Boolean)
        .map((d) => new Date(d).getTime())
        .filter((t) => !Number.isNaN(t));

      const startInDate = inDates.length > 0 ? new Date(Math.min(...inDates)).toISOString() : null;
      const lastDispatchDate =
        dispatchDates.length > 0
          ? new Date(Math.max(...dispatchDates)).toISOString()
          : inv.issueDate || inv.createdAt || null;

      const stockIds = Array.from(
        new Set(
          items
            .map((it) => it.stockBusinessId || it.inventoryBusinessId || it.inventory?.businessId || it.stockId)
            .filter(Boolean)
        )
      );

      const defaultWeeks = Number(inv.billableWeeks || 1);
      const defaultRate = Number(inv.rate ?? inv.customer?.perCartonPerDayRate ?? 0);

      const dispatchMap = new Map();
      const addDispatch = (dspId, dspInv, weeksVal, rateVal) => {
        const cleanId = dspId ? String(dspId).trim() : "";
        const cleanInv = dspInv ? String(dspInv).trim() : "";
        if (!cleanId && !cleanInv) return;
        const key = cleanId || cleanInv;
        const existing = dispatchMap.get(key);
        const wNum = weeksVal != null ? Number(weeksVal) : existing?.weeks ?? defaultWeeks;
        const rNum = rateVal != null ? Number(rateVal) : existing?.rate ?? defaultRate;
        dispatchMap.set(key, {
          dispatchId: cleanId || existing?.dispatchId || "—",
          dispatchInvoiceNumber: cleanInv || existing?.dispatchInvoiceNumber || null,
          weeks: Number.isNaN(wNum) ? defaultWeeks : wNum,
          rate: Number.isNaN(rNum) ? defaultRate : rNum,
        });
      };

      if (inv.dispatchRequest) {
        addDispatch(
          inv.dispatchRequest.businessId || inv.dispatchRequest.id,
          inv.dispatchRequest.dispatchInvoiceNumber,
          defaultWeeks,
          defaultRate
        );
      }
      if (inv.dispatchRequestId && !inv.dispatchRequest) {
        addDispatch(inv.dispatchRequestId, inv.dispatchInvoiceNumber, defaultWeeks, defaultRate);
      }
      items.forEach((it) => {
        const itWeeks = Number(it.billableWeeks || Math.ceil(Number(it.storageDays || 1) / 7) || 1);
        const itRate = Number(it.rate ?? inv.customer?.perCartonPerDayRate ?? 0);
        addDispatch(
          it.dispatchBusinessId || it.dispatchRequest?.businessId || it.dispatchId,
          it.dispatchInvoiceNumber || it.dispatchRequest?.dispatchInvoiceNumber,
          itWeeks,
          itRate
        );
      });
      const dispatchesList = Array.from(dispatchMap.values());

      const dispatchRateSummaryText =
        dispatchesList.length > 0
          ? dispatchesList
              .map((d) => {
                const invPart = d.dispatchInvoiceNumber ? ` (${d.dispatchInvoiceNumber})` : "";
                return `${d.dispatchId}${invPart} (${d.weeks}w) @ ${fmtMoney(d.rate)}/w`;
              })
              .join(", ")
          : "—";

      const storageSubtotal =
        inv.subtotal != null ? Number(inv.subtotal) : sum(items, (it) => Number(it.subtotal || 0));
      const chargesAmount =
        inv.additionalChargesTotal != null
          ? Number(inv.additionalChargesTotal)
          : sum(charges, (c) => Number(c.amount || 0));
      const netTotal = +(storageSubtotal + chargesAmount).toFixed(2);
      const gstPercent = Number(inv.gstPercent ?? 18);
      const gstAmount =
        inv.gstAmount != null ? Number(inv.gstAmount) : +((netTotal * gstPercent) / 100).toFixed(2);
      const grandTotal =
        inv.grandTotal != null ? Number(inv.grandTotal) : +(netTotal + gstAmount).toFixed(2);

      const custId = inv.customerId || inv.customer?.id || "";
      const custName =
        inv.customer?.businessName ||
        inv.customer?.name ||
        customerMap.get(custId) ||
        "—";
      const customerKey = custId || `name:${custName.toLowerCase()}`;

      const detailedItems = items.map((it, idx) => ({
        key: it.id || `${inv.id}-item-${idx}`,
        productName: it.productName || "Item",
        stockBusinessId: it.stockBusinessId || it.inventory?.businessId || "—",
        dispatchBusinessId: it.dispatchBusinessId || inv.dispatchRequest?.businessId || "—",
        dispatchInvoiceNumber: it.dispatchInvoiceNumber || inv.dispatchRequest?.dispatchInvoiceNumber || null,
        quantity: Number(it.quantity || it.requestedQuantity || 0),
        unit: it.unit || "CTN",
        batchNumber: it.batchNumber || "—",
        inDate: it.inDate || null,
        dispatchDate: it.dispatchDate || inv.dispatchDate || null,
        billableWeeks: Number(it.billableWeeks || Math.ceil(Number(it.storageDays || 1) / 7) || 1),
        rate: Number(it.rate ?? inv.customer?.perCartonPerDayRate ?? 0),
        subtotal: Number(it.subtotal || 0),
      }));

      const latestPay =
        Array.isArray(inv.payments) && inv.payments.length > 0 ? inv.payments[0] : null;
      const paidAt = inv.paidAt || latestPay?.paidAt || null;
      const paymentMethod = inv.paymentMethod || latestPay?.method || null;
      const paymentReference = inv.paymentReference || latestPay?.reference || null;

      return {
        id: inv.id,
        invoiceNumber: inv.invoiceNumber || `INV-${String(inv.id || "").slice(0, 6)}`,
        customerId: custId,
        customerKey,
        customerName: custName,
        stockIds,
        stockIdsText: stockIds.length > 0 ? stockIds.join(", ") : "—",
        dispatchesList,
        dispatchCount: dispatchesList.length,
        dispatchRateSummaryText,
        startInDate,
        lastDispatchDate,
        reportDate: inv.issueDate || inv.createdAt || lastDispatchDate,
        storageSubtotal,
        chargesAmount,
        additionalCharges: charges,
        netTotal,
        gstPercent,
        gstAmount,
        grandTotal,
        status,
        paidAt,
        paymentMethod,
        paymentReference,
        items: detailedItems,
      };
    });
  }, [invoicesQ.data, customerMap]);

  const withinCustomRange = (rawDate) => {
    if (!dateFrom && !dateTo) return true;
    const itemDt = parseLocalDate(rawDate);
    if (!itemDt) return false;
    if (dateFrom) {
      const f = parseLocalDate(dateFrom);
      if (!f) return false;
      if (itemDt < new Date(f.getFullYear(), f.getMonth(), f.getDate(), 0, 0, 0, 0)) return false;
    }
    if (dateTo) {
      const t = parseLocalDate(dateTo);
      if (!t) return false;
      if (itemDt > new Date(t.getFullYear(), t.getMonth(), t.getDate(), 23, 59, 59, 999)) return false;
    }
    return true;
  };

  const clientScopedStock = useMemo(
    () => enrichedStockRows.filter((r) => !customerId || r.customerId === customerId),
    [enrichedStockRows, customerId]
  );

  const clientScopedDispatch = useMemo(
    () =>
      enrichedDispatchItems.filter((r) => {
        if (customerId && r.customerId !== customerId) return false;
        if (selectedStockId && r.stockBusinessId !== selectedStockId) return false;
        if (statusFilter !== "ALL" && r.status !== statusFilter.toUpperCase()) return false;
        return true;
      }),
    [enrichedDispatchItems, customerId, selectedStockId, statusFilter]
  );

  const periodFilteredInvoices = useMemo(
    () =>
      enrichedInvoiceRows.filter((r) => {
        if (customerId && r.customerId !== customerId) return false;
        return matchesDatePeriod(r.reportDate, selectedPeriod, selectedYear) && withinCustomRange(r.reportDate);
      }),
    [enrichedInvoiceRows, customerId, selectedPeriod, selectedYear, dateFrom, dateTo]
  );

  const clientPaymentRows = useMemo(() => {
    const byClient = new Map();
    periodFilteredInvoices.forEach((inv) => {
      const key = inv.customerKey;
      if (!byClient.has(key)) {
        byClient.set(key, {
          id: key,
          customerKey: key,
          customerId: inv.customerId,
          customerName: inv.customerName,
          invoiceCount: 0,
          paidCount: 0,
          unpaidCount: 0,
          grandTotal: 0,
          paidAmount: 0,
          unpaidAmount: 0,
          chargesTotal: 0,
          gstTotal: 0,
          netTotal: 0,
          storageTotal: 0,
          lastPaidAt: null,
          paymentModesSet: new Set(),
        });
      }
      const c = byClient.get(key);
      c.invoiceCount += 1;
      c.grandTotal = +(c.grandTotal + inv.grandTotal).toFixed(2);
      c.chargesTotal = +(c.chargesTotal + inv.chargesAmount).toFixed(2);
      c.gstTotal = +(c.gstTotal + inv.gstAmount).toFixed(2);
      c.netTotal = +(c.netTotal + inv.netTotal).toFixed(2);
      c.storageTotal = +(c.storageTotal + inv.storageSubtotal).toFixed(2);
      if (inv.status === "PAID") {
        c.paidCount += 1;
        c.paidAmount = +(c.paidAmount + inv.grandTotal).toFixed(2);
        if (inv.paidAt && (!c.lastPaidAt || new Date(inv.paidAt) > new Date(c.lastPaidAt))) {
          c.lastPaidAt = inv.paidAt;
        }
        if (inv.paymentMethod) {
          c.paymentModesSet.add(inv.paymentMethod);
        }
      } else if (inv.status !== "CANCELLED") {
        c.unpaidCount += 1;
        c.unpaidAmount = +(c.unpaidAmount + inv.grandTotal).toFixed(2);
      }
    });

    return Array.from(byClient.values())
      .map((c) => {
        let status = "UNPAID";
        if (c.grandTotal === 0 || (c.paidCount > 0 && c.unpaidCount === 0)) status = "PAID";
        else if (c.paidCount > 0 && c.unpaidCount > 0) status = "PARTIAL";
        return {
          ...c,
          status,
          paymentModesText: c.paymentModesSet.size > 0 ? Array.from(c.paymentModesSet).join(", ") : "—",
        };
      })
      .filter((c) => statusFilter === "ALL" || c.status === statusFilter.toUpperCase());
  }, [periodFilteredInvoices, statusFilter]);

  const selectedClientDetail = useMemo(() => {
    if (!detailClientKey) return null;
    const invoices = periodFilteredInvoices.filter(
      (inv) =>
        inv.customerKey === detailClientKey &&
        (statusFilter === "ALL" || inv.status === statusFilter.toUpperCase())
    );
    const first = invoices[0] || periodFilteredInvoices.find((inv) => inv.customerKey === detailClientKey);
    const clientName = first?.customerName || customerMap.get(detailClientKey) || "Client";
    const paidInvoices = invoices.filter((i) => i.status === "PAID");
    const unpaidInvoices = invoices.filter((i) => i.status !== "PAID" && i.status !== "CANCELLED");
    const storageTotal = sum(invoices, (i) => i.storageSubtotal);
    const chargesTotal = sum(invoices, (i) => i.chargesAmount);
    const netTotal = sum(invoices, (i) => i.netTotal);
    const gstTotal = sum(invoices, (i) => i.gstAmount);
    const grandTotal = sum(invoices, (i) => i.grandTotal);
    const paidAmount = sum(paidInvoices, (i) => i.grandTotal);
    const unpaidAmount = sum(unpaidInvoices, (i) => i.grandTotal);

    return {
      clientKey: detailClientKey,
      clientName,
      invoices,
      summary: {
        invoiceCount: invoices.length,
        paidCount: paidInvoices.length,
        unpaidCount: unpaidInvoices.length,
        storageTotal,
        chargesTotal,
        netTotal,
        gstTotal,
        grandTotal,
        paidAmount,
        unpaidAmount,
      },
    };
  }, [detailClientKey, periodFilteredInvoices, statusFilter, customerMap]);

  const isClientDetailMode = reportType === "PAYMENT" && Boolean(detailClientKey);

  const periodCounts = useMemo(() => {
    const map = {};
    DATE_PERIOD_OPTIONS.forEach((opt) => {
      if (reportType === "STOCK") {
        map[opt.key] = clientScopedStock.filter((r) => matchesDatePeriod(r.createdDate, opt.key, selectedYear)).length;
      } else if (reportType === "DISPATCH") {
        map[opt.key] = clientScopedDispatch.filter((r) => matchesDatePeriod(r.requestedDate, opt.key, selectedYear)).length;
      } else {
        const list = detailClientKey
          ? enrichedInvoiceRows.filter((r) => r.customerKey === detailClientKey)
          : enrichedInvoiceRows;
        map[opt.key] = list.filter((r) => matchesDatePeriod(r.reportDate, opt.key, selectedYear)).length;
      }
    });
    return map;
  }, [reportType, clientScopedStock, clientScopedDispatch, enrichedInvoiceRows, selectedYear, detailClientKey]);

  const filteredStockRows = useMemo(
    () =>
      clientScopedStock.filter(
        (r) => matchesDatePeriod(r.createdDate, selectedPeriod, selectedYear) && withinCustomRange(r.createdDate)
      ),
    [clientScopedStock, selectedPeriod, selectedYear, dateFrom, dateTo]
  );

  const filteredDispatchRows = useMemo(
    () =>
      clientScopedDispatch.filter(
        (r) => matchesDatePeriod(r.requestedDate, selectedPeriod, selectedYear) && withinCustomRange(r.requestedDate)
      ),
    [clientScopedDispatch, selectedPeriod, selectedYear, dateFrom, dateTo]
  );

  const activeRows =
    reportType === "STOCK"
      ? filteredStockRows
      : reportType === "DISPATCH"
      ? filteredDispatchRows
      : isClientDetailMode
      ? selectedClientDetail?.invoices || []
      : clientPaymentRows;

  const pageCount = Math.max(1, Math.ceil(activeRows.length / pageSize));
  const safePage = Math.min(page, pageCount);
  const pagedRows = useMemo(
    () => activeRows.slice((safePage - 1) * pageSize, safePage * pageSize),
    [activeRows, safePage, pageSize]
  );

  useEffect(() => {
    setPage(1);
  }, [reportType, detailClientKey, customerId, selectedStockId, selectedPeriod, selectedYear, dateFrom, dateTo, statusFilter, pageSize]);

  const isLoading = inventoryQ.isLoading || dispatchesQ.isLoading || invoicesQ.isLoading;

  const selectedCustomerName = useMemo(() => {
    if (isClientDetailMode && selectedClientDetail) return selectedClientDetail.clientName;
    if (!customerId) return "All Clients";
    return customerMap.get(customerId) || "Selected Client";
  }, [isClientDetailMode, selectedClientDetail, customerId, customerMap]);

  const activePeriodLabel = useMemo(() => {
    if (dateFrom || dateTo) {
      return `${dateFrom ? formatDate(dateFrom) : "Start"} to ${dateTo ? formatDate(dateTo) : "Today"}`;
    }
    if (selectedPeriod === "ALL") return "All Time";
    const range = getPeriodRangeLabel(selectedPeriod, selectedYear);
    const optLabel = DATE_PERIOD_OPTIONS.find((o) => o.key === selectedPeriod)?.label || selectedPeriod;
    return range ? `${optLabel} (${range})` : optLabel;
  }, [selectedPeriod, selectedYear, dateFrom, dateTo]);

  const tallySummary = useMemo(() => {
    if (reportType === "PAYMENT") {
      if (isClientDetailMode && selectedClientDetail) {
        return selectedClientDetail.summary;
      }
      const rows = clientPaymentRows;
      return {
        clientCount: rows.length,
        paidCount: sum(rows, (r) => r.paidCount),
        unpaidCount: sum(rows, (r) => r.unpaidCount),
        storageTotal: sum(rows, (r) => r.storageTotal),
        chargesTotal: sum(rows, (r) => r.chargesTotal),
        netTotal: sum(rows, (r) => r.netTotal),
        gstTotal: sum(rows, (r) => r.gstTotal),
        grandTotal: sum(rows, (r) => r.grandTotal),
        paidAmount: sum(rows, (r) => r.paidAmount),
        unpaidAmount: sum(rows, (r) => r.unpaidAmount),
      };
    }

    let b;
    if (reportType === "STOCK") {
      const rows = filteredStockRows;
      const requestCount = sum(rows, (r) => r.requestCount);
      const requestQuantity = sum(rows, (r) => r.totalRequestedQty);
      const approvedCount = sum(rows, (r) => r.approvedCount);
      const approvedQuantity = sum(rows, (r) => r.approvedQty);
      const dispatchCount = sum(rows, (r) => r.dispatchCount);
      const dispatchQuantity = sum(rows, (r) => r.dispatchedQty);
      const cancelledCount = sum(rows, (r) => r.cancelledCount);
      const cancelledQuantity = sum(rows, (r) => r.cancelledQty);
      b = {
        stockCount: rows.length,
        stockBatchCount: new Set(rows.map((r) => r.batchNumber).filter((x) => x && x !== "—")).size,
        receiveQuantity: sum(rows, (r) => r.totalReceivedQty),
        requestCount, requestQuantity, approvedCount, approvedQuantity,
        dispatchCount, dispatchQuantity, cancelledCount, cancelledQuantity,
        currentAvailable: sum(rows, (r) => r.availableQty),
        approvedAwaitingDispatchCount: Math.max(0, approvedCount - dispatchCount),
        approvedAwaitingDispatchQty: Math.max(0, approvedQuantity - dispatchQuantity),
        pendingApprovalCount: Math.max(0, requestCount - approvedCount - cancelledCount),
        pendingApprovalQty: Math.max(0, requestQuantity - approvedQuantity - cancelledQuantity),
      };
    } else {
      const rows = filteredDispatchRows;
      const ids = (list) => uniq(list, (r) => r.dispatchBusinessId).size;
      const approvedRows = rows.filter((r) => isApproved(r.status));
      const dispatchedRows = rows.filter((r) => isDispatched(r.status));
      const cancelledRows = rows.filter((r) => isCancelled(r.status));
      const pendingRows = rows.filter((r) => r.status === "PENDING");
      const approvedOnlyRows = rows.filter((r) => r.status === "APPROVED");

      const availByStock = new Map();
      const receiveByStock = new Map();
      rows.forEach((r) => {
        if (r.stockBusinessId && r.stockBusinessId !== "—") {
          if (r.currentAvailableStock != null) availByStock.set(r.stockBusinessId, r.currentAvailableStock);
          if (r.parentTotalStock != null) receiveByStock.set(r.stockBusinessId, r.parentTotalStock);
        }
      });
      b = {
        stockCount: availByStock.size,
        stockBatchCount: availByStock.size,
        receiveQuantity: Array.from(receiveByStock.values()).reduce((s, v) => s + v, 0),
        requestCount: ids(rows),
        requestQuantity: sum(rows, (r) => r.requestedQty),
        approvedCount: ids(approvedRows),
        approvedQuantity: sum(approvedRows, (r) => r.requestedQty),
        dispatchCount: ids(dispatchedRows),
        dispatchQuantity: sum(dispatchedRows, (r) => r.dispatchedQty),
        cancelledCount: ids(cancelledRows),
        cancelledQuantity: sum(cancelledRows, (r) => r.requestedQty),
        currentAvailable: Array.from(availByStock.values()).reduce((s, v) => s + v, 0),
        approvedAwaitingDispatchCount: ids(approvedOnlyRows),
        approvedAwaitingDispatchQty: sum(approvedOnlyRows, (r) => r.requestedQty),
        pendingApprovalCount: ids(pendingRows),
        pendingApprovalQty: sum(pendingRows, (r) => r.requestedQty),
      };
    }

    const freeUnallocatedStock = Math.max(0, b.currentAvailable - b.approvedAwaitingDispatchQty - b.pendingApprovalQty);
    const accounted = b.dispatchQuantity + b.approvedAwaitingDispatchQty + b.pendingApprovalQty + b.currentAvailable;
    const adjustmentOrOtherDifference = b.receiveQuantity - accounted;
    const receiveTallySum = accounted + adjustmentOrOtherDifference;

    return {
      ...b,
      freeUnallocatedStock,
      adjustmentOrOtherDifference,
      receiveTallySum,
    };
  }, [reportType, isClientDetailMode, selectedClientDetail, clientPaymentRows, filteredStockRows, filteredDispatchRows]);

  const handleReset = () => {
    if (!isClientDetailMode) setCustomerId("");
    setSelectedStockId("");
    setSelectedPeriod("ALL");
    setSelectedYear(new Date().getFullYear());
    setDateFrom("");
    setDateTo("");
    setStatusFilter("ALL");
  };

  const reportGroups = () =>
    reportType === "STOCK"
      ? stockGroups(() => {})
      : reportType === "DISPATCH"
      ? dispatchGroups(dispatchCountByStock)
      : isClientDetailMode
      ? clientInvoiceDetailGroups
      : clientPaymentGroups(() => {});

  const handleDownloadCsv = () => {
    const isStock = reportType === "STOCK";
    const isPayment = reportType === "PAYMENT";
    const filePrefix = isStock
      ? "stock_report"
      : isPayment && isClientDetailMode
      ? "client_payment_detail"
      : isPayment
      ? "client_payment_summary"
      : "dispatch_report";

    if (activeRows.length === 0) {
      toast.error("No records available to export");
      return;
    }

    const slugClient = selectedCustomerName.toLowerCase().replace(/[^a-z0-9]+/g, "_");
    const periodSlug = selectedPeriod === "YEARLY" ? `yearly_${selectedYear}` : selectedPeriod.toLowerCase();
    const groups = reportGroups();

    const groupRow = groups.flatMap((g) => g.cols.map((_, i) => (i === 0 ? g.label : "")));
    const headRow = groups.flatMap((g) => g.cols.map((c) => c.h));
    const dataRows = activeRows.map((r) => groups.flatMap((g) => g.cols.map((c) => (c.csv || c.text)(r))));
    const totalRow = groups
      .flatMap((g) => g.cols)
      .map((c, i) => (i === 0 ? `TOTAL (${activeRows.length})` : c.total ? totalText(c, activeRows) : ""));

    downloadCsvRows(`${filePrefix}_${slugClient}_${periodSlug}.csv`, [
      [
        isStock
          ? "STOCK REPORT"
          : isPayment && isClientDetailMode
          ? `CLIENT PAYMENT DETAIL REPORT - ${selectedCustomerName}`
          : isPayment
          ? "CLIENT PAYMENT SUMMARY REPORT"
          : "DISPATCH REPORT",
      ],
      ["Client", selectedCustomerName],
      ["Period", activePeriodLabel],
      ["Generated", new Date().toLocaleString("en-IN")],
      ["Total records", activeRows.length],
      [],
      ...csvSummary(tallySummary, reportType, isClientDetailMode),
      [],
      groupRow,
      headRow,
      ...dataRows,
      totalRow,
    ]);
    toast.success("CSV report downloaded");
  };

  const handleDownloadPdf = () => {
    if (activeRows.length === 0) {
      toast.error("No records available to generate PDF");
      return;
    }
    const isStock = reportType === "STOCK";
    const isPayment = reportType === "PAYMENT";
    openStructuredPdfWindow({
      title: isStock
        ? "STOCK REPORT"
        : isPayment && isClientDetailMode
        ? "CLIENT PAYMENT DETAIL REPORT"
        : isPayment
        ? "CLIENT PAYMENT SUMMARY REPORT"
        : "DISPATCH REPORT",
      subtitle: isStock
        ? "Stock Created → Client Request → Warehouse Approval → Dispatched → Finalized Invoice"
        : isPayment && isClientDetailMode
        ? "Invoice-Wise Stock IDs, Dispatch Requests & Billing Breakdown"
        : isPayment
        ? "Client-Wise Collection, Paid / Unpaid Amounts, Charges & GST Summary"
        : "Dispatch Request & Fulfillment Tracking Linked to Stock Batch",
      clientName: selectedCustomerName,
      periodText: activePeriodLabel,
      warehouseName: warehouseQ.data?.name || "Warehouse & Logistics Operations",
      tally: tallySummary,
      reportType,
      groups: visibleGroups(reportGroups()),
      rows: activeRows,
      isClientDetail: isClientDetailMode,
    });
  };

  const viewStockDispatches = (r) => {
    setSelectedStockId(r.stockBusinessId);
    setReportType("DISPATCH");
  };

  const t = tallySummary;
  const reqTallyCount = (t.dispatchCount || 0) + (t.approvedAwaitingDispatchCount || 0) + (t.pendingApprovalCount || 0) + (t.cancelledCount || 0);
  const reqTallyQty = (t.dispatchQuantity || 0) + (t.approvedAwaitingDispatchQty || 0) + (t.pendingApprovalQty || 0) + (t.cancelledQuantity || 0);
  const requestsTally = reqTallyCount === (t.requestCount || 0) && reqTallyQty === (t.requestQuantity || 0);
  const variance = t.adjustmentOrOtherDifference || 0;
  const REQ_COLS = "grid-cols-[minmax(0,1fr)_72px_104px]";
  const STK_COLS = "grid-cols-[minmax(0,1fr)_104px_56px]";
  const tabClass = (active) =>
    `inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition ${
      active ? "bg-[#1d4ed8] text-white shadow-sm" : "text-slate-600 hover:text-[#1d4ed8]"
    }`;

  return (
    <div className="space-y-6 pb-12" data-testid="reports-page">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          {isClientDetailMode && (
            <Button
              type="button"
              size="sm"
              onClick={() => { setDetailClientKey(null); setStatusFilter("ALL"); }}
              className="h-8 px-3.5 text-xs font-semibold gap-1.5 bg-[#1d4ed8] hover:bg-[#1e40af] text-white shadow-sm ring-1 ring-blue-700/20"
              data-testid="reports-detail-back-btn"
            >
              <ArrowLeft className="w-3.5 h-3.5" strokeWidth={2.25} />
              <span>Back to Payment Summary</span>
            </Button>
          )}
          <PageHeader
            title={
              isClientDetailMode
                ? `Payment Detail Report — ${selectedCustomerName}`
                : "Warehouse Lifecycle Reports"
            }
            subtitle={
              isClientDetailMode
                ? "Invoice-wise breakdown of stock IDs, dispatch requests, dispatch invoice numbers, and full billing items."
                : "Structured audit reports tracking Stock Creation → Client Dispatch Request → Warehouse Approval → Final Dispatch & Invoice."
            }
          />
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {reportType !== "PAYMENT" && (
            <Button
              type="button" variant="outline" size="icon" onClick={() => setTallyInfoOpen(true)}
              className="h-9 w-9 border-blue-200 text-slate-700 hover:bg-blue-50"
              title="Live Tally & Reconciliation" aria-label="Live Tally & Reconciliation"
            >
              <Info className="w-4 h-4 text-blue-600" />
            </Button>
          )}
          <Button type="button" variant="outline" onClick={handleDownloadPdf} className="h-9 px-3.5 text-xs font-semibold gap-1.5 border-blue-200">
            <FileText className="w-4 h-4 text-rose-600" />
            <span>Download PDF</span>
          </Button>
          <Button type="button" onClick={handleDownloadCsv} className="h-9 px-4 text-xs font-semibold gap-1.5 bg-[#1d4ed8] text-white hover:bg-[#1e40af]">
            <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
            <span>Download CSV</span>
            <Download className="w-3.5 h-3.5 ml-0.5" />
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type="button" variant="outline" className="h-9 px-3.5 text-xs font-semibold gap-1.5 border-blue-200 bg-white" data-testid="reports-more-exports">
                <Download className="w-3.5 h-3.5 text-slate-700" />
                <span>Exports (Stock / Customer / Master)</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60 bg-white">
              <DropdownMenuLabel className="text-[11px] uppercase text-slate-500">Stock &amp; Customer Reports</DropdownMenuLabel>
              <DropdownMenuItem
                onClick={() =>
                  downloadAuthenticatedFile("/inventory/export", { format: "xlsx", customerId: customerId || undefined }, "stock-report.xlsx")
                    .then(() => toast.success("Stock report (Excel) downloaded"))
                    .catch((e) => toast.error(e.message))
                }
              >
                Stock Report (Excel .xlsx)
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() =>
                  downloadAuthenticatedFile("/customers/export", { format: "csv" }, "customer-report.csv")
                    .then(() => toast.success("Customer report (CSV) downloaded"))
                    .catch((e) => toast.error(e.message))
                }
              >
                Customer Report (CSV)
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() =>
                  downloadAuthenticatedFile("/customers/export", { format: "xlsx" }, "customer-report.xlsx")
                    .then(() => toast.success("Customer report (Excel) downloaded"))
                    .catch((e) => toast.error(e.message))
                }
              >
                Customer Report (Excel .xlsx)
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuLabel className="text-[11px] uppercase text-slate-500">Master Data</DropdownMenuLabel>
              <DropdownMenuItem
                onClick={() =>
                  downloadAuthenticatedFile("/products/export", { format: "xlsx" }, "product-master.xlsx")
                    .then(() => toast.success("Product master downloaded"))
                    .catch((e) => toast.error(e.message))
                }
              >
                Product Master (Excel .xlsx)
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() =>
                  downloadAuthenticatedFile("/category-masters/export", { format: "xlsx" }, "category-master.xlsx")
                    .then(() => toast.success("Category master downloaded"))
                    .catch((e) => toast.error(e.message))
                }
              >
                Category Master (Excel .xlsx)
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() =>
                  downloadAuthenticatedFile("/company-masters/export", { format: "xlsx" }, "company-master.xlsx")
                    .then(() => toast.success("Company master downloaded"))
                    .catch((e) => toast.error(e.message))
                }
              >
                Company Master (Excel .xlsx)
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() =>
                  downloadAuthenticatedFile("/charge-masters/export", { format: "xlsx" }, "charge-master.xlsx")
                    .then(() => toast.success("Charge master downloaded"))
                    .catch((e) => toast.error(e.message))
                }
              >
                Charge Master (Excel .xlsx)
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {!isClientDetailMode && (
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="inline-flex items-center gap-1 bg-blue-50 p-1 rounded-xl border border-blue-100">
            <button
              type="button"
              onClick={() => { setReportType("STOCK"); setDetailClientKey(null); setSelectedStockId(""); setStatusFilter("ALL"); }}
              className={tabClass(reportType === "STOCK")}
            >
              <Package className="w-3.5 h-3.5" />
              <span>Stock Report</span>
            </button>
            <button
              type="button"
              onClick={() => { setReportType("DISPATCH"); setDetailClientKey(null); setStatusFilter("ALL"); }}
              className={tabClass(reportType === "DISPATCH")}
            >
              <Truck className="w-3.5 h-3.5" />
              <span>Dispatch Report</span>
            </button>
            <button
              type="button"
              onClick={() => { setReportType("PAYMENT"); setDetailClientKey(null); setSelectedStockId(""); setStatusFilter("ALL"); }}
              className={tabClass(reportType === "PAYMENT")}
            >
              <Receipt className="w-3.5 h-3.5" />
              <span>Payment Summary</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 bg-white px-3 py-1.5 rounded-lg border border-blue-100">
            <Users className="w-3.5 h-3.5 text-slate-400" />
            <span>Client:</span>
            <span className="font-bold text-[#08205c]">{selectedCustomerName}</span>
            {selectedStockId && reportType === "DISPATCH" && (
              <>
                <span className="text-blue-200">|</span>
                <Layers className="w-3.5 h-3.5 text-blue-600" />
                <span className="font-mono font-bold text-blue-700">{selectedStockId}</span>
              </>
            )}
          </div>
        </div>
      )}

      <div className="bg-white border border-blue-100 rounded-xl p-4 shadow-sm space-y-4">
        <DatePeriodFilterBar
          selectedPeriod={selectedPeriod}
          selectedYear={selectedYear}
          counts={periodCounts}
          onPeriodChange={(period) => {
            setSelectedPeriod(period);
            if (period !== "ALL") { setDateFrom(""); setDateTo(""); }
          }}
          onYearChange={(yr) => {
            setSelectedYear(yr);
            setSelectedPeriod("YEARLY");
            setDateFrom("");
            setDateTo("");
          }}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-2 border-t border-blue-50">
          {!isClientDetailMode && (
            <div>
              <label className={LBL}>Client / Customer</label>
              <Select
                value={customerId || "ALL"}
                onValueChange={(v) => { setCustomerId(v === "ALL" ? "" : v); setSelectedStockId(""); }}
              >
                <SelectTrigger className="h-9 text-xs bg-white"><SelectValue placeholder="All clients" /></SelectTrigger>
                <SelectContent className="bg-white">
                  <SelectItem value="ALL">All clients</SelectItem>
                  {(customersQ.data || []).map((c) => (
                    <SelectItem key={c.id || c._id} value={c.id || c._id}>{c.businessName || c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {reportType === "DISPATCH" && (
            <>
              <div>
                <label className={LBL}>Stock ID</label>
                <Select value={selectedStockId || "ALL"} onValueChange={(v) => setSelectedStockId(v === "ALL" ? "" : v)}>
                  <SelectTrigger className="h-9 text-xs bg-white"><SelectValue placeholder="All stocks" /></SelectTrigger>
                  <SelectContent className="bg-white max-h-60">
                    <SelectItem value="ALL">All stocks</SelectItem>
                    {clientScopedStock.map((s) => (
                      <SelectItem key={s.stockBusinessId} value={s.stockBusinessId}>
                        {s.stockBusinessId} — {s.productName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className={LBL}>Dispatch Status</label>
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="h-9 text-xs bg-white"><SelectValue placeholder="All statuses" /></SelectTrigger>
                  <SelectContent className="bg-white">
                    <SelectItem value="ALL">All statuses</SelectItem>
                    {["PENDING", "APPROVED", "DISPATCHED", "REJECTED", "CANCELLED"].map((s) => (
                      <SelectItem key={s} value={s}>{s}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </>
          )}

          {reportType === "PAYMENT" && (
            <div>
              <label className={LBL}>Payment Status</label>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="h-9 text-xs bg-white"><SelectValue placeholder="All statuses" /></SelectTrigger>
                <SelectContent className="bg-white">
                  <SelectItem value="ALL">All statuses</SelectItem>
                  {(isClientDetailMode ? ["PAID", "UNPAID", "CANCELLED"] : ["PAID", "PARTIAL", "UNPAID"]).map((s) => (
                    <SelectItem key={s} value={s}>{s}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div>
            <label className={LBL}>From Date</label>
            <Input
              type="date" className="h-9 text-xs" value={dateFrom}
              onChange={(e) => { setDateFrom(e.target.value); if (e.target.value) setSelectedPeriod("ALL"); }}
            />
          </div>

          <div>
            <label className={LBL}>To Date</label>
            <div className="flex items-center gap-2">
              <Input
                type="date" className="h-9 text-xs" value={dateTo}
                onChange={(e) => { setDateTo(e.target.value); if (e.target.value) setSelectedPeriod("ALL"); }}
              />
              <Button type="button" variant="outline" size="sm" onClick={handleReset} className="h-9 px-2.5 text-xs shrink-0" title="Reset Filters">
                <RotateCcw className="w-3.5 h-3.5" />
              </Button>
            </div>
          </div>
        </div>
      </div>

      <MetricsSection
        tally={tallySummary}
        reportType={reportType}
        isClientDetail={isClientDetailMode}
        onOpenTally={() => setTallyInfoOpen(true)}
      />

      {reportType === "PAYMENT" && isClientDetailMode ? (
        <div className="space-y-4">
          <div className="bg-white border border-blue-100 rounded-xl px-4 py-3 shadow-sm flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="font-bold text-[#08205c] flex items-center gap-2">
              <Receipt className="w-4 h-4 text-slate-600" />
              <span>Invoice-Wise Detail — {selectedCustomerName}</span>
            </div>
            <div className="font-mono text-[11px] text-slate-500">
              {activeRows.length} {activeRows.length === 1 ? "invoice" : "invoices"} • {activePeriodLabel}
            </div>
          </div>

          {isLoading ? (
            <div className="bg-white border border-blue-100 rounded-xl py-12 text-center text-xs text-slate-500">
              Loading client invoice details...
            </div>
          ) : activeRows.length === 0 ? (
            <div className="bg-white border border-blue-100 rounded-xl py-14 text-center text-xs text-slate-500">
              No invoices found for this client in the selected duration.
            </div>
          ) : (
            <div className="space-y-5">
              {pagedRows.map((inv) => {
                const halfGst = (inv.gstPercent / 2).toFixed(1);
                const halfGstAmt = +(inv.gstAmount / 2).toFixed(2);
                return (
                  <div key={inv.id} className="bg-white border border-blue-200 rounded-xl shadow-sm overflow-hidden text-xs">
                    <div className="px-4 py-3 bg-blue-50/60 border-b border-blue-100 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="font-mono text-sm font-bold text-[#08205c]">{inv.invoiceNumber}</span>
                        <span className={`inline-block px-2 py-0.5 rounded-full border text-[11px] font-semibold ${STATUS_STYLES[inv.status] || "bg-blue-50 text-slate-700 border-blue-100"}`}>
                          {inv.status}
                        </span>
                        <span className="text-[11px] text-slate-500 font-mono">
                          Bill Date: <strong className="text-slate-800">{formatDate(inv.reportDate)}</strong>
                        </span>
                        <span className="text-[11px] text-slate-500 font-mono">
                          Duration: <strong className="text-slate-800">{formatDate(inv.startInDate)}</strong> → <strong className="text-slate-800">{formatDate(inv.lastDispatchDate)}</strong>
                        </span>
                        {inv.status === "PAID" && (
                          <span className="inline-flex flex-wrap items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-[11px] font-mono text-emerald-900">
                            <span>
                              Paid: <strong>{inv.paidAt ? formatDate(inv.paidAt) : "—"}</strong>
                            </span>
                            <span>·</span>
                            <span>
                              Mode: <strong>{inv.paymentMethod || "—"}</strong>
                            </span>
                            {inv.paymentReference && (
                              <>
                                <span>·</span>
                                <span>
                                  Ref: <strong>{inv.paymentReference}</strong>
                                </span>
                              </>
                            )}
                          </span>
                        )}
                      </div>
                      <div className="font-mono font-bold text-sm text-emerald-700">
                        Grand Total: {fmtMoney(inv.grandTotal)}
                      </div>
                    </div>

                    <div className="px-4 py-3 border-b border-blue-100 bg-white grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                          Stocks in Invoice ({inv.stockIds.length})
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {inv.stockIds.length === 0 ? (
                            <span className="text-slate-400 text-[11px]">—</span>
                          ) : (
                            inv.stockIds.map((sid) => (
                              <span
                                key={sid}
                                className="inline-flex items-center px-2 py-0.5 rounded font-mono text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200"
                              >
                                {sid}
                              </span>
                            ))
                          )}
                        </div>
                      </div>

                      <div>
                        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                          Dispatch (Inv #) (Weeks) @ Rate/w ({inv.dispatchCount})
                        </div>
                        <div className="border border-blue-100 rounded overflow-x-auto bg-white">
                          {inv.dispatchesList.length === 0 ? (
                            <div className="px-3 py-2 text-slate-400 text-[11px]">—</div>
                          ) : (
                            <table className="w-full text-[11px] font-mono border-collapse">
                              <thead>
                                <tr className="bg-blue-50/60 text-[10px] text-slate-500 border-b border-blue-100">
                                  <th className="px-2.5 py-1.5 text-left font-semibold">Dispatch</th>
                                  <th className="px-2.5 py-1.5 text-left font-semibold">Inv #</th>
                                  <th className="px-2.5 py-1.5 text-center font-semibold">Weeks</th>
                                  <th className="px-2.5 py-1.5 text-right font-semibold">Rate/w</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-blue-50">
                                {inv.dispatchesList.map((d, i) => (
                                  <tr key={`${d.dispatchId}-${i}`}>
                                    <td className="px-2.5 py-1.5 font-semibold text-sky-900">{d.dispatchId}</td>
                                    <td className="px-2.5 py-1.5 text-indigo-800">{d.dispatchInvoiceNumber || "—"}</td>
                                    <td className="px-2.5 py-1.5 text-center text-slate-800">{d.weeks}w</td>
                                    <td className="px-2.5 py-1.5 text-right text-[#08205c]">{fmtMoney(d.rate)}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-[#fde047] text-[#08205c] border-b border-blue-200 text-[11px] font-bold">
                            <th className="p-2 border-r border-blue-200">Product Name</th>
                            <th className="p-2 border-r border-blue-200">Stock ID</th>
                            <th className="p-2 border-r border-blue-200">Dispatch ID</th>
                            <th className="p-2 border-r border-blue-200">Dispatch Inv #</th>
                            <th className="p-2 border-r border-blue-200 text-center">Qty / Unit</th>
                            <th className="p-2 border-r border-blue-200">Batch No</th>
                            <th className="p-2 border-r border-blue-200 text-center">In Date</th>
                            <th className="p-2 border-r border-blue-200 text-center">Out Date</th>
                            <th className="p-2 border-r border-blue-200 text-center">No of Week</th>
                            <th className="p-2 border-r border-blue-200 text-right">Rate / Week</th>
                            <th className="p-2 text-right">Amount (INR)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-blue-100">
                          {inv.items.map((it) => (
                            <tr key={it.key} className="hover:bg-blue-50/40">
                              <td className="p-2 border-r border-blue-100 font-medium text-[#08205c]">{it.productName}</td>
                              <td className="p-2 border-r border-blue-100 font-mono text-[11px]">{it.stockBusinessId}</td>
                              <td className="p-2 border-r border-blue-100 font-mono text-[11px] font-semibold text-sky-800">{it.dispatchBusinessId}</td>
                              <td className="p-2 border-r border-blue-100 font-mono text-[11px]">
                                {it.dispatchInvoiceNumber ? (
                                  <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 font-semibold">
                                    {it.dispatchInvoiceNumber}
                                  </span>
                                ) : (
                                  <span className="text-slate-400">—</span>
                                )}
                              </td>
                              <td className="p-2 border-r border-blue-100 text-center font-mono font-semibold whitespace-nowrap">
                                {fmt(it.quantity)} <span className="text-slate-500 font-normal text-[10px]">{it.unit}</span>
                              </td>
                              <td className="p-2 border-r border-blue-100 font-mono text-[11px]">{it.batchNumber}</td>
                              <td className="p-2 border-r border-blue-100 text-center font-mono text-[11px]">{formatDate(it.inDate)}</td>
                              <td className="p-2 border-r border-blue-100 text-center font-mono text-[11px]">{formatDate(it.dispatchDate)}</td>
                              <td className="p-2 border-r border-blue-100 text-center font-mono">{it.billableWeeks}</td>
                              <td className="p-2 border-r border-blue-100 text-right font-mono">{fmtMoney(it.rate)}</td>
                              <td className="p-2 text-right font-mono font-semibold">{fmtMoney(it.subtotal)}</td>
                            </tr>
                          ))}

                          <tr className="font-bold border-t border-blue-200 bg-blue-50/60">
                            <td colSpan={10} className="p-2 border-r border-blue-100">Storage Subtotal</td>
                            <td className="p-2 text-right font-mono">{fmtMoney(inv.storageSubtotal)}</td>
                          </tr>

                          {(inv.additionalCharges || []).map((c, cIdx) => (
                            <tr key={c.id || `ch-${cIdx}`} className="text-slate-700">
                              <td colSpan={10} className="p-2 border-r border-blue-100 pl-4">
                                <span className="font-medium text-[#08205c]">
                                  {(c.name || "Additional Charge").replace(/charege/i, "Charge").trim()}
                                </span>
                              </td>
                              <td className="p-2 text-right font-mono font-medium">{fmtMoney(c.amount)}</td>
                            </tr>
                          ))}

                          <tr className="font-bold border-t border-blue-200">
                            <td colSpan={10} className="p-2 border-r border-blue-100">Net Total (Pre-tax Subtotal)</td>
                            <td className="p-2 text-right font-mono">{fmtMoney(inv.netTotal)}</td>
                          </tr>

                          <tr>
                            <td colSpan={10} className="p-2 text-right border-r border-blue-100 text-slate-600">Including TAX: CGST ({halfGst}%)</td>
                            <td className="p-2 text-right font-mono text-slate-700">{fmtMoney(halfGstAmt)}</td>
                          </tr>
                          <tr>
                            <td colSpan={10} className="p-2 text-right border-r border-blue-100 text-slate-600">SGST ({halfGst}%)</td>
                            <td className="p-2 text-right font-mono text-slate-700">{fmtMoney(halfGstAmt)}</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>

                    <div className="flex items-center justify-between bg-[#10b981] text-white px-4 py-2.5 font-bold text-xs">
                      <span>INVOICE GRAND TOTAL</span>
                      <span className="font-mono text-sm">{fmtMoney(inv.grandTotal)}</span>
                    </div>
                  </div>
                );
              })}

              <div className="bg-white border border-blue-100 rounded-xl overflow-hidden shadow-sm">
                <Pagination
                  page={safePage}
                  pageCount={pageCount}
                  total={activeRows.length}
                  pageSize={pageSize}
                  onPage={setPage}
                  onPageSize={setPageSize}
                />
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white border border-blue-100 rounded-xl overflow-hidden shadow-sm">
          <div className="px-4 py-3 border-b border-blue-100 bg-blue-50/50 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="font-bold text-[#08205c] flex items-center gap-2">
              <Calendar className="w-4 h-4 text-slate-500" />
              <span>
                {reportType === "STOCK"
                  ? "Stock Report"
                  : reportType === "DISPATCH"
                  ? "Dispatch Report"
                  : "Client Payment Summary"}{" "}
                — {selectedCustomerName}
              </span>
            </div>
            <div className="font-mono text-[11px] text-slate-500">
              {activeRows.length} {activeRows.length === 1 ? "record" : "records"} • {activePeriodLabel}
            </div>
          </div>

          {isLoading ? (
            <div className="py-12 text-center text-xs text-slate-500">Loading lifecycle report data...</div>
          ) : activeRows.length === 0 ? (
            <div className="py-14 text-center text-xs text-slate-500">No records match the selected client and duration filters.</div>
          ) : (
            <>
              <GroupedTable
                groups={
                  reportType === "STOCK"
                    ? stockGroups(viewStockDispatches)
                    : reportType === "DISPATCH"
                    ? dispatchGroups(dispatchCountByStock)
                    : clientPaymentGroups((cKey) => setDetailClientKey(cKey))
                }
                rows={pagedRows}
                totalRows={activeRows}
                getKey={(r) => (reportType === "DISPATCH" ? r.rowKey : r.id)}
              />
              <Pagination
                page={safePage}
                pageCount={pageCount}
                total={activeRows.length}
                pageSize={pageSize}
                onPage={setPage}
                onPageSize={setPageSize}
              />
            </>
          )}
        </div>
      )}

      <Dialog open={tallyInfoOpen} onOpenChange={setTallyInfoOpen}>
        <DialogContent className="sm:max-w-2xl bg-white p-0 gap-0 overflow-hidden">
          <DialogHeader className="px-6 pt-6 pb-4 border-b border-blue-100 space-y-3 text-left">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-5 h-5 text-blue-600" />
              </div>
              <div className="min-w-0">
                <DialogTitle className="text-base font-bold text-[#08205c]">Figures tally and reconciliation</DialogTitle>
                <DialogDescription className="text-xs text-slate-500 mt-0.5">
                  Shows how the summary numbers add up for the filters you have selected.
                </DialogDescription>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Chip icon={reportType === "STOCK" ? Package : Truck} label="Report">
                {reportType === "STOCK" ? "Stock" : "Dispatch"}
              </Chip>
              <Chip icon={Users} label="Client">{selectedCustomerName}</Chip>
              <Chip icon={Calendar} label="Period">{activePeriodLabel}</Chip>
            </div>
          </DialogHeader>

          <div className="px-6 py-5 space-y-4 max-h-[68vh] overflow-y-auto bg-blue-50/40">
            <TallySection title="1. Requests by status" hint="Every request falls into exactly one of these groups.">
              <GridRow head cols={REQ_COLS}>
                <div>Status</div>
                <NumCell>Requests</NumCell>
                <NumCell>Quantity</NumCell>
              </GridRow>
              <GridRow cols={REQ_COLS}>
                <RowLabel dot="indigo" title="Dispatched" sub="DISPATCHED, COMPLETED" />
                <NumCell className="font-bold text-indigo-700">{fmt(t.dispatchCount)}</NumCell>
                <NumCell className="font-bold text-indigo-700">{fmt(t.dispatchQuantity)}</NumCell>
              </GridRow>
              <GridRow cols={REQ_COLS}>
                <RowLabel dot="sky" title="Approved, awaiting dispatch" sub="APPROVED" />
                <NumCell className="font-bold text-sky-700">{fmt(t.approvedAwaitingDispatchCount)}</NumCell>
                <NumCell className="font-bold text-sky-700">{fmt(t.approvedAwaitingDispatchQty)}</NumCell>
              </GridRow>
              <GridRow cols={REQ_COLS}>
                <RowLabel dot="amber" title="Pending warehouse approval" sub="PENDING" />
                <NumCell className="font-bold text-amber-700">{fmt(t.pendingApprovalCount)}</NumCell>
                <NumCell className="font-bold text-amber-700">{fmt(t.pendingApprovalQty)}</NumCell>
              </GridRow>
              <GridRow cols={REQ_COLS}>
                <RowLabel dot="rose" title="Cancelled or rejected" sub="CANCELLED, REJECTED" />
                <NumCell className="font-bold text-rose-700">{fmt(t.cancelledCount)}</NumCell>
                <NumCell className="font-bold text-rose-700">{fmt(t.cancelledQuantity)}</NumCell>
              </GridRow>
              <GridRow cols={REQ_COLS} className={`font-bold ${requestsTally ? "bg-emerald-50 text-emerald-900" : "bg-amber-50 text-amber-900"}`}>
                <div className="flex items-center gap-2">
                  {requestsTally ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <AlertTriangle className="w-4 h-4 text-amber-600" />}
                  <span>Total requests</span>
                </div>
                <NumCell>{fmt(reqTallyCount)}</NumCell>
                <NumCell>{fmt(reqTallyQty)}</NumCell>
              </GridRow>
            </TallySection>

            <TallySection
              title="2. Where the received stock went"
              hint="Received quantity = dispatched + approved + pending + available + adjustments."
            >
              <GridRow head cols={STK_COLS}>
                <div>Component</div>
                <NumCell>Quantity</NumCell>
                <NumCell>Share</NumCell>
              </GridRow>
              <GridRow cols={STK_COLS} className="bg-blue-50/60 font-bold text-[#08205c]">
                <div>Received quantity</div>
                <NumCell>{fmt(t.receiveQuantity)}</NumCell>
                <NumCell>100%</NumCell>
              </GridRow>
              {[
                { dot: "indigo", label: "Dispatched", qty: t.dispatchQuantity, tone: "text-indigo-700" },
                { dot: "sky", label: "Approved, awaiting dispatch", qty: t.approvedAwaitingDispatchQty, tone: "text-sky-700" },
                { dot: "amber", label: "Pending warehouse approval", qty: t.pendingApprovalQty, tone: "text-amber-700" },
                { dot: "emerald", label: "Currently available in stock", qty: t.currentAvailable, tone: "text-emerald-700" },
              ].map((row) => (
                <GridRow key={row.label} cols={STK_COLS}>
                  <RowLabel dot={row.dot} title={row.label} />
                  <NumCell className={`font-bold ${row.tone}`}>{fmt(row.qty)}</NumCell>
                  <NumCell className="text-slate-500">{pct(row.qty, t.receiveQuantity)}%</NumCell>
                </GridRow>
              ))}
              <GridRow cols={STK_COLS} className={variance === 0 ? "text-slate-500" : "bg-amber-50/70 text-amber-900"}>
                <div className="flex items-start gap-2.5 min-w-0">
                  <span className="mt-0.5 shrink-0">
                    {variance === 0 ? <span className="block w-2 h-2 mt-1 rounded-full bg-blue-200" /> : <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />}
                  </span>
                  <div>
                    <div className="font-medium">Adjustments or other-period difference</div>
                    <div className="text-[11px] opacity-80">Stock added or corrected outside the selected period</div>
                  </div>
                </div>
                <NumCell className="font-bold">{fmt(variance)}</NumCell>
                <NumCell>{pct(Math.abs(variance), t.receiveQuantity)}%</NumCell>
              </GridRow>
              <GridRow cols={STK_COLS} className="bg-emerald-50 font-bold text-emerald-900">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>Total accounted for</span>
                </div>
                <NumCell>{fmt(t.receiveTallySum)}</NumCell>
                <NumCell>{pct(t.receiveTallySum, t.receiveQuantity)}%</NumCell>
              </GridRow>
            </TallySection>

            <p className="text-[11px] text-slate-500 px-1">
              Cancelled and rejected requests are not deducted from stock, so they do not appear in section 2.
              Total requested: <strong className="text-slate-700">{fmt(t.requestCount)}</strong> requests, {fmt(t.requestQuantity)} qty.
              Total approved (including dispatched): <strong className="text-slate-700">{fmt(t.approvedCount)}</strong> requests, {fmt(t.approvedQuantity)} qty.
            </p>
          </div>

          <div className="px-6 py-3 border-t border-blue-100 bg-white flex items-center justify-between gap-3">
            <span className="text-[11px] text-slate-500">
              {variance === 0 ? "Received stock is fully accounted for." : `${fmt(Math.abs(variance))} units are not explained by requests in this view.`}
            </span>
            <Button type="button" onClick={() => setTallyInfoOpen(false)} className="h-9 px-5 text-xs font-semibold bg-[#1d4ed8] text-white hover:bg-[#1e40af]">
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default ReportsPage;