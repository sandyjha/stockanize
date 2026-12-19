import React, { useState, useEffect, useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Loader2,
  Save,
  KeyRound,
  Building2,
  Upload,
  Trash2,
  MapPin,
  FileCheck2,
  Image as ImageIcon,
  ShieldCheck,
  AlertTriangle,
} from 'lucide-react';
import { toast } from 'sonner';
import client, { apiErrorMessage, auth as authStore } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import PageHeader from '@/components/PageHeader';
import { CardSkeleton } from '@/components/Skeletons';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useNavigate } from 'react-router-dom';
import { formatDate } from '@/lib/format';

function extractWarehouseAndProfile(raw) {
  if (!raw || typeof raw !== 'object') return { w: {}, p: {} };

  const root =
    raw.warehouse ||
    raw.data?.warehouse ||
    raw.data?.data ||
    raw.data ||
    raw;

  const profile =
    root.profile ||
    root.warehouseProfile ||
    root.warehouse_profile ||
    raw.warehouseProfile ||
    raw.warehouse_profile ||
    {};

  return { w: root, p: profile };
}

function normalizeWarehouse(raw) {
  const { w, p } = extractWarehouseAndProfile(raw);
  return {
    id: w.id || p.warehouseId || p.warehouse_id || '',
    name: w.name || w.businessName || '',
    companyName: p.companyName || p.company_name || w.companyName || '',
    logoUrl: w.logoUrl || w.logo_url || w.logo || p.logoUrl || p.logo_url || '',
    address:
      w.address ||
      p.billingAddress ||
      p.billing_address ||
      w.billingAddress ||
      '',
    city: p.city || w.city || '',
    state: p.state || w.state || '',
    pincode: p.pincode || w.pincode || p.postalCode || '',
    gstNumber: p.gstNumber || p.gst_number || w.gstNumber || w.gst_number || w.gstin || '',
    panNumber: p.panNumber || p.pan_number || w.panNumber || w.pan_number || w.pan || '',
    freeTrialEnabled: Boolean(w.freeTrialEnabled),
    trialStartDate: w.trialStartDate || null,
    trialEndDate: w.trialEndDate || null,
    membershipStartDate: w.membershipStartDate || null,
    membershipEndDate: w.membershipEndDate || null,
    subscription: w?.subscription || raw?.subscription || null,
  };
}

function hasAnyBizValue(biz) {
  if (!biz) return false;
  return Boolean(
    biz.name ||
      biz.companyName ||
      biz.logoUrl ||
      biz.address ||
      biz.city ||
      biz.state ||
      biz.pincode ||
      biz.gstNumber ||
      biz.panNumber
  );
}

export default function ProfilePage() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { user: authUser, logout } = useAuth();
  const fileInputRef = useRef(null);
  const sessionUserId = authUser?.id || 'anon';

  const q = useQuery({
    queryKey: ['me', sessionUserId],
    queryFn: () => client.get('/auth/me').then((r) => r.data.data || r.data),
    staleTime: 0,
  });

  const [form, setForm] = useState({ fullName: '', mobile: '' });
  const [saving, setSaving] = useState(false);

  const storedUser = authUser || authStore.getUser() || {};
  const role = String(q.data?.role || storedUser?.role || '').toUpperCase();
  const isWarehouseAdmin = role === 'WAREHOUSE_ADMIN';
  const warehouseId = isWarehouseAdmin
    ? q.data?.warehouseId ||
      q.data?.warehouse_id ||
      q.data?.warehouse?.id ||
      storedUser?.warehouseId ||
      storedUser?.warehouse_id ||
      ''
    : '';

  const hasWarehouseContext = isWarehouseAdmin;
  const canEditBusiness = isWarehouseAdmin;

  const warehouseQ = useQuery({
    queryKey: ['warehouse-profile-me', sessionUserId, warehouseId],
    queryFn: async () => {
      const candidates = [
        '/warehouses/me',
        '/warehouse/me',
        '/warehouse/profile',
        warehouseId ? `/warehouses/${warehouseId}` : null,
      ].filter(Boolean);

      for (const url of candidates) {
        try {
          const res = await client.get(url);
          const norm = normalizeWarehouse(res.data);
          if (hasAnyBizValue(norm) || norm.id) return norm;
        } catch {
          // try next endpoint
        }
      }
      return normalizeWarehouse({});
    },
    enabled: q.isSuccess && isWarehouseAdmin,
    staleTime: 0,
  });

  const [bizForm, setBizForm] = useState({
    id: '',
    name: '',
    companyName: '',
    logoUrl: '',
    address: '',
    city: '',
    state: '',
    pincode: '',
    gstNumber: '',
    panNumber: '',
  });
  const [logoFile, setLogoFile] = useState(null);
  const [logoPreview, setLogoPreview] = useState('');
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [savingBiz, setSavingBiz] = useState(false);

  useEffect(() => {
    if (q.data) {
      setForm({ fullName: q.data.fullName || '', mobile: q.data.mobile || '' });
    }
  }, [q.data]);

  useEffect(() => {
    if (!isWarehouseAdmin) {
      setBizForm({
        id: '',
        name: '',
        companyName: '',
        logoUrl: '',
        address: '',
        city: '',
        state: '',
        pincode: '',
        gstNumber: '',
        panNumber: '',
      });
      setLogoPreview('');
      setLogoFile(null);
      return;
    }

    const authBiz = normalizeWarehouse(q.data);
    const cachedBiz = normalizeWarehouse(storedUser);
    const whBiz = warehouseQ.data || {};

    const merged = {
      id: whBiz.id || authBiz.id || cachedBiz.id || warehouseId || '',
      name: whBiz.name || authBiz.name || cachedBiz.name || '',
      companyName: whBiz.companyName || authBiz.companyName || cachedBiz.companyName || '',
      logoUrl: whBiz.logoUrl || authBiz.logoUrl || cachedBiz.logoUrl || '',
      address: whBiz.address || authBiz.address || cachedBiz.address || '',
      city: whBiz.city || authBiz.city || cachedBiz.city || '',
      state: whBiz.state || authBiz.state || cachedBiz.state || '',
      pincode: whBiz.pincode || authBiz.pincode || cachedBiz.pincode || '',
      gstNumber: whBiz.gstNumber || authBiz.gstNumber || cachedBiz.gstNumber || '',
      panNumber: whBiz.panNumber || authBiz.panNumber || cachedBiz.panNumber || '',
    };

    setBizForm(merged);
    setLogoPreview(merged.logoUrl || '');
    setLogoFile(null);
  }, [isWarehouseAdmin, q.data, warehouseQ.data, warehouseId, sessionUserId]);

  async function saveProfile(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await client.patch('/auth/me', form);
      const u = authStore.getUser();
      authStore.set({ user: { ...u, fullName: res.data.data.fullName } });
      toast.success('Profile updated');
      qc.invalidateQueries({ queryKey: ['me'] });
    } catch (err) {
      toast.error(apiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  function handleLogoChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast.error('Please select an image file (PNG, JPG, WEBP, SVG)');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error('Logo must be 2 MB or smaller');
      return;
    }

    setLogoFile(file);
    const reader = new FileReader();
    reader.onload = () => setLogoPreview(String(reader.result || ''));
    reader.readAsDataURL(file);
  }

  function handleRemoveLogo() {
    setLogoFile(null);
    setLogoPreview('');
    setBizForm((prev) => ({ ...prev, logoUrl: '' }));
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  async function resolveLogoUrl() {
    if (!logoFile) return bizForm.logoUrl || null;

    setUploadingLogo(true);
    try {
      const fd = new FormData();
      fd.append('logo', logoFile);
      fd.append('file', logoFile);
      const uploadEndpoints = [
        '/warehouses/me/logo',
        '/warehouse/me/logo',
        bizForm.id ? `/warehouses/${bizForm.id}/logo` : null,
      ].filter(Boolean);

      for (const ep of uploadEndpoints) {
        try {
          const res = await client.post(ep, fd, {
            headers: { 'Content-Type': 'multipart/form-data' },
          });
          const url =
            res.data?.data?.logoUrl ||
            res.data?.data?.logo_url ||
            res.data?.data?.url ||
            res.data?.logoUrl ||
            res.data?.url;
          if (url) return url;
        } catch {
          // try next or fallback to base64
        }
      }
      return logoPreview || null;
    } finally {
      setUploadingLogo(false);
    }
  }

  async function saveBusinessDetails(e) {
    e.preventDefault();
    if (!canEditBusiness) return;

    setSavingBiz(true);
    try {
      const finalLogo = await resolveLogoUrl();
      const gst = bizForm.gstNumber.trim().toUpperCase() || null;
      const pan = bizForm.panNumber.trim().toUpperCase() || null;
      const addr = bizForm.address.trim() || null;
      const city = bizForm.city.trim() || null;
      const state = bizForm.state.trim() || null;
      const pincode = bizForm.pincode.trim() || null;
      const companyName = bizForm.companyName.trim() || null;

      const payload = {
        name: bizForm.name.trim() || undefined,
        companyName,
        logoUrl: finalLogo,
        logo_url: finalLogo,
        address: addr,
        billingAddress: addr,
        city,
        state,
        pincode,
        gstNumber: gst,
        panNumber: pan,
        profile: {
          companyName,
          billingAddress: addr,
          city,
          state,
          pincode,
          gstNumber: gst,
          panNumber: pan,
        },
      };

      const saveTargets = [
        '/warehouses/me',
        '/warehouse/me',
        '/warehouse/profile',
        bizForm.id ? `/warehouses/${bizForm.id}` : null,
      ].filter(Boolean);

      let saved = false;
      let lastErr = null;
      for (const target of saveTargets) {
        try {
          await client.patch(target, payload);
          saved = true;
          break;
        } catch (err) {
          lastErr = err;
          if (err.response?.status === 405) {
            try {
              await client.put(target, payload);
              saved = true;
              break;
            } catch (putErr) {
              lastErr = putErr;
            }
          }
          if (![404, 405].includes(err.response?.status)) {
            throw err;
          }
        }
      }

      if (!saved && lastErr) throw lastErr;

      setLogoFile(null);
      toast.success('Business logo, address, and tax details updated');
      qc.invalidateQueries({ queryKey: ['warehouse-profile-me'] });
      qc.invalidateQueries({ queryKey: ['me'] });
      qc.invalidateQueries({ queryKey: ['report-warehouse'] });
    } catch (err) {
      toast.error(apiErrorMessage(err));
    } finally {
      setSavingBiz(false);
    }
  }

  const [cp, setCp] = useState({ current: '', next: '', confirm: '' });
  const [changing, setChanging] = useState(false);

  async function changePassword(e) {
    e.preventDefault();
    if (cp.next !== cp.confirm) return toast.error('Passwords do not match');
    setChanging(true);
    try {
      await client.post('/auth/change-password', {
        currentPassword: cp.current,
        newPassword: cp.next,
      });
      toast.success('Password changed. Please sign in again.');
      const targetLogin = role === 'SUPER_ADMIN' ? '/admin/login' : '/warehouse/login';
      logout();
      navigate(targetLogin, { replace: true });
    } catch (err) {
      toast.error(apiErrorMessage(err));
    } finally {
      setChanging(false);
    }
  }

  const fullAddress =
    [bizForm.address, bizForm.city, bizForm.state, bizForm.pincode].filter(Boolean).join(', ') || '—';
  const showBusinessSection = isWarehouseAdmin;
  const isBizBusy = savingBiz || uploadingLogo;
  const subscription = warehouseQ.data?.subscription || null;
  const planStart =
    subscription?.planType === 'MEMBERSHIP'
      ? warehouseQ.data?.membershipStartDate
      : subscription?.planType === 'TRIAL'
      ? warehouseQ.data?.trialStartDate
      : null;
  const planEnd =
    subscription?.expiresAt ||
    (subscription?.planType === 'MEMBERSHIP'
      ? warehouseQ.data?.membershipEndDate
      : subscription?.planType === 'TRIAL'
      ? warehouseQ.data?.trialEndDate
      : null);

  return (
    <div data-testid="profile-page" className="space-y-6 pb-10">
      <PageHeader
        title="Profile & security"
        description={
          isWarehouseAdmin
            ? 'Update your name, contact, password, and warehouse business details.'
            : 'Update your name, contact, and account security settings.'
        }
      />

      {q.isLoading ? (
        <CardSkeleton height={200} />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            {/* Personal Details */}
            <form
              onSubmit={saveProfile}
              className="bg-white border border-blue-100 rounded-lg p-6 shadow-sm"
              data-testid="profile-form"
            >
              <div className="text-xs uppercase tracking-widest text-blue-700/80 font-mono mb-4">
                Personal details
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label className="text-xs">Full name</Label>
                  <Input
                    value={form.fullName}
                    onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                    className="h-10"
                    data-testid="profile-fullname"
                  />
                </div>
                <div>
                  <Label className="text-xs">Mobile</Label>
                  <Input
                    value={form.mobile}
                    onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                    className="h-10 font-mono"
                    data-testid="profile-mobile"
                  />
                </div>
                <div className="md:col-span-2">
                  <Label className="text-xs">Email</Label>
                  <Input value={q.data?.email || ''} disabled className="h-10 font-mono bg-blue-50/40" />
                  <div className="text-[11px] text-slate-500 mt-1">
                    Email cannot be changed. Contact platform admin if needed.
                  </div>
                </div>
              </div>
              <div className="mt-5 flex justify-end">
                <Button
                  type="submit"
                  disabled={saving}
                  className="bg-[#1d4ed8] hover:bg-[#1e40af] text-white"
                  data-testid="profile-save-button"
                >
                  {saving ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <Save className="w-4 h-4 mr-2" /> Save changes
                    </>
                  )}
                </Button>
              </div>
            </form>

            {/* Business Profile, Logo & Tax Details */}
            {showBusinessSection && (
              <form
                onSubmit={saveBusinessDetails}
                className="bg-white border border-blue-100 rounded-lg p-6 space-y-5 shadow-sm"
                data-testid="warehouse-business-form"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-[#1d4ed8]" />
                    <span className="text-xs uppercase tracking-widest text-blue-700/80 font-mono">
                      Business profile, logo & tax details
                    </span>
                  </div>
                  {!canEditBusiness && (
                    <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-blue-50 text-[#1d4ed8] border border-blue-100">
                      Read only
                    </span>
                  )}
                </div>

                {warehouseQ.isLoading ? (
                  <div className="py-6 text-xs text-slate-500 flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-[#1d4ed8]" />
                    <span>Loading business profile...</span>
                  </div>
                ) : (
                  <>
                    {/* Logo Upload */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-blue-50">
                      <div className="flex items-center gap-4">
                        <div className="w-16 h-16 rounded-lg border border-blue-100 bg-blue-50/40 flex items-center justify-center overflow-hidden shrink-0">
                          {logoPreview ? (
                            <img
                              src={logoPreview}
                              alt="Business logo"
                              className="w-full h-full object-contain p-1"
                            />
                          ) : (
                            <ImageIcon className="w-5 h-5 text-blue-400" />
                          )}
                        </div>
                        <div>
                          <div className="text-xs font-semibold text-[#08205c]">Business logo</div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            PNG, JPG, WEBP, or SVG up to 2 MB.
                          </div>
                          {logoFile && (
                            <div className="text-[11px] font-mono text-emerald-700 mt-0.5">
                              {logoFile.name}
                            </div>
                          )}
                        </div>
                      </div>

                      {canEditBusiness && (
                        <div className="flex items-center gap-2">
                          <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/png,image/jpeg,image/webp,image/svg+xml"
                            onChange={handleLogoChange}
                            className="hidden"
                          />
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => fileInputRef.current?.click()}
                            className="h-8 px-3 text-xs gap-1.5"
                          >
                            <Upload className="w-3.5 h-3.5" />
                            <span>{logoPreview ? 'Replace logo' : 'Upload logo'}</span>
                          </Button>
                          {logoPreview && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={handleRemoveLogo}
                              className="h-8 px-2.5 text-xs text-rose-600 border-rose-200 hover:bg-rose-50"
                              title="Remove logo"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </Button>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Displayed Summary */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 rounded-lg bg-blue-50/40 border border-blue-100 p-3 text-xs">
                      <div className="flex items-start gap-2">
                        <MapPin className="w-4 h-4 text-[#1d4ed8] shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <div className="text-[10px] font-mono uppercase text-blue-700/70">Address</div>
                          <div className="font-medium text-slate-800 break-words mt-0.5">{fullAddress}</div>
                        </div>
                      </div>
                      <div className="flex items-start gap-2">
                        <FileCheck2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        <div>
                          <div className="text-[10px] font-mono uppercase text-blue-700/70">GSTIN</div>
                          <div className="font-mono font-bold text-[#08205c] mt-0.5">
                            {bizForm.gstNumber || '—'}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-start gap-2">
                        <FileCheck2 className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                        <div>
                          <div className="text-[10px] font-mono uppercase text-blue-700/70">PAN</div>
                          <div className="font-mono font-bold text-[#08205c] mt-0.5">
                            {bizForm.panNumber || '—'}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Editable Inputs */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <Label className="text-xs">Warehouse name</Label>
                        <Input
                          value={bizForm.name}
                          disabled={!canEditBusiness}
                          onChange={(e) => setBizForm({ ...bizForm, name: e.target.value })}
                          className="h-10"
                        />
                      </div>

                      <div>
                        <Label className="text-xs">Company / legal business name</Label>
                        <Input
                          value={bizForm.companyName}
                          disabled={!canEditBusiness}
                          onChange={(e) => setBizForm({ ...bizForm, companyName: e.target.value })}
                          placeholder="Registered legal entity name"
                          className="h-10"
                        />
                      </div>

                      <div>
                        <Label className="text-xs">GST number (GSTIN)</Label>
                        <Input
                          value={bizForm.gstNumber}
                          maxLength={15}
                          disabled={!canEditBusiness}
                          onChange={(e) =>
                            setBizForm({ ...bizForm, gstNumber: e.target.value.toUpperCase() })
                          }
                          placeholder="27AAACW1234F1Z5"
                          className="h-10 font-mono uppercase"
                        />
                      </div>

                      <div>
                        <Label className="text-xs">PAN number</Label>
                        <Input
                          value={bizForm.panNumber}
                          maxLength={10}
                          disabled={!canEditBusiness}
                          onChange={(e) =>
                            setBizForm({ ...bizForm, panNumber: e.target.value.toUpperCase() })
                          }
                          placeholder="AAACW1234F"
                          className="h-10 font-mono uppercase"
                        />
                      </div>

                      <div className="md:col-span-2">
                        <Label className="text-xs">Business / billing address</Label>
                        <Input
                          value={bizForm.address}
                          disabled={!canEditBusiness}
                          onChange={(e) => setBizForm({ ...bizForm, address: e.target.value })}
                          placeholder="Plot / street / locality"
                          className="h-10"
                        />
                      </div>

                      <div>
                        <Label className="text-xs">City</Label>
                        <Input
                          value={bizForm.city}
                          disabled={!canEditBusiness}
                          onChange={(e) => setBizForm({ ...bizForm, city: e.target.value })}
                          className="h-10"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <Label className="text-xs">State</Label>
                          <Input
                            value={bizForm.state}
                            disabled={!canEditBusiness}
                            onChange={(e) => setBizForm({ ...bizForm, state: e.target.value })}
                            className="h-10"
                          />
                        </div>
                        <div>
                          <Label className="text-xs">PIN code</Label>
                          <Input
                            value={bizForm.pincode}
                            maxLength={10}
                            disabled={!canEditBusiness}
                            onChange={(e) => setBizForm({ ...bizForm, pincode: e.target.value })}
                            className="h-10 font-mono"
                          />
                        </div>
                      </div>
                    </div>

                    {canEditBusiness && (
                      <div className="pt-2 flex justify-end">
                        <Button
                          type="submit"
                          disabled={isBizBusy}
                          className="bg-[#1d4ed8] hover:bg-[#1e40af] text-white"
                          data-testid="business-save-button"
                        >
                          {isBizBusy ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <>
                              <Save className="w-4 h-4 mr-2" /> Save business details
                            </>
                          )}
                        </Button>
                      </div>
                    )}
                  </>
                )}
              </form>
            )}

            {/* Change Password */}
            <form
              onSubmit={changePassword}
              className="bg-white border border-blue-100 rounded-lg p-6 shadow-sm"
              data-testid="change-password-form"
            >
              <div className="text-xs uppercase tracking-widest text-blue-700/80 font-mono mb-4">
                Change password
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <Label className="text-xs">Current password</Label>
                  <Input
                    type="password"
                    value={cp.current}
                    onChange={(e) => setCp({ ...cp, current: e.target.value })}
                    className="h-10"
                    data-testid="cp-current"
                    required
                  />
                </div>
                <div>
                  <Label className="text-xs">New password</Label>
                  <Input
                    type="password"
                    value={cp.next}
                    onChange={(e) => setCp({ ...cp, next: e.target.value })}
                    className="h-10"
                    data-testid="cp-next"
                    required
                    minLength={8}
                  />
                </div>
                <div>
                  <Label className="text-xs">Confirm new</Label>
                  <Input
                    type="password"
                    value={cp.confirm}
                    onChange={(e) => setCp({ ...cp, confirm: e.target.value })}
                    className="h-10"
                    data-testid="cp-confirm"
                    required
                    minLength={8}
                  />
                </div>
              </div>
              <div className="text-xs text-slate-500 mt-3">
                Must have upper, lower, and a digit. Min 8 chars. All sessions will be revoked.
              </div>
              <div className="mt-5 flex justify-end">
                <Button
                  type="submit"
                  disabled={changing}
                  className="bg-[#1d4ed8] hover:bg-[#1e40af] text-white"
                  data-testid="cp-submit"
                >
                  {changing ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <KeyRound className="w-4 h-4 mr-2" /> Change password
                    </>
                  )}
                </Button>
              </div>
            </form>
          </div>

          {/* Right Account & Business Card */}
          <div className="space-y-6 h-fit">
            <div className="bg-white border border-blue-100 rounded-lg p-6 shadow-sm">
              <div className="text-xs uppercase tracking-widest text-blue-700/80 font-mono mb-3">
                Account
              </div>
              <div className="space-y-3 text-sm">
                <div>
                  <div className="text-[10px] uppercase tracking-widest text-slate-500 font-mono">
                    Role
                  </div>
                  <div className="font-mono text-[#08205c]">{q.data?.role}</div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-widest text-slate-500 font-mono">
                    Last login
                  </div>
                  <div className="font-mono text-xs text-slate-700">
                    {q.data?.lastLoginAt ? formatDate(q.data.lastLoginAt) : '—'}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-widest text-slate-500 font-mono">
                    Created
                  </div>
                  <div className="font-mono text-xs text-slate-700">{formatDate(q.data?.createdAt)}</div>
                </div>
              </div>
            </div>

            {showBusinessSection && (
              <div className="bg-white border border-blue-100 rounded-lg p-6 shadow-sm">
                <div className="text-xs uppercase tracking-widest text-blue-700/80 font-mono mb-3">
                  Warehouse business
                </div>
                <div className="flex items-center gap-3 pb-3 mb-3 border-b border-blue-50">
                  {logoPreview ? (
                    <img
                      src={logoPreview}
                      alt="Warehouse logo"
                      className="w-11 h-11 rounded border border-blue-100 object-contain p-1 bg-blue-50/40 shrink-0"
                    />
                  ) : (
                    <div className="w-11 h-11 rounded border border-blue-100 bg-blue-50/40 flex items-center justify-center shrink-0">
                      <Building2 className="w-4 h-4 text-blue-400" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#08205c] truncate">
                      {bizForm.companyName || bizForm.name || 'Warehouse'}
                    </div>
                    {bizForm.companyName && bizForm.name && bizForm.companyName !== bizForm.name && (
                      <div className="text-[11px] font-medium text-slate-600 truncate">
                        {bizForm.name}
                      </div>
                    )}
                    <div className="text-[11px] text-slate-500 break-words">{fullAddress}</div>
                  </div>
                </div>
                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">GSTIN</span>
                    <span className="font-mono font-semibold text-[#08205c]">
                      {bizForm.gstNumber || '—'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">PAN</span>
                    <span className="font-mono font-semibold text-[#08205c]">
                      {bizForm.panNumber || '—'}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {role === 'WAREHOUSE_ADMIN' && (
              <div
                className="bg-white border border-blue-100 rounded-lg p-6 shadow-sm"
                data-testid="profile-current-plan-card"
              >
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className="text-xs uppercase tracking-widest text-blue-700/80 font-mono">
                    Current plan
                  </div>
                  {subscription && (
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                        !subscription.allowed
                          ? 'bg-rose-50 text-rose-700 border-rose-200'
                          : subscription.showExpiryAlert
                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                          : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      }`}
                    >
                      {!subscription.allowed
                        ? 'Expired'
                        : subscription.showExpiryAlert
                        ? 'Expiring soon'
                        : 'Active'}
                    </span>
                  )}
                </div>

                {warehouseQ.isLoading ? (
                  <div className="text-xs text-slate-400">Loading plan details…</div>
                ) : (
                  <div className="space-y-2.5 text-xs">
                    <div className="flex items-center gap-2 text-sm font-semibold text-[#08205c]">
                      <ShieldCheck className="w-4 h-4 text-[#1d4ed8] shrink-0" />
                      <span>
                        {subscription?.planType === 'TRIAL'
                          ? 'Free Trial'
                          : subscription?.planType === 'MEMBERSHIP'
                          ? 'Paid Membership'
                          : 'No Active Plan'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-500">Start date</span>
                      <span className="font-mono text-[#08205c]">
                        {planStart ? formatDate(planStart) : '—'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-500">Expiry date</span>
                      <span className="font-mono text-[#08205c]">
                        {planEnd ? formatDate(planEnd) : 'No expiry'}
                      </span>
                    </div>
                    {subscription?.daysRemaining !== null && subscription?.daysRemaining !== undefined && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500">Remaining</span>
                        <span className="font-mono font-semibold text-[#08205c]">
                          {subscription.daysRemaining < 0
                            ? 'Expired'
                            : subscription.daysRemaining === 0
                            ? 'Expires today'
                            : `${subscription.daysRemaining} day${subscription.daysRemaining === 1 ? '' : 's'}`}
                        </span>
                      </div>
                    )}

                    {subscription?.showExpiryAlert && (
                      <div className="mt-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-900 flex items-start gap-2">
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                        <span>{subscription.alertMessage}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}