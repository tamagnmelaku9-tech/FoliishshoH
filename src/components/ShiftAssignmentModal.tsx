import React, { useState } from 'react';
import { Building2, Shield, X, Check } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import type { CoordinatorRole, Station } from '../types/fawlesho';

interface ShiftAssignmentModalProps {
  stations: Station[];
  isOpen: boolean;
  onClose: () => void;
  onSaved?: (role: CoordinatorRole, assignedStationId: string | null) => void;
}

export function ShiftAssignmentModal({
  stations,
  isOpen,
  onClose,
  onSaved,
}: ShiftAssignmentModalProps) {
  const { profile, saveShiftAssignment } = useAuth();
  const [fullName, setFullName] = useState(profile?.fullName || '');
  const [badgeOrPhone, setBadgeOrPhone] = useState(profile?.badgeOrPhone || '');
  const [role, setRole] = useState<CoordinatorRole>(profile?.role || 'CITY_SUPERVISOR');
  const [assignedStationId, setAssignedStationId] = useState<string>(
    profile?.assignedStationId || stations[0]?.id || 'station-01',
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (fullName.trim().length < 2) {
      setError('Please enter your coordinator full name.');
      return;
    }

    setSaving(true);
    try {
      const updated = await saveShiftAssignment({
        fullName: fullName.trim(),
        badgeOrPhone: badgeOrPhone.trim(),
        role,
        assignedStationId: role === 'CITY_SUPERVISOR' ? null : assignedStationId,
      });
      onSaved?.(updated.role, updated.assignedStationId);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save shift assignment.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shift-modal-title"
    >
      <div className="w-full max-w-lg bg-[#172922] border border-[#243E34] rounded-xl p-6 space-y-5">
        <div className="flex items-start justify-between gap-4 border-b border-[#243E34] pb-4">
          <div>
            <h2 id="shift-modal-title" className="font-display text-lg font-semibold text-white">
              Coordinator Shift &amp; Station Assignment
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Set your operational identity and choose a single station or City Supervisor mode.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shift assignment modal"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#111E19] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="coord-name" className="block text-xs font-medium text-slate-300">
                Coordinator Name
              </label>
              <input
                id="coord-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Amanuel Tesfaye"
                className="w-full px-3 py-2 rounded-lg bg-[#0B1411] border border-[#243E34] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="coord-badge" className="block text-xs font-medium text-slate-300">
                Phone or Staff ID
              </label>
              <input
                id="coord-badge"
                type="text"
                value={badgeOrPhone}
                onChange={(e) => setBadgeOrPhone(e.target.value)}
                placeholder="+251 911 ... or HAW-04"
                className="w-full px-3 py-2 rounded-lg bg-[#0B1411] border border-[#243E34] text-sm text-white placeholder:text-slate-500 font-mono focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-medium text-slate-300">Operational Mode</span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setRole('CITY_SUPERVISOR')}
                className={`flex items-start gap-2.5 p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                  role === 'CITY_SUPERVISOR'
                    ? 'bg-[#111E19] border-emerald-500 text-white'
                    : 'bg-[#0B1411] border-[#243E34] text-slate-300 hover:border-slate-500'
                }`}
              >
                <Shield className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <div className="text-xs font-semibold">City Supervisor</div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    Monitor &amp; dispatch all 15 Hawassa stations
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setRole('STATION_COORDINATOR')}
                className={`flex items-start gap-2.5 p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                  role === 'STATION_COORDINATOR'
                    ? 'bg-[#111E19] border-emerald-500 text-white'
                    : 'bg-[#0B1411] border-[#243E34] text-slate-300 hover:border-slate-500'
                }`}
              >
                <Building2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <div className="text-xs font-semibold">Station Manager</div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    Locked to one assigned Hawassa station
                  </div>
                </div>
              </button>
            </div>
          </div>

          {role === 'STATION_COORDINATOR' && (
            <div className="space-y-1.5">
              <label htmlFor="assigned-station" className="block text-xs font-medium text-slate-300">
                Assigned Hawassa Fuel Station
              </label>
              <select
                id="assigned-station"
                value={assignedStationId}
                onChange={(e) => setAssignedStationId(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg bg-[#0B1411] border border-[#243E34] text-sm text-white focus:outline-none focus:border-emerald-500"
              >
                {stations.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.area})
                  </option>
                ))}
              </select>
            </div>
          )}

          {error && (
            <div role="alert" className="text-xs text-rose-300 bg-rose-950/50 border border-rose-800/60 rounded-lg px-3 py-2">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#243E34]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-medium text-slate-300 hover:text-white bg-[#111E19] border border-[#243E34] transition-colors cursor-pointer whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-[#07130E] bg-[#10B981] hover:bg-[#22C55E] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{saving ? 'Saving...' : 'Save Assignment'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
