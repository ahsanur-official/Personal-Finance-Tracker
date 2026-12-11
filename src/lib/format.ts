import {
  BUDGET_PERIODS,
  CURRENCIES,
  type BudgetPlanRecord,
  type CurrencyCode,
  type TransactionRecord,
} from '../types/finance';

export function formatMoney(amount: number, currency: CurrencyCode = 'USD'): string {
  const meta = CURRENCIES[currency] || CURRENCIES.USD;
  const rounded = Number.isFinite(amount) ? Math.round(amount * 100) / 100 : 0;
  const safe = Object.is(rounded, -0) ? 0 : rounded;
  const isNegative = safe < 0;
  const formatted = new Intl.NumberFormat(meta.locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(safe));
  return `${isNegative ? '-' : ''}${meta.symbol}${formatted}`;
}

export function formatCompactMoney(amount: number, currency: CurrencyCode = 'USD'): string {
  const meta = CURRENCIES[currency] || CURRENCIES.USD;
  const safe = Number.isFinite(amount) ? amount : 0;
  const abs = Math.abs(safe);
  const sign = safe < -0.5 ? '-' : '';
  if (abs >= 1_000_000) return `${sign}${meta.symbol}${(abs / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `${sign}${meta.symbol}${(abs / 1_000).toFixed(1)}k`;
  return `${sign}${meta.symbol}${abs.toFixed(0)}`;
}

export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDisplayDate(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function getBudgetDurationDays(budget: BudgetPlanRecord): number {
  if (budget.period === 'custom' && budget.customDays && budget.customDays >= 1) {
    return budget.customDays;
  }
  const found = BUDGET_PERIODS.find((p) => p.value === budget.period);
  return found ? found.days : 30;
}

export function getBudgetEndDate(budget: BudgetPlanRecord): Date {
  const [y, m, d] = budget.startDate.split('-').map(Number);
  const start = new Date(y, (m || 1) - 1, d || 1);
  const days = getBudgetDurationDays(budget);
  const end = new Date(start);
  end.setDate(end.getDate() + days - 1);
  return end;
}

export function getBudgetSpent(
  budget: BudgetPlanRecord,
  transactions: TransactionRecord[]
): { spent: number; matched: TransactionRecord[]; daysLeft: number } {
  const [y, m, d] = budget.startDate.split('-').map(Number);
  const start = new Date(y, (m || 1) - 1, d || 1);
  start.setHours(0, 0, 0, 0);

  const end = getBudgetEndDate(budget);
  end.setHours(23, 59, 59, 999);

  const matched = transactions.filter((t) => {
    if (t.type !== 'expense') return false;
    if (budget.category !== 'All' && t.category.toLowerCase() !== budget.category.toLowerCase()) {
      return false;
    }
    const [ty, tm, td] = t.date.split('-').map(Number);
    const txDate = new Date(ty, (tm || 1) - 1, td || 1);
    return txDate >= start && txDate <= end;
  });

  const spent = matched.reduce((sum, t) => sum + t.amount, 0);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffMs = end.getTime() - today.getTime();
  const daysLeft = Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));

  return { spent, matched, daysLeft };
}

export function exportTransactionsCsv(transactions: TransactionRecord[], currency: CurrencyCode): void {
  const headers = ['Date', 'Title', 'Type', 'Category', 'Payment Method', `Amount (${currency})`, 'Note'];
  const escapeCell = (val: string | number | undefined) => {
    const str = String(val ?? '');
    return `"${str.replace(/"/g, '""')}"`;
  };
  const rows = transactions.map((t) =>
    [t.date, t.title, t.type, t.category, t.paymentMethod, t.amount.toFixed(2), t.note ?? '']
      .map(escapeCell)
      .join(',')
  );
  const csvContent = [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `finance-ledger-${getTodayIso()}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
