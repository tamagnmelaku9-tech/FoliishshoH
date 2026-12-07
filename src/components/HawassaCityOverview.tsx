import React, { useMemo, useState } from 'react';
import { ArrowRight, MapPin, Search, SlidersHorizontal } from 'lucide-react';
import { FuelStatusLabel, StationOpenLabel } from './StatusIndicator';
import type { FuelStatus, Station } from '../types/fawlesho';

interface HawassaCityOverviewProps {
  stations: Station[];
  isCitySupervisor: boolean;
  assignedStationId: string | null;
  onOpenQueue: (stationId: string) => void;
  onOpenControls: (stationId: string) => void;
}

type BrandFilter = 'ALL' | 'TotalEnergies' | 'OLA' | 'Yetebaberut' | 'Gomeju' | 'Other';
type StatusFilter = 'ALL' | FuelStatus;

export function HawassaCityOverview({
  stations,
  isCitySupervisor,
  assignedStationId,
  onOpenQueue,
  onOpenControls,
}: HawassaCityOverviewProps) {
  const [brandFilter, setBrandFilter] = useState<BrandFilter>('ALL');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [areaQuery, setAreaQuery] = useState('');

  const summary = useMemo(() => {
    const openCount = stations.filter((s) => s.isOpen).length;
    const availableCount = stations.filter((s) => s.fuelStatus === 'AVAILABLE').length;
    const limitedCount = stations.filter((s) => s.fuelStatus === 'LIMITED').length;
    const totalQueued = stations.reduce((acc, s) => acc + s.activeQueueCount, 0);
    return { openCount, availableCount, limitedCount, totalQueued };
  }, [stations]);

  const filteredStations = useMemo(() => {
    const q = areaQuery.trim().toLowerCase();
    return stations.filter((s) => {
      if (brandFilter === 'TotalEnergies' && !s.brand.includes('Total')) return false;
      if (brandFilter === 'OLA' && !s.brand.includes('OLA')) return false;
      if (brandFilter === 'Yetebaberut' && !s.brand.includes('Yetebaberut')) return false;
      if (brandFilter === 'Gomeju' && !s.brand.includes('Gomeju')) return false;
      if (
        brandFilter === 'Other' &&
        (s.brand.includes('Total') ||
          s.brand.includes('OLA') ||
          s.brand.includes('Yetebaberut') ||
          s.brand.includes('Gomeju'))
      ) {
        return false;
      }

      if (statusFilter !== 'ALL' && s.fuelStatus !== statusFilter) return false;

      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.area.toLowerCase().includes(q) ||
        s.plusCode.toLowerCase().includes(q) ||
        s.id.toLowerCase().includes(q)
      );
    });
  }, [stations, brandFilter, statusFilter, areaQuery]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#172922] border border-[#243E34] rounded-xl p-4">
          <div className="text-xs text-slate-400">Open Hawassa Stations</div>
          <div className="font-mono text-2xl font-semibold text-white mt-1 tabular-nums">
            {summary.openCount} / {stations.length}
          </div>
          <div className="text-xs text-slate-400 mt-1">Operating right now</div>
        </div>

        <div className="bg-[#172922] border border-[#243E34] rounded-xl p-4">
          <div className="text-xs text-slate-400">Benzine Available</div>
          <div className="font-mono text-2xl font-semibold text-emerald-400 mt-1 tabular-nums">
            {summary.availableCount}
          </div>
          <div className="text-xs text-slate-400 mt-1">
            {summary.limitedCount} stations on limited supply
          </div>
        </div>

        <div className="bg-[#172922] border border-[#243E34] rounded-xl p-4">
          <div className="text-xs text-slate-400">Active City Queue</div>
          <div className="font-mono text-2xl font-semibold text-white mt-1 tabular-nums">
            {summary.totalQueued}
          </div>
          <div className="text-xs text-slate-400 mt-1">Drivers managed off-road</div>
        </div>

        <div className="bg-[#172922] border border-[#243E34] rounded-xl p-4">
          <div className="text-xs text-slate-400">City Congestion Index</div>
          <div className="font-mono text-2xl font-semibold text-emerald-400 mt-1 tabular-nums">
            {summary.totalQueued < 25 ? 'Low' : summary.totalQueued < 60 ? 'Moderate' : 'High'}
          </div>
          <div className="text-xs text-slate-400 mt-1">Across all active corridors</div>
        </div>
      </div>

      <div className="bg-[#172922] border border-[#243E34] rounded-xl overflow-hidden">
        <div className="p-4 border-b border-[#243E34] space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1 p-1 bg-[#0B1411] border border-[#243E34] rounded-lg">
              {(
                [
                  { id: 'ALL', label: 'All 15 Stations' },
                  { id: 'TotalEnergies', label: 'TotalEnergies (5)' },
                  { id: 'OLA', label: 'OLA / Olibiya (2)' },
                  { id: 'Yetebaberut', label: 'Yetebaberut (2)' },
                  { id: 'Gomeju', label: 'Gomeju (2)' },
                  { id: 'Other', label: 'NOC / Habesha / TAF / Global (4)' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setBrandFilter(item.id)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    brandFilter === item.id
                      ? 'bg-[#172922] text-emerald-400 border border-[#243E34]'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
                aria-label="Filter by benzine availability"
                className="px-3 py-2 rounded-lg bg-[#0B1411] border border-[#243E34] text-xs text-white focus:outline-none focus:border-emerald-500"
              >
                <option value="ALL">All Fuel Statuses</option>
                <option value="AVAILABLE">Available Only</option>
                <option value="LIMITED">Limited Only</option>
                <option value="OUT_OF_STOCK">Out of Stock Only</option>
              </select>

              <div className="relative w-60">
                <Search
                  className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={areaQuery}
                  onChange={(e) => setAreaQuery(e.target.value)}
                  placeholder="Area, station, plus code..."
                  aria-label="Search Hawassa stations by area or name"
                  className="w-full pl-8 pr-3 py-2 rounded-lg bg-[#0B1411] border border-[#243E34] text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#243E34] bg-[#111E19] text-xs text-slate-400">
                <th className="py-3 px-4 whitespace-nowrap">ID</th>
                <th className="py-3 px-4 whitespace-nowrap">Station &amp; Hawassa Corridor</th>
                <th className="py-3 px-4 whitespace-nowrap">Operations</th>
                <th className="py-3 px-4 whitespace-nowrap">Benzine Status</th>
                <th className="py-3 px-4 whitespace-nowrap">Queue Load</th>
                <th className="py-3 px-4 whitespace-nowrap text-right">Serving / Wait</th>
                <th className="py-3 px-4 whitespace-nowrap text-right">Dispatch</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#243E34] text-xs">
              {filteredStations.map((station) => {
                const loadPct = Math.min(
                  100,
                  Math.round((station.activeQueueCount / Math.max(1, station.maxQueueCapacity)) * 100),
                );
                const canControl = isCitySupervisor || assignedStationId === station.id;

                return (
                  <tr
                    key={station.id}
                    className="hover:bg-[#111E19]/70 transition-colors"
                  >
                    <td className="py-3 px-4 font-mono text-slate-400 whitespace-nowrap">
                      {station.id}
                    </td>
                    <td className="py-3 px-4">
                      <div className="text-sm font-medium text-white">{station.name}</div>
                      <div className="flex items-center gap-1.5 text-xs text-slate-400 mt-0.5">
                        <MapPin className="w-3 h-3 shrink-0" aria-hidden="true" />
                        <span>{station.area}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono text-slate-300">{station.plusCode}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <StationOpenLabel isOpen={station.isOpen} />
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <FuelStatusLabel status={station.fuelStatus} />
                    </td>
                    <td className="py-3 px-4 min-w-[160px]">
                      <div className="flex items-center justify-between font-mono tabular-nums text-slate-300 mb-1">
                        <span>
                          {station.activeQueueCount} / {station.maxQueueCapacity}
                        </span>
                        <span>{loadPct}%</span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-[#0B1411] overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            loadPct > 80
                              ? 'bg-rose-500'
                              : loadPct > 50
                              ? 'bg-amber-400'
                              : 'bg-emerald-500'
                          }`}
                          style={{ width: `${loadPct}%` }}
                        />
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                      <div className="text-white font-semibold">
                        {station.currentServingNumber || '—'}
                      </div>
                      <div className="text-slate-400">{station.estimatedWaitMinutes}m wait</div>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {canControl ? (
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenQueue(station.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#111E19] hover:bg-[#0B1411] border border-[#243E34] text-xs font-medium text-emerald-300 cursor-pointer whitespace-nowrap"
                          >
                            <span>Queue</span>
                            <ArrowRight className="w-3 h-3" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenControls(station.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#111E19] hover:bg-[#0B1411] border border-[#243E34] text-xs font-medium text-slate-200 cursor-pointer whitespace-nowrap"
                          >
                            <SlidersHorizontal className="w-3 h-3" aria-hidden="true" />
                            <span>Controls</span>
                          </button>
                        </div>
                      ) : (
                        <span className="text-slate-500">View only</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
