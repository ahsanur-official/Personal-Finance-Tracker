import { useEffect, useMemo, useState } from 'react';
import { FileDown, Printer, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  formatDisplayDate,
  formatMoney,
  getBudgetDurationDays,
  getBudgetSpent,
  getTodayIso,
} from '../lib/format';
import {
  generateFinancePdf,
  resolveReportData,
  type PdfReportOptions,
  type ReportPeriodPreset,
} from '../lib/pdfReport';
import {
  BUDGET_PERIODS,
  PAYMENT_METHODS,
  type BudgetPlanRecord,
  type CurrencyCode,
  type RecurringItemRecord,
  type SavingsGoalRecord,
  type TransactionRecord,
  type UserProfile,
} from '../types/finance';

interface ReportPrintModalProps {
  open: boolean;
  onClose: () => void;
  profile: UserProfile | null;
  currency: CurrencyCode;
  transactions: TransactionRecord[];
  budgets: BudgetPlanRecord[];
  goals: SavingsGoalRecord[];
  recurringItems: RecurringItemRecord[];
  onExportSuccess: (label: string) => void;
}

function getCurrentMonthValue(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function getMonthStartIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
}

const PRESETS: { id: ReportPeriodPreset; label: string }[] = [
  { id: 'thisMonth', label: 'This Month' },
  { id: 'lastMonth', label: 'Last Month' },
  { id: 'specificMonth', label: 'Pick Month' },
  { id: 'last7', label: 'Last 7 Days' },
  { id: 'thisYear', label: 'This Year' },
  { id: 'custom', label: 'Custom Range' },
  { id: 'allTime', label: 'All Time' },
];

export function ReportPrintModal({
  open,
  onClose,
  profile,
  currency,
  transactions,
  budgets,
  goals,
  recurringItems,
  onExportSuccess,
}: ReportPrintModalProps) {
  const [options, setOptions] = useState<PdfReportOptions>({
    preset: 'thisMonth',
    specificMonth: getCurrentMonthValue(),
    customFrom: getMonthStartIso(),
    customTo: getTodayIso(),
    includeSummary: true,
    includeCategories: true,
    includeBudgets: true,
    includeGoals: true,
    includeRecurring: true,
    includeTransactions: true,
  });

  useEffect(() => {
    if (!open) return;
    document.body.dataset.printStatement = 'true';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      delete document.body.dataset.printStatement;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  const isCustomRangeInvalid =
    options.preset === 'custom' &&
    Boolean(options.customFrom && options.customTo && options.customFrom > options.customTo);

  const hasAnySection =
    options.includeSummary ||
    options.includeCategories ||
    options.includeBudgets ||
    options.includeGoals ||
    options.includeRecurring ||
    options.includeTransactions;

  const canExport = !isCustomRangeInvalid && hasAnySection;

  const preview = useMemo(
    () => resolveReportData(transactions, options),
    [transactions, options]
  );

  const methodLabel = (value: string) =>
    PAYMENT_METHODS.find((m) => m.value === value)?.label ?? value;

  const handleDownloadPdf = () => {
    if (!canExport) return;
    generateFinancePdf({
      profile,
      currency,
      allTransactions: transactions,
      budgets,
      goals,
      recurringItems,
      options,
    });
    onExportSuccess(preview.periodLabel);
  };

  const handlePrint = () => {
    if (!canExport) return;
    window.print();
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center print:static print:block">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-950/55 backdrop-blur-xs print:hidden"
          />

          <motion.div
            initial={{ opacity: 0, y: 36 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 36 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="report-modal-title"
            className="relative z-10 w-full sm:max-w-3xl max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 print:max-h-none print:border-none print:rounded-none print:p-0 print:bg-white print:text-slate-900"
          >
            <div className="sm:hidden w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mb-4 print:hidden" />

            {/* Modal Header */}
            <div className="flex items-center justify-between gap-4 mb-5 print:hidden">
              <div>
                <h2
                  id="report-modal-title"
                  className="text-lg font-semibold text-slate-900 dark:text-slate-100"
                >
                  Financial Statement & PDF Export
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Configure period and sections, then download as PDF or print directly.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close report dialog"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Period Selector Controls (Hidden when printing) */}
            <div className="space-y-4 pb-5 border-b border-slate-200/80 dark:border-slate-800 print:hidden">
              <div className="flex flex-wrap gap-1.5">
                {PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setOptions((prev) => ({ ...prev, preset: p.id }))}
                    className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      options.preset === p.id
                        ? 'bg-teal-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              {options.preset === 'specificMonth' && (
                <div className="max-w-xs">
                  <label
                    htmlFor="report-month-picker"
                    className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
                  >
                    Select Month
                  </label>
                  <input
                    id="report-month-picker"
                    type="month"
                    value={options.specificMonth}
                    onChange={(e) =>
                      setOptions((prev) => ({ ...prev, specificMonth: e.target.value }))
                    }
                    className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-sm font-mono text-slate-900 dark:text-slate-100"
                  />
                </div>
              )}

              {options.preset === 'custom' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-md">
                  <div>
                    <label
                      htmlFor="report-from"
                      className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
                    >
                      From Date
                    </label>
                    <input
                      id="report-from"
                      type="date"
                      value={options.customFrom}
                      onChange={(e) =>
                        setOptions((prev) => ({ ...prev, customFrom: e.target.value }))
                      }
                      className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-sm font-mono text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="report-to"
                      className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
                    >
                      To Date
                    </label>
                    <input
                      id="report-to"
                      type="date"
                      value={options.customTo}
                      onChange={(e) =>
                        setOptions((prev) => ({ ...prev, customTo: e.target.value }))
                      }
                      className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-sm font-mono text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>
              )}

              {/* Included Sections Checkboxes */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-1">
                {(
                  [
                    ['includeSummary', 'Summary KPIs'],
                    ['includeCategories', 'Category Totals'],
                    ['includeBudgets', 'Budget Plans'],
                    ['includeGoals', 'Savings Goals'],
                    ['includeRecurring', 'Recurring Bills'],
                    ['includeTransactions', 'Full Ledger'],
                  ] as const
                ).map(([key, label]) => (
                  <label
                    key={key}
                    className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer select-none"
                  >
                    <input
                      type="checkbox"
                      checked={options[key]}
                      onChange={(e) =>
                        setOptions((prev) => ({ ...prev, [key]: e.target.checked }))
                      }
                      className="h-4 w-4 rounded accent-teal-600"
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>

              {isCustomRangeInvalid && (
                <p
                  role="alert"
                  className="text-xs font-medium text-red-600 dark:text-red-400"
                >
                  Start date must be on or before end date.
                </p>
              )}
              {!hasAnySection && (
                <p
                  role="alert"
                  className="text-xs font-medium text-amber-600 dark:text-amber-400"
                >
                  Select at least one section to export or print.
                </p>
              )}
            </div>

            {/* Live Statement Preview (Also serves as Print Body!) */}
            <div className="py-5 space-y-5" id="printable-statement">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200/80 dark:border-slate-800 pb-4">
                <div>
                  <p className="text-xs font-medium text-teal-700 dark:text-teal-400">
                    Personal Finance Statement
                  </p>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                    {preview.periodLabel}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    {profile?.displayName || 'Account Holder'} · {profile?.email}
                    {profile?.location ? ` · ${profile.location}` : ''}
                  </p>
                </div>
                <div className="text-right text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  <p>{preview.transactions.length} entries</p>
                  <p>Currency: {currency}</p>
                </div>
              </div>

              {options.includeSummary && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="rounded-xl bg-[#F7F8FA] dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800 p-3">
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">Income</p>
                    <p className="text-sm font-semibold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-1">
                      {formatMoney(preview.totalIncome, currency)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#F7F8FA] dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800 p-3">
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">Expenses</p>
                    <p className="text-sm font-semibold font-mono tabular-nums text-red-600 dark:text-red-400 mt-1">
                      {formatMoney(preview.totalExpense, currency)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#F7F8FA] dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800 p-3">
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">Net Balance</p>
                    <p className="text-sm font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1">
                      {formatMoney(preview.netBalance, currency)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#F7F8FA] dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800 p-3">
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">Savings Rate</p>
                    <p className="text-sm font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1">
                      {preview.savingsRate.toFixed(1)}%
                    </p>
                  </div>
                </div>
              )}

              {options.includeCategories && preview.categoryRows.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Category Breakdown
                  </h4>
                  <div className="overflow-x-auto rounded-xl border border-slate-200/70 dark:border-slate-800">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200/70 dark:border-slate-800 bg-[#F7F8FA] dark:bg-slate-950 text-slate-500 dark:text-slate-400">
                          <th className="py-2 px-3">Category</th>
                          <th className="py-2 px-3">Type</th>
                          <th className="py-2 px-3 text-right">Entries</th>
                          <th className="py-2 px-3 text-right">Total</th>
                          <th className="py-2 px-3 text-right">Share</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                        {preview.categoryRows.map((r) => (
                          <tr key={`${r.type}-${r.category}`}>
                            <td className="py-2 px-3 font-medium text-slate-900 dark:text-slate-100">
                              {r.category}
                            </td>
                            <td className="py-2 px-3 capitalize text-slate-600 dark:text-slate-400">
                              {r.type}
                            </td>
                            <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                              {r.count}
                            </td>
                            <td className="py-2 px-3 text-right font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                              {formatMoney(r.total, currency)}
                            </td>
                            <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-500 dark:text-slate-400">
                              {r.sharePct.toFixed(1)}%
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {options.includeBudgets && budgets.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Budget Plans Status ({budgets.length})
                  </h4>
                  <div className="overflow-x-auto rounded-xl border border-slate-200/70 dark:border-slate-800">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200/70 dark:border-slate-800 bg-[#F7F8FA] dark:bg-slate-950 text-slate-500 dark:text-slate-400">
                          <th className="py-2 px-3">Plan</th>
                          <th className="py-2 px-3">Window</th>
                          <th className="py-2 px-3 text-right">Limit</th>
                          <th className="py-2 px-3 text-right">Spent</th>
                          <th className="py-2 px-3 text-right">Remaining</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                        {budgets.map((b) => {
                          const { spent } = getBudgetSpent(b, transactions);
                          const remaining = b.amount - spent;
                          const periodText =
                            b.period === 'custom'
                              ? `${getBudgetDurationDays(b)}d`
                              : BUDGET_PERIODS.find((p) => p.value === b.period)?.label ?? b.period;
                          return (
                            <tr key={b.id}>
                              <td className="py-2 px-3 font-medium text-slate-900 dark:text-slate-100">
                                {b.name}
                                <span className="print-muted text-slate-500 dark:text-slate-400 font-normal">
                                  {' '}· {b.category === 'All' ? 'All' : b.category}
                                </span>
                              </td>
                              <td className="py-2 px-3 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                                {periodText} ({formatDisplayDate(b.startDate)})
                              </td>
                              <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                                {formatMoney(b.amount, currency)}
                              </td>
                              <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                                {formatMoney(spent, currency)}
                              </td>
                              <td className="py-2 px-3 text-right font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                                {formatMoney(remaining, currency)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {options.includeGoals && goals.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Savings Goals ({goals.length})
                  </h4>
                  <div className="overflow-x-auto rounded-xl border border-slate-200/70 dark:border-slate-800">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200/70 dark:border-slate-800 bg-[#F7F8FA] dark:bg-slate-950 text-slate-500 dark:text-slate-400">
                          <th className="py-2 px-3">Goal</th>
                          <th className="py-2 px-3">Target Date</th>
                          <th className="py-2 px-3 text-right">Saved</th>
                          <th className="py-2 px-3 text-right">Target</th>
                          <th className="py-2 px-3 text-right">Progress</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                        {goals.map((g) => {
                          const pct =
                            g.targetAmount > 0
                              ? Math.min(100, Math.round((g.currentAmount / g.targetAmount) * 100))
                              : 0;
                          return (
                            <tr key={g.id}>
                              <td className="py-2 px-3 font-medium text-slate-900 dark:text-slate-100">
                                {g.name}
                              </td>
                              <td className="py-2 px-3 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                                {formatDisplayDate(g.targetDate)}
                              </td>
                              <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                                {formatMoney(g.currentAmount, currency)}
                              </td>
                              <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                                {formatMoney(g.targetAmount, currency)}
                              </td>
                              <td className="py-2 px-3 text-right font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                                {pct}% · {g.status === 'completed' ? 'Done' : 'Active'}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {options.includeRecurring && recurringItems.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Recurring Bills & Scheduled Income ({recurringItems.length})
                  </h4>
                  <div className="overflow-x-auto rounded-xl border border-slate-200/70 dark:border-slate-800">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200/70 dark:border-slate-800 bg-[#F7F8FA] dark:bg-slate-950 text-slate-500 dark:text-slate-400">
                          <th className="py-2 px-3">Title</th>
                          <th className="py-2 px-3">Cadence</th>
                          <th className="py-2 px-3">Next Due</th>
                          <th className="py-2 px-3 text-right">Amount</th>
                          <th className="py-2 px-3 text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                        {recurringItems.map((item) => (
                          <tr key={item.id}>
                            <td className="py-2 px-3 font-medium text-slate-900 dark:text-slate-100">
                              {item.title}
                              <span className="print-muted text-slate-500 dark:text-slate-400 font-normal">
                                {' '}· {item.category}
                              </span>
                            </td>
                            <td className="py-2 px-3 capitalize text-slate-600 dark:text-slate-400 whitespace-nowrap">
                              {item.cadence}
                            </td>
                            <td className="py-2 px-3 font-mono tabular-nums text-slate-600 dark:text-slate-400 whitespace-nowrap">
                              {formatDisplayDate(item.nextDueDate)}
                            </td>
                            <td className="py-2 px-3 text-right font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                              {item.type === 'income' ? '+' : '-'}
                              {formatMoney(item.amount, currency)}
                            </td>
                            <td className="py-2 px-3 text-right text-slate-600 dark:text-slate-400 whitespace-nowrap">
                              {item.active ? 'Active' : 'Paused'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {options.includeTransactions && (
                <div className="space-y-2">
                  <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Itemized Transactions ({preview.transactions.length})
                  </h4>
                  {preview.transactions.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400 py-3">
                      No transactions recorded during {preview.periodLabel}.
                    </p>
                  ) : (
                    <div className="max-h-56 print:max-h-none overflow-y-auto print:overflow-visible rounded-xl border border-slate-200/70 dark:border-slate-800">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="border-b border-slate-200/70 dark:border-slate-800 bg-[#F7F8FA] dark:bg-slate-950 text-slate-500 dark:text-slate-400">
                            <th className="py-2 px-3">Date</th>
                            <th className="py-2 px-3">Title</th>
                            <th className="py-2 px-3">Category</th>
                            <th className="py-2 px-3 hidden sm:table-cell print:table-cell">Method</th>
                            <th className="py-2 px-3 text-right">Amount</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                          {preview.transactions.map((tx) => (
                            <tr key={tx.id}>
                              <td className="py-2 px-3 font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                                {formatDisplayDate(tx.date)}
                              </td>
                              <td className="py-2 px-3 text-slate-900 dark:text-slate-100">
                                <span>{tx.title}</span>
                                {tx.note && (
                                  <span className="block text-[11px] print-muted text-slate-500 dark:text-slate-400">
                                    {tx.note}
                                  </span>
                                )}
                              </td>
                              <td className="py-2 px-3 text-slate-600 dark:text-slate-400">
                                {tx.category}
                              </td>
                              <td className="py-2 px-3 hidden sm:table-cell print:table-cell text-slate-500 dark:text-slate-400 whitespace-nowrap">
                                {methodLabel(tx.paymentMethod)}
                              </td>
                              <td
                                className={`py-2 px-3 text-right font-mono tabular-nums font-medium whitespace-nowrap ${
                                  tx.type === 'income'
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : 'text-slate-900 dark:text-slate-100'
                                }`}
                              >
                                {tx.type === 'income' ? '+' : '-'}
                                {formatMoney(tx.amount, currency)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Footer Actions */}
            <div className="flex flex-wrap items-center justify-end gap-3 pt-4 border-t border-slate-200/80 dark:border-slate-800 print:hidden">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] rounded-xl px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
              >
                Close
              </button>
              <button
                type="button"
                onClick={handlePrint}
                disabled={!canExport}
                className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 text-slate-800 dark:text-slate-100 px-4 py-2 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
              >
                <Printer className="h-4 w-4" />
                <span>Print</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadPdf}
                disabled={!canExport}
                className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-40 text-white px-5 py-2 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                <FileDown className="h-4 w-4" />
                <span>Download PDF</span>
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
