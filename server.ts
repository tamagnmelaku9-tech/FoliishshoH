import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import {
  callNextWaitingDriver,
  getOrCreateCoordinatorUser,
  listDriversOverview,
  listQueueTickets,
  listRefillAuditLogs,
  listStations,
  listSyncEvents,
  lookupDriverByPlateOrPhone,
  overrideDriverDailyLock,
  transitionQueueTicket,
  updateCoordinatorProfile,
  updateStationControls,
} from './src/db/repositories.ts';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;

const VALID_FUEL_STATUSES = new Set(['AVAILABLE', 'LIMITED', 'OUT_OF_STOCK']);
const VALID_ROLES = new Set(['STATION_COORDINATOR', 'CITY_SUPERVISOR']);
const VALID_TICKET_ACTIONS = new Set([
  'CALL',
  'CHECK_IN',
  'START_REFUEL',
  'COMPLETE',
  'NO_SHOW',
]);

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'fawlesho-coordinator-portal' });
  });

  app.get('/api/coordinator/profile', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user?.uid;
      const email = req.user?.email || 'coordinator@fawlesho.et';
      if (!uid) {
        return res.status(401).json({ error: 'Invalid coordinator session' });
      }
      const user = await getOrCreateCoordinatorUser(uid, email, req.user?.name);
      res.json({ profile: user });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to load profile';
      res.status(500).json({ error: message });
    }
  });

  app.put('/api/coordinator/profile', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user?.uid;
      if (!uid) {
        return res.status(401).json({ error: 'Invalid coordinator session' });
      }
      const { fullName, badgeOrPhone, role, assignedStationId } = req.body ?? {};
      if (typeof fullName !== 'string' || fullName.trim().length < 2 || fullName.trim().length > 80) {
        return res.status(400).json({ error: 'Coordinator name must be between 2 and 80 characters.' });
      }
      if (typeof badgeOrPhone !== 'string' || badgeOrPhone.trim().length > 40) {
        return res.status(400).json({ error: 'Phone or ID badge must be 40 characters or fewer.' });
      }
      if (typeof role !== 'string' || !VALID_ROLES.has(role)) {
        return res.status(400).json({ error: 'Invalid coordinator role.' });
      }
      if (
        role === 'STATION_COORDINATOR' &&
        (typeof assignedStationId !== 'string' || !assignedStationId.startsWith('station-'))
      ) {
        return res.status(400).json({ error: 'Please select a valid assigned Hawassa station.' });
      }

      const email = req.user?.email || 'coordinator@fawlesho.et';
      await getOrCreateCoordinatorUser(uid, email, fullName.trim());

      const updated = await updateCoordinatorProfile(uid, {
        fullName: fullName.trim(),
        badgeOrPhone: badgeOrPhone.trim(),
        role: role as 'STATION_COORDINATOR' | 'CITY_SUPERVISOR',
        assignedStationId: role === 'CITY_SUPERVISOR' ? null : assignedStationId,
      });

      res.json({ profile: updated });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update profile';
      res.status(500).json({ error: message });
    }
  });

  app.get('/api/stations', requireAuth, async (_req: AuthRequest, res) => {
    try {
      const data = await listStations();
      res.json({ stations: data });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to load stations';
      res.status(500).json({ error: message });
    }
  });

  app.patch('/api/stations/:stationId', requireAuth, async (req: AuthRequest, res) => {
    try {
      const stationId = String(req.params.stationId);
      const { isOpen, fuelStatus, maxQueueCapacity, minutesPerCar, coordinatorName } = req.body ?? {};

      const patch: {
        isOpen?: boolean;
        fuelStatus?: 'AVAILABLE' | 'LIMITED' | 'OUT_OF_STOCK';
        maxQueueCapacity?: number;
        minutesPerCar?: number;
      } = {};

      if (typeof isOpen === 'boolean') {
        patch.isOpen = isOpen;
      }
      if (fuelStatus !== undefined) {
        if (typeof fuelStatus !== 'string' || !VALID_FUEL_STATUSES.has(fuelStatus)) {
          return res.status(400).json({ error: 'Invalid fuel status value.' });
        }
        patch.fuelStatus = fuelStatus as 'AVAILABLE' | 'LIMITED' | 'OUT_OF_STOCK';
      }
      if (maxQueueCapacity !== undefined) {
        const cap = Number(maxQueueCapacity);
        if (!Number.isInteger(cap) || cap < 5 || cap > 200) {
          return res.status(400).json({ error: 'Max queue capacity must be an integer between 5 and 200.' });
        }
        patch.maxQueueCapacity = cap;
      }
      if (minutesPerCar !== undefined) {
        const mins = Number(minutesPerCar);
        if (!Number.isInteger(mins) || mins < 1 || mins > 30) {
          return res.status(400).json({ error: 'Minutes per car must be an integer between 1 and 30.' });
        }
        patch.minutesPerCar = mins;
      }

      const actorName =
        typeof coordinatorName === 'string' && coordinatorName.trim()
          ? coordinatorName.trim()
          : req.user?.name || req.user?.email || 'Coordinator';

      const updated = await updateStationControls(stationId, patch, actorName);
      if (!updated) {
        return res.status(404).json({ error: 'Station not found.' });
      }
      res.json({ station: updated });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update station';
      res.status(500).json({ error: message });
    }
  });

  app.get('/api/queue', requireAuth, async (req: AuthRequest, res) => {
    try {
      const stationId =
        typeof req.query.stationId === 'string' && req.query.stationId.trim()
          ? req.query.stationId.trim()
          : undefined;
      const tickets = await listQueueTickets(stationId);
      res.json({ tickets });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to load queue';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/queue/:stationId/call-next', requireAuth, async (req: AuthRequest, res) => {
    try {
      const stationId = String(req.params.stationId);
      const actorName =
        typeof req.body?.coordinatorName === 'string' && req.body.coordinatorName.trim()
          ? req.body.coordinatorName.trim()
          : req.user?.name || req.user?.email || 'Coordinator';

      const result = await callNextWaitingDriver(stationId, actorName);
      if ('error' in result) {
        return res.status(result.statusCode ?? 400).json({ error: result.error });
      }
      res.json(result);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to call next driver';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/queue/tickets/:ticketId/action', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ticketId = String(req.params.ticketId);
      const { action, coordinatorName } = req.body ?? {};
      if (typeof action !== 'string' || !VALID_TICKET_ACTIONS.has(action)) {
        return res.status(400).json({ error: 'Invalid queue ticket action.' });
      }
      const actorName =
        typeof coordinatorName === 'string' && coordinatorName.trim()
          ? coordinatorName.trim()
          : req.user?.name || req.user?.email || 'Coordinator';

      const result = await transitionQueueTicket(
        ticketId,
        action as 'CALL' | 'CHECK_IN' | 'START_REFUEL' | 'COMPLETE' | 'NO_SHOW',
        actorName,
      );
      if ('error' in result) {
        return res.status(result.statusCode ?? 400).json({ error: result.error });
      }
      res.json(result);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update ticket';
      res.status(500).json({ error: message });
    }
  });

  app.get('/api/refills/logs', requireAuth, async (_req: AuthRequest, res) => {
    try {
      const logs = await listRefillAuditLogs();
      res.json({ logs });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to load refill logs';
      res.status(500).json({ error: message });
    }
  });

  app.get('/api/drivers', requireAuth, async (_req: AuthRequest, res) => {
    try {
      const list = await listDriversOverview();
      res.json({ drivers: list });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to load drivers';
      res.status(500).json({ error: message });
    }
  });

  app.get('/api/drivers/lookup', requireAuth, async (req: AuthRequest, res) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q : '';
      if (q.length > 60) {
        return res.status(400).json({ error: 'Search query too long.' });
      }
      const result = await lookupDriverByPlateOrPhone(q);
      res.json(result);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to search drivers';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/drivers/:driverId/override', requireAuth, async (req: AuthRequest, res) => {
    try {
      const driverId = String(req.params.driverId);
      const { reason, coordinatorName } = req.body ?? {};
      if (typeof reason !== 'string' || reason.trim().length < 5 || reason.trim().length > 240) {
        return res
          .status(400)
          .json({ error: 'Emergency override reason must be between 5 and 240 characters.' });
      }
      const actorName =
        typeof coordinatorName === 'string' && coordinatorName.trim()
          ? coordinatorName.trim()
          : req.user?.name || req.user?.email || 'Coordinator';

      const result = await overrideDriverDailyLock(driverId, reason, actorName);
      if ('error' in result) {
        return res.status(result.statusCode ?? 400).json({ error: result.error });
      }
      res.json(result);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to override daily lock';
      res.status(500).json({ error: message });
    }
  });

  app.get('/api/sync-events', requireAuth, async (_req: AuthRequest, res) => {
    try {
      const events = await listSyncEvents();
      res.json({ events });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to load sync events';
      res.status(500).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Fawlesho Coordinator Portal running on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
