export type FuelStatus = 'AVAILABLE' | 'LIMITED' | 'OUT_OF_STOCK';

export type QueueTicketStatus =
  | 'WAITING'
  | 'CALLED'
  | 'CHECKED_IN'
  | 'REFUELING'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'NO_SHOW';

export type DriverStatus = 'ACTIVE' | 'DAILY_LOCKED' | 'SUSPENDED';

export type CoordinatorRole = 'STATION_COORDINATOR' | 'CITY_SUPERVISOR';

export interface Driver {
  id: string;
  fullName: string;
  phoneNumber: string;
  plateNumber: string;
  dailyRefillCount: number;
  lastRefillDate: string | null;
  isDailyLocked: boolean;
  status: DriverStatus;
}

export interface Station {
  id: string;
  name: string;
  brand: string;
  area: string;
  plusCode: string;
  isOpen: boolean;
  fuelStatus: FuelStatus;
  activeQueueCount: number;
  currentServingNumber: string | null;
  estimatedWaitMinutes: number;
  maxQueueCapacity: number;
  minutesPerCar: number;
  updatedAt: string;
}

export interface QueueTicket {
  id: string;
  ticketNumber: string;
  driverId: string;
  driverName: string;
  plateNumber: string;
  phoneNumber: string;
  stationId: string;
  status: QueueTicketStatus;
  arrivalWindow: string;
  createdAt: string;
  checkedInAt: string | null;
  completedAt: string | null;
}

export interface RefillLog {
  id: string;
  driverId: string;
  plateNumber: string;
  driverName?: string;
  phoneNumber?: string;
  stationId: string;
  stationName: string;
  ticketNumber: string;
  refillDateEAT: string;
  verifiedByCoordinator: string;
  overrideReason?: string | null;
  isOverride?: boolean;
  timestamp: string;
}

export interface SyncEvent {
  id: string;
  type: string;
  stationId: string;
  ticketId: string | null;
  driverId: string | null;
  payload: Record<string, unknown>;
  timestamp: string;
}

export interface CoordinatorProfile {
  uid: string;
  email: string;
  fullName: string;
  badgeOrPhone: string;
  role: CoordinatorRole;
  assignedStationId: string | null;
}
