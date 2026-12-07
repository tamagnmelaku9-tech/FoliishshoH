import React, { useState } from 'react';
import { Fuel, Lock, ShieldCheck, ArrowRight, AlertCircle } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

export function SignInScreen() {
  const { signInWithGoogle, authError } = useAuth();
  const [signingIn, setSigningIn] = useState(false);

  const handleSignIn = async () => {
    setSigningIn(true);
    try {
      await signInWithGoogle();
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B1411] text-[#F3F7F5] flex flex-col justify-between px-6 py-10">
      <div className="max-w-5xl w-full mx-auto flex items-center justify-between border-b border-[#243E34] pb-5">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-[#172922] border border-[#243E34] flex items-center justify-center text-emerald-400">
            <Fuel className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <span className="font-display text-lg font-semibold tracking-tight text-white">
              ፎሊሾ · Foliishsho
            </span>
          </div>
        </div>
        <span className="text-xs text-slate-400">Hawassa Fuel Operations</span>
      </div>

      <main className="max-w-5xl w-full mx-auto my-auto py-12 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-7 space-y-6">
          <p className="text-xs font-medium text-emerald-400 tracking-wide">
            Coordinators &amp; Station Managers Portal
          </p>
          <h1
            className="font-display text-3xl sm:text-4xl font-semibold text-white leading-tight"
            style={{ textWrap: 'balance' }}
          >
            Keep Hawassa roads clear with synchronized fuel queue dispatch
          </h1>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl">
            Manage live driver check-ins, toggle benzine availability across 15 Hawassa fuel
            stations, and enforce the daily 1-refill quota in real time alongside the
            Foliishsho Driver App.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-[#243E34]">
            <div className="pt-3">
              <div className="font-mono text-lg font-semibold text-white tabular-nums">15</div>
              <div className="text-xs text-slate-400 mt-0.5">Active Hawassa stations</div>
            </div>
            <div className="pt-3">
              <div className="font-mono text-lg font-semibold text-white tabular-nums">1 / Day</div>
              <div className="text-xs text-slate-400 mt-0.5">EAT quota enforcement</div>
            </div>
            <div className="pt-3">
              <div className="font-mono text-lg font-semibold text-white tabular-nums">Live Sync</div>
              <div className="text-xs text-slate-400 mt-0.5">Direct driver app dispatch</div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="bg-[#172922] border border-[#243E34] rounded-xl p-7 space-y-6">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 text-xs font-medium text-emerald-400">
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                <span>Authorized Operations Access</span>
              </div>
              <h2 className="font-display text-xl font-semibold text-white">
                Coordinator Sign In
              </h2>
              <p className="text-xs text-slate-300 leading-relaxed">
                Sign in with your authorized Google account. After signing in, select your
                assigned Hawassa station or City Supervisor mode.
              </p>
            </div>

            {authError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 p-3 rounded-lg bg-rose-950/60 border border-rose-800/70 text-xs text-rose-200"
              >
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{authError}</span>
              </div>
            )}

            <button
              type="button"
              onClick={handleSignIn}
              disabled={signingIn}
              className="w-full flex items-center justify-center gap-2.5 py-3 px-5 rounded-lg bg-[#10B981] hover:bg-[#22C55E] disabled:opacity-60 text-[#07130E] font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>{signingIn ? 'Verifying Google Session...' : 'Sign in with Google'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>

            <div className="flex items-center gap-2 pt-3 border-t border-[#243E34] text-xs text-slate-400">
              <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
              <span>Strictly for Hawassa station coordinators &amp; traffic supervisors.</span>
            </div>
          </div>
        </div>
      </main>

      <footer className="max-w-5xl w-full mx-auto border-t border-[#243E34] pt-5 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
        <span>ፎሊሾ (Foliishsho) Operations Portal</span>
        <span>Hawassa City Fuel Queue &amp; Quota Control</span>
      </footer>
    </div>
  );
}
