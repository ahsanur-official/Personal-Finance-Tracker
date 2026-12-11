import { useEffect, useMemo, useState } from 'react';
import {
  Briefcase,
  Download,
  FileDown,
  LogOut,
  MapPin,
  Moon,
  Phone,
  Sun,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { exportTransactionsCsv, formatMoney } from '../lib/format';
import type { ProfileUpdateInput } from '../services/financeService';
import {
  CURRENCIES,
  PAYMENT_METHODS,
  SCHEMA_LIMITS,
  type BudgetPlanRecord,
  type CurrencyCode,
  type PaymentMethod,
  type RecurringItemRecord,
  type SavingsGoalRecord,
  type ThemeMode,
  type TransactionRecord,
  type UserProfile,
} from '../types/finance';
import { ScrollReveal } from './ScrollReveal';

interface ProfileViewProps {
  profile: UserProfile | null;
  transactions: TransactionRecord[];
  budgets: BudgetPlanRecord[];
  goals: SavingsGoalRecord[];
  recurringItems: RecurringItemRecord[];
  onUpdateProfile: (updates: ProfileUpdateInput) => Promise<void>;
  onOpenReportModal: () => void;
  onSignOut: () => Promise<void>;
}

export function ProfileView({
  profile,
  transactions,
  budgets,
  goals,
  recurringItems,
  onUpdateProfile,
  onOpenReportModal,
  onSignOut,
}: ProfileViewProps) {
  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [occupation, setOccupation] = useState(profile?.occupation || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [location, setLocation] = useState(profile?.location || '');
  const [currency, setCurrency] = useState<CurrencyCode>(profile?.currency || 'USD');
  const [monthlyIncomeTarget, setMonthlyIncomeTarget] = useState(
    String(profile?.monthlyIncomeTarget ?? 0)
  );
  const [monthlySavingsTargetPct, setMonthlySavingsTargetPct] = useState(
    String(profile?.monthlySavingsTargetPct ?? 20)
  );
  const [defaultPaymentMethod, setDefaultPaymentMethod] = useState<PaymentMethod>(
    profile?.defaultPaymentMethod || 'card'
  );
  const [saving, setSaving] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!profile) return;
    setDisplayName(profile.displayName);
    setOccupation(profile.occupation || '');
    setPhone(profile.phone || '');
    setLocation(profile.location || '');
    setCurrency(profile.currency);
    setMonthlyIncomeTarget(String(profile.monthlyIncomeTarget ?? 0));
    setMonthlySavingsTargetPct(String(profile.monthlySavingsTargetPct ?? 20));
    setDefaultPaymentMethod(profile.defaultPaymentMethod || 'card');
  }, [profile]);

  const lifetimeStats = useMemo(() => {
    let totalIn = 0;
    let totalOut = 0;
    for (const tx of transactions) {
      if (tx.type === 'income') totalIn += tx.amount;
      else totalOut += tx.amount;
    }
    const completedGoals = goals.filter((g) => g.status === 'completed').length;
    const activeRecurring = recurringItems.filter((r) => r.active).length;
    return {
      net: totalIn - totalOut,
      totalIn,
      totalOut,
      completedGoals,
      activeRecurring,
    };
  }, [transactions, goals, recurringItems]);

  const memberSince = useMemo(() => {
    const d = profile?.createdAt?.toDate?.();
    if (!d) return null;
    return d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  }, [profile?.createdAt]);

  const activeCurrency: CurrencyCode = profile?.currency || 'USD';

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmed = displayName.trim();
    const targetNum = parseFloat(monthlyIncomeTarget || '0');
    const savingsPctNum = parseFloat(monthlySavingsTargetPct || '0');

    if (!trimmed) {
      setError('Display name is required.');
      return;
    }
    if (!Number.isFinite(targetNum) || targetNum < 0 || targetNum > SCHEMA_LIMITS.AMOUNT_MAX) {
      setError('Monthly income target must be zero or positive.');
      return;
    }
    if (!Number.isFinite(savingsPctNum) || savingsPctNum < 0 || savingsPctNum > 100) {
      setError('Savings target percentage must be between 0 and 100.');
      return;
    }

    setSaving(true);
    try {
      await onUpdateProfile({
        displayName: trimmed,
        occupation: occupation.trim(),
        phone: phone.trim(),
        location: location.trim(),
        currency,
        monthlyIncomeTarget: targetNum,
        monthlySavingsTargetPct: savingsPctNum,
        defaultPaymentMethod,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleThemeSwitch = async (nextTheme: ThemeMode) => {
    setError(null);
    try {
      await onUpdateProfile({ theme: nextTheme });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update appearance.');
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
      {/* Upgraded Account Identity Header */}
      <ScrollReveal className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            {profile?.photoURL ? (
              <img
                src={profile.photoURL}
                alt={profile.displayName}
                referrerPolicy="no-referrer"
                className="h-16 w-16 rounded-2xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
              />
            ) : (
              <div className="h-16 w-16 rounded-2xl bg-teal-600/15 text-teal-700 dark:text-teal-300 flex items-center justify-center text-xl font-bold shrink-0">
                {(profile?.displayName || 'U').slice(0, 1).toUpperCase()}
              </div>
            )}
            <div className="min-w-0 space-y-0.5">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 truncate">
                {profile?.displayName || 'Account Holder'}
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 truncate">
                {profile?.email}
              </p>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400 pt-1">
                {profile?.occupation && (
                  <span className="inline-flex items-center gap-1">
                    <Briefcase className="h-3.5 w-3.5" />
                    {profile.occupation}
                  </span>
                )}
                {profile?.location && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" />
                    {profile.location}
                  </span>
                )}
                {profile?.phone && (
                  <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                    <Phone className="h-3.5 w-3.5" />
                    {profile.phone}
                  </span>
                )}
                {memberSince && <span>Member since {memberSince}</span>}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setLogoutConfirmOpen(true)}
            className="min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 px-4 py-2 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap self-start sm:self-center"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign Out</span>
          </button>
        </div>

        {/* Live Account Financial Snapshot */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-5 border-t border-slate-100 dark:border-slate-800/80">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Lifetime Net</p>
            <p className="mt-1 text-base font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100 truncate">
              {formatMoney(lifetimeStats.net, activeCurrency)}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Ledger Entries</p>
            <p className="mt-1 text-base font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {transactions.length}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Budgets & Bills</p>
            <p className="mt-1 text-base font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {budgets.length} · {lifetimeStats.activeRecurring} active
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Goals Completed</p>
            <p className="mt-1 text-base font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {lifetimeStats.completedGoals} / {goals.length}
            </p>
          </div>
        </div>
      </ScrollReveal>

      {/* Personal & Financial Preferences Form */}
      <ScrollReveal
        delay={0.04}
        className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6"
      >
        <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-1">
          Personal Details & Financial Defaults
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-5">
          Details appear on your exported PDF statements and sync live across devices.
        </p>

        <form onSubmit={handleSave} className="space-y-5">
          {error && (
            <div
              role="alert"
              className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300"
            >
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="profile-name"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
              >
                Display Name
              </label>
              <input
                id="profile-name"
                type="text"
                required
                maxLength={SCHEMA_LIMITS.DISPLAY_NAME_MAX}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500"
              />
            </div>

            <div>
              <label
                htmlFor="profile-occupation"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
              >
                Occupation / Role
              </label>
              <input
                id="profile-occupation"
                type="text"
                maxLength={SCHEMA_LIMITS.OCCUPATION_MAX}
                value={occupation}
                onChange={(e) => setOccupation(e.target.value)}
                placeholder="e.g., Software Engineer"
                className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500"
              />
            </div>

            <div>
              <label
                htmlFor="profile-phone"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
              >
                Phone Number (optional)
              </label>
              <input
                id="profile-phone"
                type="tel"
                maxLength={SCHEMA_LIMITS.PHONE_MAX}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+880 1XXX-XXXXXX"
                className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500"
              />
            </div>

            <div>
              <label
                htmlFor="profile-location"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
              >
                City / Location (optional)
              </label>
              <input
                id="profile-location"
                type="text"
                maxLength={SCHEMA_LIMITS.LOCATION_MAX}
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g., Dhaka, Bangladesh"
                className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 dark:border-slate-800/80 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="profile-currency"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
              >
                Display Currency
              </label>
              <select
                id="profile-currency"
                value={currency}
                onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500"
              >
                {(Object.keys(CURRENCIES) as CurrencyCode[]).map((code) => (
                  <option key={code} value={code}>
                    {CURRENCIES[code].symbol} — {CURRENCIES[code].label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="profile-payment"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
              >
                Default Payment Method
              </label>
              <select
                id="profile-payment"
                value={defaultPaymentMethod}
                onChange={(e) => setDefaultPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500"
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="profile-income-target"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
              >
                Monthly Income Benchmark ({CURRENCIES[currency].symbol})
              </label>
              <input
                id="profile-income-target"
                type="number"
                step="0.01"
                min="0"
                max={SCHEMA_LIMITS.AMOUNT_MAX}
                value={monthlyIncomeTarget}
                onChange={(e) => setMonthlyIncomeTarget(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500"
              />
            </div>

            <div>
              <label
                htmlFor="profile-savings-pct"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
              >
                Monthly Savings Target (%)
              </label>
              <input
                id="profile-savings-pct"
                type="number"
                step="1"
                min="0"
                max="100"
                value={monthlySavingsTargetPct}
                onChange={(e) => setMonthlySavingsTargetPct(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white px-5 py-2 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              {saving ? 'Saving...' : 'Save Profile'}
            </button>
          </div>
        </form>
      </ScrollReveal>

      {/* Appearance & Statements Export */}
      <ScrollReveal
        delay={0.08}
        className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Appearance
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Synced automatically to your Firebase profile across devices.
            </p>
          </div>

          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => handleThemeSwitch('light')}
              className={`min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                profile?.theme !== 'dark'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Sun className="h-3.5 w-3.5" />
              Light
            </button>
            <button
              type="button"
              onClick={() => handleThemeSwitch('dark')}
              className={`min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                profile?.theme === 'dark'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Moon className="h-3.5 w-3.5" />
              Dark
            </button>
          </div>
        </div>

        <div className="pt-5 border-t border-slate-100 dark:border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Financial Statements & Data Export
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Download monthly, yearly, or custom-range PDF statements or export your raw CSV ledger.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenReportModal}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white px-4 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <FileDown className="h-3.5 w-3.5" />
              <span>PDF / Print Report</span>
            </button>
            <button
              type="button"
              onClick={() => exportTransactionsCsv(transactions, activeCurrency)}
              disabled={transactions.length === 0}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>
      </ScrollReveal>

      {/* Sign Out Confirmation Modal */}
      <AnimatePresence>
        {logoutConfirmOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setLogoutConfirmOpen(false)}
              className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              role="dialog"
              aria-modal="true"
              aria-labelledby="signout-title"
              className="relative z-10 w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4"
            >
              <h3
                id="signout-title"
                className="text-base font-semibold text-slate-900 dark:text-slate-100"
              >
                Sign out of your account?
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Your ledger remains synced in Firebase and will reload automatically when you sign back in.
              </p>
              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setLogoutConfirmOpen(false)}
                  className="min-h-[42px] rounded-xl px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    setLogoutConfirmOpen(false);
                    await onSignOut();
                  }}
                  className="min-h-[42px] rounded-xl bg-red-600 hover:bg-red-700 text-white px-4 py-2 text-sm font-semibold cursor-pointer"
                >
                  Sign Out
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
