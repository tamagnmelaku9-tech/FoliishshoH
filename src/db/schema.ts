import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  fullName: text('full_name').notNull().default('Station Coordinator'),
  badgeOrPhone: text('badge_or_phone').notNull().default(''),
  role: text('role').notNull().default('CITY_SUPERVISOR'),
  assignedStationId: text('assigned_station_id'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const stations = pgTable('stations', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  brand: text('brand').notNull(),
  area: text('area').notNull(),
  plusCode: text('plus_code').notNull(),
  isOpen: boolean('is_open').notNull().default(true),
  fuelStatus: text('fuel_status').notNull().default('AVAILABLE'),
  activeQueueCount: integer('active_queue_count').notNull().default(0),
  currentServingNumber: text('current_serving_number'),
  estimatedWaitMinutes: integer('estimated_wait_minutes').notNull().default(0),
  maxQueueCapacity: integer('max_queue_capacity').notNull().default(40),
  minutesPerCar: integer('minutes_per_car').notNull().default(4),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const drivers = pgTable('drivers', {
  id: text('id').primaryKey(),
  fullName: text('full_name').notNull(),
  phoneNumber: text('phone_number').notNull(),
  plateNumber: text('plate_number').notNull().unique(),
  dailyRefillCount: integer('daily_refill_count').notNull().default(0),
  lastRefillDate: text('last_refill_date'),
  isDailyLocked: boolean('is_daily_locked').notNull().default(false),
  status: text('status').notNull().default('ACTIVE'),
});

export const queueTickets = pgTable('queue_tickets', {
  id: text('id').primaryKey(),
  ticketNumber: text('ticket_number').notNull(),
  driverId: text('driver_id')
    .references(() => drivers.id)
    .notNull(),
  driverName: text('driver_name').notNull(),
  plateNumber: text('plate_number').notNull(),
  phoneNumber: text('phone_number').notNull(),
  stationId: text('station_id')
    .references(() => stations.id)
    .notNull(),
  status: text('status').notNull().default('WAITING'),
  arrivalWindow: text('arrival_window').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  checkedInAt: timestamp('checked_in_at', { withTimezone: true }),
  completedAt: timestamp('completed_at', { withTimezone: true }),
});

export const refillLogs = pgTable('refill_logs', {
  id: text('id').primaryKey(),
  driverId: text('driver_id')
    .references(() => drivers.id)
    .notNull(),
  plateNumber: text('plate_number').notNull(),
  stationId: text('station_id')
    .references(() => stations.id)
    .notNull(),
  stationName: text('station_name').notNull(),
  ticketNumber: text('ticket_number').notNull(),
  refillDateEAT: text('refill_date_eat').notNull(),
  verifiedByCoordinator: text('verified_by_coordinator').notNull(),
  overrideReason: text('override_reason'),
  isOverride: boolean('is_override').notNull().default(false),
  timestamp: timestamp('timestamp', { withTimezone: true }).defaultNow().notNull(),
});

export const syncEvents = pgTable('sync_events', {
  id: text('id').primaryKey(),
  type: text('type').notNull(),
  stationId: text('station_id').notNull(),
  ticketId: text('ticket_id'),
  driverId: text('driver_id'),
  payload: jsonb('payload').$type<Record<string, unknown>>().notNull(),
  timestamp: timestamp('timestamp', { withTimezone: true }).defaultNow().notNull(),
});

export const stationsRelations = relations(stations, ({ many }) => ({
  queueTickets: many(queueTickets),
  refillLogs: many(refillLogs),
}));

export const driversRelations = relations(drivers, ({ many }) => ({
  queueTickets: many(queueTickets),
  refillLogs: many(refillLogs),
}));

export const queueTicketsRelations = relations(queueTickets, ({ one }) => ({
  driver: one(drivers, {
    fields: [queueTickets.driverId],
    references: [drivers.id],
  }),
  station: one(stations, {
    fields: [queueTickets.stationId],
    references: [stations.id],
  }),
}));

export const refillLogsRelations = relations(refillLogs, ({ one }) => ({
  driver: one(drivers, {
    fields: [refillLogs.driverId],
    references: [drivers.id],
  }),
  station: one(stations, {
    fields: [refillLogs.stationId],
    references: [stations.id],
  }),
}));
