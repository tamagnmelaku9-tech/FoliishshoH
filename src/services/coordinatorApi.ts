import { auth } from '../lib/firebase';
import type {
  CoordinatorProfile,
  CoordinatorRole,
  Driver,
  FuelStatus,
  QueueTicket,
  RefillLog,
  Station,
  SyncEvent,
} from '../types/fawlesho';

async function getAuthHeaders(): Promise<HeadersInit> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Coordinator authentication required.');
  }
  const token = await user.getIdToken();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

async function apiRequest<T>(url: string, options?: RequestInit): Promise<T> {
  const headers = await getAuthHeaders();
  const response = await fetch(url, {
    ...options,
    headers: {
      ...headers,
      ...(options?.headers ?? {}),
    },
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload.error || `Request failed (${response.status})`);
  }
  return payload as T;
}

export const coordinatorProfileService = {
  async getProfile(): Promise<CoordinatorProfile> {
    const data = await apiRequest<{ profile: CoordinatorProfile }>('/api/coordinator/profile');
    return data.profile;
  },

  async updateProfile(input: {
    fullName: string;
    badgeOrPhone: string;
    role: CoordinatorRole;
    assignedStationId: string | null;
  }): Promise<CoordinatorProfile> {
    const data = await apiRequest<{ profile: CoordinatorProfile }>('/api/coordinator/profile', {
      method: 'PUT',
      body: JSON.stringify(input),
    });
    return data.profile;
  },
};

export const stationService = {
  async listStations(): Promise<Station[]> {
    const data = await apiRequest<{ stations: Station[] }>('/api/stations');
    return data.stations;
  },

  async updateStationControls(
    stationId: string,
    patch: {
      isOpen?: boolean;
      fuelStatus?: FuelStatus;
      maxQueueCapacity?: number;
      minutesPerCar?: number;
      coordinatorName?: string;
    },
  ): Promise<Station> {
    const data = await apiRequest<{ station: Station }>(
      `/api/stations/${encodeURIComponent(stationId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(patch),
      },
    );
    return data.station;
  },
};

export const queueService = {
  async listQueueTickets(stationId?: string): Promise<QueueTicket[]> {
    const query = stationId ? `?stationId=${encodeURIComponent(stationId)}` : '';
    const data = await apiRequest<{ tickets: QueueTicket[] }>(`/api/queue${query}`);
    return data.tickets;
  },

  async callNextDriver(
    stationId: string,
    coordinatorName: string,
  ): Promise<{ ticket: QueueTicket; station: Station | null }> {
    return await apiRequest<{ ticket: QueueTicket; station: Station | null }>(
      `/api/queue/${encodeURIComponent(stationId)}/call-next`,
      {
        method: 'POST',
        body: JSON.stringify({ coordinatorName }),
      },
    );
  },

  async performTicketAction(
    ticketId: string,
    action: 'CALL' | 'CHECK_IN' | 'START_REFUEL' | 'COMPLETE' | 'NO_SHOW',
    coordinatorName: string,
  ): Promise<{ ticket: QueueTicket; station: Station | null; refillLog?: RefillLog }> {
    return await apiRequest<{
      ticket: QueueTicket;
      station: Station | null;
      refillLog?: RefillLog;
    }>(`/api/queue/tickets/${encodeURIComponent(ticketId)}/action`, {
      method: 'POST',
      body: JSON.stringify({ action, coordinatorName }),
    });
  },
};

export const refillAuditService = {
  async listRefillLogs(): Promise<RefillLog[]> {
    const data = await apiRequest<{ logs: RefillLog[] }>('/api/refills/logs');
    return data.logs;
  },

  async listDrivers(): Promise<Driver[]> {
    const data = await apiRequest<{ drivers: Driver[] }>('/api/drivers');
    return data.drivers;
  },

  async lookupDriver(query: string): Promise<{ drivers: Driver[]; logs: RefillLog[] }> {
    return await apiRequest<{ drivers: Driver[]; logs: RefillLog[] }>(
      `/api/drivers/lookup?q=${encodeURIComponent(query)}`,
    );
  },

  async overrideDailyLock(
    driverId: string,
    reason: string,
    coordinatorName: string,
  ): Promise<{ driver: Driver; overrideLog: RefillLog }> {
    return await apiRequest<{ driver: Driver; overrideLog: RefillLog }>(
      `/api/drivers/${encodeURIComponent(driverId)}/override`,
      {
        method: 'POST',
        body: JSON.stringify({ reason, coordinatorName }),
      },
    );
  },

  async listSyncEvents(): Promise<SyncEvent[]> {
    const data = await apiRequest<{ events: SyncEvent[] }>('/api/sync-events');
    return data.events;
  },
};
