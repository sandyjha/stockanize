import React, { useState, useMemo, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import API from "@/lib/api";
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
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import {
  FileSpreadsheet, FileText, Download, RotateCcw, Package, Truck, Users,
  Calendar, Layers, Info, CheckCircle2, AlertTriangle,
} from "lucide-react";
import { toast } from "sonner";

/* ============================ helpers ============================ */

const fmt = (n) => Number(n || 0).toLocaleString("en-IN");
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

/* Column totals: a column is summed when it defines `total(rows)`. Used by web, PDF and CSV. */
const commonUnit = (rows) => {
  const units = new Set(rows.map((r) => r.unit));
  return units.size === 1 ? Array.from(units)[0] : "";
};
const totalText = (c, rows) => {
  if (!c.total) return "";
  const v = c.total(rows);
  if (typeof v === "string") return v;
  return c.align === "right" ? `${fmt(v)} ${commonUnit(rows)}`.trim() : fmt(v);
};

/* Same stage / summary figures as the on-screen cards, shared by CSV and PDF */
const stageDefs = (t) => [
  { title: "Requested", color: "#b45309", bar: "#f59e0b", count: t.requestCount, qty: t.requestQuantity, note: `${fmt(t.pendingApprovalQty)} pending` },
  { title: "Approved", color: "#0369a1", bar: "#0ea5e9", count: t.approvedCount, qty: t.approvedQuantity, note: `${fmt(t.approvedAwaitingDispatchQty)} awaiting dispatch` },
  { title: "Dispatched", color: "#4338ca", bar: "#6366f1", count: t.dispatchCount, qty: t.dispatchQuantity, note: "" },
  { title: "Cancelled / rejected", color: "#be123c", bar: "#f43f5e", count: t.cancelledCount, qty: t.cancelledQuantity, note: "not deducted" },
];

const baseStatDefs = (t, reportType) => [
  { label: reportType === "STOCK" ? "Stocks / batches" : "Stocks involved", value: `${fmt(t.stockCount)} / ${fmt(t.stockBatchCount)}` },
  { label: "Received quantity", value: fmt(t.receiveQuantity) },
  { label: "Currently available", value: fmt(t.currentAvailable), sub: `${fmt(t.freeUnallocatedStock)} free to allocate` },
  {
    label: "Needs action",
    value: fmt(t.pendingApprovalCount + t.approvedAwaitingDispatchCount),
    sub: `${fmt(t.pendingApprovalCount)} to approve, ${fmt(t.approvedAwaitingDispatchCount)} to dispatch`,
  },
];

const csvSummary = (t, reportType) => [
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

const PDF_STATUS = {
  PENDING: ["#fffbeb", "#92400e", "#fde68a"],
  APPROVED: ["#f0f9ff", "#075985", "#bae6fd"],
  DISPATCHED: ["#eef2ff", "#3730a3", "#c7d2fe"],
  COMPLETED: ["#ecfdf5", "#065f46", "#a7f3d0"],
  REJECTED: ["#fff1f2", "#9f1239", "#fecdd3"],
  CANCELLED: ["#fff1f2", "#9f1239", "#fecdd3"],
};

function openStructuredPdfWindow({ title, subtitle, clientName, periodText, warehouseName, tally: t, reportType, groups, rows }) {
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

  const statsHtml = baseStatDefs(t, reportType)
    .map((x) => `<div class="stat"><div class="sl">${esc(x.label)}</div><div class="sv">${esc(x.value)}</div>${x.sub ? `<div class="ss">${esc(x.sub)}</div>` : ""}</div>`)
    .join("");

  const stagesHtml = stageDefs(t)
    .map(
      (x) => `<div class="stage"><div class="st"><i style="background:${x.bar}"></i>${esc(x.title)}</div>
<div class="sg"><div><div class="sl">Requests</div><div class="sn" style="color:${x.color}">${fmt(x.count)}</div></div>
<div><div class="sl">Quantity</div><div class="sn">${fmt(x.qty)}</div></div></div>
<div class="bar"><b style="width:${pct(x.qty, t.receiveQuantity)}%;background:${x.bar}"></b></div>
<div class="sf"><span>${pct(x.qty, t.receiveQuantity)}% of received</span><span>${esc(x.note)}</span></div></div>`
    )
    .join("");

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
              const val = String(c.text(r) ?? "");
              let inner = esc(val);
              if (c.badge) {
                const [bg, fg, bd] = PDF_STATUS[val] || ["#f8fafc", "#334155", "#e2e8f0"];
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
.footer{margin-top:10px;padding-top:6px;border-top:1px solid #d4d4d8;display:flex;justify-content:space-between;font-size:8px;color:#71717a}
</style></head><body>
<div class="header"><div>
<div class="brand">Stockanize — ${esc(warehouseName || "Warehouse Operations")}</div>
<div class="brand-sub">${esc(subtitle)}</div></div>
<div><div class="report-title">${esc(title)}</div>
<div class="report-meta">Client: <strong>${esc(clientName)}</strong> | Period: <strong>${esc(periodText)}</strong><br/>
Generated: ${esc(generatedOn)} | Total Records: ${rows.length}</div></div></div>
<div class="stats">${statsHtml}</div>
<div class="stages">${stagesHtml}</div>
<table><thead><tr>${groupHead}</tr><tr>${subHead}</tr></thead><tbody>${body}</tbody><tfoot>${foot}</tfoot></table>
<div class="footer"><span>System-Generated Warehouse Lifecycle Audit Report (Stock → Request → Approval → Dispatch → Invoice)</span><span>Authorized Warehouse Copy</span></div>
<script>window.onload=function(){setTimeout(function(){window.print();},250);};</script>
</body></html>`;

  w.document.open();
  w.document.write(html);
  w.document.close();
}

/* ====================== metrics cards (new) ====================== */

const TONES = {
  amber: { bar: "bg-amber-500", text: "text-amber-700", dot: "bg-amber-500" },
  sky: { bar: "bg-sky-500", text: "text-sky-700", dot: "bg-sky-500" },
  indigo: { bar: "bg-indigo-500", text: "text-indigo-700", dot: "bg-indigo-500" },
  rose: { bar: "bg-rose-500", text: "text-rose-700", dot: "bg-rose-500" },
};

function StageCard({ title, tone, count, qty, received, note }) {
  const t = TONES[tone];
  return (
    <div className="bg-white border border-zinc-200 rounded-xl shadow-sm overflow-hidden flex flex-col">
      <div className="flex items-center gap-2 px-4 pt-3.5">
        <span className={`w-2 h-2 rounded-full ${t.dot}`} />
        <span className="text-xs font-semibold text-zinc-800">{title}</span>
      </div>
      <div className="grid grid-cols-2 divide-x divide-zinc-100 py-3">
        <div className="px-4">
          <div className="text-[11px] text-zinc-500">Requests</div>
          <div className={`text-2xl font-bold font-mono tabular-nums ${t.text}`}>{fmt(count)}</div>
        </div>
        <div className="px-4">
          <div className="text-[11px] text-zinc-500">Quantity</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-zinc-950">{fmt(qty)}</div>
        </div>
      </div>
      <div className="mt-auto px-4 pb-3.5 space-y-1.5">
        <div className="h-1.5 rounded-full bg-zinc-100 overflow-hidden">
          <div className={`h-full ${t.bar}`} style={{ width: `${pct(qty, received)}%` }} />
        </div>
        <div className="flex justify-between text-[11px] text-zinc-500">
          <span>{pct(qty, received)}% of received</span>
          {note && <span className="font-medium text-zinc-600">{note}</span>}
        </div>
      </div>
    </div>
  );
}

function BaseStat({ label, value, sub }) {
  return (
    <div className="px-4 py-3">
      <div className="text-[11px] text-zinc-500">{label}</div>
      <div className="text-xl font-bold font-mono tabular-nums text-zinc-950">{value}</div>
      {sub && <div className="text-[11px] text-zinc-500 mt-0.5">{sub}</div>}
    </div>
  );
}

function MetricsSection({ tally: t, reportType, onOpenTally }) {
  const received = t.receiveQuantity;
  return (
    <section className="space-y-3" aria-label="Summary">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-zinc-900">Summary</h2>
        <button type="button" onClick={onOpenTally} className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:underline">
          <Info className="w-3.5 h-3.5" />
          <span>How figures tally</span>
        </button>
      </div>

      <div className="bg-white border border-zinc-200 rounded-xl shadow-sm grid grid-cols-2 sm:grid-cols-4 divide-x divide-zinc-100">
        <BaseStat label={reportType === "STOCK" ? "Stocks / batches" : "Stocks involved"} value={`${fmt(t.stockCount)} / ${fmt(t.stockBatchCount)}`} />
        <BaseStat label="Received quantity" value={fmt(received)} />
        <BaseStat label="Currently available" value={fmt(t.currentAvailable)} sub={`${fmt(t.freeUnallocatedStock)} free to allocate`} />
        <BaseStat
          label="Needs action"
          value={fmt(t.pendingApprovalCount + t.approvedAwaitingDispatchCount)}
          sub={`${fmt(t.pendingApprovalCount)} to approve, ${fmt(t.approvedAwaitingDispatchCount)} to dispatch`}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <StageCard title="Requested" tone="amber" received={received} count={t.requestCount} qty={t.requestQuantity} note={`${fmt(t.pendingApprovalQty)} pending`} />
        <StageCard title="Approved" tone="sky" received={received} count={t.approvedCount} qty={t.approvedQuantity} note={`${fmt(t.approvedAwaitingDispatchQty)} awaiting dispatch`} />
        <StageCard title="Dispatched" tone="indigo" received={received} count={t.dispatchCount} qty={t.dispatchQuantity} />
        <StageCard title="Cancelled / rejected" tone="rose" received={received} count={t.cancelledCount} qty={t.cancelledQuantity} note="not deducted" />
      </div>
    </section>
  );
}

/* ================= grouped-column tables (new) ================= */

const BORDER = "border-l border-zinc-200";
const TH = "px-3 py-2.5 text-[11px] font-semibold text-zinc-500 whitespace-nowrap";
const ALIGN = { right: "text-right", center: "text-center" };

function Qty({ value, unit, className = "" }) {
  return (
    <span className={`font-mono tabular-nums ${className}`}>
      {fmt(value)} <span className="text-[10px] text-zinc-400 font-normal">{unit}</span>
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
                isLabel ? "text-zinc-900" : g.tone || "text-zinc-900"
              }`}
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
        <thead className="bg-zinc-50 border-b border-zinc-200">
          <tr className="border-b border-zinc-200">
            {groups.map((g, gi) => (
              <th key={g.label} colSpan={g.cols.length} className={`px-3 py-2 text-center text-xs font-bold ${gi ? BORDER : ""} ${g.tone || "text-zinc-800"}`}>
                {g.label}
              </th>
            ))}
          </tr>
          <tr>
            {groups.flatMap((g, gi) =>
              g.cols.map((c, ci) => (
                <th key={`${g.label}-${c.h}-${ci}`} className={`${TH} ${ALIGN[c.align] || ""} ${gi && ci === 0 ? BORDER : ""}`}>
                  {c.h}
                </th>
              ))
            )}
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-100">
          {rows.map((r) => (
            <tr key={getKey(r)} className="hover:bg-zinc-50/80">
              {groups.flatMap((g, gi) =>
                g.cols.map((c, ci) => (
                  <td key={`${g.label}-${c.h}-${ci}`} className={`px-3 py-3 whitespace-nowrap ${ALIGN[c.align] || ""} ${gi && ci === 0 ? BORDER : ""}`}>
                    {c.cell(r)}
                  </td>
                ))
              )}
            </tr>
          ))}
        </tbody>
        <tfoot className="border-t-2 border-zinc-300">
          {paged && totalRow(`Page total (${rows.length})`, rows, "bg-zinc-50 border-b border-zinc-200")}
          {totalRow(paged ? `Grand total (${totalRows.length})` : `Total (${totalRows.length})`, totalRows, "bg-zinc-100")}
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
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-zinc-200 bg-zinc-50/70 text-xs text-zinc-600">
      <div className="flex flex-wrap items-center gap-4">
        <span>
          Showing <strong className="text-zinc-900">{from}–{to}</strong> of <strong className="text-zinc-900">{total}</strong>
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
            <span key={`gap-${i}`} className="px-1.5 text-zinc-400">…</span>
          ) : (
            <button
              key={p}
              type="button"
              onClick={() => onPage(p)}
              aria-current={p === page ? "page" : undefined}
              className={`h-8 min-w-8 px-2 rounded-md border text-xs font-semibold ${
                p === page ? "bg-zinc-950 text-white border-zinc-950" : "bg-white border-zinc-200 text-zinc-700 hover:bg-zinc-100"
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

/* One column definition drives the portal table, the CSV and the PDF.
   cell = on-screen JSX, text = printed text, csv = raw value (defaults to text). */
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
const textCol = (h, get, cls, align) => ({ h, align, cell: (r) => <span className={cls}>{get(r)}</span>, text: get });
const dateCol = (h, key, cls) => textCol(h, (r) => formatDate(r[key]), cls);
const unitCol = { h: "Unit", csvOnly: true, cell: () => null, text: (r) => r.unit, total: commonUnit };

const STATUS_STYLES = {
  PENDING: "bg-amber-50 text-amber-800 border-amber-200",
  APPROVED: "bg-sky-50 text-sky-800 border-sky-200",
  DISPATCHED: "bg-indigo-50 text-indigo-800 border-indigo-200",
  COMPLETED: "bg-emerald-50 text-emerald-800 border-emerald-200",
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
      textCol("Batch", (r) => r.batchNumber, "font-mono text-zinc-700"),
      textCol("Client", (r) => r.customerName, "font-medium text-zinc-900"),
      {
        h: "Product",
        cell: (r) => (
          <>
            <div className="font-semibold text-zinc-900">{r.productName}</div>
            <div className="text-[11px] text-zinc-500">{r.companyName}</div>
          </>
        ),
        text: (r) => `${r.productName} (${r.companyName})`,
      },
      unitCol,
    ],
  },
  { label: "Received", cols: [qtyCol("Qty", "totalReceivedQty", "text-zinc-900 font-semibold")] },
  { label: "Requested", tone: "text-amber-700", pdfColor: "#b45309", cols: [countCol("Count", "requestCount", "text-amber-700"), qtyCol("Qty", "totalRequestedQty", "text-amber-700")] },
  { label: "Approved", tone: "text-sky-700", pdfColor: "#0369a1", cols: [countCol("Count", "approvedCount", "text-sky-700"), qtyCol("Qty", "approvedQty", "text-sky-700")] },
  { label: "Dispatched", tone: "text-indigo-700", pdfColor: "#4338ca", cols: [countCol("Count", "dispatchCount", "text-indigo-700"), qtyCol("Qty", "dispatchedQty", "text-indigo-700")] },
  { label: "Cancelled", tone: "text-rose-700", pdfColor: "#be123c", cols: [countCol("Count", "cancelledCount", "text-rose-700"), qtyCol("Qty", "cancelledQty", "text-rose-700")] },
  { label: "Balance", tone: "text-emerald-700", pdfColor: "#047857", cols: [qtyCol("Available", "availableQty", "text-emerald-700 font-bold")] },
  {
    label: "Closing",
    cols: [
      dateCol("Created", "createdDate", "font-mono text-zinc-600"),
      dateCol("Final dispatch", "finalDispatchDate", "font-mono text-zinc-700"),
      textCol("Invoice", (r) => r.billingInvoices, "font-mono text-[11px] text-emerald-700 font-semibold"),
    ],
  },
];

const dispatchGroups = (countByStock) => [
  {
    label: "Dispatch",
    cols: [
      textCol("Dispatch ID", (r) => r.dispatchBusinessId, "font-mono font-bold text-zinc-900"),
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
        cell: (r) => <span className="font-mono font-bold text-zinc-800">{countByStock.get(r.stockBusinessId) || 1}</span>,
        text: (r) => String(countByStock.get(r.stockBusinessId) || 1),
        csv: (r) => countByStock.get(r.stockBusinessId) || 1,
      },
      {
        h: "Client and product",
        cell: (r) => (
          <>
            <div className="font-semibold text-zinc-900">{r.customerName}</div>
            <div className="text-[11px] text-zinc-500">{r.productName}, {r.companyName} (batch {r.batchNumber})</div>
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
        // available stock repeats on every dispatch line of the same stock, so count each stock once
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
      dateCol("Requested", "requestedDate", "font-mono text-zinc-600"),
      dateCol("Expected", "expectedDate", "font-mono text-zinc-600"),
      dateCol("Approved", "approvedDate", "font-mono text-zinc-600"),
      dateCol("Dispatched", "dispatchedDate", "font-mono font-semibold text-zinc-800"),
    ],
  },
  {
    label: "Status",
    cols: [
      {
        h: "Status", badge: true,
        cell: (r) => (
          <span className={`inline-block px-2 py-0.5 rounded-full border text-[11px] font-semibold ${STATUS_STYLES[r.status] || "bg-zinc-50 text-zinc-700 border-zinc-200"}`}>
            {r.status}
          </span>
        ),
        text: (r) => r.status,
      },
    ],
  },
];

/* ===================== tally dialog helpers ===================== */

const DOT = {
  indigo: "bg-indigo-500", sky: "bg-sky-500", amber: "bg-amber-500",
  rose: "bg-rose-500", emerald: "bg-emerald-500", zinc: "bg-zinc-400",
};

function TallySection({ title, hint, children }) {
  return (
    <section className="rounded-xl border border-zinc-200 bg-white overflow-hidden shadow-sm">
      <div className="px-4 py-3 border-b border-zinc-200 bg-zinc-50">
        <h3 className="text-sm font-semibold text-zinc-900">{title}</h3>
        {hint && <p className="text-xs text-zinc-500 mt-0.5">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

function GridRow({ cols, head, className = "", children }) {
  return (
    <div
      className={`grid ${cols} items-center gap-3 px-4 ${
        head ? "py-2 text-[11px] font-semibold text-zinc-500 border-b border-zinc-100" : "py-2.5 text-xs border-b border-zinc-100 last:border-b-0"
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
      <span className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${DOT[dot] || DOT.zinc}`} />
      <div className="min-w-0">
        <div className="font-medium text-zinc-900">{title}</div>
        {sub && <div className="text-[11px] text-zinc-500 font-mono">{sub}</div>}
      </div>
    </div>
  );
}

function Chip({ icon: Icon, label, children }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-[11px] text-zinc-600">
      {Icon && <Icon className="w-3 h-3 text-zinc-400" />}
      <span>{label}</span>
      <strong className="font-semibold text-zinc-900">{children}</strong>
    </span>
  );
}

const LBL = "block text-[11px] font-semibold text-zinc-500 uppercase tracking-wider mb-1";

/* ============================== page ============================== */

export function ReportsPage() {
  const [reportType, setReportType] = useState("STOCK"); // "STOCK" | "DISPATCH"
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

  const periodCounts = useMemo(() => {
    const map = {};
    DATE_PERIOD_OPTIONS.forEach((opt) => {
      map[opt.key] =
        reportType === "STOCK"
          ? clientScopedStock.filter((r) => matchesDatePeriod(r.createdDate, opt.key, selectedYear)).length
          : clientScopedDispatch.filter((r) => matchesDatePeriod(r.requestedDate, opt.key, selectedYear)).length;
    });
    return map;
  }, [reportType, clientScopedStock, clientScopedDispatch, selectedYear]);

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

  const activeRows = reportType === "STOCK" ? filteredStockRows : filteredDispatchRows;
  const pageCount = Math.max(1, Math.ceil(activeRows.length / pageSize));
  const safePage = Math.min(page, pageCount);
  const pagedRows = useMemo(
    () => activeRows.slice((safePage - 1) * pageSize, safePage * pageSize),
    [activeRows, safePage, pageSize]
  );

  // go back to page 1 whenever the filters or page size change
  useEffect(() => {
    setPage(1);
  }, [reportType, customerId, selectedStockId, selectedPeriod, selectedYear, dateFrom, dateTo, statusFilter, pageSize]);
  const isLoading = inventoryQ.isLoading || dispatchesQ.isLoading || invoicesQ.isLoading;

  const selectedCustomerName = useMemo(() => {
    if (!customerId) return "All Clients";
    return customerMap.get(customerId) || "Selected Client";
  }, [customerId, customerMap]);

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
    let b; // base figures, differ by report type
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

    const common = [
      { label: "Request Count", value: b.requestCount, subLabel: `Request Qty: ${fmt(b.requestQuantity)}` },
      { label: "Request Quantity", value: b.requestQuantity, subLabel: `${b.requestCount} requests • ${fmt(b.pendingApprovalQty)} pending qty` },
      { label: "Approved Count", value: b.approvedCount, subLabel: `Approved Qty: ${fmt(b.approvedQuantity)}` },
      { label: "Approved Quantity", value: b.approvedQuantity, subLabel: `${b.approvedCount} approved • ${fmt(b.approvedAwaitingDispatchQty)} awaiting dispatch` },
      { label: "Dispatch Count", value: b.dispatchCount, subLabel: `Dispatch Qty: ${fmt(b.dispatchQuantity)}` },
      { label: "Dispatch Quantity", value: b.dispatchQuantity, subLabel: `${b.dispatchCount} dispatches completed` },
      { label: "Cancelled Count", value: b.cancelledCount, subLabel: `Cancelled Qty: ${fmt(b.cancelledQuantity)}` },
      { label: "Cancelled Quantity", value: b.cancelledQuantity, subLabel: `${b.cancelledCount} cancelled / rejected` },
      { label: "Current Available", value: b.currentAvailable, subLabel: `Net Free: ${fmt(freeUnallocatedStock)}` },
    ];
    const stockOnly = [
      { label: "Stock / Batch Count", value: `${b.stockCount} / ${b.stockBatchCount}`, subLabel: `Receive Qty: ${fmt(b.receiveQuantity)}` },
      { label: "Stock Total Qnty / Receive Quantity", value: b.receiveQuantity, subLabel: `${b.stockCount} stocks • ${fmt(b.currentAvailable)} available` },
    ];

    return {
      ...b,
      freeUnallocatedStock,
      adjustmentOrOtherDifference,
      receiveTallySum,
      cards: reportType === "STOCK" ? [...stockOnly, ...common] : common,
    };
  }, [reportType, filteredStockRows, filteredDispatchRows]);

  const handleReset = () => {
    setCustomerId("");
    setSelectedStockId("");
    setSelectedPeriod("ALL");
    setSelectedYear(new Date().getFullYear());
    setDateFrom("");
    setDateTo("");
    setStatusFilter("ALL");
  };

  const reportGroups = () => (reportType === "STOCK" ? stockGroups(() => {}) : dispatchGroups(dispatchCountByStock));

  const handleDownloadCsv = () => {
    const isStock = reportType === "STOCK";
    if (activeRows.length === 0) {
      toast.error(`No ${isStock ? "stock" : "dispatch"} records available to export`);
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
      .map((c, i) => (i === 0 ? `TOTAL (${activeRows.length})` : c.total ? c.total(activeRows) : ""));

    downloadCsvRows(`${isStock ? "stock" : "dispatch"}_report_${slugClient}_${periodSlug}.csv`, [
      [isStock ? "STOCK REPORT" : "DISPATCH REPORT"],
      ["Client", selectedCustomerName],
      ["Period", activePeriodLabel],
      ["Generated", new Date().toLocaleString("en-IN")],
      ["Total records", activeRows.length],
      [],
      ...csvSummary(tallySummary, reportType),
      [],
      groupRow,
      headRow,
      ...dataRows,
      totalRow,
    ]);
    toast.success(`${isStock ? "Stock" : "Dispatch"} Report CSV downloaded`);
  };

  const handleDownloadPdf = () => {
    if (activeRows.length === 0) {
      toast.error("No records available to generate PDF");
      return;
    }
    const isStock = reportType === "STOCK";
    openStructuredPdfWindow({
      title: isStock ? "STOCK REPORT" : "DISPATCH REPORT",
      subtitle: isStock
        ? "Stock Created → Client Request → Warehouse Approval → Dispatched → Finalized Invoice"
        : "Dispatch Request & Fulfillment Tracking Linked to Stock Batch",
      clientName: selectedCustomerName,
      periodText: activePeriodLabel,
      warehouseName: warehouseQ.data?.name || "Warehouse & Logistics Operations",
      tally: tallySummary,
      reportType,
      groups: visibleGroups(reportGroups()),
      rows: activeRows,
    });
  };

  const viewStockDispatches = (r) => {
    setSelectedStockId(r.stockBusinessId);
    setReportType("DISPATCH");
  };

  const t = tallySummary;
  const reqTallyCount = t.dispatchCount + t.approvedAwaitingDispatchCount + t.pendingApprovalCount + t.cancelledCount;
  const reqTallyQty = t.dispatchQuantity + t.approvedAwaitingDispatchQty + t.pendingApprovalQty + t.cancelledQuantity;
  const requestsTally = reqTallyCount === t.requestCount && reqTallyQty === t.requestQuantity;
  const variance = t.adjustmentOrOtherDifference;
  const REQ_COLS = "grid-cols-[minmax(0,1fr)_72px_104px]";
  const STK_COLS = "grid-cols-[minmax(0,1fr)_104px_56px]";
  const tabClass = (active) =>
    `inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition ${
      active ? "bg-zinc-950 text-white shadow-sm" : "text-zinc-600 hover:text-zinc-950"
    }`;

  return (
    <div className="space-y-6 pb-12" data-testid="reports-page">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <PageHeader
          title="Warehouse Lifecycle Reports"
          subtitle="Structured audit reports tracking Stock Creation → Client Dispatch Request → Warehouse Approval → Final Dispatch & Invoice."
        />
        <div className="flex items-center gap-2 shrink-0">
          <Button
            type="button" variant="outline" size="icon" onClick={() => setTallyInfoOpen(true)}
            className="h-9 w-9 border-zinc-300 text-zinc-700 hover:bg-zinc-100"
            title="Live Tally & Reconciliation" aria-label="Live Tally & Reconciliation"
          >
            <Info className="w-4 h-4 text-blue-600" />
          </Button>
          <Button type="button" variant="outline" onClick={handleDownloadPdf} className="h-9 px-3.5 text-xs font-semibold gap-1.5 border-zinc-300">
            <FileText className="w-4 h-4 text-rose-600" />
            <span>Download PDF</span>
          </Button>
          <Button type="button" onClick={handleDownloadCsv} className="h-9 px-4 text-xs font-semibold gap-1.5 bg-zinc-950 text-white hover:bg-zinc-800">
            <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
            <span>Download CSV</span>
            <Download className="w-3.5 h-3.5 ml-0.5" />
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex items-center gap-1 bg-zinc-100 p-1 rounded-xl border border-zinc-200">
          <button type="button" onClick={() => { setReportType("STOCK"); setSelectedStockId(""); }} className={tabClass(reportType === "STOCK")}>
            <Package className="w-3.5 h-3.5" />
            <span>Stock Report</span>
          </button>
          <button type="button" onClick={() => setReportType("DISPATCH")} className={tabClass(reportType === "DISPATCH")}>
            <Truck className="w-3.5 h-3.5" />
            <span>Dispatch Report</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-600 bg-white px-3 py-1.5 rounded-lg border border-zinc-200">
          <Users className="w-3.5 h-3.5 text-zinc-400" />
          <span>Client:</span>
          <span className="font-bold text-zinc-900">{selectedCustomerName}</span>
          {selectedStockId && (
            <>
              <span className="text-zinc-300">|</span>
              <Layers className="w-3.5 h-3.5 text-blue-600" />
              <span className="font-mono font-bold text-blue-700">{selectedStockId}</span>
            </>
          )}
        </div>
      </div>

      <div className="bg-white border border-zinc-200 rounded-xl p-4 shadow-sm space-y-4">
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

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-2 border-t border-zinc-100">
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

      <MetricsSection tally={tallySummary} reportType={reportType} onOpenTally={() => setTallyInfoOpen(true)} />

      <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden shadow-sm">
        <div className="px-4 py-3 border-b border-zinc-200 bg-zinc-50/70 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="font-bold text-zinc-900 flex items-center gap-2">
            <Calendar className="w-4 h-4 text-zinc-500" />
            <span>{reportType === "STOCK" ? "Stock Report" : "Dispatch Report"} — {selectedCustomerName}</span>
          </div>
          <div className="font-mono text-[11px] text-zinc-500">
            {activeRows.length} {activeRows.length === 1 ? "record" : "records"} • {activePeriodLabel}
          </div>
        </div>

        {isLoading ? (
          <div className="py-12 text-center text-xs text-zinc-500">Loading lifecycle report data...</div>
        ) : activeRows.length === 0 ? (
          <div className="py-14 text-center text-xs text-zinc-500">No records match the selected client and duration filters.</div>
        ) : (
          <>
            <GroupedTable
              groups={reportType === "STOCK" ? stockGroups(viewStockDispatches) : dispatchGroups(dispatchCountByStock)}
              rows={pagedRows}
              totalRows={activeRows}
              getKey={(r) => (reportType === "STOCK" ? r.id : r.rowKey)}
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

      <Dialog open={tallyInfoOpen} onOpenChange={setTallyInfoOpen}>
        <DialogContent className="sm:max-w-2xl bg-white p-0 gap-0 overflow-hidden">
          <DialogHeader className="px-6 pt-6 pb-4 border-b border-zinc-200 space-y-3 text-left">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-5 h-5 text-blue-600" />
              </div>
              <div className="min-w-0">
                <DialogTitle className="text-base font-bold text-zinc-950">Figures tally and reconciliation</DialogTitle>
                <DialogDescription className="text-xs text-zinc-500 mt-0.5">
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

          <div className="px-6 py-5 space-y-4 max-h-[68vh] overflow-y-auto bg-zinc-50/50">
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
              <GridRow cols={STK_COLS} className="bg-zinc-50 font-bold text-zinc-950">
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
                  <NumCell className="text-zinc-500">{pct(row.qty, t.receiveQuantity)}%</NumCell>
                </GridRow>
              ))}
              <GridRow cols={STK_COLS} className={variance === 0 ? "text-zinc-500" : "bg-amber-50/70 text-amber-900"}>
                <div className="flex items-start gap-2.5 min-w-0">
                  <span className="mt-0.5 shrink-0">
                    {variance === 0 ? <span className="block w-2 h-2 mt-1 rounded-full bg-zinc-300" /> : <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />}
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

            <p className="text-[11px] text-zinc-500 px-1">
              Cancelled and rejected requests are not deducted from stock, so they do not appear in section 2.
              Total requested: <strong className="text-zinc-700">{fmt(t.requestCount)}</strong> requests, {fmt(t.requestQuantity)} qty.
              Total approved (including dispatched): <strong className="text-zinc-700">{fmt(t.approvedCount)}</strong> requests, {fmt(t.approvedQuantity)} qty.
            </p>
          </div>

          <div className="px-6 py-3 border-t border-zinc-200 bg-white flex items-center justify-between gap-3">
            <span className="text-[11px] text-zinc-500">
              {variance === 0 ? "Received stock is fully accounted for." : `${fmt(Math.abs(variance))} units are not explained by requests in this view.`}
            </span>
            <Button type="button" onClick={() => setTallyInfoOpen(false)} className="h-9 px-5 text-xs font-semibold bg-zinc-950 text-white hover:bg-zinc-800">
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default ReportsPage;