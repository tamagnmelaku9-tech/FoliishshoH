import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Fuel,
  Megaphone,
  Search,
  UserCheck,
  UserX,
  RefreshCw,
} from 'lucide-react';
import { TicketStatusLabel, FuelStatusLabel, StationOpenLabel } from './StatusIndicator';
import type { QueueTicket, Station } from '../types/fawlesho';

interface LiveQueueOperationsProps {
  stations: Station[];
  selectedStationId: string;
  onSelectStation: (stationId: string) => void;
  isCitySupervisor: boolean;
  tickets: QueueTicket[];
  loading: boolean;
  onCallNext: (stationId: string) => Promise<void>;
  onTicketAction: (
    ticketId: string,
    action: 'CALL' | 'CHECK_IN' | 'START_REFUEL' | 'COMPLETE' | 'NO_SHOW',
  ) => Promise<void>;
  onRefresh: () => Promise<void>;
}

type QueueFilter = 'ACTIVE' | 'WAITING' | 'CALLED' | 'AT_STATION' | 'CLOSED';

function formatWaitDuration(createdAtIso: string): string {
  const diffMs = Math.max(0, Date.now() - new Date(createdAtIso).getTime());
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  return `${hrs}h ${mins % 60}m`;
}

export function LiveQueueOperations({
  stations,
  selectedStationId,
  onSelectStation,
  isCitySupervisor,
  tickets,
  loading,
  onCallNext,
  onTicketAction,
  onRefresh,
}: LiveQueueOperationsProps) {
  const [filter, setFilter] = useState<QueueFilter>('ACTIVE');
  const [search, setSearch] = useState('');
  const [busyTicketId, setBusyTicketId] = useState<string | null>(null);
  const [callingNext, setCallingNext] = useState(false);

  const activeStation = useMemo(
    () => stations.find((s) => s.id === selectedStationId) ?? stations[0] ?? null,
    [stations, selectedStationId],
  );

  const stationTickets = useMemo(
    () => tickets.filter((t) => t.stationId === activeStation?.id),
    [tickets, activeStation?.id],
  );

  const counts = useMemo(() => {
    const waiting = stationTickets.filter((t) => t.status === 'WAITING').length;
    const called = stationTickets.filter((t) => t.status === 'CALLED').length;
    const atStation = stationTickets.filter(
      (t) => t.status === 'CHECKED_IN' || t.status === 'REFUELING',
    ).length;
    const closed = stationTickets.filter(
      (t) => t.status === 'COMPLETED' || t.status === 'NO_SHOW' || t.status === 'CANCELLED',
    ).length;
    return {
      active: waiting + called + atStation,
      waiting,
      called,
      atStation,
      closed,
    };
  }, [stationTickets]);

  const filteredTickets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return stationTickets.filter((t) => {
      if (filter === 'ACTIVE') {
        if (!['WAITING', 'CALLED', 'CHECKED_IN', 'REFUELING'].includes(t.status)) return false;
      } else if (filter === 'WAITING' && t.status !== 'WAITING') {
        return false;
      } else if (filter === 'CALLED' && t.status !== 'CALLED') {
        return false;
      } else if (
        filter === 'AT_STATION' &&
        t.status !== 'CHECKED_IN' &&
        t.status !== 'REFUELING'
      ) {
        return false;
      } else if (
        filter === 'CLOSED' &&
        !['COMPLETED', 'NO_SHOW', 'CANCELLED'].includes(t.status)
      ) {
        return false;
      }

      if (!q) return true;
      return (
        t.plateNumber.toLowerCase().includes(q) ||
        t.driverName.toLowerCase().includes(q) ||
        t.phoneNumber.toLowerCase().includes(q) ||
        t.ticketNumber.toLowerCase().includes(q)
      );
    });
  }, [stationTickets, filter, search]);

  const handleCallNext = async () => {
    if (!activeStation) return;
    setCallingNext(true);
    try {
      await onCallNext(activeStation.id);
    } finally {
      setCallingNext(false);
    }
  };

  const handleRowAction = async (
    ticketId: string,
    action: 'CALL' | 'CHECK_IN' | 'START_REFUEL' | 'COMPLETE' | 'NO_SHOW',
  ) => {
    setBusyTicketId(ticketId);
    try {
      await onTicketAction(ticketId, action);
    } finally {
      setBusyTicketId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-[#172922] border border-[#243E34] rounded-xl p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
        <div className="space-y-2 min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            {isCitySupervisor ? (
              <div className="flex items-center gap-2">
                <label htmlFor="queue-station-select" className="text-xs text-slate-400 shrink-0">
                  Active Station:
                </label>
                <select
                  id="queue-station-select"
                  value={activeStation?.id || ''}
                  onChange={(e) => onSelectStation(e.target.value)}
                  className="px-3 py-1.5 rounded-lg bg-[#0B1411] border border-[#243E34] text-sm font-semibold text-white focus:outline-none focus:border-emerald-500 max-w-md"
                >
                  {stations.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.activeQueueCount} in queue)
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <h2 className="font-display text-lg font-semibold text-white truncate">
                {activeStation?.name || 'Assigned Station'}
              </h2>
            )}
          </div>

          {activeStation && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
              <span>{activeStation.brand}</span>
              <span aria-hidden="true">·</span>
              <span>{activeStation.area}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-slate-300">{activeStation.plusCode}</span>
              <span aria-hidden="true">·</span>
              <StationOpenLabel isOpen={activeStation.isOpen} />
              <span aria-hidden="true">·</span>
              <FuelStatusLabel status={activeStation.fuelStatus} />
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-[#111E19] border border-[#243E34] hover:border-slate-500 text-xs font-medium text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Sync Queue</span>
          </button>

          <button
            type="button"
            onClick={handleCallNext}
            disabled={callingNext || counts.waiting === 0 || !activeStation?.isOpen}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#10B981] hover:bg-[#22C55E] disabled:opacity-50 disabled:cursor-not-allowed text-[#07130E] font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
          >
            <Megaphone className="w-4 h-4" aria-hidden="true" />
            <span>
              {callingNext
                ? 'Calling Driver...'
                : `Call Next Driver (${counts.waiting} Waiting)`}
            </span>
          </button>
        </div>
      </div>

      {activeStation && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-[#172922] border border-[#243E34] rounded-xl p-4">
            <div className="text-xs text-slate-400">Currently Serving</div>
            <div className="font-mono text-2xl font-semibold text-emerald-400 mt-1 tabular-nums">
              {activeStation.currentServingNumber || '—'}
            </div>
            <div className="text-xs text-slate-400 mt-1">At pump or called</div>
          </div>

          <div className="bg-[#172922] border border-[#243E34] rounded-xl p-4">
            <div className="text-xs text-slate-400">Waiting Off-Road</div>
            <div className="font-mono text-2xl font-semibold text-white mt-1 tabular-nums">
              {counts.waiting}
            </div>
            <div className="text-xs text-slate-400 mt-1">Held off main road until called</div>
          </div>

          <div className="bg-[#172922] border border-[#243E34] rounded-xl p-4">
            <div className="text-xs text-slate-400">Called / Checked In</div>
            <div className="font-mono text-2xl font-semibold text-amber-300 mt-1 tabular-nums">
              {counts.called + counts.atStation}
            </div>
            <div className="text-xs text-slate-400 mt-1">
              {counts.called} approaching · {counts.atStation} at station
            </div>
          </div>

          <div className="bg-[#172922] border border-[#243E34] rounded-xl p-4">
            <div className="text-xs text-slate-400">Queue Load &amp; Est. Wait</div>
            <div className="font-mono text-2xl font-semibold text-white mt-1 tabular-nums">
              {activeStation.estimatedWaitMinutes}m
            </div>
            <div className="text-xs text-slate-400 mt-1 font-mono tabular-nums">
              {activeStation.activeQueueCount} / {activeStation.maxQueueCapacity} vehicles
            </div>
          </div>
        </div>
      )}

      <div className="bg-[#172922] border border-[#243E34] rounded-xl overflow-hidden">
        <div className="p-4 border-b border-[#243E34] flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#0B1411] border border-[#243E34] rounded-lg">
            {(
              [
                { id: 'ACTIVE', label: `All Active (${counts.active})` },
                { id: 'WAITING', label: `Waiting Off-Road (${counts.waiting})` },
                { id: 'CALLED', label: `Called (${counts.called})` },
                { id: 'AT_STATION', label: `At Station (${counts.atStation})` },
                { id: 'CLOSED', label: `Completed / Skipped (${counts.closed})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  filter === tab.id
                    ? 'bg-[#172922] text-emerald-400 border border-[#243E34]'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-72">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter plate, ticket #, phone..."
              aria-label="Filter queue tickets by plate, ticket number, or phone"
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#0B1411] border border-[#243E34] text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
            />
          </div>
        </div>

        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-12 rounded-lg bg-[#111E19] border border-[#243E34] animate-pulse"
              />
            ))}
          </div>
        ) : filteredTickets.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-sm font-medium text-white">No queue entries match this view</p>
            <p className="text-xs text-slate-400">
              Drivers joining this station from the Foliishsho Driver App appear here automatically.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#243E34] bg-[#111E19] text-xs font-medium text-slate-400">
                  <th className="py-3 px-4 whitespace-nowrap">Ticket</th>
                  <th className="py-3 px-4 whitespace-nowrap">Driver &amp; Phone</th>
                  <th className="py-3 px-4 whitespace-nowrap">Plate Number</th>
                  <th className="py-3 px-4 whitespace-nowrap">Arrival Window</th>
                  <th className="py-3 px-4 whitespace-nowrap">Check-In Status</th>
                  <th className="py-3 px-4 whitespace-nowrap text-right">Wait</th>
                  <th className="py-3 px-4 whitespace-nowrap text-right">Coordinator Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#243E34] text-sm">
                {filteredTickets.map((ticket) => {
                  const isBusy = busyTicketId === ticket.id;
                  const isTerminal =
                    ticket.status === 'COMPLETED' ||
                    ticket.status === 'NO_SHOW' ||
                    ticket.status === 'CANCELLED';

                  return (
                    <tr
                      key={ticket.id}
                      className="hover:bg-[#111E19]/70 transition-colors"
                    >
                      <td className="py-3 px-4 font-mono font-semibold text-white whitespace-nowrap tabular-nums">
                        {ticket.ticketNumber}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-white whitespace-nowrap">
                          {ticket.driverName}
                        </div>
                        <div className="font-mono text-xs text-slate-400 whitespace-nowrap tabular-nums">
                          {ticket.phoneNumber}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs font-semibold text-emerald-300 whitespace-nowrap">
                        {ticket.plateNumber}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-300 whitespace-nowrap font-mono tabular-nums">
                        {ticket.arrivalWindow}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <TicketStatusLabel status={ticket.status} />
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs text-slate-300 whitespace-nowrap tabular-nums">
                        {formatWaitDuration(ticket.createdAt)}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {isTerminal ? (
                          <span className="text-xs text-slate-500">
                            {ticket.completedAt
                              ? `Completed ${new Date(ticket.completedAt).toLocaleTimeString([], {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}`
                              : 'Closed'}
                          </span>
                        ) : (
                          <div className="inline-flex items-center justify-end gap-2">
                            {ticket.status === 'WAITING' && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleRowAction(ticket.id, 'CALL')}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-amber-500/15 hover:bg-amber-500/25 border border-amber-600/40 text-xs font-medium text-amber-300 transition-colors cursor-pointer whitespace-nowrap"
                              >
                                <Megaphone className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Call Driver</span>
                              </button>
                            )}

                            {ticket.status === 'CALLED' && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleRowAction(ticket.id, 'CHECK_IN')}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#111E19] hover:bg-[#0B1411] border border-emerald-700/60 text-xs font-medium text-emerald-300 transition-colors cursor-pointer whitespace-nowrap"
                              >
                                <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Verify Arrival</span>
                              </button>
                            )}

                            {ticket.status === 'CHECKED_IN' && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleRowAction(ticket.id, 'START_REFUEL')}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#111E19] hover:bg-[#0B1411] border border-emerald-700/60 text-xs font-medium text-emerald-300 transition-colors cursor-pointer whitespace-nowrap"
                              >
                                <Fuel className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Start Refuel</span>
                              </button>
                            )}

                            {(ticket.status === 'CALLED' ||
                              ticket.status === 'CHECKED_IN' ||
                              ticket.status === 'REFUELING') && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleRowAction(ticket.id, 'COMPLETE')}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#10B981] hover:bg-[#22C55E] text-xs font-semibold text-[#07130E] transition-colors cursor-pointer whitespace-nowrap"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Complete Refill</span>
                              </button>
                            )}

                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleRowAction(ticket.id, 'NO_SHOW')}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-rose-950/50 hover:bg-rose-950/80 border border-rose-800/60 text-xs font-medium text-rose-300 transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <UserX className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>No-Show</span>
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
