import React, { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Plus, Users, MoreVertical, Pencil, Power, Trash2, KeyRound, Loader2, Package, Boxes, Eye, Search, Upload, Download } from 'lucide-react';
import client, { apiErrorMessage, apiErrorDetails, downloadAuthenticatedFile } from '@/lib/api';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { stripEmpty } from '@/lib/formUtils';
import PageHeader from '@/components/PageHeader';
import ListToolbar from '@/components/ListToolbar';
import StatusBadge from '@/components/StatusBadge';
import EmptyState from '@/components/EmptyState';
import ShareCredentialsModal from '@/components/ShareCredentialsModal';
import AddStockDialog from '@/components/AddStockDialog';
import BulkImportDialog from '@/components/BulkImportDialog';
import { TableSkeleton } from '@/components/Skeletons';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from '@/components/ui/dropdown-menu';
import { formatCurrency, formatDate } from '@/lib/format';

const EMPTY = {
  businessName: '', contactPerson: '', businessEmail: '', businessPhone: '',
  businessCategory: '', address: '', perCartonPerDayRate: '',
  gstNumber: '', panNumber: '', city: '', state: '', country: 'India', pincode: '',
};

const fmt = (n) => Number(n ?? 0).toLocaleString('en-IN');

const pageList = (page, count) => {
  if (count <= 7) return Array.from({ length: count }, (_, i) => i + 1);
  const nums = Array.from(new Set([1, count, page - 1, page, page + 1]))
    .filter((n) => n >= 1 && n <= count)
    .sort((a, b) => a - b);
  const out = [];
  nums.forEach((n, i) => {
    if (i && n - nums[i - 1] > 1) out.push('…');
    out.push(n);
  });
  return out;
};

function Pagination({ page, pageCount, total, pageSize, shown, onPage, onPageSize }) {
  const from = shown === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = (page - 1) * pageSize + shown;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-blue-100 bg-blue-50/50 text-xs text-slate-600">
      <div className="flex flex-wrap items-center gap-4">
        <span>
          {total != null ? (
            <>
              Showing <strong className="text-[#08205c]">{from}–{to}</strong> of{' '}
              <strong className="text-[#08205c]">{fmt(total)}</strong>
            </>
          ) : (
            <>
              Page <strong className="text-[#08205c]">{page}</strong> of{' '}
              <strong className="text-[#08205c]">{pageCount}</strong>
            </>
          )}
        </span>
        <div className="flex items-center gap-2">
          <span>Rows per page</span>
          <Select value={String(pageSize)} onValueChange={(v) => onPageSize(Number(v))}>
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
          p === '…' ? (
            <span key={`gap-${i}`} className="px-1.5 text-slate-400">
              …
            </span>
          ) : (
            <button
              key={p}
              type="button"
              onClick={() => onPage(p)}
              aria-current={p === page ? 'page' : undefined}
              className={`h-8 min-w-8 px-2 rounded-md border text-xs font-semibold ${
                p === page
                  ? 'bg-[#1d4ed8] text-white border-[#1d4ed8]'
                  : 'bg-white border-blue-100 text-slate-700 hover:bg-blue-50'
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

export default function CustomersPage() {
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [shareData, setShareData] = useState(null);
  const [addStockFor, setAddStockFor] = useState(null);
  const [viewStockFor, setViewStockFor] = useState(null);
  const [importOpen, setImportOpen] = useState(false);

  const q = useQuery({
    queryKey: ['customers', { page, pageSize, search, status }],
    queryFn: () =>
      client
        .get('/customers', {
          params: {
            page,
            limit: pageSize,
            search: search || undefined,
            status: status || undefined,
          },
        })
        .then((r) => r.data),
  });

  const items = q.data?.data || [];
  const meta = q.data?.meta?.pagination || { page: 1, totalPages: 1 };
  const totalRecords = meta.total ?? meta.totalItems ?? meta.totalCount ?? null;
  const pageCount = Math.max(1, meta.totalPages || 1);
  const safePage = Math.min(page, pageCount);

  async function toggleStatus(c) {
    try {
      await client.post(`/customers/${c.id}/${c.status === 'ACTIVE' ? 'disable' : 'enable'}`);
      toast.success(`Customer ${c.status === 'ACTIVE' ? 'disabled' : 'enabled'}`);
      qc.invalidateQueries({ queryKey: ['customers'] });
    } catch (err) { toast.error(apiErrorMessage(err)); }
  }
  async function del(c) {
    try {
      await client.delete(`/customers/${c.id}`);
      toast.success('Customer deleted');
      qc.invalidateQueries({ queryKey: ['customers'] });
    } catch (err) { toast.error(apiErrorMessage(err)); }
  }
  async function resetPwd(c) {
    try {
      const res = await client.post(`/customers/${c.id}/reset-password`);
      setShareData({
        title: 'Password reset',
        businessName: c.businessName,
        credentials: res.data.data.credentials,
        whatsappShareUrl: res.data.data.whatsappShareUrl,
      });
    } catch (err) { toast.error(apiErrorMessage(err)); }
  }

  async function exportCustomers(format) {
    try {
      await downloadAuthenticatedFile(
        '/customers/export',
        { format, search: search || undefined, status: status || undefined },
        `customer-report.${format}`
      );
      toast.success(`Customer report downloaded (${format.toUpperCase()})`);
    } catch (err) { toast.error(err.message); }
  }

  return (
    <div data-testid="customers-page">
      <PageHeader
        title="Customers"
        description="Businesses whose inventory you store & bill."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="h-10" data-testid="cust-export-btn">
                  <Download className="w-4 h-4 mr-1.5" /> Customer Report
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48 bg-white">
                <DropdownMenuItem onClick={() => exportCustomers('csv')} data-testid="cust-export-csv">
                  Download CSV
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => exportCustomers('xlsx')} data-testid="cust-export-xlsx">
                  Download Excel (.xlsx)
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <Button variant="outline" onClick={() => setImportOpen(true)} className="h-10" data-testid="cust-import-btn">
              <Upload className="w-4 h-4 mr-1.5" /> Bulk Import
            </Button>
            <Button onClick={() => { setEditing(null); setFormOpen(true); }} className="bg-[#1d4ed8] hover:bg-[#1e40af] text-white h-10" data-testid="cust-create-button">
              <Plus className="w-4 h-4 mr-1.5" /> New customer
            </Button>
          </div>
        }
      />
      <ListToolbar
        search={search} onSearchChange={(v) => { setSearch(v); setPage(1); }}
        statusValue={status} statusOptions={['ACTIVE', 'DISABLED']}
        onStatusChange={(v) => { setStatus(v); setPage(1); }}
        placeholder="Search business, contact, email, phone…"
        testIdPrefix="cust"
      />

      <div className="bg-white border border-blue-100 rounded-lg overflow-hidden">
        {q.isLoading ? <TableSkeleton cols={7} /> : items.length === 0 ? (
          <EmptyState icon={Users} title="No customers yet" description="Add a customer to start managing their inventory & billing." />
        ) : (
          <table className="w-full text-sm" data-testid="customers-table">
            <thead>
              <tr className="bg-blue-50/60 text-slate-500 text-[11px] uppercase tracking-wider">
                <th className="text-left px-4 py-3">Business</th>
                <th className="text-left px-4 py-3">Contact</th>
                <th className="text-left px-4 py-3">Email</th>
                <th className="text-left px-4 py-3">Phone</th>
                <th className="text-right px-4 py-3">Available Stock</th>
                <th className="text-right px-4 py-3">Rate / carton / week</th>
                <th className="text-left px-4 py-3">Status</th>
                <th className="text-left px-4 py-3">Since</th>
                <th></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-blue-50">
              {items.map((c) => {
                const availStock = Number(c.totalAvailableStock ?? 0);
                return (
                  <tr key={c.id} className="hover:bg-blue-50/50" data-testid={`cust-row-${c.id}`}>
                    <td className="px-4 py-3">
                      <div className="font-medium text-[#08205c]">{c.businessName}</div>
                      {c.businessCategory && <div className="text-xs text-slate-500">{c.businessCategory}</div>}
                    </td>
                    <td className="px-4 py-3 text-slate-700">{c.contactPerson}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-700">{c.businessEmail}</td>
                    <td className="px-4 py-3 font-mono text-xs">{c.businessPhone}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center justify-end gap-2">
                        <span className="font-mono font-medium text-[#08205c]">
                          {availStock}
                        </span>
                        <button
                          type="button"
                          onClick={() => setViewStockFor(c)}
                          title="View available stock details"
                          className="p-1.5 rounded-md text-slate-500 hover:text-[#1d4ed8] hover:bg-blue-50 transition-colors"
                          data-testid={`cust-view-stock-btn-${c.id}`}
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono">{formatCurrency(c.perCartonPerDayRate)}</td>
                    <td className="px-4 py-3"><StatusBadge status={c.status} /></td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-500">{formatDate(c.createdAt)}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => setAddStockFor(c)}
                          title="Add stock for this customer"
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 transition-colors"
                          data-testid={`cust-add-stock-btn-${c.id}`}
                        >
                          <Plus className="w-3.5 h-3.5" /> Add stock
                        </button>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild><button className="p-1.5 hover:bg-blue-50 rounded" data-testid={`cust-actions-${c.id}`}><MoreVertical className="w-4 h-4 text-slate-500" /></button></DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-52">
                            <DropdownMenuItem onClick={() => setViewStockFor(c)} data-testid={`cust-view-stock-${c.id}`}><Eye className="w-4 h-4 mr-2 text-blue-600" /> View available stock</DropdownMenuItem>
                            <DropdownMenuItem onClick={() => setAddStockFor(c)} data-testid={`cust-add-stock-${c.id}`}><Boxes className="w-4 h-4 mr-2 text-emerald-700" /> Add stock</DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onClick={() => { setEditing(c); setFormOpen(true); }} data-testid={`cust-edit-${c.id}`}><Pencil className="w-4 h-4 mr-2" /> Edit</DropdownMenuItem>
                            <DropdownMenuItem onClick={() => toggleStatus(c)} data-testid={`cust-toggle-${c.id}`}><Power className="w-4 h-4 mr-2" /> {c.status === 'ACTIVE' ? 'Disable' : 'Enable'}</DropdownMenuItem>
                            <DropdownMenuItem onClick={() => resetPwd(c)} data-testid={`cust-reset-${c.id}`}><KeyRound className="w-4 h-4 mr-2" /> Reset password</DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <DropdownMenuItem className="text-red-600 focus:text-red-700 focus:bg-red-50" onSelect={(e) => e.preventDefault()} data-testid={`cust-delete-${c.id}`}><Trash2 className="w-4 h-4 mr-2" /> Delete</DropdownMenuItem>
                              </AlertDialogTrigger>
                              <AlertDialogContent className="bg-white">
                                <AlertDialogHeader><AlertDialogTitle>Delete "{c.businessName}"?</AlertDialogTitle>
                                <AlertDialogDescription>This soft-deletes the customer and disables their login.</AlertDialogDescription></AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                                  <AlertDialogAction className="bg-red-600 hover:bg-red-700 text-white" onClick={() => del(c)} data-testid={`cust-delete-confirm-${c.id}`}>Delete</AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        <Pagination
          page={safePage}
          pageCount={pageCount}
          total={totalRecords}
          pageSize={pageSize}
          shown={items.length}
          onPage={setPage}
          onPageSize={(n) => {
            setPageSize(n);
            setPage(1);
          }}
        />
      </div>

      <CustomerFormDialog
        open={formOpen} onOpenChange={setFormOpen} initial={editing}
        onSaved={(data) => {
          setFormOpen(false);
          qc.invalidateQueries({ queryKey: ['customers'] });
          if (data?.credentials) {
            setShareData({
              title: editing ? 'Customer email updated' : 'Customer created',
              businessName: data.customer?.businessName || data.businessName,
              credentials: data.credentials,
              whatsappShareUrl: data.whatsappShareUrl,
            });
          }
        }}
      />
      <ShareCredentialsModal open={!!shareData} onClose={() => setShareData(null)} title={shareData?.title} businessName={shareData?.businessName} credentials={shareData?.credentials} whatsappShareUrl={shareData?.whatsappShareUrl} />
      <AddStockDialog
        open={!!addStockFor}
        customer={addStockFor}
        onClose={() => setAddStockFor(null)}
        onSaved={() => {
          setAddStockFor(null);
          qc.invalidateQueries({ queryKey: ['inventory'] });
          qc.invalidateQueries({ queryKey: ['customers'] });
          toast.success('Stock added & sent to customer for approval');
        }}
      />
      <CustomerStockDetailDialog
        customer={viewStockFor}
        onClose={() => setViewStockFor(null)}
        onAddStock={() => {
          const target = viewStockFor;
          setViewStockFor(null);
          setAddStockFor(target);
        }}
      />
      <BulkImportDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        title="Bulk Import Customers"
        description="Upload a CSV or Excel (.xlsx/.xls) file. Emails, rates, and required fields are validated before importing."
        templatePath="/customers/template"
        templateFilenameBase="customers-template"
        importPath="/customers/import"
        columnsHint={[
          'businessName*',
          'contactPerson*',
          'businessEmail*',
          'businessPhone*',
          'address*',
          'ratePerCartonPerWeek*',
          'businessCategory',
          'gstNumber',
          'panNumber',
          'city',
          'state',
          'country',
          'pincode',
        ]}
        testIdPrefix="cust-import"
        onDone={() => {
          qc.invalidateQueries({ queryKey: ['customers'] });
          qc.invalidateQueries({ queryKey: ['customers-lite'] });
        }}
      />
    </div>
  );
}

function CustomerStockDetailDialog({ customer, onClose, onAddStock }) {
  const [stockSearch, setStockSearch] = useState('');
  const open = !!customer;

  useEffect(() => {
    if (open) setStockSearch('');
  }, [open, customer?.id]);

  const stockQ = useQuery({
    queryKey: ['customer-available-stock', customer?.id],
    queryFn: () =>
      client
        .get('/inventory', {
          params: {
            customerId: customer.id,
            approvalStatus: 'APPROVED',
            limit: 100,
          },
        })
        .then((r) => r.data?.data || []),
    enabled: open && !!customer?.id,
  });
  const allItems = stockQ.data || [];
  const availableItems = allItems.filter((it) => Number(it.availableQuantity || 0) > 0);
  const filteredItems = availableItems.filter((it) => {
    if (!stockSearch.trim()) return true;
    const q = stockSearch.toLowerCase();
    return (
      (it.productName || '').toLowerCase().includes(q) ||
      (it.companyName || '').toLowerCase().includes(q) ||
      (it.batchNumber || '').toLowerCase().includes(q) ||
      (it.businessId || '').toLowerCase().includes(q)
    );
  });

  const totalAvailableCartons = availableItems.reduce(
    (sum, it) => sum + Number(it.availableQuantity || 0),
    0
  );

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-4xl max-h-[88vh] flex flex-col p-0 overflow-hidden border-blue-100 shadow-2xl rounded-2xl" data-testid="cust-stock-detail-dialog">
        {/* Header */}
        <div className="bg-gradient-to-r from-[#08205c] to-[#1d4ed8] text-white px-6 py-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-white/15 flex items-center justify-center border border-white/20">
              <Package className="w-5 h-5 text-white" />
            </div>
            <div>
              <DialogTitle className="text-lg font-semibold text-white">
                Available Stock — {customer?.businessName}
              </DialogTitle>
              <DialogDescription className="text-xs text-blue-100 mt-0.5">
                Rate: {formatCurrency(customer?.perCartonPerDayRate)} / carton / week • {availableItems.length} active batches • {totalAvailableCartons} total cartons
              </DialogDescription>
            </div>
          </div>

          <Button
            type="button"
            size="sm"
            onClick={onAddStock}
            className="bg-emerald-600 hover:bg-emerald-500 text-white h-9"
          >
            <Plus className="w-4 h-4 mr-1" /> Add Stock
          </Button>
        </div>

        {/* Search Bar */}
        <div className="px-6 py-3 border-b border-blue-100 bg-blue-50/50 flex items-center justify-between gap-4">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              value={stockSearch}
              onChange={(e) => setStockSearch(e.target.value)}
              placeholder="Search product, batch, company, Stock ID…"
              className="pl-9 h-9 bg-white text-sm"
            />
          </div>
          <div className="text-xs text-slate-500 font-mono">
            Showing <span className="font-semibold text-[#08205c]">{filteredItems.length}</span> of {availableItems.length} batches
          </div>
        </div>

        {/* Table Content */}
        <div className="flex-1 overflow-y-auto bg-white">
          {stockQ.isLoading ? (
            <div className="p-6">
              <TableSkeleton cols={6} />
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="py-12">
              <EmptyState
                icon={Boxes}
                title={stockSearch ? 'No matching stock items' : 'No available stock'}
                description={
                  stockSearch
                    ? 'Try clearing or changing your search filter.'
                    : 'This customer currently has 0 available cartons in the warehouse.'
                }
              />
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-blue-50/60 border-b border-blue-100 z-10">
                <tr className="text-slate-500 text-[11px] uppercase tracking-wider">
                  <th className="text-left px-4 py-3">Stock ID</th>
                  <th className="text-left px-4 py-3">Product & Company</th>
                  <th className="text-left px-4 py-3">Batch No.</th>
                  <th className="text-left px-4 py-3">Inward Date</th>
                  <th className="text-right px-4 py-3">Total In</th>
                  <th className="text-right px-4 py-3">Available</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-blue-50">
                {filteredItems.map((it) => (
                  <tr key={it.id} className="hover:bg-blue-50/40">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-amber-700">
                      {it.businessId || '—'}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-[#08205c]">{it.productName}</div>
                      {it.companyName && (
                        <div className="text-xs text-slate-500">{it.companyName}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-700">
                      {it.batchNumber || '—'}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-500">
                      {it.inDate ? formatDate(it.inDate) : '—'}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-slate-500">
                      {it.cartonQuantity} Ctns
                    </td>
                    <td className="px-4 py-3 text-right">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-mono font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        {it.availableQuantity} Ctns
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-blue-100 bg-blue-50/60 flex items-center justify-between">
          <div className="text-xs text-slate-600">
            Total Available Quantity:{' '}
            <span className="font-mono font-bold text-[#08205c]">{totalAvailableCartons} Cartons</span>
          </div>
          <Button type="button" variant="outline" onClick={onClose}>
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function CustomerFormDialog({ open, onOpenChange, initial, onSaved }) {
  const categoriesQ = useQuery({
    queryKey: ['category-masters-active'],
    queryFn: () => client.get('/category-masters', { params: { status: 'ACTIVE' } }).then((r) => r.data.data || []),
    enabled: open,
    staleTime: 60_000,
  });
  const categoryList = categoriesQ.data || [];
  const isEdit = !!initial;
  const [form, setForm] = useState(EMPTY);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (open) {
      if (initial) {
        setForm({
          ...EMPTY,
          ...initial,
          ...(initial.profile || {}),
          perCartonPerDayRate: initial.perCartonPerDayRate || '',
        });
      } else setForm(EMPTY);
      setErrors({});
    }
  }, [open, initial]);

  function update(patch) { setForm((f) => ({ ...f, ...patch })); }

  async function submit(e) {
    e.preventDefault();
    setLoading(true); setErrors({});
    try {
      const payload = stripEmpty({ ...form, perCartonPerDayRate: parseFloat(form.perCartonPerDayRate) });
      const res = isEdit
        ? await client.patch(`/customers/${initial.id}`, payload)
        : await client.post('/customers', payload);
      toast.success(isEdit ? 'Customer updated' : 'Customer created');
      onSaved(res.data.data);
    } catch (err) {
      const details = apiErrorDetails(err);
      if (details && Array.isArray(details)) {
        const map = {}; for (const d of details) map[d.field.replace('body.','')] = d.message;
        setErrors(map);
      }
      toast.error(apiErrorMessage(err));
    } finally { setLoading(false); }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto" data-testid="customer-form-dialog">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">{isEdit ? 'Edit customer' : 'New customer'}</DialogTitle>
          <DialogDescription className="text-slate-500">Business details, contact & GST info, and per-carton-per-week billing rate.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-5">
          <SectionHeading>Business</SectionHeading>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Fld label="Business name*" err={errors.businessName}><Input value={form.businessName} onChange={(e) => update({ businessName: e.target.value })} required data-testid="cust-form-name" /></Fld>
            <Fld label="Contact person*" err={errors.contactPerson}><Input value={form.contactPerson} onChange={(e) => update({ contactPerson: e.target.value })} required data-testid="cust-form-contact" /></Fld>
            <Fld label="Business email*" err={errors.businessEmail}>
              <Input
                type="email"
                value={form.businessEmail}
                onChange={(e) => update({ businessEmail: e.target.value })}
                required
                disabled={isEdit && Boolean(initial?.hasLoggedIn)}
                data-testid="cust-form-email"
              />
              {isEdit && (
                <p className="text-[11px] text-slate-500">
                  {initial?.hasLoggedIn
                    ? 'Email is locked because the customer has already logged in.'
                    : 'Editable until the customer logs in for the first time. Changing it resends credentials.'}
                </p>
              )}
            </Fld>
            <Fld label="Business phone*" err={errors.businessPhone}><Input value={form.businessPhone} onChange={(e) => update({ businessPhone: e.target.value })} required data-testid="cust-form-phone" /></Fld>
            <Fld label="Category">
              <Select value={form.businessCategory || 'none'} onValueChange={(val) => update({ businessCategory: val === 'none' ? '' : val })}>
                <SelectTrigger className="h-9 text-xs border-blue-100" data-testid="cust-form-category">
                  <SelectValue placeholder={categoriesQ.isLoading ? 'Loading...' : 'Select a category...'} />
                </SelectTrigger>
                <SelectContent className="max-h-60">
                  <SelectItem value="none" className="text-slate-400">None / Clear</SelectItem>
                  {categoryList.map((c) => (
                    <SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Fld>
            <Fld label="Rate / carton / week*" err={errors.perCartonPerDayRate}>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 font-mono">₹</span>
                <Input type="number" step="0.01" min="0" value={form.perCartonPerDayRate} onChange={(e) => update({ perCartonPerDayRate: e.target.value })} required className="pl-7 font-mono" data-testid="cust-form-rate" />
              </div>
            </Fld>
          </div>
          <Fld label="Address*" err={errors.address}><Textarea value={form.address} onChange={(e) => update({ address: e.target.value })} required rows={2} data-testid="cust-form-address" /></Fld>

          <SectionHeading>GST & compliance</SectionHeading>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Fld label="GST number"><Input value={form.gstNumber || ''} onChange={(e) => update({ gstNumber: e.target.value })} className="font-mono" data-testid="cust-form-gst" /></Fld>
            <Fld label="PAN"><Input value={form.panNumber || ''} onChange={(e) => update({ panNumber: e.target.value })} className="font-mono" data-testid="cust-form-pan" /></Fld>
            <Fld label="City"><Input value={form.city || ''} onChange={(e) => update({ city: e.target.value })} /></Fld>
            <Fld label="State"><Input value={form.state || ''} onChange={(e) => update({ state: e.target.value })} /></Fld>
            <Fld label="Country"><Input value={form.country || ''} onChange={(e) => update({ country: e.target.value })} /></Fld>
            <Fld label="Pincode"><Input value={form.pincode || ''} onChange={(e) => update({ pincode: e.target.value })} className="font-mono" /></Fld>
          </div>

          <DialogFooter className="border-t border-blue-100 pt-4">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} data-testid="cust-form-cancel">Cancel</Button>
            <Button type="submit" disabled={loading} className="bg-[#1d4ed8] hover:bg-[#1e40af] text-white" data-testid="cust-form-submit">
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : isEdit ? 'Save changes' : 'Create customer'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

const SectionHeading = ({ children }) => <div className="text-xs uppercase tracking-widest text-slate-500 font-mono">{children}</div>;
function Fld({ label, err, children }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs text-slate-600">{label}</Label>
      {children}
      {err && <div className="text-xs text-red-600">{err}</div>}
    </div>
  );
}