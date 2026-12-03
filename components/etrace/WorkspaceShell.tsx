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
import { ETraceLogo, SlimDisclaimerBanner, StatusBadge } from './ui';
import { ForensicInspectorDrawer } from './ForensicInspectorDrawer';
import { PracticeBanner } from './PracticeBanner';
import { TourOverlay } from './TourOverlay';
import { ContextualHelpDrawer } from './ContextualHelpDrawer';
import { WelcomeModal } from './WelcomeModal';
import { RoleRestrictedNotice } from './RoleRestrictedNotice';
import { canAccessRoute } from '@/lib/auth/permissions';
import { etraceRepo } from '@/lib/data/repository';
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
  const pathname = usePathname();
  const router = useRouter();
  const shouldReduceMotion = useReducedMotion();
  const {
    theme,
    toggleTheme,
    activeRole,
    setActiveRole,
    activeElectionId,
    setActiveElectionId,
    snapshot,
    setInspectedUnitId,
    markNotificationRead,
    markAllNotificationsRead,
    practiceMode,
    togglePracticeMode,
  } = useETrace();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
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
      {/* Persistent Slim Banner */}
      <SlimDisclaimerBanner />

      <div className="flex-1 flex min-h-0">
        {/* Desktop Collapsible Left Sidebar */}
        <aside
          aria-label="Workspace Sidebar"
          className={`print:hidden hidden lg:flex flex-col shrink-0 border-r border-[var(--border-hairline)] bg-[var(--bg-surface)] transition-[width] duration-200 ${
            sidebarCollapsed ? 'w-[68px]' : 'w-[244px]'
          }`}
        >
          <div className="h-14 px-4 flex items-center justify-between border-b border-[var(--border-hairline)]">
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
                  className={`flex items-center justify-between gap-2 rounded-[6px] px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-[var(--bg-raised)] text-[var(--text-primary)] border border-[var(--border-hairline)]'
                      : isAllowed
                      ? 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-raised)]/50 border border-transparent'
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
            <div className="p-3 border-t border-[var(--border-hairline)] text-[11px] text-[var(--text-muted)] space-y-1">
              <p className="font-medium text-[var(--text-primary)]">{activeRole}</p>
              <p>Demo Session · Local Ledger</p>
              <Link
                href="/governance"
                className="inline-flex items-center gap-1 text-[var(--accent-evidence)] hover:underline pt-0.5"
              >
                <Scale className="w-3 h-3" aria-hidden="true" />
                <span>Governance &amp; NDPA 2023</span>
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
          <header className="print:hidden sticky top-0 z-20 h-14 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 backdrop-blur-sm px-4 sm:px-6 flex items-center justify-between gap-3">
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
                  placeholder="Search PU code, doc ID, or SHA-256 (Press /)"
                  aria-label="Global forensic search"
                  className="w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] pl-8 pr-3 py-1.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/70"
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
              {/* Election Switcher */}
              <label className="hidden xl:flex items-center gap-1.5">
                <span className="sr-only">Active Election</span>
                <select
                  aria-label="Election switcher"
                  value={activeElectionId}
                  onChange={(e) => setActiveElectionId(e.target.value)}
                  className="rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] max-w-[220px] truncate"
                >
                  {snapshot.elections.map((el) => (
                    <option key={el.id} value={el.id}>
                      {el.title} (Demo)
                    </option>
                  ))}
                </select>
              </label>

              {/* Learn Top-Bar Link */}
              <Link
                href="/academy"
                className={`hidden sm:inline-flex items-center gap-1.5 rounded-[6px] border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  pathname.startsWith('/academy')
                    ? 'border-[var(--accent-verified)]/50 bg-[var(--accent-verified)]/10 text-[var(--accent-verified)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:bg-[var(--bg-raised)]'
                }`}
              >
                <GraduationCap className="w-3.5 h-3.5 text-[var(--accent-verified)]" aria-hidden="true" />
                <span>Learn</span>
              </Link>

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
                <span className="hidden md:inline">
                  {practiceMode ? 'Practice On' : 'Practice mode'}
                </span>
              </button>

              {/* Role Switcher (Demo Only) */}
              <label className="hidden md:flex items-center gap-1.5" data-tour="role-switcher">
                <span className="text-[11px] text-[var(--text-muted)] hidden lg:inline">
                  Role (Demo):
                </span>
                <select
                  aria-label="Demo role switcher"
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
                                    {new Date(n.timestamp).toLocaleDateString('en-GB', {
                                      day: '2-digit',
                                      month: 'short',
                                    })}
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
                    <span className="hidden sm:inline">Paper</span>
                  </>
                ) : (
                  <>
                    <Moon className="w-3.5 h-3.5 text-[var(--accent-evidence)]" aria-hidden="true" />
                    <span className="hidden sm:inline">Ink</span>
                  </>
                )}
              </button>
            </div>
          </header>

          {/* Practice Mode Sandbox Banner */}
          <PracticeBanner />

          {/* Main Content Area with Page Transition (fade + rise 8px over 220ms) */}
          <main className="flex-1 overflow-y-auto flex flex-col">
            <motion.div
              key={pathname}
              initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="mx-auto w-full max-w-[1280px] px-4 sm:px-6 py-6 sm:py-8 space-y-6 flex-1"
            >
              <div className="print:hidden border-b border-[var(--border-hairline)] pb-4 flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h1 className="font-serif-display text-3xl sm:text-4xl text-[var(--text-primary)] tracking-tight">
                    {title}
                  </h1>
                  {subtitle && (
                    <p className="text-sm text-[var(--text-muted)] mt-1">{subtitle}</p>
                  )}
                </div>
                <div className="text-xs text-[var(--text-muted)] flex items-center gap-2">
                  <span>Active Role:</span>
                  <span className="font-medium text-[var(--text-primary)]">{activeRole}</span>
                </div>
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
            <footer className="print:hidden border-t border-[var(--border-hairline)] bg-[var(--bg-surface)]/70 px-4 sm:px-6 py-4 mt-6">
              <div className="mx-auto max-w-[1280px] space-y-3">
                {!footerDisclaimerDismissed && (
                  <div
                    role="note"
                    aria-label="Workspace independence disclaimer"
                    className="rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-raised)]/60 px-3 py-2 flex items-center justify-between gap-3 text-[11px] text-[var(--text-muted)]"
                  >
                    <p>
                      E-TRACE is not an official election-result declaration authority. Demo verification workspace for methodology and traceability review.{' '}
                      <Link href="/governance" className="text-[var(--accent-evidence)] hover:underline">
                        Read Governance &amp; Right of Reply
                      </Link>
                      .
                    </p>
                    <button
                      type="button"
                      onClick={() => setFooterDisclaimerDismissed(true)}
                      aria-label="Dismiss footer disclaimer"
                      className="rounded-[4px] p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] shrink-0"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 text-[11px] text-[var(--text-muted)]">
                  <div className="flex flex-wrap items-center gap-4">
                    <Link href="/governance" className="hover:text-[var(--text-primary)]">
                      Governance &amp; NDPA 2023
                    </Link>
                    <Link href="/reports" className="hover:text-[var(--text-primary)]">
                      Verification Reports
                    </Link>
                    <Link href="/academy" className="hover:text-[var(--text-primary)]">
                      E-TRACE Academy
                    </Link>
                  </div>
                  <p className="font-mono-tabular text-[10px]">
                    Shortcuts: / search, g+o overview, g+v vault, g+d discrepancies, g+r reports
                  </p>
                </div>
              </div>
            </footer>
          </main>
        </div>
      </div>

      {/* Global Forensic Unit Inspector Drawer */}
      <ForensicInspectorDrawer />

      {/* Academy Overlays: Guided Tours, Contextual Help, & First-Run Welcome */}
      <TourOverlay />
      <ContextualHelpDrawer />
      <WelcomeModal />
    </div>
  );
}
