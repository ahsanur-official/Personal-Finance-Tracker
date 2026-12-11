import { useState } from 'react';
import { Pencil, Plus, PlusCircle, Trash2 } from 'lucide-react';
import {
  formatDisplayDate,
  formatMoney,
  getBudgetDurationDays,
  getBudgetSpent,
} from '../lib/format';
import {
  BUDGET_PERIODS,
  type BudgetPlanRecord,
  type CurrencyCode,
  type TransactionRecord,
} from '../types/finance';
import { ScrollReveal } from './ScrollReveal';

interface BudgetsViewProps {
  budgets: BudgetPlanRecord[];
  transactions: TransactionRecord[];
  currency: CurrencyCode;
  loading: boolean;
  onCreateBudget: () => void;
  onEditBudget: (budget: BudgetPlanRecord) => void;
  onTopUpBudget: (budget: BudgetPlanRecord, addAmount: number) => Promise<void>;
  onDeleteBudget: (budget: BudgetPlanRecord) => void;
}

export function BudgetsView({
  budgets,
  transactions,
  currency,
  loading,
  onCreateBudget,
  onEditBudget,
  onTopUpBudget,
  onDeleteBudget,
}: BudgetsViewProps) {
  const [topUpId, setTopUpId] = useState<string | null>(null);
  const [topUpValue, setTopUpValue] = useState('');
  const [submittingTopUp, setSubmittingTopUp] = useState(false);

  const periodLabel = (b: BudgetPlanRecord) => {
    if (b.period === 'custom') return `${b.customDays ?? 10} Days`;
    return BUDGET_PERIODS.find((p) => p.value === b.period)?.label ?? b.period;
  };

  const handleTopUpSubmit = async (budget: BudgetPlanRecord, e: React.FormEvent) => {
    e.preventDefault();
    const added = parseFloat(topUpValue);
    if (!Number.isFinite(added) || added <= 0) return;
    setSubmittingTopUp(true);
    try {
      await onTopUpBudget(budget, added);
      setTopUpId(null);
      setTopUpValue('');
    } finally {
      setSubmittingTopUp(false);
    }
  };

  if (loading) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {[1, 2].map((i) => (
          <div
            key={i}
            className="h-64 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 animate-pulse"
          />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Track spending ceilings across 7-day, 15-day, monthly, yearly, or custom windows.
        </p>
        <button
          type="button"
          onClick={onCreateBudget}
          className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white px-4 py-2 text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          <span>New Budget</span>
        </button>
      </div>

      {budgets.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-10 text-center space-y-3">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            No budgets configured
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Create an overall or category-specific spending cap to monitor expenses and daily remaining allowance automatically.
          </p>
          <button
            type="button"
            onClick={onCreateBudget}
            className="mt-2 min-h-[44px] inline-flex items-center gap-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white px-5 py-2.5 text-sm font-semibold transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Create First Budget
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {budgets.map((budget, index) => {
            const { spent, matched, daysLeft } = getBudgetSpent(budget, transactions);
            const remaining = budget.amount - spent;
            const pct = budget.amount > 0 ? Math.round((spent / budget.amount) * 100) : 0;
            const barWidth = Math.min(100, pct);
            const isOver = spent > budget.amount;
            const isWarn = !isOver && pct >= 80;
            const totalDays = getBudgetDurationDays(budget);
            const safeDaily = daysLeft > 0 && remaining > 0 ? remaining / daysLeft : 0;

            return (
              <ScrollReveal
                key={budget.id}
                delay={index * 0.04}
                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6 flex flex-col justify-between gap-5"
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {budget.name}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        {budget.category === 'All' ? 'All expenses' : budget.category}
                        <span aria-hidden="true" className="mx-1.5">·</span>
                        {periodLabel(budget)} ({totalDays}d)
                        <span aria-hidden="true" className="mx-1.5">·</span>
                        Started {formatDisplayDate(budget.startDate)}
                      </p>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onEditBudget(budget)}
                        aria-label={`Edit ${budget.name}`}
                        className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteBudget(budget)}
                        aria-label={`Delete ${budget.name}`}
                        className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Spend vs Ceiling */}
                  <div className="space-y-2">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-50">
                        {formatMoney(spent, currency)}
                      </span>
                      <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        of {formatMoney(budget.amount, currency)} ({pct}%)
                      </span>
                    </div>

                    <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          isOver ? 'bg-red-600' : isWarn ? 'bg-amber-500' : 'bg-teal-600'
                        }`}
                        style={{ width: `${barWidth}%` }}
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-0.5">
                      <span
                        className={
                          isOver
                            ? 'font-medium text-red-600 dark:text-red-400'
                            : isWarn
                              ? 'font-medium text-amber-600 dark:text-amber-400'
                              : 'font-medium text-teal-700 dark:text-teal-400'
                        }
                      >
                        {isOver
                          ? `Over limit by ${formatMoney(Math.abs(remaining), currency)}`
                          : `${formatMoney(remaining, currency)} remaining`}
                      </span>
                      <span className="text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                        {daysLeft > 0
                          ? `${daysLeft}d left · ${formatMoney(safeDaily, currency)}/day`
                          : 'Period ended'}
                      </span>
                    </div>
                  </div>

                  {/* Quick Add Budget Top-up */}
                  {topUpId === budget.id ? (
                    <form
                      onSubmit={(e) => handleTopUpSubmit(budget, e)}
                      className="flex items-center gap-2 pt-1"
                    >
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        required
                        value={topUpValue}
                        onChange={(e) => setTopUpValue(e.target.value)}
                        placeholder="Add amount"
                        className="flex-1 min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-950 px-3 py-1.5 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-500"
                      />
                      <button
                        type="submit"
                        disabled={submittingTopUp}
                        className="min-h-[40px] rounded-xl bg-teal-600 hover:bg-teal-700 text-white px-3.5 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap"
                      >
                        Add
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setTopUpId(null);
                          setTopUpValue('');
                        }}
                        className="min-h-[40px] rounded-xl px-3 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </form>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setTopUpId(budget.id);
                        setTopUpValue('');
                      }}
                      className="min-h-[38px] inline-flex items-center gap-1.5 text-xs font-medium text-teal-600 dark:text-teal-400 hover:underline cursor-pointer"
                    >
                      <PlusCircle className="h-4 w-4" />
                      <span>Add Funds to Limit</span>
                    </button>
                  )}
                </div>

                {/* Matched Expenses Breakdown */}
                <div className="pt-4 border-t border-slate-100 dark:border-slate-800/80">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2.5">
                    Matched expenses ({matched.length})
                  </p>
                  {matched.length === 0 ? (
                    <p className="text-xs text-slate-400 dark:text-slate-500">
                      No expenses recorded within this window yet.
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {matched.slice(0, 4).map((tx) => (
                        <li
                          key={tx.id}
                          className="flex items-center justify-between gap-2 text-xs"
                        >
                          <span className="text-slate-700 dark:text-slate-300 truncate">
                            {tx.title} · {formatDisplayDate(tx.date)}
                          </span>
                          <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100 shrink-0">
                            -{formatMoney(tx.amount, currency)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </ScrollReveal>
            );
          })}
        </div>
      )}
    </div>
  );
}
