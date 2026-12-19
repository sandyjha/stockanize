import React, { useState, useMemo, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { Eye, Download, Search, RotateCcw, CheckCircle, X } from "lucide-react";
import client from "../../lib/api";
import BackButton from "../../components/BackButton";
import { Button } from "../../components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../components/ui/select";
import DatePeriodFilterBar, {
  DATE_PERIOD_OPTIONS,
  matchesDatePeriod,
} from "../../components/DatePeriodFilterBar";
import { toast } from "sonner";

/* ============================ helpers ============================ */

const fmt = (n) => Number(n ?? 0).toLocaleString("en-IN");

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

function getInvoiceReferences(invoice) {
  if (!invoice) return { stockIds: [], dispatchIds: [] };

  const isUUID = (str) =>
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      String(str)
    );

  const rawStock = [
    invoice.stockBusinessId,
    invoice.stockId,
    invoice.inventory?.businessId,
    ...(invoice.items || []).flatMap((i) => [
      i.stockBusinessId,
      i.inventoryBusinessId,
      i.stockId,
      i.inventory?.businessId,
    ]),
    ...(invoice.dispatchRequest?.items || []).flatMap((di) => [
      di.inventory?.businessId,
      di.inventory?.business_id,
      di.stockBusinessId,
      di.inventoryBusinessId,
      di.stockId,
    ]),
  ];

  const rawDispatch = [
    invoice.dispatchBusinessId,
    invoice.dispatchRequest?.businessId,
    invoice.dispatchRequest?.business_id,
    ...(invoice.dispatchRequests || []).map(
      (d) => d.businessId || d.business_id
    ),
    ...(invoice.items || []).flatMap((i) => [
      i.dispatchBusinessId,
      i.dispatchRequest?.businessId,
      i.dispatchRequest?.business_id,
    ]),
  ];

  const cleanStk = (val) => {
    if (!val || isUUID(val)) return null;
    const s = String(val).trim();
    if (s.startsWith("STK-") || s.startsWith("STK")) return s;
    return null;
  };

  const cleanDsp = (val) => {
    if (!val || isUUID(val)) return null;
    const s = String(val).trim();
    if (s.startsWith("DSP-") || s.startsWith("DSP")) return s;
    return null;
  };

  const stockIds = Array.from(new Set(rawStock.map(cleanStk).filter(Boolean)));
  const dispatchIds = Array.from(
    new Set(rawDispatch.map(cleanDsp).filter(Boolean))
  );

  return { stockIds, dispatchIds };
}

/* ======================== shared UI pieces ======================== */

function Pagination({
  page,
  pageCount,
  total,
  pageSize,
  shown,
  onPage,
  onPageSize,
}) {
  const from = shown === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = (page - 1) * pageSize + shown;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-blue-100 bg-blue-50/50 text-xs text-slate-600">
      <div className="flex flex-wrap items-center gap-4">
        <span>
          {total != null ? (
            <>
              Showing{" "}
              <strong className="text-[#08205c]">
                {from}–{to}
              </strong>{" "}
              of <strong className="text-[#08205c]">{fmt(total)}</strong>
            </>
          ) : (
            <>
              Page <strong className="text-[#08205c]">{page}</strong> of{" "}
              <strong className="text-[#08205c]">{pageCount}</strong>
            </>
          )}
        </span>
        <div className="flex items-center gap-2">
          <span>Rows per page</span>
          <Select
            value={String(pageSize)}
            onValueChange={(v) => onPageSize(Number(v))}
          >
            <SelectTrigger className="h-8 w-[76px] text-xs bg-white">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-white">
              {[10, 20, 50, 100].map((n) => (
                <SelectItem key={n} value={String(n)}>
                  {n}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="flex items-center gap-1">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
          className="h-8 px-3 text-xs"
        >
          Previous
        </Button>
        {pageList(page, pageCount).map((p, i) =>
          p === "…" ? (
            <span key={`gap-${i}`} className="px-1.5 text-slate-400">
              …
            </span>
          ) : (
            <button
              key={p}
              type="button"
              onClick={() => onPage(p)}
              aria-current={p === page ? "page" : undefined}
              className={`h-8 min-w-8 px-2 rounded-md border text-xs font-semibold ${
                p === page
                  ? "bg-[#1d4ed8] text-white border-[#1d4ed8]"
                  : "bg-white border-blue-100 text-slate-700 hover:bg-blue-50"
              }`}
            >
              {p}
            </button>
          )
        )}
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={page >= pageCount}
          onClick={() => onPage(page + 1)}
          className="h-8 px-3 text-xs"
        >
          Next
        </Button>
      </div>
    </div>
  );
}

function TableSkeleton({ rows = 5 }) {
  return (
    <div className="p-4 space-y-3 animate-pulse">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-8 bg-blue-50 rounded" />
      ))}
    </div>
  );
}

/* ========================== InvoicesList ========================== */

export function InvoicesList() {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [search, setSearch] = useState("");
  const [customerFilter, setCustomerFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [selectedPeriod, setSelectedPeriod] = useState("ALL");
  const [selectedYear, setSelectedYear] = useState(() =>
    new Date().getFullYear()
  );

  const hasClientFilter =
    Boolean(search.trim()) ||
    Boolean(customerFilter) ||
    Boolean(statusFilter) ||
    Boolean(dateFrom) ||
    Boolean(dateTo) ||
    selectedPeriod !== "ALL";

  const q = useQuery({
    queryKey: ["invoices", { page, pageSize, hasClientFilter }],
    queryFn: () =>
      client
        .get("/invoices", {
          params: {
            page: hasClientFilter ? 1 : page,
            limit: hasClientFilter ? 100 : pageSize,
          },
        })
        .then((r) => r.data),
  });

  const rawInvoices = useMemo(() => {
    const raw = q.data?.data;
    if (Array.isArray(raw?.items)) return raw.items;
    if (Array.isArray(raw)) return raw;
    return [];
  }, [q.data]);

  const customersList = useMemo(() => {
    const map = new Map();
    rawInvoices.forEach((inv) => {
      const c = inv.customer;
      if (c && (c.id || c._id)) {
        map.set(c.id || c._id, c.businessName || c.name || "Customer");
      }
    });
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [rawInvoices]);

  const searchFilteredInvoices = useMemo(() => {
    const term = search.toLowerCase().trim();
    return rawInvoices.filter((inv) => {
      const custId =
        inv.customer?.id || inv.customer?._id || inv.customerId || "";
      if (customerFilter && custId !== customerFilter) return false;
      if (statusFilter && (inv.status || "UNPAID") !== statusFilter)
        return false;

      const rawDate = inv.issueDate || inv.createdAt || inv.invoiceDate;
      if (dateFrom) {
        const dt = rawDate ? new Date(rawDate) : null;
        const fromDt = new Date(`${dateFrom}T00:00:00`);
        if (!dt || Number.isNaN(dt.getTime()) || dt < fromDt) return false;
      }
      if (dateTo) {
        const dt = rawDate ? new Date(rawDate) : null;
        const toDt = new Date(`${dateTo}T23:59:59.999`);
        if (!dt || Number.isNaN(dt.getTime()) || dt > toDt) return false;
      }

      if (!term) return true;

      const invNo = (inv.invoiceNumber || "").toLowerCase();
      const custName = (
        inv.customer?.businessName ||
        inv.customer?.name ||
        ""
      ).toLowerCase();
      const dspReqId = (inv.dispatchRequest?.businessId || "").toLowerCase();
      const reqDispInv = (
        inv.dispatchRequest?.dispatchInvoiceNumber || ""
      ).toLowerCase();

      const itemsMatch = (inv.items || []).some((it) => {
        const pName = (it.productName || "").toLowerCase();
        const batch = (it.batchNumber || "").toLowerCase();
        const stkId = (
          it.inventoryBusinessId ||
          it.inventory?.businessId ||
          it.stockId ||
          ""
        ).toLowerCase();
        const dspId = (
          it.dispatchBusinessId ||
          it.dispatchRequest?.businessId ||
          it.dispatchId ||
          ""
        ).toLowerCase();
        const dispInvNo = (it.dispatchInvoiceNumber || "").toLowerCase();

        return (
          pName.includes(term) ||
          batch.includes(term) ||
          stkId.includes(term) ||
          dspId.includes(term) ||
          dispInvNo.includes(term)
        );
      });

      return (
        invNo.includes(term) ||
        custName.includes(term) ||
        dspReqId.includes(term) ||
        reqDispInv.includes(term) ||
        itemsMatch
      );
    });
  }, [rawInvoices, search, customerFilter, statusFilter, dateFrom, dateTo]);

  const periodCounts = useMemo(() => {
    const map = {};
    DATE_PERIOD_OPTIONS.forEach((opt) => {
      map[opt.key] = searchFilteredInvoices.filter((inv) => {
        const rawDate = inv.issueDate || inv.createdAt || inv.invoiceDate;
        return matchesDatePeriod(rawDate, opt.key, selectedYear);
      }).length;
    });
    return map;
  }, [searchFilteredInvoices, selectedYear]);

  const filteredInvoices = useMemo(() => {
    return searchFilteredInvoices.filter((inv) => {
      const rawDate = inv.issueDate || inv.createdAt || inv.invoiceDate;
      return matchesDatePeriod(rawDate, selectedPeriod, selectedYear);
    });
  }, [searchFilteredInvoices, selectedPeriod, selectedYear]);

  const meta = q.data?.meta?.pagination || { page: 1, totalPages: 1 };
  const serverTotal = meta.total ?? meta.totalItems ?? meta.totalCount ?? null;
  const pageCount = hasClientFilter
    ? Math.max(1, Math.ceil(filteredInvoices.length / pageSize))
    : Math.max(1, meta.totalPages || 1);
  const safePage = Math.min(page, pageCount);
  const totalRecords = hasClientFilter ? filteredInvoices.length : serverTotal;
  const pagedInvoices = useMemo(
    () =>
      hasClientFilter
        ? filteredInvoices.slice((safePage - 1) * pageSize, safePage * pageSize)
        : filteredInvoices,
    [hasClientFilter, filteredInvoices, safePage, pageSize]
  );

  function resetFilters() {
    setSearch("");
    setCustomerFilter("");
    setStatusFilter("");
    setDateFrom("");
    setDateTo("");
    setSelectedPeriod("ALL");
    setSelectedYear(new Date().getFullYear());
    setPageSize(20);
    setPage(1);
  }

  return (
    <div className="space-y-6" data-testid="invoices-page">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#08205c]">
          Invoices
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          GST invoices are generated automatically when the warehouse dispatches
          a customer's stock.
        </p>
      </div>

      <div className="bg-white border border-blue-100 rounded-xl p-4 shadow-sm space-y-3">
        <div className="pb-2 border-b border-blue-50">
          <DatePeriodFilterBar
            selectedPeriod={selectedPeriod}
            selectedYear={selectedYear}
            counts={periodCounts}
            onPeriodChange={(period) => {
              setSelectedPeriod(period);
              if (period !== "ALL") {
                setDateFrom("");
                setDateTo("");
              }
              setPage(1);
            }}
            onYearChange={(yr) => {
              setSelectedYear(yr);
              setSelectedPeriod("YEARLY");
              setDateFrom("");
              setDateTo("");
              setPage(1);
            }}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">
              Customer
            </label>
            <select
              value={customerFilter}
              onChange={(e) => {
                setCustomerFilter(e.target.value);
                setPage(1);
              }}
              className="w-full h-9 px-3 rounded-lg border border-blue-100 bg-white text-xs text-[#08205c] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]"
            >
              <option value="">All customers</option>
              {customersList.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">
              Date From
            </label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                if (e.target.value) setSelectedPeriod("ALL");
                setPage(1);
              }}
              className="w-full h-9 px-3 rounded-lg border border-blue-100 bg-white text-xs text-[#08205c] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">
              Date To
            </label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                if (e.target.value) setSelectedPeriod("ALL");
                setPage(1);
              }}
              className="w-full h-9 px-3 rounded-lg border border-blue-100 bg-white text-xs text-[#08205c] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]"
            />
          </div>

          <div className="flex items-end">
            <Button
              variant="outline"
              size="sm"
              onClick={resetFilters}
              className="w-full h-9 text-xs gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset
            </Button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-3 pt-2 border-t border-blue-50">
          <div className="relative flex-1 w-full">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search invoice #, Dispatch Inv #, customer, Stock ID, Dispatch ID..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="w-full h-9 pl-9 pr-3 rounded-lg border border-blue-100 bg-white text-xs text-[#08205c] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="w-full sm:w-44 h-9 px-3 rounded-lg border border-blue-100 bg-white text-xs text-[#08205c] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]"
          >
            <option value="">All statuses</option>
            <option value="PAID">PAID</option>
            <option value="UNPAID">UNPAID</option>
            <option value="CANCELLED">CANCELLED</option>
          </select>
        </div>
      </div>

      <div className="bg-white border border-blue-100 rounded-xl overflow-hidden shadow-sm">
        {q.isLoading ? (
          <TableSkeleton rows={6} />
        ) : filteredInvoices.length === 0 ? (
          <div className="py-16 text-center text-sm text-slate-500">
            No invoices found.
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="border-b border-blue-100 bg-blue-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-4 py-3">Invoice #</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Invoice Date</th>
                    <th className="px-4 py-3">Stock ID</th>
                    <th className="px-4 py-3">Dispatch ID</th>
                    <th className="px-4 py-3 text-right">Grand Total</th>
                    <th className="px-4 py-3 text-center">Status</th>
                    <th className="px-4 py-3">Payment</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-blue-100">
                  {pagedInvoices.map((i) => {
                    const { stockIds, dispatchIds } = getInvoiceReferences(i);

                    const rawDate =
                      i.issueDate || i.createdAt || i.invoiceDate;
                    const formattedDate = rawDate
                      ? new Date(rawDate).toLocaleDateString("en-GB", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })
                      : "—";

                    const totalVal =
                      i.total ??
                      i.totalAmount ??
                      i.grandTotal ??
                      (i.items
                        ? i.items.reduce(
                            (s, it) => s + Number(it.subtotal || 0),
                            0
                          ) *
                          (1 + Number(i.gstPercent || 18) / 100)
                        : 0);

                    return (
                      <tr
                        key={i.id}
                        className="hover:bg-blue-50/40 transition-colors border-b border-blue-100"
                      >
                        <td className="px-4 py-4 font-mono font-bold text-xs text-[#08205c]">
                          {i.invoiceNumber || `INV-${i.id}`}
                        </td>
                        <td className="px-4 py-4 text-xs font-medium text-slate-800">
                          {i.customer?.businessName ||
                            i.customer?.name ||
                            i.customerName ||
                            "—"}
                        </td>
                        <td className="px-4 py-4 text-xs text-slate-600">
                          {formattedDate}
                        </td>
                        <td className="px-4 py-4 text-xs">
                          <div className="flex flex-wrap gap-1">
                            {stockIds.length === 0 ? (
                              <span className="text-slate-400">—</span>
                            ) : (
                              stockIds.map((stkId) => (
                                <span
                                  key={stkId}
                                  className="inline-flex items-center px-1.5 py-0.5 rounded font-mono text-[11px] font-medium bg-amber-50 text-amber-700 border border-amber-200"
                                >
                                  {stkId}
                                </span>
                              ))
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-4 text-xs">
                          <div className="flex flex-wrap gap-1">
                            {dispatchIds.length === 0 ? (
                              <span className="text-slate-400">—</span>
                            ) : (
                              dispatchIds.map((dspId) => (
                                <span
                                  key={dspId}
                                  className="inline-flex items-center px-1.5 py-0.5 rounded font-mono text-[11px] font-medium bg-sky-50 text-sky-700 border border-sky-200"
                                >
                                  {dspId}
                                </span>
                              ))
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-4 text-xs font-semibold text-[#08205c] text-right">
                          ₹{" "}
                          {Number(totalVal).toLocaleString("en-IN", {
                            minimumFractionDigits: 2,
                          })}
                        </td>
                        <td className="px-4 py-4 text-xs text-center">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium ${
                              i.status === "PAID"
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                : "bg-blue-50 text-slate-700 border border-blue-200"
                            }`}
                          >
                            {i.status || "UNPAID"}
                          </span>
                        </td>
                        <td className="px-4 py-4 text-xs whitespace-nowrap">
                          {i.status === "PAID" ? (
                            <div className="space-y-0.5">
                              <div className="font-mono text-slate-800">
                                {i.paidAt
                                  ? new Date(i.paidAt).toLocaleDateString("en-GB", {
                                      day: "2-digit",
                                      month: "short",
                                      year: "numeric",
                                    })
                                  : "—"}
                              </div>
                              <div className="text-[11px] text-slate-500 font-mono">
                                {i.paymentMethod || i.payments?.[0]?.method || "—"}
                                {(i.paymentReference || i.payments?.[0]?.reference)
                                  ? ` · ${i.paymentReference || i.payments?.[0]?.reference}`
                                  : ""}
                              </div>
                            </div>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="px-4 py-4 text-xs text-right">
                          <Link
                            to={`/warehouse/invoices/${i.id}`}
                            className="inline-flex items-center gap-1 text-slate-700 hover:text-[#1d4ed8] font-medium text-xs"
                          >
                            Open →
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <Pagination
              page={safePage}
              pageCount={pageCount}
              total={totalRecords}
              pageSize={pageSize}
              shown={pagedInvoices.length}
              onPage={setPage}
              onPageSize={(n) => {
                setPageSize(n);
                setPage(1);
              }}
            />
          </>
        )}
      </div>
    </div>
  );
}

/* ========================= InvoiceDetail ========================= */

export function InvoiceDetail({ invoice: propInvoice }) {
  const { id } = useParams();
  const [inv, setInv] = useState(propInvoice || null);
  const [loading, setLoading] = useState(!propInvoice);
  const [warehouse, setWarehouse] = useState(null);
  const [markingPaid, setMarkingPaid] = useState(false);
  const [showPaidModal, setShowPaidModal] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState("BANK_TRANSFER");
  const [paymentReference, setPaymentReference] = useState("");

  useEffect(() => {
    let active = true;
    if (propInvoice) {
      setInv(propInvoice);
      setLoading(false);
      return;
    }
    if (!id) return;

    (async () => {
      try {
        setLoading(true);
        const [resInv, resWh] = await Promise.all([
          client.get(`/invoices/${id}`),
          client.get("/warehouses/me").catch(() => ({ data: {} })),
        ]);
        if (!active) return;
        setInv(resInv.data?.data || resInv.data);
        setWarehouse(resWh.data?.data || resWh.data);
      } catch {
        if (active) toast.error("Failed to load invoice details");
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [id, propInvoice]);

  const handleMarkPaid = async (e) => {
    if (e) e.preventDefault();
    if (!inv?.id) return;
    const paidAtIso = new Date().toISOString();
    const refVal = paymentReference.trim() || null;
    try {
      setMarkingPaid(true);
      await client.post(`/invoices/${inv.id}/mark-paid`, {
        method: paymentMethod,
        paymentReference: refVal,
        paidAt: paidAtIso,
      });
      toast.success("Invoice marked as PAID");
      setInv((prev) => ({
        ...prev,
        status: "PAID",
        paidAt: paidAtIso,
        paymentMethod,
        paymentReference: refVal,
        payments: [
          {
            amount: Number(prev?.grandTotal || 0),
            method: paymentMethod,
            reference: refVal,
            paidAt: paidAtIso,
          },
          ...(prev?.payments || []),
        ],
      }));
      setShowPaidModal(false);
    } catch (err) {
      toast.error(
        err.response?.data?.message || "Failed to mark invoice as paid"
      );
    } finally {
      setMarkingPaid(false);
    }
  };

  const openPdf = async () => {
    if (!inv?.id) return;
    try {
      const res = await client.get(`/invoices/${inv.id}/pdf`, {
        responseType: "blob",
      });
      const blobUrl = window.URL.createObjectURL(
        new Blob([res.data], { type: "application/pdf" })
      );
      window.open(blobUrl, "_blank");
    } catch {
      toast.error("Failed to open PDF");
    }
  };

  const downloadPdf = async () => {
    if (!inv?.id) return;
    try {
      const res = await client.get(`/invoices/${inv.id}/pdf`, {
        responseType: "blob",
      });
      const url = window.URL.createObjectURL(
        new Blob([res.data], { type: "application/pdf" })
      );
      const a = document.createElement("a");
      a.href = url;
      a.download = `${inv.invoiceNumber || "invoice"}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      toast.error("Failed to download PDF");
    }
  };

  if (loading) {
    return (
      <div className="p-12 text-center text-sm text-slate-500">
        Loading invoice details...
      </div>
    );
  }
  if (!inv) {
    return (
      <div className="p-12 text-center text-sm text-slate-500">
        Invoice not found.
      </div>
    );
  }

  const items = inv.items || [];
  const additionalCharges = inv.additionalCharges || [];
  const totalQty = items.reduce(
    (s, it) => s + Number(it.quantity || it.requestedQuantity || 0),
    0
  );
  const distinctUnits = new Set(items.map((it) => it.unit || "CTN"));
  const totalUnitSuffix =
    distinctUnits.size === 1 ? ` ${[...distinctUnits][0]}` : "";
  const itemsSubtotal = items.reduce(
    (s, it) => s + Number(it.subtotal || 0),
    0
  );
  const addlSubtotal = additionalCharges.reduce(
    (s, c) => s + Number(c.amount || 0),
    0
  );
  const preTaxSubtotal = +(itemsSubtotal + addlSubtotal).toFixed(2);
  const gstRate = Number(inv.gstPercent || 18);
  const halfGst = (gstRate / 2).toFixed(1);
  const totalGst =
    inv.gstAmount != null
      ? Number(inv.gstAmount)
      : +(preTaxSubtotal * (gstRate / 100)).toFixed(2);
  const halfGstAmount = +(totalGst / 2).toFixed(2);
  const grandTotal = Number(
    inv.grandTotal ?? inv.totalAmount ?? preTaxSubtotal + totalGst
  );

  const wh = inv.warehouse || {};
  const whp = wh.profile || {};
  const liveWh = warehouse || {};
  const cust = inv.customer || {};
  const custp = cust.profile || {};

  const whLogoUrl = inv.warehouseLogoUrl ?? wh.logoUrl ?? liveWh.logoUrl ?? "";
  const rawName =
    inv.warehouseName ?? wh.name ?? liveWh.name ?? "Mumbai Jha Warehouse";
  const rawCompany = inv.warehouseCompanyName ?? whp.companyName ?? "";
  const whTitle =
    rawCompany && rawName && rawCompany !== rawName
      ? `${rawName} (${rawCompany})`
      : rawName;

  const whFullAddress =
    inv.warehouseAddress ??
    ([
      wh.address || whp.billingAddress || "",
      whp.city || "",
      whp.state || "",
      whp.pincode ? `PIN: ${whp.pincode}` : "",
    ]
      .filter(Boolean)
      .join(", ") ||
      liveWh.address ||
      "—");

  const whGst = inv.warehouseGstNumber ?? whp.gstNumber ?? "27AAACW1234F1Z5";
  const whPan = inv.warehousePanNumber ?? whp.panNumber ?? "AAACW1234F";
  const whEmail =
    inv.warehouseEmail ??
    wh.email ??
    liveWh.email ??
    "sandeepkumarjha94@yahoo.com";
  const whMobile =
    inv.warehouseMobile ?? wh.mobile ?? liveWh.mobile ?? "89822723729";

  const custGst =
    custp.gstNumber || cust.gstNumber || cust.gstin || "22ABCDE1234F1Z5";
  const custPan = custp.panNumber || cust.panNumber || cust.pan || "ABCDE1234F";

  const isPaid = inv.status === "PAID";

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-16">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="mb-2">
            <BackButton fallback="/warehouse/invoices" label="Back to invoices" testId="invoice-detail-back-btn" />
          </div>
          <div className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-slate-400 uppercase">
            <Link
              to="/warehouse/invoices"
              className="hover:text-slate-700 transition-colors"
            >
              INVOICES
            </Link>
            <span>/</span>
            <span className="text-slate-600">
              {inv.invoiceNumber || "INV-DETAIL"}
            </span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-[#08205c] mt-1">
            {inv.invoiceNumber}
          </h1>
        </div>

        <div className="flex items-center gap-2.5">
          <span
            className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${
              isPaid
                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                : "bg-amber-50 text-amber-700 border border-amber-200"
            }`}
          >
            {inv.status || "UNPAID"}
          </span>

          {!isPaid && (
            <button
              onClick={() => setShowPaidModal(true)}
              disabled={markingPaid}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm transition disabled:opacity-50"
            >
              <CheckCircle className="w-3.5 h-3.5" />
              {markingPaid ? "Updating..." : "Mark as Paid"}
            </button>
          )}

          <button
            onClick={openPdf}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-blue-100 bg-white text-xs font-semibold text-slate-700 hover:bg-blue-50/50 shadow-sm"
          >
            <Eye className="w-3.5 h-3.5" /> View PDF
          </button>
          <button
            onClick={downloadPdf}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-blue-100 bg-white text-xs font-semibold text-slate-700 hover:bg-blue-50/50 shadow-sm"
          >
            <Download className="w-3.5 h-3.5" /> Download
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <div className="lg:col-span-3 bg-white border border-zinc-300 rounded-lg shadow-sm overflow-hidden text-zinc-900 font-sans text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 border-b border-zinc-300 p-4 gap-4 items-center">
            <div className="flex items-center gap-3 sm:col-span-2">
              {whLogoUrl ? (
                <img
                  src={whLogoUrl}
                  alt={whTitle}
                  className="w-16 h-16 object-contain rounded border border-zinc-300 bg-white p-1 shrink-0"
                />
              ) : (
                <div className="w-16 h-16 bg-[#08205c] text-white flex flex-col items-center justify-center rounded border border-zinc-800 shrink-0">
                  <span className="text-2xl font-bold font-serif leading-none">
                    {(whTitle || "M").trim().charAt(0).toUpperCase()}
                  </span>
                  <span className="text-[7px] tracking-widest uppercase mt-1 text-zinc-300">
                    WAREHOUSE
                  </span>
                </div>
              )}
              <div>
                <h2 className="text-base font-bold text-zinc-950">{whTitle}</h2>
                <p className="text-[11px] text-zinc-600 mt-0.5">
                  Warehousing, Storage & Freight Dispatch Facility
                </p>
                <p className="text-[11px] text-zinc-600">{whFullAddress}</p>
                <p className="text-[11px] text-zinc-600">
                  Email: {whEmail} | Mobile: {whMobile}
                </p>
                <p className="text-[10px] font-semibold text-zinc-700">
                  GSTIN: {whGst} | PAN: {whPan}
                </p>
              </div>
            </div>
          </div>

          <div className="p-4 border-b border-zinc-300 bg-zinc-50/50">
            <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 block mb-0.5">
              BILL TO:
            </span>
            <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1">
              <span className="text-sm font-bold text-zinc-950">
                {cust.businessName || cust.name || "Relaince Jio"}
              </span>
              <span className="text-xs text-zinc-600">
                (Attn: {cust.contactPerson || "Sandeep Jha"})
              </span>
            </div>
            <p className="text-xs text-zinc-600 mt-0.5 whitespace-pre-line">
              {cust.address || "—"}
            </p>
            <p className="text-[11px] font-medium text-zinc-700 mt-1">
              GSTIN: {custGst} | PAN: {custPan} | Phone:{" "}
              {cust.businessPhone || cust.phone || "8449807302"}
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 bg-[#38bdf8] text-zinc-950 text-[11px] font-bold border-b border-zinc-300 text-center divide-x divide-sky-300">
            <div className="p-2">
              Invoice No
              <div className="font-normal text-xs">{inv.invoiceNumber}</div>
            </div>
            <div className="p-2">
              To Messers
              <div className="font-normal text-xs truncate px-1">
                {cust.businessName || cust.name || "Relaince Jio"}
              </div>
            </div>
            <div className="p-2">
              Location / Hub
              <div className="font-normal text-xs">{rawName}</div>
            </div>
            <div className="p-2">
              A/C (Status)
              <div className="font-normal text-xs">{inv.status || "UNPAID"}</div>
            </div>
            <div className="p-2">
              Bill Date
              <div className="font-normal text-xs">
                {inv.dispatchDate
                  ? new Date(inv.dispatchDate).toLocaleDateString("en-GB", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    })
                  : "—"}
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="bg-[#fde047] text-zinc-950 border-b border-zinc-300 text-[11px] font-bold">
                  <th className="p-2 border-r border-zinc-300">Product Name</th>
                  <th className="p-2 border-r border-zinc-300">Stock ID</th>
                  <th className="p-2 border-r border-zinc-300">Dispatch ID</th>
                  <th className="p-2 border-r border-zinc-300">
                    Dispatch Inv #
                  </th>
                  <th className="p-2 border-r border-zinc-300 text-center">
                    Qty / Unit
                  </th>
                  <th className="p-2 border-r border-zinc-300">Batch No</th>
                  <th className="p-2 border-r border-zinc-300 text-center">
                    In Date
                  </th>
                  <th className="p-2 border-r border-zinc-300 text-center">
                    Out Date
                  </th>
                  <th className="p-2 border-r border-zinc-300 text-center">
                    No of Week
                  </th>
                  <th className="p-2 border-r border-zinc-300 text-right">
                    Rate / Week
                  </th>
                  <th className="p-2 text-right">Amount (INR)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200">
                {items.map((it, idx) => {
                  const unit = it.unit || "CTN";
                  const qty = it.quantity || it.requestedQuantity || 0;
                  const dispInvNo =
                    it.dispatchInvoiceNumber ||
                    inv.dispatchRequest?.dispatchInvoiceNumber ||
                    null;

                  return (
                    <tr key={it.id || idx} className="hover:bg-zinc-50/50">
                      <td className="p-2 border-r border-zinc-200 font-medium">
                        {it.productName || "Item"}
                      </td>
                      <td className="p-2 border-r border-zinc-200 font-mono text-[11px]">
                        {it.stockBusinessId || it.inventory?.businessId || "—"}
                      </td>
                      <td className="p-2 border-r border-zinc-200 font-mono text-[11px] font-semibold text-sky-800">
                        {it.dispatchBusinessId ||
                          inv.dispatchRequest?.businessId ||
                          "—"}
                      </td>
                      <td className="p-2 border-r border-zinc-200 font-mono text-[11px]">
                        {dispInvNo ? (
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 font-semibold">
                            {dispInvNo}
                          </span>
                        ) : (
                          <span className="text-zinc-400">—</span>
                        )}
                      </td>
                      <td className="p-2 border-r border-zinc-200 text-center font-mono font-semibold whitespace-nowrap">
                        {qty}{" "}
                        <span className="text-zinc-500 font-normal text-[10px]">
                          {unit}
                        </span>
                      </td>
                      <td className="p-2 border-r border-zinc-200 font-mono text-[11px]">
                        {it.batchNumber || "—"}
                      </td>
                      <td className="p-2 border-r border-zinc-200 text-center">
                        {it.inDate
                          ? new Date(it.inDate).toLocaleDateString("en-GB", {
                              day: "2-digit",
                              month: "short",
                              year: "numeric",
                            })
                          : "—"}
                      </td>
                      <td className="p-2 border-r border-zinc-200 text-center">
                        {it.dispatchDate
                          ? new Date(it.dispatchDate).toLocaleDateString(
                              "en-GB",
                              {
                                day: "2-digit",
                                month: "short",
                                year: "numeric",
                              }
                            )
                          : "—"}
                      </td>
                      <td className="p-2 border-r border-zinc-200 text-center">
                        {it.billableWeeks || 1}
                      </td>
                      <td className="p-2 border-r border-zinc-200 text-right font-mono">
                        ₹{" "}
                        {Number(
                          it.rate ?? cust.perCartonPerDayRate ?? 0
                        ).toFixed(2)}
                      </td>
                      <td className="p-2 text-right font-medium">
                        ₹{" "}
                        {Number(it.subtotal || 0).toLocaleString("en-IN", {
                          minimumFractionDigits: 2,
                        })}
                      </td>
                    </tr>
                  );
                })}

                <tr className="font-bold border-t border-zinc-300 bg-zinc-50">
                  <td colSpan={4} className="p-2 border-r border-zinc-200">
                    Total
                  </td>
                  <td className="p-2 border-r border-zinc-200 text-center font-mono">
                    {totalQty}
                    {totalUnitSuffix && (
                      <span className="text-zinc-500 font-normal text-[10px]">
                        {totalUnitSuffix}
                      </span>
                    )}
                  </td>
                  <td colSpan={5} className="p-2 border-r border-zinc-200" />
                  <td className="p-2 text-right">
                    ₹{" "}
                    {itemsSubtotal.toLocaleString("en-IN", {
                      minimumFractionDigits: 2,
                    })}
                  </td>
                </tr>

                {(() => {
                  const chargesMap = new Map();
                  for (const c of additionalCharges) {
                    const cleanName = (c.name || "Additional Charge")
                      .replace(/charege/i, "Charge")
                      .trim();
                    chargesMap.set(
                      cleanName,
                      (chargesMap.get(cleanName) || 0) + Number(c.amount || 0)
                    );
                  }
                  return Array.from(chargesMap.entries()).map(
                    ([name, amt], idx) => (
                      <tr key={`ac-${name}-${idx}`} className="text-zinc-700">
                        <td
                          colSpan={10}
                          className="p-2 border-r border-zinc-200 pl-4"
                        >
                          <span className="font-medium text-zinc-900">
                            {name}
                          </span>
                        </td>
                        <td className="p-2 text-right font-medium">
                          ₹{" "}
                          {Number(amt || 0).toLocaleString("en-IN", {
                            minimumFractionDigits: 2,
                          })}
                        </td>
                      </tr>
                    )
                  );
                })()}

                <tr className="font-bold border-t border-zinc-300">
                  <td colSpan={10} className="p-2 border-r border-zinc-200">
                    Amount (Pre-tax Subtotal)
                  </td>
                  <td className="p-2 text-right">
                    ₹{" "}
                    {preTaxSubtotal.toLocaleString("en-IN", {
                      minimumFractionDigits: 2,
                    })}
                  </td>
                </tr>

                <tr>
                  <td
                    colSpan={10}
                    className="p-2 text-right border-r border-zinc-200 text-zinc-600"
                  >
                    Including TAX: CGST ({halfGst}%)
                  </td>
                  <td className="p-2 text-right text-zinc-700">
                    ₹{" "}
                    {halfGstAmount.toLocaleString("en-IN", {
                      minimumFractionDigits: 2,
                    })}
                  </td>
                </tr>
                <tr>
                  <td
                    colSpan={10}
                    className="p-2 text-right border-r border-zinc-200 text-zinc-600"
                  >
                    SGST ({halfGst}%)
                  </td>
                  <td className="p-2 text-right text-zinc-700">
                    ₹{" "}
                    {halfGstAmount.toLocaleString("en-IN", {
                      minimumFractionDigits: 2,
                    })}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between bg-[#10b981] text-white px-4 py-3 font-bold text-sm">
            <span>GRAND TOTAL</span>
            <span>
              ₹{" "}
              {grandTotal.toLocaleString("en-IN", {
                minimumFractionDigits: 2,
              })}{" "}
              Rs
            </span>
          </div>

          <div className="p-4 flex flex-col sm:flex-row justify-between items-end gap-6 text-[10px] text-zinc-500 bg-zinc-50/50">
            <div>
              <p className="font-bold text-zinc-700">Terms & Conditions:</p>
              <p>
                Storage fee calculated on completed weekly billing cycles.
                Interest @ 18% p.a. charged on overdue invoices.
              </p>
            </div>
            <div className="text-right">
              <p className="font-semibold text-zinc-700">For {rawName}</p>
              <div className="h-8" />
              <p className="border-t border-zinc-300 pt-1">
                Authorized Signatory
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          {(() => {
            const latestPay = Array.isArray(inv.payments) && inv.payments.length > 0 ? inv.payments[0] : null;
            const resolvedPaidAt = inv.paidAt || latestPay?.paidAt || null;
            const resolvedMethod = inv.paymentMethod || latestPay?.method || null;
            const resolvedRef = inv.paymentReference || latestPay?.reference || null;
            const resolvedAmt = latestPay?.amount != null ? Number(latestPay.amount) : grandTotal;
            return (
          <div className="bg-white border border-blue-100 rounded-lg p-5 shadow-sm space-y-4">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
              PAYMENTS
            </span>
            <div className="flex items-baseline justify-between">
              <span className="text-xl font-bold text-[#08205c]">
                ₹{" "}
                {isPaid
                  ? resolvedAmt.toLocaleString("en-IN", {
                      minimumFractionDigits: 2,
                    })
                  : "0.00"}
              </span>
              <span className="text-xs text-slate-500 font-mono">
                {isPaid && resolvedPaidAt
                  ? new Date(resolvedPaidAt).toLocaleDateString("en-GB", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    })
                  : "—"}
              </span>
            </div>
            <div className="pt-2 border-t border-blue-50 flex items-center justify-between text-xs">
              <span className="text-slate-500">Paid on</span>
              <span className="font-mono font-medium text-slate-800">
                {isPaid && resolvedPaidAt
                  ? new Date(resolvedPaidAt).toLocaleDateString("en-GB", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    })
                  : "—"}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500">Method</span>
              <span className="font-mono font-medium text-slate-800">
                {isPaid ? resolvedMethod || "—" : "—"}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500">Reference</span>
              <span className="font-mono text-slate-800">
                {isPaid ? resolvedRef || "—" : "—"}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500">Status</span>
              <span
                className={`font-semibold ${
                  isPaid ? "text-emerald-600" : "text-amber-600"
                }`}
              >
                {inv.status || "UNPAID"}
              </span>
            </div>

            {!isPaid && (
              <button
                onClick={() => setShowPaidModal(true)}
                disabled={markingPaid}
                className="w-full mt-2 py-2 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm transition disabled:opacity-50 flex items-center justify-center gap-1.5"
              >
                <CheckCircle className="w-3.5 h-3.5" />
                {markingPaid ? "Recording..." : "Record Payment (Mark Paid)"}
              </button>
            )}
          </div>
            );
          })()}
        </div>
      </div>

      {showPaidModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#08205c]/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6 relative animate-in fade-in zoom-in-95 duration-150">
            <button
              onClick={() => setShowPaidModal(false)}
              className="absolute right-4 top-4 text-slate-400 hover:text-slate-700 transition-colors p-1"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-lg font-bold text-[#08205c]">
              Mark invoice as paid
            </h3>
            <p className="text-sm text-slate-600 mt-2 font-medium">
              Amount:{" "}
              <span className="font-bold text-[#08205c]">
                ₹{" "}
                {grandTotal.toLocaleString("en-IN", {
                  minimumFractionDigits: 2,
                })}
              </span>
            </p>

            <form onSubmit={handleMarkPaid} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Method
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-blue-200 bg-white text-xs font-medium text-[#08205c] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8] focus:border-[#1d4ed8]"
                >
                  <option value="BANK_TRANSFER">BANK_TRANSFER</option>
                  <option value="UPI">UPI</option>
                  <option value="CASH">CASH</option>
                  <option value="CHEQUE">CHEQUE</option>
                  <option value="OTHER">OTHER</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Payment reference (optional)
                </label>
                <input
                  type="text"
                  placeholder="UTR / Txn ID"
                  value={paymentReference}
                  onChange={(e) => setPaymentReference(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-blue-100 bg-blue-50/40 text-xs text-[#08205c] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1d4ed8] focus:bg-white"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setShowPaidModal(false)}
                  className="px-4 py-2 rounded-lg border border-blue-200 text-xs font-semibold text-slate-700 hover:bg-blue-50/50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={markingPaid}
                  className="px-4 py-2 rounded-lg bg-[#0f766e] hover:bg-[#115e59] text-white text-xs font-semibold shadow-sm transition-colors disabled:opacity-50"
                >
                  {markingPaid ? "Saving..." : "Mark paid"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default InvoicesList;