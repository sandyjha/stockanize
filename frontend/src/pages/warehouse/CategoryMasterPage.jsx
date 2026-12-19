import React, { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus, Layers, Pencil, Trash2, Search, Loader2, Upload, Download, Power, MoreVertical } from "lucide-react";
import client, { apiErrorMessage, downloadAuthenticatedFile } from "@/lib/api";
import PageHeader from "@/components/PageHeader";
import TablePagination from "@/components/TablePagination";
import StatusBadge from "@/components/StatusBadge";
import EmptyState from "@/components/EmptyState";
import BulkImportDialog from "@/components/BulkImportDialog";
import { TableSkeleton } from "@/components/Skeletons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { formatDate } from "@/lib/format";

export default function CategoryMasterPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [importOpen, setImportOpen] = useState(false);

  const { data: items = [], isLoading } = useQuery({
    queryKey: ["category-masters"],
    queryFn: () => client.get("/category-masters").then((r) => r.data.data || []),
  });

  const filtered = items.filter((c) => {
    if (statusFilter !== "ALL" && (c.status || "ACTIVE") !== statusFilter) return false;
    const term = search.toLowerCase();
    return (
      c.name.toLowerCase().includes(term) ||
      (c.description && c.description.toLowerCase().includes(term))
    );
  });
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, pageCount);
  const pagedItems = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  async function handleDelete(id) {
    try {
      await client.delete(`/category-masters/${id}`);
      toast.success("Category deleted");
      qc.invalidateQueries({ queryKey: ["category-masters"] });
      qc.invalidateQueries({ queryKey: ["category-masters-active"] });
    } catch (err) {
      toast.error(apiErrorMessage(err));
    }
  }

  async function toggleStatus(cat) {
    try {
      const action = (cat.status || "ACTIVE") === "ACTIVE" ? "disable" : "enable";
      await client.post(`/category-masters/${cat.id}/${action}`);
      toast.success(`Category ${(cat.status || "ACTIVE") === "ACTIVE" ? "disabled" : "enabled"}`);
      qc.invalidateQueries({ queryKey: ["category-masters"] });
      qc.invalidateQueries({ queryKey: ["category-masters-active"] });
    } catch (err) {
      toast.error(apiErrorMessage(err));
    }
  }

  async function exportCategories(format) {
    try {
      await downloadAuthenticatedFile(
        "/category-masters/export",
        { format, status: statusFilter !== "ALL" ? statusFilter : undefined },
        `category-master.${format}`
      );
      toast.success(`Category master exported (${format.toUpperCase()})`);
    } catch (err) {
      toast.error(err.message);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Category Master"
        description="Manage warehouse-scoped product and customer categories."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="h-10" data-testid="cat-export-btn">
                  <Download className="w-4 h-4 mr-1.5" /> Export
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44 bg-white">
                <DropdownMenuItem onClick={() => exportCategories("csv")} data-testid="cat-export-csv">
                  Download CSV
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => exportCategories("xlsx")} data-testid="cat-export-xlsx">
                  Download Excel (.xlsx)
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <Button variant="outline" onClick={() => setImportOpen(true)} className="h-10" data-testid="cat-import-btn">
              <Upload className="w-4 h-4 mr-1.5" /> Bulk Import
            </Button>
            <Button onClick={() => { setEditing(null); setOpen(true); }} className="gap-2 bg-[#1d4ed8] hover:bg-[#1e40af] text-white h-10" data-testid="cat-create-btn">
              <Plus className="w-4 h-4" /> Add Category
            </Button>
          </div>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative flex-1 max-w-sm min-w-[220px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search categories..."
              className="pl-9 text-xs h-9 bg-white"
            />
          </div>
          <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setPage(1); }}>
            <SelectTrigger className="w-36 h-9 text-xs bg-white" data-testid="cat-status-filter">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-white">
              <SelectItem value="ALL">All statuses</SelectItem>
              <SelectItem value="ACTIVE">ACTIVE</SelectItem>
              <SelectItem value="DISABLED">DISABLED</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="text-xs text-slate-500 font-medium">
          Total: {filtered.length} categories
        </div>
      </div>

      <div className="bg-white rounded-xl border border-blue-100 overflow-hidden shadow-sm">
        {isLoading ? (
          <TableSkeleton rows={6} cols={5} />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={Layers}
            title="No categories found"
            description={search ? "Try refining your search term" : "Create your first category or bulk import from CSV / Excel"}
          />
        ) : (
          <table className="w-full text-xs text-left">
            <thead className="bg-blue-50/60 text-slate-500 border-b border-blue-100 uppercase font-semibold text-[10px] tracking-wider">
              <tr>
                <th className="px-4 py-3">Category Name</th>
                <th className="px-4 py-3">Description</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Created Date</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-blue-50">
              {pagedItems.map((cat) => (
                <tr key={cat.id} className="hover:bg-blue-50/40 transition-colors">
                  <td className="px-4 py-3 font-semibold text-[#08205c]">
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-[#1d4ed8] inline-block" />
                      {cat.name}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-500">{cat.description || "—"}</td>
                  <td className="px-4 py-3"><StatusBadge status={cat.status || "ACTIVE"} /></td>
                  <td className="px-4 py-3 text-slate-500">{formatDate(cat.createdAt)}</td>
                  <td className="px-4 py-3 text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button className="p-1.5 hover:bg-blue-50 rounded" data-testid={`cat-actions-${cat.id}`}>
                          <MoreVertical className="w-4 h-4 text-slate-500" />
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-44 bg-white">
                        <DropdownMenuItem onClick={() => { setEditing(cat); setOpen(true); }} data-testid={`cat-edit-${cat.id}`}>
                          <Pencil className="w-4 h-4 mr-2" /> Edit
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => toggleStatus(cat)} data-testid={`cat-toggle-${cat.id}`}>
                          <Power className="w-4 h-4 mr-2" /> {(cat.status || "ACTIVE") === "ACTIVE" ? "Disable" : "Enable"}
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <DropdownMenuItem className="text-red-600 focus:text-red-700 focus:bg-red-50" onSelect={(e) => e.preventDefault()} data-testid={`cat-del-${cat.id}`}>
                              <Trash2 className="w-4 h-4 mr-2" /> Delete
                            </DropdownMenuItem>
                          </AlertDialogTrigger>
                          <AlertDialogContent className="bg-white">
                            <AlertDialogHeader>
                              <AlertDialogTitle>Delete category "{cat.name}"?</AlertDialogTitle>
                              <AlertDialogDescription>
                                This will remove it from future selections. Existing items using this category will remain unchanged.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction onClick={() => handleDelete(cat.id)} className="bg-red-600 hover:bg-red-700 text-white">
                                Delete
                              </AlertDialogAction>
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
        {!isLoading && filtered.length > 0 && (
          <TablePagination
            page={safePage}
            pageCount={pageCount}
            total={filtered.length}
            pageSize={pageSize}
            shown={pagedItems.length}
            onPage={setPage}
            onPageSize={(n) => {
              setPageSize(n);
              setPage(1);
            }}
            testId="cat-pagination"
          />
        )}
      </div>

      <CategoryFormDialog
        open={open}
        onOpenChange={(v) => {
          setOpen(v);
          if (!v) setEditing(null);
        }}
        initial={editing}
        onSaved={() => {
          qc.invalidateQueries({ queryKey: ["category-masters"] });
          qc.invalidateQueries({ queryKey: ["category-masters-active"] });
          qc.invalidateQueries({ queryKey: ["product-master"] });
          qc.invalidateQueries({ queryKey: ["customers"] });
        }}
      />

      <BulkImportDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        title="Bulk Import Categories"
        description="Upload a CSV or Excel (.xlsx/.xls) file. Rows are validated before importing."
        templatePath="/category-masters/template"
        templateFilenameBase="category-master-template"
        importPath="/category-masters/import"
        columnsHint={["name*", "description", "status"]}
        testIdPrefix="cat-import"
        onDone={() => {
          qc.invalidateQueries({ queryKey: ["category-masters"] });
          qc.invalidateQueries({ queryKey: ["category-masters-active"] });
        }}
      />
    </div>
  );
}

function CategoryFormDialog({ open, onOpenChange, initial, onSaved }) {
  const isEdit = Boolean(initial);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (open) {
      setName(initial?.name || "");
      setDescription(initial?.description || "");
    }
  }, [open, initial]);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!name.trim()) return toast.error("Category name is required");

    setLoading(true);
    try {
      if (isEdit) {
        await client.patch(`/category-masters/${initial.id}`, {
          name: name.trim(),
          description: description.trim() || null,
        });
        toast.success("Category updated successfully");
      } else {
        await client.post("/category-masters", {
          name: name.trim(),
          description: description.trim() || null,
        });
        toast.success("Category created successfully");
      }
      setName("");
      setDescription("");
      onOpenChange(false);
      onSaved();
    } catch (err) {
      toast.error(apiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md bg-white">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Layers className="w-5 h-5 text-[#08205c]" />
            {isEdit ? "Edit Category" : "Add New Category"}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label className="text-xs font-semibold mb-1.5 block">Category Name*</Label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Beverages, Pharmaceuticals, Raw Material"
              required
              className="h-10 text-xs"
              data-testid="cat-form-name"
            />
          </div>
          <div>
            <Label className="text-xs font-semibold mb-1.5 block">Description (Optional)</Label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Brief description of items under this category..."
              rows={3}
              className="text-xs"
              data-testid="cat-form-desc"
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading} className="gap-1.5 bg-[#1d4ed8] hover:bg-[#1e40af] text-white" data-testid="cat-form-submit">
              {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {isEdit ? "Save Changes" : "Save Category"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
