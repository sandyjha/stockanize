import React, { useState, useEffect, useMemo } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft, X, Layers, Search, Truck, Plus, Trash2, Loader2, XCircle, Receipt, CheckCircle2, AlertTriangle,
} from "lucide-react";
import { toast } from "sonner";
import API from "@/lib/api";
import BackButton from "@/components/BackButton";
import DatePeriodFilterBar, {
  DATE_PERIOD_OPTIONS,
  matchesDatePeriod,
  parseLocalDate,
} from "@/components/DatePeriodFilterBar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";

const STATUS_TABS = ["All", "Pending", "Approved", "Dispatched", "Rejected", "Cancelled"];

/* ============================ helpers ============================ */

const fmt = (n) => Number(n ?? 0).toLocaleString("en-IN");
const normRef = (v) => String(v || "").replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
const LABEL = "block text-[11px] font-semibold text-slate-500 mb-1.5";
const BORDER = "border-l border-blue-100";

function formatDate(val) {
  if (!val) return "—";
  const d = new Date(val);
  if (isNaN(d.getTime())) return String(val);
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

const itemQty = (i) => Number(i.requestedQuantity || i.requested_quantity || i.quantity || i.qty || 0);
const itemUnit = (i) => i.unit || i.inventory?.unit || "CTN";
const dispatchQty = (d) => (Array.isArray(d.items) ? d.items.reduce((s, i) => s + itemQty(i), 0) : 0);
const dispatchUnit = (d) => {
  const units = new Set((d.items || []).map(itemUnit));
  return units.size === 1 ? Array.from(units)[0] : "";
};
const dispatchRef = (d) => d.businessId || d.dispatchId || (d.id ? `DSP-${String(d.id).slice(0, 6)}` : "—");

function dispatchReasonInfo(d) {
  if (!d) return null;
  const status = String(d.status || "").toUpperCase();
  const rejectionReason = String(d.rejectionReason || "").trim();
  const cancellationReason = String(d.cancellationNote || d.cancellationReason || "").trim();

  if (status === "REJECTED" || rejectionReason) {
    return {
      label: "Rejected",
      reason: rejectionReason || "—",
    };
  }
  if (status === "CANCELLED" || cancellationReason) {
    const byRole = String(d.cancelledByRole || "").toUpperCase();
    const byLabel = byRole === "CUSTOMER" ? "Customer" : byRole === "WAREHOUSE" ? "Warehouse" : d.cancelledBy || null;
    return {
      label: byLabel ? `Cancelled (${byLabel})` : "Cancelled",
      reason: cancellationReason || "—",
    };
  }
  return null;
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

/* ======================== shared UI pieces ======================== */

const STATUS_STYLES = {
  PENDING: "bg-amber-50 text-amber-700 border-amber-200",
  APPROVED: "bg-sky-50 text-sky-700 border-sky-200",
  DISPATCHED: "bg-indigo-50 text-indigo-700 border-indigo-200",
  COMPLETED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  REJECTED: "bg-rose-50 text-rose-700 border-rose-200",
  CANCELLED: "bg-rose-50 text-rose-700 border-rose-200",
};

function StatusBadge({ status }) {
  const s = (status || "PENDING").toUpperCase();
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${STATUS_STYLES[s] || "bg-blue-50 text-slate-700 border-blue-100"}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {s}
    </span>
  );
}

function Stat({ label, value, sub, tone = "text-[#08205c]" }) {
  return (
    <div className="px-4 py-3">
      <div className="text-[11px] text-slate-500">{label}</div>
      <div className={`text-xl font-bold font-mono tabular-nums ${tone}`}>{value}</div>
      {sub && <div className="text-[11px] text-slate-500 mt-0.5">{sub}</div>}
    </div>
  );
}

function Pagination({ page, pageCount, total, pageSize, shown, onPage, onPageSize }) {
  const from = shown === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = (page - 1) * pageSize + shown;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-blue-100 bg-blue-50/50 text-xs text-slate-600">
      <div className="flex flex-wrap items-center gap-4">
        <span>
          Showing <strong className="text-[#08205c]">{from}–{to}</strong> of <strong className="text-[#08205c]">{fmt(total)}</strong>
        </span>
        <div className="flex items-center gap-2">
          <span>Rows per page</span>
          <Select value={String(pageSize)} onValueChange={(v) => onPageSize(Number(v))}>
            <SelectTrigger className="h-8 w-[76px] text-xs bg-white"><SelectValue /></SelectTrigger>
            <SelectContent className="bg-white">
              {[10, 20, 50, 100].map((n) => (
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

const ICON_TONES = {
  blue: "bg-blue-50 border-blue-100 text-blue-600",
  emerald: "bg-emerald-50 border-emerald-100 text-emerald-600",
  rose: "bg-rose-50 border-rose-100 text-rose-600",
};

function ModalShell({ open, onOpenChange, icon: Icon, tone = "blue", title, subtitle, size = "sm:max-w-lg", footer, children }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={`${size} bg-white p-0 gap-0 overflow-hidden`}>
        <DialogHeader className="px-6 pt-6 pb-4 border-b border-blue-100 text-left space-y-0">
          <div className="flex items-start gap-3 pr-6">
            <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${ICON_TONES[tone]}`}>
              <Icon className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <DialogTitle className="text-base font-bold text-[#08205c]">{title}</DialogTitle>
              {subtitle && <DialogDescription className="text-xs text-slate-500 mt-0.5">{subtitle}</DialogDescription>}
            </div>
          </div>
        </DialogHeader>
        <div className="px-6 py-5 space-y-4 max-h-[68vh] overflow-y-auto bg-blue-50/40">{children}</div>
        {footer && <DialogFooter className="px-6 py-3 border-t border-blue-100 bg-white gap-2 sm:justify-end">{footer}</DialogFooter>}
      </DialogContent>
    </Dialog>
  );
}

function Card({ title, subtitle, children, className = "" }) {
  return (
    <section className={`bg-white border border-blue-100 rounded-xl shadow-sm overflow-hidden ${className}`}>
      {title && (
        <div className="px-5 py-3 border-b border-blue-100 bg-blue-50/60">
          <h2 className="text-sm font-semibold text-[#08205c]">{title}</h2>
          {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
        </div>
      )}
      {children}
    </section>
  );
}

function InfoRow({ label, children }) {
  return (
    <div className="flex items-center justify-between gap-4 px-5 py-2.5 text-xs border-b border-blue-50 last:border-b-0">
      <span className="text-slate-500">{label}</span>
      <span className="font-medium text-[#08205c] text-right">{children}</span>
    </div>
  );
}

/* ========================== dispatch list ========================== */

export function DispatchList() {
  const [searchParams, setSearchParams] = useSearchParams();
  const stockFilterId = (searchParams.get("stockId") || "").trim();

  const [activeTab, setActiveTab] = useState(() => (stockFilterId ? "All" : "Pending"));
  const [selectedPeriod, setSelectedPeriod] = useState("ALL");
  const [selectedYear, setSelectedYear] = useState(() => new Date().getFullYear());
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [appliedDateRange, setAppliedDateRange] = useState({ from: "", to: "" });
  const [selected, setSelected] = useState({});
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCustomerId, setSelectedCustomerId] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [bulkRejectOpen, setBulkRejectOpen] = useState(false);
  const [bulkRejectReason, setBulkRejectReason] = useState("");
  const [bulkResultModal, setBulkResultModal] = useState({
    open: false,
    action: "approve",
    succeededCount: 0,
    failed: [],
  });
  const queryClient = useQueryClient();

  useEffect(() => {
    if (stockFilterId) setActiveTab("All");
  }, [stockFilterId]);

  const { data: dispatches = [], isLoading } = useQuery({
    queryKey: ["dispatch-requests"],
    queryFn: () =>
      API.get("/dispatch-requests", { params: { page: 1, limit: 100 } }).then((r) => {
        const raw = r.data?.data ?? r.data ?? [];
        return Array.isArray(raw) ? raw : raw.items || raw.data || [];
      }),
  });

  const { data: customers = [] } = useQuery({
    queryKey: ["customers"],
    queryFn: () => API.get("/customers").then((r) => r.data?.data || r.data || []),
  });

  const customerOptions = useMemo(() => {
    const map = new Map();
    (customers || []).forEach((c) => {
      const id = c.id || c._id;
      const name = c.businessName || c.name || c.profile?.businessName;
      if (id && name) map.set(id, name);
    });
    (dispatches || []).forEach((d) => {
      const cId = d.customerId || d.customer?.id || d.customer?._id;
      const cName = d.customer?.businessName || d.customerName || d.customer?.name;
      if (cId && cName && !map.has(cId)) map.set(cId, cName);
    });
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [customers, dispatches]);

  const customerAndSearchFiltered = useMemo(() => {
    return (dispatches || []).filter((d) => {
      if (stockFilterId) {
        const qStock = normRef(stockFilterId);
        const matchesStock =
          Array.isArray(d.items) &&
          d.items.some((i) => {
            const bizId = normRef(i.inventory?.businessId || i.stockBusinessId);
            const invId = normRef(i.inventoryId || i.inventory?.id);
            const batch = normRef(i.batchNumber || i.inventory?.batchNumber);
            return (bizId && bizId === qStock) || (invId && invId === qStock) || (batch && batch === qStock);
          });
        if (!matchesStock) return false;
      }

      if (selectedCustomerId) {
        const dCustId = d.customerId || d.customer?.id || d.customer?._id;
        if (dCustId !== selectedCustomerId) return false;
      }

      if (searchTerm && searchTerm.trim()) {
        const q = searchTerm.toLowerCase().trim();
        const dId = String(d.businessId || d.dispatchId || d.id || "").toLowerCase();
        const custName = String(d.customer?.businessName || d.customerName || "").toLowerCase();
        const itemMatches =
          Array.isArray(d.items) &&
          d.items.some((i) => {
            const pName = String(i.productName || i.inventory?.productName || "").toLowerCase();
            const bNum = String(i.batchNumber || i.inventory?.batchNumber || "").toLowerCase();
            const sId = String(i.inventory?.businessId || i.stockBusinessId || "").toLowerCase();
            return pName.includes(q) || bNum.includes(q) || sId.includes(q);
          });
        const dispatchInv = String(d.dispatchInvoiceNumber || d.dispatchInvNo || "").toLowerCase();
        const billingInv = String(d.invoiceNumber || d.invoice?.invoiceNumber || d.customerInvoiceNumber || "").toLowerCase();
        if (!dId.includes(q) && !custName.includes(q) && !itemMatches && !dispatchInv.includes(q) && !billingInv.includes(q)) return false;
      }
      return true;
    });
  }, [dispatches, stockFilterId, searchTerm, selectedCustomerId]);

  const periodCounts = useMemo(() => {
    const statusScoped =
      !activeTab || activeTab.toLowerCase() === "all"
        ? customerAndSearchFiltered
        : customerAndSearchFiltered.filter((d) => (d.status || "").toLowerCase() === activeTab.toLowerCase());
    const map = {};
    DATE_PERIOD_OPTIONS.forEach((opt) => {
      map[opt.key] = statusScoped.filter((d) => matchesDatePeriod(d.requestedAt || d.createdAt, opt.key, selectedYear)).length;
    });
    return map;
  }, [customerAndSearchFiltered, activeTab, selectedYear]);

  const baseFilteredItems = useMemo(() => {
    return customerAndSearchFiltered.filter((d) => {
      const targetDate = d.requestedAt || d.createdAt;
      if (!matchesDatePeriod(targetDate, selectedPeriod, selectedYear)) return false;
      if (appliedDateRange.from) {
        const itemDate = parseLocalDate(targetDate);
        const fromDt = parseLocalDate(appliedDateRange.from);
        if (!itemDate || !fromDt) return false;
        if (itemDate < new Date(fromDt.getFullYear(), fromDt.getMonth(), fromDt.getDate(), 0, 0, 0, 0)) return false;
      }
      if (appliedDateRange.to) {
        const itemDate = parseLocalDate(targetDate);
        const toDt = parseLocalDate(appliedDateRange.to);
        if (!itemDate || !toDt) return false;
        if (itemDate > new Date(toDt.getFullYear(), toDt.getMonth(), toDt.getDate(), 23, 59, 59, 999)) return false;
      }
      return true;
    });
  }, [customerAndSearchFiltered, selectedPeriod, selectedYear, appliedDateRange]);

  const filteredItems = useMemo(() => {
    if (!activeTab || activeTab.toLowerCase() === "all") return baseFilteredItems;
    return baseFilteredItems.filter((d) => (d.status || "").toLowerCase() === activeTab.toLowerCase());
  }, [baseFilteredItems, activeTab]);

  /* pagination (client side) */
  const pageCount = Math.max(1, Math.ceil(filteredItems.length / pageSize));
  const safePage = Math.min(page, pageCount);
  const pagedItems = useMemo(
    () => filteredItems.slice((safePage - 1) * pageSize, safePage * pageSize),
    [filteredItems, safePage, pageSize]
  );

  useEffect(() => {
    setPage(1);
  }, [activeTab, selectedPeriod, selectedYear, appliedDateRange, searchTerm, selectedCustomerId, stockFilterId, pageSize]);

  /* summary + totals */
  const countStatus = (list, s) => list.filter((d) => (d.status || "").toUpperCase() === s).length;
  const allQty = filteredItems.reduce((s, d) => s + dispatchQty(d), 0);
  const pageQty = pagedItems.reduce((s, d) => s + dispatchQty(d), 0);
  const unitSet = new Set(filteredItems.map(dispatchUnit).filter(Boolean));
  const totalUnit = unitSet.size === 1 ? Array.from(unitSet)[0] : "";
  const paged = pagedItems.length !== filteredItems.length;

  const pendingPagedItems = pagedItems.filter((d) => String(d.status || "").toUpperCase() === "PENDING");
  const pageAllSelected = pendingPagedItems.length > 0 && pendingPagedItems.every((d) => selected[d.id]);
  const selectedIds = Object.keys(selected).filter((id) => selected[id]);
  const selectedCount = selectedIds.length;
  const togglePage = () => {
    const next = { ...selected };
    pendingPagedItems.forEach((d) => {
      next[d.id] = !pageAllSelected;
    });
    setSelected(next);
  };

  const refreshDispatchQueries = () => {
    queryClient.invalidateQueries({ queryKey: ["dispatch-requests"] });
    queryClient.invalidateQueries({ queryKey: ["inventory"] });
    queryClient.invalidateQueries({ queryKey: ["wh-dispatch-pending"] });
    queryClient.invalidateQueries({ queryKey: ["wh-dispatch-recent"] });
  };

  const handleBulkOutcome = (action, resData) => {
    const data = resData?.data || resData || {};
    const succeededCount = data.succeededCount ?? (data.succeeded || []).length;
    const failed = data.failed || [];
    refreshDispatchQueries();
    setSelected({});
    if (failed.length > 0) {
      if (succeededCount > 0) {
        toast.success(`${succeededCount} dispatch request(s) ${action === "approve" ? "approved" : "rejected"}`);
      }
      setBulkResultModal({ open: true, action, succeededCount, failed });
    } else {
      toast.success(`${succeededCount} dispatch request(s) ${action === "approve" ? "approved" : "rejected"}`);
    }
  };

  const bulkApproveMutation = useMutation({
    mutationFn: (ids) => API.post("/dispatch-requests/bulk-approve", { ids }),
    onSuccess: (res) => handleBulkOutcome("approve", res.data),
    onError: (err) => toast.error(err?.response?.data?.error?.message || err?.response?.data?.message || "Bulk approve failed"),
  });

  const bulkRejectMutation = useMutation({
    mutationFn: ({ ids, rejectionReason }) =>
      API.post("/dispatch-requests/bulk-reject", { ids, rejectionReason }),
    onSuccess: (res) => {
      setBulkRejectOpen(false);
      setBulkRejectReason("");
      handleBulkOutcome("reject", res.data);
    },
    onError: (err) => toast.error(err?.response?.data?.error?.message || err?.response?.data?.message || "Bulk reject failed"),
  });

  const handleApplyDate = () => {
    setSelectedPeriod("ALL");
    setAppliedDateRange({ from: dateFrom, to: dateTo });
  };
  const handleClearDate = () => {
    setDateFrom("");
    setDateTo("");
    setAppliedDateRange({ from: "", to: "" });
  };
  const clearStockFilter = () => {
    const next = new URLSearchParams(searchParams);
    next.delete("stockId");
    setSearchParams(next);
  };

  const qtyTotalRow = (label, qty, cls) => (
    <tr className={cls}>
      <td colSpan={7} className="px-4 py-2.5 text-[#08205c]">{label}</td>
      <td className={`px-4 py-2.5 text-right font-mono whitespace-nowrap ${BORDER}`}>{fmt(qty)} {totalUnit}</td>
      <td colSpan={7} className={BORDER} />
    </tr>
  );

  return (
    <div className="space-y-4 pb-12">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#08205c] tracking-tight">Dispatch requests</h1>
          <p className="text-sm text-slate-500 mt-1">
            Approve, reject, or dispatch customer requests. Same-day dispatches for one customer are grouped into a single invoice.
          </p>
        </div>
        {stockFilterId && (
          <div className="flex flex-wrap items-center gap-2">
            <BackButton fallback="/warehouse/inventory" label="Back" testId="dispatch-stock-back-btn" />
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-blue-50 border border-blue-200 text-xs font-medium text-blue-900">
              <Layers className="w-3.5 h-3.5 text-blue-600" />
              <span>Stock filter:</span>
              <span className="font-mono font-bold">{stockFilterId}</span>
              <button type="button" onClick={clearStockFilter} className="ml-1 inline-flex items-center gap-0.5 text-blue-700 hover:text-blue-950 font-semibold" title="Clear stock filter">
                <span>Clear</span>
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      <DatePeriodFilterBar
        selectedPeriod={selectedPeriod}
        selectedYear={selectedYear}
        counts={periodCounts}
        onPeriodChange={(period) => {
          setSelectedPeriod(period);
          if (period !== "ALL") {
            setDateFrom("");
            setDateTo("");
            setAppliedDateRange({ from: "", to: "" });
          }
        }}
        onYearChange={(yr) => {
          setSelectedYear(yr);
          setSelectedPeriod("YEARLY");
          setDateFrom("");
          setDateTo("");
          setAppliedDateRange({ from: "", to: "" });
        }}
      />

      {/* Filters */}
      <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_220px_auto] gap-3 items-end">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
          <Input
            type="text"
            placeholder="Search dispatch ID, dispatch inv #, invoice #, customer…"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="h-10 pl-9 pr-8 text-xs bg-white"
          />
          {searchTerm && (
            <button type="button" onClick={() => setSearchTerm("")} className="absolute inset-y-0 right-0 pr-2.5 flex items-center text-slate-400 hover:text-slate-700" aria-label="Clear search">
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <Select value={selectedCustomerId || "ALL"} onValueChange={(v) => setSelectedCustomerId(v === "ALL" ? "" : v)}>
          <SelectTrigger className="h-10 text-xs bg-white"><SelectValue placeholder="All customers" /></SelectTrigger>
          <SelectContent className="bg-white max-h-60">
            <SelectItem value="ALL">All customers</SelectItem>
            {customerOptions.map((c) => (
              <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <div className="flex items-end gap-2">
          <div>
            <label className={LABEL}>Date from</label>
            <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="h-10 w-36 text-xs bg-white" />
          </div>
          <div>
            <label className={LABEL}>Date to</label>
            <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="h-10 w-36 text-xs bg-white" />
          </div>
          <Button type="button" onClick={handleApplyDate} className="h-10 px-4 text-xs font-semibold bg-[#1d4ed8] text-white hover:bg-[#1e40af]">Apply</Button>
          {(dateFrom || dateTo || appliedDateRange.from || appliedDateRange.to) && (
            <Button type="button" variant="outline" onClick={handleClearDate} className="h-10 w-10 p-0" title="Clear dates" aria-label="Clear dates">
              <X className="w-4 h-4" />
            </Button>
          )}
        </div>
      </div>

      {/* Status tabs */}
      <div className="flex flex-wrap items-center gap-1 bg-blue-50/80 p-1 rounded-xl border border-blue-100 w-fit max-w-full overflow-x-auto">
        {STATUS_TABS.map((tab) => {
          const tabKey = tab.toUpperCase();
          const count = tabKey === "ALL" ? baseFilteredItems.length : countStatus(baseFilteredItems, tabKey);
          return (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-1.5 rounded-lg text-xs font-medium transition-all whitespace-nowrap ${
                activeTab === tab ? "bg-[#1d4ed8] text-white shadow-sm" : "text-slate-600 hover:text-[#1d4ed8] hover:bg-blue-100/60"
              }`}
            >
              {tab} ({count})
            </button>
          );
        })}
      </div>

      {/* Summary */}
      {!isLoading && filteredItems.length > 0 && (
        <div className="bg-white border border-blue-100 rounded-xl shadow-sm grid grid-cols-2 lg:grid-cols-5 divide-x divide-blue-50">
          <Stat label="Requests in view" value={fmt(filteredItems.length)} />
          <Stat label="Awaiting approval" value={fmt(countStatus(filteredItems, "PENDING"))} tone="text-amber-700" />
          <Stat label="Approved, to dispatch" value={fmt(countStatus(filteredItems, "APPROVED"))} tone="text-sky-700" />
          <Stat label="Dispatched" value={fmt(countStatus(filteredItems, "DISPATCHED") + countStatus(filteredItems, "COMPLETED"))} tone="text-indigo-700" />
          <Stat label="Total requested qty" value={fmt(allQty)} sub={totalUnit || "mixed units"} />
        </div>
      )}

      {selectedCount > 0 && (
        <div
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-blue-200 bg-blue-50 px-4 py-2.5 text-xs text-blue-950"
          data-testid="dispatch-bulk-bar"
        >
          <span>
            <strong>{selectedCount}</strong> pending dispatch request(s) selected
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              disabled={bulkApproveMutation.isPending || bulkRejectMutation.isPending}
              onClick={() => bulkApproveMutation.mutate(selectedIds)}
              className="h-8 px-3 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5"
              data-testid="dispatch-bulk-approve-btn"
            >
              {bulkApproveMutation.isPending ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5" />
              )}
              Bulk approve
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={bulkApproveMutation.isPending || bulkRejectMutation.isPending}
              onClick={() => {
                setBulkRejectReason("");
                setBulkRejectOpen(true);
              }}
              className="h-8 px-3 text-xs font-semibold border-rose-300 bg-white text-rose-700 hover:bg-rose-50 gap-1.5"
              data-testid="dispatch-bulk-reject-btn"
            >
              <XCircle className="w-3.5 h-3.5" />
              Bulk reject
            </Button>
            <button
              type="button"
              onClick={() => setSelected({})}
              className="px-2 py-1 text-xs font-semibold text-blue-900 hover:underline"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="rounded-xl border border-blue-100 bg-white overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-blue-50/60 border-b border-blue-100">
              <tr className="border-b border-blue-100">
                <th className="w-10" />
                <th colSpan={3} className="px-3 py-2 text-center text-xs font-bold text-slate-800">Dispatch</th>
                <th colSpan={3} className={`px-3 py-2 text-center text-xs font-bold text-slate-800 ${BORDER}`}>Customer and products</th>
                <th className={`px-3 py-2 text-center text-xs font-bold text-amber-700 ${BORDER}`}>Quantity</th>
                <th colSpan={4} className={`px-3 py-2 text-center text-xs font-bold text-slate-800 ${BORDER}`}>Timeline</th>
                <th colSpan={2} className={`px-3 py-2 text-center text-xs font-bold text-slate-800 ${BORDER}`}>Status &amp; reason</th>
                <th className={`w-16 ${BORDER}`} />
              </tr>
              <tr className="text-[11px] font-semibold text-slate-500 whitespace-nowrap">
                <th className="px-4 py-2.5">
                  <input
                    type="checkbox"
                    checked={pageAllSelected}
                    disabled={pendingPagedItems.length === 0}
                    onChange={togglePage}
                    aria-label="Select all pending requests on this page"
                    title={pendingPagedItems.length === 0 ? "No pending requests on this page" : "Select all pending requests on this page"}
                    className="rounded border-blue-200 text-[#1d4ed8] focus:ring-[#1d4ed8] disabled:opacity-40"
                  />
                </th>
                <th className="px-3 py-2.5">Dispatch ID</th>
                <th className="px-3 py-2.5">Dispatch inv.</th>
                <th className="px-3 py-2.5">Billing inv.</th>
                <th className={`px-3 py-2.5 ${BORDER}`}>Customer</th>
                <th className="px-3 py-2.5">Stock ID</th>
                <th className="px-3 py-2.5">Products</th>
                <th className={`px-3 py-2.5 text-right ${BORDER}`}>Requested</th>
                <th className={`px-3 py-2.5 ${BORDER}`}>In date</th>
                <th className="px-3 py-2.5">Requested</th>
                <th className="px-3 py-2.5">Expected</th>
                <th className="px-3 py-2.5">Dispatched</th>
                <th className={`px-3 py-2.5 ${BORDER}`}>Status</th>
                <th className="px-3 py-2.5">Reason</th>
                <th className={`px-3 py-2.5 text-right ${BORDER}`}>View</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-blue-50">
              {isLoading ? (
                <tr><td colSpan={15} className="px-4 py-12 text-center text-slate-400">Loading dispatch requests...</td></tr>
              ) : filteredItems.length === 0 ? (
                <tr><td colSpan={15} className="px-4 py-12 text-center text-slate-400">No dispatch requests found.</td></tr>
              ) : (
                pagedItems.map((d) => {
                  const cust = customers.find((c) => c.id === d.customerId);
                  const custName = d.customer?.businessName || cust?.businessName || d.customerName || "Customer";
                  const dispatchInvNo = d.dispatchInvoiceNumber || d.dispatchInvNo || null;
                  const isDispatched = String(d.status).toUpperCase() === "DISPATCHED";
                  const billingInv = isDispatched ? d.invoice?.invoiceNumber || d.invoiceNumber || d.customerInvoiceNumber : null;
                  const stockInDate = d.inDate || d.items?.[0]?.inDate || d.items?.[0]?.inventory?.inDate || null;
                  const items = Array.isArray(d.items) ? d.items : [];
                  const unit = dispatchUnit(d);
                  const isPending = String(d.status || "").toUpperCase() === "PENDING";
                  const reasonInfo = dispatchReasonInfo(d);

                  return (
                    <tr key={d.id} className="hover:bg-blue-50/40 transition-colors">
                      <td className="px-4 py-3 align-top">
                        <input
                          type="checkbox"
                          disabled={!isPending}
                          checked={!!selected[d.id]}
                          onChange={(e) => setSelected({ ...selected, [d.id]: e.target.checked })}
                          title={isPending ? "Select for bulk action" : "Only pending requests can be bulk approved or rejected"}
                          className="rounded border-blue-200 text-[#1d4ed8] focus:ring-[#1d4ed8] disabled:opacity-30 disabled:cursor-not-allowed"
                          data-testid={`dispatch-select-${d.id}`}
                        />
                      </td>
                      <td className="px-3 py-3 font-mono font-bold text-[#08205c] whitespace-nowrap align-top">{dispatchRef(d)}</td>
                      <td className="px-3 py-3 whitespace-nowrap align-top">
                        {dispatchInvNo ? (
                          <span className="inline-flex px-2 py-0.5 rounded text-[11px] font-mono font-semibold bg-indigo-50 text-indigo-800 border border-indigo-200">{dispatchInvNo}</span>
                        ) : <span className="text-slate-400">—</span>}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap align-top">
                        {billingInv ? (
                          <span className="inline-flex px-2 py-0.5 rounded text-[11px] font-mono font-semibold bg-emerald-50 text-emerald-800 border border-emerald-300">{billingInv}</span>
                        ) : <span className="text-slate-400">—</span>}
                      </td>
                      <td className={`px-3 py-3 font-medium text-[#08205c] whitespace-nowrap align-top ${BORDER}`}>{custName}</td>
                      <td className="px-3 py-3 whitespace-nowrap align-top">
                        {items.length === 0 ? (
                          <span className="text-slate-400">—</span>
                        ) : (
                          <div className="space-y-1.5">
                            {items.map((i, idx) => {
                              const ref = i.inventory?.businessId || i.stockBusinessId || i.batchNumber;
                              return (
                                <div key={idx} className="min-h-[22px] flex items-center">
                                  {ref ? (
                                    <span className="inline-flex px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold bg-blue-50 text-slate-800 border border-blue-100">
                                      {ref}
                                    </span>
                                  ) : (
                                    <span className="text-slate-400">—</span>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-3 align-top min-w-[200px]">
                        {items.length === 0 ? "—" : (
                          <div className="space-y-1.5">
                            {items.map((i, idx) => (
                              <div key={idx} className="min-h-[22px] flex items-center">
                                <span className="font-medium text-[#08205c]">
                                  {i.productName || i.product_name || "Item"}{" "}
                                  <span className="text-slate-500 font-mono">({fmt(itemQty(i))} {itemUnit(i)})</span>
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className={`px-3 py-3 text-right font-mono font-semibold text-amber-700 whitespace-nowrap align-top ${BORDER}`}>
                        {fmt(dispatchQty(d))} <span className="text-slate-400 font-normal text-[11px]">{unit}</span>
                      </td>
                      <td className={`px-3 py-3 font-mono text-slate-600 whitespace-nowrap align-top ${BORDER}`}>{formatDate(stockInDate)}</td>
                      <td className="px-3 py-3 font-mono text-slate-600 whitespace-nowrap align-top">{formatDate(d.requestedAt || d.createdAt)}</td>
                      <td className="px-3 py-3 font-mono text-slate-600 whitespace-nowrap align-top">{formatDate(d.requestedDispatchDate || d.expectedDispatchDate)}</td>
                      <td className="px-3 py-3 font-mono font-semibold text-slate-800 whitespace-nowrap align-top">{formatDate(d.dispatchDate || d.dispatchedAt || d.completedAt)}</td>
                      <td className={`px-3 py-3 whitespace-nowrap align-top ${BORDER}`}><StatusBadge status={d.status} /></td>
                      <td className="px-3 py-3 align-top min-w-[180px] max-w-[260px]" data-testid={`dispatch-reason-${d.id}`}>
                        {reasonInfo ? (
                          <div className="text-xs leading-snug">
                            <span className="block text-[10px] font-semibold text-rose-700">{reasonInfo.label}</span>
                            <span className="text-slate-700 whitespace-normal break-words">{reasonInfo.reason}</span>
                          </div>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className={`px-3 py-3 text-right align-top ${BORDER}`}>
                        <Link to={"/warehouse/dispatch/" + d.id} className="inline-flex items-center justify-center rounded-lg bg-[#1d4ed8] px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#1e40af]">
                          View
                        </Link>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            {filteredItems.length > 0 && (
              <tfoot className="border-t-2 border-blue-200 text-xs font-bold">
                {paged && qtyTotalRow(`Page total (${pagedItems.length})`, pageQty, "bg-blue-50/60 border-b border-blue-100")}
                {qtyTotalRow(paged ? `Grand total (${filteredItems.length})` : `Total (${filteredItems.length})`, allQty, "bg-blue-50")}
              </tfoot>
            )}
          </table>
        </div>

        {filteredItems.length > 0 && (
          <Pagination
            page={safePage}
            pageCount={pageCount}
            total={filteredItems.length}
            pageSize={pageSize}
            shown={pagedItems.length}
            onPage={setPage}
            onPageSize={setPageSize}
          />
        )}
      </div>

      {/* Bulk Reject Modal */}
      <Dialog open={bulkRejectOpen} onOpenChange={(o) => !o && setBulkRejectOpen(false)}>
        <DialogContent className="bg-white sm:max-w-md" data-testid="dispatch-bulk-reject-modal">
          <DialogHeader>
            <DialogTitle>Reject {selectedCount} dispatch request(s)</DialogTitle>
            <DialogDescription>
              Provide a rejection reason that will be applied to all selected pending requests and release their reserved stock back to available inventory.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!bulkRejectReason.trim()) return;
              bulkRejectMutation.mutate({ ids: selectedIds, rejectionReason: bulkRejectReason.trim() });
            }}
            className="space-y-4"
          >
            <div>
              <label className="text-xs font-medium text-slate-700 block mb-1.5">Rejection reason</label>
              <Input
                value={bulkRejectReason}
                onChange={(e) => setBulkRejectReason(e.target.value)}
                placeholder="e.g. Vehicle unavailable / Stock mismatch"
                required
                data-testid="dispatch-bulk-reject-reason"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setBulkRejectOpen(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={bulkRejectMutation.isPending || !bulkRejectReason.trim()}
                className="bg-rose-600 hover:bg-rose-700 text-white"
                data-testid="dispatch-bulk-reject-confirm"
              >
                {bulkRejectMutation.isPending ? "Rejecting..." : `Reject ${selectedCount} request(s)`}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Bulk Result / Failure Alert Popup */}
      <Dialog
        open={bulkResultModal.open}
        onOpenChange={(o) => !o && setBulkResultModal((prev) => ({ ...prev, open: false }))}
      >
        <DialogContent className="bg-white sm:max-w-lg" data-testid="dispatch-bulk-result-modal">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-rose-700">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              Some dispatch requests could not be {bulkResultModal.action === "approve" ? "approved" : "rejected"}
            </DialogTitle>
            <DialogDescription>
              {bulkResultModal.succeededCount > 0
                ? `${bulkResultModal.succeededCount} request(s) succeeded, and ${bulkResultModal.failed.length} request(s) failed with the issues below:`
                : `${bulkResultModal.failed.length} request(s) failed with the issues below:`}
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-64 overflow-y-auto divide-y divide-blue-50 border border-rose-200 rounded-md bg-rose-50/40">
            {bulkResultModal.failed.map((f) => (
              <div key={f.id} className="px-3.5 py-2.5 text-xs">
                <div className="font-mono font-semibold text-[#08205c]">{f.businessId || f.id}</div>
                <div className="text-rose-700 mt-0.5">{f.reason}</div>
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button
              type="button"
              onClick={() => setBulkResultModal((prev) => ({ ...prev, open: false }))}
              className="bg-[#1d4ed8] hover:bg-[#1e40af] text-white"
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ========================== dispatch detail ========================== */

export function DispatchDetail() {
  const [completeModalOpen, setCompleteModalOpen] = useState(false);
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const { id } = useParams();
  const queryClient = useQueryClient();

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["dispatch-detail", id] });
    queryClient.invalidateQueries({ queryKey: ["dispatch-requests"] });
  };

  const approveMutation = useMutation({
    mutationFn: () => API.post(`/dispatch-requests/${id}/approve`, {}),
    onSuccess: () => {
      refresh();
      toast.success("Dispatch request approved");
    },
    onError: (err) => toast.error(err?.response?.data?.message || "Failed to approve dispatch request"),
  });

  const rejectMutation = useMutation({
    mutationFn: (rejectionReason) => API.post(`/dispatch-requests/${id}/reject`, { rejectionReason }),
    onSuccess: () => {
      refresh();
      toast.success("Dispatch request rejected");
    },
    onError: (err) => toast.error(err?.response?.data?.message || "Failed to reject dispatch request"),
  });

  const handleConfirmReject = (e) => {
    e?.preventDefault?.();
    if (!rejectReason.trim()) return;
    rejectMutation.mutate(rejectReason.trim(), { onSuccess: () => setRejectModalOpen(false) });
  };

  const { data: d, isLoading } = useQuery({
    queryKey: ["dispatch-detail", id],
    queryFn: () => API.get(`/dispatch-requests/${id}`).then((r) => r.data?.data || r.data),
  });

  const items = d?.items || d?.dispatchItems || [];
  const customerName = d?.customer?.businessName || d?.customerName || "Customer";
  const customerEmail = d?.customer?.email || d?.customerEmail || "—";
  const customerPhone = d?.customer?.phone || d?.customerPhone || "—";
  const dispatchLocation = d?.dispatchLocation || d?.location || "—";
  const inventoryRef =
    items
      .map((i) => i.inventory?.businessId || i.stockBusinessId || (i.batchNumber ? `BATCH-${i.batchNumber}` : null))
      .filter(Boolean)
      .join(", ") || "—";
  const dispatchId = d?.businessId || d?.dispatchId || `DSP-${String(d?.id || "").padStart(6, "0")}`;
  const dispatchInvNo = d?.dispatchInvoiceNumber || d?.dispatchInvoiceNo || "—";
  const invoiceNo = d?.invoiceNumber || d?.invoice?.invoiceNumber || d?.invoiceNo;
  const invoiceStatus = (d?.invoiceStatus || d?.invoice?.status || "UNPAID").toUpperCase();
  const stockInDate = d?.inDate || items[0]?.inDate || items[0]?.inventory?.inDate || null;
  const dispatchedDate = d?.dispatchDate || d?.completedAt || d?.actualDispatchDate || (d?.status === "DISPATCHED" ? d?.updatedAt : null);
  const totalQty = items.reduce((s, i) => s + itemQty(i), 0);
  const unitSet = new Set(items.map(itemUnit));
  const totalUnit = unitSet.size === 1 ? Array.from(unitSet)[0] : "";

  if (isLoading) return <div className="p-8 text-slate-500 text-xs font-medium">Loading dispatch details...</div>;
  if (!d) return <div className="p-8 text-center text-slate-500 text-xs">Dispatch request not found.</div>;

  const timeline = [
    { label: "Stock in", date: stockInDate },
    { label: "Requested", date: d.requestedDate || d.requestedAt || d.createdAt },
    { label: "Expected dispatch", date: d.requestedDispatchDate || d.expectedDispatchDate, expected: true },
    { label: "Approved", date: d.approvedDate || d.approvedAt },
    { label: "Dispatched", date: dispatchedDate },
  ];
  const reasonInfo = dispatchReasonInfo(d);

  return (
    <div className="space-y-5 pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="mb-2">
            <BackButton fallback="/warehouse/dispatch" label="Back to dispatches" testId="dispatch-detail-back-btn" />
          </div>
          <div className="flex items-center gap-2.5 mt-1">
            <h1 className="text-2xl font-bold text-[#08205c] tracking-tight">{dispatchId}</h1>
            <StatusBadge status={d.status} />
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Customer: <span className="font-semibold text-slate-800">{customerName}</span>
          </p>
        </div>

        <div className="flex items-center gap-2">
          {d.status === "PENDING" && (
            <>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setRejectReason("");
                  setRejectModalOpen(true);
                }}
                disabled={rejectMutation.isPending}
                className="h-9 px-4 text-xs font-semibold text-rose-600 border-rose-200 bg-rose-50 hover:bg-rose-100"
              >
                Reject
              </Button>
              <Button type="button" onClick={() => approveMutation.mutate()} disabled={approveMutation.isPending} className="h-9 px-4 text-xs font-semibold bg-[#1d4ed8] text-white hover:bg-[#1e40af] gap-1.5">
                {approveMutation.isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Approve request
              </Button>
            </>
          )}
          {d.status === "APPROVED" && (
            <Button type="button" onClick={() => setCompleteModalOpen(true)} className="h-9 px-4 text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 gap-1.5">
              <Truck className="w-4 h-4" />
              Dispatch and generate invoice
            </Button>
          )}
        </div>
      </div>

      <div className="bg-white border border-blue-100 rounded-xl shadow-sm grid grid-cols-2 lg:grid-cols-4 divide-x divide-blue-50">
        <Stat label="Items requested" value={fmt(items.length)} />
        <Stat label="Total quantity" value={fmt(totalQty)} sub={totalUnit || "mixed units"} />
        <Stat
          label="Payment status"
          value={invoiceStatus}
          sub={
            d.invoice?.status === "PAID" && d.invoice?.paidAt
              ? `${formatDate(d.invoice.paidAt)}${d.invoice.paymentMethod ? ` · ${d.invoice.paymentMethod}` : ""}`
              : undefined
          }
          tone={invoiceStatus === "PAID" ? "text-emerald-700" : "text-amber-700"}
        />
        <Stat label="Billing invoice" value={invoiceNo || "—"} />
      </div>

      {reasonInfo && (
        <div
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 flex items-start gap-3"
          data-testid="dispatch-detail-reason-banner"
        >
          <XCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <div className="min-w-0 text-xs">
            <div className="font-bold text-rose-900">{reasonInfo.label} reason</div>
            <p className="text-rose-800 mt-0.5 whitespace-pre-wrap break-words">{reasonInfo.reason}</p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        <div className="lg:col-span-2 space-y-5">
          <Card title="Customer and dispatch info">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 p-5 text-xs">
              <div>
                <span className="text-slate-500 block mb-0.5">Customer name</span>
                <span className="font-semibold text-[#08205c]">{customerName}</span>
              </div>
              <div>
                <span className="text-slate-500 block mb-0.5">Contact</span>
                <span className="font-medium text-slate-700">{customerPhone} · {customerEmail}</span>
              </div>
              <div className="sm:col-span-2">
                <span className="text-slate-500 block mb-0.5">Dispatch location</span>
                <span className="font-medium text-slate-700">{dispatchLocation}</span>
              </div>
              {d?.notes && (
                <div className="sm:col-span-2 pt-3 border-t border-blue-50">
                  <span className="text-slate-500 block mb-0.5">Notes and instructions</span>
                  <p className="font-medium text-slate-700 italic">{d.notes}</p>
                </div>
              )}
            </div>
          </Card>

          <Card title="Dispatch items" subtitle={`${items.length} ${items.length === 1 ? "item" : "items"} requested`}>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="text-[11px] font-semibold text-slate-500 border-b border-blue-50 bg-white">
                    <th className="px-5 py-2.5 w-10">#</th>
                    <th className="px-3 py-2.5">Stock ID</th>
                    <th className="px-3 py-2.5">Product</th>
                    <th className="px-3 py-2.5">Batch / lot #</th>
                    <th className="px-3 py-2.5">In date</th>
                    <th className="px-3 py-2.5">Unit</th>
                    <th className="px-5 py-2.5 text-right">Requested qty</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-blue-50">
                  {items.length === 0 ? (
                    <tr><td colSpan={7} className="py-8 text-center text-slate-400">No items found in this dispatch request.</td></tr>
                  ) : (
                    items.map((it, idx) => {
                      const unit = itemUnit(it);
                      const stockRef = it.inventory?.businessId || it.stockBusinessId || "—";
                      return (
                        <tr key={idx} className="hover:bg-blue-50/40">
                          <td className="px-5 py-3 text-slate-400 font-mono text-[11px]">{idx + 1}</td>
                          <td className="px-3 py-3 font-mono font-semibold text-slate-800 whitespace-nowrap">{stockRef}</td>
                          <td className="px-3 py-3 font-semibold text-[#08205c]">{it.productName || it.product?.name || it.name || "—"}</td>
                          <td className="px-3 py-3 font-mono text-slate-600">{it.batchNumber || it.batch?.batchNumber || it.batchNo || "—"}</td>
                          <td className="px-3 py-3 font-mono text-slate-600">{formatDate(it.inDate || it.inventory?.inDate)}</td>
                          <td className="px-3 py-3">
                            <span className="inline-flex px-2 py-0.5 rounded text-[11px] font-mono font-semibold bg-blue-50 text-slate-700 border border-blue-100">{unit}</span>
                          </td>
                          <td className="px-5 py-3 font-semibold text-[#08205c] text-right font-mono">
                            {fmt(itemQty(it))} <span className="text-slate-400 font-normal text-[11px]">{unit}</span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
                {items.length > 0 && (
                  <tfoot>
                    <tr className="bg-blue-50 border-t-2 border-blue-200 font-bold text-xs">
                      <td colSpan={6} className="px-5 py-2.5 text-[#08205c]">Total ({items.length})</td>
                      <td className="px-5 py-2.5 text-right font-mono">{fmt(totalQty)} {totalUnit}</td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </Card>
        </div>

        <div className="space-y-5">
          <Card title="Billing and invoice">
            <InfoRow label="Dispatch inv. ID"><span className="font-mono font-bold text-indigo-700">{dispatchInvNo}</span></InfoRow>
            <InfoRow label="Billing invoice #"><span className="font-mono font-bold">{invoiceNo || "—"}</span></InfoRow>
            <InfoRow label="Payment status">
              <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wider border ${
                invoiceStatus === "PAID" ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-amber-50 text-amber-700 border-amber-200"
              }`}>{invoiceStatus}</span>
            </InfoRow>
            <InfoRow label="Inventory ref"><span className="font-mono bg-blue-50 px-2 py-0.5 rounded">{inventoryRef}</span></InfoRow>
          </Card>

          <Card title="Dispatch timeline">
            <ol className="p-5 space-y-4">
              {timeline.map((t, i) => (
                <li key={t.label} className="flex items-start gap-3">
                  <div className="flex flex-col items-center">
                    <span className={`mt-0.5 w-3 h-3 rounded-full border-2 ${t.date ? "bg-emerald-500 border-emerald-500" : "bg-white border-blue-200"}`} />
                    {i < timeline.length - 1 && <span className="w-px flex-1 min-h-[18px] bg-blue-100 mt-1" />}
                  </div>
                  <div className="flex-1 flex items-center justify-between gap-3 text-xs -mt-0.5">
                    <span className={t.date ? "text-slate-800 font-medium" : "text-slate-400"}>{t.label}</span>
                    <span className={`font-mono ${t.date ? "text-[#08205c] font-semibold" : "text-slate-400"}`}>{formatDate(t.date)}</span>
                  </div>
                </li>
              ))}
            </ol>
          </Card>
        </div>
      </div>

      {/* Reject */}
      <ModalShell
        open={rejectModalOpen}
        onOpenChange={setRejectModalOpen}
        icon={XCircle}
        tone="rose"
        title="Reject dispatch request"
        subtitle={`Tell ${customerName} why ${dispatchId} cannot be dispatched.`}
        footer={
          <>
            <Button type="button" variant="outline" className="h-9 px-4 text-xs" onClick={() => setRejectModalOpen(false)} disabled={rejectMutation.isPending}>Cancel</Button>
            <Button type="button" onClick={handleConfirmReject} disabled={rejectMutation.isPending || !rejectReason.trim()} className="h-9 px-4 text-xs font-semibold bg-rose-600 text-white hover:bg-rose-700 gap-1.5">
              {rejectMutation.isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Confirm rejection
            </Button>
          </>
        }
      >
        <div>
          <label className={LABEL}>Rejection reason <span className="text-rose-500">*</span></label>
          <textarea
            rows={4}
            placeholder="e.g. Insufficient stock, damaged items, incorrect batch…"
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            className="w-full text-sm rounded-lg border border-blue-100 bg-white p-3 focus:border-rose-500 focus:ring-1 focus:ring-rose-500 outline-none transition resize-none"
            autoFocus
          />
        </div>
      </ModalShell>

      <CompleteDispatchDialog
        open={completeModalOpen}
        onClose={() => setCompleteModalOpen(false)}
        dispatchRequest={d}
        onCompleted={() => {
          setCompleteModalOpen(false);
          refresh();
          toast.success("Dispatch completed and invoice generated");
        }}
      />
    </div>
  );
}

/* ====================== dispatch and bill dialog ====================== */

function CompleteDispatchDialog(props) {
  const { open, onClose, setOpen, dispatchRequest, onCompleted } = props;
  const handleClose = () => {
    if (typeof onClose === "function") onClose();
    else if (typeof setOpen === "function") setOpen(false);
    else if (typeof props.onOpenChange === "function") props.onOpenChange(false);
  };
  const [gstPercentage, setGstPercentage] = useState(18);
  const [chargePresets, setChargePresets] = useState([]);
  const [selectedPresets, setSelectedPresets] = useState([]);
  const [customCharges, setCustomCharges] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (open) {
      setError(null);
      setGstPercentage(18);
      setSelectedPresets([]);
      setCustomCharges([]);
      API.get("/charge-masters", { params: { status: "ACTIVE" } })
        .then((res) => setChargePresets(res.data?.data || res.data || []))
        .catch(() => setChargePresets([]));
    }
  }, [open]);

  const togglePreset = (preset) => {
    const exists = selectedPresets.find((c) => c.chargeMasterId === preset.id);
    if (exists) {
      setSelectedPresets(selectedPresets.filter((c) => c.chargeMasterId !== preset.id));
    } else {
      setSelectedPresets([...selectedPresets, { chargeMasterId: preset.id, name: preset.name, amount: preset.defaultAmount || 0 }]);
    }
  };

  const handlePresetAmountChange = (chargeMasterId, amount) =>
    setSelectedPresets(selectedPresets.map((c) => (c.chargeMasterId === chargeMasterId ? { ...c, amount: Number(amount) || 0 } : c)));

  const addCustomCharge = () => setCustomCharges([...customCharges, { id: Date.now(), name: "", amount: 0 }]);
  const removeCustomCharge = (cid) => setCustomCharges(customCharges.filter((c) => c.id !== cid));
  const updateCustomCharge = (cid, field, value) =>
    setCustomCharges(customCharges.map((c) => (c.id === cid ? { ...c, [field]: field === "amount" ? Number(value) || 0 : value } : c)));

  const handleSubmit = async (e) => {
    e?.preventDefault?.();
    setSubmitting(true);
    setError(null);
    try {
      const additionalCharges = [
        ...selectedPresets.map((c) => ({ chargeMasterId: c.chargeMasterId, name: c.name, amount: Number(c.amount) || 0 })),
        ...customCharges.filter((c) => c.name.trim() !== "").map((c) => ({ name: c.name.trim(), amount: Number(c.amount) || 0 })),
      ];
      const payload = { gstPercentage: Number(gstPercentage) || 0, additionalCharges };
      const res = await API.post(`/dispatch-requests/${dispatchRequest.id}/complete`, payload);
      const data = res.data?.data || res.data;
      if (typeof onCompleted === "function") onCompleted(data);
      if (typeof props.onComplete === "function") props.onComplete(data);
      handleClose();
    } catch (err) {
      setError(err.response?.data?.message || err.message || "Failed to complete dispatch");
    } finally {
      setSubmitting(false);
    }
  };

  const totalAdditional =
    selectedPresets.reduce((sum, c) => sum + (Number(c.amount) || 0), 0) +
    customCharges.reduce((sum, c) => sum + (Number(c.amount) || 0), 0);

  return (
    <ModalShell
      open={!!open}
      onOpenChange={(o) => !o && handleClose()}
      icon={Receipt}
      tone="emerald"
      title="Dispatch and bill"
      subtitle={dispatchRequest?.businessId ? `Ref ${dispatchRequest.businessId}. Choose the tax and any extra charges for the invoice.` : "Choose the tax and any extra charges for the invoice."}
      footer={
        <>
          <Button type="button" variant="outline" onClick={handleClose} disabled={submitting} className="h-9 px-4 text-xs">Cancel</Button>
          <Button type="button" onClick={handleSubmit} disabled={submitting} className="h-9 px-4 text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 gap-1.5">
            {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {submitting ? "Processing..." : "Dispatch and bill"}
          </Button>
        </>
      }
    >
      {error && (
        <div className="rounded-lg bg-rose-50 p-3 text-xs text-rose-700 border border-rose-200 font-medium">{error}</div>
      )}

      <div className="rounded-xl border border-blue-100 bg-white p-4">
        <label className={LABEL}>GST percentage</label>
        <div className="relative w-32">
          <Input type="number" min="0" max="100" value={gstPercentage} onChange={(e) => setGstPercentage(e.target.value)} className="h-10 pr-8 text-sm font-mono bg-white" />
          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">%</span>
        </div>
      </div>

      <div className="rounded-xl border border-blue-100 bg-white overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-blue-50 bg-blue-50/60">
          <div>
            <div className="text-sm font-semibold text-[#08205c]">Additional charges</div>
            <div className="text-xs text-slate-500">Tick a saved charge or add your own.</div>
          </div>
          <Button type="button" variant="outline" onClick={addCustomCharge} className="h-8 px-3 text-xs gap-1">
            <Plus className="w-3.5 h-3.5" /> Add custom
          </Button>
        </div>

        <div className="divide-y divide-blue-50">
          {chargePresets.map((preset) => {
            const active = selectedPresets.find((c) => c.chargeMasterId === preset.id);
            return (
              <div key={preset.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs">
                <label className="flex items-center gap-2.5 cursor-pointer font-medium text-slate-800">
                  <input type="checkbox" checked={!!active} onChange={() => togglePreset(preset)} className="h-4 w-4 rounded border-blue-200 text-[#08205c] focus:ring-[#1d4ed8]" />
                  <span>{preset.name}</span>
                </label>
                {active && (
                  <div className="relative w-28">
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs">₹</span>
                    <Input type="number" value={active.amount ?? preset.defaultAmount ?? 0} onChange={(e) => handlePresetAmountChange(preset.id, e.target.value)} className="h-8 pl-6 pr-2 text-right text-xs font-mono bg-white" />
                  </div>
                )}
              </div>
            );
          })}

          {customCharges.map((charge) => (
            <div key={charge.id} className="flex items-center gap-2 px-4 py-2.5">
              <Input type="text" placeholder="Charge name" value={charge.name} onChange={(e) => updateCustomCharge(charge.id, "name", e.target.value)} className="h-8 flex-1 text-xs bg-white" />
              <div className="relative w-28">
                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs">₹</span>
                <Input type="number" placeholder="Amount" value={charge.amount || ""} onChange={(e) => updateCustomCharge(charge.id, "amount", e.target.value)} className="h-8 pl-6 pr-2 text-right text-xs font-mono bg-white" />
              </div>
              <button type="button" onClick={() => removeCustomCharge(charge.id)} className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition" aria-label="Remove charge">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}

          {chargePresets.length === 0 && customCharges.length === 0 && (
            <div className="px-4 py-6 text-center text-xs text-slate-400">No additional charges. Use "Add custom" if you need one.</div>
          )}
        </div>

        <div className="flex items-center justify-between px-4 py-3 border-t border-blue-100 bg-blue-50 text-xs font-bold">
          <span className="text-slate-700">Total additional charges</span>
          <span className="font-mono text-[#08205c]">₹{totalAdditional.toLocaleString("en-IN")}</span>
        </div>
      </div>
    </ModalShell>
  );
}