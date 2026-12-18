import React, { useMemo, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, Mail, Phone, MapPin, User, Users, Search, Receipt } from 'lucide-react';
import client from '@/lib/api';
import PageHeader from '@/components/PageHeader';
import StatusBadge from '@/components/StatusBadge';
import TablePagination from '@/components/TablePagination';
import { CardSkeleton } from '@/components/Skeletons';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { formatCurrency, formatDate, formatNumber } from '@/lib/format';

export default function WarehouseDetail() {
  const { id } = useParams();
  const [custSearch, setCustSearch] = useState('');
  const [custStatus, setCustStatus] = useState('ALL');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const q = useQuery({
    queryKey: ['warehouse', id],
    queryFn: () => client.get(`/warehouses/${id}`).then((r) => r.data.data),
  });

  const customers = q.data?.customers || [];
  const totalCustomers = q.data?.customerCount ?? customers.length;
  const activeCustomers =
    q.data?.activeCustomerCount ?? customers.filter((c) => c.status === 'ACTIVE').length;
  const disabledCustomers =
    q.data?.disabledCustomerCount ?? Math.max(0, totalCustomers - activeCustomers);

  const filteredCustomers = useMemo(() => {
    const term = custSearch.trim().toLowerCase();
    return customers.filter((c) => {
      if (custStatus !== 'ALL' && c.status !== custStatus) return false;
      if (!term) return true;
      return [
        c.businessName,
        c.contactPerson,
        c.businessEmail,
        c.businessPhone,
        c.businessCategory,
        c.address,
        c.profile?.gstNumber,
        c.profile?.panNumber,
        c.profile?.city,
        c.profile?.state,
        c.profile?.pincode,
      ]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(term));
    });
  }, [customers, custSearch, custStatus]);

  const pageCount = Math.max(1, Math.ceil(filteredCustomers.length / pageSize));
  const safePage = Math.min(page, pageCount);
  const pagedCustomers = filteredCustomers.slice((safePage - 1) * pageSize, safePage * pageSize);

  return (
    <div data-testid="wh-detail-page" className="space-y-6 pb-10">
      <Link to="/admin/warehouses" className="text-xs text-zinc-500 hover:text-zinc-950 flex items-center gap-1">
        <ChevronLeft className="w-3 h-3" /> Back to warehouses
      </Link>

      {q.isLoading ? (
        <div className="space-y-4">
          <CardSkeleton height={80} />
          <CardSkeleton height={200} />
        </div>
      ) : !q.data ? (
        <div className="text-sm text-zinc-500">Not found.</div>
      ) : (
        <>
          <PageHeader
            title={q.data.name}
            breadcrumbs={['Warehouses', q.data.name]}
            actions={<StatusBadge status={q.data.status} />}
          />

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-white border border-zinc-200 rounded-lg p-6">
              <div className="text-xs uppercase tracking-widest text-zinc-500 font-mono mb-4">Contact &amp; business info</div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-y-4 gap-x-8">
                <Row icon={User} label="Contact person" value={q.data.contactPersonName} />
                <Row icon={Mail} label="Email" value={q.data.email} mono />
                <Row icon={Phone} label="Mobile" value={q.data.mobile} mono />
                <Row icon={Phone} label="Alt. contact" value={q.data.alternateContactNumber || '—'} mono />
                <Row icon={MapPin} label="Address" value={q.data.address} span2 />
              </div>
              <div className="mt-6 pt-6 border-t border-zinc-100">
                <div className="text-xs uppercase tracking-widest text-zinc-500 font-mono mb-4">GST &amp; compliance</div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-y-3 gap-x-8">
                  <Row label="Company name" value={q.data.profile?.companyName || '—'} />
                  <Row label="GST number" value={q.data.profile?.gstNumber || '—'} mono />
                  <Row label="PAN number" value={q.data.profile?.panNumber || '—'} mono />
                  <Row label="City / State" value={`${q.data.profile?.city || '—'}, ${q.data.profile?.state || '—'}`} />
                  <Row label="Pincode" value={q.data.profile?.pincode || '—'} mono />
                  <Row label="Country" value={q.data.profile?.country || '—'} />
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <div className="bg-white border border-zinc-200 rounded-lg p-6" data-testid="wh-detail-customers-kpi">
                <div className="text-xs uppercase tracking-widest text-zinc-500 font-mono mb-2">Total customers</div>
                <div className="font-display text-3xl font-bold tabular-nums">{formatNumber(totalCustomers)}</div>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                    {formatNumber(activeCustomers)} Active
                  </span>
                  {disabledCustomers > 0 && (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full font-medium bg-zinc-100 text-zinc-600 border border-zinc-200">
                      {formatNumber(disabledCustomers)} Disabled
                    </span>
                  )}
                </div>
              </div>

              <div className="bg-white border border-zinc-200 rounded-lg p-6">
                <div className="text-xs uppercase tracking-widest text-zinc-500 font-mono mb-3">Trial &amp; Membership</div>
                {q.data.membershipEndDate ? (
                  <div className="space-y-1 mb-3">
                    <div className="text-xs font-semibold text-zinc-700">Membership</div>
                    <div className="text-sm font-mono">Start: {formatDate(q.data.membershipStartDate)}</div>
                    <div className="text-sm font-mono">End: {formatDate(q.data.membershipEndDate)}</div>
                  </div>
                ) : null}
                {q.data.freeTrialEnabled ? (
                  <div className="space-y-1">
                    <div className="text-xs font-semibold text-zinc-700">Free trial</div>
                    <div className="text-sm font-mono">Start: {formatDate(q.data.trialStartDate)}</div>
                    <div className="text-sm font-mono">End: {formatDate(q.data.trialEndDate)}</div>
                  </div>
                ) : !q.data.membershipEndDate ? (
                  <div className="text-sm text-zinc-500">No trial or membership expiry configured.</div>
                ) : null}
                {q.data.subscription && (
                  <div className="mt-3 pt-3 border-t border-zinc-100 text-xs font-mono text-zinc-600">
                    Access:{' '}
                    <span className={q.data.subscription.allowed ? 'text-emerald-700 font-semibold' : 'text-rose-700 font-semibold'}>
                      {q.data.subscription.state}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Warehouse Customers & Compliance Details */}
          <div className="bg-white border border-zinc-200 rounded-lg overflow-hidden" data-testid="wh-detail-customers-table-card">
            <div className="px-6 py-4 border-b border-zinc-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-zinc-700" />
                  <h2 className="font-display text-base font-semibold text-zinc-950">
                    Warehouse customers ({formatNumber(totalCustomers)})
                  </h2>
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                    {formatNumber(activeCustomers)} Active
                  </span>
                </div>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Customer directory with contact info, GST/PAN compliance, address, and pincode.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-64">
                  <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <Input
                    value={custSearch}
                    onChange={(e) => {
                      setCustSearch(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Search name, email, GST, PAN, pincode…"
                    className="pl-8 h-9 text-xs"
                    data-testid="wh-detail-cust-search"
                  />
                </div>
                <Select
                  value={custStatus}
                  onValueChange={(v) => {
                    setCustStatus(v);
                    setPage(1);
                  }}
                >
                  <SelectTrigger className="w-32 h-9 text-xs bg-white" data-testid="wh-detail-cust-status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-white">
                    <SelectItem value="ALL">All statuses</SelectItem>
                    <SelectItem value="ACTIVE">ACTIVE</SelectItem>
                    <SelectItem value="DISABLED">DISABLED</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {filteredCustomers.length === 0 ? (
              <div className="p-8 text-center text-sm text-zinc-500">
                {customers.length === 0
                  ? 'No customers registered under this warehouse yet.'
                  : 'No customers match the current search or status filter.'}
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left" data-testid="wh-detail-customers-table">
                    <thead>
                      <tr className="bg-zinc-50 text-zinc-500 text-[11px] uppercase tracking-wider border-b border-zinc-200">
                        <th className="px-4 py-3">Customer</th>
                        <th className="px-4 py-3">Email &amp; Phone</th>
                        <th className="px-4 py-3">Address &amp; Pincode</th>
                        <th className="px-4 py-3">GST &amp; PAN</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Added</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      {pagedCustomers.map((c) => {
                        const p = c.profile || {};
                        const loc = [p.city, p.state, p.country].filter(Boolean).join(', ');
                        return (
                          <tr key={c.id} className="hover:bg-zinc-50/80" data-testid={`wh-detail-cust-${c.id}`}>
                            <td className="px-4 py-3">
                              <div className="font-semibold text-zinc-950">{c.businessName}</div>
                              <div className="text-zinc-600">{c.contactPerson}</div>
                              {c.businessCategory && (
                                <div className="text-[11px] text-zinc-400">{c.businessCategory}</div>
                              )}
                            </td>
                            <td className="px-4 py-3 font-mono">
                              <div className="text-zinc-800">{c.businessEmail}</div>
                              <div className="text-zinc-500 mt-0.5">{c.businessPhone}</div>
                            </td>
                            <td className="px-4 py-3 max-w-xs">
                              <div className="text-zinc-800">{c.address || '—'}</div>
                              <div className="text-[11px] text-zinc-500 mt-0.5">
                                {loc || '—'}
                                {p.pincode ? ` · PIN: ${p.pincode}` : ''}
                              </div>
                            </td>
                            <td className="px-4 py-3 font-mono">
                              <div>
                                <span className="text-zinc-400">GST:</span>{' '}
                                <span className="text-zinc-800">{p.gstNumber || '—'}</span>
                              </div>
                              <div className="mt-0.5">
                                <span className="text-zinc-400">PAN:</span>{' '}
                                <span className="text-zinc-800">{p.panNumber || '—'}</span>
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <StatusBadge status={c.status} />
                            </td>
                            <td className="px-4 py-3 font-mono text-zinc-500 whitespace-nowrap">
                              {formatDate(c.createdAt)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <TablePagination
                  page={safePage}
                  pageCount={pageCount}
                  total={filteredCustomers.length}
                  pageSize={pageSize}
                  shown={pagedCustomers.length}
                  onPage={setPage}
                  onPageSize={(n) => {
                    setPageSize(n);
                    setPage(1);
                  }}
                  testId="wh-detail-cust-pagination"
                />
              </>
            )}
          </div>

          {/* Customer Invoices & Payment Details */}
          <div className="bg-white border border-zinc-200 rounded-lg overflow-hidden" data-testid="wh-detail-invoices-card">
            <div className="px-6 py-4 border-b border-zinc-200">
              <div className="flex items-center gap-2">
                <Receipt className="w-4 h-4 text-zinc-700" />
                <h2 className="font-display text-base font-semibold text-zinc-950">
                  Customer invoices &amp; payments ({formatNumber((q.data.customerInvoices || []).length)})
                </h2>
              </div>
              <p className="text-xs text-zinc-500 mt-0.5">
                Recent billing invoices for this warehouse with payment date, mode, and reference.
              </p>
            </div>
            {(q.data.customerInvoices || []).length === 0 ? (
              <div className="p-8 text-center text-sm text-zinc-500">
                No customer invoices recorded for this warehouse yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left" data-testid="wh-detail-invoices-table">
                  <thead>
                    <tr className="bg-zinc-50 text-zinc-500 text-[11px] uppercase tracking-wider border-b border-zinc-200">
                      <th className="px-4 py-3">Invoice #</th>
                      <th className="px-4 py-3">Customer</th>
                      <th className="px-4 py-3">Bill Date</th>
                      <th className="px-4 py-3 text-right">Amount</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Paid On</th>
                      <th className="px-4 py-3">Mode</th>
                      <th className="px-4 py-3">Reference</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {(q.data.customerInvoices || []).map((inv) => (
                      <tr key={inv.id} className="hover:bg-zinc-50/80">
                        <td className="px-4 py-3 font-mono font-semibold text-zinc-950">{inv.invoiceNumber}</td>
                        <td className="px-4 py-3 text-zinc-800">{inv.customerName}</td>
                        <td className="px-4 py-3 font-mono text-zinc-600">{formatDate(inv.issueDate)}</td>
                        <td className="px-4 py-3 text-right font-mono font-semibold text-zinc-950">{formatCurrency(inv.grandTotal)}</td>
                        <td className="px-4 py-3"><StatusBadge status={inv.status} /></td>
                        <td className="px-4 py-3 font-mono text-zinc-600">{inv.status === 'PAID' && inv.paidAt ? formatDate(inv.paidAt) : '—'}</td>
                        <td className="px-4 py-3 font-mono text-zinc-700">{inv.status === 'PAID' ? (inv.paymentMethod || '—') : '—'}</td>
                        <td className="px-4 py-3 font-mono text-zinc-600">{inv.status === 'PAID' ? (inv.paymentReference || '—') : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function Row({ icon: Icon, label, value, mono, span2 }) {
  return (
    <div className={span2 ? 'md:col-span-2' : ''}>
      <div className="text-[10px] uppercase tracking-widest font-mono text-zinc-500 mb-0.5">{label}</div>
      <div className={`text-sm ${mono ? 'font-mono' : ''} text-zinc-950 flex items-center gap-2`}>
        {Icon && <Icon className="w-3.5 h-3.5 text-zinc-400 shrink-0" />}
        <span>{value}</span>
      </div>
    </div>
  );
}
