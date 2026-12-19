import React from "react";

const fmt = (n) => Number(n || 0).toLocaleString("en-IN");
const pct = (part, whole) => (whole > 0 ? Math.min(100, Math.round((part / whole) * 100)) : 0);

/* ------------------------------------------------------------------ */
/* 1. METRICS: built from the existing `tallySummary` object           */
/* ------------------------------------------------------------------ */

const TONES = {
  amber:   { bar: "bg-amber-500",   text: "text-amber-700",   dot: "bg-amber-500" },
  sky:     { bar: "bg-sky-500",     text: "text-sky-700",     dot: "bg-sky-500" },
  indigo:  { bar: "bg-indigo-500",  text: "text-indigo-700",  dot: "bg-indigo-500" },
  rose:    { bar: "bg-rose-500",    text: "text-rose-700",    dot: "bg-rose-500" },
  emerald: { bar: "bg-emerald-500", text: "text-emerald-700", dot: "bg-emerald-500" },
};

function StageCard({ title, tone, count, qty, received, note }) {
  const t = TONES[tone];
  return (
    <div className="bg-white border border-blue-100 rounded-xl shadow-sm overflow-hidden flex flex-col">
      <div className="flex items-center gap-2 px-4 pt-3.5">
        <span className={`w-2 h-2 rounded-full ${t.dot}`} />
        <span className="text-xs font-semibold text-[#08205c]">{title}</span>
      </div>

      {/* Count | Quantity side by side: one card per stage, no duplicate cards */}
      <div className="grid grid-cols-2 divide-x divide-blue-50 px-0 py-3">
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

export function MetricsSection({ tally, reportType, onOpenTally }) {
  const received = tally.receiveQuantity;
  return (
    <section className="space-y-3" aria-label="Summary">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-[#08205c]">Summary</h2>
        <button
          type="button"
          onClick={onOpenTally}
          className="text-xs font-semibold text-[#1d4ed8] hover:underline"
        >
          How figures tally
        </button>
      </div>

      {/* Row 1: where the stock stands */}
      <div className="bg-white border border-blue-100 rounded-xl shadow-sm grid grid-cols-2 sm:grid-cols-4 divide-x divide-blue-50">
        <BaseStat
          label={reportType === "STOCK" ? "Stocks / batches" : "Stocks involved"}
          value={`${fmt(tally.stockCount)} / ${fmt(tally.stockBatchCount)}`}
        />
        <BaseStat label="Received quantity" value={fmt(received)} />
        <BaseStat
          label="Currently available"
          value={fmt(tally.currentAvailable)}
          sub={`${fmt(tally.freeUnallocatedStock)} free to allocate`}
        />
        <BaseStat
          label="Needs action"
          value={fmt(tally.pendingApprovalCount + tally.approvedAwaitingDispatchCount)}
          sub={`${fmt(tally.pendingApprovalCount)} to approve, ${fmt(tally.approvedAwaitingDispatchCount)} to dispatch`}
        />
      </div>

      {/* Row 2: lifecycle stages, in order */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <StageCard
          title="Requested" tone="amber" received={received}
          count={tally.requestCount} qty={tally.requestQuantity}
          note={`${fmt(tally.pendingApprovalQty)} pending`}
        />
        <StageCard
          title="Approved" tone="sky" received={received}
          count={tally.approvedCount} qty={tally.approvedQuantity}
          note={`${fmt(tally.approvedAwaitingDispatchQty)} awaiting dispatch`}
        />
        <StageCard
          title="Dispatched" tone="indigo" received={received}
          count={tally.dispatchCount} qty={tally.dispatchQuantity}
        />
        <StageCard
          title="Cancelled / rejected" tone="rose" received={received}
          count={tally.cancelledCount} qty={tally.cancelledQuantity}
          note="not deducted"
        />
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* 2. TABLES: grouped column headers (colSpan) with Count | Qty pairs  */
/* ------------------------------------------------------------------ */

const GROUP_BORDER = "border-l border-blue-100";
const th = "px-3 py-2.5 text-[11px] font-semibold text-slate-600 whitespace-nowrap";
const td = "px-3 py-3 whitespace-nowrap";

function GroupHead({ children, span, tone }) {
  return (
    <th colSpan={span} className={`px-3 py-2 text-center text-xs font-bold ${GROUP_BORDER} ${tone || "text-[#08205c]"}`}>
      {children}
    </th>
  );
}

function Qty({ value, unit, className = "" }) {
  return (
    <span className={`font-mono tabular-nums ${className}`}>
      {fmt(value)} <span className="text-[10px] text-slate-400 font-normal">{unit}</span>
    </span>
  );
}

export function StockTable({ rows, formatDate, onViewDispatches }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs">
        <thead className="bg-blue-50/70 border-b border-blue-100">
          <tr className="border-b border-blue-100">
            <GroupHead span={4}>Stock</GroupHead>
            <GroupHead span={1}>Received</GroupHead>
            <GroupHead span={2} tone="text-amber-700">Requested</GroupHead>
            <GroupHead span={2} tone="text-sky-700">Approved</GroupHead>
            <GroupHead span={2} tone="text-indigo-700">Dispatched</GroupHead>
            <GroupHead span={2} tone="text-rose-700">Cancelled</GroupHead>
            <GroupHead span={1} tone="text-emerald-700">Balance</GroupHead>
            <GroupHead span={3}>Closing</GroupHead>
          </tr>
          <tr>
            <th className={th}>Stock ID</th>
            <th className={th}>Batch</th>
            <th className={th}>Client</th>
            <th className={th}>Product</th>

            <th className={`${th} text-right ${GROUP_BORDER}`}>Qty</th>

            <th className={`${th} text-center ${GROUP_BORDER}`}>Count</th>
            <th className={`${th} text-right`}>Qty</th>
            <th className={`${th} text-center ${GROUP_BORDER}`}>Count</th>
            <th className={`${th} text-right`}>Qty</th>
            <th className={`${th} text-center ${GROUP_BORDER}`}>Count</th>
            <th className={`${th} text-right`}>Qty</th>
            <th className={`${th} text-center ${GROUP_BORDER}`}>Count</th>
            <th className={`${th} text-right`}>Qty</th>

            <th className={`${th} text-right ${GROUP_BORDER}`}>Available</th>

            <th className={`${th} ${GROUP_BORDER}`}>Created</th>
            <th className={th}>Final dispatch</th>
            <th className={th}>Invoice</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-blue-50">
          {rows.map((r) => (
            <tr key={r.id} className="hover:bg-blue-50/40">
              <td className={td}>
                <button
                  type="button"
                  onClick={() => onViewDispatches(r)}
                  className="font-mono font-bold text-[#1d4ed8] hover:underline"
                  title="View dispatches for this stock"
                >
                  {r.stockBusinessId}
                </button>
              </td>
              <td className={`${td} font-mono text-slate-700`}>{r.batchNumber}</td>
              <td className={`${td} font-medium text-[#08205c]`}>{r.customerName}</td>
              <td className={td}>
                <div className="font-semibold text-[#08205c]">{r.productName}</div>
                <div className="text-[11px] text-slate-500">{r.companyName}</div>
              </td>

              <td className={`${td} text-right ${GROUP_BORDER}`}><Qty value={r.totalReceivedQty} unit={r.unit} className="text-[#08205c] font-semibold" /></td>

              <td className={`${td} text-center font-mono font-bold text-amber-700 ${GROUP_BORDER}`}>{r.requestCount}</td>
              <td className={`${td} text-right`}><Qty value={r.totalRequestedQty} unit={r.unit} className="text-amber-700" /></td>
              <td className={`${td} text-center font-mono font-bold text-sky-700 ${GROUP_BORDER}`}>{r.approvedCount}</td>
              <td className={`${td} text-right`}><Qty value={r.approvedQty} unit={r.unit} className="text-sky-700" /></td>
              <td className={`${td} text-center font-mono font-bold text-indigo-700 ${GROUP_BORDER}`}>{r.dispatchCount}</td>
              <td className={`${td} text-right`}><Qty value={r.dispatchedQty} unit={r.unit} className="text-indigo-700" /></td>
              <td className={`${td} text-center font-mono font-bold text-rose-700 ${GROUP_BORDER}`}>{r.cancelledCount}</td>
              <td className={`${td} text-right`}><Qty value={r.cancelledQty} unit={r.unit} className="text-rose-700" /></td>

              <td className={`${td} text-right ${GROUP_BORDER}`}><Qty value={r.availableQty} unit={r.unit} className="text-emerald-700 font-bold" /></td>

              <td className={`${td} font-mono text-slate-600 ${GROUP_BORDER}`}>{formatDate(r.createdDate)}</td>
              <td className={`${td} font-mono text-slate-700`}>{formatDate(r.finalDispatchDate)}</td>
              <td className={`${td} font-mono text-[11px] text-emerald-700 font-semibold`}>{r.billingInvoices}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const STATUS_STYLES = {
  PENDING:    "bg-amber-50 text-amber-800 border-amber-200",
  APPROVED:   "bg-sky-50 text-sky-800 border-sky-200",
  DISPATCHED: "bg-indigo-50 text-indigo-800 border-indigo-200",
  COMPLETED:  "bg-emerald-50 text-emerald-800 border-emerald-200",
  REJECTED:   "bg-rose-50 text-rose-800 border-rose-200",
  CANCELLED:  "bg-rose-50 text-rose-800 border-rose-200",
};

function StatusBadge({ status }) {
  return (
    <span className={`inline-block px-2 py-0.5 rounded-full border text-[11px] font-semibold ${STATUS_STYLES[status] || "bg-blue-50/60 text-slate-700 border-blue-200"}`}>
      {status}
    </span>
  );
}

export function DispatchTable({ rows, formatDate, dispatchCountByStock }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs">
        <thead className="bg-blue-50/70 border-b border-blue-100">
          <tr className="border-b border-blue-100">
            <GroupHead span={3}>Dispatch</GroupHead>
            <GroupHead span={3}>Stock and client</GroupHead>
            <GroupHead span={3}>Quantity</GroupHead>
            <GroupHead span={4}>Timeline</GroupHead>
            <GroupHead span={1}>Status</GroupHead>
          </tr>
          <tr>
            <th className={th}>Dispatch ID</th>
            <th className={th}>Dispatch inv.</th>
            <th className={th}>Billing inv.</th>

            <th className={`${th} ${GROUP_BORDER}`}>Stock ID</th>
            <th className={`${th} text-center`}>Requests on stock</th>
            <th className={th}>Client and product</th>

            <th className={`${th} text-right ${GROUP_BORDER}`}>Requested</th>
            <th className={`${th} text-right`}>Dispatched</th>
            <th className={`${th} text-right`}>Available now</th>

            <th className={`${th} ${GROUP_BORDER}`}>Requested</th>
            <th className={th}>Expected</th>
            <th className={th}>Approved</th>
            <th className={th}>Dispatched</th>

            <th className={`${th} ${GROUP_BORDER}`}>Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-blue-50">
          {rows.map((r) => (
            <tr key={r.rowKey} className="hover:bg-blue-50/40">
              <td className={`${td} font-mono font-bold text-[#08205c]`}>{r.dispatchBusinessId}</td>
              <td className={`${td} font-mono font-semibold text-indigo-700`}>{r.dispatchInvoiceNumber}</td>
              <td className={`${td} font-mono font-semibold text-emerald-700`}>{r.billingInvoiceNumber}</td>

              <td className={`${td} font-mono font-semibold text-[#1d4ed8] ${GROUP_BORDER}`}>{r.stockBusinessId}</td>
              <td className={`${td} text-center font-mono font-bold text-slate-800`}>
                {dispatchCountByStock.get(r.stockBusinessId) || 1}
              </td>
              <td className={td}>
                <div className="font-semibold text-[#08205c]">{r.customerName}</div>
                <div className="text-[11px] text-slate-500">
                  {r.productName}, {r.companyName} (batch {r.batchNumber})
                </div>
              </td>

              <td className={`${td} text-right ${GROUP_BORDER}`}><Qty value={r.requestedQty} unit={r.unit} className="text-amber-700 font-semibold" /></td>
              <td className={`${td} text-right`}><Qty value={r.dispatchedQty} unit={r.unit} className="text-indigo-700 font-semibold" /></td>
              <td className={`${td} text-right`}>
                {r.currentAvailableStock != null
                  ? <Qty value={r.currentAvailableStock} unit={r.unit} className="text-emerald-700 font-bold" />
                  : "—"}
              </td>

              <td className={`${td} font-mono text-slate-600 ${GROUP_BORDER}`}>{formatDate(r.requestedDate)}</td>
              <td className={`${td} font-mono text-slate-600`}>{formatDate(r.expectedDate)}</td>
              <td className={`${td} font-mono text-slate-600`}>{formatDate(r.approvedDate)}</td>
              <td className={`${td} font-mono font-semibold text-slate-800`}>{formatDate(r.dispatchedDate)}</td>

              <td className={`${td} ${GROUP_BORDER}`}><StatusBadge status={r.status} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
