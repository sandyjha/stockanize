import React, { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Plus, Loader2, Boxes, Users } from 'lucide-react';
import client, { apiErrorMessage } from '@/lib/api';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export default function AddStockDialog({
  open,
  onClose,
  customer = null,
  defaultCustomerId = '',
  onSaved,
}) {
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [productMasterId, setProductMasterId] = useState('');
  const [productName, setProductName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [batchNumber, setBatchNumber] = useState('');
  const [cartonQuantity, setCartonQuantity] = useState('');
  const [unit, setUnit] = useState('Cartons');
  const [inDate, setInDate] = useState('');
  const [loading, setLoading] = useState(false);

  const isFixedCustomer = Boolean(customer?.id);

  const customersQ = useQuery({
    queryKey: ['customers-lite'],
    queryFn: () => client.get('/customers', { params: { limit: 100 } }).then((r) => r.data.data || []),
    enabled: open && !isFixedCustomer,
    staleTime: 60_000,
  });

  const productsQ = useQuery({
    queryKey: ['products-lite-active'],
    queryFn: () => client.get('/products', { params: { limit: 200, status: 'ACTIVE' } }).then((r) => r.data.data || []),
    enabled: open,
    staleTime: 60_000,
  });

  const customers = customersQ.data || [];
  const products = productsQ.data || [];

  useEffect(() => {
    if (open) {
      setSelectedCustomerId(customer?.id || defaultCustomerId || '');
      setProductMasterId('');
      setProductName('');
      setCompanyName('');
      setBatchNumber('');
      setCartonQuantity('');
      setUnit('Cartons');
      setInDate('');
    }
  }, [open, customer?.id, defaultCustomerId]);

  const effectiveCustomer = isFixedCustomer
    ? customer
    : customers.find((c) => c.id === selectedCustomerId) || null;
  const effectiveCustomerId = effectiveCustomer?.id || '';

  const selectedProduct = products.find((p) => p.id === productMasterId);
  const productHasCompany = Boolean(selectedProduct?.companyName?.trim());

  function onProductSelect(id) {
    const p = products.find((x) => x.id === id);
    setProductMasterId(id);
    setProductName(p?.name || '');
    setCompanyName(p?.companyName || '');
  }

  async function submit(e) {
    e.preventDefault();
    if (!effectiveCustomerId) {
      toast.error('Please select a customer');
      return;
    }
    if (!productName.trim()) {
      toast.error('Please select a product');
      return;
    }
    if (!companyName.trim()) {
      toast.error('Company / brand name is required');
      return;
    }
    setLoading(true);
    try {
      await client.post('/inventory', {
        productName: productName.trim(),
        companyName: companyName.trim(),
        batchNumber: batchNumber.trim(),
        unit,
        cartonQuantity: parseInt(cartonQuantity, 10),
        inDate: inDate ? new Date(inDate).toISOString() : undefined,
        customerId: effectiveCustomerId,
      });
      onSaved();
    } catch (err) {
      toast.error(apiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent
        className="max-w-xl p-0 overflow-hidden border-blue-200 shadow-2xl rounded-2xl bg-white"
        data-testid="add-stock-dialog"
      >
        <div className="bg-gradient-to-br from-[#08205c] to-[#1d4ed8] text-white p-6 pb-5">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-white/15 flex items-center justify-center border border-white/20 backdrop-blur-md">
                <Boxes className="w-5 h-5 text-white" />
              </div>
              <div>
                <DialogTitle className="text-xl font-semibold tracking-tight text-white">
                  Add Inbound Stock
                </DialogTitle>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-xs text-blue-100">Customer:</span>
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-white/15 text-white border border-white/20">
                    {effectiveCustomer?.businessName || (isFixedCustomer ? 'Unknown' : 'Select customer below')}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <form onSubmit={submit} className="p-6 space-y-5 bg-white max-h-[75vh] overflow-y-auto">
          {!isFixedCustomer && (
            <div className="rounded-xl border border-blue-100 bg-blue-50/40 p-4 space-y-2">
              <Label className="text-xs font-semibold uppercase tracking-wider text-[#08205c] flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-[#1d4ed8]" />
                Customer *
              </Label>
              <Select value={selectedCustomerId || undefined} onValueChange={setSelectedCustomerId}>
                <SelectTrigger
                  className="bg-white border-blue-200 hover:border-blue-300 shadow-sm transition-colors text-sm"
                  data-testid="inv-add-stock-customer-select"
                >
                  <SelectValue
                    placeholder={
                      customersQ.isLoading
                        ? 'Loading customers…'
                        : customers.length === 0
                        ? 'No customers found'
                        : 'Select a customer…'
                    }
                  />
                </SelectTrigger>
                <SelectContent className="max-h-72 bg-white">
                  {customers.map((c) => (
                    <SelectItem key={c.id} value={c.id} data-testid={`inv-add-stock-cust-${c.id}`}>
                      <div className="flex items-center justify-between gap-3">
                        <span className="font-medium text-slate-900">{c.businessName}</span>
                        {c.status === 'DISABLED' && (
                          <span className="text-[11px] text-slate-400">(Disabled)</span>
                        )}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="rounded-xl border border-blue-100 bg-blue-50/40 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-semibold uppercase tracking-wider text-[#08205c]">Product Master</Label>
              {selectedProduct?.sku && (
                <span className="text-[11px] font-mono bg-blue-100 text-[#1d4ed8] px-2 py-0.5 rounded">
                  SKU: {selectedProduct.sku}
                </span>
              )}
            </div>

            <div>
              <Select value={productMasterId || undefined} onValueChange={onProductSelect}>
                <SelectTrigger
                  className="bg-white border-blue-200 hover:border-blue-300 shadow-sm transition-colors text-sm"
                  data-testid="cust-add-stock-product-select"
                >
                  <SelectValue
                    placeholder={
                      productsQ.isLoading
                        ? 'Loading master catalog…'
                        : products.length === 0
                        ? 'No products in master catalog'
                        : 'Search or choose a product…'
                    }
                  />
                </SelectTrigger>
                <SelectContent className="max-h-72 bg-white">
                  {products.map((p) => (
                    <SelectItem key={p.id} value={p.id} data-testid={`cust-add-stock-opt-${p.id}`}>
                      <div className="flex items-center justify-between gap-4">
                        <span className="font-medium text-slate-900">{p.name}</span>
                        {p.companyName && <span className="text-xs text-slate-500 font-normal">({p.companyName})</span>}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="text-xs font-medium text-slate-600">Company / Brand Name</Label>
              {productMasterId && !productHasCompany ? (
                <Input
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="Enter company / brand name"
                  required
                  className="mt-1 bg-white border-blue-200 text-sm shadow-sm"
                  data-testid="cust-add-stock-company"
                />
              ) : (
                <div className="mt-1 flex items-center justify-between px-3 py-2 rounded-lg bg-blue-50/70 border border-blue-100 text-sm font-medium text-[#08205c] select-none">
                  <span>{companyName || 'Select a product above'}</span>
                  <span className="text-[11px] uppercase tracking-wider font-semibold text-blue-500">Auto-filled</span>
                </div>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-blue-100 bg-blue-50/40 p-4 space-y-3">
            <Label className="text-xs font-semibold uppercase tracking-wider text-[#08205c]">Lot & Quantity Details</Label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label className="text-xs font-medium text-slate-700">Batch / Lot Number *</Label>
                <Input
                  value={batchNumber}
                  onChange={(e) => setBatchNumber(e.target.value)}
                  placeholder="e.g. BATCH-2026-A"
                  required
                  className="mt-1 font-mono text-sm bg-white border-blue-200 shadow-sm uppercase tracking-wide"
                  data-testid="cust-add-stock-batch"
                />
              </div>

              <div>
                <Label className="text-xs font-medium text-slate-700">Inward Date *</Label>
                <Input
                  type="date"
                  value={inDate}
                  onChange={(e) => setInDate(e.target.value)}
                  required
                  className="mt-1 bg-white border-blue-200 text-sm shadow-sm text-slate-700"
                  data-testid="cust-add-stock-indate"
                />
              </div>

              <div className="sm:col-span-2">
                <Label className="text-xs font-medium text-slate-700">Stock Quantity & Unit *</Label>
                <div className="mt-1 flex gap-2">
                  <div className="relative flex-1">
                    <Input
                      type="number"
                      min="1"
                      value={cartonQuantity}
                      onChange={(e) => setCartonQuantity(e.target.value)}
                      placeholder="Enter quantity"
                      required
                      className="font-mono text-base font-semibold bg-white border-blue-200 shadow-sm"
                      data-testid="cust-add-stock-qty"
                    />
                  </div>

                  <div className="w-40">
                    <Select value={unit} onValueChange={setUnit}>
                      <SelectTrigger className="bg-white border-blue-200 font-medium text-slate-800 shadow-sm" data-testid="cust-add-stock-unit">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="bg-white">
                        {['Cartons', 'Boxes', 'Pieces', 'Packets', 'Bags', 'Pallets', 'KG', 'LTR']
                          .concat(unit && !['Cartons', 'Boxes', 'Pieces', 'Packets', 'Bags', 'Pallets', 'KG', 'LTR'].includes(unit) ? [unit] : [])
                          .map((u) => (
                            <SelectItem key={u} value={u}>{u}</SelectItem>
                          ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-start gap-2.5 rounded-xl bg-amber-50 border border-amber-200/80 px-3.5 py-2.5 text-xs text-amber-900">
            <span className="mt-0.5 h-2 w-2 rounded-full bg-amber-500 shrink-0" />
            <p>
              This stock entry will be created as <strong>Pending Approval</strong> and sent to{' '}
              <strong>{effectiveCustomer?.businessName || 'the selected customer'}</strong>. Available quantity will go live once the client approves it.
            </p>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="border-blue-200 text-[#08205c] hover:bg-blue-50 px-4"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={loading || !effectiveCustomerId || !productName || !companyName.trim()}
              className="bg-[#1d4ed8] hover:bg-[#1e40af] text-white shadow-md font-medium px-5 transition-all"
              data-testid="cust-add-stock-submit"
            >
              {loading ? (
                <div className="flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Adding Stock…</span>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <Plus className="w-4 h-4" />
                  <span>Add Stock</span>
                </div>
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
