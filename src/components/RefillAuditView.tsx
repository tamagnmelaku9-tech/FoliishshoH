import React, { useState } from 'react';
import {
  AlertOctagon,
  CheckCircle2,
  RotateCcw,
  Search,
  ShieldAlert,
  X,
} from 'lucide-react';
import { refillAuditService } from '../services/coordinatorApi';
import type { Driver, RefillLog } from '../types/fawlesho';

interface RefillAuditViewProps {
  logs: RefillLog[];
  drivers: Driver[];
  loading: boolean;
  onOverrideDriver: (driverId: string, reason: string) => Promise<void>;
}

export function RefillAuditView({
  logs,
  drivers,
  loading,
  onOverrideDriver,
}: RefillAuditViewProps) {
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchResult, setSearchResult] = useState<{
    query: string;
    drivers: Driver[];
    logs: RefillLog[];
  } | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);

  const [overrideTarget, setOverrideTarget] = useState<Driver | null>(null);
  const [overrideReason, setOverrideReason] = useState('');
  const [overriding, setOverriding] = useState(false);
  const [overrideError, setOverrideError] = useState<string | null>(null);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) {
      setSearchResult(null);
      return;
    }

    setSearching(true);
    setSearchError(null);
    try {
      const result = await refillAuditService.lookupDriver(trimmed);
      setSearchResult({ query: trimmed, ...result });
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : 'Lookup failed.');
    } finally {
      setSearching(false);
    }
  };

  const handleQuickLookup = async (plate: string) => {
    setQuery(plate);
    setSearching(true);
    setSearchError(null);
    try {
      const result = await refillAuditService.lookupDriver(plate);
      setSearchResult({ query: plate, ...result });
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : 'Lookup failed.');
    } finally {
      setSearching(false);
    }
  };

  const handleConfirmOverride = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!overrideTarget) return;
    if (overrideReason.trim().length < 5) {
      setOverrideError('Please enter an explicit emergency override reason (at least 5 characters).');
      return;
    }

    setOverriding(true);
    setOverrideError(null);
    try {
      await onOverrideDriver(overrideTarget.id, overrideReason.trim());
      const latestQuery = query.trim();
      setOverrideTarget(null);
      setOverrideReason('');
      if (latestQuery) {
        const refreshed = await refillAuditService.lookupDriver(latestQuery);
        setSearchResult({ query: latestQuery, ...refreshed });
      }
    } catch (err) {
      setOverrideError(err instanceof Error ? err.message : 'Failed to override daily lock.');
    } finally {
      setOverriding(false);
    }
  };

  const lockedCount = drivers.filter((d) => d.isDailyLocked).length;

  return (
    <div className="space-y-6">
      <div className="bg-[#172922] border border-[#243E34] rounded-xl p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-display text-lg font-semibold text-white">
              Once-Per-Day Refill Verification &amp; Anti-Duplicate Guard
            </h2>
            <p className="text-xs text-slate-400">
              Verify any vehicle plate or phone number across all 15 Hawassa fuel stations before
              dispatching fuel.
            </p>
          </div>
          <div className="text-xs text-slate-300 font-mono tabular-nums shrink-0">
            {lockedCount} vehicles locked today (1/1 EAT)
          </div>
        </div>

        <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Enter Plate Number (e.g. ET-3-A73011) or Phone (+251...)"
              aria-label="Search vehicle plate number or driver phone number"
              className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-[#0B1411] border border-[#243E34] text-sm text-white placeholder:text-slate-500 font-mono focus:outline-none focus:border-emerald-500"
            />
          </div>
          <button
            type="submit"
            disabled={searching}
            className="px-5 py-2.5 rounded-lg bg-[#10B981] hover:bg-[#22C55E] disabled:opacity-60 text-[#07130E] text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            {searching ? 'Checking Hawassa Logs...' : 'Verify Daily Quota'}
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
          <span>Quick verify:</span>
          {drivers
            .filter((d) => d.isDailyLocked)
            .slice(0, 3)
            .map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => handleQuickLookup(d.plateNumber)}
                className="font-mono text-xs text-amber-300 hover:text-amber-200 underline underline-offset-4 cursor-pointer"
              >
                {d.plateNumber}
              </button>
            ))}
          {drivers
            .filter((d) => !d.isDailyLocked)
            .slice(0, 2)
            .map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => handleQuickLookup(d.plateNumber)}
                className="font-mono text-xs text-emerald-400 hover:text-emerald-300 underline underline-offset-4 cursor-pointer"
              >
                {d.plateNumber}
              </button>
            ))}
        </div>

        {searchError && (
          <div role="alert" className="text-xs text-rose-300 bg-rose-950/50 border border-rose-800/60 rounded-lg px-3 py-2">
            {searchError}
          </div>
        )}

        {searchResult && (
          <div className="pt-4 border-t border-[#243E34] space-y-3">
            {searchResult.drivers.length === 0 ? (
              <div className="p-4 rounded-lg bg-[#0B1411] border border-[#243E34] text-xs text-slate-300">
                No registered Hawassa driver matched <span className="font-mono text-white">{searchResult.query}</span>.
              </div>
            ) : (
              searchResult.drivers.map((driver) => {
                const latestDriverLog = searchResult.logs.find(
                  (l) => l.driverId === driver.id && !l.isOverride,
                );
                return (
                  <div
                    key={driver.id}
                    className={`p-4 rounded-xl border flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 ${
                      driver.isDailyLocked
                        ? 'bg-rose-950/30 border-rose-800/70'
                        : 'bg-emerald-950/25 border-emerald-800/60'
                    }`}
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2.5">
                        {driver.isDailyLocked ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-300">
                            <AlertOctagon className="w-4 h-4 text-rose-400" aria-hidden="true" />
                            <span>BLOCKED — 1/1 Daily Quota Already Used Today</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                            <CheckCircle2 className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                            <span>ELIGIBLE — 0/1 Daily Quota Used</span>
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-white">
                        <span className="font-mono font-semibold text-emerald-300">
                          {driver.plateNumber}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-medium">{driver.fullName}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono text-xs text-slate-300">{driver.phoneNumber}</span>
                      </div>

                      {driver.isDailyLocked && latestDriverLog && (
                        <div className="text-xs text-rose-200/90">
                          Refueled at <span className="font-semibold">{latestDriverLog.stationName}</span>{' '}
                          · Ticket <span className="font-mono">{latestDriverLog.ticketNumber}</span>{' '}
                          ·{' '}
                          <span className="font-mono tabular-nums">
                            {new Date(latestDriverLog.timestamp).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}{' '}
                            EAT
                          </span>{' '}
                          · Verified by {latestDriverLog.verifiedByCoordinator}
                        </div>
                      )}
                    </div>

                    {driver.isDailyLocked && (
                      <button
                        type="button"
                        onClick={() => {
                          setOverrideTarget(driver);
                          setOverrideReason('');
                          setOverrideError(null);
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0B1411] hover:bg-[#111E19] border border-amber-600/60 text-xs font-semibold text-amber-300 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                      >
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Emergency Override / Reset Lock</span>
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>

      <div className="bg-[#172922] border border-[#243E34] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#243E34] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-sm font-semibold text-white">
              Hawassa City Daily Refill &amp; Override Audit Log
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Cross-station verification ledger (East Africa Time · UTC+3)
            </p>
          </div>
          <span className="font-mono text-xs text-slate-400 tabular-nums">
            {logs.length} verified entries
          </span>
        </div>

        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-11 rounded-lg bg-[#111E19] border border-[#243E34] animate-pulse"
              />
            ))}
          </div>
        ) : logs.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400">
            No completed refills logged yet today.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#243E34] bg-[#111E19] text-xs text-slate-400">
                  <th className="py-3 px-4 whitespace-nowrap">Time (EAT)</th>
                  <th className="py-3 px-4 whitespace-nowrap">Plate Number</th>
                  <th className="py-3 px-4 whitespace-nowrap">Driver</th>
                  <th className="py-3 px-4 whitespace-nowrap">Hawassa Station</th>
                  <th className="py-3 px-4 whitespace-nowrap">Ticket</th>
                  <th className="py-3 px-4 whitespace-nowrap">Verified By</th>
                  <th className="py-3 px-4 whitespace-nowrap">Enforcement Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#243E34] text-xs">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-[#111E19]/60 transition-colors">
                    <td className="py-3 px-4 font-mono text-slate-300 whitespace-nowrap tabular-nums">
                      {log.refillDateEAT}{' '}
                      {new Date(log.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="py-3 px-4 font-mono font-semibold text-emerald-300 whitespace-nowrap">
                      {log.plateNumber}
                    </td>
                    <td className="py-3 px-4 text-white whitespace-nowrap">
                      {log.driverName || log.driverId}
                    </td>
                    <td className="py-3 px-4 text-slate-200 max-w-xs truncate">
                      {log.stationName}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-300 whitespace-nowrap">
                      {log.ticketNumber}
                    </td>
                    <td className="py-3 px-4 text-slate-300 whitespace-nowrap">
                      {log.verifiedByCoordinator}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {log.isOverride ? (
                        <span className="inline-flex items-center gap-1.5 text-amber-300 font-medium">
                          <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>Override: {log.overrideReason}</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-emerald-400 font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>1/1 Daily Quota Enforced</span>
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {overrideTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="override-modal-title"
        >
          <div className="w-full max-w-md bg-[#172922] border border-[#243E34] rounded-xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-[#243E34] pb-3">
              <div>
                <h3 id="override-modal-title" className="font-display text-base font-semibold text-white">
                  Authorize Daily Quota Override
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  Resetting daily lock for{' '}
                  <span className="font-mono text-emerald-300">{overrideTarget.plateNumber}</span> (
                  {overrideTarget.fullName})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOverrideTarget(null)}
                aria-label="Close override dialog"
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#111E19] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmOverride} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="override-reason" className="block text-xs font-medium text-slate-300">
                  Emergency Reason (recorded in permanent audit log)
                </label>
                <textarea
                  id="override-reason"
                  rows={3}
                  required
                  value={overrideReason}
                  onChange={(e) => setOverrideReason(e.target.value)}
                  placeholder="e.g. Ambulance / hospital emergency dispatch verified by traffic supervisor"
                  className="w-full px-3 py-2 rounded-lg bg-[#0B1411] border border-[#243E34] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
                />
              </div>

              {overrideError && (
                <div role="alert" className="text-xs text-rose-300 bg-rose-950/50 border border-rose-800/60 rounded-lg px-3 py-2">
                  {overrideError}
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#243E34]">
                <button
                  type="button"
                  onClick={() => setOverrideTarget(null)}
                  className="px-4 py-2 rounded-lg bg-[#111E19] border border-[#243E34] text-xs font-medium text-slate-300 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={overriding}
                  className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-[#07130E] text-xs font-semibold cursor-pointer"
                >
                  {overriding ? 'Resetting Lock...' : 'Confirm Emergency Reset'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
