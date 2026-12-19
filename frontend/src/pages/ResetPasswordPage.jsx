import React, { useState, useMemo } from 'react';
import { useSearchParams, useLocation, Link } from 'react-router-dom';
import { toast } from 'sonner';
import { Loader2, ArrowLeft, Lock, CheckCircle2 } from 'lucide-react';
import client, { apiErrorMessage } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { StockanizeBrand } from '@/components/StockanizeLogo';

function detectPortal(portalParam, pathname, token) {
  if (portalParam === 'admin' || pathname.startsWith('/admin')) return 'SUPER_ADMIN';
  if (portalParam === 'warehouse' || pathname.startsWith('/warehouse')) return 'WAREHOUSE_ADMIN';
  if (portalParam === 'customer') return 'CUSTOMER';
  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    if (payload?.role === 'SUPER_ADMIN') return 'SUPER_ADMIN';
    if (payload?.role === 'WAREHOUSE_ADMIN') return 'WAREHOUSE_ADMIN';
    if (payload?.role === 'CUSTOMER') return 'CUSTOMER';
  } catch {
    // ignore malformed JWT payload
  }
  return 'WAREHOUSE_ADMIN';
}

export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const location = useLocation();
  const token = (params.get('token') || '').trim();
  const portalParam = (params.get('portal') || '').trim().toLowerCase();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  const portalRole = useMemo(
    () => detectPortal(portalParam, location.pathname, token),
    [portalParam, location.pathname, token]
  );

  const loginPath = portalRole === 'SUPER_ADMIN' ? '/admin/login' : '/warehouse/login';
  const loginLabel = portalRole === 'SUPER_ADMIN' ? 'Master Admin login' : 'Warehouse Admin login';
  const brandSubtitle = portalRole === 'SUPER_ADMIN' ? 'Master Admin' : 'Warehouse OS';

  async function submit(e) {
    e.preventDefault();
    if (password !== confirm) {
      toast.error('Passwords do not match');
      return;
    }
    setLoading(true);
    try {
      await client.post('/auth/reset-password', { token, newPassword: password });
      setDone(true);
      toast.success('Password reset — please log in.');
    } catch (err) {
      toast.error(apiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  if (!token) {
    return (
      <div className="min-h-screen grid place-items-center bg-white p-6">
        <div className="text-center">
          <div className="font-display text-3xl font-bold text-[#08205c]">Missing reset token</div>
          <p className="text-slate-500 mt-2">Please use the link from your reset email.</p>
          {portalRole !== 'CUSTOMER' && (
            <Link to={loginPath} className="mt-6 inline-block text-[#1d4ed8] underline font-mono text-sm">
              Back to sign in
            </Link>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen grid place-items-center p-6 bg-white" data-testid="reset-password-page">
      <div className="w-full max-w-md bg-white border border-blue-100 rounded-2xl p-8 shadow-sm">
        <div className="mb-10">
          <StockanizeBrand subtitle={brandSubtitle} size="lg" />
        </div>
        <div className="text-xs uppercase tracking-[0.2em] text-[#1d4ed8] font-semibold mb-3">Set a new password</div>
        <h1 className="font-display text-3xl font-extrabold text-[#08205c] mb-8 leading-tight">
          Choose a strong,<br />memorable password.
        </h1>

        {done ? (
          <div className="p-5 rounded-md border border-emerald-200 bg-emerald-50 flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-700 mt-0.5 shrink-0" />
            <div>
              <div className="font-medium text-emerald-900">Password updated</div>
              <p className="text-sm text-emerald-800 mt-1">
                {portalRole === 'CUSTOMER'
                  ? 'You can now open the Stockanize Customer mobile app and sign in with your new password.'
                  : `You can now sign in to the ${portalRole === 'SUPER_ADMIN' ? 'Super Admin' : 'Warehouse Admin'} portal with your new password.`}
              </p>
              {portalRole !== 'CUSTOMER' && (
                <div className="mt-4">
                  <Button asChild className="bg-[#1d4ed8] hover:bg-[#1e40af] text-white">
                    <Link to={loginPath}>{loginLabel}</Link>
                  </Button>
                </div>
              )}
            </div>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-5" data-testid="reset-form">
            <div className="space-y-2">
              <Label className="text-xs uppercase tracking-wider text-slate-600">New password</Label>
              <div className="relative">
                <Lock className="w-4 h-4 absolute left-3 top-3 text-blue-500" />
                <Input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pl-9 h-11 border-blue-200"
                  placeholder="Min 8 chars, upper+lower+digit"
                  data-testid="reset-password-input"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label className="text-xs uppercase tracking-wider text-slate-600">Confirm password</Label>
              <div className="relative">
                <Lock className="w-4 h-4 absolute left-3 top-3 text-blue-500" />
                <Input
                  type="password"
                  required
                  minLength={8}
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  className="pl-9 h-11 border-blue-200"
                  data-testid="reset-confirm-input"
                />
              </div>
            </div>
            <Button
              type="submit"
              disabled={loading}
              className="w-full h-11 text-white bg-[#1d4ed8] hover:bg-[#1e40af] shadow-sm shadow-blue-600/20"
              data-testid="reset-submit-button"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Update password'}
            </Button>
            {portalRole !== 'CUSTOMER' && (
              <Link to={loginPath} className="flex items-center gap-1 text-xs text-slate-500 hover:text-[#1d4ed8] mt-4">
                <ArrowLeft className="w-3 h-3" /> Back to sign in
              </Link>
            )}
          </form>
        )}
      </div>
    </div>
  );
}