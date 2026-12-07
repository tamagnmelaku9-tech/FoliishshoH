import React, { Component, useCallback, useEffect, useMemo, useState } from 'react';
import {
  Building2,
  ClipboardCheck,
  Fuel,
  ListOrdered,
  LogOut,
  Map,
  Menu,
  SlidersHorizontal,
  UserCog,
  X,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { SignInScreen } from './components/SignInScreen';
import { ShiftAssignmentModal } from './components/ShiftAssignmentModal';
import { LiveQueueOperations } from './components/LiveQueueOperations';
import { StationStatusControl } from './components/StationStatusControl';
import { RefillAuditView } from './components/RefillAuditView';
import { HawassaCityOverview } from './components/HawassaCityOverview';
import {
  queueService,
  refillAuditService,
  stationService,
} from './services/coordinatorApi';
import type {
  Driver,
  FuelStatus,
  QueueTicket,
  RefillLog,
  Station,
  SyncEvent,
} from './types/fawlesho';

type NavSection = 'QUEUE' | 'CONTROLS' | 'AUDIT' | 'OVERVIEW';

class PortalErrorBoundary extends Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message || 'Unexpected portal error.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0B1411] text-white flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#172922] border border-rose-800/70 rounded-xl p-6 space-y-4">
            <h1 className="font-display text-lg font-semibold">Coordinator Portal Error</h1>
            <p className="text-sm text-slate-300">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg bg-[#10B981] text-[#07130E] text-xs font-semibold cursor-pointer"
            >
              Reload Dashboard
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function CoordinatorDashboard() {
  const { user, profile, loading: authLoading, signOut } = useAuth();
  const [section, setSection] = useState<NavSection>('QUEUE');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [shiftModalOpen, setShiftModalOpen] = useState(false);

  const [stations, setStations] = useState<Station[]>([]);
  const [tickets, setTickets] = useState<QueueTicket[]>([]);
  const [refillLogs, setRefillLogs] = useState<RefillLog[]>([]);
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [syncEvents, setSyncEvents] = useState<SyncEvent[]>([]);

  const [selectedStationId, setSelectedStationId] = useState<string>('station-01');
  const [dataLoading, setDataLoading] = useState(true);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  const isCitySupervisor = (profile?.role ?? 'CITY_SUPERVISOR') === 'CITY_SUPERVISOR';
  const effectiveStationId =
    !isCitySupervisor && profile?.assignedStationId
      ? profile.assignedStationId
      : selectedStationId;

  const coordinatorName = profile?.fullName || user?.displayName || user?.email || 'Coordinator';

  const loadAllData = useCallback(async () => {
    if (!user) return;
    setDataLoading(true);
    try {
      const [stList, tktList, logList, drvList, evtList] = await Promise.all([
        stationService.listStations(),
        queueService.listQueueTickets(),
        refillAuditService.listRefillLogs(),
        refillAuditService.listDrivers(),
        refillAuditService.listSyncEvents(),
      ]);
      setStations(stList);
      setTickets(tktList);
      setRefillLogs(logList);
      setDrivers(drvList);
      setSyncEvents(evtList);
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to sync operational data.',
      });
    } finally {
      setDataLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      void loadAllData();
    }
  }, [user, loadAllData]);

  useEffect(() => {
    if (profile?.role === 'STATION_COORDINATOR' && profile.assignedStationId) {
      setSelectedStationId(profile.assignedStationId);
    }
  }, [profile?.role, profile?.assignedStationId]);

  const showToast = (type: 'success' | 'error', text: string) => {
    setBanner({ type, text });
  };

  const handleCallNext = async (stationId: string) => {
    try {
      const res = await queueService.callNextDriver(stationId, coordinatorName);
      showToast(
        'success',
        `Called ${res.ticket.ticketNumber} (${res.ticket.plateNumber}) to approach station.`,
      );
      await loadAllData();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to call next driver.');
    }
  };

  const handleTicketAction = async (
    ticketId: string,
    action: 'CALL' | 'CHECK_IN' | 'START_REFUEL' | 'COMPLETE' | 'NO_SHOW',
  ) => {
    try {
      const res = await queueService.performTicketAction(ticketId, action, coordinatorName);
      const labelMap = {
        CALL: `Called ${res.ticket.ticketNumber} to approach`,
        CHECK_IN: `Verified arrival for ${res.ticket.plateNumber}`,
        START_REFUEL: `Started refueling ${res.ticket.plateNumber}`,
        COMPLETE: `Completed refill & locked 1/1 daily quota for ${res.ticket.plateNumber}`,
        NO_SHOW: `Marked ${res.ticket.ticketNumber} as No-Show`,
      };
      showToast('success', labelMap[action]);
      await loadAllData();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Queue action failed.');
    }
  };

  const handleUpdateStation = async (
    stationId: string,
    patch: {
      isOpen?: boolean;
      fuelStatus?: FuelStatus;
      maxQueueCapacity?: number;
      minutesPerCar?: number;
    },
  ) => {
    try {
      const updated = await stationService.updateStationControls(stationId, {
        ...patch,
        coordinatorName,
      });
      showToast('success', `Updated ${updated.name} operational status.`);
      await loadAllData();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to update station.');
    }
  };

  const handleOverrideDriver = async (driverId: string, reason: string) => {
    try {
      const res = await refillAuditService.overrideDailyLock(driverId, reason, coordinatorName);
      showToast(
        'success',
        `Emergency override logged. Daily quota unlocked for ${res.driver.plateNumber}.`,
      );
      await loadAllData();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Override failed.');
      throw err;
    }
  };

  const activeStationObj = useMemo(
    () => stations.find((s) => s.id === effectiveStationId) ?? null,
    [stations, effectiveStationId],
  );

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#0B1411] text-slate-300 flex items-center justify-center text-sm">
        Initializing Hawassa Coordinator Portal...
      </div>
    );
  }

  if (!user) {
    return <SignInScreen />;
  }

  const navItems: Array<{
    id: NavSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'QUEUE', label: 'Live Queue Operations', icon: ListOrdered },
    { id: 'CONTROLS', label: 'Station Status Control', icon: SlidersHorizontal },
    { id: 'AUDIT', label: 'Refill Enforcement & Audit', icon: ClipboardCheck },
    { id: 'OVERVIEW', label: 'Hawassa City Overview', icon: Map },
  ];

  const sectionTitleMap: Record<NavSection, string> = {
    QUEUE: 'Live Queue Operations',
    CONTROLS: 'Station Status Control',
    AUDIT: 'Daily Refill Enforcement & Audit Log',
    OVERVIEW: 'Hawassa City Overview (15 Stations)',
  };

  return (
    <div className="min-h-screen bg-[#0B1411] text-[#F3F7F5] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-[272px] lg:shrink-0 flex-col justify-between bg-[#111E19] border-r border-[#243E34] p-5">
        <div className="space-y-7">
          <div className="flex items-center gap-3 px-1">
            <div className="w-9 h-9 rounded-lg bg-[#172922] border border-[#243E34] flex items-center justify-center text-emerald-400 shrink-0">
              <Fuel className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="font-display text-base font-semibold text-white truncate">
                ፎሊሾ · Foliishsho
              </div>
              <div className="text-xs text-slate-400 truncate">Coordinator Portal</div>
            </div>
          </div>

          <nav className="space-y-1" aria-label="Primary coordinator sections">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer text-left ${
                    active
                      ? 'bg-[#172922] border border-[#243E34] text-emerald-400'
                      : 'text-slate-300 hover:text-white hover:bg-[#172922]/50 border border-transparent'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-3 pt-5 border-t border-[#243E34]">
          <div className="bg-[#172922] border border-[#243E34] rounded-lg p-3.5 space-y-2">
            <div className="text-xs text-slate-400">Active Shift Role</div>
            <div className="text-sm font-semibold text-white truncate">{coordinatorName}</div>
            <div className="text-xs text-emerald-400 truncate">
              {isCitySupervisor
                ? 'City Supervisor · All 15 Stations'
                : activeStationObj?.name || effectiveStationId}
            </div>
            <button
              type="button"
              onClick={() => setShiftModalOpen(true)}
              className="w-full mt-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md bg-[#111E19] hover:bg-[#0B1411] border border-[#243E34] text-xs font-medium text-slate-200 transition-colors cursor-pointer"
            >
              <UserCog className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Switch Station / Role</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => void signOut()}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-400 hover:text-white hover:bg-[#172922] transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile / Tablet Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-full bg-[#111E19] border-r border-[#243E34] p-5 flex flex-col justify-between z-10">
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <span className="font-display text-base font-semibold text-white">
                  ፎሊሾ · Foliishsho
                </span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close navigation menu"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="space-y-1">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = section === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setSection(item.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium text-left ${
                        active
                          ? 'bg-[#172922] border border-[#243E34] text-emerald-400'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>
            <div className="space-y-2 border-t border-[#243E34] pt-4">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setShiftModalOpen(true);
                }}
                className="w-full py-2 px-3 rounded-lg bg-[#172922] border border-[#243E34] text-xs font-medium text-white"
              >
                Switch Station / Role
              </button>
              <button
                type="button"
                onClick={() => void signOut()}
                className="w-full py-2 px-3 rounded-lg text-xs font-medium text-slate-400 hover:text-white"
              >
                Sign Out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-[#111E19] border-b border-[#243E34] px-4 sm:px-6 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-lg bg-[#172922] border border-[#243E34] text-slate-200 cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-base sm:text-lg font-semibold text-white truncate">
                {sectionTitleMap[section]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setShiftModalOpen(true)}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#172922] border border-[#243E34] hover:border-slate-500 text-xs font-medium text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Building2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">
                {isCitySupervisor ? 'City Supervisor' : activeStationObj?.id || 'Station'}
              </span>
              <span className="sm:hidden">Shift</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1400px] w-full mx-auto space-y-5">
          {banner && (
            <div
              role="status"
              className={`flex items-center justify-between gap-3 px-4 py-3 rounded-xl border text-xs font-medium ${
                banner.type === 'success'
                  ? 'bg-emerald-950/60 border-emerald-700/70 text-emerald-200'
                  : 'bg-rose-950/60 border-rose-700/70 text-rose-200'
              }`}
            >
              <div className="flex items-center gap-2">
                {banner.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" aria-hidden="true" />
                )}
                <span>{banner.text}</span>
              </div>
              <button
                type="button"
                onClick={() => setBanner(null)}
                aria-label="Dismiss message"
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {section === 'QUEUE' && (
            <LiveQueueOperations
              stations={stations}
              selectedStationId={effectiveStationId}
              onSelectStation={setSelectedStationId}
              isCitySupervisor={isCitySupervisor}
              tickets={tickets}
              loading={dataLoading}
              onCallNext={handleCallNext}
              onTicketAction={handleTicketAction}
              onRefresh={loadAllData}
            />
          )}

          {section === 'CONTROLS' && (
            <StationStatusControl
              stations={stations}
              selectedStationId={effectiveStationId}
              onSelectStation={setSelectedStationId}
              isCitySupervisor={isCitySupervisor}
              syncEvents={syncEvents}
              onUpdateStation={handleUpdateStation}
            />
          )}

          {section === 'AUDIT' && (
            <RefillAuditView
              logs={refillLogs}
              drivers={drivers}
              loading={dataLoading}
              onOverrideDriver={handleOverrideDriver}
            />
          )}

          {section === 'OVERVIEW' && (
            <HawassaCityOverview
              stations={stations}
              isCitySupervisor={isCitySupervisor}
              assignedStationId={profile?.assignedStationId ?? null}
              onOpenQueue={(stationId) => {
                setSelectedStationId(stationId);
                setSection('QUEUE');
              }}
              onOpenControls={(stationId) => {
                setSelectedStationId(stationId);
                setSection('CONTROLS');
              }}
            />
          )}
        </main>
      </div>

      <ShiftAssignmentModal
        stations={stations}
        isOpen={shiftModalOpen}
        onClose={() => setShiftModalOpen(false)}
        onSaved={(role, stationId) => {
          if (role === 'STATION_COORDINATOR' && stationId) {
            setSelectedStationId(stationId);
          }
          showToast('success', 'Coordinator shift assignment updated.');
        }}
      />
    </div>
  );
}

export default function App() {
  return (
    <PortalErrorBoundary>
      <AuthProvider>
        <CoordinatorDashboard />
      </AuthProvider>
    </PortalErrorBoundary>
  );
}
