import React, { useState, useEffect } from "react";
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Plus, Package2, Pencil, Trash2, Upload, Download, Loader2, MoreVertical, Layers, Hash, Building2, Tag, FileText, Boxes, Power } from "lucide-react";
import client, { apiErrorMessage, downloadAuthenticatedFile } from '@/lib/api';
import PageHeader from '@/components/PageHeader';
import ListToolbar from '@/components/ListToolbar';
import TablePagination from '@/components/TablePagination';
import StatusBadge from '@/components/StatusBadge';
import EmptyState from '@/components/EmptyState';
import BulkImportDialog from '@/components/BulkImportDialog';
import { TableSkeleton } from '@/components/Skeletons';
import { Button } from '@/components/ui/button';
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from '@/components/ui/dropdown-menu';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { formatDate } from '@/lib/format';

const EMPTY = { name: '', companyName: '', sku: '', category: '', description: '' };

export default function ProductMasterPage() {
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [importOpen, setImportOpen] = useState(false);

  const q = useQuery({
    queryKey: ['product-master', { page, pageSize, search, statusFilter }],
    queryFn: () =>
      client
        .get('/products', {
          params: {
            page,
            limit: pageSize,
            search: search || undefined,
            status: statusFilter || undefined,
          },
        })
        .then((r) => r.data),
  });
  const items = q.data?.data || [];
  const meta = q.data?.meta?.pagination || { page: 1, totalPages: 1 };

  async function del(p) {
    try {
      await client.delete(`/products/${p.id}`);
      toast.success('Product deleted');
      qc.invalidateQueries({ queryKey: ['product-master'] });
      qc.invalidateQueries({ queryKey: ['products-lite'] });
    } catch (err) { toast.error(apiErrorMessage(err)); }
  }

  async function toggleStatus(p) {
    try {
      const action = p.status === 'ACTIVE' ? 'disable' : 'enable';
      await client.post(`/products/${p.id}/${action}`);
      toast.success(`Product ${p.status === 'ACTIVE' ? 'disabled' : 'enabled'}`);
      qc.invalidateQueries({ queryKey: ['product-master'] });
      qc.invalidateQueries({ queryKey: ['products-lite'] });
    } catch (err) { toast.error(apiErrorMessage(err)); }
  }

  async function exportProducts(format) {
    try {
      await downloadAuthenticatedFile(
        '/products/export',
        { format, search: search || undefined, status: statusFilter || undefined },
        `product-master.${format}`
      );
      toast.success(`Product master exported (${format.toUpperCase()})`);
    } catch (err) { toast.error(err.message); }
  }

  return (
    <div data-testid="product-master-page">
      <PageHeader
        title="Product master"
        description="Central product list used across all customers and stock additions."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="h-10" data-testid="pm-export-btn">
                  <Download className="w-4 h-4 mr-1.5" /> Export
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44 bg-white">
                <DropdownMenuItem onClick={() => exportProducts('csv')} data-testid="pm-export-csv">
                  Download CSV
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => exportProducts('xlsx')} data-testid="pm-export-xlsx">
                  Download Excel (.xlsx)
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <Button variant="outline" onClick={() => setImportOpen(true)} className="h-10" data-testid="pm-import-btn">
              <Upload className="w-4 h-4 mr-1.5" /> Bulk Import
            </Button>
            <Button onClick={() => { setEditing(null); setFormOpen(true); }} className="bg-[#1d4ed8] hover:bg-[#1e40af] text-white h-10" data-testid="pm-create-btn">
              <Plus className="w-4 h-4 mr-1.5" /> Add product
            </Button>
          </div>
        }
      />

      <div className="mb-4">
        <ListToolbar
          search={search}
          onSearchChange={(v) => { setSearch(v); setPage(1); }}
          statusValue={statusFilter}
          statusOptions={['ACTIVE', 'DISABLED']}
          onStatusChange={(v) => { setStatusFilter(v); setPage(1); }}
          placeholder="Search by name, company, SKU…"
          testIdPrefix="pm"
        />
      </div>

      <div className="bg-white border border-blue-100 rounded-lg overflow-hidden">
        {q.isLoading ? <TableSkeleton cols={6} /> : items.length === 0 ? (
          <EmptyState icon={Package2} title="No products yet" description="Add products individually or import from CSV / Excel." />
        ) : (
          <table className="w-full text-sm" data-testid="pm-table">
            <thead>
              <tr className="bg-blue-50/60 text-slate-500 text-[11px] uppercase tracking-wider">
                <th className="text-left px-4 py-3">Product</th>
                <th className="text-left px-4 py-3">Company</th>
                <th className="text-left px-4 py-3">SKU</th>
                <th className="text-left px-4 py-3">Category</th>
                <th className="text-left px-4 py-3">Status</th>
                <th className="text-left px-4 py-3">Added</th>
                <th></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-blue-50">
              {items.map((p) => (
                <tr key={p.id} className="hover:bg-blue-50/50" data-testid={`pm-row-${p.id}`}>
                  <td className="px-4 py-3 font-medium">{p.name}</td>
                  <td className="px-4 py-3 text-slate-700">{p.companyName || <span className="text-slate-400">—</span>}</td>
                  <td className="px-4 py-3 font-mono text-xs">{p.sku || <span className="text-slate-400">—</span>}</td>
                  <td className="px-4 py-3 text-slate-700">{p.category || <span className="text-slate-400">—</span>}</td>
                  <td className="px-4 py-3"><StatusBadge status={p.status || 'ACTIVE'} /></td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-500">{formatDate(p.createdAt)}</td>
                  <td className="px-4 py-3 text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button className="p-1.5 hover:bg-blue-50 rounded" data-testid={`pm-actions-${p.id}`}><MoreVertical className="w-4 h-4 text-slate-500" /></button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-44 bg-white">
                        <DropdownMenuItem onClick={() => { setEditing(p); setFormOpen(true); }} data-testid={`pm-edit-${p.id}`}><Pencil className="w-4 h-4 mr-2" /> Edit</DropdownMenuItem>
                        <DropdownMenuItem onClick={() => toggleStatus(p)} data-testid={`pm-toggle-${p.id}`}>
                          <Power className="w-4 h-4 mr-2" /> {p.status === 'ACTIVE' ? 'Disable' : 'Enable'}
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <DropdownMenuItem className="text-red-600 focus:text-red-700 focus:bg-red-50" onSelect={(e) => e.preventDefault()} data-testid={`pm-del-${p.id}`}>
                              <Trash2 className="w-4 h-4 mr-2" /> Delete
                            </DropdownMenuItem>
                          </AlertDialogTrigger>
                          <AlertDialogContent className="bg-white">
                            <AlertDialogHeader>
                              <AlertDialogTitle>Delete "{p.name}"?</AlertDialogTitle>
                              <AlertDialogDescription>Soft-deletes this product from the master list. Existing inventory records are not affected.</AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction className="bg-red-600 hover:bg-red-700 text-white" onClick={() => del(p)} data-testid={`pm-del-confirm-${p.id}`}>Delete</AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <TablePagination
          page={meta.page || page}
          pageCount={Math.max(1, meta.totalPages || 1)}
          total={meta.total ?? null}
          pageSize={pageSize}
          shown={items.length}
          onPage={setPage}
          onPageSize={(n) => {
            setPageSize(n);
            setPage(1);
          }}
          testId="pm-pagination"
        />
      </div>

      <ProductFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        initial={editing}
        onSaved={() => { setFormOpen(false); qc.invalidateQueries({ queryKey: ['product-master'] }); }}
      />

      <BulkImportDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        title="Bulk Import Products"
        description="Upload a CSV or Excel (.xlsx/.xls) file. Rows are validated before importing."
        templatePath="/products/template"
        templateFilenameBase="product-master-template"
        importPath="/products/import"
        columnsHint={['name*', 'companyName', 'sku', 'category', 'description', 'status']}
        testIdPrefix="pm-import"
        onDone={() => {
          qc.invalidateQueries({ queryKey: ['product-master'] });
          qc.invalidateQueries({ queryKey: ['products-lite'] });
        }}
      />
    </div>
  );
}

function ProductFormDialog({ open, onOpenChange, initial, onSaved }) {
  const catQ = useQuery({
    queryKey: ["category-masters-active"],
    queryFn: () => client.get("/category-masters", { params: { status: "ACTIVE" } }).then((r) => r.data.data || []),
    enabled: open,
    staleTime: 60_000,
  });
  const compQ = useQuery({
    queryKey: ["company-masters-active"],
    queryFn: () => client.get("/company-masters", { params: { status: "ACTIVE" } }).then((r) => r.data.data || []),
    enabled: open,
    staleTime: 60_000,
  });
  const categories = catQ.data || [];
  const companies = compQ.data || [];
  const isEdit = Boolean(initial);
  const [form, setForm] = useState({
    name: "",
    companyName: "",
    sku: "",
    category: "",
    description: "",
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (initial) {
      setForm({
        name: initial.name || "",
        companyName: initial.companyName || "",
        sku: initial.sku || "",
        category: initial.category || "",
        description: initial.description || "",
      });
    } else {
      setForm({
        name: "",
        companyName: "",
        sku: "",
        category: "",
        description: "",
      });
    }
  }, [initial, open]);

  async function submit(e) {
    e.preventDefault();
    if (!form.name.trim()) {
      toast.error("Product name is required");
      return;
    }
    setLoading(true);
    try {
      const payload = {
        name: form.name.trim(),
        companyName: form.companyName?.trim() || null,
        sku: form.sku?.trim() || null,
        category: form.category?.trim() || null,
        description: form.description?.trim() || null,
      };
      const res = isEdit
        ? await client.patch(`/products/${initial.id}`, payload)
        : await client.post("/products", payload);
      toast.success(isEdit ? "Product updated" : "Product added");
      onSaved(res.data.data);
      onOpenChange(false);
    } catch (err) {
      toast.error(apiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg bg-white p-0 rounded-2xl shadow-2xl border border-blue-100 overflow-hidden" data-testid="pm-form-dialog">
        <div className="px-6 pt-5 pb-4 border-b border-blue-50 bg-blue-50/50">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-[#1d4ed8] text-white shadow-sm">
              <Boxes className="w-5 h-5" />
            </div>
            <div>
              <DialogTitle className="text-lg font-bold tracking-tight text-[#08205c]">
                {isEdit ? "Edit Product" : "Add Product"}
              </DialogTitle>
              <p className="text-xs text-slate-500 mt-0.5">
                {isEdit ? "Update master catalog product specifications" : "Register a new product into your warehouse catalog"}
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={submit} className="p-6 space-y-4">
          <div>
            <Label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5 mb-1.5">
              <Tag className="w-3.5 h-3.5 text-slate-400" />
              Product Name <span className="text-rose-500">*</span>
            </Label>
            <Input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. Paracetamol 500mg, Cotton T-Shirt XL"
              className="h-10 text-xs rounded-lg border-blue-100 focus-visible:ring-blue-600"
              required
              data-testid="pm-form-name"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <Label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5 mb-1.5">
                <Building2 className="w-3.5 h-3.5 text-slate-400" />
                Company Name
              </Label>
              <Select
                value={form.companyName || "none"}
                onValueChange={(val) => setForm({ ...form, companyName: val === "none" ? "" : val })}
              >
                <SelectTrigger className="h-10 text-xs rounded-lg border-blue-100" data-testid="pm-form-company">
                  <SelectValue placeholder={compQ.isLoading ? "Loading companies..." : "Select company..."} />
                </SelectTrigger>
                <SelectContent className="max-h-60">
                  <SelectItem value="none" className="text-slate-400">None / Clear</SelectItem>
                  {companies.map((c) => (
                    <SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5 mb-1.5">
                <Hash className="w-3.5 h-3.5 text-slate-400" />
                SKU / Item Code
              </Label>
              <Input
                value={form.sku}
                onChange={(e) => setForm({ ...form, sku: e.target.value })}
                placeholder="e.g. MED-55-2026"
                className="h-10 text-xs font-mono uppercase tracking-wider rounded-lg border-blue-100 focus-visible:ring-blue-600"
                data-testid="pm-form-sku"
              />
            </div>
          </div>

          <div>
            <Label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5 mb-1.5">
              <Layers className="w-3.5 h-3.5 text-slate-400" />
              Category
            </Label>
            <Select
              value={form.category || "none"}
              onValueChange={(val) => setForm({ ...form, category: val === "none" ? "" : val })}
            >
              <SelectTrigger className="h-10 text-xs rounded-lg border-blue-100" data-testid="pm-form-category">
                <SelectValue placeholder={catQ.isLoading ? "Loading categories..." : "Select category..."} />
              </SelectTrigger>
              <SelectContent className="max-h-60">
                <SelectItem value="none" className="text-slate-400">None / Clear</SelectItem>
                {categories.map((c) => (
                  <SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5 mb-1.5">
              <FileText className="w-3.5 h-3.5 text-slate-400" />
              Description
            </Label>
            <Textarea
              value={form.description}
              rows={2}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Optional notes, handling specifications..."
              className="text-xs rounded-lg border-blue-100 resize-none focus-visible:ring-blue-600"
              data-testid="pm-form-desc"
            />
          </div>

          <div className="pt-3 border-t border-blue-50 flex items-center justify-end gap-2.5">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="h-9 px-4 text-xs font-medium rounded-lg border-blue-100 hover:bg-blue-50/50"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={loading || !form.name.trim()}
              className="h-9 px-5 text-xs font-medium bg-[#1d4ed8] hover:bg-[#1e40af] text-white rounded-lg shadow-sm flex items-center gap-1.5 transition"
              data-testid="pm-form-submit"
            >
              {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {isEdit ? "Save changes" : "Add product"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
