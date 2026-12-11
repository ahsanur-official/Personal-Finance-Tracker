import type { Timestamp } from 'firebase/firestore';

export type CurrencyCode = 'USD' | 'BDT' | 'EUR' | 'GBP' | 'INR';
export type ThemeMode = 'light' | 'dark';
export type TransactionType = 'income' | 'expense';
export type PaymentMethod = 'cash' | 'card' | 'bank' | 'mobile_wallet';
export type BudgetPeriod = '7days' | '15days' | 'monthly' | 'yearly' | 'custom';
export type GoalStatus = 'active' | 'completed';
export type RecurringCadence = 'weekly' | 'monthly' | 'yearly';
export type ActiveTab = 'overview' | 'transactions' | 'budgets' | 'goals' | 'recurring' | 'profile';

export const SCHEMA_LIMITS = {
  ID_MAX_LENGTH: 128,
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  ISO_DATE_PATTERN: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,
  DISPLAY_NAME_MAX: 80,
  EMAIL_MAX: 160,
  PHOTO_URL_MAX: 500,
  OCCUPATION_MAX: 80,
  PHONE_MAX: 32,
  LOCATION_MAX: 80,
  TITLE_MAX: 100,
  CATEGORY_MAX: 50,
  NOTE_MAX: 240,
  BUDGET_NAME_MAX: 80,
  GOAL_NAME_MAX: 80,
  AMOUNT_MAX: 1_000_000_000,
  CUSTOM_DAYS_MIN: 1,
  CUSTOM_DAYS_MAX: 3650,
} as const;

export const CURRENCIES: Record<
  CurrencyCode,
  { symbol: string; pdfPrefix: string; label: string; locale: string }
> = {
  USD: { symbol: '$', pdfPrefix: '$', label: 'US Dollar (USD)', locale: 'en-US' },
  BDT: { symbol: '৳', pdfPrefix: 'BDT ', label: 'Bangladeshi Taka (BDT)', locale: 'en-BD' },
  EUR: { symbol: '€', pdfPrefix: 'EUR ', label: 'Euro (EUR)', locale: 'de-DE' },
  GBP: { symbol: '£', pdfPrefix: 'GBP ', label: 'British Pound (GBP)', locale: 'en-GB' },
  INR: { symbol: '₹', pdfPrefix: 'INR ', label: 'Indian Rupee (INR)', locale: 'en-IN' },
};

export const PAYMENT_METHODS: { value: PaymentMethod; label: string }[] = [
  { value: 'card', label: 'Card' },
  { value: 'cash', label: 'Cash' },
  { value: 'bank', label: 'Bank Transfer' },
  { value: 'mobile_wallet', label: 'Mobile Wallet' },
];

export const EXPENSE_CATEGORIES = [
  'Groceries',
  'Dining',
  'Housing',
  'Transport',
  'Utilities',
  'Healthcare',
  'Shopping',
  'Entertainment',
  'Education',
  'Subscriptions',
  'Other',
] as const;

export const INCOME_CATEGORIES = [
  'Salary',
  'Freelance',
  'Business',
  'Investments',
  'Bonus',
  'Gift',
  'Other',
] as const;

export const BUDGET_PERIODS: { value: BudgetPeriod; label: string; days: number }[] = [
  { value: '7days', label: '7 Days', days: 7 },
  { value: '15days', label: '15 Days', days: 15 },
  { value: 'monthly', label: 'Monthly', days: 30 },
  { value: 'yearly', label: 'Yearly', days: 365 },
  { value: 'custom', label: 'Custom Days', days: 10 },
];

export const RECURRING_CADENCES: { value: RecurringCadence; label: string }[] = [
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'yearly', label: 'Yearly' },
];

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  occupation?: string;
  phone?: string;
  location?: string;
  currency: CurrencyCode;
  monthlyIncomeTarget: number;
  monthlySavingsTargetPct?: number;
  defaultPaymentMethod?: PaymentMethod;
  theme: ThemeMode;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface TransactionRecord {
  id: string;
  userId: string;
  title: string;
  amount: number;
  type: TransactionType;
  category: string;
  paymentMethod: PaymentMethod;
  note?: string;
  date: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface BudgetPlanRecord {
  id: string;
  userId: string;
  name: string;
  category: string;
  amount: number;
  period: BudgetPeriod;
  customDays?: number;
  startDate: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface SavingsGoalRecord {
  id: string;
  userId: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  targetDate: string;
  status: GoalStatus;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface RecurringItemRecord {
  id: string;
  userId: string;
  title: string;
  amount: number;
  type: TransactionType;
  category: string;
  paymentMethod: PaymentMethod;
  cadence: RecurringCadence;
  nextDueDate: string;
  active: boolean;
  note?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}
