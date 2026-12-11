import { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  FileDown,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  formatCompactMoney,
  formatDisplayDate,
  formatMoney,
  getBudgetSpent,
  getTodayIso,
} from '../lib/format';
import type {
  ActiveTab,
  BudgetPlanRecord,
  CurrencyCode,
  RecurringItemRecord,
  SavingsGoalRecord,
  TransactionRecord,
} from '../types/finance';
import { ScrollReveal } from './ScrollReveal';

interface OverviewViewProps {
  transactions: TransactionRecord[];
  budgets: BudgetPlanRecord[];
  goals: SavingsGoalRecord[];
  recurringItems: RecurringItemRecord[];
  currency: CurrencyCode;
  monthlyIncomeTarget: number;
  monthlySavingsTargetPct: number;
  loading: boolean;
  onNavigate: (tab: ActiveTab) => void;
  onNewTransaction: () => void;
  onOpenReportModal: () => void;
  onEditTransaction: (tx: TransactionRecord) => void;
  onDeleteTransaction: (tx: TransactionRecord) => void;
  onPostRecurringNow: (item: RecurringItemRecord) => Promise<void>;
}

const CHART_PALETTE = ['#0D9488', '#2563EB', '#D97706', '#7C3AED', '#E11D48', '#64748B'];

export function OverviewView({
  transactions,
  budgets,
  goals,
  recurringItems,
  currency,
  monthlyIncomeTarget,
  monthlySavingsTargetPct,
  loading,
  onNavigate,
  onNewTransaction,
  onOpenReportModal,
  onEditTransaction,
  onDeleteTransaction,
  onPostRecurringNow,
}: OverviewViewProps) {
  const [periodScope, setPeriodScope] = useState<'thisMonth' | 'allTime'>('thisMonth');
  const [postingId, setPostingId] = useState<string | null>(null);

  const scopedTransactions = useMemo(() => {
    if (periodScope === 'allTime') return transactions;
    const now = new Date();
    const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    return transactions.filter((t) => t.date.startsWith(ym));
  }, [transactions, periodScope]);

  const metrics = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const tx of scopedTransactions) {
      if (tx.type === 'income') income += tx.amount;
      else expense += tx.amount;
    }
    const net = income - expense;
    const savingsRate = income > 0 ? Math.max(-100, Math.min(100, (net / income) * 100)) : 0;

    const now = new Date();
    const daysElapsed =
      periodScope === 'thisMonth'
        ? Math.max(1, now.getDate())
        : Math.max(
            1,
            new Set(scopedTransactions.filter((t) => t.type === 'expense').map((t) => t.date))
              .size || 1
          );
    const avgDailySpend = expense / daysElapsed;

    return { income, expense, net, savingsRate, avgDailySpend };
  }, [scopedTransactions, periodScope]);

  const cashflowSeries = useMemo(() => {
    const map = new Map<string, { label: string; income: number; expense: number }>();
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-US', { month: 'short' });
      map.set(key, { label, income: 0, expense: 0 });
    }
    for (const tx of transactions) {
      const key = tx.date.slice(0, 7);
      const bucket = map.get(key);
      if (bucket) {
        if (tx.type === 'income') bucket.income += tx.amount;
        else bucket.expense += tx.amount;
      }
    }
    return Array.from(map.values());
  }, [transactions]);

  const categoryBreakdown = useMemo(() => {
    const totals = new Map<string, number>();
    for (const tx of scopedTransactions) {
      if (tx.type === 'expense') {
        totals.set(tx.category, (totals.get(tx.category) || 0) + tx.amount);
      }
    }
    const sorted = Array.from(totals.entries())
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);

    if (sorted.length <= 5) return sorted;
    const topFive = sorted.slice(0, 5);
    const otherSum = sorted.slice(5).reduce((sum, item) => sum + item.value, 0);
    return [...topFive, { name: 'Other', value: otherSum }];
  }, [scopedTransactions]);

  const upcomingBills = useMemo(() => {
    return recurringItems
      .filter((item) => item.active)
      .sort((a, b) => a.nextDueDate.localeCompare(b.nextDueDate))
      .slice(0, 3);
  }, [recurringItems]);

  const recentTransactions = useMemo(() => transactions.slice(0, 6), [transactions]);
  const todayIso = getTodayIso();

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-28 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 animate-pulse"
            />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 h-80 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 animate-pulse" />
          <div className="lg:col-span-4 h-80 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 animate-pulse" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 lg:space-y-8">
      {/* Scope & Quick Statement Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm text-slate-600 dark:text-slate-400">
          {periodScope === 'thisMonth' ? 'Current month live summary' : 'All-time live ledger'}
          <span aria-hidden="true" className="mx-2 text-slate-300 dark:text-slate-700">
            ·
          </span>
          <span className="font-mono tabular-nums">
            {scopedTransactions.length}{' '}
            {scopedTransactions.length === 1 ? 'entry' : 'entries'}
          </span>
          {categoryBreakdown.length > 0 && (
            <>
              <span aria-hidden="true" className="hidden sm:inline mx-2 text-slate-300 dark:text-slate-700">
                ·
              </span>
              <span className="hidden sm:inline font-mono tabular-nums">
                Avg spend {formatMoney(metrics.avgDailySpend, currency)}/day
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenReportModal}
            className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
          >
            <FileDown className="h-3.5 w-3.5" />
            <span>Monthly PDF</span>
          </button>

          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800/90">
            <button
              type="button"
              onClick={() => setPeriodScope('thisMonth')}
              className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                periodScope === 'thisMonth'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              This Month
            </button>
            <button
              type="button"
              onClick={() => setPeriodScope('allTime')}
              className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                periodScope === 'allTime'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              All Time
            </button>
          </div>
        </div>
      </div>

      {/* Clean Real-Time Empty State */}
      {transactions.length === 0 && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5">
          <div className="space-y-1.5 max-w-lg">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Your real-time ledger is ready
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Log your first income or expense entry to see live cashflow charts, budget tracking, and downloadable monthly PDF statements.
            </p>
          </div>
          <button
            type="button"
            onClick={onNewTransaction}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white px-5 py-2.5 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap self-start sm:self-center shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>Log First Entry</span>
          </button>
        </div>
      )}

      {/* 4-Column KPI Strip */}
      <section aria-label="Financial Overview" className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Net Balance</p>
          <p
            className={`mt-2 text-xl sm:text-2xl font-semibold font-mono tabular-nums tracking-tight truncate ${
              metrics.net >= 0
                ? 'text-slate-900 dark:text-slate-50'
                : 'text-red-600 dark:text-red-400'
            }`}
          >
            {formatMoney(metrics.net, currency)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            {metrics.net >= 0 ? 'Positive cashflow' : 'Net deficit'}
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Income</p>
            <ArrowDownLeft className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          </div>
          <p className="mt-2 text-xl sm:text-2xl font-semibold font-mono tabular-nums tracking-tight text-emerald-700 dark:text-emerald-400 truncate">
            {formatMoney(metrics.income, currency)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 truncate">
            {monthlyIncomeTarget > 0 && periodScope === 'thisMonth'
              ? `${Math.min(999, Math.round((metrics.income / monthlyIncomeTarget) * 100))}% of target`
              : 'Live inflows'}
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Expenses</p>
            <ArrowUpRight className="h-4 w-4 text-red-600 dark:text-red-400 shrink-0" />
          </div>
          <p className="mt-2 text-xl sm:text-2xl font-semibold font-mono tabular-nums tracking-tight text-red-600 dark:text-red-400 truncate">
            {formatMoney(metrics.expense, currency)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 truncate">
            {categoryBreakdown[0] ? `Top: ${categoryBreakdown[0].name}` : 'Live outflows'}
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Savings Rate</p>
          <p className="mt-2 text-xl sm:text-2xl font-semibold font-mono tabular-nums tracking-tight text-slate-900 dark:text-slate-50">
            {metrics.savingsRate.toFixed(1)}%
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            {metrics.income > 0
              ? metrics.savingsRate >= monthlySavingsTargetPct
                ? `Above ${monthlySavingsTargetPct}% target`
                : `Target: ${monthlySavingsTargetPct}%`
              : 'Add income to calculate'}
          </p>
        </div>
      </section>

      {/* Analytics Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <ScrollReveal className="lg:col-span-8 flex flex-col rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                6-Month Cashflow
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Real-time monthly comparison of income and expenses
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-600 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-teal-600" />
                Income
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-slate-400 dark:bg-slate-500" />
                Expense
              </span>
            </div>
          </div>

          <div className="h-64 sm:h-72 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={200}>
              <BarChart data={cashflowSeries} margin={{ top: 6, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#94A3B8" strokeOpacity={0.2} />
                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#64748B', fontSize: 12 }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#64748B', fontSize: 11 }}
                  tickFormatter={(v) => formatCompactMoney(Number(v), currency)}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(148, 163, 184, 0.1)' }}
                  contentStyle={{
                    borderRadius: 12,
                    border: '1px solid rgba(148, 163, 184, 0.25)',
                    backgroundColor: '#0F172A',
                    color: '#F8FAFC',
                    fontSize: 12,
                  }}
                  formatter={(value) => formatMoney(Number(value), currency)}
                />
                <Bar dataKey="income" name="Income" fill="#0D9488" radius={[6, 6, 0, 0]} maxBarSize={28} />
                <Bar dataKey="expense" name="Expense" fill="#94A3B8" radius={[6, 6, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ScrollReveal>

        <ScrollReveal
          delay={0.05}
          className="lg:col-span-4 flex flex-col rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6"
        >
          <div className="mb-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Expense Breakdown
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Top spending categories
            </p>
          </div>

          {categoryBreakdown.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-10">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                No expenses recorded for this period.
              </p>
            </div>
          ) : (
            <div className="flex-1 flex flex-col justify-between gap-4">
              <div className="h-44 w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={160}>
                  <PieChart>
                    <Pie
                      data={categoryBreakdown}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={48}
                      outerRadius={72}
                      paddingAngle={2}
                      stroke="none"
                    >
                      {categoryBreakdown.map((entry, idx) => (
                        <Cell key={entry.name} fill={CHART_PALETTE[idx % CHART_PALETTE.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        borderRadius: 12,
                        border: '1px solid rgba(148, 163, 184, 0.25)',
                        backgroundColor: '#0F172A',
                        color: '#F8FAFC',
                        fontSize: 12,
                      }}
                      formatter={(value) => formatMoney(Number(value), currency)}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <ul className="space-y-2">
                {categoryBreakdown.map((item, idx) => {
                  const pct = metrics.expense > 0 ? Math.round((item.value / metrics.expense) * 100) : 0;
                  return (
                    <li key={item.name} className="flex items-center justify-between text-xs gap-2">
                      <span className="flex items-center gap-2 min-w-0 text-slate-700 dark:text-slate-300">
                        <span
                          className="h-2.5 w-2.5 rounded-xs shrink-0"
                          style={{ backgroundColor: CHART_PALETTE[idx % CHART_PALETTE.length] }}
                        />
                        <span className="truncate">{item.name}</span>
                      </span>
                      <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100 shrink-0">
                        {formatMoney(item.value, currency)} · {pct}%
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </ScrollReveal>
      </div>

      {/* Bottom Split: Recent Transactions + Upcoming Bills / Budgets / Goals */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <ScrollReveal className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3 mb-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Recent Transactions
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('transactions')}
              className="inline-flex items-center gap-1 text-xs font-medium text-teal-600 dark:text-teal-400 hover:underline cursor-pointer whitespace-nowrap"
            >
              <span>View all</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {recentTransactions.length === 0 ? (
            <div className="py-10 text-center space-y-3">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                No transactions yet. Record an entry to populate your live ledger.
              </p>
              <button
                type="button"
                onClick={onNewTransaction}
                className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white px-4 py-2 text-xs font-semibold transition-colors cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                Add Transaction
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {recentTransactions.map((tx) => (
                <div
                  key={tx.id}
                  className="py-3.5 flex items-center justify-between gap-3 group"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {tx.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                      <span>{tx.category}</span>
                      <span aria-hidden="true" className="mx-1.5">·</span>
                      <span>{formatDisplayDate(tx.date)}</span>
                      <span aria-hidden="true" className="mx-1.5">·</span>
                      <span className="capitalize">{tx.type}</span>
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`text-sm font-semibold font-mono tabular-nums ${
                        tx.type === 'income'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : '-'}
                      {formatMoney(tx.amount, currency)}
                    </span>

                    <div className="flex items-center gap-0.5 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100 transition-opacity">
                      <button
                        type="button"
                        onClick={() => onEditTransaction(tx)}
                        aria-label={`Edit ${tx.title}`}
                        className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteTransaction(tx)}
                        aria-label={`Delete ${tx.title}`}
                        className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </ScrollReveal>

        <div className="lg:col-span-5 space-y-6">
          {/* Upcoming Recurring Bills */}
          <ScrollReveal className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3 mb-4">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Upcoming Schedules
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('recurring')}
                className="inline-flex items-center gap-1 text-xs font-medium text-teal-600 dark:text-teal-400 hover:underline cursor-pointer whitespace-nowrap"
              >
                <span>Manage</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {upcomingBills.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400 py-3">
                No active recurring bills or scheduled income yet.
              </p>
            ) : (
              <div className="space-y-3">
                {upcomingBills.map((item) => {
                  const isDue = item.nextDueDate <= todayIso;
                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 py-1"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                          {item.title}
                        </p>
                        <p
                          className={`text-xs ${
                            isDue
                              ? 'text-amber-600 dark:text-amber-400 font-medium'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {isDue ? 'Due now' : formatDisplayDate(item.nextDueDate)} · {item.cadence}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-xs font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-200">
                          {formatMoney(item.amount, currency)}
                        </span>
                        <button
                          type="button"
                          disabled={postingId === item.id}
                          onClick={async () => {
                            setPostingId(item.id);
                            try {
                              await onPostRecurringNow(item);
                            } finally {
                              setPostingId(null);
                            }
                          }}
                          aria-label={`Log ${item.title} now`}
                          className="min-h-[32px] inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-teal-600 hover:text-white text-slate-700 dark:text-slate-200 px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer"
                        >
                          <Check className="h-3 w-3" />
                          <span>Log</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </ScrollReveal>

          {/* Active Budgets */}
          <ScrollReveal
            delay={0.04}
            className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6"
          >
            <div className="flex items-center justify-between gap-3 mb-4">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Active Budgets
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('budgets')}
                className="inline-flex items-center gap-1 text-xs font-medium text-teal-600 dark:text-teal-400 hover:underline cursor-pointer whitespace-nowrap"
              >
                <span>Manage</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {budgets.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400 py-3">
                No active budgets configured. Create a spending plan to monitor limits.
              </p>
            ) : (
              <div className="space-y-4">
                {budgets.slice(0, 3).map((b) => {
                  const { spent } = getBudgetSpent(b, transactions);
                  const ratio = b.amount > 0 ? Math.min(100, (spent / b.amount) * 100) : 0;
                  const isOver = spent > b.amount;
                  const isWarn = !isOver && ratio >= 80;
                  return (
                    <div key={b.id} className="space-y-2">
                      <div className="flex items-baseline justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                            {b.name}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {b.category === 'All' ? 'All expenses' : b.category} ·{' '}
                            {isOver ? 'Over budget' : isWarn ? 'Near limit' : 'On track'}
                          </p>
                        </div>
                        <span className="text-xs font-mono tabular-nums text-slate-700 dark:text-slate-300 shrink-0">
                          {formatMoney(spent, currency)} / {formatMoney(b.amount, currency)}
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            isOver
                              ? 'bg-red-600'
                              : isWarn
                                ? 'bg-amber-500'
                                : 'bg-teal-600'
                          }`}
                          style={{ width: `${ratio}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </ScrollReveal>

          {/* Savings Goals */}
          <ScrollReveal
            delay={0.08}
            className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6"
          >
            <div className="flex items-center justify-between gap-3 mb-4">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Savings Goals
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('goals')}
                className="inline-flex items-center gap-1 text-xs font-medium text-teal-600 dark:text-teal-400 hover:underline cursor-pointer whitespace-nowrap"
              >
                <span>View goals</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {goals.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400 py-3">
                Set a savings milestone to track progress toward major targets.
              </p>
            ) : (
              <div className="space-y-4">
                {goals.slice(0, 3).map((g) => {
                  const pct =
                    g.targetAmount > 0
                      ? Math.min(100, Math.round((g.currentAmount / g.targetAmount) * 100))
                      : 0;
                  return (
                    <div key={g.id} className="space-y-2">
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                          {g.name}
                        </p>
                        <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400 shrink-0">
                          {pct}% · {formatMoney(g.currentAmount, currency)}
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            g.status === 'completed' ? 'bg-emerald-600' : 'bg-teal-600'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </ScrollReveal>
        </div>
      </div>
    </div>
  );
}
