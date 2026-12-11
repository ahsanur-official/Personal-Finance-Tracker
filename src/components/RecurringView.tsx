import { useMemo, useState } from 'react';
import { Check, Pause, Pencil, Play, Plus, Trash2 } from 'lucide-react';
import { formatDisplayDate, formatMoney, getTodayIso } from '../lib/format';
import type { CurrencyCode, RecurringItemRecord } from '../types/finance';
import { ScrollReveal } from './ScrollReveal';

interface RecurringViewProps {
  items: RecurringItemRecord[];
  currency: CurrencyCode;
  loading: boolean;
  onCreateItem: () => void;
  onEditItem: (item: RecurringItemRecord) => void;
  onToggleActive: (item: RecurringItemRecord) => Promise<void>;
  onPostNow: (item: RecurringItemRecord) => Promise<void>;
  onDeleteItem: (item: RecurringItemRecord) => void;
}

function normalizeMonthly(amount: number, cadence: RecurringItemRecord['cadence']): number {
  if (cadence === 'weekly') return (amount * 52) / 12;
  if (cadence === 'yearly') return amount / 12;
  return amount;
}

function getDueStatus(nextDueDate: string, active: boolean): { text: string; tone: 'overdue' | 'soon' | 'normal' } {
  if (!active) return { text: 'Paused', tone: 'normal' };
  const today = getTodayIso();
  if (nextDueDate < today) return { text: 'Overdue', tone: 'overdue' };
  if (nextDueDate === today) return { text: 'Due today', tone: 'soon' };
  const [y, m, d] = nextDueDate.split('-').map(Number);
  const due = new Date(y, (m || 1) - 1, d || 1);
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const diffDays = Math.ceil((due.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays <= 5) return { text: `Due in ${diffDays}d`, tone: 'soon' };
  return { text: `Due ${formatDisplayDate(nextDueDate)}`, tone: 'normal' };
}

export function RecurringView({
  items,
  currency,
  loading,
  onCreateItem,
  onEditItem,
  onToggleActive,
  onPostNow,
  onDeleteItem,
}: RecurringViewProps) {
  const [postingId, setPostingId] = useState<string | null>(null);

  const summary = useMemo(() => {
    let monthlyBills = 0;
    let monthlyIncome = 0;
    let activeCount = 0;
    for (const item of items) {
      if (!item.active) continue;
      activeCount += 1;
      const monthly = normalizeMonthly(item.amount, item.cadence);
      if (item.type === 'expense') monthlyBills += monthly;
      else monthlyIncome += monthly;
    }
    return { monthlyBills, monthlyIncome, activeCount };
  }, [items]);

  const handleLogNow = async (item: RecurringItemRecord) => {
    setPostingId(item.id);
    try {
      await onPostNow(item);
    } finally {
      setPostingId(null);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-24 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 animate-pulse"
            />
          ))}
        </div>
        <div className="h-64 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Track recurring bills, subscriptions, and salary cycles, and post them to your ledger in one click.
        </p>
        <button
          type="button"
          onClick={onCreateItem}
          className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white px-4 py-2 text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          <span>New Schedule</span>
        </button>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Estimated Monthly Bills
          </p>
          <p className="mt-2 text-xl sm:text-2xl font-semibold font-mono tabular-nums text-red-600 dark:text-red-400">
            {formatMoney(summary.monthlyBills, currency)}
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Estimated Monthly Income
          </p>
          <p className="mt-2 text-xl sm:text-2xl font-semibold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
            {formatMoney(summary.monthlyIncome, currency)}
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Active Schedules
          </p>
          <p className="mt-2 text-xl sm:text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-50">
            {summary.activeCount} / {items.length}
          </p>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-10 text-center space-y-3">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            No recurring bills or income yet
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Add rent, utilities, subscriptions, or monthly salary to monitor upcoming due dates and log entries quickly.
          </p>
          <button
            type="button"
            onClick={onCreateItem}
            className="mt-2 min-h-[44px] inline-flex items-center gap-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white px-5 py-2.5 text-sm font-semibold transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Add First Schedule
          </button>
        </div>
      ) : (
        <ScrollReveal className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800/80">
          {items.map((item) => {
            const due = getDueStatus(item.nextDueDate, item.active);
            return (
              <div
                key={item.id}
                className={`p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  !item.active ? 'opacity-65' : ''
                }`}
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {item.title}
                    </h3>
                    <span
                      className={`text-xs font-medium ${
                        due.tone === 'overdue'
                          ? 'text-red-600 dark:text-red-400'
                          : due.tone === 'soon'
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      · {due.text}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {item.category}
                    <span aria-hidden="true" className="mx-1.5">·</span>
                    <span className="capitalize">{item.cadence}</span>
                    <span aria-hidden="true" className="mx-1.5">·</span>
                    <span className="capitalize">{item.type}</span>
                    {item.note && (
                      <>
                        <span aria-hidden="true" className="mx-1.5">·</span>
                        <span>{item.note}</span>
                      </>
                    )}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between sm:justify-end gap-3 shrink-0">
                  <span
                    className={`text-base font-semibold font-mono tabular-nums ${
                      item.type === 'income'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    {item.type === 'income' ? '+' : '-'}
                    {formatMoney(item.amount, currency)}
                  </span>

                  <div className="flex items-center gap-1.5">
                    {item.active && (
                      <button
                        type="button"
                        onClick={() => handleLogNow(item)}
                        disabled={postingId === item.id}
                        className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>{postingId === item.id ? 'Logging...' : 'Log Now'}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onToggleActive(item)}
                      aria-label={item.active ? `Pause ${item.title}` : `Resume ${item.title}`}
                      className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      {item.active ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                    </button>

                    <button
                      type="button"
                      onClick={() => onEditItem(item)}
                      aria-label={`Edit ${item.title}`}
                      className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteItem(item)}
                      aria-label={`Delete ${item.title}`}
                      className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-slate-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </ScrollReveal>
      )}
    </div>
  );
}
