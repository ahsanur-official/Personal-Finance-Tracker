import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { collection, doc, limit, onSnapshot, query, where } from 'firebase/firestore';
import { AlertCircle, CheckCircle2, Info } from 'lucide-react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { AppShell } from './components/AppShell';
import { AuthGate } from './components/AuthGate';
import { BudgetModal } from './components/BudgetModal';
import { BudgetsView } from './components/BudgetsView';
import { GoalModal } from './components/GoalModal';
import { GoalsView } from './components/GoalsView';
import { OverviewView } from './components/OverviewView';
import { ProfileView } from './components/ProfileView';
import { RecurringModal } from './components/RecurringModal';
import { RecurringView } from './components/RecurringView';
import { ReportPrintModal } from './components/ReportPrintModal';
import { TransactionModal } from './components/TransactionModal';
import { TransactionsView } from './components/TransactionsView';
import {
  auth,
  db,
  handleFirestoreError,
  isFirebaseConfigured,
  OperationType,
} from './lib/firebase';
import { getTodayIso } from './lib/format';
import {
  contributeToGoal,
  createBudget,
  createGoal,
  createRecurringItem,
  createTransaction,
  deleteBudget,
  deleteGoal,
  deleteRecurringItem,
  deleteTransaction,
  ensureUserProfile,
  postRecurringNow,
  toggleRecurringItem,
  topUpBudget,
  updateBudget,
  updateGoal,
  updateRecurringItem,
  updateTransaction,
  updateUserProfile,
  type BudgetInput,
  type GoalInput,
  type ProfileUpdateInput,
  type RecurringInput,
  type TransactionInput,
} from './services/financeService';
import type {
  ActiveTab,
  BudgetPlanRecord,
  CurrencyCode,
  PaymentMethod,
  RecurringItemRecord,
  SavingsGoalRecord,
  ThemeMode,
  TransactionRecord,
  UserProfile,
} from './types/finance';

interface ToastMessage {
  id: number;
  text: string;
  tone: 'success' | 'info' | 'error';
}

function getReadableError(err: unknown, fallback: string): string {
  if (!(err instanceof Error)) return fallback;
  try {
    const parsed = JSON.parse(err.message);
    if (parsed && typeof parsed.error === 'string') {
      if (parsed.error.includes('Missing or insufficient permissions')) {
        return 'Permission denied. Please refresh or sign in again.';
      }
      return parsed.error;
    }
  } catch {
    // Plain error message
  }
  return err.message || fallback;
}

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileReady, setProfileReady] = useState(false);

  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [budgets, setBudgets] = useState<BudgetPlanRecord[]>([]);
  const [goals, setGoals] = useState<SavingsGoalRecord[]>([]);
  const [recurringItems, setRecurringItems] = useState<RecurringItemRecord[]>([]);
  const [dataLoading, setDataLoading] = useState(true);

  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [theme, setTheme] = useState<ThemeMode>(() => {
    if (typeof window !== 'undefined') {
      const saved = window.localStorage.getItem('pft-theme');
      if (saved === 'dark' || saved === 'light') return saved;
    }
    return 'light';
  });

  // Modal states
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<TransactionRecord | null>(null);
  const [budgetModalOpen, setBudgetModalOpen] = useState(false);
  const [editingBudget, setEditingBudget] = useState<BudgetPlanRecord | null>(null);
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<SavingsGoalRecord | null>(null);
  const [recurringModalOpen, setRecurringModalOpen] = useState(false);
  const [editingRecurring, setEditingRecurring] = useState<RecurringItemRecord | null>(null);
  const [reportModalOpen, setReportModalOpen] = useState(false);

  // Toast & error boundary state
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [runtimeError, setRuntimeError] = useState<Error | null>(null);

  if (runtimeError) {
    throw runtimeError;
  }

  const pushToast = useCallback((text: string, tone: 'success' | 'info' | 'error' = 'success') => {
    const id = Date.now();
    setToast({ id, text, tone });
    window.setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 3200);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      window.localStorage.setItem('pft-theme', theme);
    } catch {
      // Ignore storage failures
    }
  }, [theme]);

  useEffect(() => {
    if (!isFirebaseConfigured) {
      setAuthReady(true);
      setDataLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);

      if (!nextUser) {
        setProfile(null);
        setProfileReady(false);
        setTransactions([]);
        setBudgets([]);
        setGoals([]);
        setRecurringItems([]);
        setDataLoading(false);
        return;
      }

      setDataLoading(true);
      try {
        const ensured = await ensureUserProfile(nextUser);
        setProfile(ensured);
        setTheme(ensured.theme);
        setProfileReady(true);
      } catch (err) {
        setRuntimeError(err instanceof Error ? err : new Error(String(err)));
      }
    });

    return unsubscribe;
  }, []);

  const uid = user?.uid ?? null;

  useEffect(() => {
    if (!authReady || !uid || !profileReady) return;

    let txLoaded = false;
    let budgetsLoaded = false;
    let goalsLoaded = false;
    let recurringLoaded = false;
    const checkLoaded = () => {
      if (txLoaded && budgetsLoaded && goalsLoaded && recurringLoaded) {
        setDataLoading(false);
      }
    };

    const profileRef = doc(db, 'users', uid);
    const unsubProfile = onSnapshot(
      profileRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as UserProfile;
          setProfile(data);
          setTheme(data.theme);
        }
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.GET, `users/${uid}`);
        } catch (err) {
          setRuntimeError(err instanceof Error ? err : new Error(String(err)));
        }
      }
    );

    const txQuery = query(
      collection(db, 'users', uid, 'transactions'),
      where('userId', '==', uid),
      limit(250)
    );
    const unsubTx = onSnapshot(
      txQuery,
      (snapshot) => {
        const list: TransactionRecord[] = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<TransactionRecord, 'id'>),
        }));
        list.sort((a, b) => {
          const dateCmp = b.date.localeCompare(a.date);
          if (dateCmp !== 0) return dateCmp;
          const aMs = a.createdAt?.toMillis?.() ?? 0;
          const bMs = b.createdAt?.toMillis?.() ?? 0;
          return bMs - aMs;
        });
        setTransactions(list);
        txLoaded = true;
        checkLoaded();
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, `users/${uid}/transactions`);
        } catch (err) {
          setRuntimeError(err instanceof Error ? err : new Error(String(err)));
        }
      }
    );

    const budgetQuery = query(
      collection(db, 'users', uid, 'budgets'),
      where('userId', '==', uid),
      limit(50)
    );
    const unsubBudgets = onSnapshot(
      budgetQuery,
      (snapshot) => {
        const list: BudgetPlanRecord[] = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<BudgetPlanRecord, 'id'>),
        }));
        list.sort((a, b) => b.startDate.localeCompare(a.startDate));
        setBudgets(list);
        budgetsLoaded = true;
        checkLoaded();
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, `users/${uid}/budgets`);
        } catch (err) {
          setRuntimeError(err instanceof Error ? err : new Error(String(err)));
        }
      }
    );

    const goalQuery = query(
      collection(db, 'users', uid, 'savingsGoals'),
      where('userId', '==', uid),
      limit(50)
    );
    const unsubGoals = onSnapshot(
      goalQuery,
      (snapshot) => {
        const list: SavingsGoalRecord[] = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<SavingsGoalRecord, 'id'>),
        }));
        list.sort((a, b) => {
          if (a.status !== b.status) return a.status === 'active' ? -1 : 1;
          return a.targetDate.localeCompare(b.targetDate);
        });
        setGoals(list);
        goalsLoaded = true;
        checkLoaded();
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, `users/${uid}/savingsGoals`);
        } catch (err) {
          setRuntimeError(err instanceof Error ? err : new Error(String(err)));
        }
      }
    );

    const recurringQuery = query(
      collection(db, 'users', uid, 'recurringItems'),
      where('userId', '==', uid),
      limit(50)
    );
    const unsubRecurring = onSnapshot(
      recurringQuery,
      (snapshot) => {
        const list: RecurringItemRecord[] = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<RecurringItemRecord, 'id'>),
        }));
        list.sort((a, b) => {
          if (a.active !== b.active) return a.active ? -1 : 1;
          return a.nextDueDate.localeCompare(b.nextDueDate);
        });
        setRecurringItems(list);
        recurringLoaded = true;
        checkLoaded();
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, `users/${uid}/recurringItems`);
        } catch (err) {
          setRuntimeError(err instanceof Error ? err : new Error(String(err)));
        }
      }
    );

    return () => {
      unsubProfile();
      unsubTx();
      unsubBudgets();
      unsubGoals();
      unsubRecurring();
    };
  }, [authReady, uid, profileReady]);

  const currency: CurrencyCode = profile?.currency ?? 'USD';
  const defaultPaymentMethod: PaymentMethod = profile?.defaultPaymentMethod ?? 'card';

  const handleToggleTheme = async () => {
    const nextTheme: ThemeMode = theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
    if (uid) {
      try {
        await updateUserProfile(uid, { theme: nextTheme });
      } catch (err) {
        pushToast(getReadableError(err, 'Unable to save theme preference.'), 'error');
      }
    }
  };

  const handleSaveTransaction = async (input: TransactionInput) => {
    if (!uid) return;
    if (editingTx) {
      await updateTransaction(uid, editingTx.id, input);
      pushToast('Transaction updated');
    } else {
      await createTransaction(uid, input);
      pushToast('Transaction added to ledger');
    }
    setEditingTx(null);
  };

  const handleDeleteTransaction = async (tx: TransactionRecord) => {
    if (!uid) return;
    try {
      await deleteTransaction(uid, tx.id);
      pushToast(`Deleted "${tx.title}"`, 'info');
    } catch (err) {
      pushToast(getReadableError(err, 'Unable to delete transaction.'), 'error');
    }
  };

  const handleSaveBudget = async (input: BudgetInput) => {
    if (!uid) return;
    if (editingBudget) {
      await updateBudget(uid, editingBudget.id, input);
      pushToast('Budget plan updated');
    } else {
      await createBudget(uid, input);
      pushToast('Budget plan created');
    }
    setEditingBudget(null);
  };

  const handleTopUpBudget = async (budget: BudgetPlanRecord, added: number) => {
    if (!uid) return;
    try {
      await topUpBudget(uid, budget.id, budget.amount + added);
      pushToast(`Added funds to "${budget.name}"`);
    } catch (err) {
      pushToast(getReadableError(err, 'Unable to update budget limit.'), 'error');
    }
  };

  const handleDeleteBudget = async (budget: BudgetPlanRecord) => {
    if (!uid) return;
    try {
      await deleteBudget(uid, budget.id);
      pushToast(`Deleted "${budget.name}"`, 'info');
    } catch (err) {
      pushToast(getReadableError(err, 'Unable to delete budget.'), 'error');
    }
  };

  const handleSaveGoal = async (input: GoalInput) => {
    if (!uid) return;
    if (editingGoal) {
      await updateGoal(uid, editingGoal.id, input);
      pushToast('Savings goal updated');
    } else {
      await createGoal(uid, input);
      pushToast('Savings goal created');
    }
    setEditingGoal(null);
  };

  const handleContributeGoal = async (goal: SavingsGoalRecord, added: number) => {
    if (!uid) return;
    const nextAmount = goal.currentAmount + added;
    try {
      await contributeToGoal(uid, goal.id, nextAmount, goal.targetAmount);
      pushToast(
        nextAmount >= goal.targetAmount
          ? `Goal "${goal.name}" completed`
          : `Logged contribution toward "${goal.name}"`
      );
    } catch (err) {
      pushToast(getReadableError(err, 'Unable to log contribution.'), 'error');
    }
  };

  const handleDeleteGoal = async (goal: SavingsGoalRecord) => {
    if (!uid) return;
    try {
      await deleteGoal(uid, goal.id);
      pushToast(`Deleted "${goal.name}"`, 'info');
    } catch (err) {
      pushToast(getReadableError(err, 'Unable to delete savings goal.'), 'error');
    }
  };

  const handleSaveRecurring = async (input: RecurringInput) => {
    if (!uid) return;
    if (editingRecurring) {
      await updateRecurringItem(uid, editingRecurring.id, input);
      pushToast('Recurring schedule updated');
    } else {
      await createRecurringItem(uid, input);
      pushToast('Recurring schedule created');
    }
    setEditingRecurring(null);
  };

  const handleToggleRecurring = async (item: RecurringItemRecord) => {
    if (!uid) return;
    try {
      await toggleRecurringItem(uid, item.id, !item.active);
      pushToast(item.active ? `Paused "${item.title}"` : `Resumed "${item.title}"`, 'info');
    } catch (err) {
      pushToast(getReadableError(err, 'Unable to update schedule status.'), 'error');
    }
  };

  const handlePostRecurringNow = async (item: RecurringItemRecord) => {
    if (!uid) return;
    try {
      await postRecurringNow(uid, item, getTodayIso());
      pushToast(`Logged "${item.title}" and scheduled next cycle`);
    } catch (err) {
      pushToast(getReadableError(err, 'Unable to log recurring entry.'), 'error');
    }
  };

  const handleDeleteRecurring = async (item: RecurringItemRecord) => {
    if (!uid) return;
    try {
      await deleteRecurringItem(uid, item.id);
      pushToast(`Deleted "${item.title}"`, 'info');
    } catch (err) {
      pushToast(getReadableError(err, 'Unable to delete recurring schedule.'), 'error');
    }
  };

  const handleUpdateProfile = async (updates: ProfileUpdateInput) => {
    if (!uid) return;
    if (updates.theme) setTheme(updates.theme);
    await updateUserProfile(uid, updates);
    pushToast('Profile saved');
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
      setActiveTab('overview');
      pushToast('Signed out', 'info');
    } catch (err) {
      pushToast(getReadableError(err, 'Unable to sign out.'), 'error');
    }
  };

  if (!isFirebaseConfigured) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-[#F7F8FA] dark:bg-[#0B1120]">
        <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-7 sm:p-8 space-y-4">
          <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
            Firebase configuration required
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            Set your <code className="font-mono text-xs">VITE_FIREBASE_*</code> environment variables in Netlify or Vercel (see <code className="font-mono text-xs">.env.example</code>) and redeploy to connect your Firebase project.
          </p>
        </div>
      </div>
    );
  }

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7F8FA] dark:bg-[#0B1120]">
        <div className="h-8 w-8 rounded-full border-2 border-teal-600 border-t-transparent animate-spin" />
      </div>
    );
  }

  if (!user) {
    return (
      <MotionConfig reducedMotion="user">
        <AuthGate />
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <AppShell
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenNewTransaction={() => {
          setEditingTx(null);
          setTxModalOpen(true);
        }}
        onOpenReportModal={() => setReportModalOpen(true)}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        profile={profile}
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          >
            {activeTab === 'overview' && (
              <OverviewView
                transactions={transactions}
                budgets={budgets}
                goals={goals}
                recurringItems={recurringItems}
                currency={currency}
                monthlyIncomeTarget={profile?.monthlyIncomeTarget ?? 0}
                monthlySavingsTargetPct={profile?.monthlySavingsTargetPct ?? 20}
                loading={dataLoading}
                onNavigate={setActiveTab}
                onNewTransaction={() => {
                  setEditingTx(null);
                  setTxModalOpen(true);
                }}
                onOpenReportModal={() => setReportModalOpen(true)}
                onEditTransaction={(tx) => {
                  setEditingTx(tx);
                  setTxModalOpen(true);
                }}
                onDeleteTransaction={handleDeleteTransaction}
                onPostRecurringNow={handlePostRecurringNow}
              />
            )}

            {activeTab === 'transactions' && (
              <TransactionsView
                transactions={transactions}
                currency={currency}
                loading={dataLoading}
                onNewTransaction={() => {
                  setEditingTx(null);
                  setTxModalOpen(true);
                }}
                onOpenReportModal={() => setReportModalOpen(true)}
                onEditTransaction={(tx) => {
                  setEditingTx(tx);
                  setTxModalOpen(true);
                }}
                onDeleteTransaction={handleDeleteTransaction}
              />
            )}

            {activeTab === 'budgets' && (
              <BudgetsView
                budgets={budgets}
                transactions={transactions}
                currency={currency}
                loading={dataLoading}
                onCreateBudget={() => {
                  setEditingBudget(null);
                  setBudgetModalOpen(true);
                }}
                onEditBudget={(b) => {
                  setEditingBudget(b);
                  setBudgetModalOpen(true);
                }}
                onTopUpBudget={handleTopUpBudget}
                onDeleteBudget={handleDeleteBudget}
              />
            )}

            {activeTab === 'goals' && (
              <GoalsView
                goals={goals}
                currency={currency}
                loading={dataLoading}
                onCreateGoal={() => {
                  setEditingGoal(null);
                  setGoalModalOpen(true);
                }}
                onEditGoal={(g) => {
                  setEditingGoal(g);
                  setGoalModalOpen(true);
                }}
                onContributeGoal={handleContributeGoal}
                onDeleteGoal={handleDeleteGoal}
              />
            )}

            {activeTab === 'recurring' && (
              <RecurringView
                items={recurringItems}
                currency={currency}
                loading={dataLoading}
                onCreateItem={() => {
                  setEditingRecurring(null);
                  setRecurringModalOpen(true);
                }}
                onEditItem={(item) => {
                  setEditingRecurring(item);
                  setRecurringModalOpen(true);
                }}
                onToggleActive={handleToggleRecurring}
                onPostNow={handlePostRecurringNow}
                onDeleteItem={handleDeleteRecurring}
              />
            )}

            {activeTab === 'profile' && (
              <ProfileView
                profile={profile}
                transactions={transactions}
                budgets={budgets}
                goals={goals}
                recurringItems={recurringItems}
                onUpdateProfile={handleUpdateProfile}
                onOpenReportModal={() => setReportModalOpen(true)}
                onSignOut={handleSignOut}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </AppShell>

      {/* Modals */}
      <TransactionModal
        open={txModalOpen}
        initialData={editingTx}
        currency={currency}
        defaultPaymentMethod={defaultPaymentMethod}
        onClose={() => {
          setTxModalOpen(false);
          setEditingTx(null);
        }}
        onSubmit={handleSaveTransaction}
      />

      <BudgetModal
        open={budgetModalOpen}
        initialData={editingBudget}
        currency={currency}
        onClose={() => {
          setBudgetModalOpen(false);
          setEditingBudget(null);
        }}
        onSubmit={handleSaveBudget}
      />

      <GoalModal
        open={goalModalOpen}
        initialData={editingGoal}
        currency={currency}
        onClose={() => {
          setGoalModalOpen(false);
          setEditingGoal(null);
        }}
        onSubmit={handleSaveGoal}
      />

      <RecurringModal
        open={recurringModalOpen}
        initialData={editingRecurring}
        currency={currency}
        defaultPaymentMethod={defaultPaymentMethod}
        onClose={() => {
          setRecurringModalOpen(false);
          setEditingRecurring(null);
        }}
        onSubmit={handleSaveRecurring}
      />

      <ReportPrintModal
        open={reportModalOpen}
        onClose={() => setReportModalOpen(false)}
        profile={profile}
        currency={currency}
        transactions={transactions}
        budgets={budgets}
        goals={goals}
        recurringItems={recurringItems}
        onExportSuccess={(label) => pushToast(`Downloaded PDF statement (${label})`)}
      />

      {/* Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            role="status"
            aria-live="polite"
            className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 px-4 py-2.5 text-xs sm:text-sm font-medium shadow-lg whitespace-nowrap print:hidden"
          >
            {toast.tone === 'success' ? (
              <CheckCircle2 className="h-4 w-4 text-teal-400 dark:text-teal-600 shrink-0" />
            ) : toast.tone === 'error' ? (
              <AlertCircle className="h-4 w-4 text-red-400 dark:text-red-600 shrink-0" />
            ) : (
              <Info className="h-4 w-4 text-slate-300 dark:text-slate-600 shrink-0" />
            )}
            <span>{toast.text}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </MotionConfig>
  );
}
