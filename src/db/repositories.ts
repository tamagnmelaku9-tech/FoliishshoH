import crypto from 'node:crypto';
import { and, asc, desc, eq, ilike, inArray, or } from 'drizzle-orm';
import { db } from './index.ts';
import {
  drivers,
  queueTickets,
  refillLogs,
  stations,
  syncEvents,
  users,
} from './schema.ts';
import {
  buildSeedDrivers,
  buildSeedRefillLogs,
  buildSeedTickets,
  getTodayEAT,
  HAWASSA_STATIONS_SEED,
} from './seedData.ts';

const ACTIVE_QUEUE_STATUSES = ['WAITING', 'CALLED', 'CHECKED_IN', 'REFUELING'];

let seedInitialized = false;

export async function ensureSeeded(): Promise<void> {
  if (seedInitialized) return;
  try {
    const existing = await db.select({ id: stations.id }).from(stations).limit(1);
    if (existing.length === 0) {
      const todayEAT = getTodayEAT();
      await db.insert(stations).values(HAWASSA_STATIONS_SEED).onConflictDoNothing();
      await db.insert(drivers).values(buildSeedDrivers(todayEAT)).onConflictDoNothing();
      await db.insert(queueTickets).values(buildSeedTickets()).onConflictDoNothing();
      await db.insert(refillLogs).values(buildSeedRefillLogs(todayEAT)).onConflictDoNothing();
    }
    seedInitialized = true;
  } catch (error) {
    console.error('Database seed failed:', error);
    throw new Error('Failed to initialize station dataset.', { cause: error });
  }
}

export async function getOrCreateCoordinatorUser(
  uid: string,
  email: string,
  displayName?: string,
) {
  try {
    const existing = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    if (existing.length > 0) {
      return existing[0];
    }

    const inserted = await db
      .insert(users)
      .values({
        uid,
        email,
        fullName: displayName?.trim() || email.split('@')[0] || 'Coordinator',
        badgeOrPhone: '',
        role: 'CITY_SUPERVISOR',
        assignedStationId: null,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          updatedAt: new Date(),
        },
      })
      .returning();

    return inserted[0];
  } catch (error) {
    console.error('Failed to get or create coordinator user:', error);
    throw new Error('Failed to load coordinator profile.', { cause: error });
  }
}

export async function updateCoordinatorProfile(
  uid: string,
  input: {
    fullName: string;
    badgeOrPhone: string;
    role: 'STATION_COORDINATOR' | 'CITY_SUPERVISOR';
    assignedStationId: string | null;
  },
) {
  try {
    const updated = await db
      .update(users)
      .set({
        fullName: input.fullName,
        badgeOrPhone: input.badgeOrPhone,
        role: input.role,
        assignedStationId: input.role === 'CITY_SUPERVISOR' ? null : input.assignedStationId,
        updatedAt: new Date(),
      })
      .where(eq(users.uid, uid))
      .returning();

    return updated[0];
  } catch (error) {
    console.error('Failed to update coordinator profile:', error);
    throw new Error('Failed to save coordinator assignment.', { cause: error });
  }
}

async function recalculateStationQueueStats(stationId: string) {
  const [stationRow] = await db
    .select()
    .from(stations)
    .where(eq(stations.id, stationId))
    .limit(1);

  if (!stationRow) return null;

  const activeRows = await db
    .select()
    .from(queueTickets)
    .where(
      and(
        eq(queueTickets.stationId, stationId),
        inArray(queueTickets.status, ACTIVE_QUEUE_STATUSES),
      ),
    )
    .orderBy(asc(queueTickets.createdAt));

  const activeCount = activeRows.length;
  const serving =
    activeRows.find((t) => t.status === 'REFUELING') ??
    activeRows.find((t) => t.status === 'CHECKED_IN') ??
    activeRows.find((t) => t.status === 'CALLED') ??
    null;

  const estimatedWaitMinutes = stationRow.isOpen
    ? activeCount * stationRow.minutesPerCar
    : 0;

  const [updated] = await db
    .update(stations)
    .set({
      activeQueueCount: activeCount,
      currentServingNumber: serving ? serving.ticketNumber : stationRow.currentServingNumber,
      estimatedWaitMinutes,
      updatedAt: new Date(),
    })
    .where(eq(stations.id, stationId))
    .returning();

  return updated;
}

async function emitSyncEvent(params: {
  type: string;
  stationId: string;
  ticketId?: string | null;
  driverId?: string | null;
  payload: Record<string, unknown>;
}) {
  await db.insert(syncEvents).values({
    id: `evt-${crypto.randomUUID()}`,
    type: params.type,
    stationId: params.stationId,
    ticketId: params.ticketId ?? null,
    driverId: params.driverId ?? null,
    payload: params.payload,
  });
}

export async function listStations() {
  try {
    await ensureSeeded();
    return await db.select().from(stations).orderBy(asc(stations.id));
  } catch (error) {
    console.error('listStations failed:', error);
    throw new Error('Unable to load Hawassa fuel stations.', { cause: error });
  }
}

export async function updateStationControls(
  stationId: string,
  patch: {
    isOpen?: boolean;
    fuelStatus?: 'AVAILABLE' | 'LIMITED' | 'OUT_OF_STOCK';
    maxQueueCapacity?: number;
    minutesPerCar?: number;
  },
  coordinatorName: string,
) {
  try {
    await ensureSeeded();
    const [existing] = await db
      .select()
      .from(stations)
      .where(eq(stations.id, stationId))
      .limit(1);

    if (!existing) {
      return null;
    }

    const nextIsOpen = patch.isOpen ?? existing.isOpen;
    const nextFuelStatus = patch.fuelStatus ?? existing.fuelStatus;
    const nextMaxCap = patch.maxQueueCapacity ?? existing.maxQueueCapacity;
    const nextMinPerCar = patch.minutesPerCar ?? existing.minutesPerCar;
    const nextEstimatedWait = nextIsOpen ? existing.activeQueueCount * nextMinPerCar : 0;

    const [updated] = await db
      .update(stations)
      .set({
        isOpen: nextIsOpen,
        fuelStatus: nextFuelStatus,
        maxQueueCapacity: nextMaxCap,
        minutesPerCar: nextMinPerCar,
        estimatedWaitMinutes: nextEstimatedWait,
        updatedAt: new Date(),
      })
      .where(eq(stations.id, stationId))
      .returning();

    await emitSyncEvent({
      type: 'STATION_STATUS_UPDATED',
      stationId,
      payload: {
        isOpen: updated.isOpen,
        fuelStatus: updated.fuelStatus,
        maxQueueCapacity: updated.maxQueueCapacity,
        minutesPerCar: updated.minutesPerCar,
        estimatedWaitMinutes: updated.estimatedWaitMinutes,
        updatedBy: coordinatorName,
      },
    });

    return updated;
  } catch (error) {
    console.error('updateStationControls failed:', error);
    throw new Error('Failed to update station operational controls.', { cause: error });
  }
}

export async function listQueueTickets(stationId?: string) {
  try {
    await ensureSeeded();
    if (stationId) {
      return await db
        .select()
        .from(queueTickets)
        .where(eq(queueTickets.stationId, stationId))
        .orderBy(asc(queueTickets.createdAt));
    }
    return await db
      .select()
      .from(queueTickets)
      .orderBy(asc(queueTickets.createdAt));
  } catch (error) {
    console.error('listQueueTickets failed:', error);
    throw new Error('Unable to load active station queue.', { cause: error });
  }
}

export async function transitionQueueTicket(
  ticketId: string,
  action: 'CALL' | 'CHECK_IN' | 'START_REFUEL' | 'COMPLETE' | 'NO_SHOW',
  coordinatorName: string,
) {
  try {
    await ensureSeeded();
    const [ticket] = await db
      .select()
      .from(queueTickets)
      .where(eq(queueTickets.id, ticketId))
      .limit(1);

    if (!ticket) {
      return { error: 'Queue ticket not found', statusCode: 404 as const };
    }

    const [station] = await db
      .select()
      .from(stations)
      .where(eq(stations.id, ticket.stationId))
      .limit(1);

    const [driver] = await db
      .select()
      .from(drivers)
      .where(eq(drivers.id, ticket.driverId))
      .limit(1);

    const todayEAT = getTodayEAT();

    if (action === 'COMPLETE') {
      if (driver && driver.isDailyLocked && driver.lastRefillDate === todayEAT) {
        return {
          error: `Daily quota blocked: ${driver.plateNumber} already refueled today (${todayEAT}). Use Emergency Override if authorized.`,
          statusCode: 409 as const,
        };
      }

      const now = new Date();
      const [updatedTicket] = await db
        .update(queueTickets)
        .set({
          status: 'COMPLETED',
          checkedInAt: ticket.checkedInAt ?? now,
          completedAt: now,
        })
        .where(eq(queueTickets.id, ticketId))
        .returning();

      await db
        .update(drivers)
        .set({
          dailyRefillCount: 1,
          lastRefillDate: todayEAT,
          isDailyLocked: true,
          status: 'DAILY_LOCKED',
        })
        .where(eq(drivers.id, ticket.driverId));

      const [logEntry] = await db
        .insert(refillLogs)
        .values({
          id: `log-${crypto.randomUUID()}`,
          driverId: ticket.driverId,
          plateNumber: ticket.plateNumber,
          stationId: ticket.stationId,
          stationName: station?.name ?? ticket.stationId,
          ticketNumber: ticket.ticketNumber,
          refillDateEAT: todayEAT,
          verifiedByCoordinator: coordinatorName,
          overrideReason: null,
          isOverride: false,
        })
        .returning();

      const updatedStation = await recalculateStationQueueStats(ticket.stationId);

      await emitSyncEvent({
        type: 'REFILL_COMPLETED_QUOTA_LOCKED',
        stationId: ticket.stationId,
        ticketId: ticket.id,
        driverId: ticket.driverId,
        payload: {
          ticketNumber: ticket.ticketNumber,
          plateNumber: ticket.plateNumber,
          refillDateEAT: todayEAT,
          dailyQuotaRemaining: 0,
          verifiedByCoordinator: coordinatorName,
        },
      });

      return {
        ticket: updatedTicket,
        station: updatedStation,
        refillLog: logEntry,
      };
    }

    const nextStatusMap = {
      CALL: 'CALLED',
      CHECK_IN: 'CHECKED_IN',
      START_REFUEL: 'REFUELING',
      NO_SHOW: 'NO_SHOW',
    } as const;

    const nextStatus = nextStatusMap[action];
    const now = new Date();

    const [updatedTicket] = await db
      .update(queueTickets)
      .set({
        status: nextStatus,
        checkedInAt:
          action === 'CHECK_IN' || action === 'START_REFUEL'
            ? ticket.checkedInAt ?? now
            : ticket.checkedInAt,
      })
      .where(eq(queueTickets.id, ticketId))
      .returning();

    const updatedStation = await recalculateStationQueueStats(ticket.stationId);

    await emitSyncEvent({
      type: `TICKET_${nextStatus}`,
      stationId: ticket.stationId,
      ticketId: ticket.id,
      driverId: ticket.driverId,
      payload: {
        ticketNumber: ticket.ticketNumber,
        plateNumber: ticket.plateNumber,
        status: nextStatus,
        coordinatorName,
      },
    });

    return {
      ticket: updatedTicket,
      station: updatedStation,
    };
  } catch (error) {
    console.error('transitionQueueTicket failed:', error);
    throw new Error('Failed to update queue ticket status.', { cause: error });
  }
}

export async function callNextWaitingDriver(
  stationId: string,
  coordinatorName: string,
) {
  try {
    await ensureSeeded();
    const [nextWaiting] = await db
      .select()
      .from(queueTickets)
      .where(
        and(
          eq(queueTickets.stationId, stationId),
          eq(queueTickets.status, 'WAITING'),
        ),
      )
      .orderBy(asc(queueTickets.createdAt))
      .limit(1);

    if (!nextWaiting) {
      return { error: 'No waiting drivers in this station queue.', statusCode: 404 as const };
    }

    return await transitionQueueTicket(nextWaiting.id, 'CALL', coordinatorName);
  } catch (error) {
    console.error('callNextWaitingDriver failed:', error);
    throw new Error('Failed to call next driver in queue.', { cause: error });
  }
}

export async function listRefillAuditLogs() {
  try {
    await ensureSeeded();
    const logs = await db
      .select({
        id: refillLogs.id,
        driverId: refillLogs.driverId,
        plateNumber: refillLogs.plateNumber,
        driverName: drivers.fullName,
        phoneNumber: drivers.phoneNumber,
        stationId: refillLogs.stationId,
        stationName: refillLogs.stationName,
        ticketNumber: refillLogs.ticketNumber,
        refillDateEAT: refillLogs.refillDateEAT,
        verifiedByCoordinator: refillLogs.verifiedByCoordinator,
        overrideReason: refillLogs.overrideReason,
        isOverride: refillLogs.isOverride,
        timestamp: refillLogs.timestamp,
      })
      .from(refillLogs)
      .leftJoin(drivers, eq(refillLogs.driverId, drivers.id))
      .orderBy(desc(refillLogs.timestamp))
      .limit(100);

    return logs;
  } catch (error) {
    console.error('listRefillAuditLogs failed:', error);
    throw new Error('Unable to load daily refill audit logs.', { cause: error });
  }
}

export async function lookupDriverByPlateOrPhone(query: string) {
  try {
    await ensureSeeded();
    const cleaned = query.trim();
    if (!cleaned) {
      return { drivers: [], logs: [] };
    }

    const pattern = `%${cleaned}%`;
    const matchedDrivers = await db
      .select()
      .from(drivers)
      .where(
        or(
          ilike(drivers.plateNumber, pattern),
          ilike(drivers.phoneNumber, pattern),
          ilike(drivers.fullName, pattern),
        ),
      )
      .limit(20);

    const matchedIds = matchedDrivers.map((d) => d.id);
    const matchedLogs =
      matchedIds.length > 0
        ? await db
            .select()
            .from(refillLogs)
            .where(inArray(refillLogs.driverId, matchedIds))
            .orderBy(desc(refillLogs.timestamp))
            .limit(30)
        : [];

    return { drivers: matchedDrivers, logs: matchedLogs };
  } catch (error) {
    console.error('lookupDriverByPlateOrPhone failed:', error);
    throw new Error('Failed to verify driver daily refill eligibility.', { cause: error });
  }
}

export async function listDriversOverview() {
  try {
    await ensureSeeded();
    return await db.select().from(drivers).orderBy(desc(drivers.isDailyLocked), asc(drivers.fullName));
  } catch (error) {
    console.error('listDriversOverview failed:', error);
    throw new Error('Unable to load registered drivers.', { cause: error });
  }
}

export async function overrideDriverDailyLock(
  driverId: string,
  reason: string,
  coordinatorName: string,
) {
  try {
    await ensureSeeded();
    const [driver] = await db
      .select()
      .from(drivers)
      .where(eq(drivers.id, driverId))
      .limit(1);

    if (!driver) {
      return { error: 'Driver record not found.', statusCode: 404 as const };
    }

    const todayEAT = getTodayEAT();

    const [updatedDriver] = await db
      .update(drivers)
      .set({
        dailyRefillCount: 0,
        isDailyLocked: false,
        status: 'ACTIVE',
      })
      .where(eq(drivers.id, driverId))
      .returning();

    const [overrideLog] = await db
      .insert(refillLogs)
      .values({
        id: `log-${crypto.randomUUID()}`,
        driverId: driver.id,
        plateNumber: driver.plateNumber,
        stationId: 'station-01',
        stationName: 'Hawassa City Coordinator Override',
        ticketNumber: 'OVERRIDE',
        refillDateEAT: todayEAT,
        verifiedByCoordinator: coordinatorName,
        overrideReason: reason.trim(),
        isOverride: true,
      })
      .returning();

    await emitSyncEvent({
      type: 'DAILY_LOCK_OVERRIDDEN',
      stationId: 'CITY_WIDE',
      driverId: driver.id,
      payload: {
        plateNumber: driver.plateNumber,
        reason: reason.trim(),
        overriddenBy: coordinatorName,
        refillDateEAT: todayEAT,
      },
    });

    return { driver: updatedDriver, overrideLog };
  } catch (error) {
    console.error('overrideDriverDailyLock failed:', error);
    throw new Error('Failed to override driver daily lock.', { cause: error });
  }
}

export async function listSyncEvents() {
  try {
    await ensureSeeded();
    return await db
      .select()
      .from(syncEvents)
      .orderBy(desc(syncEvents.timestamp))
      .limit(40);
  } catch (error) {
    console.error('listSyncEvents failed:', error);
    throw new Error('Unable to load sync events.', { cause: error });
  }
}
