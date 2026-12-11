import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  SCHEMA_LIMITS,
  type BudgetPeriod,
  type CurrencyCode,
  type GoalStatus,
  type PaymentMethod,
  type RecurringCadence,
  type RecurringItemRecord,
  type ThemeMode,
  type TransactionType,
  type UserProfile,
} from '../types/finance';

function clampString(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

function assertValidIsoDate(date: string): string {
  const trimmed = date.trim();
  if (!SCHEMA_LIMITS.ISO_DATE_PATTERN.test(trimmed)) {
    throw new Error('Date must use YYYY-MM-DD format.');
  }
  return trimmed;
}

function assertPositiveAmount(amount: number): number {
  const num = Number(amount);
  if (!Number.isFinite(num) || num <= 0 || num > SCHEMA_LIMITS.AMOUNT_MAX) {
    throw new Error('Amount must be greater than zero.');
  }
  return Math.round(num * 100) / 100;
}

export function advanceIsoDate(isoDate: string, cadence: RecurringCadence): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const year = y || new Date().getFullYear();
  const monthIdx = (m || 1) - 1;
  const day = d || 1;

  if (cadence === 'weekly') {
    const next = new Date(year, monthIdx, day + 7);
    return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-${String(next.getDate()).padStart(2, '0')}`;
  }

  const targetYear = cadence === 'yearly' ? year + 1 : year;
  const targetMonthIdx = cadence === 'monthly' ? monthIdx + 1 : monthIdx;
  const normalized = new Date(targetYear, targetMonthIdx, 1);
  const lastDay = new Date(normalized.getFullYear(), normalized.getMonth() + 1, 0).getDate();
  const clampedDay = Math.min(day, lastDay);
  return `${normalized.getFullYear()}-${String(normalized.getMonth() + 1).padStart(2, '0')}-${String(clampedDay).padStart(2, '0')}`;
}

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }

    const displayName = clampString(
      user.displayName || user.email?.split('@')[0] || 'Account Holder',
      SCHEMA_LIMITS.DISPLAY_NAME_MAX
    );
    const email = clampString(user.email || '', SCHEMA_LIMITS.EMAIL_MAX);
    const photoURL = user.photoURL
      ? clampString(user.photoURL, SCHEMA_LIMITS.PHOTO_URL_MAX)
      : undefined;

    const payload: Record<string, unknown> = {
      uid: user.uid,
      displayName,
      email,
      currency: 'USD' as CurrencyCode,
      monthlyIncomeTarget: 0,
      monthlySavingsTargetPct: 20,
      defaultPaymentMethod: 'card' as PaymentMethod,
      theme: 'light' as ThemeMode,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    if (photoURL) {
      payload.photoURL = photoURL;
    }

    await setDoc(ref, payload);
    return {
      uid: user.uid,
      displayName,
      email,
      photoURL,
      currency: 'USD',
      monthlyIncomeTarget: 0,
      monthlySavingsTargetPct: 20,
      defaultPaymentMethod: 'card',
      theme: 'light',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export interface ProfileUpdateInput {
  displayName?: string;
  occupation?: string;
  phone?: string;
  location?: string;
  currency?: CurrencyCode;
  monthlyIncomeTarget?: number;
  monthlySavingsTargetPct?: number;
  defaultPaymentMethod?: PaymentMethod;
  theme?: ThemeMode;
}

export async function updateUserProfile(uid: string, updates: ProfileUpdateInput): Promise<void> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  if (updates.displayName !== undefined) {
    const clean = clampString(updates.displayName, SCHEMA_LIMITS.DISPLAY_NAME_MAX);
    if (clean.length < 1) throw new Error('Display name is required.');
    payload.displayName = clean;
  }
  if (updates.occupation !== undefined) {
    payload.occupation = clampString(updates.occupation, SCHEMA_LIMITS.OCCUPATION_MAX);
  }
  if (updates.phone !== undefined) {
    payload.phone = clampString(updates.phone, SCHEMA_LIMITS.PHONE_MAX);
  }
  if (updates.location !== undefined) {
    payload.location = clampString(updates.location, SCHEMA_LIMITS.LOCATION_MAX);
  }
  if (updates.currency !== undefined) {
    payload.currency = updates.currency;
  }
  if (updates.monthlyIncomeTarget !== undefined) {
    const target = Number(updates.monthlyIncomeTarget);
    if (!Number.isFinite(target) || target < 0 || target > SCHEMA_LIMITS.AMOUNT_MAX) {
      throw new Error('Monthly income target must be zero or positive.');
    }
    payload.monthlyIncomeTarget = Math.round(target * 100) / 100;
  }
  if (updates.monthlySavingsTargetPct !== undefined) {
    const pct = Number(updates.monthlySavingsTargetPct);
    if (!Number.isFinite(pct) || pct < 0 || pct > 100) {
      throw new Error('Savings target percentage must be between 0 and 100.');
    }
    payload.monthlySavingsTargetPct = Math.round(pct * 10) / 10;
  }
  if (updates.defaultPaymentMethod !== undefined) {
    payload.defaultPaymentMethod = updates.defaultPaymentMethod;
  }
  if (updates.theme !== undefined) {
    payload.theme = updates.theme;
  }

  try {
    await updateDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export interface TransactionInput {
  title: string;
  amount: number;
  type: TransactionType;
  category: string;
  paymentMethod: PaymentMethod;
  note?: string;
  date: string;
}

export async function createTransaction(uid: string, input: TransactionInput): Promise<void> {
  const colPath = `users/${uid}/transactions`;
  const ref = doc(collection(db, 'users', uid, 'transactions'));
  const title = clampString(input.title, SCHEMA_LIMITS.TITLE_MAX);
  const category = clampString(input.category, SCHEMA_LIMITS.CATEGORY_MAX);
  const amount = assertPositiveAmount(input.amount);
  const date = assertValidIsoDate(input.date);

  if (!title || !category) {
    throw new Error('Title and category are required.');
  }

  const payload: Record<string, unknown> = {
    userId: uid,
    title,
    amount,
    type: input.type,
    category,
    paymentMethod: input.paymentMethod,
    date,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const cleanNote = input.note ? clampString(input.note, SCHEMA_LIMITS.NOTE_MAX) : '';
  if (cleanNote) {
    payload.note = cleanNote;
  }

  try {
    await setDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${colPath}/${ref.id}`);
  }
}

export async function updateTransaction(
  uid: string,
  transactionId: string,
  input: TransactionInput
): Promise<void> {
  const path = `users/${uid}/transactions/${transactionId}`;
  const ref = doc(db, 'users', uid, 'transactions', transactionId);
  const title = clampString(input.title, SCHEMA_LIMITS.TITLE_MAX);
  const category = clampString(input.category, SCHEMA_LIMITS.CATEGORY_MAX);
  const amount = assertPositiveAmount(input.amount);
  const date = assertValidIsoDate(input.date);

  if (!title || !category) {
    throw new Error('Title and category are required.');
  }

  const payload: Record<string, unknown> = {
    title,
    amount,
    type: input.type,
    category,
    paymentMethod: input.paymentMethod,
    note: clampString(input.note || '', SCHEMA_LIMITS.NOTE_MAX),
    date,
    updatedAt: serverTimestamp(),
  };

  try {
    await updateDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTransaction(uid: string, transactionId: string): Promise<void> {
  const path = `users/${uid}/transactions/${transactionId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'transactions', transactionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface BudgetInput {
  name: string;
  category: string;
  amount: number;
  period: BudgetPeriod;
  customDays?: number;
  startDate: string;
}

export async function createBudget(uid: string, input: BudgetInput): Promise<void> {
  const colPath = `users/${uid}/budgets`;
  const ref = doc(collection(db, 'users', uid, 'budgets'));
  const name = clampString(input.name, SCHEMA_LIMITS.BUDGET_NAME_MAX);
  const category = clampString(input.category, SCHEMA_LIMITS.CATEGORY_MAX);
  const amount = assertPositiveAmount(input.amount);
  const startDate = assertValidIsoDate(input.startDate);

  if (!name || !category) {
    throw new Error('Budget name and category are required.');
  }

  const payload: Record<string, unknown> = {
    userId: uid,
    name,
    category,
    amount,
    period: input.period,
    startDate,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (input.period === 'custom') {
    const days = Math.round(Number(input.customDays));
    if (
      !Number.isFinite(days) ||
      days < SCHEMA_LIMITS.CUSTOM_DAYS_MIN ||
      days > SCHEMA_LIMITS.CUSTOM_DAYS_MAX
    ) {
      throw new Error('Custom days must be between 1 and 3650.');
    }
    payload.customDays = days;
  }

  try {
    await setDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${colPath}/${ref.id}`);
  }
}

export async function updateBudget(uid: string, budgetId: string, input: BudgetInput): Promise<void> {
  const path = `users/${uid}/budgets/${budgetId}`;
  const ref = doc(db, 'users', uid, 'budgets', budgetId);
  const name = clampString(input.name, SCHEMA_LIMITS.BUDGET_NAME_MAX);
  const category = clampString(input.category, SCHEMA_LIMITS.CATEGORY_MAX);
  const amount = assertPositiveAmount(input.amount);
  const startDate = assertValidIsoDate(input.startDate);

  if (!name || !category) {
    throw new Error('Budget name and category are required.');
  }

  const payload: Record<string, unknown> = {
    name,
    category,
    amount,
    period: input.period,
    startDate,
    updatedAt: serverTimestamp(),
  };

  if (input.period === 'custom') {
    const days = Math.round(Number(input.customDays));
    if (
      !Number.isFinite(days) ||
      days < SCHEMA_LIMITS.CUSTOM_DAYS_MIN ||
      days > SCHEMA_LIMITS.CUSTOM_DAYS_MAX
    ) {
      throw new Error('Custom days must be between 1 and 3650.');
    }
    payload.customDays = days;
  } else {
    payload.customDays = deleteField();
  }

  try {
    await updateDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function topUpBudget(uid: string, budgetId: string, newAmount: number): Promise<void> {
  const path = `users/${uid}/budgets/${budgetId}`;
  const amount = assertPositiveAmount(newAmount);
  try {
    await updateDoc(doc(db, 'users', uid, 'budgets', budgetId), {
      amount,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteBudget(uid: string, budgetId: string): Promise<void> {
  const path = `users/${uid}/budgets/${budgetId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'budgets', budgetId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface GoalInput {
  name: string;
  targetAmount: number;
  currentAmount: number;
  targetDate: string;
}

export async function createGoal(uid: string, input: GoalInput): Promise<void> {
  const colPath = `users/${uid}/savingsGoals`;
  const ref = doc(collection(db, 'users', uid, 'savingsGoals'));
  const name = clampString(input.name, SCHEMA_LIMITS.GOAL_NAME_MAX);
  const targetAmount = assertPositiveAmount(input.targetAmount);
  const rawCurrent = Number(input.currentAmount || 0);
  if (!Number.isFinite(rawCurrent) || rawCurrent < 0 || rawCurrent > SCHEMA_LIMITS.AMOUNT_MAX) {
    throw new Error('Saved amount must be between zero and the maximum limit.');
  }
  const currentAmount = Math.round(rawCurrent * 100) / 100;
  const targetDate = assertValidIsoDate(input.targetDate);
  const status: GoalStatus = currentAmount >= targetAmount ? 'completed' : 'active';

  if (!name) throw new Error('Goal name is required.');

  try {
    await setDoc(ref, {
      userId: uid,
      name,
      targetAmount,
      currentAmount,
      targetDate,
      status,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${colPath}/${ref.id}`);
  }
}

export async function updateGoal(uid: string, goalId: string, input: GoalInput): Promise<void> {
  const path = `users/${uid}/savingsGoals/${goalId}`;
  const name = clampString(input.name, SCHEMA_LIMITS.GOAL_NAME_MAX);
  const targetAmount = assertPositiveAmount(input.targetAmount);
  const rawCurrent = Number(input.currentAmount || 0);
  if (!Number.isFinite(rawCurrent) || rawCurrent < 0 || rawCurrent > SCHEMA_LIMITS.AMOUNT_MAX) {
    throw new Error('Saved amount must be between zero and the maximum limit.');
  }
  const currentAmount = Math.round(rawCurrent * 100) / 100;
  const targetDate = assertValidIsoDate(input.targetDate);
  const status: GoalStatus = currentAmount >= targetAmount ? 'completed' : 'active';

  if (!name) throw new Error('Goal name is required.');

  try {
    await updateDoc(doc(db, 'users', uid, 'savingsGoals', goalId), {
      name,
      targetAmount,
      currentAmount,
      targetDate,
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function contributeToGoal(
  uid: string,
  goalId: string,
  nextCurrentAmount: number,
  targetAmount: number
): Promise<void> {
  const path = `users/${uid}/savingsGoals/${goalId}`;
  const currentAmount = Math.min(
    SCHEMA_LIMITS.AMOUNT_MAX,
    Math.max(0, Math.round(nextCurrentAmount * 100) / 100)
  );
  const status: GoalStatus = currentAmount >= targetAmount ? 'completed' : 'active';

  try {
    await updateDoc(doc(db, 'users', uid, 'savingsGoals', goalId), {
      currentAmount,
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteGoal(uid: string, goalId: string): Promise<void> {
  const path = `users/${uid}/savingsGoals/${goalId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'savingsGoals', goalId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface RecurringInput {
  title: string;
  amount: number;
  type: TransactionType;
  category: string;
  paymentMethod: PaymentMethod;
  cadence: RecurringCadence;
  nextDueDate: string;
  active: boolean;
  note?: string;
}

export async function createRecurringItem(uid: string, input: RecurringInput): Promise<void> {
  const colPath = `users/${uid}/recurringItems`;
  const ref = doc(collection(db, 'users', uid, 'recurringItems'));
  const title = clampString(input.title, SCHEMA_LIMITS.TITLE_MAX);
  const category = clampString(input.category, SCHEMA_LIMITS.CATEGORY_MAX);
  const amount = assertPositiveAmount(input.amount);
  const nextDueDate = assertValidIsoDate(input.nextDueDate);

  if (!title || !category) {
    throw new Error('Title and category are required.');
  }

  const payload: Record<string, unknown> = {
    userId: uid,
    title,
    amount,
    type: input.type,
    category,
    paymentMethod: input.paymentMethod,
    cadence: input.cadence,
    nextDueDate,
    active: Boolean(input.active),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const cleanNote = input.note ? clampString(input.note, SCHEMA_LIMITS.NOTE_MAX) : '';
  if (cleanNote) {
    payload.note = cleanNote;
  }

  try {
    await setDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${colPath}/${ref.id}`);
  }
}

export async function updateRecurringItem(
  uid: string,
  itemId: string,
  input: RecurringInput
): Promise<void> {
  const path = `users/${uid}/recurringItems/${itemId}`;
  const title = clampString(input.title, SCHEMA_LIMITS.TITLE_MAX);
  const category = clampString(input.category, SCHEMA_LIMITS.CATEGORY_MAX);
  const amount = assertPositiveAmount(input.amount);
  const nextDueDate = assertValidIsoDate(input.nextDueDate);

  if (!title || !category) {
    throw new Error('Title and category are required.');
  }

  try {
    await updateDoc(doc(db, 'users', uid, 'recurringItems', itemId), {
      title,
      amount,
      type: input.type,
      category,
      paymentMethod: input.paymentMethod,
      cadence: input.cadence,
      nextDueDate,
      active: Boolean(input.active),
      note: clampString(input.note || '', SCHEMA_LIMITS.NOTE_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleRecurringItem(
  uid: string,
  itemId: string,
  active: boolean
): Promise<void> {
  const path = `users/${uid}/recurringItems/${itemId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'recurringItems', itemId), {
      active,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/**
 * Atomically logs the recurring item as a real transaction and advances its next due date.
 */
export async function postRecurringNow(
  uid: string,
  item: RecurringItemRecord,
  postingDate: string
): Promise<void> {
  const batch = writeBatch(db);
  const txRef = doc(collection(db, 'users', uid, 'transactions'));
  const itemRef = doc(db, 'users', uid, 'recurringItems', item.id);
  const safeDate = assertValidIsoDate(postingDate);
  const nextDueDate = advanceIsoDate(item.nextDueDate, item.cadence);

  const txPayload: Record<string, unknown> = {
    userId: uid,
    title: clampString(item.title, SCHEMA_LIMITS.TITLE_MAX),
    amount: assertPositiveAmount(item.amount),
    type: item.type,
    category: clampString(item.category, SCHEMA_LIMITS.CATEGORY_MAX),
    paymentMethod: item.paymentMethod,
    date: safeDate,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (item.note) {
    txPayload.note = clampString(item.note, SCHEMA_LIMITS.NOTE_MAX);
  }

  batch.set(txRef, txPayload);
  batch.update(itemRef, {
    nextDueDate,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/recurringItems/${item.id}`);
  }
}

export async function deleteRecurringItem(uid: string, itemId: string): Promise<void> {
  const path = `users/${uid}/recurringItems/${itemId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'recurringItems', itemId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
