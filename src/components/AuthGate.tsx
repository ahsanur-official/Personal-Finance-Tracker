import { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { ArrowRight, BarChart3, ShieldCheck, Target, Wallet } from 'lucide-react';
import { motion } from 'motion/react';
import { auth, googleProvider } from '../lib/firebase';

export function AuthGate() {
  const [signingIn, setSigningIn] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setError(null);
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg =
        err instanceof Error && err.message.includes('popup-closed-by-user')
          ? 'Sign-in was cancelled. Try again when ready.'
          : 'Unable to sign in with Google right now. Please try again.';
      setError(msg);
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F8FA] dark:bg-[#0B1120] flex flex-col justify-center px-4 py-10 sm:px-8">
      <div className="mx-auto w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-7 space-y-8"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-600 text-white">
              <Wallet className="h-5 w-5" />
            </div>
            <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Personal Finance Tracker
            </span>
          </div>

          <div className="space-y-4">
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-slate-900 dark:text-slate-50 leading-[1.12] max-w-xl">
              Clear money tracking across every device.
            </h1>
            <p className="text-base text-slate-600 dark:text-slate-400 max-w-lg leading-relaxed">
              Record income and expenses, track category budgets in real time, and monitor savings targets backed by your private cloud ledger.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-2 border-t border-slate-200/80 dark:border-slate-800">
            <div className="space-y-1.5">
              <BarChart3 className="h-5 w-5 text-teal-600 dark:text-teal-400" />
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Cashflow Analytics
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Monthly trends and category breakdowns update live.
              </p>
            </div>
            <div className="space-y-1.5">
              <Target className="h-5 w-5 text-teal-600 dark:text-teal-400" />
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Budgets & Goals
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Flexible spending windows and savings milestones.
              </p>
            </div>
            <div className="space-y-1.5">
              <ShieldCheck className="h-5 w-5 text-teal-600 dark:text-teal-400" />
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Private Sync
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Stored securely per account in Firebase Firestore.
              </p>
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-5"
        >
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-7 sm:p-8 space-y-6">
            <div className="space-y-1.5">
              <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
                Sign in to your ledger
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Use your Google account to sync transactions, budgets, and savings goals.
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 px-4 py-3 text-xs text-red-700 dark:text-red-300"
              >
                {error}
              </div>
            )}

            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={signingIn}
              className="w-full min-h-[48px] flex items-center justify-center gap-3 rounded-xl bg-teal-600 hover:bg-teal-700 active:scale-[0.99] disabled:opacity-60 text-white px-5 py-3 text-sm font-semibold transition-all cursor-pointer whitespace-nowrap"
            >
              <span>{signingIn ? 'Signing in...' : 'Continue with Google'}</span>
              {!signingIn && <ArrowRight className="h-4 w-4" />}
            </button>

            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Your financial records are isolated to your signed-in account and never shared with other users.
            </p>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
