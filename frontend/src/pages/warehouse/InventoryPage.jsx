import React, { useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import API, { downloadAuthenticatedFile } from "@/lib/api";
import PageHeader from "@/components/PageHeader";
import { TableSkeleton } from "@/components/Skeletons";
import EmptyState from "@/components/EmptyState";
import ListToolbar from "@/components/ListToolbar";
import AddStockDialog from "@/components/AddStockDialog";
import BulkImportDialog from "@/components/BulkImportDialog";
import DatePeriodFilterBar, {
  DATE_PERIOD_OPTIONS,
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
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Package,
  MoreVertical,
  ArrowUpCircle,
  ArrowDownCircle,
  History,
  Pencil,
  Trash2,
  Loader2,
  AlertCircle,
  Clock,
  CheckCircle2,
  XCircle,
  Layers,
  Truck,
  Plus,
  Download,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { formatDate } from "@/lib/format";

/* ============================ helpers ============================ */

const fmt = (n) => Number(n ?? 0).toLocaleString("en-IN");
const pct = (part, whole) => (whole > 0 ? Math.max(0, Math.min(100, Math.round((part / whole) * 100))) : 0);
const normRef = (v) => String(v || "").replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
const LABEL = "block text-[11px] font-semibold text-slate-500 mb-1.5";

function formatTxDate(dateStr) {
  if (!dateStr) return { date: "—", time: "" };
  const d = new Date(dateStr);
  const date = d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
  let hours = d.getHours();
  const minutes = d.getMinutes().toString().padStart(2, "0");
  const ampm = hours >= 12 ? "PM" : "AM";
  hours = hours % 12 || 12;
  return { date, time: `${hours.toString().padStart(2, "0")}:${minutes} ${ampm}` };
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

function Pagination({ page, pageCount, total, pageSize, shown, onPage, onPageSize }) {
  const from = shown === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = (page - 1) * pageSize + shown;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-blue-100 bg-blue-50/50 text-xs text-slate-600">
      <div className="flex flex-wrap items-center gap-4">
        <span>
          {total != null ? (
            <>Showing <strong className="text-[#08205c]">{from}–{to}</strong> of <strong className="text-[#08205c]">{fmt(total)}</strong></>
          ) : (
            <>Page <strong className="text-[#08205c]">{page}</strong> of <strong className="text-[#08205c]">{pageCount}</strong></>
          )}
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
  amber: "bg-amber-50 border-amber-100 text-amber-600",
  zinc: "bg-blue-50 border-blue-100 text-slate-600",
  rose: "bg-rose-50 border-rose-100 text-rose-600",
};

function ModalShell({ open, onOpenChange, icon: Icon, tone = "blue", title, subtitle, aside, size = "sm:max-w-lg", footer, children }) {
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
            {aside}
          </div>
        </DialogHeader>
        <div className="px-6 py-5 space-y-4 max-h-[68vh] overflow-y-auto bg-blue-50/40">{children}</div>
        {footer && (
          <DialogFooter className="px-6 py-3 border-t border-blue-100 bg-white gap-2 sm:justify-end">{footer}</DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Field({ label, children }) {
  return (
    <div>
      <label className={LABEL}>{label}</label>
      {children}
    </div>
  );
}

function ItemSummary({ item, unit, right }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-blue-100 bg-white px-4 py-3">
      <div className="min-w-0">
        <div className="text-sm font-semibold text-[#08205c] truncate">{item?.productName || "—"}</div>
        <div className="text-[11px] text-slate-500 mt-0.5">
          {item?.companyName || "—"} · Batch <span className="font-mono">{item?.batchNumber || "—"}</span>
        </div>
      </div>
      {right ?? (
        <div className="text-right shrink-0">
          <div className="text-[11px] text-slate-500">Available</div>
          <div className="font-mono font-bold text-[#08205c]">{fmt(item?.availableQuantity)} {unit}</div>
        </div>
      )}
    </div>
  );
}

function ApprovalStatusBadge({ status, rejectionReason }) {
  const normalized = (status || "APPROVED").toUpperCase();
  if (normalized === "PENDING_APPROVAL") {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-200">
        <Clock className="w-3 h-3 text-amber-600" />
        Pending approval
      </span>
    );
  }
  if (normalized === "REJECTED") {
    return (
      <div className="flex flex-col items-start gap-0.5">
        <span
          title={rejectionReason || "Rejected by customer"}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-rose-50 text-rose-700 border border-rose-200"
        >
          <XCircle className="w-3 h-3 text-rose-600" />
          Rejected
        </span>
        {rejectionReason && (
          <span className="text-[11px] leading-snug text-rose-700 max-w-[220px] whitespace-normal break-words" title={rejectionReason}>
            Reason: {rejectionReason}
          </span>
        )}
      </div>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
      <CheckCircle2 className="w-3 h-3 text-emerald-600" />
      Approved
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

const TX_TYPE = (rawType) => {
  if (rawType.includes("DISPATCH")) return { cls: "bg-rose-50 text-rose-700 border-rose-200", sign: "-" };
  if (rawType.includes("DECREASE")) return { cls: "bg-amber-50 text-amber-800 border-amber-200", sign: "-" };
  if (rawType.includes("INCREASE") || rawType.includes("INITIAL") || rawType.includes("CREATE"))
    return { cls: "bg-emerald-50 text-emerald-700 border-emerald-200", sign: "+" };
  return { cls: "bg-blue-50 text-blue-700 border-blue-200", sign: "" };
};

/* ============================== page ============================== */

export function InventoryPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [search, setSearch] = useState("");
  const [customerId, setCustomerId] = useState("");
  const [approvalStatus, setApprovalStatus] = useState("");
  const [selectedPeriod, setSelectedPeriod] = useState("ALL");
  const [selectedYear, setSelectedYear] = useState(() => new Date().getFullYear());
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const [adjustModal, setAdjustModal] = useState({ open: false, type: "increase", item: null, quantity: "", reason: "", error: "" });
  const [historyModal, setHistoryModal] = useState({ open: false, item: null });
  const [editModal, setEditModal] = useState({
    open: false, item: null, productName: "", companyName: "", batchNumber: "", cartonQuantity: "", unit: "", inDate: "", customerId: "",
  });
  const [deleteModal, setDeleteModal] = useState({ open: false, item: null });
  const [addStockOpen, setAddStockOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  const customersQ = useQuery({
    queryKey: ["customers-lite"],
    queryFn: () => API.get("/customers", { params: { limit: 100 } }).then((r) => r.data.data),
  });

  const productsQ = useQuery({
    queryKey: ["product-master-lite"],
    queryFn: () => API.get("/product-master", { params: { limit: 100 } }).then((r) => r.data.data || []),
  });

  const dispatchesQ = useQuery({
    queryKey: ["inventory-linked-dispatches"],
    queryFn: () =>
      API.get("/dispatch-requests", { params: { page: 1, limit: 100 } }).then((r) => {
        const raw = r.data?.data ?? r.data ?? [];
        return Array.isArray(raw) ? raw : raw.items || raw.data || [];
      }),
  });

  const dispatchesByStock = useMemo(() => {
    const map = new Map();
    (dispatchesQ.data || []).forEach((d) => {
      const items = Array.isArray(d.items) ? d.items : [];
      items.forEach((it) => {
        const keys = [
          it.inventory?.businessId,
          it.stockBusinessId,
          it.inventoryId,
          it.inventory?.id,
        ]
          .map(normRef)
          .filter(Boolean);

        keys.forEach((key) => {
          if (!map.has(key)) map.set(key, new Map());
          map.get(key).set(d.id, d);
        });
      });
    });
    return map;
  }, [dispatchesQ.data]);

  const hasClientFilter =
    Boolean(search.trim()) ||
    Boolean(customerId) ||
    Boolean(approvalStatus) ||
    selectedPeriod !== "ALL" ||
    Boolean(startDate) ||
    Boolean(endDate);

  const q = useQuery({
    queryKey: ["inventory", { page, pageSize, hasClientFilter }],
    queryFn: () =>
      API.get("/inventory", {
        params: {
          page: hasClientFilter ? 1 : page,
          limit: hasClientFilter ? 100 : pageSize,
        },
      }).then((r) => r.data),
  });

  const historyQ = useQuery({
    queryKey: ["inventory-history", historyModal.item?.id],
    queryFn: () => API.get("/inventory/" + historyModal.item?.id).then((r) => r.data.data || r.data),
    enabled: !!historyModal.open && !!historyModal.item?.id,
  });

  const adjustMutation = useMutation({
    mutationFn: ({ id, type, quantity, reason }) =>
      API.post("/inventory/" + id + "/" + type, { quantity: Number(quantity), reason }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["inventory"] });
      setAdjustModal({ open: false, type: "increase", item: null, quantity: "", reason: "", error: "" });
      toast.success("Stock quantity updated");
    },
    onError: (err) => toast.error(err.response?.data?.message || "Adjustment failed"),
  });

  const editMutation = useMutation({
    mutationFn: ({ id, data }) => API.patch("/inventory/" + id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["inventory"] });
      setEditModal({ open: false, item: null, productName: "", companyName: "", batchNumber: "", cartonQuantity: "", unit: "", inDate: "", customerId: "" });
      toast.success("Stock batch updated");
    },
    onError: (err) => toast.error(err.response?.data?.message || "Update failed"),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => API.delete("/inventory/" + id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["inventory"] });
      setDeleteModal({ open: false, item: null });
      toast.success("Stock batch deleted");
    },
    onError: (err) => toast.error(err.response?.data?.message || "Delete failed"),
  });

  const customerList = customersQ.data || [];
  const productList = productsQ.data || [];

  const customerMap = useMemo(() => {
    const map = new Map();
    customerList.forEach((c) => {
      if (c?.id) {
        map.set(c.id, c.businessName || c.name || "");
      }
    });
    return map;
  }, [customerList]);

  const getCustomerName = (item) => {
    if (!item) return "";
    return (
      item.customerName ||
      item.customer?.businessName ||
      item.customer?.name ||
      customerMap.get(item.customerId) ||
      ""
    );
  };

  const rawItems = q.data?.data || [];

  // Search-filtered items (includes customer name, product, company, batch, stock ID)
  const searchFilteredItems = useMemo(() => {
    const term = search.trim().toLowerCase();
    return rawItems.filter((item) => {
      if (customerId && item.customerId !== customerId) return false;
      if (approvalStatus && (item.approvalStatus || "APPROVED") !== approvalStatus) return false;

      if (!term) return true;

      const custName = getCustomerName(item).toLowerCase();
      const prodName = String(item.productName || "").toLowerCase();
      const compName = String(item.companyName || "").toLowerCase();
      const batchNo = String(item.batchNumber || "").toLowerCase();
      const stockId = String(item.businessId || item.id || "").toLowerCase();

      return (
        custName.includes(term) ||
        prodName.includes(term) ||
        compName.includes(term) ||
        batchNo.includes(term) ||
        stockId.includes(term)
      );
    });
  }, [rawItems, search, customerId, approvalStatus, customerMap]);

  const periodCounts = useMemo(() => {
    const map = {};
    DATE_PERIOD_OPTIONS.forEach((opt) => {
      map[opt.key] = searchFilteredItems.filter((i) => matchesDatePeriod(i.inDate, opt.key, selectedYear)).length;
    });
    return map;
  }, [searchFilteredItems, selectedYear]);

  const items = useMemo(() => {
    return searchFilteredItems.filter((i) => {
      if (!matchesDatePeriod(i.inDate, selectedPeriod, selectedYear)) return false;
      if (startDate) {
        const itemDt = parseLocalDate(i.inDate);
        const fromDt = parseLocalDate(startDate);
        if (!itemDt || !fromDt) return false;
        if (itemDt < new Date(fromDt.getFullYear(), fromDt.getMonth(), fromDt.getDate(), 0, 0, 0, 0)) return false;
      }
      if (endDate) {
        const itemDt = parseLocalDate(i.inDate);
        const toDt = parseLocalDate(endDate);
        if (!itemDt || !toDt) return false;
        if (itemDt > new Date(toDt.getFullYear(), toDt.getMonth(), toDt.getDate(), 23, 59, 59, 999)) return false;
      }
      return true;
    });
  }, [searchFilteredItems, selectedPeriod, selectedYear, startDate, endDate]);

  const meta = q.data?.meta?.pagination || { page: 1, totalPages: 1 };
  const serverTotal = meta.total ?? meta.totalItems ?? meta.totalCount ?? null;
  const pageCount = hasClientFilter ? Math.max(1, Math.ceil(items.length / pageSize)) : Math.max(1, meta.totalPages || 1);
  const safePage = Math.min(page, pageCount);
  const totalRecords = hasClientFilter ? items.length : serverTotal;
  const pagedItems = useMemo(
    () => (hasClientFilter ? items.slice((safePage - 1) * pageSize, safePage * pageSize) : items),
    [hasClientFilter, items, safePage, pageSize]
  );

  const getItemUnit = (item) => {
    if (!item) return "CTN";
    if (item.unit) return item.unit;
    const match =
      productList.find(
        (p) =>
          (p.name || p.productName || "").trim().toLowerCase() === (item.productName || "").trim().toLowerCase() &&
          (!p.companyName || (p.companyName || "").trim().toLowerCase() === (item.companyName || "").trim().toLowerCase())
      ) ||
      productList.find((p) => (p.name || p.productName || "").trim().toLowerCase() === (item.productName || "").trim().toLowerCase());
    return match?.unit || "CTN";
  };

  const totals = (list) => {
    const units = new Set(list.map((i) => getItemUnit(i)));
    return {
      total: list.reduce((s, i) => s + Number(i.cartonQuantity || 0), 0),
      available: list.reduce((s, i) => s + Number(i.availableQuantity || 0), 0),
      unit: units.size === 1 ? Array.from(units)[0] : "",
    };
  };
  const pageTotals = totals(pagedItems);
  const allTotals = totals(items);
  const pendingCount = items.filter((i) => (i.approvalStatus || "APPROVED") === "PENDING_APPROVAL").length;

  const historyRowsWithAvailable = useMemo(() => {
    const rawTxs = historyQ.data?.transactions || historyQ.data?.inventoryTransactions || [];
    if (rawTxs.length === 0) return [];
    const currentAvail = Number(historyQ.data?.availableQuantity ?? historyModal.item?.availableQuantity ?? 0);

    const hasExplicitBalance = rawTxs.every((t) => t.balanceAfter != null || t.availableAfter != null || t.remainingQuantity != null);
    if (hasExplicitBalance) {
      return rawTxs.map((t) => ({ ...t, computedAvailable: t.balanceAfter ?? t.availableAfter ?? t.remainingQuantity }));
    }

    const isNewestFirst =
      rawTxs.length < 2 || new Date(rawTxs[0].createdAt).getTime() >= new Date(rawTxs[rawTxs.length - 1].createdAt).getTime();
    const orderedNewestFirst = isNewestFirst ? [...rawTxs] : [...rawTxs].reverse();
    let running = currentAvail;

    const annotatedNewestFirst = orderedNewestFirst.map((t) => {
      const availAtThisPoint = running;
      const rawType = (t.type || "").toUpperCase();
      const qty = Math.abs(Number(t.quantity ?? t.changeQuantity ?? t.cartons ?? 0));
      if (rawType.includes("DECREASE") || rawType.includes("DISPATCH") || rawType.includes("OUT")) {
        running += qty;
      } else if (rawType.includes("INCREASE") || rawType.includes("INITIAL") || rawType.includes("CREATE") || rawType.includes("IN")) {
        running = Math.max(0, running - qty);
      }
      return { ...t, computedAvailable: availAtThisPoint };
    });
    return isNewestFirst ? annotatedNewestFirst : annotatedNewestFirst.reverse();
  }, [historyQ.data, historyModal.item]);

  /* ---- adjust dialog helpers ---- */
  const validateAdjust = (type, val, item) => {
    if (val === "") return "";
    const num = Number(val);
    if (num <= 0) return "Quantity must be greater than 0.";
    if (type === "decrease" && item && num > (item.availableQuantity ?? 0)) {
      return `Cannot decrease more than available stock (${item.availableQuantity ?? 0} ${getItemUnit(item)}).`;
    }
    return "";
  };
  const closeAdjust = () => setAdjustModal((p) => ({ ...p, open: false, error: "" }));
  const adjUnit = getItemUnit(adjustModal.item);
  const adjQty = Number(adjustModal.quantity) || 0;
  const adjAvail = Number(adjustModal.item?.availableQuantity ?? 0);
  const adjAfter = adjustModal.type === "increase" ? adjAvail + adjQty : adjAvail - adjQty;
  const submitAdjust = () => {
    const err = validateAdjust(adjustModal.type, adjustModal.quantity, adjustModal.item) || (adjQty <= 0 ? "Quantity must be greater than 0." : "");
    if (err) {
      setAdjustModal((p) => ({ ...p, error: err }));
      return;
    }
    adjustMutation.mutate({ id: adjustModal.item?.id, type: adjustModal.type, quantity: adjustModal.quantity, reason: adjustModal.reason });
  };

  const openAdjust = (type, item) => setAdjustModal({ open: true, type, item, quantity: "", reason: "", error: "" });
  const histUnit = historyQ.data?.unit || getItemUnit(historyModal.item);
  const editCustomerName = customerList.find((c) => c.id === editModal.customerId)?.businessName;

  const resetToFirst = (fn) => (v) => {
    fn(v);
    setPage(1);
  };

  const exportStockReport = async (format) => {
    try {
      await downloadAuthenticatedFile(
        "/inventory/export",
        {
          format,
          search: search.trim() || undefined,
          customerId: customerId || undefined,
          approvalStatus: approvalStatus || undefined,
        },
        `stock-report.${format}`
      );
      toast.success(`Stock report downloaded (${format.toUpperCase()})`);
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div data-testid="inventory-page" className="p-6 space-y-4">
      <PageHeader
        title="Inventory"
        description="Stock batches physically stored in your warehouse."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="h-10" data-testid="inv-export-btn">
                  <Download className="w-4 h-4 mr-1.5" /> Stock Report
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48 bg-white">
                <DropdownMenuItem onClick={() => exportStockReport("csv")} data-testid="inv-export-csv">
                  Download CSV
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => exportStockReport("xlsx")} data-testid="inv-export-xlsx">
                  Download Excel (.xlsx)
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <Button
              variant="outline"
              onClick={() => setImportOpen(true)}
              className="h-10"
              data-testid="inv-import-btn"
            >
              <Upload className="w-4 h-4 mr-1.5" /> Bulk Import
            </Button>
            <Button
              onClick={() => setAddStockOpen(true)}
              className="bg-[#1d4ed8] hover:bg-[#1e40af] text-white h-10"
              data-testid="inv-add-stock-btn"
            >
              <Plus className="w-4 h-4 mr-1.5" /> Add stock
            </Button>
          </div>
        }
      />

      <DatePeriodFilterBar
        selectedPeriod={selectedPeriod}
        selectedYear={selectedYear}
        counts={periodCounts}
        onPeriodChange={(period) => {
          setSelectedPeriod(period);
          if (period !== "ALL") {
            setStartDate("");
            setEndDate("");
          }
          setPage(1);
        }}
        onYearChange={(yr) => {
          setSelectedYear(yr);
          setSelectedPeriod("YEARLY");
          setStartDate("");
          setEndDate("");
          setPage(1);
        }}
      />

      {/* Filters */}
      <div className="flex flex-col xl:flex-row items-stretch xl:items-center gap-3">
        <div className="flex-1">
          <ListToolbar
            search={search}
            onSearchChange={resetToFirst(setSearch)}
            placeholder="Search customer, product, company, batch…"
            testIdPrefix="inv"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Input
            type="date"
            className="w-36 h-10 text-xs bg-white"
            value={startDate}
            onChange={(e) => {
              setStartDate(e.target.value);
              if (e.target.value) setSelectedPeriod("ALL");
              setPage(1);
            }}
          />
          <span className="text-xs text-slate-400">to</span>
          <Input
            type="date"
            className="w-36 h-10 text-xs bg-white"
            value={endDate}
            onChange={(e) => {
              setEndDate(e.target.value);
              if (e.target.value) setSelectedPeriod("ALL");
              setPage(1);
            }}
          />
          <Select value={approvalStatus || "ALL"} onValueChange={(v) => { setApprovalStatus(v === "ALL" ? "" : v); setPage(1); }}>
            <SelectTrigger className="w-44 h-10 text-xs bg-white" data-testid="inv-approval-filter">
              <SelectValue placeholder="All approval status" />
            </SelectTrigger>
            <SelectContent className="bg-white">
              <SelectItem value="ALL">All statuses</SelectItem>
              <SelectItem value="PENDING_APPROVAL">Pending approval</SelectItem>
              <SelectItem value="APPROVED">Approved</SelectItem>
              <SelectItem value="REJECTED">Rejected</SelectItem>
            </SelectContent>
          </Select>
          <Select value={customerId || "ALL"} onValueChange={(v) => { setCustomerId(v === "ALL" ? "" : v); setPage(1); }}>
            <SelectTrigger className="w-48 h-10 text-xs bg-white">
              <SelectValue placeholder="All customers" />
            </SelectTrigger>
            <SelectContent className="bg-white">
              <SelectItem value="ALL">All customers</SelectItem>
              {customerList.map((c) => (
                <SelectItem key={c.id} value={c.id}>{c.businessName}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Summary */}
      {!q.isLoading && items.length > 0 && (
        <div className="bg-white border border-blue-100 rounded-xl shadow-sm grid grid-cols-2 lg:grid-cols-4 divide-x divide-blue-50">
          <Stat label={hasClientFilter ? "Batches in view" : "Batches on this page"} value={fmt(items.length)} sub={totalRecords != null && !hasClientFilter ? `${fmt(totalRecords)} in total` : undefined} />
          <Stat label="Total quantity" value={fmt(allTotals.total)} sub={allTotals.unit || "mixed units"} />
          <Stat
            label="Available"
            value={fmt(allTotals.available)}
            tone="text-emerald-700"
            sub={`${pct(allTotals.available, allTotals.total)}% of total quantity`}
          />
          <Stat label="Pending approval" value={fmt(pendingCount)} tone={pendingCount ? "text-amber-700" : "text-[#08205c]"} sub="batches awaiting customer" />
        </div>
      )}

      {/* Table */}
      <div className="bg-white rounded-xl border border-blue-100 overflow-hidden shadow-sm">
        {q.isLoading ? (
          <TableSkeleton rows={6} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={Package}
            title={hasClientFilter ? "No inventory found for selected filter" : "No inventory yet"}
            description={hasClientFilter ? "Try clearing your search or switching to another period or customer." : "Add your first stock batch to get started."}
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm" data-testid="inventory-table">
                <thead className="bg-blue-50/60 border-b border-blue-100">
                  <tr className="border-b border-blue-100">
                    <th colSpan={2} className="px-4 py-2 text-center text-xs font-bold text-slate-800">Stock</th>
                    <th colSpan={2} className="px-4 py-2 text-center text-xs font-bold text-slate-800 border-l border-blue-100">Product and customer</th>
                    <th colSpan={3} className="px-4 py-2 text-center text-xs font-bold text-slate-800 border-l border-blue-100">Details</th>
                    <th colSpan={2} className="px-4 py-2 text-center text-xs font-bold text-emerald-700 border-l border-blue-100">Quantity</th>
                    <th className="w-10 border-l border-blue-100" />
                  </tr>
                  <tr className="text-[11px] font-semibold text-slate-500">
                    <th className="text-left px-4 py-2.5">Stock ID</th>
                    <th className="text-left px-4 py-2.5">Batch</th>
                    <th className="text-left px-4 py-2.5 border-l border-blue-100">Product</th>
                    <th className="text-left px-4 py-2.5">Customer</th>
                    <th className="text-right px-4 py-2.5 border-l border-blue-100">Rate / week</th>
                    <th className="text-left px-4 py-2.5">In date</th>
                    <th className="text-left px-4 py-2.5">Approval</th>
                    <th className="text-right px-4 py-2.5 border-l border-blue-100">Total</th>
                    <th className="text-right px-4 py-2.5">Available</th>
                    <th className="w-10 px-2 py-2.5 border-l border-blue-100" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-blue-50">
                  {pagedItems.map((i) => {
                    const cust = customerList.find((c) => c.id === i.customerId);
                    const custLabel = getCustomerName(i) || "—";
                    const dailyRate = i.perCartonPerDayRate ?? cust?.perCartonPerDayRate;
                    const isApproved = (i.approvalStatus || "APPROVED") === "APPROVED";
                    const unit = getItemUnit(i);
                    const availPct = pct(Number(i.availableQuantity || 0), Number(i.cartonQuantity || 0));

                    const linkedMap = new Map([
                      ...(dispatchesByStock.get(normRef(i.businessId))?.entries() || []),
                      ...(dispatchesByStock.get(normRef(i.id))?.entries() || []),
                    ]);
                    const linkedDispatches = Array.from(linkedMap.values());
                    const stockRef = i.businessId || i.id;

                    return (
                      <tr key={i.id} className="hover:bg-blue-50/40 transition" data-testid={"inv-row-" + i.id}>
                        <td className="px-4 py-3 font-mono text-xs whitespace-nowrap">
                          <div className="font-semibold text-blue-600">{i.businessId || i.id}</div>
                          <Link
                            to={`/warehouse/dispatch?stockId=${encodeURIComponent(stockRef)}`}
                            className={`mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded font-mono text-[10px] font-semibold border transition ${
                              linkedDispatches.length > 0
                                ? "bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100"
                                : "bg-blue-50/60 text-slate-500 border-blue-100 hover:bg-blue-50"
                            }`}
                          >
                            <Truck className="w-3 h-3" />
                            <span>
                              {linkedDispatches.length} {linkedDispatches.length === 1 ? "request" : "requests"} →
                            </span>
                          </Link>
                        </td>
                        <td className="px-4 py-3 font-mono text-xs font-medium text-slate-800 whitespace-nowrap">{i.batchNumber || "—"}</td>
                        <td className="px-4 py-3 border-l border-blue-50">
                          <div className="font-semibold text-[#08205c] leading-snug">{i.productName}</div>
                          <div className="text-xs text-slate-500 mt-0.5">{i.companyName || "—"}</div>
                        </td>
                        <td className="px-4 py-3 text-slate-600">{custLabel}</td>
                        <td className="px-4 py-3 text-right font-mono text-xs text-slate-800 whitespace-nowrap border-l border-blue-50">
                          {dailyRate != null ? `₹ ${Number(dailyRate).toFixed(2)}` : "—"}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-600 whitespace-nowrap">{formatDate(i.inDate)}</td>
                        <td className="px-4 py-3">
                          <ApprovalStatusBadge status={i.approvalStatus} rejectionReason={i.rejectionReason} />
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs whitespace-nowrap border-l border-blue-50">
                          {fmt(i.cartonQuantity)} <span className="text-slate-400 text-[11px]">{unit}</span>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="font-mono text-xs font-bold text-emerald-700">
                            {fmt(i.availableQuantity)} <span className="text-slate-400 font-normal text-[11px]">{unit}</span>
                          </div>
                          <div className="mt-1.5 ml-auto h-1 w-20 rounded-full bg-blue-50 overflow-hidden" title={`${availPct}% available`}>
                            <div className={`h-full ${availPct > 20 ? "bg-emerald-500" : "bg-amber-500"}`} style={{ width: `${availPct}%` }} />
                          </div>
                        </td>
                        <td className="px-2 py-3 text-right border-l border-blue-50">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <button type="button" aria-label="Row actions" className="p-1.5 rounded text-slate-400 hover:text-[#1d4ed8] hover:bg-blue-50 transition">
                                <MoreVertical className="w-4 h-4" />
                              </button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-52 bg-white shadow-lg rounded-lg border border-blue-50 p-1">
                              <DropdownMenuItem asChild>
                                <Link
                                  to={`/warehouse/dispatch?stockId=${encodeURIComponent(stockRef)}`}
                                  className="flex items-center gap-2 px-3 py-2 text-xs text-slate-700 hover:bg-blue-50/50 cursor-pointer rounded"
                                >
                                  <Truck className="w-4 h-4 text-indigo-600" />
                                  <span>View dispatch requests ({linkedDispatches.length})</span>
                                </Link>
                              </DropdownMenuItem>
                              <DropdownMenuSeparator className="my-1 border-t border-blue-50" />
                              {!isApproved && (
                                <>
                                  <DropdownMenuItem
                                    disabled
                                    className="flex items-center gap-2 px-3 py-2 text-xs text-slate-700 hover:bg-blue-50/50 cursor-pointer rounded disabled:opacity-40 disabled:cursor-not-allowed"
                                  >
                                    <ArrowUpCircle className="w-4 h-4 text-emerald-600" />
                                    <span>Increase quantity</span>
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    disabled
                                    className="flex items-center gap-2 px-3 py-2 text-xs text-slate-700 hover:bg-blue-50/50 cursor-pointer rounded disabled:opacity-40 disabled:cursor-not-allowed"
                                  >
                                    <ArrowDownCircle className="w-4 h-4 text-amber-600" />
                                    <span>Decrease quantity</span>
                                  </DropdownMenuItem>
                                </>
                              )}
                              <DropdownMenuItem
                                onClick={() => setHistoryModal({ open: true, item: i })}
                                className="flex items-center gap-2 px-3 py-2 text-xs text-slate-700 hover:bg-blue-50/50 cursor-pointer rounded"
                              >
                                <History className="w-4 h-4 text-slate-500" />
                                <span>Transaction history</span>
                              </DropdownMenuItem>
                              <DropdownMenuSeparator className="my-1 border-t border-blue-50" />
                              {(i.approvalStatus || "APPROVED") === "PENDING_APPROVAL" && (
                                <DropdownMenuItem
                                  onClick={() =>
                                    setEditModal({
                                      open: true,
                                      item: i,
                                      productName: i.productName || "",
                                      companyName: i.companyName || "",
                                      batchNumber: i.batchNumber || "",
                                      cartonQuantity: i.cartonQuantity != null ? String(i.cartonQuantity) : "",
                                      unit: i.unit || "",
                                      inDate: i.inDate ? i.inDate.slice(0, 10) : "",
                                      customerId: i.customerId || "",
                                    })
                                  }
                                  className="flex items-center gap-2 px-3 py-2 text-xs text-slate-700 hover:bg-blue-50/50 cursor-pointer rounded"
                                  data-testid={`edit-stock-${i.id}`}
                                >
                                  <Pencil className="w-4 h-4 text-slate-500" />
                                  <span>Edit</span>
                                </DropdownMenuItem>
                              )}
                              {!isApproved && (
                                <DropdownMenuItem
                                  onClick={() => setDeleteModal({ open: true, item: i })}
                                  className="flex items-center gap-2 px-3 py-2 text-xs text-rose-600 hover:bg-rose-50 cursor-pointer rounded"
                                  data-testid={`delete-stock-${i.id}`}
                                >
                                  <Trash2 className="w-4 h-4 text-rose-600" />
                                  <span>Delete</span>
                                </DropdownMenuItem>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot className="border-t-2 border-blue-200 text-xs font-bold">
                  {[
                    { label: `Page total (${pagedItems.length})`, t: pageTotals, cls: "bg-blue-50/60", show: true },
                    { label: `Grand total (${items.length})`, t: allTotals, cls: "bg-blue-50", show: hasClientFilter && items.length !== pagedItems.length },
                  ]
                    .filter((r) => r.show)
                    .map((r) => (
                      <tr key={r.label} className={r.cls}>
                        <td colSpan={7} className="px-4 py-2.5 text-[#08205c]">{r.label}</td>
                        <td className="px-4 py-2.5 text-right font-mono border-l border-blue-100 whitespace-nowrap">{fmt(r.t.total)} {r.t.unit}</td>
                        <td className="px-4 py-2.5 text-right font-mono text-emerald-700 whitespace-nowrap">{fmt(r.t.available)} {r.t.unit}</td>
                        <td className="border-l border-blue-100" />
                      </tr>
                    ))}
                </tfoot>
              </table>
            </div>

            <Pagination
              page={safePage}
              pageCount={pageCount}
              total={totalRecords}
              pageSize={pageSize}
              shown={pagedItems.length}
              onPage={setPage}
              onPageSize={(n) => {
                setPageSize(n);
                setPage(1);
              }}
            />
          </>
        )}
      </div>

      {/* Adjust quantity */}
      <ModalShell
        open={adjustModal.open}
        onOpenChange={(open) => !open && closeAdjust()}
        icon={adjustModal.type === "increase" ? ArrowUpCircle : ArrowDownCircle}
        tone={adjustModal.type === "increase" ? "emerald" : "amber"}
        title="Adjust quantity"
        subtitle="Correct the stock level for this batch. Every change is recorded in the transaction history."
        footer={
          <>
            <Button type="button" variant="outline" className="h-9 px-4 text-xs" onClick={closeAdjust}>Cancel</Button>
            <Button
              type="button"
              disabled={!adjustModal.quantity || adjQty <= 0 || !!adjustModal.error || adjustMutation.isPending}
              onClick={submitAdjust}
              className={`h-9 px-4 text-xs font-semibold text-white gap-1.5 ${
                adjustModal.type === "increase" ? "bg-emerald-600 hover:bg-emerald-700" : "bg-amber-600 hover:bg-amber-700"
              }`}
            >
              {adjustMutation.isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {adjustModal.type === "increase" ? "Increase stock" : "Decrease stock"}
            </Button>
          </>
        }
      >
        <ItemSummary item={adjustModal.item} unit={adjUnit} />

        <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-blue-50 border border-blue-100">
          {[
            { key: "increase", label: "Increase", icon: ArrowUpCircle, on: "text-emerald-700" },
            { key: "decrease", label: "Decrease", icon: ArrowDownCircle, on: "text-amber-700" },
          ].map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() =>
                setAdjustModal((p) => ({ ...p, type: t.key, error: validateAdjust(t.key, p.quantity, p.item) }))
              }
              className={`inline-flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-semibold transition ${
                adjustModal.type === t.key ? `bg-white shadow-sm ${t.on}` : "text-slate-500 hover:text-[#08205c]"
              }`}
            >
              <t.icon className="w-4 h-4" />
              {t.label}
            </button>
          ))}
        </div>

        {adjustModal.error && (
          <div className="flex items-center gap-2 p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 font-medium text-xs">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{adjustModal.error}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label={`Quantity (${adjUnit})`}>
            <Input
              type="number"
              min="1"
              className="h-10 text-sm bg-white"
              placeholder={`Enter quantity in ${adjUnit}`}
              value={adjustModal.quantity}
              onChange={(e) => {
                const val = e.target.value;
                setAdjustModal((p) => ({ ...p, quantity: val, error: validateAdjust(p.type, val, p.item) }));
              }}
            />
          </Field>
          <Field label="Reason (optional)">
            <Input
              type="text"
              className="h-10 text-sm bg-white"
              placeholder="e.g. Audit correction"
              value={adjustModal.reason}
              onChange={(e) => setAdjustModal((p) => ({ ...p, reason: e.target.value }))}
            />
          </Field>
        </div>

        <div className="flex items-center justify-between rounded-xl border border-blue-100 bg-white px-4 py-3 text-xs">
          <span className="text-slate-500">Available after this change</span>
          <span className={`font-mono text-sm font-bold ${adjAfter < 0 ? "text-rose-600" : "text-[#08205c]"}`}>
            {fmt(adjAvail)} → {adjustModal.quantity ? fmt(adjAfter) : "—"} {adjUnit}
          </span>
        </div>
      </ModalShell>

      {/* Transaction history */}
      <ModalShell
        open={historyModal.open}
        onOpenChange={(open) => !open && setHistoryModal({ open: false, item: null })}
        icon={History}
        tone="zinc"
        size="sm:max-w-3xl"
        title="Transaction history"
        subtitle={`${historyModal.item?.productName || ""} · Batch ${historyModal.item?.batchNumber || "—"}`}
        aside={
          historyModal.item && (
            <div className="hidden sm:flex items-center gap-2">
              <div className="rounded-xl border border-blue-100 bg-blue-50/60 px-3.5 py-2 text-right">
                <div className="text-[11px] text-slate-500">Total</div>
                <div className="text-sm font-bold font-mono text-slate-800">
                  {fmt(historyQ.data?.cartonQuantity ?? historyModal.item?.cartonQuantity)} <span className="text-xs font-normal text-slate-500 font-sans">{histUnit}</span>
                </div>
              </div>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2 text-right">
                <div className="text-[11px] text-emerald-700">Available</div>
                <div className="text-sm font-bold font-mono text-emerald-900">
                  {fmt(historyQ.data?.availableQuantity ?? historyModal.item?.availableQuantity)} <span className="text-xs font-normal text-emerald-700 font-sans">{histUnit}</span>
                </div>
              </div>
            </div>
          )
        }
      >
        <div className="rounded-xl border border-blue-100 bg-white overflow-hidden">
          {historyQ.isLoading ? (
            <div className="py-12 flex justify-center">
              <Loader2 className="w-6 h-6 animate-spin text-slate-400" />
            </div>
          ) : historyRowsWithAvailable.length === 0 ? (
            <p className="text-slate-400 py-10 text-center text-sm">No transaction records found.</p>
          ) : (
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="bg-blue-50/60 text-[11px] font-semibold text-slate-500 border-b border-blue-100">
                  <th className="px-4 py-2.5">When</th>
                  <th className="px-4 py-2.5">Type</th>
                  <th className="px-4 py-2.5 text-right">Qty</th>
                  <th className="px-4 py-2.5 text-right">Available</th>
                  <th className="px-4 py-2.5">Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-blue-50">
                {historyRowsWithAvailable.map((t) => {
                  const rawType = (t.type || "").toUpperCase();
                  const { cls, sign } = TX_TYPE(rawType);
                  const { date, time } = formatTxDate(t.createdAt);
                  const dispatchId = t.dispatchRequest?.businessId || t.dispatchBusinessId;
                  return (
                    <tr key={t.id} className="hover:bg-blue-50/40">
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="text-slate-800">{date}</div>
                        <div className="text-[11px] text-slate-500 font-mono">{time}</div>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-block px-2 py-0.5 rounded-full border text-[11px] font-semibold ${cls}`}>{rawType || "—"}</span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold text-[#08205c] whitespace-nowrap">
                        {sign}{fmt(Math.abs(t.quantity || t.changeQuantity || t.cartons || 0))}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold text-emerald-700 whitespace-nowrap">
                        {fmt(t.computedAvailable)} <span className="text-[11px] font-normal text-slate-400">{histUnit}</span>
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {dispatchId ? (
                          <span>Dispatch approved (<span className="font-mono font-semibold text-[#08205c]">{dispatchId}</span>)</span>
                        ) : (
                          t.reason || t.notes || "—"
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </ModalShell>

      {/* Edit stock batch */}
      <ModalShell
        open={editModal.open}
        onOpenChange={(open) => !open && setEditModal({ ...editModal, open: false })}
        icon={Pencil}
        tone="blue"
        title="Edit stock batch"
        subtitle={`Update pending details of ${editModal.item?.businessId || "this batch"}. Saving sends an updated approval notification to the customer.`}
        footer={
          <>
            <Button type="button" variant="outline" className="h-9 px-4 text-xs" onClick={() => setEditModal({ ...editModal, open: false })}>
              Cancel
            </Button>
            <Button
              type="button"
              disabled={
                editMutation.isPending ||
                !editModal.productName ||
                !editModal.batchNumber?.trim() ||
                !(Number(editModal.cartonQuantity) >= 1)
              }
              className="h-9 px-4 text-xs font-semibold bg-[#1d4ed8] text-white hover:bg-[#1e40af] gap-1.5"
              onClick={() =>
                editMutation.mutate({
                  id: editModal.item?.id,
                  data: {
                    productName: editModal.productName,
                    companyName: editModal.companyName,
                    batchNumber: editModal.batchNumber.trim(),
                    cartonQuantity: Number(editModal.cartonQuantity),
                    unit: editModal.unit?.trim() || null,
                    inDate: editModal.inDate ? new Date(editModal.inDate).toISOString() : undefined,
                  },
                })
              }
            >
              {editMutation.isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Save changes
            </Button>
          </>
        }
      >
        <div className="rounded-xl border border-blue-100 bg-white p-4 space-y-4">
          <div className="text-xs font-semibold text-[#08205c]">Product</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Product name">
              <Select
                value={editModal.productName}
                onValueChange={(val) => {
                  const prod = productList.find((p) => (p.name || p.productName) === val);
                  setEditModal((prev) => ({ ...prev, productName: val, companyName: prod?.companyName || prod?.company || "" }));
                }}
              >
                <SelectTrigger className="w-full h-10 text-sm bg-white">
                  <SelectValue placeholder="Select product" />
                </SelectTrigger>
                <SelectContent className="max-h-60 bg-white">
                  {productList.map((p) => {
                    const name = p.name || p.productName;
                    return (
                      <SelectItem key={p.id || name} value={name}>
                        {name} {p.companyName ? "(" + p.companyName + ")" : ""}
                      </SelectItem>
                    );
                  })}
                  {editModal.productName && !productList.some((p) => (p.name || p.productName) === editModal.productName) && (
                    <SelectItem value={editModal.productName}>{editModal.productName}</SelectItem>
                  )}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Company name">
              <Input
                type="text"
                className="h-10 text-sm bg-blue-50 text-slate-500 cursor-not-allowed border-blue-100"
                value={editModal.companyName || "—"}
                disabled
                readOnly
              />
            </Field>
          </div>
        </div>

        <div className="rounded-xl border border-blue-100 bg-white p-4 space-y-4">
          <div className="text-xs font-semibold text-[#08205c]">Batch details</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Batch #">
              <Input
                type="text"
                className="h-10 text-sm bg-white font-mono"
                value={editModal.batchNumber}
                onChange={(e) => setEditModal({ ...editModal, batchNumber: e.target.value })}
              />
            </Field>
            <Field label="Quantity">
              <Input
                type="number"
                min="1"
                step="1"
                className="h-10 text-sm bg-white font-mono"
                value={editModal.cartonQuantity}
                onChange={(e) => setEditModal({ ...editModal, cartonQuantity: e.target.value })}
              />
            </Field>
            <Field label="Unit">
              <Select
                value={editModal.unit || "Cartons"}
                onValueChange={(val) => setEditModal({ ...editModal, unit: val })}
              >
                <SelectTrigger className="w-full h-10 text-sm bg-white">
                  <SelectValue placeholder="Select unit" />
                </SelectTrigger>
                <SelectContent className="bg-white">
                  {["Cartons", "Boxes", "Pieces", "Packets", "Bags", "Pallets", "KG", "LTR"]
                    .concat(
                      editModal.unit &&
                        !["Cartons", "Boxes", "Pieces", "Packets", "Bags", "Pallets", "KG", "LTR"].includes(editModal.unit)
                        ? [editModal.unit]
                        : []
                    )
                    .map((u) => (
                      <SelectItem key={u} value={u}>
                        {u}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="In date">
              <Input
                type="date"
                className="h-10 text-sm bg-white"
                value={editModal.inDate}
                onChange={(e) => setEditModal({ ...editModal, inDate: e.target.value })}
              />
            </Field>
          </div>
          <Field label="Customer">
            <div className="flex items-center gap-2 h-10 px-3 rounded-md border border-blue-100 bg-blue-50 text-sm text-slate-500">
              <Layers className="w-4 h-4 text-slate-400" />
              {editCustomerName || editModal.item?.customerName || "—"}
            </div>
          </Field>
        </div>
      </ModalShell>

      {/* Delete */}
      <AlertDialog open={deleteModal.open} onOpenChange={(open) => !open && setDeleteModal({ open: false, item: null })}>
        <AlertDialogContent className="bg-white">
          <AlertDialogHeader>
            <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-100 flex items-center justify-center mb-1">
              <Trash2 className="w-5 h-5 text-rose-600" />
            </div>
            <AlertDialogTitle className="text-base font-bold">Delete this stock batch?</AlertDialogTitle>
            <AlertDialogDescription className="text-xs text-slate-600">
              <span className="font-semibold text-[#08205c]">{deleteModal.item?.productName}</span> (batch {deleteModal.item?.batchNumber}) will be
              removed from your inventory. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="text-xs">Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-rose-600 hover:bg-rose-700 text-white text-xs"
              onClick={() => deleteMutation.mutate(deleteModal.item?.id)}
            >
              Delete batch
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AddStockDialog
        open={addStockOpen}
        onClose={() => setAddStockOpen(false)}
        defaultCustomerId={customerId}
        onSaved={() => {
          setAddStockOpen(false);
          queryClient.invalidateQueries({ queryKey: ["inventory"] });
          queryClient.invalidateQueries({ queryKey: ["customers"] });
          toast.success("Stock added & sent to customer for approval");
        }}
      />
      <BulkImportDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        title="Bulk Import Stock"
        description="Upload a CSV or Excel (.xlsx/.xls) file. Rows are validated before creating pending-approval stock entries."
        templatePath="/inventory/template"
        templateFilenameBase="stock-template"
        importPath="/inventory/import"
        columnsHint={[
          "customerEmail* (or customerName*)",
          "productName*",
          "companyName*",
          "batchNumber*",
          "cartonQuantity*",
          "unit (e.g. Cartons, Boxes, Pieces)",
          "inDate* (YYYY-MM-DD)",
        ]}
        testIdPrefix="inv-import"
        onDone={() => {
          queryClient.invalidateQueries({ queryKey: ["inventory"] });
          queryClient.invalidateQueries({ queryKey: ["customers"] });
        }}
      />
    </div>
  );
}

export default InventoryPage;