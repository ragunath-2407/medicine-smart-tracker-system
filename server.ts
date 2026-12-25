import express from 'express';
import crypto from 'crypto';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { z } from 'zod';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const DEVICE_ID = (process.env.ESP32_DEVICE_ID || 'ESP32-889').trim();
const ESP32_DEVICE_TOKEN = (process.env.ESP32_DEVICE_TOKEN || '').trim();
const ADMIN_API_KEY = (process.env.ADMIN_API_KEY || '').trim();
const BOOTSTRAP_ADMIN_EMAIL = 'ragunathmlx@gmail.com';
const HEARTBEAT_TIMEOUT_MS = 45000;

let firebaseWebApiKey = '';
let firebaseProjectId = '';
let firestoreDatabaseId = '';
try {
  const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
  if (fs.existsSync(cfgPath)) {
    const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as {
      apiKey?: string;
      projectId?: string;
      firestoreDatabaseId?: string;
    };
    firebaseWebApiKey = parsed.apiKey || '';
    firebaseProjectId = parsed.projectId || '';
    firestoreDatabaseId = parsed.firestoreDatabaseId || '';
  }
} catch {
  firebaseWebApiKey = '';
}

interface DeviceConfigState {
  deviceId: string;
  name: string;
  timezone: 'Asia/Kolkata';
  irActivePolarity: 'LOW' | 'HIGH';
  accessWindowMinutes: number;
  buzzerEnabled: boolean;
  ledEnabled: boolean;
  updatedAt: string;
}

interface ScheduleState {
  deviceId: string;
  morningHour: number;
  morningMinute: number;
  morningEnabled: boolean;
  afternoonHour: number;
  afternoonMinute: number;
  afternoonEnabled: boolean;
  nightHour: number;
  nightMinute: number;
  nightEnabled: boolean;
  reminderEnabled: boolean;
  accessWindowMinutes: number;
  scheduleVersion: number;
  acknowledgedVersion: number;
  syncStatus: 'SYNC_PENDING' | 'SYNC_SUCCESS' | 'SYNC_ERROR';
  lastAcknowledgedAt?: string;
  updatedAt: string;
}

interface TelemetryState {
  deviceId: string;
  online: boolean;
  rtcDate?: string;
  rtcTime?: string;
  wifiStatus: 'CONNECTED' | 'DISCONNECTED' | 'UNKNOWN';
  wifiRssi?: number;
  rfidStatus: 'READY' | 'ERROR' | 'UNKNOWN';
  lastScannedUid?: string;
  lastScanResult?: string;
  lastScanTime?: string;
  servoCommandStatus?: 'IDLE' | 'OPEN_CMD_SENT' | 'CLOSE_CMD_SENT';
  servoAngle?: number;
  boxStatus: 'OPEN' | 'CLOSED' | 'UNKNOWN';
  lastOpenTime?: string;
  lastCloseTime?: string;
  openMethod?: 'RFID' | 'MANUAL BUTTON' | 'NONE';
  irValue?: number;
  irState: 'DETECTED' | 'CLEAR' | 'UNKNOWN';
  buzzerStatus: 'ON' | 'OFF' | 'UNKNOWN';
  lastBuzzerOn?: string;
  lastBuzzerOff?: string;
  ledStatus: 'ON' | 'OFF' | 'UNKNOWN';
  lastLedOn?: string;
  lastLedOff?: string;
  lastPushButtonEvent?: string;
  lastSeen?: string;
  lastScheduleSyncVersion: number;
  uptimeSeconds?: number;
  updatedAt: string;
}

interface EventRecord {
  eventId: string;
  deviceId: string;
  eventDate: string;
  eventTime: string;
  eventType: string;
  component: string;
  result: string;
  source: 'RFID' | 'Push Button' | 'RTC' | 'Website' | 'ESP32';
  details?: string;
  cardUid?: string;
  scheduleVersion?: number;
  createdAt: string;
}

interface BackendState {
  deviceConfig: DeviceConfigState;
  schedule: ScheduleState;
  telemetry: TelemetryState;
  events: EventRecord[];
  lastHeartbeatMs: number | null;
}

const bootIso = new Date().toISOString();

// In-memory gateway cache for ESP32 HTTPS calls (never seeded with simulated telemetry!)
const state: BackendState = {
  deviceConfig: {
    deviceId: DEVICE_ID,
    name: 'MediTrack Unit 01',
    timezone: 'Asia/Kolkata',
    irActivePolarity: 'LOW',
    accessWindowMinutes: 10,
    buzzerEnabled: true,
    ledEnabled: true,
    updatedAt: bootIso,
  },
  schedule: {
    deviceId: DEVICE_ID,
    morningHour: 8,
    morningMinute: 0,
    morningEnabled: true,
    afternoonHour: 15,
    afternoonMinute: 30,
    afternoonEnabled: true,
    nightHour: 20,
    nightMinute: 0,
    nightEnabled: true,
    reminderEnabled: true,
    accessWindowMinutes: 10,
    scheduleVersion: 1,
    acknowledgedVersion: 0,
    syncStatus: 'SYNC_PENDING',
    updatedAt: bootIso,
  },
  telemetry: {
    deviceId: DEVICE_ID,
    online: false,
    rtcDate: '',
    rtcTime: '',
    wifiStatus: 'UNKNOWN',
    rfidStatus: 'UNKNOWN',
    servoCommandStatus: 'IDLE',
    servoAngle: undefined,
    boxStatus: 'UNKNOWN',
    openMethod: 'NONE',
    irValue: undefined,
    irState: 'UNKNOWN',
    buzzerStatus: 'UNKNOWN',
    ledStatus: 'UNKNOWN',
    lastSeen: '',
    lastScheduleSyncVersion: 0,
    updatedAt: bootIso,
  },
  events: [],
  lastHeartbeatMs: null,
};

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function getBearerToken(req: express.Request): string {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return '';
  return authHeader.slice(7).trim();
}

function getDeviceTokenFromRequest(req: express.Request): string {
  const bearer = getBearerToken(req);
  if (bearer) return bearer;
  const headerToken = req.headers['x-device-token'];
  return typeof headerToken === 'string' ? headerToken.trim() : '';
}

function requireDeviceAuth(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
) {
  if (!ESP32_DEVICE_TOKEN) {
    res.status(503).json({
      error: 'ESP32_DEVICE_TOKEN is not configured on the server. Set it in Settings -> Secrets to enable hardware requests.',
    });
    return;
  }
  const token = getDeviceTokenFromRequest(req);
  if (!token || !safeEqual(token, ESP32_DEVICE_TOKEN)) {
    res.status(401).json({ error: 'Unauthorized device token.' });
    return;
  }
  next();
}

async function verifyAdminToken(token: string): Promise<{ ok: boolean; email?: string; status?: number; error?: string }> {
  if (!token) {
    return { ok: false, status: 401, error: 'Missing Authorization Bearer token.' };
  }
  if (ADMIN_API_KEY && safeEqual(token, ADMIN_API_KEY)) {
    return { ok: true, email: 'admin-api-key' };
  }
  if (!firebaseWebApiKey) {
    return { ok: false, status: 503, error: 'Firebase web configuration missing.' };
  }
  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseWebApiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: token }),
      }
    );
    if (!resp.ok) {
      return { ok: false, status: 401, error: 'Invalid Firebase ID token.' };
    }
    const data = (await resp.json()) as {
      users?: Array<{ email?: string; emailVerified?: boolean }>;
    };
    const user = data.users?.[0];
    if (!user || !user.emailVerified || !user.email) {
      return { ok: false, status: 403, error: 'Verified administrator email required.' };
    }
    if (user.email !== BOOTSTRAP_ADMIN_EMAIL) {
      return { ok: false, status: 403, error: 'Account is not authorized as a MediTrack administrator.' };
    }
    return { ok: true, email: user.email };
  } catch {
    return { ok: false, status: 502, error: 'Failed to verify Firebase ID token.' };
  }
}

async function requireAdminAuth(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
) {
  const check = await verifyAdminToken(getBearerToken(req));
  if (!check.ok) {
    res.status(check.status || 401).json({ error: check.error || 'Unauthorized.' });
    return;
  }
  next();
}

async function requireAdminOrDeviceAuth(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
) {
  const deviceToken = getDeviceTokenFromRequest(req);
  if (ESP32_DEVICE_TOKEN && deviceToken && safeEqual(deviceToken, ESP32_DEVICE_TOKEN)) {
    next();
    return;
  }
  const check = await verifyAdminToken(getBearerToken(req));
  if (check.ok) {
    next();
    return;
  }
  res.status(401).json({ error: 'Valid administrator Firebase ID token or ESP32 device token required.' });
}

function isDeviceOnline(): boolean {
  if (!state.lastHeartbeatMs) return false;
  return Date.now() - state.lastHeartbeatMs <= HEARTBEAT_TIMEOUT_MS;
}

function formatKolkataNow(): { dateStr: string; timeStr: string } {
  const parts = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(new Date());
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '00';
  const hour = get('hour') === '24' ? '00' : get('hour');
  return {
    dateStr: `${get('year')}-${get('month')}-${get('day')}`,
    timeStr: `${hour}:${get('minute')}:${get('second')}`,
  };
}

function appendEvent(evt: Omit<EventRecord, 'eventId' | 'createdAt'>): EventRecord {
  const record: EventRecord = {
    ...evt,
    eventId: `evt_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    createdAt: new Date().toISOString(),
  };
  state.events.unshift(record);
  if (state.events.length > 200) {
    state.events = state.events.slice(0, 200);
  }
  return record;
}

// Strict Zod schemas
const scheduleUpdateSchema = z.object({
  deviceId: z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/).default(DEVICE_ID),
  morningHour: z.number().int().min(0).max(23),
  morningMinute: z.number().int().min(0).max(59),
  morningEnabled: z.boolean(),
  afternoonHour: z.number().int().min(0).max(23),
  afternoonMinute: z.number().int().min(0).max(59),
  afternoonEnabled: z.boolean(),
  nightHour: z.number().int().min(0).max(23),
  nightMinute: z.number().int().min(0).max(59),
  nightEnabled: z.boolean(),
  reminderEnabled: z.boolean(),
  accessWindowMinutes: z.number().int().min(1).max(60),
  scheduleVersion: z.number().int().min(1).max(1000000),
});

const deviceConfigUpdateSchema = z.object({
  deviceId: z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/).default(DEVICE_ID),
  name: z.string().min(1).max(100),
  irActivePolarity: z.enum(['LOW', 'HIGH']),
  accessWindowMinutes: z.number().int().min(1).max(60),
  buzzerEnabled: z.boolean(),
  ledEnabled: z.boolean(),
});

const syncAckSchema = z.object({
  deviceId: z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/).default(DEVICE_ID),
  scheduleVersion: z.number().int().min(1).max(1000000),
  rtcDate: z.string().max(32).optional(),
  rtcTime: z.string().max(32).optional(),
  success: z.boolean().default(true),
  errorMessage: z.string().max(200).optional(),
});

const telemetrySchema = z.object({
  deviceId: z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/).default(DEVICE_ID),
  rtcDate: z.string().max(32).optional(),
  rtcTime: z.string().max(32).optional(),
  wifiStatus: z.enum(['CONNECTED', 'DISCONNECTED', 'UNKNOWN']).default('CONNECTED'),
  wifiRssi: z.number().min(-130).max(0).optional(),
  rfidStatus: z.enum(['READY', 'ERROR', 'UNKNOWN']).default('UNKNOWN'),
  lastScannedUid: z.string().max(32).optional(),
  lastScanResult: z.string().max(64).optional(),
  lastScanTime: z.string().max(64).optional(),
  servoCommandStatus: z.enum(['IDLE', 'OPEN_CMD_SENT', 'CLOSE_CMD_SENT']).optional(),
  servoAngle: z.number().min(0).max(180).optional(),
  boxStatus: z.enum(['OPEN', 'CLOSED', 'UNKNOWN']).default('UNKNOWN'),
  lastOpenTime: z.string().max(64).optional(),
  lastCloseTime: z.string().max(64).optional(),
  openMethod: z.enum(['RFID', 'MANUAL BUTTON', 'NONE']).optional(),
  irValue: z.number().min(0).max(4095).optional(),
  irState: z.enum(['DETECTED', 'CLEAR', 'UNKNOWN']).default('UNKNOWN'),
  buzzerStatus: z.enum(['ON', 'OFF', 'UNKNOWN']).default('UNKNOWN'),
  lastBuzzerOn: z.string().max(64).optional(),
  lastBuzzerOff: z.string().max(64).optional(),
  ledStatus: z.enum(['ON', 'OFF', 'UNKNOWN']).default('UNKNOWN'),
  lastLedOn: z.string().max(64).optional(),
  lastLedOff: z.string().max(64).optional(),
  lastPushButtonEvent: z.string().max(64).optional(),
  lastScheduleSyncVersion: z.number().int().min(0).max(1000000).optional(),
  uptimeSeconds: z.number().int().min(0).max(1000000000).optional(),
});

const heartbeatSchema = z.object({
  deviceId: z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/).default(DEVICE_ID),
  rtcDate: z.string().max(32).optional(),
  rtcTime: z.string().max(32).optional(),
  wifiStatus: z.enum(['CONNECTED', 'DISCONNECTED', 'UNKNOWN']).default('CONNECTED'),
  wifiRssi: z.number().min(-130).max(0).optional(),
  lastScheduleSyncVersion: z.number().int().min(0).max(1000000).optional(),
  uptimeSeconds: z.number().int().min(0).max(1000000000).optional(),
});

const singleEventSchema = z.object({
  deviceId: z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/).default(DEVICE_ID),
  eventDate: z.string().min(1).max(24),
  eventTime: z.string().min(1).max(24),
  eventType: z.string().min(1).max(64),
  component: z.string().min(1).max(40),
  result: z.string().min(1).max(64),
  source: z.enum(['RFID', 'Push Button', 'RTC', 'Website', 'ESP32']),
  details: z.string().max(280).optional(),
  cardUid: z.string().max(32).optional(),
  scheduleVersion: z.number().int().min(0).max(1000000).optional(),
});

const eventsPayloadSchema = z.union([
  singleEventSchema,
  z.object({ events: z.array(singleEventSchema).min(1).max(20) }),
]);

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.use('/api', (_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  // Public health check (no secrets or private data)
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'MediTrack Firestore-Aligned ESP32 API',
      database: 'Cloud Firestore',
      projectId: firebaseProjectId || undefined,
      firestoreDatabaseId: firestoreDatabaseId || undefined,
      deviceId: DEVICE_ID,
      timezone: 'Asia/Kolkata',
      deviceTokenConfigured: Boolean(ESP32_DEVICE_TOKEN),
      adminApiKeyConfigured: Boolean(ADMIN_API_KEY),
      heartbeatTimeoutMs: HEARTBEAT_TIMEOUT_MS,
    });
  });

  // 1. GET /api/device/config — ESP32 retrieves latest device behavior + versioned schedule (never alters RTC)
  app.get('/api/device/config', requireDeviceAuth, (req, res) => {
    const nowIso = new Date().toISOString();
    state.lastHeartbeatMs = Date.now();
    state.telemetry.online = true;
    state.telemetry.lastSeen = nowIso;
    state.telemetry.updatedAt = nowIso;

    res.json({
      deviceId: state.schedule.deviceId,
      timezone: 'Asia/Kolkata',
      config: {
        name: state.deviceConfig.name,
        irActivePolarity: state.deviceConfig.irActivePolarity,
        accessWindowMinutes: state.deviceConfig.accessWindowMinutes,
        buzzerEnabled: state.deviceConfig.buzzerEnabled,
        ledEnabled: state.deviceConfig.ledEnabled,
        updatedAt: state.deviceConfig.updatedAt,
      },
      schedule: {
        morningHour: state.schedule.morningHour,
        morningMinute: state.schedule.morningMinute,
        morningEnabled: state.schedule.morningEnabled,
        afternoonHour: state.schedule.afternoonHour,
        afternoonMinute: state.schedule.afternoonMinute,
        afternoonEnabled: state.schedule.afternoonEnabled,
        nightHour: state.schedule.nightHour,
        nightMinute: state.schedule.nightMinute,
        nightEnabled: state.schedule.nightEnabled,
        reminderEnabled: state.schedule.reminderEnabled,
        accessWindowMinutes: state.schedule.accessWindowMinutes,
        scheduleVersion: state.schedule.scheduleVersion,
        updatedAt: state.schedule.updatedAt,
      },
      // Convenience flat fields for compact Arduino JSON parsing
      morningHour: state.schedule.morningHour,
      morningMinute: state.schedule.morningMinute,
      morningEnabled: state.schedule.morningEnabled,
      afternoonHour: state.schedule.afternoonHour,
      afternoonMinute: state.schedule.afternoonMinute,
      afternoonEnabled: state.schedule.afternoonEnabled,
      nightHour: state.schedule.nightHour,
      nightMinute: state.schedule.nightMinute,
      nightEnabled: state.schedule.nightEnabled,
      reminderEnabled: state.schedule.reminderEnabled,
      accessWindowMinutes: state.schedule.accessWindowMinutes,
      scheduleVersion: state.schedule.scheduleVersion,
      irActivePolarity: state.deviceConfig.irActivePolarity,
      buzzerEnabled: state.deviceConfig.buzzerEnabled,
      ledEnabled: state.deviceConfig.ledEnabled,
      serverTime: nowIso,
      rtcClockUntouched: true,
      clientRtcQuery: typeof req.query.rtcTime === 'string' ? req.query.rtcTime.slice(0, 32) : undefined,
    });
  });

  // 2. POST /api/device/telemetry — ESP32 periodic heartbeat & actual hardware readings
  app.post('/api/device/telemetry', requireDeviceAuth, (req, res) => {
    const parsed = telemetrySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid telemetry payload.', details: parsed.error.flatten() });
      return;
    }

    const nowIso = new Date().toISOString();
    state.lastHeartbeatMs = Date.now();
    state.telemetry = {
      ...state.telemetry,
      ...parsed.data,
      online: true,
      lastSeen: nowIso,
      lastScheduleSyncVersion:
        parsed.data.lastScheduleSyncVersion ?? state.telemetry.lastScheduleSyncVersion,
      updatedAt: nowIso,
    };

    res.json({
      ok: true,
      online: true,
      serverTime: nowIso,
      latestScheduleVersion: state.schedule.scheduleVersion,
      needsSync: state.schedule.acknowledgedVersion < state.schedule.scheduleVersion,
    });
  });

  // 2b. POST /api/device/heartbeat — Lightweight ESP32 keepalive for online/offline detection
  app.post('/api/device/heartbeat', requireDeviceAuth, (req, res) => {
    const parsed = heartbeatSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid heartbeat payload.', details: parsed.error.flatten() });
      return;
    }

    if (parsed.data.deviceId !== DEVICE_ID) {
      res.status(403).json({
        error: 'Device ID mismatch.',
        expectedDeviceId: DEVICE_ID,
      });
      return;
    }

    const nowIso = new Date().toISOString();
    state.lastHeartbeatMs = Date.now();
    state.telemetry = {
      ...state.telemetry,
      deviceId: DEVICE_ID,
      online: true,
      wifiStatus: parsed.data.wifiStatus,
      ...(parsed.data.rtcDate ? { rtcDate: parsed.data.rtcDate } : {}),
      ...(parsed.data.rtcTime ? { rtcTime: parsed.data.rtcTime } : {}),
      ...(typeof parsed.data.wifiRssi === 'number' ? { wifiRssi: parsed.data.wifiRssi } : {}),
      ...(typeof parsed.data.lastScheduleSyncVersion === 'number'
        ? { lastScheduleSyncVersion: parsed.data.lastScheduleSyncVersion }
        : {}),
      ...(typeof parsed.data.uptimeSeconds === 'number'
        ? { uptimeSeconds: parsed.data.uptimeSeconds }
        : {}),
      lastSeen: nowIso,
      updatedAt: nowIso,
    };

    res.json({
      ok: true,
      online: true,
      deviceId: DEVICE_ID,
      serverTime: nowIso,
      heartbeatTimeoutMs: HEARTBEAT_TIMEOUT_MS,
      latestScheduleVersion: state.schedule.scheduleVersion,
      needsSync: state.schedule.acknowledgedVersion < state.schedule.scheduleVersion,
    });
  });

  // 3. POST /api/device/events — ESP32 logs one or batch of hardware events
  app.post('/api/device/events', requireDeviceAuth, (req, res) => {
    const parsed = eventsPayloadSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid events payload.', details: parsed.error.flatten() });
      return;
    }

    const nowIso = new Date().toISOString();
    state.lastHeartbeatMs = Date.now();
    state.telemetry.online = true;
    state.telemetry.lastSeen = nowIso;

    const list = 'events' in parsed.data ? parsed.data.events : [parsed.data];
    const createdIds: string[] = [];
    for (const item of list) {
      const evt = appendEvent(item);
      createdIds.push(evt.eventId);
    }

    res.status(201).json({
      ok: true,
      count: createdIds.length,
      eventIds: createdIds,
    });
  });

  // 4. POST /api/device/sync-ack — ONLY transition that sets SYNC_SUCCESS
  app.post('/api/device/sync-ack', requireDeviceAuth, (req, res) => {
    const parsed = syncAckSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid sync-ack payload.', details: parsed.error.flatten() });
      return;
    }

    const { deviceId, scheduleVersion, rtcDate, rtcTime, success, errorMessage } = parsed.data;
    const nowIso = new Date().toISOString();
    const { dateStr, timeStr } = formatKolkataNow();

    state.lastHeartbeatMs = Date.now();
    state.telemetry.online = true;
    state.telemetry.lastSeen = nowIso;
    if (rtcDate) state.telemetry.rtcDate = rtcDate;
    if (rtcTime) state.telemetry.rtcTime = rtcTime;
    state.telemetry.lastScheduleSyncVersion = scheduleVersion;
    state.telemetry.updatedAt = nowIso;

    if (success && scheduleVersion === state.schedule.scheduleVersion) {
      state.schedule.acknowledgedVersion = scheduleVersion;
      state.schedule.syncStatus = 'SYNC_SUCCESS';
      state.schedule.lastAcknowledgedAt = nowIso;
    } else if (!success) {
      state.schedule.syncStatus = 'SYNC_ERROR';
    } else if (scheduleVersion < state.schedule.scheduleVersion) {
      state.schedule.acknowledgedVersion = scheduleVersion;
      state.schedule.syncStatus = 'SYNC_PENDING';
    }

    const evt = appendEvent({
      deviceId,
      eventDate: rtcDate || dateStr,
      eventTime: rtcTime || timeStr,
      eventType: success ? 'Schedule Synchronized' : 'Schedule Sync Failed',
      component: 'ESP32',
      result: success ? `ACK v${scheduleVersion}` : `Error v${scheduleVersion}`,
      source: 'ESP32',
      details: success
        ? `ESP32 validated and persisted schedule v${scheduleVersion} in NVS without altering DS3231 RTC.`
        : (errorMessage || `ESP32 rejected schedule v${scheduleVersion}.`),
      scheduleVersion,
    });

    res.json({
      ok: true,
      acknowledgedVersion: state.schedule.acknowledgedVersion,
      scheduleVersion: state.schedule.scheduleVersion,
      syncStatus: state.schedule.syncStatus,
      eventId: evt.eventId,
    });
  });

  // 5. GET /api/device/status — Real online/offline detection & actual component telemetry
  app.get('/api/device/status', requireAdminOrDeviceAuth, (_req, res) => {
    const online = isDeviceOnline();
    res.json({
      deviceId: DEVICE_ID,
      online,
      connectionState: online ? 'ONLINE' : state.lastHeartbeatMs ? 'STALE / OFFLINE' : 'NO RECENT DATA',
      heartbeatAgeMs: state.lastHeartbeatMs ? Date.now() - state.lastHeartbeatMs : null,
      heartbeatTimeoutMs: HEARTBEAT_TIMEOUT_MS,
      deviceTokenConfigured: Boolean(ESP32_DEVICE_TOKEN),
      adminApiKeyConfigured: Boolean(ADMIN_API_KEY),
      schedule: state.schedule,
      telemetry: {
        ...state.telemetry,
        online,
      },
      deviceConfig: state.deviceConfig,
      recentEvents: state.events.slice(0, 80),
    });
  });

  // Admin: Queue updated schedule to ESP32 API (never marks SYNC_SUCCESS prematurely)
  app.post('/api/bridge/schedule', requireAdminAuth, (req, res) => {
    const parsed = scheduleUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid schedule payload.', details: parsed.error.flatten() });
      return;
    }

    const payload = parsed.data;
    const nowIso = new Date().toISOString();
    const { dateStr, timeStr } = formatKolkataNow();

    state.schedule = {
      ...payload,
      acknowledgedVersion: Math.min(state.schedule.acknowledgedVersion, payload.scheduleVersion - 1),
      syncStatus: 'SYNC_PENDING',
      updatedAt: nowIso,
    };

    appendEvent({
      deviceId: payload.deviceId,
      eventDate: dateStr,
      eventTime: timeStr,
      eventType: 'Schedule Updated',
      component: 'Scheduler',
      result: `Queued v${payload.scheduleVersion} (SYNC_PENDING)`,
      source: 'Website',
      details: `Morning ${String(payload.morningHour).padStart(2, '0')}:${String(payload.morningMinute).padStart(2, '0')}, Afternoon ${String(payload.afternoonHour).padStart(2, '0')}:${String(payload.afternoonMinute).padStart(2, '0')}, Night ${String(payload.nightHour).padStart(2, '0')}:${String(payload.nightMinute).padStart(2, '0')}. DS3231 RTC untouched.`,
      scheduleVersion: payload.scheduleVersion,
    });

    res.json({
      ok: true,
      schedule: state.schedule,
      deviceOnline: isDeviceOnline(),
      message: isDeviceOnline()
        ? 'Schedule queued for ESP32. Waiting for POST /api/device/sync-ack.'
        : 'Device is offline. Saved as SYNC_PENDING and ready on reconnect.',
    });
  });

  // Admin: Sync device behavior settings (IR polarity, access window, buzzer/LED toggles)
  app.post('/api/bridge/config', requireAdminAuth, (req, res) => {
    const parsed = deviceConfigUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid device config payload.', details: parsed.error.flatten() });
      return;
    }

    state.deviceConfig = {
      ...parsed.data,
      timezone: 'Asia/Kolkata',
      updatedAt: new Date().toISOString(),
    };

    res.json({ ok: true, config: state.deviceConfig });
  });

  // Admin: Hydrate backend cache from Firestore after server restart (does not overwrite a newer in-memory schedule or emit fake events)
  const hydrateSchema = z.object({
    schedule: scheduleUpdateSchema.extend({
      acknowledgedVersion: z.number().int().min(0).max(1000000).optional(),
      syncStatus: z.enum(['SYNC_PENDING', 'SYNC_SUCCESS', 'SYNC_ERROR']).optional(),
      lastAcknowledgedAt: z.string().max(64).optional(),
    }).optional(),
    config: deviceConfigUpdateSchema.optional(),
  });

  app.post('/api/bridge/hydrate', requireAdminAuth, (req, res) => {
    const parsed = hydrateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid hydrate payload.', details: parsed.error.flatten() });
      return;
    }

    let hydratedSchedule = false;
    if (parsed.data.schedule && parsed.data.schedule.scheduleVersion > state.schedule.scheduleVersion) {
      const s = parsed.data.schedule;
      state.schedule = {
        deviceId: s.deviceId,
        morningHour: s.morningHour,
        morningMinute: s.morningMinute,
        morningEnabled: s.morningEnabled,
        afternoonHour: s.afternoonHour,
        afternoonMinute: s.afternoonMinute,
        afternoonEnabled: s.afternoonEnabled,
        nightHour: s.nightHour,
        nightMinute: s.nightMinute,
        nightEnabled: s.nightEnabled,
        reminderEnabled: s.reminderEnabled,
        accessWindowMinutes: s.accessWindowMinutes,
        scheduleVersion: s.scheduleVersion,
        acknowledgedVersion: s.acknowledgedVersion ?? 0,
        syncStatus: s.syncStatus ?? 'SYNC_PENDING',
        lastAcknowledgedAt: s.lastAcknowledgedAt,
        updatedAt: new Date().toISOString(),
      };
      hydratedSchedule = true;
    }

    if (parsed.data.config) {
      state.deviceConfig = {
        ...parsed.data.config,
        timezone: 'Asia/Kolkata',
        updatedAt: new Date().toISOString(),
      };
    }

    res.json({
      ok: true,
      hydratedSchedule,
      scheduleVersion: state.schedule.scheduleVersion,
    });
  });

  // Admin: Consolidated bridge summary (alias matching dashboard expectations)
  app.get('/api/bridge/summary', requireAdminAuth, (_req, res) => {
    const online = isDeviceOnline();
    res.json({
      configured: Boolean(ESP32_DEVICE_TOKEN),
      deviceTokenConfigured: Boolean(ESP32_DEVICE_TOKEN),
      firestoreProjectId: firebaseProjectId,
      lastHeartbeatMs: state.lastHeartbeatMs,
      deviceOnline: online,
      schedule: state.schedule,
      status: {
        ...state.telemetry,
        online,
      },
      deviceConfig: state.deviceConfig,
      recentEvents: state.events.slice(0, 80),
    });
  });

  // Mount Vite middleware in dev or serve built assets in production
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MediTrack API & web server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start MediTrack server:', err);
  process.exit(1);
});
