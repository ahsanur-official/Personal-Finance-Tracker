# Security Specification — Personal Finance Tracker

## 1. Data Invariants

1. **Strict Owner Isolation**: Every user profile (`/users/{userId}`) and subcollection record (`transactions`, `budgets`, `savingsGoals`) is exclusively readable and writable by its verified owner (`request.auth.uid == userId`).
2. **No Cross-User Enumeration**: `allow list` on `/users/{userId}` is strictly denied (`false`) to prevent PII exposure. Every subcollection `allow list` enforces both path ownership (`request.auth.uid == userId`) and document ownership (`resource.data.userId == request.auth.uid`).
3. **Master Gate Parent Existence**: No transaction, budget plan, or savings goal can be created, updated, or deleted unless the parent `/users/{userId}` document exists.
4. **Temporal Integrity**: `createdAt` must equal `request.time` on creation and remain immutable on updates. `updatedAt` must equal `request.time` on creation and every update.
5. **Terminal State Locking**: Once a `SavingsGoal` reaches `status == 'completed'`, subsequent updates are rejected.
6. **Strict Schema & Bounds**: Every document enforces exact required and allowed keys (`hasAll` + `hasOnly`), type safety, string length caps, regex ID/date checks, and numeric range bounds.

## 2. The "Dirty Dozen" Adversarial Payloads

1. **Identity Spoofing on Create**: User A attempts to create `/users/userA/transactions/tx1` with `userId: "userB"`.
2. **Cross-Tenant Read (PII Leak)**: User B attempts to `get` `/users/userA` to read User A's email address.
3. **User Enumeration Scrape**: User A attempts to `list` `/users`.
4. **Shadow Field Injection**: User A attempts to create a transaction with an extra ghost field `isAdmin: true`.
5. **Unverified Email Write**: An authenticated user with `email_verified: false` attempts to create a transaction.
6. **Orphaned Subcollection Write**: User A attempts to create a transaction before `/users/userA` exists.
7. **Immutable Field Tampering**: User A attempts to update `createdAt` or `userId` on an existing transaction.
8. **Client Timestamp Forgery**: User A attempts to create a budget with a backdated client timestamp instead of `request.time`.
9. **ID Poisoning**: User A attempts to create a transaction with a 200-character or invalid-character document ID (`../evil`).
10. **Value Poisoning / Oversized String**: User A attempts to update a transaction `title` to a 500-character string or negative amount `-50`.
11. **Terminal State Violation**: User A attempts to update a `SavingsGoal` whose `status` is already `'completed'`.
12. **Unlisted Action Mutation**: User A attempts to update `email` on `/users/userA` (not in the allowed preference update keys).
