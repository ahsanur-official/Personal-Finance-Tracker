import { useMemo, useState } from 'react';
import {
  ArrowDownUp,
  Download,
  FileText,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import {
  exportTransactionsCsv,
  formatDisplayDate,
  formatMoney,
} from '../lib/format';
import {
  PAYMENT_METHODS,
  type CurrencyCode,
  type TransactionRecord,
} from '../types/finance';
import { ScrollReveal } from './ScrollReveal';

interface TransactionsViewProps {
  transactions: TransactionRecord[];
  currency: CurrencyCode;
  loading: boolean;
  onNewTransaction: () => void;
  onOpenReportModal: () => void;
  onEditTransaction: (tx: TransactionRecord) => void;
  onDeleteTransaction: (tx: TransactionRecord) => void;
}

type DateRangeFilter = 'all' | 'last7' | 'thisMonth' | 'lastMonth' | 'thisYear' | 'lastYear';

export function TransactionsView({
  transactions,
  currency,
  loading,
  onNewTransaction,
  onOpenReportModal,
  onEditTransaction,
  onDeleteTransaction,
}: TransactionsViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [dateFilter, setDateFilter] = useState<DateRangeFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [sortBy, setSortBy] = useState<'dateDesc' | 'amountDesc' | 'amountAsc'>('dateDesc');

  const categories = useMemo(() => {
    const set = new Set<string>();
    transactions.forEach((t) => set.add(t.category));
    return ['All', ...Array.from(set).sort()];
  }, [transactions]);

  const activeCategoryFilter = categories.includes(categoryFilter) ? categoryFilter : 'All';

  const filtered = useMemo(() => {
    const now = new Date();
    const q = searchQuery.trim().toLowerCase();

    const list = transactions.filter((tx) => {
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
      if (activeCategoryFilter !== 'All' && tx.category !== activeCategoryFilter) return false;

      if (q) {
        const hay = `${tx.title} ${tx.category} ${tx.note ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      if (dateFilter !== 'all') {
        const [y, m, d] = tx.date.split('-').map(Number);
        const txDate = new Date(y, (m || 1) - 1, d || 1);
        if (dateFilter === 'last7') {
          const cutoff = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
          cutoff.setHours(0, 0, 0, 0);
          if (txDate < cutoff) return false;
        } else if (dateFilter === 'thisMonth') {
          if (txDate.getFullYear() !== now.getFullYear() || txDate.getMonth() !== now.getMonth()) {
            return false;
          }
        } else if (dateFilter === 'lastMonth') {
          const lm = new Date(now.getFullYear(), now.getMonth() - 1, 1);
          if (txDate.getFullYear() !== lm.getFullYear() || txDate.getMonth() !== lm.getMonth()) {
            return false;
          }
        } else if (dateFilter === 'thisYear') {
          if (txDate.getFullYear() !== now.getFullYear()) return false;
        } else if (dateFilter === 'lastYear') {
          if (txDate.getFullYear() !== now.getFullYear() - 1) return false;
        }
      }

      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'amountDesc') return b.amount - a.amount;
      if (sortBy === 'amountAsc') return a.amount - b.amount;
      return b.date.localeCompare(a.date);
    });
  }, [transactions, searchQuery, typeFilter, dateFilter, activeCategoryFilter, sortBy]);

  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    filtered.forEach((t) => {
      if (t.type === 'income') income += t.amount;
      else expense += t.amount;
    });
    return { income, expense, net: income - expense };
  }, [filtered]);

  const paymentLabel = (value: string) =>
    PAYMENT_METHODS.find((m) => m.value === value)?.label ?? value;

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-24 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 animate-pulse" />
        <div className="h-96 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Filters & Controls */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center gap-3">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by title, category, or note..."
              className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F7F8FA] dark:bg-slate-950 pl-10 pr-4 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500"
            />
          </div>

          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 self-start md:self-auto">
            {(['all', 'income', 'expense'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setTypeFilter(tab)}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors cursor-pointer whitespace-nowrap ${
                  typeFilter === tab
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-slate-100 dark:border-slate-800/80">
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Filter by timeframe"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value as DateRangeFilter)}
              className="min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 focus:outline-none focus:border-teal-500"
            >
              <option value="all">All Time</option>
              <option value="last7">Last 7 Days</option>
              <option value="thisMonth">This Month</option>
              <option value="lastMonth">Last Month</option>
              <option value="thisYear">This Year</option>
              <option value="lastYear">Last Year</option>
            </select>

            <select
              aria-label="Filter by category"
              value={activeCategoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 focus:outline-none focus:border-teal-500"
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat === 'All' ? 'All Categories' : cat}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() =>
                setSortBy((prev) =>
                  prev === 'dateDesc'
                    ? 'amountDesc'
                    : prev === 'amountDesc'
                      ? 'amountAsc'
                      : 'dateDesc'
                )
              }
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 transition-colors cursor-pointer whitespace-nowrap"
            >
              <ArrowDownUp className="h-3.5 w-3.5" />
              <span>
                {sortBy === 'dateDesc'
                  ? 'Newest First'
                  : sortBy === 'amountDesc'
                    ? 'Highest Amount'
                    : 'Lowest Amount'}
              </span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenReportModal}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-800 px-3.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
            >
              <FileText className="h-3.5 w-3.5" />
              <span>PDF / Print</span>
            </button>

            <button
              type="button"
              onClick={() => exportTransactionsCsv(filtered, currency)}
              disabled={filtered.length === 0}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 px-3.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>
      </div>

      {/* Filtered Totals Line */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-600 dark:text-slate-400 px-1">
        <span className="font-mono tabular-nums">
          {filtered.length} {filtered.length === 1 ? 'record' : 'records'}
        </span>
        <span aria-hidden="true">·</span>
        <span className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
          Inflow {formatMoney(totals.income, currency)}
        </span>
        <span aria-hidden="true">·</span>
        <span className="font-mono tabular-nums text-red-600 dark:text-red-400">
          Outflow {formatMoney(totals.expense, currency)}
        </span>
        <span aria-hidden="true">·</span>
        <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
          Net {formatMoney(totals.net, currency)}
        </span>
      </div>

      {/* Ledger Data Surface */}
      <ScrollReveal className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 overflow-hidden">
        {filtered.length === 0 ? (
          <div className="py-16 px-6 text-center space-y-3">
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
              No matching transactions
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
              Adjust your search or date filters, or add a new entry to your ledger.
            </p>
            <button
              type="button"
              onClick={onNewTransaction}
              className="mt-2 min-h-[42px] inline-flex items-center gap-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white px-4 py-2 text-xs font-semibold transition-colors cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Add Transaction
            </button>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200/80 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                    <th className="py-3.5 pl-6 pr-4">Date</th>
                    <th className="py-3.5 px-4">Title</th>
                    <th className="py-3.5 px-4">Category</th>
                    <th className="py-3.5 px-4">Method</th>
                    <th className="py-3.5 px-4 text-right">Amount</th>
                    <th className="py-3.5 pl-4 pr-6 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 text-sm">
                  {filtered.map((tx) => (
                    <tr
                      key={tx.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3.5 pl-6 pr-4 font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {formatDisplayDate(tx.date)}
                      </td>
                      <td className="py-3.5 px-4 max-w-xs">
                        <p className="font-medium text-slate-900 dark:text-slate-100 truncate">
                          {tx.title}
                        </p>
                        {tx.note && (
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                            {tx.note}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {tx.category}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {paymentLabel(tx.paymentMethod)}
                      </td>
                      <td
                        className={`py-3.5 px-4 text-right font-mono tabular-nums font-semibold whitespace-nowrap ${
                          tx.type === 'income'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {tx.type === 'income' ? '+' : '-'}
                        {formatMoney(tx.amount, currency)}
                      </td>
                      <td className="py-3.5 pl-4 pr-6 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onEditTransaction(tx)}
                            aria-label={`Edit ${tx.title}`}
                            className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteTransaction(tx)}
                            aria-label={`Delete ${tx.title}`}
                            className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Tap Rows */}
            <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800/80">
              {filtered.map((tx) => (
                <div key={tx.id} className="p-4 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {tx.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {tx.category} · {formatDisplayDate(tx.date)} · {paymentLabel(tx.paymentMethod)}
                      </p>
                      {tx.note && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                          {tx.note}
                        </p>
                      )}
                    </div>
                    <span
                      className={`text-sm font-semibold font-mono tabular-nums shrink-0 ${
                        tx.type === 'income'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : '-'}
                      {formatMoney(tx.amount, currency)}
                    </span>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => onEditTransaction(tx)}
                      className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteTransaction(tx)}
                      className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </ScrollReveal>
    </div>
  );
}
