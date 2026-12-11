import type { ReactNode } from 'react';
import {
  ArrowLeftRight,
  CalendarClock,
  FileText,
  LayoutDashboard,
  Moon,
  PiggyBank,
  Plus,
  Sun,
  Target,
  UserCircle2,
  Wallet,
} from 'lucide-react';
import type { ActiveTab, ThemeMode, UserProfile } from '../types/finance';

interface AppShellProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  onOpenNewTransaction: () => void;
  onOpenReportModal: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  profile: UserProfile | null;
  children: ReactNode;
}

const NAV_ITEMS: { id: ActiveTab; label: string; shortLabel: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Overview', shortLabel: 'Home', icon: LayoutDashboard },
  { id: 'transactions', label: 'Transactions', shortLabel: 'Ledger', icon: ArrowLeftRight },
  { id: 'budgets', label: 'Budgets', shortLabel: 'Budgets', icon: PiggyBank },
  { id: 'goals', label: 'Savings Goals', shortLabel: 'Goals', icon: Target },
  { id: 'recurring', label: 'Recurring Bills', shortLabel: 'Bills', icon: CalendarClock },
  { id: 'profile', label: 'Profile', shortLabel: 'Profile', icon: UserCircle2 },
];

const PAGE_TITLES: Record<ActiveTab, string> = {
  overview: 'Overview',
  transactions: 'Transactions',
  budgets: 'Budgets',
  goals: 'Savings Goals',
  recurring: 'Recurring Bills',
  profile: 'Profile & Settings',
};

export function AppShell({
  activeTab,
  onSelectTab,
  onOpenNewTransaction,
  onOpenReportModal,
  theme,
  onToggleTheme,
  profile,
  children,
}: AppShellProps) {
  return (
    <div
      id="app-shell-root"
      className="min-h-screen bg-[#F7F8FA] dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 flex print:block print:bg-white"
    >
      {/* Desktop Fixed Sidebar (256px) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white dark:bg-slate-900 border-r border-slate-200/80 dark:border-slate-800 z-30 print:hidden">
        <div className="h-16 px-6 flex items-center gap-3 border-b border-slate-200/80 dark:border-slate-800">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-600 text-white shrink-0">
            <Wallet className="h-4 w-4" />
          </div>
          <span className="font-display text-[15px] font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap truncate">
            Finance Tracker
          </span>
        </div>

        <nav aria-label="Primary Navigation" className="flex-1 px-3 py-5 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`w-full min-h-[42px] flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="h-[18px] w-[18px] shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200/80 dark:border-slate-800 space-y-3">
          <button
            type="button"
            onClick={onToggleTheme}
            className="w-full min-h-[40px] flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <span>{theme === 'dark' ? 'Dark appearance' : 'Light appearance'}</span>
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          {profile && (
            <button
              type="button"
              onClick={() => onSelectTab('profile')}
              className="w-full flex items-center gap-3 px-2 py-1.5 rounded-xl hover:bg-slate-100/70 dark:hover:bg-slate-800/70 transition-colors text-left cursor-pointer"
            >
              {profile.photoURL ? (
                <img
                  src={profile.photoURL}
                  alt={profile.displayName}
                  referrerPolicy="no-referrer"
                  className="h-8 w-8 rounded-full object-cover shrink-0 border border-slate-200 dark:border-slate-700"
                />
              ) : (
                <div className="h-8 w-8 rounded-full bg-teal-600/15 text-teal-700 dark:text-teal-300 flex items-center justify-center text-xs font-semibold shrink-0">
                  {profile.displayName.slice(0, 1).toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {profile.displayName}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {profile.occupation ? profile.occupation : `${profile.currency} Ledger`}
                </p>
              </div>
            </button>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-64 print:pl-0">
        {/* Top Header Bar (52px mobile, 64px desktop) */}
        <header className="sticky top-0 z-20 h-[52px] lg:h-16 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 print:hidden">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex lg:hidden h-8 w-8 items-center justify-center rounded-lg bg-teal-600 text-white shrink-0">
              <Wallet className="h-4 w-4" />
            </div>
            <h1 className="text-base lg:text-lg font-semibold tracking-tight text-slate-900 dark:text-slate-100 truncate">
              {PAGE_TITLES[activeTab]}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenReportModal}
              aria-label="Export PDF or print financial statement"
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 px-3 sm:px-3.5 py-2 text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <FileText className="h-4 w-4" />
              <span className="hidden sm:inline">PDF Report</span>
            </button>

            <button
              type="button"
              onClick={onOpenNewTransaction}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 active:scale-[0.98] text-white px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-medium transition-all cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span>New Entry</span>
            </button>
          </div>
        </header>

        {/* Scrollable Workspace Content */}
        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-24 lg:pb-12 print:p-0 print:max-w-none">
          {children}
        </main>
      </div>

      {/* Mobile Fixed Bottom Tab Bar (60px, Thumb-Zone Ergonomic) */}
      <nav
        aria-label="Mobile Navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 h-[60px] bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200/80 dark:border-slate-800 grid grid-cols-6 items-center px-1 print:hidden"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-lg transition-colors cursor-pointer ${
                isActive
                  ? 'text-teal-600 dark:text-teal-400'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Icon className="h-[19px] w-[19px]" strokeWidth={isActive ? 2.25 : 1.8} />
              <span className="text-[10px] font-medium tracking-tight leading-none whitespace-nowrap">
                {item.shortLabel}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
