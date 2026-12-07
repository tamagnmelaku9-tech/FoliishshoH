import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Clock,
  Fuel,
  Megaphone,
  ShieldAlert,
  UserCheck,
  XCircle,
} from 'lucide-react';
import type { FuelStatus, QueueTicketStatus } from '../types/fawlesho';

export function FuelStatusLabel({ status }: { status: FuelStatus }) {
  if (status === 'AVAILABLE') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400 whitespace-nowrap">
        <Fuel className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Benzine Available</span>
      </span>
    );
  }
  if (status === 'LIMITED') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-400 whitespace-nowrap">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Limited Supply</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-400 whitespace-nowrap">
      <Ban className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>Out of Stock</span>
    </span>
  );
}

export function StationOpenLabel({ isOpen }: { isOpen: boolean }) {
  return isOpen ? (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400 whitespace-nowrap">
      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>Station Open</span>
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-400 whitespace-nowrap">
      <XCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>Station Closed</span>
    </span>
  );
}

export function TicketStatusLabel({ status }: { status: QueueTicketStatus }) {
  switch (status) {
    case 'WAITING':
      return (
        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#111E19] border border-[#243E34] text-xs font-medium text-slate-300 whitespace-nowrap">
          <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
          <span>Waiting Off-Road</span>
        </span>
      );
    case 'CALLED':
      return (
        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-amber-950/50 border border-amber-800/60 text-xs font-medium text-amber-300 whitespace-nowrap">
          <Megaphone className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
          <span>Called to Approach</span>
        </span>
      );
    case 'CHECKED_IN':
      return (
        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-emerald-950/60 border border-emerald-800/60 text-xs font-medium text-emerald-300 whitespace-nowrap">
          <UserCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
          <span>Checked In at Station</span>
        </span>
      );
    case 'REFUELING':
      return (
        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-emerald-900/40 border border-emerald-700/70 text-xs font-medium text-emerald-200 whitespace-nowrap">
          <Fuel className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
          <span>Refueling Active</span>
        </span>
      );
    case 'COMPLETED':
      return (
        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#111E19] border border-[#243E34] text-xs font-medium text-emerald-400 whitespace-nowrap">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Completed (1/1 Locked)</span>
        </span>
      );
    case 'NO_SHOW':
      return (
        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-rose-950/50 border border-rose-900/60 text-xs font-medium text-rose-300 whitespace-nowrap">
          <ShieldAlert className="w-3.5 h-3.5 text-rose-400 shrink-0" aria-hidden="true" />
          <span>No-Show / Skipped</span>
        </span>
      );
    case 'CANCELLED':
      return (
        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#111E19] border border-[#243E34] text-xs font-medium text-slate-400 whitespace-nowrap">
          <XCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Cancelled</span>
        </span>
      );
  }
}
