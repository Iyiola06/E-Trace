'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { motion, useReducedMotion } from 'motion/react';
import {
  AlertTriangle,
  Archive,
  Bell,
  Check,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  FileText,
  FlaskConical,
  GraduationCap,
  History,
  LayoutDashboard,
  Camera,
  Lock,
  MapPin,
  Menu,
  Moon,
  Scale,
  ScrollText,
  Search,
  SearchCheck,
  Settings,
  Sun,
  Vote,
  X,
} from 'lucide-react';
import { useETrace } from './Providers';
import { ETraceLogo, StatusBadge } from './ui';
import { NewElectionWizard } from './NewElectionWizard';
import { ForensicInspectorDrawer } from './ForensicInspectorDrawer';
import { PracticeBanner } from './PracticeBanner';
import { TourOverlay } from './TourOverlay';
import { ContextualHelpDrawer } from './ContextualHelpDrawer';
import { WelcomeModal } from './WelcomeModal';
import { RoleRestrictedNotice } from './RoleRestrictedNotice';
import { useCaptureLang } from './useCaptureLang';
import { LANGS, type Lang } from '@/lib/i18n/capture';
import { canAccessRoute } from '@/lib/auth/permissions';
import { etraceRepo } from '@/lib/data/repository';
import { formatUtcShortDate } from '@/lib/data/format';
import { NotificationCategory, Role } from '@/lib/data/types';

const NAV_ITEMS: Array<{
  href: string;
  matchPrefix?: string;
  label: string;
  icon: typeof LayoutDashboard;
  dataTour?: string;
}> = [
  { href: '/overview', label: 'Overview', icon: LayoutDashboard },
  { href: '/elections', label: 'Elections', icon: Vote },
  { href: '/capture', label: 'Capture', icon: Camera },
  { href: '/polling-units', label: 'Polling Units', icon: MapPin },
  { href: '/evidence-vault', label: 'Evidence Vault', icon: Archive },
  { href: '/verification-queue', label: 'Verification Queue', icon: CheckSquare },
  { href: '/result-history/pu-006', matchPrefix: '/result-history', label: 'Result History', icon: History },
  { href: '/discrepancies', label: 'Discrepancies', icon: AlertTriangle },
  { href: '/investigations', label: 'Investigations', icon: SearchCheck },
  { href: '/reports', label: 'Reports', icon: FileText },
  { href: '/audit-log', label: 'Audit Log', icon: ScrollText },
  { href: '/academy', matchPrefix: '/academy', label: 'Learn', icon: GraduationCap, dataTour: 'learn-nav' },
  { href: '/settings', label: 'Settings', icon: Settings },
];

const DEMO_ROLES: Role[] = [
  'Super Administrator',
  'Evidence Collector',
  'Verification Analyst',
  'Independent Auditor',
  'Public User',
];

const NOTIF_CATEGORIES: Array<{ value: 'all' | NotificationCategory; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'new_evidence', label: 'Evidence' },
  { value: 'processing_complete', label: 'Processing' },
  { value: 'discrepancy_detected', label: 'Discrepancies' },
  { value: 'investigation_assigned', label: 'Investigations' },
  { value: 'report_completed', label: 'Reports' },
];

function formatNotifCategory(cat: NotificationCategory): string {
  switch (cat) {
    case 'new_evidence':
      return 'New evidence';
    case 'processing_complete':
      return 'Processing';
    case 'discrepancy_detected':
      return 'Discrepancy';
    case 'investigation_assigned':
      return 'Investigation';
    case 'report_completed':
      return 'Report';
  }
}

export function WorkspaceShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  const { lang: uiLang, setLang: setUiLang } = useCaptureLang();
  const pathname = usePathname();
  const router = useRouter();
  const shouldReduceMotion = useReducedMotion();
  const {
    theme,
    toggleTheme,
    activeRole,
    setActiveRole,
    sessionUser,
    syncStatus,
    syncMessage,
    signOutUser,
    practiceMode: practiceOn,
    activeElectionId,
    setActiveElectionId,
    snapshot,
    allElections,
    isHydrated,
    setInspectedUnitId,
    markNotificationRead,
    markAllNotificationsRead,
    practiceMode,
    togglePracticeMode,
  } = useETrace();
  const reduceMotion = isHydrated && Boolean(shouldReduceMotion);

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifFilter, setNotifFilter] = useState<'all' | NotificationCategory>('all');
  const [footerDisclaimerDismissed, setFooterDisclaimerDismissed] = useState(false);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const lastGPressRef = useRef<number>(0);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditable =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (e.key === 'Escape') {
        setNotifOpen(false);
        setSearchFocused(false);
        return;
      }

      if (isEditable || e.metaKey || e.ctrlKey || e.altKey) {
        return;
      }

      if (e.key === '/') {
        e.preventDefault();
        searchInputRef.current?.focus();
        return;
      }

      const key = e.key.toLowerCase();
      const now = Date.now();
      if (key === 'g' && now - lastGPressRef.current > 850) {
        lastGPressRef.current = now;
        return;
      }

      if (now - lastGPressRef.current <= 850) {
        lastGPressRef.current = 0;
        const routes: Record<string, string> = {
          o: '/overview',
          v: '/evidence-vault',
          d: '/discrepancies',
          i: '/investigations',
          r: '/reports',
          a: '/academy',
          g: '/governance',
        };
        const destination = routes[key];
        if (destination) {
          e.preventDefault();
          router.push(destination);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [router]);

  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return [];
    return etraceRepo.search(searchQuery, activeRole);
  }, [searchQuery, activeRole]);

  const unreadCount = snapshot.notifications.filter((n) => !n.read).length;

  const filteredNotifications = useMemo(() => {
    if (notifFilter === 'all') return snapshot.notifications;
    return snapshot.notifications.filter((n) => n.category === notifFilter);
  }, [snapshot.notifications, notifFilter]);

  const routeAccess = useMemo(
    () => canAccessRoute(activeRole, pathname),
    [activeRole, pathname]
  );

  const handleSearchSelect = (item: {
    type: 'polling_unit' | 'document' | 'discrepancy';
    id: string;
    pollingUnitId?: string;
  }) => {
    setSearchQuery('');
    setSearchFocused(false);
    if (item.type === 'document') {
      router.push(`/evidence-vault/${item.id}`);
      return;
    }
    if (item.pollingUnitId) {
      setInspectedUnitId(item.pollingUnitId);
      if (pathname !== '/overview') {
        router.push('/overview');
      }
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <div className="flex-1 flex min-h-0">
        {/* Desktop Collapsible Left Sidebar */}
        <aside
          aria-label="Workspace Sidebar"
          className={`print:hidden hidden lg:flex flex-col shrink-0 border-r border-[var(--border-hairline)] bg-[var(--bg-surface)]/80 backdrop-blur-xl transition-[width] duration-200 ${
            sidebarCollapsed ? 'w-[68px]' : 'w-[244px]'
          }`}
        >
          <div className="h-16 px-4 flex items-center justify-between">
            <Link href="/" title="Return to Public Landing Page" className="overflow-hidden">
              <ETraceLogo compact={sidebarCollapsed} />
            </Link>
            <button
              type="button"
              onClick={() => setSidebarCollapsed((c) => !c)}
              aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="rounded-[4px] p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-raised)]"
            >
              {sidebarCollapsed ? (
                <ChevronRight className="w-4 h-4" />
              ) : (
                <ChevronLeft className="w-4 h-4" />
              )}
            </button>
          </div>

          <nav
            aria-label="Workspace Modules"
            data-tour="sidebar-nav"
            className="flex-1 overflow-y-auto p-2.5 space-y-1"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive =
                pathname === item.href ||
                (item.matchPrefix && pathname.startsWith(item.matchPrefix)) ||
                (item.href !== '/overview' && pathname.startsWith(`${item.href}/`));
              const isAllowed = canAccessRoute(activeRole, item.href).allowed;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  data-tour={item.dataTour}
                  title={
                    sidebarCollapsed
                      ? `${item.label}${isAllowed ? '' : ' (Restricted for active role)'}`
                      : undefined
                  }
                  className={`flex items-center justify-between gap-2 rounded-[6px] px-3 py-2.5 text-[13.5px] font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-[var(--accent-verified-bg)] text-[var(--accent-verified)] font-semibold border border-transparent'
                      : isAllowed
                      ? 'text-[var(--text-primary)]/80 hover:bg-[var(--bg-raised)] border border-transparent'
                      : 'text-[var(--text-muted)]/60 hover:text-[var(--text-muted)] border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-[var(--accent-verified)]' : ''
                      }`}
                      aria-hidden="true"
                    />
                    {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                  </span>
                  {!sidebarCollapsed && !isAllowed && (
                    <Lock
                      className="w-3 h-3 shrink-0 text-[var(--text-muted)]/70"
                      aria-label="Restricted for active role"
                    />
                  )}
                </Link>
              );
            })}
          </nav>

          {!sidebarCollapsed && (
            <div className="p-4 text-[12px] text-[var(--text-muted)] space-y-1.5">
              <Link href="/governance" className="inline-flex items-center gap-1.5 hover:text-[var(--text-primary)]">
                <Scale className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Independence &amp; privacy</span>
              </Link>
            </div>
          )}
        </aside>

        {/* Mobile Drawer Sidebar */}
        {mobileNavOpen && (
          <div
            className="fixed inset-0 z-50 lg:hidden bg-black/60 flex"
            onClick={() => setMobileNavOpen(false)}
          >
            <aside
              aria-label="Mobile Workspace Navigation"
              className="w-[260px] h-full bg-[var(--bg-surface)] border-r border-[var(--border-hairline)] flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="h-14 px-4 flex items-center justify-between border-b border-[var(--border-hairline)]">
                <Link href="/" onClick={() => setMobileNavOpen(false)}>
                  <ETraceLogo />
                </Link>
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(false)}
                  aria-label="Close navigation menu"
                  className="p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <nav className="flex-1 overflow-y-auto p-3 space-y-1">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const isActive =
                    pathname === item.href ||
                    (item.matchPrefix && pathname.startsWith(item.matchPrefix)) ||
                    (item.href !== '/overview' && pathname.startsWith(`${item.href}/`));
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileNavOpen(false)}
                      className={`flex items-center gap-3 rounded-[6px] px-3 py-2.5 text-sm font-medium ${
                        isActive
                          ? 'bg-[var(--bg-raised)] text-[var(--text-primary)] border border-[var(--border-hairline)]'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </nav>
            </aside>
          </div>
        )}

        {/* Right Main Column */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Workspace Top Bar */}
          <header className="print:hidden sticky top-0 z-20 h-16 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/80 backdrop-blur-xl px-4 sm:px-8 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 flex-1 min-w-0 max-w-md relative">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                aria-label="Open navigation sidebar"
                className="lg:hidden rounded-[6px] border border-[var(--border-hairline)] p-1.5 text-[var(--text-primary)] shrink-0"
              >
                <Menu className="w-4 h-4" />
              </button>

              {/* Global Search */}
              <div className="relative flex-1 min-w-0" data-tour="global-search">
                <Search
                  className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  ref={searchInputRef}
                  type="search"
                  value={searchQuery}
                  onFocus={() => setSearchFocused(true)}
                  onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search"
                  aria-label="Global forensic search"
                  className="w-full rounded-[10px] border border-transparent bg-[var(--bg-raised)] pl-9 pr-3 py-2 text-[13.5px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                />

                {searchFocused && searchQuery.trim().length > 0 && (
                  <div
                    role="listbox"
                    aria-label="Search results"
                    className="absolute left-0 right-0 top-full mt-1.5 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-xl z-40 max-h-80 overflow-y-auto divide-y divide-[var(--border-hairline)]"
                  >
                    {searchResults.length === 0 ? (
                      <div className="p-3 text-xs text-[var(--text-muted)]">
                        No polling units, documents, or hashes matched &ldquo;{searchQuery}&rdquo;.
                      </div>
                    ) : (
                      searchResults.map((item) => (
                        <button
                          key={`${item.type}-${item.id}`}
                          type="button"
                          onMouseDown={() => handleSearchSelect(item)}
                          className="w-full text-left p-3 hover:bg-[var(--bg-raised)] flex items-start justify-between gap-2 transition-colors"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-mono-tabular text-[11px] text-[var(--accent-evidence)]">
                                {item.code}
                              </span>
                              <span className="text-xs font-medium text-[var(--text-primary)] truncate">
                                {item.title}
                              </span>
                            </div>
                            <p className="text-[11px] text-[var(--text-muted)] truncate mt-0.5">
                              {item.subtitle}
                            </p>
                          </div>
                          <StatusBadge status={item.status} />
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Right Workspace Controls */}
            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              <select
                aria-label="Language"
                value={uiLang}
                onChange={(e) => setUiLang(e.target.value as Lang)}
                className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-[13px] font-medium text-[var(--text-primary)]"
              >
                {LANGS.map((l) => (
                  <option key={l.code} value={l.code}>{l.label}</option>
                ))}
              </select>
              {/* Election Switcher */}
              <label className="hidden md:flex items-center">
                <span className="sr-only">Active Election</span>
                <select
                  aria-label="Election switcher"
                  value={activeElectionId}
                  onChange={(e) => {
                    if (e.target.value === '__new__') setWizardOpen(true);
                    else setActiveElectionId(e.target.value);
                  }}
                  className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-1.5 text-[13px] font-medium text-[var(--text-primary)] max-w-[240px] truncate"
                >
                  {allElections.map((el) => (
                    <option key={el.id} value={el.id}>
                      {el.title}
                    </option>
                  ))}
                  <option value="__new__">＋ New election…</option>
                </select>
              </label>

              {/* Practice Mode Toggle */}
              <button
                type="button"
                onClick={() => void togglePracticeMode()}
                aria-pressed={practiceMode}
                title="Toggle isolated Practice Sandbox mode"
                className={`inline-flex items-center gap-1.5 rounded-[6px] border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  practiceMode
                    ? 'border-[var(--accent-discrepancy)]/60 bg-[var(--accent-discrepancy)]/15 text-[var(--accent-discrepancy)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:bg-[var(--bg-raised)]'
                }`}
              >
                <FlaskConical className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden xl:inline">
                  {practiceMode ? 'Practice on' : 'Practice'}
                </span>
              </button>

              {/* Account / Role */}
              {sessionUser && !practiceOn ? (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setUserMenuOpen((o) => !o)}
                    aria-haspopup="menu"
                    aria-expanded={userMenuOpen}
                    data-tour="role-switcher"
                    className="inline-flex items-center gap-2 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] pl-1 pr-3 py-1 text-[13px] font-medium"
                  >
                    <span className="w-7 h-7 rounded-full bg-[var(--accent-verified)] text-white flex items-center justify-center text-[12px] font-semibold">
                      {sessionUser.name.slice(0, 1).toUpperCase()}
                    </span>
                    <span className="hidden lg:inline max-w-[120px] truncate">{sessionUser.name}</span>
                  </button>
                  {userMenuOpen && (
                    <div
                      role="menu"
                      className="absolute right-0 top-full mt-2 w-64 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-[var(--shadow-pop)] z-40 p-2"
                    >
                      <div className="px-3 py-2">
                        <p className="text-[14px] font-semibold truncate">{sessionUser.name}</p>
                        <p className="text-[12px] text-[var(--text-muted)] truncate">{sessionUser.email}</p>
                        <p className="mt-1 inline-block rounded-full bg-[var(--accent-verified-bg)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent-verified)]">
                          {sessionUser.role}
                        </p>
                      </div>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => void signOutUser()}
                        className="w-full text-left rounded-xl px-3 py-2 text-[14px] hover:bg-[var(--bg-raised)]"
                      >
                        Sign out
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <label className="hidden md:flex items-center gap-1.5" data-tour="role-switcher">
                  <select
                    aria-label="Role"
                    value={activeRole}
                    onChange={(e) => setActiveRole(e.target.value as Role)}
                    className="rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                  >
                    {DEMO_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              {sessionUser && !practiceOn && (
                <span aria-live="polite" className="hidden xl:inline text-[12px] text-[var(--text-muted)] w-14 text-right">
                  {syncStatus === 'saving' ? 'Saving…' : syncStatus === 'saved' ? 'Saved' : syncStatus === 'error' ? 'Not saved' : ''}
                </span>
              )}

              {/* Notifications Bell */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNotifOpen((o) => !o)}
                  aria-label={`Notifications (${unreadCount} unread)`}
                  className="relative rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2 text-[var(--text-primary)] hover:bg-[var(--bg-raised)] transition-colors"
                >
                  <Bell className="w-3.5 h-3.5" />
                  {unreadCount > 0 && (
                    <span
                      aria-hidden="true"
                      className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[var(--accent-discrepancy)] text-[#0A0E13] font-mono-tabular text-[10px] font-bold flex items-center justify-center"
                    >
                      {unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div
                    role="region"
                    aria-label="Notifications panel"
                    className="absolute right-0 top-full mt-2 w-80 sm:w-[420px] rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-xl z-40 overflow-hidden"
                  >
                    <div className="flex items-center justify-between px-4 py-2.5 border-b border-[var(--border-hairline)]">
                      <span className="text-xs font-semibold text-[var(--text-primary)]">
                        Notifications Centre ({unreadCount} unread)
                      </span>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={markAllNotificationsRead}
                          className="text-[11px] text-[var(--accent-evidence)] hover:underline"
                        >
                          Mark all read
                        </button>
                        <button
                          type="button"
                          onClick={() => setNotifOpen(false)}
                          aria-label="Close notifications panel"
                          className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div
                      role="tablist"
                      aria-label="Filter notifications by category"
                      className="flex flex-wrap gap-1 px-3 py-2 border-b border-[var(--border-hairline)] bg-[var(--bg-raised)]/40"
                    >
                      {NOTIF_CATEGORIES.map((cat) => (
                        <button
                          key={cat.value}
                          type="button"
                          role="tab"
                          aria-selected={notifFilter === cat.value}
                          onClick={() => setNotifFilter(cat.value)}
                          className={`rounded-[4px] px-2 py-0.5 text-[10px] font-medium transition-colors ${
                            notifFilter === cat.value
                              ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-hairline)]'
                              : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          {cat.label}
                        </button>
                      ))}
                    </div>

                    <div className="divide-y divide-[var(--border-hairline)] max-h-80 overflow-y-auto">
                      {filteredNotifications.length === 0 ? (
                        <p className="p-4 text-xs text-[var(--text-muted)] text-center">
                          No notifications in this category.
                        </p>
                      ) : (
                        filteredNotifications.map((n) => (
                          <div
                            key={n.id}
                            className={`p-3.5 hover:bg-[var(--bg-raised)]/70 transition-colors space-y-1.5 ${
                              !n.read ? 'bg-[var(--bg-raised)]/40' : ''
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  markNotificationRead(n.id);
                                  setNotifOpen(false);
                                  if (n.href) {
                                    router.push(n.href);
                                  } else if (n.pollingUnitId) {
                                    setInspectedUnitId(n.pollingUnitId);
                                  }
                                }}
                                className="text-left flex-1 min-w-0 space-y-1"
                              >
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-muted)]">
                                    {formatNotifCategory(n.category)}
                                  </span>
                                  {!n.read && (
                                    <span className="text-[10px] font-semibold text-[var(--accent-discrepancy)]">
                                      Unread
                                    </span>
                                  )}
                                  <span className="font-mono-tabular text-[10px] text-[var(--text-muted)]">
                                    {formatUtcShortDate(n.createdAt)}
                                  </span>
                                </div>
                                <p className="text-xs font-medium text-[var(--text-primary)]">
                                  {n.title}
                                </p>
                                <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                                  {n.body}
                                </p>
                              </button>

                              {!n.read && (
                                <button
                                  type="button"
                                  onClick={() => markNotificationRead(n.id)}
                                  title="Mark notification as read"
                                  aria-label={`Mark "${n.title}" as read`}
                                  className="shrink-0 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-1 text-[var(--text-muted)] hover:text-[var(--accent-verified)]"
                                >
                                  <Check className="w-3 h-3" aria-hidden="true" />
                                </button>
                              )}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Theme Toggle */}
              <button
                type="button"
                data-tour="theme-toggle"
                onClick={toggleTheme}
                aria-label={`Switch to ${theme === 'ink' ? 'Paper light' : 'Ink dark'} theme`}
                className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-raised)] transition-colors whitespace-nowrap"
              >
                {theme === 'ink' ? (
                  <>
                    <Sun className="w-3.5 h-3.5 text-[var(--accent-discrepancy)]" aria-hidden="true" />
                    <span className="sr-only">Light</span>
                  </>
                ) : (
                  <>
                    <Moon className="w-3.5 h-3.5 text-[var(--accent-evidence)]" aria-hidden="true" />
                    <span className="sr-only">Dark</span>
                  </>
                )}
              </button>
            </div>
          </header>

          {/* Practice Mode Sandbox Banner */}
          <PracticeBanner />

          {syncMessage && (
            <div role="status" className="print:hidden bg-[var(--accent-discrepancy-bg)] text-[var(--accent-discrepancy)] text-[13px] px-4 sm:px-8 py-2">
              {syncMessage}
            </div>
          )}

          {/* Main Content Area with Page Transition (fade + rise 8px over 220ms) */}
          <main className="flex-1 overflow-y-auto flex flex-col">
            <motion.div
              key={pathname}
              initial={reduceMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="mx-auto w-full max-w-[1200px] px-4 sm:px-8 py-8 sm:py-10 space-y-8 flex-1"
            >
              <div className="print:hidden pb-2">
                <h1 className="font-serif-display text-[34px] sm:text-[40px] leading-[1.1] text-[var(--text-primary)]">
                  {title}
                </h1>
              </div>

              {routeAccess.allowed ? (
                children
              ) : (
                <RoleRestrictedNotice
                  reason={routeAccess.reason}
                  suggestedRoles={routeAccess.suggestedRoles}
                />
              )}
            </motion.div>

            {/* Workspace Governance Footer + Dismissible Disclaimer */}
            <footer className="print:hidden px-4 sm:px-8 py-6 mt-4">
              <p className="mx-auto max-w-[1200px] text-[12px] text-[var(--text-muted)] text-center">
                Independent verification · findings are investigative leads, not official declarations ·{' '}
                <Link href="/governance" className="hover:text-[var(--text-primary)] underline-offset-2 hover:underline">
                  Governance
                </Link>
              </p>
            </footer>
          </main>
        </div>
      </div>

      <NewElectionWizard open={wizardOpen} onClose={() => setWizardOpen(false)} />

      {/* Global Forensic Unit Inspector Drawer */}
      <ForensicInspectorDrawer />

      {/* Academy Overlays: Guided Tours, Contextual Help, & First-Run Welcome */}
      <TourOverlay />
      <ContextualHelpDrawer />
      <WelcomeModal />
    </div>
  );
}
