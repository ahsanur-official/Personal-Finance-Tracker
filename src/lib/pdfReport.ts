import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  formatDisplayDate,
  getBudgetDurationDays,
  getBudgetSpent,
  getTodayIso,
} from './format';
import {
  BUDGET_PERIODS,
  CURRENCIES,
  PAYMENT_METHODS,
  type BudgetPlanRecord,
  type CurrencyCode,
  type RecurringItemRecord,
  type SavingsGoalRecord,
  type TransactionRecord,
  type UserProfile,
} from '../types/finance';

export type ReportPeriodPreset =
  | 'thisMonth'
  | 'lastMonth'
  | 'specificMonth'
  | 'last7'
  | 'thisYear'
  | 'custom'
  | 'allTime';

export interface PdfReportOptions {
  preset: ReportPeriodPreset;
  specificMonth: string; // YYYY-MM
  customFrom: string; // YYYY-MM-DD
  customTo: string; // YYYY-MM-DD
  includeSummary: boolean;
  includeCategories: boolean;
  includeBudgets: boolean;
  includeGoals: boolean;
  includeRecurring: boolean;
  includeTransactions: boolean;
}

export interface ResolvedReportData {
  periodLabel: string;
  fileSlug: string;
  transactions: TransactionRecord[];
  totalIncome: number;
  totalExpense: number;
  netBalance: number;
  savingsRate: number;
  categoryRows: {
    category: string;
    type: 'income' | 'expense';
    count: number;
    total: number;
    sharePct: number;
  }[];
}

function formatPdfMoney(amount: number, currency: CurrencyCode): string {
  const meta = CURRENCIES[currency] || CURRENCIES.USD;
  const rounded = Number.isFinite(amount) ? Math.round(amount * 100) / 100 : 0;
  const safe = Object.is(rounded, -0) ? 0 : rounded;
  const neg = safe < 0 ? '-' : '';
  const num = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(safe));
  return `${neg}${meta.pdfPrefix}${num}`;
}

export function resolveReportData(
  allTransactions: TransactionRecord[],
  options: PdfReportOptions
): ResolvedReportData {
  const now = new Date();
  let periodLabel = 'All Time';
  let fileSlug = 'all-time';

  const filtered = allTransactions.filter((tx) => {
    if (options.preset === 'allTime') return true;

    const [y, m, d] = tx.date.split('-').map(Number);
    const txDate = new Date(y, (m || 1) - 1, d || 1);

    if (options.preset === 'thisMonth') {
      return txDate.getFullYear() === now.getFullYear() && txDate.getMonth() === now.getMonth();
    }
    if (options.preset === 'lastMonth') {
      const lm = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      return txDate.getFullYear() === lm.getFullYear() && txDate.getMonth() === lm.getMonth();
    }
    if (options.preset === 'specificMonth') {
      return tx.date.startsWith(options.specificMonth);
    }
    if (options.preset === 'last7') {
      const cutoff = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
      cutoff.setHours(0, 0, 0, 0);
      return txDate >= cutoff;
    }
    if (options.preset === 'thisYear') {
      return txDate.getFullYear() === now.getFullYear();
    }
    if (options.preset === 'custom') {
      const afterStart = !options.customFrom || tx.date >= options.customFrom;
      const beforeEnd = !options.customTo || tx.date <= options.customTo;
      return afterStart && beforeEnd;
    }
    return true;
  });

  if (options.preset === 'thisMonth') {
    periodLabel = now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    fileSlug = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  } else if (options.preset === 'lastMonth') {
    const lm = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    periodLabel = lm.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    fileSlug = `${lm.getFullYear()}-${String(lm.getMonth() + 1).padStart(2, '0')}`;
  } else if (options.preset === 'specificMonth' && options.specificMonth) {
    const [sy, sm] = options.specificMonth.split('-').map(Number);
    const d = new Date(sy || now.getFullYear(), (sm || 1) - 1, 1);
    periodLabel = d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    fileSlug = options.specificMonth;
  } else if (options.preset === 'last7') {
    periodLabel = 'Last 7 Days';
    fileSlug = 'last-7-days';
  } else if (options.preset === 'thisYear') {
    periodLabel = `Year ${now.getFullYear()}`;
    fileSlug = String(now.getFullYear());
  } else if (options.preset === 'custom') {
    const fromText = options.customFrom ? formatDisplayDate(options.customFrom) : 'Start';
    const toText = options.customTo ? formatDisplayDate(options.customTo) : 'Present';
    periodLabel = `${fromText} to ${toText}`;
    fileSlug = `${options.customFrom || 'start'}_to_${options.customTo || getTodayIso()}`;
  }

  let totalIncome = 0;
  let totalExpense = 0;
  const catMap = new Map<string, { category: string; type: 'income' | 'expense'; count: number; total: number }>();

  for (const tx of filtered) {
    if (tx.type === 'income') totalIncome += tx.amount;
    else totalExpense += tx.amount;

    const key = `${tx.type}::${tx.category}`;
    const existing = catMap.get(key);
    if (existing) {
      existing.count += 1;
      existing.total += tx.amount;
    } else {
      catMap.set(key, {
        category: tx.category,
        type: tx.type,
        count: 1,
        total: tx.amount,
      });
    }
  }

  const netBalance = totalIncome - totalExpense;
  const savingsRate =
    totalIncome > 0 ? Math.max(-100, Math.min(100, (netBalance / totalIncome) * 100)) : 0;

  const categoryRows = Array.from(catMap.values())
    .map((row) => {
      const denom = row.type === 'income' ? totalIncome : totalExpense;
      return {
        ...row,
        sharePct: denom > 0 ? (row.total / denom) * 100 : 0,
      };
    })
    .sort((a, b) => {
      if (a.type !== b.type) return a.type === 'expense' ? -1 : 1;
      return b.total - a.total;
    });

  return {
    periodLabel,
    fileSlug,
    transactions: [...filtered].sort((a, b) => b.date.localeCompare(a.date)),
    totalIncome,
    totalExpense,
    netBalance,
    savingsRate,
    categoryRows,
  };
}

export function generateFinancePdf(params: {
  profile: UserProfile | null;
  currency: CurrencyCode;
  allTransactions: TransactionRecord[];
  budgets: BudgetPlanRecord[];
  goals: SavingsGoalRecord[];
  recurringItems: RecurringItemRecord[];
  options: PdfReportOptions;
}): void {
  const { profile, currency, allTransactions, budgets, goals, recurringItems, options } = params;
  const resolved = resolveReportData(allTransactions, options);

  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 40;
  let y = 44;

  // Header Banner
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 92, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('Personal Finance Statement', margin, 38);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(203, 213, 225);
  doc.text(`Statement Period: ${resolved.periodLabel}`, margin, 57);
  doc.text(
    `Generated: ${new Date().toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}   |   Currency: ${currency}`,
    margin,
    73
  );

  y = 112;

  // Account Holder Metadata
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Account Holder Details', margin, y);
  y += 14;

  const holderLines: string[] = [
    `Name: ${profile?.displayName || 'Account Holder'}`,
    `Email: ${profile?.email || '-'}`,
  ];
  if (profile?.occupation) holderLines.push(`Occupation: ${profile.occupation}`);
  if (profile?.location) holderLines.push(`Location: ${profile.location}`);
  if (profile?.phone) holderLines.push(`Phone: ${profile.phone}`);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  holderLines.forEach((line, idx) => {
    const colX = idx % 2 === 0 ? margin : pageWidth / 2;
    const rowY = y + Math.floor(idx / 2) * 14;
    doc.text(line, colX, rowY);
  });
  y += Math.ceil(holderLines.length / 2) * 14 + 12;

  const getNextY = (fallback: number) => {
    const lastAutoTable = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable;
    return (lastAutoTable?.finalY ?? fallback) + 22;
  };

  const ensureSpace = (needed: number) => {
    const pageHeight = doc.internal.pageSize.getHeight();
    if (y + needed > pageHeight - 48) {
      doc.addPage();
      y = 48;
    }
  };

  const sectionHeading = (title: string) => {
    ensureSpace(50);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text(title, margin, y);
    y += 10;
  };

  // 1. Executive Summary
  if (options.includeSummary) {
    sectionHeading('Financial Summary');
    const totalGoalSaved = goals.reduce((s, g) => s + g.currentAmount, 0);
    const totalGoalTarget = goals.reduce((s, g) => s + g.targetAmount, 0);

    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [['Metric', 'Value', 'Metric', 'Value']],
      body: [
        [
          'Total Income',
          formatPdfMoney(resolved.totalIncome, currency),
          'Total Expenses',
          formatPdfMoney(resolved.totalExpense, currency),
        ],
        [
          'Net Balance',
          formatPdfMoney(resolved.netBalance, currency),
          'Savings Rate',
          `${resolved.savingsRate.toFixed(1)}%`,
        ],
        [
          'Transactions Logged',
          String(resolved.transactions.length),
          'Active Budget Plans',
          String(budgets.length),
        ],
        [
          'Savings Goals Progress',
          `${formatPdfMoney(totalGoalSaved, currency)} / ${formatPdfMoney(totalGoalTarget, currency)}`,
          'Monthly Income Target',
          formatPdfMoney(profile?.monthlyIncomeTarget ?? 0, currency),
        ],
      ],
      theme: 'grid',
      headStyles: { fillColor: [13, 148, 136], textColor: 255, fontSize: 9 },
      bodyStyles: { fontSize: 9, textColor: [30, 41, 59] },
      columnStyles: {
        0: { fontStyle: 'bold', cellWidth: 120 },
        2: { fontStyle: 'bold', cellWidth: 120 },
      },
    });
    y = getNextY(y);
  }

  // 2. Category Breakdown
  if (options.includeCategories && resolved.categoryRows.length > 0) {
    sectionHeading('Category Breakdown');
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [['Category', 'Type', 'Entries', 'Total', 'Share']],
      body: resolved.categoryRows.map((row) => [
        row.category,
        row.type === 'income' ? 'Income' : 'Expense',
        String(row.count),
        formatPdfMoney(row.total, currency),
        `${row.sharePct.toFixed(1)}%`,
      ]),
      theme: 'striped',
      headStyles: { fillColor: [30, 41, 59], textColor: 255, fontSize: 9 },
      bodyStyles: { fontSize: 9, textColor: [30, 41, 59] },
      columnStyles: {
        2: { halign: 'right' },
        3: { halign: 'right', fontStyle: 'bold' },
        4: { halign: 'right' },
      },
    });
    y = getNextY(y);
  }

  // 3. Budget Plans
  if (options.includeBudgets && budgets.length > 0) {
    sectionHeading('Budget Plans Status');
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [['Budget Plan', 'Category', 'Window', 'Limit', 'Spent', 'Remaining', 'Status']],
      body: budgets.map((b) => {
        const { spent } = getBudgetSpent(b, allTransactions);
        const remaining = b.amount - spent;
        const pct = b.amount > 0 ? Math.round((spent / b.amount) * 100) : 0;
        const status = spent > b.amount ? 'Over Limit' : pct >= 80 ? 'Near Limit' : 'On Track';
        const periodLabel =
          b.period === 'custom'
            ? `${getBudgetDurationDays(b)}d`
            : BUDGET_PERIODS.find((p) => p.value === b.period)?.label ?? b.period;
        return [
          b.name,
          b.category === 'All' ? 'All Expenses' : b.category,
          `${periodLabel} (${b.startDate})`,
          formatPdfMoney(b.amount, currency),
          formatPdfMoney(spent, currency),
          formatPdfMoney(remaining, currency),
          status,
        ];
      }),
      theme: 'striped',
      headStyles: { fillColor: [30, 41, 59], textColor: 255, fontSize: 8.5 },
      bodyStyles: { fontSize: 8.5, textColor: [30, 41, 59] },
      columnStyles: {
        3: { halign: 'right' },
        4: { halign: 'right' },
        5: { halign: 'right', fontStyle: 'bold' },
      },
    });
    y = getNextY(y);
  }

  // 4. Savings Goals
  if (options.includeGoals && goals.length > 0) {
    sectionHeading('Savings Goals');
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [['Goal', 'Target Date', 'Saved', 'Target', 'Progress', 'Status']],
      body: goals.map((g) => {
        const pct = g.targetAmount > 0 ? Math.min(100, Math.round((g.currentAmount / g.targetAmount) * 100)) : 0;
        return [
          g.name,
          formatDisplayDate(g.targetDate),
          formatPdfMoney(g.currentAmount, currency),
          formatPdfMoney(g.targetAmount, currency),
          `${pct}%`,
          g.status === 'completed' ? 'Completed' : 'Active',
        ];
      }),
      theme: 'striped',
      headStyles: { fillColor: [30, 41, 59], textColor: 255, fontSize: 8.5 },
      bodyStyles: { fontSize: 8.5, textColor: [30, 41, 59] },
      columnStyles: {
        2: { halign: 'right' },
        3: { halign: 'right' },
        4: { halign: 'right', fontStyle: 'bold' },
      },
    });
    y = getNextY(y);
  }

  // 5. Recurring Schedule
  if (options.includeRecurring && recurringItems.length > 0) {
    sectionHeading('Recurring Bills & Scheduled Income');
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [['Title', 'Type', 'Category', 'Cadence', 'Next Due', 'Amount', 'Status']],
      body: recurringItems.map((item) => [
        item.title,
        item.type === 'income' ? 'Income' : 'Expense',
        item.category,
        item.cadence.charAt(0).toUpperCase() + item.cadence.slice(1),
        formatDisplayDate(item.nextDueDate),
        formatPdfMoney(item.amount, currency),
        item.active ? 'Active' : 'Paused',
      ]),
      theme: 'striped',
      headStyles: { fillColor: [30, 41, 59], textColor: 255, fontSize: 8.5 },
      bodyStyles: { fontSize: 8.5, textColor: [30, 41, 59] },
      columnStyles: {
        5: { halign: 'right', fontStyle: 'bold' },
      },
    });
    y = getNextY(y);
  }

  // 6. Full Itemized Transaction Ledger
  if (options.includeTransactions) {
    sectionHeading(`Itemized Transactions (${resolved.transactions.length})`);
    if (resolved.transactions.length === 0) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(100, 116, 139);
      doc.text('No transactions recorded for the selected period.', margin, y + 8);
    } else {
      const methodLabel = (v: string) =>
        PAYMENT_METHODS.find((m) => m.value === v)?.label ?? v;

      autoTable(doc, {
        startY: y,
        margin: { left: margin, right: margin },
        head: [['Date', 'Title', 'Category', 'Method', 'Type', 'Note', 'Amount']],
        body: resolved.transactions.map((tx) => [
          tx.date,
          tx.title,
          tx.category,
          methodLabel(tx.paymentMethod),
          tx.type === 'income' ? 'Income' : 'Expense',
          tx.note || '-',
          `${tx.type === 'income' ? '+' : '-'}${formatPdfMoney(tx.amount, currency)}`,
        ]),
        theme: 'striped',
        headStyles: { fillColor: [13, 148, 136], textColor: 255, fontSize: 8.5 },
        bodyStyles: { fontSize: 8, textColor: [30, 41, 59] },
        columnStyles: {
          0: { cellWidth: 58 },
          5: { cellWidth: 95 },
          6: { halign: 'right', fontStyle: 'bold' },
        },
      });
    }
  }

  // Page numbers in footer
  const pageCount = doc.getNumberOfPages();
  const pageHeight = doc.internal.pageSize.getHeight();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `Personal Finance Tracker - ${resolved.periodLabel}`,
      margin,
      pageHeight - 20
    );
    doc.text(`Page ${i} of ${pageCount}`, pageWidth - margin, pageHeight - 20, {
      align: 'right',
    });
  }

  doc.save(`finance-statement-${resolved.fileSlug}.pdf`);
}
