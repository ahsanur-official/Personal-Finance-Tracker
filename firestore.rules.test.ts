/**
 * Security Rules Verification Spec for Personal Finance Tracker
 * Documents the Dirty Dozen adversarial payloads expected to return PERMISSION_DENIED.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Identity Spoofing on Transaction Create',
    operation: 'create',
    path: '/users/userA/transactions/tx1',
    auth: { uid: 'userA', email_verified: true },
    payload: {
      userId: 'userB',
      title: 'Spoofed',
      amount: 100,
      type: 'expense',
      category: 'Food',
      paymentMethod: 'card',
      date: '2026-12-11',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Cross-Tenant PII Read',
    operation: 'get',
    path: '/users/userA',
    auth: { uid: 'userB', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Users Collection Enumeration',
    operation: 'list',
    path: '/users',
    auth: { uid: 'userA', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Shadow Field Injection',
    operation: 'create',
    path: '/users/userA/transactions/tx2',
    auth: { uid: 'userA', email_verified: true },
    payload: {
      userId: 'userA',
      title: 'Groceries',
      amount: 45,
      type: 'expense',
      category: 'Food',
      paymentMethod: 'card',
      date: '2026-12-11',
      isAdmin: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Unverified Email Write',
    operation: 'create',
    path: '/users/userA/transactions/tx3',
    auth: { uid: 'userA', email_verified: false },
    payload: {
      userId: 'userA',
      title: 'Coffee',
      amount: 5,
      type: 'expense',
      category: 'Dining',
      paymentMethod: 'cash',
      date: '2026-12-11',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Orphaned Subcollection Write Without Parent User',
    operation: 'create',
    path: '/users/ghostUser/transactions/tx4',
    auth: { uid: 'ghostUser', email_verified: true },
    payload: {
      userId: 'ghostUser',
      title: 'Orphan',
      amount: 20,
      type: 'expense',
      category: 'Other',
      paymentMethod: 'cash',
      date: '2026-12-11',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Immutable Field Tampering on Update',
    operation: 'update',
    path: '/users/userA/transactions/tx1',
    auth: { uid: 'userA', email_verified: true },
    payload: { userId: 'userB' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Client Timestamp Forgery',
    operation: 'create',
    path: '/users/userA/budgets/b1',
    auth: { uid: 'userA', email_verified: true },
    payload: {
      userId: 'userA',
      name: 'Monthly',
      category: 'All',
      amount: 1000,
      period: 'monthly',
      startDate: '2026-12-01',
      createdAt: '2020-01-01T00:00:00Z',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'ID Poisoning With Oversized Document ID',
    operation: 'create',
    path: `/users/userA/transactions/${'a'.repeat(160)}`,
    auth: { uid: 'userA', email_verified: true },
    payload: {
      userId: 'userA',
      title: 'Bad ID',
      amount: 10,
      type: 'expense',
      category: 'Food',
      paymentMethod: 'cash',
      date: '2026-12-11',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Value Poisoning With Negative Amount',
    operation: 'update',
    path: '/users/userA/transactions/tx1',
    auth: { uid: 'userA', email_verified: true },
    payload: { amount: -50 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Terminal State Violation on Completed Savings Goal',
    operation: 'update',
    path: '/users/userA/savingsGoals/goalCompleted',
    auth: { uid: 'userA', email_verified: true },
    payload: { currentAmount: 0, status: 'active' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Unauthorized Email Mutation on Profile Update',
    operation: 'update',
    path: '/users/userA',
    auth: { uid: 'userA', email_verified: true },
    payload: { email: 'hijacked@example.com' },
    expected: 'PERMISSION_DENIED',
  },
];
