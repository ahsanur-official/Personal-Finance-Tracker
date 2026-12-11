import { useState } from 'react';
import { CheckCircle2, Pencil, Plus, PlusCircle, Trash2 } from 'lucide-react';
import { formatDisplayDate, formatMoney } from '../lib/format';
import type { CurrencyCode, SavingsGoalRecord } from '../types/finance';
import { ScrollReveal } from './ScrollReveal';

interface GoalsViewProps {
  goals: SavingsGoalRecord[];
  currency: CurrencyCode;
  loading: boolean;
  onCreateGoal: () => void;
  onEditGoal: (goal: SavingsGoalRecord) => void;
  onContributeGoal: (goal: SavingsGoalRecord, addAmount: number) => Promise<void>;
  onDeleteGoal: (goal: SavingsGoalRecord) => void;
}

export function GoalsView({
  goals,
  currency,
  loading,
  onCreateGoal,
  onEditGoal,
  onContributeGoal,
  onDeleteGoal,
}: GoalsViewProps) {
  const [contributingId, setContributingId] = useState<string | null>(null);
  const [amountInput, setAmountInput] = useState('');
  const [saving, setSaving] = useState(false);

  const handleContribute = async (goal: SavingsGoalRecord, e: React.FormEvent) => {
    e.preventDefault();
    const added = parseFloat(amountInput);
    if (!Number.isFinite(added) || added <= 0) return;
    setSaving(true);
    try {
      await onContributeGoal(goal, added);
      setContributingId(null);
      setAmountInput('');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-52 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 animate-pulse"
          />
        ))}
      </div>
    );
  }

  const totalSaved = goals.reduce((s, g) => s + g.currentAmount, 0);
  const totalTarget = goals.reduce((s, g) => s + g.targetAmount, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="text-sm text-slate-600 dark:text-slate-400">
          {goals.length > 0 ? (
            <>
              <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                {formatMoney(totalSaved, currency)}
              </span>{' '}
              saved across {goals.length} {goals.length === 1 ? 'goal' : 'goals'}
              <span aria-hidden="true" className="mx-2">·</span>
              <span className="font-mono tabular-nums">
                Target {formatMoney(totalTarget, currency)}
              </span>
            </>
          ) : (
            'Set financial milestones and track contributions over time.'
          )}
        </div>

        <button
          type="button"
          onClick={onCreateGoal}
          className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white px-4 py-2 text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          <span>New Goal</span>
        </button>
      </div>

      {goals.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-10 text-center space-y-3">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            No savings goals yet
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Define an emergency reserve, travel fund, or purchase milestone and log contributions as you progress.
          </p>
          <button
            type="button"
            onClick={onCreateGoal}
            className="mt-2 min-h-[44px] inline-flex items-center gap-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white px-5 py-2.5 text-sm font-semibold transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Create First Goal
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {goals.map((goal, idx) => {
            const pct =
              goal.targetAmount > 0
                ? Math.min(100, Math.round((goal.currentAmount / goal.targetAmount) * 100))
                : 0;
            const remaining = Math.max(0, goal.targetAmount - goal.currentAmount);
            const isCompleted = goal.status === 'completed';

            return (
              <ScrollReveal
                key={goal.id}
                delay={idx * 0.04}
                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6 flex flex-col justify-between gap-5"
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {goal.name}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        Target {formatDisplayDate(goal.targetDate)}
                        <span aria-hidden="true" className="mx-1.5">·</span>
                        <span
                          className={
                            isCompleted
                              ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                              : ''
                          }
                        >
                          {isCompleted ? 'Completed' : 'In progress'}
                        </span>
                      </p>
                    </div>

                    <div className="flex items-center gap-0.5 shrink-0">
                      {!isCompleted && (
                        <button
                          type="button"
                          onClick={() => onEditGoal(goal)}
                          aria-label={`Edit ${goal.name}`}
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onDeleteGoal(goal)}
                        aria-label={`Delete ${goal.name}`}
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-50">
                        {formatMoney(goal.currentAmount, currency)}
                      </span>
                      <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {pct}%
                      </span>
                    </div>

                    <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          isCompleted ? 'bg-emerald-600' : 'bg-teal-600'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                      {isCompleted
                        ? `Goal reached (${formatMoney(goal.targetAmount, currency)})`
                        : `${formatMoney(remaining, currency)} left to reach ${formatMoney(goal.targetAmount, currency)}`}
                    </p>
                  </div>
                </div>

                {isCompleted ? (
                  <div className="flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-400 pt-2 border-t border-slate-100 dark:border-slate-800/80">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Milestone completed</span>
                  </div>
                ) : contributingId === goal.id ? (
                  <form
                    onSubmit={(e) => handleContribute(goal, e)}
                    className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/80"
                  >
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      required
                      value={amountInput}
                      onChange={(e) => setAmountInput(e.target.value)}
                      placeholder="Amount"
                      className="flex-1 min-w-0 min-h-[38px] rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-950 px-3 py-1.5 text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-500"
                    />
                    <button
                      type="submit"
                      disabled={saving}
                      className="min-h-[38px] rounded-xl bg-teal-600 hover:bg-teal-700 text-white px-3 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setContributingId(null);
                        setAmountInput('');
                      }}
                      className="min-h-[38px] rounded-xl px-2.5 py-1.5 text-xs text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </form>
                ) : (
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80">
                    <button
                      type="button"
                      onClick={() => {
                        setContributingId(goal.id);
                        setAmountInput('');
                      }}
                      className="min-h-[38px] inline-flex items-center gap-1.5 text-xs font-medium text-teal-600 dark:text-teal-400 hover:underline cursor-pointer"
                    >
                      <PlusCircle className="h-4 w-4" />
                      <span>Log Contribution</span>
                    </button>
                  </div>
                )}
              </ScrollReveal>
            );
          })}
        </div>
      )}
    </div>
  );
}
