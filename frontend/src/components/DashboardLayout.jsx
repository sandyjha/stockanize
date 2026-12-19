import React, { useEffect, useRef, useState } from 'react';
import { Outlet, NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  Warehouse,
  Users,
  Package,
  Package2,
  Truck,
  Receipt,
  ScrollText,
  User,
  LogOut,
  DollarSign,
  LayoutDashboard,
  Building2,
  Layers,
  FolderKanban,
  ChevronDown,
  ChevronRight,
  FileSpreadsheet,
  Bell,
  CheckCheck,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import client from '@/lib/api';
import { formatRelative } from '@/lib/format';
import { StockanizeBrand } from '@/components/StockanizeLogo';
import {
  getNotificationSoundEnabled,
  setNotificationSoundEnabled,
  registerAudioUnlock,
  playNotificationChime,
} from '@/lib/notificationSound';
import BackButton from '@/components/BackButton';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from '@/components/ui/dropdown-menu';
import { auth as authStore } from '@/lib/api';

const NAV = {
  SUPER_ADMIN: [
    { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/admin/warehouses', label: 'Warehouses', icon: Warehouse },
    { to: '/admin/billing', label: 'Platform billing', icon: DollarSign },
    { to: '/admin/audit-logs', label: 'Audit logs', icon: ScrollText },
    { to: '/admin/profile', label: 'Profile', icon: User },
  ],
  WAREHOUSE_ADMIN: [
    { to: '/warehouse', label: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/warehouse/customers', label: 'Customers', icon: Users },
    {
      id: 'masters',
      label: 'Masters',
      icon: FolderKanban,
      children: [
        { to: '/warehouse/products', label: 'Product master', icon: Package2 },
        { to: '/warehouse/categories', label: 'Category master', icon: Layers },
        { to: '/warehouse/companies', label: 'Company master', icon: Building2 },
        { to: '/warehouse/charge-masters', label: 'Charge master', icon: Receipt },
      ],
    },
    { to: '/warehouse/inventory', label: 'Inventory', icon: Package },
    { to: '/warehouse/dispatch', label: 'Dispatch', icon: Truck },
    { to: '/warehouse/invoices', label: 'Invoices', icon: Receipt },
    { to: '/warehouse/reports', label: 'Reports', icon: FileSpreadsheet },
    { to: '/warehouse/profile', label: 'Profile', icon: User },
  ],
};

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const items = NAV[user?.role] || [];
  const isWarehouseAdmin = user?.role === 'WAREHOUSE_ADMIN';
  const [soundEnabled, setSoundEnabled] = useState(() => getNotificationSoundEnabled());
  const seenNotifIdsRef = useRef(null);

  useEffect(() => {
    if (!isWarehouseAdmin) return undefined;
    return registerAudioUnlock();
  }, [isWarehouseAdmin]);

  const notifQuery = useQuery({
    queryKey: ['notifications'],
    queryFn: () => client.get('/notifications').then((r) => r.data?.data || { items: [], unreadCount: 0 }),
    enabled: isWarehouseAdmin,
    refetchInterval: 60000,
  });

  const markReadMutation = useMutation({
    mutationFn: (notificationId) =>
      client.patch('/notifications/read', notificationId ? { notificationId } : {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const notifications = notifQuery.data?.items || [];
  const unreadCount = notifQuery.data?.unreadCount || 0;

  useEffect(() => {
    if (!isWarehouseAdmin || notifQuery.isLoading || !notifQuery.data) return;
    const currentItems = notifQuery.data.items || [];

    if (seenNotifIdsRef.current === null) {
      seenNotifIdsRef.current = new Set(currentItems.map((n) => n.id));
      return;
    }

    const newUnread = currentItems.filter((n) => !n.isRead && !seenNotifIdsRef.current.has(n.id));
    currentItems.forEach((n) => seenNotifIdsRef.current.add(n.id));

    if (newUnread.length > 0) {
      const latest = newUnread[0];
      toast.info(latest.title || 'New customer activity', {
        description: latest.body,
      });
      if (soundEnabled) {
        playNotificationChime();
      }
    }
  }, [isWarehouseAdmin, notifQuery.isLoading, notifQuery.data, soundEnabled]);

  function handleToggleSound() {
    const next = !soundEnabled;
    setSoundEnabled(next);
    setNotificationSoundEnabled(next);
    if (next) {
      playNotificationChime();
      toast.success('Notification sound enabled');
    } else {
      toast.info('Notification sound muted');
    }
  }

  function handleNotificationClick(n) {
    if (!n.isRead) {
      markReadMutation.mutate(n.id);
    }
    if (String(n.type || '').startsWith('DISPATCH_')) {
      navigate(n.referenceId ? `/warehouse/dispatch/${n.referenceId}` : '/warehouse/dispatch');
      return;
    }
    if (String(n.type || '').startsWith('STOCK_')) {
      navigate('/warehouse/inventory');
      return;
    }
    navigate('/warehouse');
  }

  const masterChildren = items.find((it) => it.id === 'masters')?.children || [];
  const isMasterActive = masterChildren.some((child) => location.pathname.startsWith(child.to));
  const [mastersOpen, setMastersOpen] = useState(isMasterActive);

  async function handleLogout() {
    try {
      const rToken = authStore.getRefreshToken();
      if (rToken) await client.post('/auth/logout', { refreshToken: rToken });
    } catch {
      /* ignore */
    }
    logout();
    toast.success('Signed out');
    navigate(user?.role === 'SUPER_ADMIN' ? '/admin/login' : '/warehouse/login', { replace: true });
  }

  return (
    <div className={`min-h-screen ${isWarehouseAdmin ? 'bg-[#f4f7fc]' : 'bg-zinc-50'}`}>
      {/* Sidebar */}
      <aside
        className={`w-64 fixed left-0 top-0 bottom-0 flex flex-col z-30 ${
          isWarehouseAdmin
            ? 'bg-white text-slate-800 border-r border-blue-100 shadow-sm'
            : 'bg-zinc-950 text-zinc-100'
        }`}
        data-testid="sidebar"
      >
        <div
          className={`p-6 border-b ${
            isWarehouseAdmin
              ? 'border-blue-100 bg-gradient-to-r from-blue-50/70 to-white'
              : 'border-zinc-800/70'
          }`}
        >
          {isWarehouseAdmin ? (
            <StockanizeBrand subtitle="Warehouse OS" />
          ) : (
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-md bg-white text-zinc-950 grid place-items-center font-display font-bold">S</div>
              <div>
                <div className="font-display text-base font-bold leading-none">Stockanize</div>
                <div className="text-[10px] uppercase tracking-widest text-zinc-400 mt-0.5 font-mono">
                  Super Admin
                </div>
              </div>
            </div>
          )}
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" data-testid="sidebar-nav">
          {items.map((it) => {
            if (it.children) {
              const hasActiveChild = it.children.some((c) => location.pathname.startsWith(c.to));
              return (
                <div key={it.id || it.label} className="space-y-1">
                  <button
                    type="button"
                    onClick={() => setMastersOpen((prev) => !prev)}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                      isWarehouseAdmin
                        ? hasActiveChild
                          ? 'text-blue-900 bg-blue-50 font-semibold'
                          : 'text-slate-600 hover:bg-blue-50/70 hover:text-blue-900'
                        : hasActiveChild
                        ? 'text-white bg-zinc-900/80'
                        : 'text-zinc-300 hover:bg-zinc-800/70 hover:text-white'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <it.icon className="w-4 h-4" strokeWidth={1.75} />
                      <span>{it.label}</span>
                    </div>
                    <ChevronRight
                      className={`w-3.5 h-3.5 transition-transform duration-200 ${
                        mastersOpen
                          ? isWarehouseAdmin
                            ? 'rotate-90 text-blue-700'
                            : 'rotate-90 text-white'
                          : isWarehouseAdmin
                          ? 'text-slate-400'
                          : 'text-zinc-400'
                      }`}
                    />
                  </button>

                  {mastersOpen && (
                    <div
                      className={`pl-4 pr-1 py-1 space-y-0.5 ml-2 border-l ${
                        isWarehouseAdmin ? 'border-blue-100' : 'border-zinc-800'
                      }`}
                    >
                      {it.children.map((child) => (
                        <NavLink
                          key={child.to}
                          to={child.to}
                          data-testid={`nav-${child.label.toLowerCase().replace(/\s+/g, '-')}`}
                          className={({ isActive }) =>
                            `flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs transition-colors ${
                              isWarehouseAdmin
                                ? isActive
                                  ? 'bg-[#1d4ed8] text-white font-semibold shadow-sm'
                                  : 'text-slate-600 hover:bg-blue-50/70 hover:text-blue-900'
                                : isActive
                                ? 'bg-white text-zinc-950 font-semibold shadow-sm'
                                : 'text-zinc-400 hover:bg-zinc-800/60 hover:text-zinc-100'
                            }`
                          }
                        >
                          <child.icon className="w-3.5 h-3.5" strokeWidth={1.75} />
                          <span>{child.label}</span>
                        </NavLink>
                      ))}
                    </div>
                  )}
                </div>
              );
            }

            return (
              <NavLink
                key={it.to}
                to={it.to}
                end={it.end}
                data-testid={`nav-${it.label.toLowerCase().replace(/\s+/g, '-')}`}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors ${
                    isWarehouseAdmin
                      ? isActive
                        ? 'bg-[#1d4ed8] text-white font-semibold shadow-sm shadow-blue-600/20'
                        : 'text-slate-600 hover:bg-blue-50/80 hover:text-blue-900'
                      : isActive
                      ? 'bg-white text-zinc-950 font-medium'
                      : 'text-zinc-300 hover:bg-zinc-800/70 hover:text-white'
                  }`
                }
              >
                <it.icon className="w-4 h-4" strokeWidth={1.75} />
                <span>{it.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div
          className={`p-4 border-t ${
            isWarehouseAdmin ? 'border-blue-100 bg-blue-50/40' : 'border-zinc-800/70'
          }`}
        >
          <div
            className={`flex items-center gap-1.5 text-[10px] uppercase tracking-widest font-mono ${
              isWarehouseAdmin ? 'text-blue-800 font-semibold' : 'opacity-70'
            }`}
          >
            <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            SYSTEM ONLINE
          </div>
        </div>
      </aside>

      {/* Main */}
      <div className="ml-64 min-h-screen flex flex-col">
        <header
          className={`h-16 border-b bg-white flex items-center justify-between px-8 sticky top-0 z-20 ${
            isWarehouseAdmin ? 'border-blue-100 shadow-[0_1px_2px_rgba(37,99,235,0.04)]' : 'border-zinc-200'
          }`}
        >
          <div className="flex items-center gap-3">
            {isWarehouseAdmin && (location.pathname.split('/').filter(Boolean).length > 2 || Boolean(location.search)) && (
              <BackButton
                fallback={
                  location.pathname.startsWith('/warehouse/dispatch')
                    ? '/warehouse/dispatch'
                    : location.pathname.startsWith('/warehouse/invoices')
                    ? '/warehouse/invoices'
                    : '/warehouse'
                }
                testId="header-back-button"
              />
            )}
            <div
              className={`text-sm font-mono uppercase tracking-widest ${
                isWarehouseAdmin ? 'text-blue-800/80 font-semibold' : 'text-zinc-500'
              }`}
            >
              {user?.role === 'SUPER_ADMIN' ? 'Platform control' : user?.warehouseId ? 'Warehouse operations' : 'Warehouse'}
            </div>
          </div>

          <div className="flex items-center gap-3">
            {isWarehouseAdmin && (
              <DropdownMenu>
                <DropdownMenuTrigger
                  className="relative w-9 h-9 rounded-full border border-blue-200 bg-blue-50/50 hover:bg-blue-100/70 grid place-items-center transition-colors"
                  aria-label="Customer activity notifications"
                  data-testid="warehouse-notifications-bell"
                >
                  <Bell className="w-4 h-4 text-[#08205c]" strokeWidth={1.75} />
                  {unreadCount > 0 && (
                    <span
                      className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold font-mono flex items-center justify-center leading-none shadow-sm"
                      data-testid="warehouse-notifications-badge"
                    >
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                  )}
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-96 p-0 bg-white overflow-hidden">
                  <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-zinc-100 bg-zinc-50/70">
                    <div>
                      <div className="text-xs font-semibold text-zinc-950">Customer activity</div>
                      <div className="text-[11px] text-zinc-500">
                        {unreadCount > 0 ? `${unreadCount} unread notification(s)` : 'All caught up'}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          handleToggleSound();
                        }}
                        title={soundEnabled ? 'Mute notification sound' : 'Unmute notification sound'}
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded border text-[11px] font-medium transition-colors ${
                          soundEnabled
                            ? 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100'
                            : 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                        }`}
                        data-testid="toggle-notification-sound"
                      >
                        {soundEnabled ? <Volume2 className="w-3.5 h-3.5 text-emerald-600" /> : <VolumeX className="w-3.5 h-3.5 text-amber-700" />}
                        {soundEnabled ? 'Sound on' : 'Muted'}
                      </button>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            markReadMutation.mutate(undefined);
                          }}
                          disabled={markReadMutation.isPending}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-700 hover:text-zinc-950 disabled:opacity-50"
                          data-testid="mark-all-notifications-read"
                        >
                          <CheckCheck className="w-3.5 h-3.5" />
                          Mark all read
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-zinc-100" data-testid="warehouse-notifications-list">
                    {notifications.length === 0 ? (
                      <div className="px-4 py-8 text-center text-xs text-zinc-500">
                        No customer activity notifications yet.
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <DropdownMenuItem
                          key={n.id}
                          onClick={() => handleNotificationClick(n)}
                          className={`flex flex-col items-start gap-1 px-4 py-3 cursor-pointer rounded-none focus:bg-zinc-50 ${
                            n.isRead ? 'bg-white' : 'bg-amber-50/40'
                          }`}
                        >
                          <div className="w-full flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-zinc-950 flex items-center gap-1.5">
                              {!n.isRead && <span className="w-1.5 h-1.5 rounded-full bg-rose-600 shrink-0" />}
                              {n.title}
                            </span>
                            <span className="text-[10px] font-mono text-zinc-400 shrink-0">
                              {formatRelative(n.createdAt)}
                            </span>
                          </div>
                          <p className="text-xs text-zinc-600 leading-snug line-clamp-2">{n.body}</p>
                        </DropdownMenuItem>
                      ))
                    )}
                  </div>
                </DropdownMenuContent>
              </DropdownMenu>
            )}

            <DropdownMenu>
              <DropdownMenuTrigger className="flex items-center gap-2.5 px-2 py-1.5 rounded-md hover:bg-zinc-50 transition-colors" data-testid="user-menu-trigger">
                <div
                  className={`w-8 h-8 rounded-full text-white grid place-items-center text-xs font-bold font-display ${
                    isWarehouseAdmin ? 'bg-[#1d4ed8]' : 'bg-zinc-950'
                  }`}
                >
                  {(user?.fullName || user?.email || '?').slice(0, 1).toUpperCase()}
                </div>
                <div className="text-left hidden md:block">
                  <div className="text-sm font-medium leading-none text-zinc-950">{user?.fullName || 'User'}</div>
                  <div className="text-[11px] text-zinc-500 font-mono mt-0.5">{user?.email}</div>
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-zinc-400" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="text-xs text-zinc-500 uppercase tracking-wider font-mono">
                  {user?.role === 'SUPER_ADMIN' ? 'Super Admin' : 'Warehouse Admin'}
                </DropdownMenuLabel>
                <DropdownMenuItem onClick={() => navigate(user?.role === 'SUPER_ADMIN' ? '/admin/profile' : '/warehouse/profile')} data-testid="user-menu-profile">
                  <User className="w-4 h-4 mr-2" /> Profile & settings
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleLogout} className="text-red-600 focus:text-red-600" data-testid="user-menu-logout">
                  <LogOut className="w-4 h-4 mr-2" /> Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <main className="flex-1 p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}