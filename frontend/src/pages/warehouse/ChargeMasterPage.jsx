import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Receipt,
  Plus,
  Pencil,
  Trash2,
  Loader2,
  Upload,
  Download,
  Power,
  Search,
} from "lucide-react";
import client, { apiErrorMessage, downloadAuthenticatedFile } from "../../lib/api";
import TablePagination from "../../components/TablePagination";
import StatusBadge from "../../components/StatusBadge";
import BulkImportDialog from "../../components/BulkImportDialog";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { Textarea } from "../../components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "../../components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../../components/ui/dropdown-menu";
import { toast } from "sonner";

export default function ChargeMasterPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(12);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCharge, setEditingCharge] = useState(null);
  const [importOpen, setImportOpen] = useState(false);

  const { data: charges = [], isLoading } = useQuery({
    queryKey: ["charge-masters"],
    queryFn: () => client.get("/charge-masters").then((r) => r.data?.data || []),
  });

  const filtered = charges.filter((c) => {
    if (statusFilter !== "ALL" && (c.status || "ACTIVE") !== statusFilter) return false;
    const term = search.toLowerCase();
    return (
      c.name.toLowerCase().includes(term) ||
      (c.description && c.description.toLowerCase().includes(term))
    );
  });

  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, pageCount);
  const pagedCharges = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const deleteMutation = useMutation({
    mutationFn: (id) => client.delete(`/charge-masters/${id}`),
    onSuccess: () => {
      toast.success("Charge template deleted");
      queryClient.invalidateQueries({ queryKey: ["charge-masters"] });
    },
    onError: (err) => toast.error(apiErrorMessage(err, "Failed to delete")),
  });

  const toggleStatusMutation = useMutation({
    mutationFn: (c) => {
      const action = (c.status || "ACTIVE") === "ACTIVE" ? "disable" : "enable";
      return client.post(`/charge-masters/${c.id}/${action}`);
    },
    onSuccess: (_, c) => {
      toast.success(`Charge preset ${(c.status || "ACTIVE") === "ACTIVE" ? "disabled" : "enabled"}`);
      queryClient.invalidateQueries({ queryKey: ["charge-masters"] });
    },
    onError: (err) => toast.error(apiErrorMessage(err, "Failed to update status")),
  });

  const exportCharges = async (format) => {
    try {
      await downloadAuthenticatedFile(
        "/charge-masters/export",
        { format, status: statusFilter !== "ALL" ? statusFilter : undefined },
        `charge-master.${format}`
      );
      toast.success(`Charge master exported (${format.toUpperCase()})`);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleOpenAdd = () => {
    setEditingCharge(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (charge) => {
    setEditingCharge(charge);
    setModalOpen(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#08205c] flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-[#1d4ed8] text-white">
              <Receipt className="w-5 h-5" />
            </div>
            Additional Charge Master
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Configure preset invoice fees (e.g. Loading, Pallet Wrapping, Sorting) available during dispatch invoicing.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="h-9 text-xs" data-testid="charge-export-btn">
                <Download className="w-3.5 h-3.5 mr-1.5" /> Export
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44 bg-white">
              <DropdownMenuItem onClick={() => exportCharges("csv")} data-testid="charge-export-csv">
                Download CSV
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => exportCharges("xlsx")} data-testid="charge-export-xlsx">
                Download Excel (.xlsx)
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button
            variant="outline"
            onClick={() => setImportOpen(true)}
            className="h-9 text-xs"
            data-testid="charge-import-btn"
          >
            <Upload className="w-3.5 h-3.5 mr-1.5" /> Bulk Import
          </Button>
          <Button
            onClick={handleOpenAdd}
            className="bg-[#1d4ed8] hover:bg-[#1e40af] text-white text-xs h-9 px-4 rounded-lg shadow-sm flex items-center gap-1.5"
            data-testid="charge-create-btn"
          >
            <Plus className="w-4 h-4" /> Add Charge Preset
          </Button>
        </div>
      </div>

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
              placeholder="Search charge presets..."
              className="pl-9 text-xs h-9 bg-white"
            />
          </div>
          <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setPage(1); }}>
            <SelectTrigger className="w-36 h-9 text-xs bg-white" data-testid="charge-status-filter">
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
          Total: {filtered.length} presets
        </div>
      </div>

      {isLoading ? (
        <div className="p-8 text-center text-xs text-slate-400">Loading charge presets...</div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-blue-100 rounded-2xl p-12 text-center">
          <Receipt className="w-10 h-10 text-blue-200 mx-auto mb-3" />
          <h3 className="text-sm font-semibold text-[#08205c]">No charge presets found</h3>
          <p className="text-xs text-slate-500 mt-1 mb-4">
            {search || statusFilter !== "ALL"
              ? "Try refining your search or status filter."
              : "Add recurring fees that warehouse operators can check off during dispatch."}
          </p>
          {!search && statusFilter === "ALL" && (
            <Button onClick={handleOpenAdd} size="sm" variant="outline">
              Create First Preset
            </Button>
          )}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {pagedCharges.map((c) => (
              <div
                key={c.id}
                className="bg-white border border-blue-100 rounded-2xl p-5 shadow-sm hover:border-blue-300 transition flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1">
                      <h3 className="text-sm font-bold text-[#08205c]">{c.name}</h3>
                      <StatusBadge status={c.status || "ACTIVE"} />
                    </div>
                    <span className="font-mono text-sm font-semibold text-emerald-600 bg-emerald-50 border border-emerald-100 px-2.5 py-0.5 rounded-lg shrink-0">
                      ₹ {Number(c.defaultAmount).toFixed(2)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-2 line-clamp-2">
                    {c.description || "No description provided."}
                  </p>
                </div>

                <div className="pt-4 mt-4 border-t border-blue-50 flex flex-wrap items-center justify-end gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleOpenEdit(c)}
                    className="h-8 px-2.5 text-xs text-slate-600 hover:text-[#1d4ed8] border-blue-100"
                    data-testid={`charge-edit-${c.id}`}
                  >
                    <Pencil className="w-3.5 h-3.5 mr-1" /> Edit
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => toggleStatusMutation.mutate(c)}
                    disabled={toggleStatusMutation.isPending}
                    className="h-8 px-2.5 text-xs text-slate-600 hover:text-[#1d4ed8] border-blue-100"
                    data-testid={`charge-toggle-${c.id}`}
                  >
                    <Power className="w-3.5 h-3.5 mr-1" />
                    {(c.status || "ACTIVE") === "ACTIVE" ? "Disable" : "Enable"}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      if (window.confirm(`Delete preset "${c.name}"?`)) {
                        deleteMutation.mutate(c.id);
                      }
                    }}
                    className="h-8 px-2.5 text-xs text-rose-600 hover:text-rose-700 hover:bg-rose-50 border-blue-100"
                    data-testid={`charge-del-${c.id}`}
                  >
                    <Trash2 className="w-3.5 h-3.5 mr-1" /> Delete
                  </Button>
                </div>
              </div>
            ))}
          </div>
          <div className="bg-white border border-blue-100 rounded-xl overflow-hidden shadow-sm">
            <TablePagination
              page={safePage}
              pageCount={pageCount}
              total={filtered.length}
              pageSize={pageSize}
              shown={pagedCharges.length}
              onPage={setPage}
              onPageSize={(n) => {
                setPageSize(n);
                setPage(1);
              }}
              pageSizeOptions={[12, 24, 48, 96]}
              sizeLabel="Items per page"
              className="border-t-0"
              testId="charge-pagination"
            />
          </div>
        </>
      )}

      {/* Form Modal */}
      <ChargeMasterFormDialog
        open={modalOpen}
        onOpenChange={setModalOpen}
        initial={editingCharge}
      />

      <BulkImportDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        title="Bulk Import Charge Presets"
        description="Upload a CSV or Excel (.xlsx/.xls) file. Rows are validated before importing."
        templatePath="/charge-masters/template"
        templateFilenameBase="charge-master-template"
        importPath="/charge-masters/import"
        columnsHint={["name*", "defaultAmount", "description", "status"]}
        testIdPrefix="charge-import"
        onDone={() => queryClient.invalidateQueries({ queryKey: ["charge-masters"] })}
      />
    </div>
  );
}

function ChargeMasterFormDialog({ open, onOpenChange, initial }) {
  const isEdit = Boolean(initial);
  const queryClient = useQueryClient();
  const [form, setForm] = useState({ name: "", defaultAmount: "", description: "" });
  const [loading, setLoading] = useState(false);

  React.useEffect(() => {
    if (initial) {
      setForm({
        name: initial.name || "",
        defaultAmount: initial.defaultAmount ?? "",
        description: initial.description || "",
      });
    } else {
      setForm({ name: "", defaultAmount: "", description: "" });
    }
  }, [initial, open]);

  const submit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return toast.error("Charge name is required");
    setLoading(true);
    try {
      const payload = {
        name: form.name.trim(),
        defaultAmount: Number(form.defaultAmount) || 0,
        description: form.description?.trim() || null,
      };
      if (isEdit) {
        await client.patch(`/charge-masters/${initial.id}`, payload);
        toast.success("Charge preset updated");
      } else {
        await client.post("/charge-masters", payload);
        toast.success("Charge preset created");
      }
      queryClient.invalidateQueries({ queryKey: ["charge-masters"] });
      onOpenChange(false);
    } catch (err) {
      toast.error(apiErrorMessage(err, "Failed to save charge preset"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md bg-white p-0 rounded-2xl shadow-2xl border border-blue-100 overflow-hidden">
        <div className="px-6 pt-5 pb-4 border-b border-blue-50 bg-blue-50/50">
          <DialogTitle className="text-lg font-bold text-[#08205c]">
            {isEdit ? "Edit Charge Preset" : "New Additional Charge Preset"}
          </DialogTitle>
          <p className="text-xs text-slate-500 mt-0.5">
            Set the default rate and details for standard warehouse services.
          </p>
        </div>

        <form onSubmit={submit} className="p-6 space-y-4">
          <div>
            <Label className="text-xs font-semibold text-slate-700 block mb-1.5">
              Charge Name *
            </Label>
            <Input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. Loading / Unloading, Pallet Wrapping"
              className="h-10 text-xs rounded-lg"
              required
            />
          </div>

          <div>
            <Label className="text-xs font-semibold text-slate-700 block mb-1.5">
              Default Amount (₹)
            </Label>
            <Input
              type="number"
              step="0.01"
              min="0"
              value={form.defaultAmount}
              onChange={(e) => setForm({ ...form, defaultAmount: e.target.value })}
              placeholder="0.00"
              className="h-10 text-xs font-mono rounded-lg"
            />
          </div>

          <div>
            <Label className="text-xs font-semibold text-slate-700 block mb-1.5">
              Description / Notes
            </Label>
            <Textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Explanation of when this charge applies..."
              className="text-xs rounded-lg resize-none"
            />
          </div>

          <div className="pt-3 border-t border-blue-50 flex items-center justify-end gap-2.5">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="h-9 px-4 text-xs rounded-lg"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={loading || !form.name.trim()}
              className="h-9 px-5 text-xs bg-[#1d4ed8] hover:bg-[#1e40af] text-white rounded-lg"
            >
              {loading && <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />}
              {isEdit ? "Save Changes" : "Create Preset"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
