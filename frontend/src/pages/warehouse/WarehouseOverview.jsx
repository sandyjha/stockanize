import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Users, Package, Truck, Receipt, ChevronRight, AlertTriangle } from 'lucide-react';
import { Link } from 'react-router-dom';
import client from '@/lib/api';
import PageHeader from '@/components/PageHeader';
import { formatCurrency, formatNumber, formatDate } from '@/lib/format';
import { CardSkeleton } from '@/components/Skeletons';
import StatusBadge from '@/components/StatusBadge';

export default function WarehouseOverview() {
  const whQ = useQuery({ queryKey: ['wh-me'], queryFn: () => client.get('/warehouses/me').then((r) => r.data.data) });
  const cQ = useQuery({ queryKey: ['wh-customers-count'], queryFn: () => client.get('/customers', { params: { limit: 1 } }).then((r) => r.data.meta.pagination.total) });
  const iQ = useQuery({ queryKey: ['wh-inv-count'], queryFn: () => client.get('/inventory', { params: { limit: 1 } }).then((r) => r.data.meta.pagination.total) });
  const dPending = useQuery({ queryKey: ['wh-dispatch-pending'], queryFn: () => client.get('/dispatch-requests', { params: { status: 'PENDING', limit: 100 } }).then((r) => r.data.data) });
  const invUnpaid = useQuery({ queryKey: ['wh-inv-unpaid'], queryFn: () => client.get('/invoices', { params: { status: 'UNPAID', limit: 100 } }).then((r) => r.data.data) });
  const recentDispatch = useQuery({ queryKey: ['wh-dispatch-recent'], queryFn: () => client.get('/dispatch-requests', { params: { limit: 6 } }).then((r) => r.data.data) });

  const subscription = whQ.data?.subscription;
  const unpaidTotal = (invUnpaid.data || []).reduce((s, i) => s + Number(i.grandTotal || 0), 0);

  return (
    <div data-testid="warehouse-overview-page">
      <PageHeader title="Warehouse dashboard" description="Live snapshot of customers, inventory, dispatch, and billing." />

      {subscription?.showExpiryAlert && (
        <div
          className={`mb-6 rounded-xl border px-4 py-3.5 flex items-start gap-3 shadow-sm ${
            subscription.daysRemaining <= 3
              ? 'bg-rose-50 border-rose-300 text-rose-900'
              : 'bg-amber-50 border-amber-300 text-amber-950'
          }`}
          role="alert"
          data-testid="subscription-expiry-alert"
        >
          <AlertTriangle
            className={`w-5 h-5 shrink-0 mt-0.5 ${
              subscription.daysRemaining <= 3 ? 'text-rose-600' : 'text-amber-600'
            }`}
          />
          <div className="flex-1 text-sm">
            <div className="font-semibold">
              {subscription.planType === 'TRIAL' ? 'Free Trial Expiring Soon' : 'Membership Expiring Soon'}
              {subscription.daysRemaining === 0
                ? ' — Expires Today'
                : ` — ${subscription.daysRemaining} day${subscription.daysRemaining === 1 ? '' : 's'} remaining`}
            </div>
            <p className="text-xs mt-0.5 opacity-90">
              {subscription.alertMessage}
              {subscription.expiresAt ? ` (Expiry date: ${formatDate(subscription.expiresAt)})` : ''}
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <Kpi to="/warehouse/customers" icon={Users} label="Customers" value={cQ.isLoading ? '…' : formatNumber(cQ.data || 0)} sub="Registered businesses" testId="kpi-cust" />
        <Kpi to="/warehouse/inventory" icon={Package} label="Inventory batches" value={iQ.isLoading ? '…' : formatNumber(iQ.data || 0)} sub="Active SKUs" testId="kpi-inv" />
        <Kpi to="/warehouse/dispatch" icon={Truck} label="Pending dispatch" value={dPending.isLoading ? '…' : formatNumber((dPending.data || []).length)} sub="Awaiting approval" testId="kpi-disp" highlight={(dPending.data || []).length > 0} />
        <Kpi to="/warehouse/invoices" icon={Receipt} label="Unpaid invoices" value={invUnpaid.isLoading ? '…' : formatCurrency(unpaidTotal)} sub={`${(invUnpaid.data || []).length} invoice(s)`} testId="kpi-unpaid" />
      </div>

      <div className="bg-white border border-blue-100 rounded-lg overflow-hidden shadow-sm">
        <div className="flex items-center justify-between px-5 py-4 border-b border-blue-100 bg-blue-50/30">
          <div>
            <h3 className="font-display font-semibold text-[#08205c]">Recent dispatch activity</h3>
            <p className="text-xs text-slate-500 mt-0.5">Latest requests across all customers</p>
          </div>
          <Link to="/warehouse/dispatch" className="text-xs text-[#1d4ed8] hover:underline font-semibold">View all →</Link>
        </div>
        <div className="divide-y divide-blue-50" data-testid="wh-recent-dispatch">
          {recentDispatch.isLoading ? (
            <div className="p-4 space-y-2"><CardSkeleton height={40} /><CardSkeleton height={40} /><CardSkeleton height={40} /></div>
          ) : (recentDispatch.data || []).length === 0 ? (
            <div className="p-6 text-sm text-slate-500">No dispatch activity yet.</div>
          ) : (recentDispatch.data || []).map((d) => (
            <Link to={`/warehouse/dispatch/${d.id}`} key={d.id} className="px-5 py-3 flex items-center justify-between hover:bg-blue-50/40 transition-colors">
              <div>
                <div className="text-sm font-medium text-[#08205c]">{d.customer?.businessName || 'Customer'}</div>
                <div className="text-xs text-slate-500 font-mono">{(d.items || []).length} item(s) · Requested {formatDateOrNow(d.requestedAt)}</div>
                {(d.rejectionReason || d.cancellationNote || d.cancellationReason) && (
                  <div className="text-xs text-rose-700 mt-0.5 truncate max-w-md">
                    Reason: {d.rejectionReason || d.cancellationNote || d.cancellationReason}
                  </div>
                )}
              </div>
              <div className="flex items-center gap-3">
                <StatusBadge status={d.status} />
                <ChevronRight className="w-4 h-4 text-blue-400" />
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

function formatDateOrNow(v) {
  if (!v) return '';
  const d = new Date(v);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function Kpi({ icon: Icon, label, value, sub, to, highlight, testId }) {
  return (
    <Link to={to} className={`block bg-white border rounded-lg p-5 hover:shadow-sm hover:border-blue-300 transition-all ${highlight ? 'border-amber-300 bg-amber-50/40' : 'border-blue-100 shadow-sm'}`} data-testid={testId}>
      <div className="flex items-start justify-between mb-3">
        <div className="w-9 h-9 rounded-md bg-blue-50 border border-blue-100 grid place-items-center">
          <Icon className="w-4 h-4 text-[#1d4ed8]" strokeWidth={1.75} />
        </div>
        <ChevronRight className="w-4 h-4 text-blue-300" />
      </div>
      <div className="text-xs uppercase tracking-widest text-blue-700/80 font-mono mb-1">{label}</div>
      <div className="font-display text-2xl font-bold text-[#08205c] tabular-nums">{value}</div>
      <div className="text-xs text-slate-500 mt-1 font-mono">{sub}</div>
    </Link>
  );
}
