import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Power,
  Save,
  Fuel,
  ArrowRightLeft,
} from 'lucide-react';
import { FuelStatusLabel, StationOpenLabel } from './StatusIndicator';
import type { FuelStatus, Station, SyncEvent } from '../types/fawlesho';

interface StationStatusControlProps {
  stations: Station[];
  selectedStationId: string;
  onSelectStation: (stationId: string) => void;
  isCitySupervisor: boolean;
  syncEvents: SyncEvent[];
  onUpdateStation: (
    stationId: string,
    patch: {
      isOpen?: boolean;
      fuelStatus?: FuelStatus;
      maxQueueCapacity?: number;
      minutesPerCar?: number;
    },
  ) => Promise<void>;
}

export function StationStatusControl({
  stations,
  selectedStationId,
  onSelectStation,
  isCitySupervisor,
  syncEvents,
  onUpdateStation,
}: StationStatusControlProps) {
  const activeStation = useMemo(
    () => stations.find((s) => s.id === selectedStationId) ?? stations[0] ?? null,
    [stations, selectedStationId],
  );

  const [maxCap, setMaxCap] = useState<number>(activeStation?.maxQueueCapacity ?? 40);
  const [minPerCar, setMinPerCar] = useState<number>(activeStation?.minutesPerCar ?? 4);
  const [savingCapacity, setSavingCapacity] = useState(false);
  const [toggling, setToggling] = useState(false);

  useEffect(() => {
    if (activeStation) {
      setMaxCap(activeStation.maxQueueCapacity);
      setMinPerCar(activeStation.minutesPerCar);
    }
  }, [activeStation?.id, activeStation?.maxQueueCapacity, activeStation?.minutesPerCar]);

  if (!activeStation) {
    return (
      <div className="bg-[#172922] border border-[#243E34] rounded-xl p-8 text-center text-sm text-slate-400">
        Loading Hawassa station controls...
      </div>
    );
  }

  const projectedWaitMinutes = activeStation.isOpen
    ? activeStation.activeQueueCount * minPerCar
    : 0;

  const handleToggleOpen = async (nextOpen: boolean) => {
    setToggling(true);
    try {
      await onUpdateStation(activeStation.id, { isOpen: nextOpen });
    } finally {
      setToggling(false);
    }
  };

  const handleFuelStatus = async (fuelStatus: FuelStatus) => {
    setToggling(true);
    try {
      await onUpdateStation(activeStation.id, { fuelStatus });
    } finally {
      setToggling(false);
    }
  };

  const handleSaveParameters = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCapacity(true);
    try {
      await onUpdateStation(activeStation.id, {
        maxQueueCapacity: maxCap,
        minutesPerCar: minPerCar,
      });
    } finally {
      setSavingCapacity(false);
    }
  };

  const stationEvents = syncEvents
    .filter((evt) => evt.stationId === activeStation.id || evt.stationId === 'CITY_WIDE')
    .slice(0, 8);

  return (
    <div className="space-y-6">
      <div className="bg-[#172922] border border-[#243E34] rounded-xl p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          {isCitySupervisor ? (
            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="ctrl-station-select" className="text-xs text-slate-400">
                Target Station:
              </label>
              <select
                id="ctrl-station-select"
                value={activeStation.id}
                onChange={(e) => onSelectStation(e.target.value)}
                className="px-3 py-1.5 rounded-lg bg-[#0B1411] border border-[#243E34] text-sm font-semibold text-white focus:outline-none focus:border-emerald-500 max-w-md"
              >
                {stations.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <h2 className="font-display text-lg font-semibold text-white truncate">
              {activeStation.name}
            </h2>
          )}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
            <span>{activeStation.brand}</span>
            <span aria-hidden="true">·</span>
            <span>{activeStation.area}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-slate-300">{activeStation.plusCode}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 shrink-0">
          <StationOpenLabel isOpen={activeStation.isOpen} />
          <FuelStatusLabel status={activeStation.fuelStatus} />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[#172922] border border-[#243E34] rounded-xl p-6 space-y-6">
          <div className="space-y-1">
            <h3 className="font-display text-base font-semibold text-white">
              Station Open &amp; Benzine Availability
            </h3>
            <p className="text-xs text-slate-400">
              Updates propagate immediately to the Foliishsho Driver App queue eligibility.
            </p>
          </div>

          <div className="space-y-3 pt-2 border-t border-[#243E34]">
            <div className="text-xs font-medium text-slate-300">Station Operating Status</div>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                disabled={toggling}
                onClick={() => handleToggleOpen(true)}
                className={`flex items-center justify-center gap-2 py-3 px-4 rounded-lg border text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  activeStation.isOpen
                    ? 'bg-[#10B981] border-[#10B981] text-[#07130E]'
                    : 'bg-[#0B1411] border-[#243E34] text-slate-300 hover:border-slate-500'
                }`}
              >
                <Power className="w-4 h-4" aria-hidden="true" />
                <span>OPEN</span>
              </button>

              <button
                type="button"
                disabled={toggling}
                onClick={() => handleToggleOpen(false)}
                className={`flex items-center justify-center gap-2 py-3 px-4 rounded-lg border text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  !activeStation.isOpen
                    ? 'bg-rose-600 border-rose-500 text-white'
                    : 'bg-[#0B1411] border-[#243E34] text-slate-300 hover:border-rose-700/60'
                }`}
              >
                <Ban className="w-4 h-4" aria-hidden="true" />
                <span>CLOSED</span>
              </button>
            </div>
          </div>

          <div className="space-y-3 pt-2 border-t border-[#243E34]">
            <div className="text-xs font-medium text-slate-300">Benzine Supply Status</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <button
                type="button"
                disabled={toggling}
                onClick={() => handleFuelStatus('AVAILABLE')}
                className={`flex items-center justify-center gap-2 py-3 px-3 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  activeStation.fuelStatus === 'AVAILABLE'
                    ? 'bg-emerald-950/80 border-emerald-500 text-emerald-300'
                    : 'bg-[#0B1411] border-[#243E34] text-slate-300 hover:border-slate-500'
                }`}
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
                <span>AVAILABLE</span>
              </button>

              <button
                type="button"
                disabled={toggling}
                onClick={() => handleFuelStatus('LIMITED')}
                className={`flex items-center justify-center gap-2 py-3 px-3 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  activeStation.fuelStatus === 'LIMITED'
                    ? 'bg-amber-950/80 border-amber-500 text-amber-300'
                    : 'bg-[#0B1411] border-[#243E34] text-slate-300 hover:border-slate-500'
                }`}
              >
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
                <span>LIMITED</span>
              </button>

              <button
                type="button"
                disabled={toggling}
                onClick={() => handleFuelStatus('OUT_OF_STOCK')}
                className={`flex items-center justify-center gap-2 py-3 px-3 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  activeStation.fuelStatus === 'OUT_OF_STOCK'
                    ? 'bg-rose-950/80 border-rose-500 text-rose-300'
                    : 'bg-[#0B1411] border-[#243E34] text-slate-300 hover:border-slate-500'
                }`}
              >
                <Fuel className="w-4 h-4 text-rose-400 shrink-0" aria-hidden="true" />
                <span>OUT OF STOCK</span>
              </button>
            </div>
          </div>
        </div>

        <form
          onSubmit={handleSaveParameters}
          className="bg-[#172922] border border-[#243E34] rounded-xl p-6 space-y-6 flex flex-col justify-between"
        >
          <div className="space-y-5">
            <div className="space-y-1">
              <h3 className="font-display text-base font-semibold text-white">
                Queue Capacity &amp; Throughput Timing
              </h3>
              <p className="text-xs text-slate-400">
                Automatically recalculates driver estimated wait times across Hawassa.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#243E34]">
              <div className="space-y-1.5">
                <label htmlFor="max-queue-cap" className="block text-xs font-medium text-slate-300">
                  Max Active Queue Cap (vehicles)
                </label>
                <input
                  id="max-queue-cap"
                  type="number"
                  min={5}
                  max={200}
                  value={maxCap}
                  onChange={(e) => setMaxCap(Number(e.target.value))}
                  className="w-full px-3 py-2.5 rounded-lg bg-[#0B1411] border border-[#243E34] font-mono text-sm text-white tabular-nums focus:outline-none focus:border-emerald-500"
                />
                <span className="block text-xs text-slate-500">Range: 5 – 200 drivers</span>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="mins-per-car" className="block text-xs font-medium text-slate-300">
                  Estimated Minutes per Car
                </label>
                <input
                  id="mins-per-car"
                  type="number"
                  min={1}
                  max={30}
                  value={minPerCar}
                  onChange={(e) => setMinPerCar(Number(e.target.value))}
                  className="w-full px-3 py-2.5 rounded-lg bg-[#0B1411] border border-[#243E34] font-mono text-sm text-white tabular-nums focus:outline-none focus:border-emerald-500"
                />
                <span className="block text-xs text-slate-500">Range: 1 – 30 min/car</span>
              </div>
            </div>

            <div className="p-4 rounded-lg bg-[#0B1411] border border-[#243E34] flex items-center justify-between gap-4">
              <div>
                <div className="text-xs text-slate-400">Projected Driver Wait Time</div>
                <div className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                  {activeStation.activeQueueCount} active × {minPerCar}m/car
                </div>
              </div>
              <div className="font-mono text-xl font-semibold text-emerald-400 tabular-nums">
                {projectedWaitMinutes} min
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 pt-3 border-t border-[#243E34]">
            <span className="text-xs text-slate-400">
              Last updated{' '}
              <span className="font-mono tabular-nums">
                {new Date(activeStation.updatedAt).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            </span>
            <button
              type="submit"
              disabled={savingCapacity}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#10B981] hover:bg-[#22C55E] disabled:opacity-60 text-[#07130E] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <Save className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{savingCapacity ? 'Updating...' : 'Apply Queue Parameters'}</span>
            </button>
          </div>
        </form>
      </div>

      <div className="bg-[#172922] border border-[#243E34] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#243E34] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ArrowRightLeft className="w-4 h-4 text-emerald-400" aria-hidden="true" />
            <h3 className="font-display text-sm font-semibold text-white">
              Driver App Sync Mutation Ledger
            </h3>
          </div>
          <span className="text-xs text-slate-400 font-mono tabular-nums">
            {stationEvents.length} recent events
          </span>
        </div>

        {stationEvents.length === 0 ? (
          <div className="p-6 text-xs text-slate-400">
            No sync mutations emitted yet for this station in the current shift. Any open/close,
            fuel change, or queue call emits a structured SyncEvent here.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#243E34] bg-[#111E19] text-xs text-slate-400">
                  <th className="py-2.5 px-4">Timestamp</th>
                  <th className="py-2.5 px-4">Mutation Type</th>
                  <th className="py-2.5 px-4">Station</th>
                  <th className="py-2.5 px-4">Summary</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#243E34] text-xs">
                {stationEvents.map((evt) => (
                  <tr key={evt.id}>
                    <td className="py-2.5 px-4 font-mono text-slate-400 whitespace-nowrap tabular-nums">
                      {new Date(evt.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      })}
                    </td>
                    <td className="py-2.5 px-4 font-mono font-medium text-emerald-300 whitespace-nowrap">
                      {evt.type}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-slate-300 whitespace-nowrap">
                      {evt.stationId}
                    </td>
                    <td className="py-2.5 px-4 text-slate-300 font-mono truncate max-w-md">
                      {JSON.stringify(evt.payload)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
