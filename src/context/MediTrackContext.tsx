import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import {
  AppMode,
  BOOTSTRAP_ADMIN_EMAIL,
  BridgeSummary,
  DEFAULT_DEVICE_CONFIG,
  DEFAULT_RFID_CARDS,
  DEFAULT_SCHEDULE,
  DEVICE_ID,
  DeviceConfig,
  DeviceEvent,
  DeviceStatus,
  EMPTY_LIVE_STATUS,
  ReminderSchedule,
  ReminderSlot,
  RfidCard,
} from '../types/meditrack';
import {
  computeReminderState,
  formatTime12,
  getKolkataNowParts,
  isTelemetryFresh,
} from '../lib/timeUtils';

export interface ToastMessage {
  id: string;
  tone: 'success' | 'warning' | 'error' | 'info';
  text: string;
}

interface MediTrackContextValue {
  // Auth
  authReady: boolean;
  user: User | null;
  isAdmin: boolean;
  authError: string | null;
  signInAdmin: () => Promise<void>;
  signOutAdmin: () => Promise<void>;

  // Device identity (synced dynamically from backend /api/health ESP32_DEVICE_ID)
  deviceId: string;

  // Mode
  mode: AppMode;
  setMode: (mode: AppMode) => void;

  // Active view data (never substitutes demo data in live mode)
  schedule: ReminderSchedule;
  deviceConfig: DeviceConfig;
  deviceStatus: DeviceStatus;
  rfidCards: RfidCard[];
  events: DeviceEvent[];
  bridgeSummary: BridgeSummary | null;
  dataLoading: boolean;
  syncActionPending: boolean;
  isDeviceEffectivelyOnline: boolean;

  // Demo controls (active only in demo mode)
  demoOnline: boolean;
  setDemoOnline: (online: boolean) => void;
  demoTriggerReminder: (slot: ReminderSlot) => void;
  demoScanRfid: (uid: string) => { accepted: boolean; reason: string };
  demoPressManualButton: () => void;
  demoTriggerIrPickup: () => void;
  demoResetSimulation: () => void;

  // Mutations (live mode persists to Firestore + ESP32 bridge; demo mode updates simulation)
  saveSchedule: (next: {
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
  }) => Promise<boolean>;
  resetScheduleToDefault: () => Promise<boolean>;
  updateDeviceConfig: (next: Partial<Pick<DeviceConfig, 'name' | 'irActivePolarity' | 'accessWindowMinutes' | 'buzzerEnabled' | 'ledEnabled'>>) => Promise<boolean>;
  upsertRfidCard: (card: Pick<RfidCard, 'cardId' | 'uid' | 'label' | 'slot' | 'enabled'>) => Promise<boolean>;
  deleteRfidCard: (cardId: string) => Promise<boolean>;
  sendServoCommand: (cmd: 'OPEN_CMD_SENT' | 'CLOSE_CMD_SENT') => Promise<void>;
  refreshBridge: () => Promise<void>;

  // Toast
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  notify: (tone: ToastMessage['tone'], text: string) => void;
}

const MediTrackContext = createContext<MediTrackContextValue | null>(null);

function makeEventId(): string {
  return `evt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function toIsoString(val: unknown): string | undefined {
  if (typeof val === 'string') return val;
  if (val && typeof val === 'object' && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return undefined;
}

function makeInitialDemoEvents(): DeviceEvent[] {
  const now = getKolkataNowParts();
  return [
    {
      eventId: 'demo_evt_1',
      deviceId: DEVICE_ID,
      eventDate: now.dateStr,
      eventTime: '08:00:02',
      eventType: 'Reminder Started',
      component: 'RTC / Scheduler',
      result: 'Morning Active',
      source: 'RTC',
      details: 'Morning dose reminder window opened for 10 minutes (Asia/Kolkata).',
      scheduleVersion: 1,
    },
    {
      eventId: 'demo_evt_2',
      deviceId: DEVICE_ID,
      eventDate: now.dateStr,
      eventTime: '08:00:02',
      eventType: 'Buzzer ON',
      component: 'Buzzer (GPIO 33)',
      result: 'ON',
      source: 'RTC',
      details: 'Audible reminder signal activated.',
    },
    {
      eventId: 'demo_evt_3',
      deviceId: DEVICE_ID,
      eventDate: now.dateStr,
      eventTime: '08:00:02',
      eventType: 'LED ON',
      component: 'Status LED (GPIO 26)',
      result: 'ON',
      source: 'RTC',
      details: 'Visual reminder indicator illuminated.',
    },
    {
      eventId: 'demo_evt_4',
      deviceId: DEVICE_ID,
      eventDate: now.dateStr,
      eventTime: '08:02:14',
      eventType: 'Correct RFID Card Detected',
      component: 'MFRC522 RFID',
      result: 'Accepted',
      source: 'RFID',
      cardUid: '50 19 06 53',
      details: 'Morning Card matched active Morning reminder window.',
    },
    {
      eventId: 'demo_evt_5',
      deviceId: DEVICE_ID,
      eventDate: now.dateStr,
      eventTime: '08:02:15',
      eventType: 'Box Opened',
      component: 'Servo (GPIO 13)',
      result: 'OPEN (90°)',
      source: 'RFID',
      details: 'Sliding compartment reached confirmed 90° open position.',
    },
    {
      eventId: 'demo_evt_6',
      deviceId: DEVICE_ID,
      eventDate: now.dateStr,
      eventTime: '08:02:38',
      eventType: 'IR Pickup Detected',
      component: 'IR Sensor (GPIO 32)',
      result: 'DETECTED',
      source: 'ESP32',
      details: 'Compartment pickup activity detected (digital LOW). Initiating close sequence.',
    },
    {
      eventId: 'demo_evt_7',
      deviceId: DEVICE_ID,
      eventDate: now.dateStr,
      eventTime: '08:02:40',
      eventType: 'Box Closed',
      component: 'Servo (GPIO 13)',
      result: 'CLOSED (0°)',
      source: 'ESP32',
      details: 'Box returned to 0° closed state. Buzzer and LED switched OFF.',
    },
    {
      eventId: 'demo_evt_8',
      deviceId: DEVICE_ID,
      eventDate: now.dateStr,
      eventTime: '08:02:40',
      eventType: 'Schedule Synchronized',
      component: 'ESP32',
      result: 'ACK v1',
      source: 'ESP32',
      details: 'Initial demo schedule acknowledged without modifying DS3231 RTC.',
      scheduleVersion: 1,
    },
  ];
}

function makeInitialDemoStatus(): DeviceStatus {
  const now = getKolkataNowParts();
  return {
    deviceId: DEVICE_ID,
    online: true,
    rtcDate: now.dateStr,
    rtcTime: now.timeStr,
    wifiStatus: 'CONNECTED',
    wifiRssi: -58,
    rfidStatus: 'READY',
    lastScannedUid: '50 19 06 53',
    lastScanResult: 'Accepted (Morning)',
    lastScanTime: `${now.dateStr} 08:02:14 IST`,
    servoCommandStatus: 'IDLE',
    servoAngle: 0,
    boxStatus: 'CLOSED',
    lastOpenTime: `${now.dateStr} 08:02:15 IST`,
    lastCloseTime: `${now.dateStr} 08:02:40 IST`,
    openMethod: 'RFID',
    irValue: 1,
    irState: 'CLEAR',
    buzzerStatus: 'OFF',
    lastBuzzerOn: `${now.dateStr} 08:00:02 IST`,
    lastBuzzerOff: `${now.dateStr} 08:02:40 IST`,
    ledStatus: 'OFF',
    lastLedOn: `${now.dateStr} 08:00:02 IST`,
    lastLedOff: `${now.dateStr} 08:02:40 IST`,
    lastPushButtonEvent: 'No manual override today',
    lastSeen: new Date().toISOString(),
    lastScheduleSyncVersion: 1,
  };
}

function makeInitialDemoCards(): RfidCard[] {
  const now = new Date().toISOString();
  return DEFAULT_RFID_CARDS.map((card) => ({
    ...card,
    lastScannedTime: card.slot === 'morning' ? '08:02:14 IST' : '',
    lastScanResult: card.slot === 'morning' ? 'Accepted' : 'Not scanned yet',
    updatedAt: now,
    updatedByUid: 'demo-admin',
  }));
}

export const MediTrackProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [deviceId, setDeviceId] = useState<string>(DEVICE_ID);
  const [mode, setMode] = useState<AppMode>('demo');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [syncActionPending, setSyncActionPending] = useState(false);

  // Demo state
  const [demoOnline, setDemoOnlineState] = useState(true);
  const [demoSchedule, setDemoSchedule] = useState<ReminderSchedule>({
    ...DEFAULT_SCHEDULE,
    acknowledgedVersion: 1,
    syncStatus: 'SYNC_SUCCESS',
    lastAcknowledgedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });
  const [demoConfig, setDemoConfig] = useState<DeviceConfig>({
    ...DEFAULT_DEVICE_CONFIG,
    updatedAt: new Date().toISOString(),
  });
  const [demoStatus, setDemoStatus] = useState<DeviceStatus>(() => makeInitialDemoStatus());
  const [demoCards, setDemoCards] = useState<RfidCard[]>(() => makeInitialDemoCards());
  const [demoEvents, setDemoEvents] = useState<DeviceEvent[]>(() => makeInitialDemoEvents());
  const demoActiveSlotRef = useRef<ReminderSlot | null>(null);
  const demoAckTimerRef = useRef<number | null>(null);

  // Live Firestore + Express Bridge state
  const [liveSchedule, setLiveSchedule] = useState<ReminderSchedule>({ ...DEFAULT_SCHEDULE });
  const [liveConfig, setLiveConfig] = useState<DeviceConfig>({ ...DEFAULT_DEVICE_CONFIG });
  const [liveStatus, setLiveStatus] = useState<DeviceStatus>({ ...EMPTY_LIVE_STATUS });
  const [liveCards, setLiveCards] = useState<RfidCard[]>([]);
  const [liveEvents, setLiveEvents] = useState<DeviceEvent[]>([]);
  const [liveLoading, setLiveLoading] = useState(false);
  const [bridgeSummary, setBridgeSummary] = useState<BridgeSummary | null>(null);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback((tone: ToastMessage['tone'], text: string) => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, tone, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const pushDemoEvent = useCallback((evt: Omit<DeviceEvent, 'eventId' | 'deviceId' | 'eventDate' | 'eventTime' | 'createdAt'>) => {
    const now = getKolkataNowParts();
    const record: DeviceEvent = {
      eventId: makeEventId(),
      deviceId: DEVICE_ID,
      eventDate: now.dateStr,
      eventTime: now.timeStr,
      createdAt: new Date().toISOString(),
      ...evt,
    };
    setDemoEvents((prev) => [record, ...prev].slice(0, 120));
  }, []);

  // Keep demo RTC ticking smoothly (separate from schedule changes!)
  useEffect(() => {
    if (mode !== 'demo') return;
    const timer = window.setInterval(() => {
      const now = getKolkataNowParts();
      setDemoStatus((prev) => ({
        ...prev,
        rtcDate: now.dateStr,
        rtcTime: now.timeStr,
        online: demoOnline,
        wifiStatus: demoOnline ? 'CONNECTED' : 'DISCONNECTED',
        lastSeen: demoOnline ? new Date().toISOString() : prev.lastSeen,
      }));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [mode, demoOnline]);

  // Discover configured ESP32_DEVICE_ID from public /api/health (never exposes secrets)
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const resp = await fetch('/api/health');
        if (!resp.ok) return;
        const data = (await resp.json()) as { deviceId?: string };
        if (
          !cancelled &&
          typeof data.deviceId === 'string' &&
          /^[a-zA-Z0-9_-]{1,64}$/.test(data.deviceId)
        ) {
          setDeviceId(data.deviceId);
        }
      } catch {
        // Fallback to default DEVICE_ID
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Monitor Firebase Auth state & ensure bootstrap admin record exists
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthError(null);

      if (!nextUser) {
        setIsAdmin(false);
        setAuthReady(true);
        return;
      }

      if (!nextUser.emailVerified) {
        setIsAdmin(false);
        setAuthError('Please verify your Google email address before accessing administrator features.');
        setAuthReady(true);
        return;
      }

      try {
        const adminRef = doc(db, 'admins', nextUser.uid);
        const adminSnap = await getDoc(adminRef);
        if (adminSnap.exists()) {
          setIsAdmin(true);
        } else if (nextUser.email === BOOTSTRAP_ADMIN_EMAIL) {
          await setDoc(adminRef, {
            uid: nextUser.uid,
            email: nextUser.email,
            displayName: nextUser.displayName || 'MediTrack Administrator',
            role: 'admin',
            createdAt: serverTimestamp(),
          });
          setIsAdmin(true);
        } else {
          setIsAdmin(false);
        }
      } catch (err) {
        console.error('Admin verification error:', err);
        setIsAdmin(nextUser.email === BOOTSTRAP_ADMIN_EMAIL);
      } finally {
        setAuthReady(true);
      }
    });

    return () => unsub();
  }, []);

  // Poll Express ESP32 Bridge summary when in live mode and signed in as admin
  const refreshBridge = useCallback(async () => {
    if (!auth.currentUser || !isAdmin) return;
    try {
      const idToken = await auth.currentUser.getIdToken();
      const resp = await fetch('/api/bridge/summary', {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (!resp.ok) return;
      const summary = (await resp.json()) as BridgeSummary;
      setBridgeSummary(summary);
    } catch {
      // Bridge may be unavailable in static-only preview
    }
  }, [isAdmin]);

  // Attach Firestore real-time listeners when authenticated as admin & in live mode
  useEffect(() => {
    if (!authReady || !user || !isAdmin || mode !== 'live') {
      setLiveLoading(false);
      return;
    }

    setLiveLoading(true);
    const unsubs: Array<() => void> = [];

    // 1. Schedule listener
    unsubs.push(
      onSnapshot(
        doc(db, 'schedules', deviceId),
        (snap) => {
          if (snap.exists()) {
            const d = snap.data() as Record<string, unknown>;
            setLiveSchedule({
              ...(d as unknown as ReminderSchedule),
              updatedAt: toIsoString(d.updatedAt),
            });
          } else {
            setLiveSchedule({ ...DEFAULT_SCHEDULE, deviceId });
          }
          setLiveLoading(false);
        },
        (error) => {
          setLiveLoading(false);
          handleFirestoreError(error, OperationType.GET, `schedules/${deviceId}`);
        }
      )
    );

    // 2. Device config listener
    unsubs.push(
      onSnapshot(
        doc(db, 'devices', deviceId),
        (snap) => {
          if (snap.exists()) {
            const d = snap.data() as Record<string, unknown>;
            setLiveConfig({
              ...(d as unknown as DeviceConfig),
              updatedAt: toIsoString(d.updatedAt),
            });
          } else {
            setLiveConfig({ ...DEFAULT_DEVICE_CONFIG, deviceId });
          }
        },
        (error) => handleFirestoreError(error, OperationType.GET, `devices/${deviceId}`)
      )
    );

    // 3. Device telemetry listener (exact collection: telemetry)
    unsubs.push(
      onSnapshot(
        doc(db, 'telemetry', deviceId),
        (snap) => {
          if (snap.exists()) {
            const d = snap.data() as Record<string, unknown>;
            setLiveStatus({
              ...(d as unknown as DeviceStatus),
              updatedAt: toIsoString(d.updatedAt),
            });
          } else {
            setLiveStatus({ ...EMPTY_LIVE_STATUS, deviceId });
          }
        },
        (error) => handleFirestoreError(error, OperationType.GET, `telemetry/${deviceId}`)
      )
    );

    // 4. RFID cards listener (exact collection: rfid_cards — admin-only)
    const cardsQuery = query(
      collection(db, 'rfid_cards'),
      where('deviceId', '==', deviceId),
      limit(25)
    );
    unsubs.push(
      onSnapshot(
        cardsQuery,
        (snap) => {
          const rows: RfidCard[] = snap.docs.map((docSnap) => {
            const d = docSnap.data() as Record<string, unknown>;
            return {
              ...(d as unknown as RfidCard),
              updatedAt: toIsoString(d.updatedAt),
            };
          });
          setLiveCards(rows);
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'rfid_cards')
      )
    );

    // 5. Event logs listener (exact collection: events)
    const eventsQuery = query(
      collection(db, 'events'),
      where('deviceId', '==', deviceId),
      orderBy('createdAt', 'desc'),
      limit(60)
    );
    unsubs.push(
      onSnapshot(
        eventsQuery,
        (snap) => {
          const rows: DeviceEvent[] = snap.docs.map((docSnap) => {
            const d = docSnap.data() as Record<string, unknown>;
            return {
              ...(d as unknown as DeviceEvent),
              createdAt: toIsoString(d.createdAt),
            };
          });
          setLiveEvents(rows);
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'events')
      )
    );

    // Also poll Express backend /api/bridge/summary for fresh ESP32 HTTPS heartbeats
    void refreshBridge();
    const bridgeTimer = window.setInterval(() => {
      void refreshBridge();
    }, 10000);

    return () => {
      unsubs.forEach((fn) => fn());
      window.clearInterval(bridgeTimer);
    };
  }, [authReady, user, isAdmin, mode, deviceId, refreshBridge]);

  // Helper to log an event to Firestore (exact collection: events)
  const writeLiveEvent = useCallback(
    async (evt: Omit<DeviceEvent, 'eventId' | 'deviceId' | 'eventDate' | 'eventTime' | 'createdAt'>) => {
      if (!user || !isAdmin) return;
      const now = getKolkataNowParts();
      const eventId = makeEventId();
      const path = `events/${eventId}`;
      try {
        await setDoc(doc(db, 'events', eventId), {
          eventId,
          deviceId,
          eventDate: now.dateStr,
          eventTime: now.timeStr,
          eventType: evt.eventType,
          component: evt.component,
          result: evt.result,
          source: evt.source,
          ...(evt.details ? { details: evt.details.slice(0, 280) } : {}),
          ...(evt.cardUid ? { cardUid: evt.cardUid.slice(0, 32) } : {}),
          ...(typeof evt.scheduleVersion === 'number' ? { scheduleVersion: evt.scheduleVersion } : {}),
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [user, isAdmin, deviceId]
  );

  // Mirror verified live ESP32 bridge acknowledgements, telemetry snapshots, and hardware events into Firestore
  const lastPersistedTelemetrySeenRef = useRef<string>('');
  const persistedEventIdsRef = useRef<Set<string>>(new Set());
  const hydratedVersionRef = useRef<number>(0);

  useEffect(() => {
    if (mode !== 'live' || !isAdmin || !user || !bridgeSummary) return;

    // 0. If Firestore has a newer saved schedule than the backend (e.g. after server restart), hydrate it cleanly
    if (
      bridgeSummary.schedule &&
      liveSchedule.scheduleVersion > bridgeSummary.schedule.scheduleVersion &&
      hydratedVersionRef.current !== liveSchedule.scheduleVersion
    ) {
      hydratedVersionRef.current = liveSchedule.scheduleVersion;
      void (async () => {
        try {
          const idToken = await user.getIdToken();
          await fetch('/api/bridge/hydrate', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${idToken}`,
            },
            body: JSON.stringify({
              schedule: {
                deviceId,
                morningHour: liveSchedule.morningHour,
                morningMinute: liveSchedule.morningMinute,
                morningEnabled: liveSchedule.morningEnabled,
                afternoonHour: liveSchedule.afternoonHour,
                afternoonMinute: liveSchedule.afternoonMinute,
                afternoonEnabled: liveSchedule.afternoonEnabled,
                nightHour: liveSchedule.nightHour,
                nightMinute: liveSchedule.nightMinute,
                nightEnabled: liveSchedule.nightEnabled,
                reminderEnabled: liveSchedule.reminderEnabled,
                accessWindowMinutes: liveSchedule.accessWindowMinutes,
                scheduleVersion: liveSchedule.scheduleVersion,
                acknowledgedVersion: liveSchedule.acknowledgedVersion,
                syncStatus: liveSchedule.syncStatus,
                lastAcknowledgedAt: liveSchedule.lastAcknowledgedAt,
              },
              config: {
                deviceId,
                name: liveConfig.name,
                irActivePolarity: liveConfig.irActivePolarity,
                accessWindowMinutes: liveConfig.accessWindowMinutes,
                buzzerEnabled: liveConfig.buzzerEnabled,
                ledEnabled: liveConfig.ledEnabled,
              },
            }),
          });
        } catch {
          // Will retry on next bridge refresh
        }
      })();
    }

    // 1. Persist verified schedule acknowledgement
    const bs = bridgeSummary.schedule;
    if (
      bs &&
      bs.scheduleVersion === liveSchedule.scheduleVersion &&
      bs.acknowledgedVersion > liveSchedule.acknowledgedVersion &&
      bs.syncStatus === 'SYNC_SUCCESS'
    ) {
      void (async () => {
        try {
          await updateDoc(doc(db, 'schedules', deviceId), {
            acknowledgedVersion: bs.acknowledgedVersion,
            syncStatus: 'SYNC_SUCCESS',
            lastAcknowledgedAt: bs.lastAcknowledgedAt || new Date().toISOString(),
            updatedAt: serverTimestamp(),
            updatedByUid: user.uid,
          });
          notify('success', `ESP32 acknowledged schedule v${bs.acknowledgedVersion} (SYNC SUCCESS).`);
        } catch (err) {
          console.error('Failed to persist ESP32 acknowledgement:', err);
        }
      })();
    }

    // 2. Persist real telemetry snapshot when a fresh heartbeat arrives from ESP32
    const st = bridgeSummary.status;
    if (st && st.lastSeen && st.lastSeen !== lastPersistedTelemetrySeenRef.current && isTelemetryFresh(st.lastSeen)) {
      lastPersistedTelemetrySeenRef.current = st.lastSeen;
      void (async () => {
        try {
          const telPayload: Record<string, unknown> = {
            deviceId,
            online: true,
            wifiStatus: st.wifiStatus,
            rfidStatus: st.rfidStatus,
            boxStatus: st.boxStatus,
            irState: st.irState,
            buzzerStatus: st.buzzerStatus,
            ledStatus: st.ledStatus,
            lastSeen: st.lastSeen,
            lastScheduleSyncVersion: st.lastScheduleSyncVersion || 0,
            updatedAt: serverTimestamp(),
          };
          if (st.rtcDate) telPayload.rtcDate = st.rtcDate;
          if (st.rtcTime) telPayload.rtcTime = st.rtcTime;
          if (typeof st.wifiRssi === 'number') telPayload.wifiRssi = st.wifiRssi;
          if (st.lastScannedUid) telPayload.lastScannedUid = st.lastScannedUid;
          if (st.lastScanResult) telPayload.lastScanResult = st.lastScanResult;
          if (st.lastScanTime) telPayload.lastScanTime = st.lastScanTime;
          if (st.servoCommandStatus) telPayload.servoCommandStatus = st.servoCommandStatus;
          if (typeof st.servoAngle === 'number') telPayload.servoAngle = st.servoAngle;
          if (st.lastOpenTime) telPayload.lastOpenTime = st.lastOpenTime;
          if (st.lastCloseTime) telPayload.lastCloseTime = st.lastCloseTime;
          if (st.openMethod) telPayload.openMethod = st.openMethod;
          if (typeof st.irValue === 'number') telPayload.irValue = st.irValue;
          if (st.lastBuzzerOn) telPayload.lastBuzzerOn = st.lastBuzzerOn;
          if (st.lastBuzzerOff) telPayload.lastBuzzerOff = st.lastBuzzerOff;
          if (st.lastLedOn) telPayload.lastLedOn = st.lastLedOn;
          if (st.lastLedOff) telPayload.lastLedOff = st.lastLedOff;
          if (st.lastPushButtonEvent) telPayload.lastPushButtonEvent = st.lastPushButtonEvent;
          await setDoc(doc(db, 'telemetry', deviceId), telPayload, { merge: false });
        } catch (err) {
          console.error('Failed to persist live telemetry snapshot:', err);
        }
      })();
    }

    // 3. Persist real hardware events posted by ESP32 (deduplicated, max 10 per poll)
    const hardwareEvents = (bridgeSummary.recentEvents || []).filter(
      (evt) => evt.source !== 'Website' && !persistedEventIdsRef.current.has(evt.eventId)
    );
    if (hardwareEvents.length > 0) {
      const toPersist = hardwareEvents.slice(0, 10);
      for (const evt of toPersist) {
        persistedEventIdsRef.current.add(evt.eventId);
        void (async () => {
          try {
            await setDoc(doc(db, 'events', evt.eventId), {
              eventId: evt.eventId,
              deviceId,
              eventDate: evt.eventDate,
              eventTime: evt.eventTime,
              eventType: evt.eventType,
              component: evt.component,
              result: evt.result,
              source: evt.source,
              ...(evt.details ? { details: evt.details.slice(0, 280) } : {}),
              ...(evt.cardUid ? { cardUid: evt.cardUid.slice(0, 32) } : {}),
              ...(typeof evt.scheduleVersion === 'number' ? { scheduleVersion: evt.scheduleVersion } : {}),
              createdAt: serverTimestamp(),
            });
          } catch (err) {
            console.error('Failed to persist ESP32 event:', err);
          }
        })();
      }
    }
  }, [bridgeSummary, liveSchedule, liveConfig, isAdmin, user, mode, deviceId, notify]);

  const signInAdmin = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      notify('success', 'Signed in with Google.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in cancelled or failed.';
      setAuthError(msg);
      notify('error', 'Administrator sign-in failed.');
    }
  }, [notify]);

  const signOutAdmin = useCallback(async () => {
    await signOut(auth);
    setMode('demo');
    setBridgeSummary(null);
    notify('info', 'Signed out of administrator session.');
  }, [notify]);

  // Demo: toggle ESP32 connectivity to demonstrate offline -> reconnect sync
  const setDemoOnline = useCallback(
    (online: boolean) => {
      setDemoOnlineState(online);
      setDemoStatus((prev) => ({
        ...prev,
        online,
        wifiStatus: online ? 'CONNECTED' : 'DISCONNECTED',
        lastSeen: online ? new Date().toISOString() : prev.lastSeen,
      }));
      pushDemoEvent({
        eventType: online ? 'Wi-Fi Reconnected' : 'Wi-Fi Disconnected',
        component: 'ESP32 Wi-Fi',
        result: online ? 'CONNECTED' : 'DISCONNECTED',
        source: 'ESP32',
        details: online
          ? 'ESP32 reconnected to Wi-Fi and checking for latest schedule updates.'
          : 'Wi-Fi dropped. Hardware continues operating using DS3231 RTC and local NVS schedule.',
      });

      if (online) {
        // Auto-sync pending schedule upon reconnection
        setDemoSchedule((prev) => {
          if (prev.syncStatus === 'SYNC_PENDING' || prev.acknowledgedVersion < prev.scheduleVersion) {
            window.setTimeout(() => {
              setDemoSchedule((latest) => {
                if (latest.acknowledgedVersion >= latest.scheduleVersion) return latest;
                pushDemoEvent({
                  eventType: 'Schedule Synchronized',
                  component: 'ESP32',
                  result: `ACK v${latest.scheduleVersion}`,
                  source: 'ESP32',
                  details: `After reconnect, ESP32 downloaded and persisted schedule v${latest.scheduleVersion} without altering DS3231 RTC.`,
                  scheduleVersion: latest.scheduleVersion,
                });
                notify('success', `Demo ESP32 reconnected and acknowledged v${latest.scheduleVersion}.`);
                return {
                  ...latest,
                  acknowledgedVersion: latest.scheduleVersion,
                  syncStatus: 'SYNC_SUCCESS',
                  lastAcknowledgedAt: new Date().toISOString(),
                };
              });
              setDemoStatus((st) => ({
                ...st,
                lastScheduleSyncVersion: prev.scheduleVersion,
              }));
            }, 900);
          }
          return prev;
        });
      }
    },
    [notify, pushDemoEvent]
  );

  // Save schedule (Demo & Live)
  const saveSchedule: MediTrackContextValue['saveSchedule'] = useCallback(
    async (next) => {
      if (mode === 'demo') {
        setSyncActionPending(true);
        const nextVersion = demoSchedule.scheduleVersion + 1;
        const nowIso = new Date().toISOString();
        setDemoSchedule({
          ...demoSchedule,
          ...next,
          scheduleVersion: nextVersion,
          syncStatus: 'SYNC_PENDING',
          updatedAt: nowIso,
        });
        pushDemoEvent({
          eventType: 'Schedule Updated',
          component: 'Scheduler',
          result: `v${nextVersion} Saved (SYNC_PENDING)`,
          source: 'Website',
          details: `Morning ${formatTime12(next.morningHour, next.morningMinute)}, Afternoon ${formatTime12(next.afternoonHour, next.afternoonMinute)}, Night ${formatTime12(next.nightHour, next.nightMinute)}. DS3231 RTC unchanged.`,
          scheduleVersion: nextVersion,
        });

        if (!demoOnline) {
          setSyncActionPending(false);
          notify('warning', 'Device is OFFLINE. Schedule saved as SYNC PENDING until reconnect.');
          return true;
        }

        if (demoAckTimerRef.current) window.clearTimeout(demoAckTimerRef.current);
        demoAckTimerRef.current = window.setTimeout(() => {
          const ackIso = new Date().toISOString();
          setDemoSchedule((curr) => ({
            ...curr,
            acknowledgedVersion: nextVersion,
            syncStatus: 'SYNC_SUCCESS',
            lastAcknowledgedAt: ackIso,
          }));
          setDemoStatus((st) => ({
            ...st,
            lastScheduleSyncVersion: nextVersion,
            lastSeen: ackIso,
          }));
          pushDemoEvent({
            eventType: 'Schedule Synchronized',
            component: 'ESP32',
            result: `ACK v${nextVersion}`,
            source: 'ESP32',
            details: `Demo ESP32 validated schedule v${nextVersion} and stored it in NVS. DS3231 RTC untouched.`,
            scheduleVersion: nextVersion,
          });
          setSyncActionPending(false);
          notify('success', `SYNC SUCCESS — Demo ESP32 acknowledged schedule v${nextVersion}.`);
        }, 1200);
        return true;
      }

      // LIVE HARDWARE MODE: require verified admin
      if (!user || !isAdmin) {
        notify('error', 'Administrator sign-in is required to update live hardware schedules.');
        return false;
      }

      setSyncActionPending(true);
      const schedRef = doc(db, 'schedules', deviceId);
      const nextVersion = (liveSchedule.scheduleVersion || 0) + 1;

      try {
        const existingSnap = await getDoc(schedRef);
        const payload = {
          deviceId,
          morningHour: next.morningHour,
          morningMinute: next.morningMinute,
          morningEnabled: next.morningEnabled,
          afternoonHour: next.afternoonHour,
          afternoonMinute: next.afternoonMinute,
          afternoonEnabled: next.afternoonEnabled,
          nightHour: next.nightHour,
          nightMinute: next.nightMinute,
          nightEnabled: next.nightEnabled,
          reminderEnabled: next.reminderEnabled,
          accessWindowMinutes: next.accessWindowMinutes,
          scheduleVersion: nextVersion,
          syncStatus: 'SYNC_PENDING' as const,
          updatedAt: serverTimestamp(),
          updatedByUid: user.uid,
        };

        if (existingSnap.exists()) {
          await updateDoc(schedRef, payload);
        } else {
          await setDoc(schedRef, {
            ...payload,
            acknowledgedVersion: 0,
          });
        }

        // Queue to Express ESP32 HTTPS bridge
        try {
          const idToken = await user.getIdToken();
          await fetch('/api/bridge/schedule', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${idToken}`,
            },
            body: JSON.stringify({
              deviceId,
              ...next,
              scheduleVersion: nextVersion,
            }),
          });
        } catch {
          // Bridge push failure leaves status cleanly as SYNC_PENDING in Firestore
        }

        await writeLiveEvent({
          eventType: 'Schedule Updated',
          component: 'Scheduler',
          result: `v${nextVersion} (SYNC_PENDING)`,
          source: 'Website',
          details: `Saved schedule v${nextVersion}. Waiting for ESP32 acknowledgement. DS3231 RTC unchanged.`,
          scheduleVersion: nextVersion,
        });

        await refreshBridge();
        notify('info', `Schedule v${nextVersion} saved as SYNC PENDING. Waiting for ESP32 acknowledgement.`);
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `schedules/${deviceId}`);
        return false;
      } finally {
        setSyncActionPending(false);
      }
    },
    [mode, deviceId, demoSchedule, demoOnline, pushDemoEvent, notify, user, isAdmin, liveSchedule.scheduleVersion, writeLiveEvent, refreshBridge]
  );

  const resetScheduleToDefault = useCallback(async () => {
    return saveSchedule({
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
    });
  }, [saveSchedule]);

  const updateDeviceConfig: MediTrackContextValue['updateDeviceConfig'] = useCallback(
    async (next) => {
      if (mode === 'demo') {
        setDemoConfig((prev) => ({
          ...prev,
          ...next,
          updatedAt: new Date().toISOString(),
        }));
        if (typeof next.accessWindowMinutes === 'number') {
          setDemoSchedule((prev) => ({ ...prev, accessWindowMinutes: next.accessWindowMinutes! }));
        }
        notify('success', 'Device configuration updated in Demo Mode.');
        return true;
      }

      if (!user || !isAdmin) {
        notify('error', 'Administrator sign-in is required to update device settings.');
        return false;
      }

      const ref = doc(db, 'devices', deviceId);
      const merged = {
        deviceId,
        name: next.name ?? liveConfig.name,
        timezone: 'Asia/Kolkata' as const,
        irActivePolarity: next.irActivePolarity ?? liveConfig.irActivePolarity,
        accessWindowMinutes: next.accessWindowMinutes ?? liveConfig.accessWindowMinutes,
        buzzerEnabled: next.buzzerEnabled ?? liveConfig.buzzerEnabled,
        ledEnabled: next.ledEnabled ?? liveConfig.ledEnabled,
        updatedAt: serverTimestamp(),
        updatedByUid: user.uid,
      };
      try {
        const snap = await getDoc(ref);
        if (snap.exists()) {
          await updateDoc(ref, {
            name: merged.name,
            irActivePolarity: merged.irActivePolarity,
            accessWindowMinutes: merged.accessWindowMinutes,
            buzzerEnabled: merged.buzzerEnabled,
            ledEnabled: merged.ledEnabled,
            updatedAt: serverTimestamp(),
            updatedByUid: user.uid,
          });
        } else {
          await setDoc(ref, merged);
        }
        // Sync behavior settings to backend /api/device/config payload
        try {
          const idToken = await user.getIdToken();
          await fetch('/api/bridge/config', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${idToken}`,
            },
            body: JSON.stringify({
              deviceId,
              name: merged.name,
              irActivePolarity: merged.irActivePolarity,
              accessWindowMinutes: merged.accessWindowMinutes,
              buzzerEnabled: merged.buzzerEnabled,
              ledEnabled: merged.ledEnabled,
            }),
          });
        } catch {
          // Firestore remains source of truth if bridge is offline
        }
        notify('success', 'Device configuration saved to Firestore.');
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `devices/${deviceId}`);
        return false;
      }
    },
    [mode, deviceId, notify, user, isAdmin, liveConfig]
  );

  const upsertRfidCard: MediTrackContextValue['upsertRfidCard'] = useCallback(
    async (card) => {
      const normalizedUid = card.uid.trim().toUpperCase().replace(/\s+/g, ' ');
      if (!/^[0-9A-F ]{4,32}$/.test(normalizedUid)) {
        notify('error', 'Card UID must contain hexadecimal bytes separated by spaces (e.g. 50 19 06 53).');
        return false;
      }

      if (mode === 'demo') {
        setDemoCards((prev) => {
          const exists = prev.some((c) => c.cardId === card.cardId);
          const updated: RfidCard = {
            ...card,
            uid: normalizedUid,
            deviceId: DEVICE_ID,
            lastScannedTime: exists ? prev.find((c) => c.cardId === card.cardId)?.lastScannedTime : '',
            lastScanResult: exists ? prev.find((c) => c.cardId === card.cardId)?.lastScanResult : 'Not scanned yet',
            updatedAt: new Date().toISOString(),
            updatedByUid: 'demo-admin',
          };
          return exists ? prev.map((c) => (c.cardId === card.cardId ? updated : c)) : [...prev, updated];
        });
        notify('success', `${card.label} saved in Demo Mode.`);
        return true;
      }

      if (!user || !isAdmin) {
        notify('error', 'Administrator sign-in is required to manage RFID cards.');
        return false;
      }

      const cardRef = doc(db, 'rfid_cards', card.cardId);
      try {
        const snap = await getDoc(cardRef);
        if (snap.exists()) {
          await updateDoc(cardRef, {
            uid: normalizedUid,
            label: card.label.trim().slice(0, 64),
            slot: card.slot,
            enabled: card.enabled,
            updatedAt: serverTimestamp(),
            updatedByUid: user.uid,
          });
        } else {
          await setDoc(cardRef, {
            cardId: card.cardId,
            deviceId,
            uid: normalizedUid,
            label: card.label.trim().slice(0, 64),
            slot: card.slot,
            enabled: card.enabled,
            lastScannedTime: '',
            lastScanResult: 'Registered',
            updatedAt: serverTimestamp(),
            updatedByUid: user.uid,
          });
        }
        await writeLiveEvent({
          eventType: 'RFID Card Updated',
          component: 'MFRC522 RFID',
          result: `${card.slot.toUpperCase()} · ${card.enabled ? 'ENABLED' : 'DISABLED'}`,
          source: 'Website',
          cardUid: normalizedUid,
          details: `Card "${card.label}" assigned to ${card.slot} reminder slot.`,
        });
        notify('success', `${card.label} saved securely to Firestore.`);
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `rfid_cards/${card.cardId}`);
        return false;
      }
    },
    [mode, deviceId, notify, user, isAdmin, writeLiveEvent]
  );

  const deleteRfidCard = useCallback(
    async (cardId: string) => {
      if (mode === 'demo') {
        setDemoCards((prev) => prev.filter((c) => c.cardId !== cardId));
        notify('info', 'Card removed from Demo Mode.');
        return true;
      }
      if (!user || !isAdmin) return false;
      try {
        await deleteDoc(doc(db, 'rfid_cards', cardId));
        notify('info', 'Card deleted from Firestore.');
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `rfid_cards/${cardId}`);
        return false;
      }
    },
    [mode, notify, user, isAdmin]
  );

  // Demo simulations for Reminder, RFID, Manual Button, and IR Pickup
  const demoTriggerReminder = useCallback(
    (slot: ReminderSlot) => {
      const now = getKolkataNowParts();
      demoActiveSlotRef.current = slot;
      const buzzerOn = demoConfig.buzzerEnabled;
      const ledOn = demoConfig.ledEnabled;

      setDemoStatus((prev) => ({
        ...prev,
        buzzerStatus: buzzerOn ? 'ON' : 'OFF',
        lastBuzzerOn: buzzerOn ? `${now.dateStr} ${now.timeStr} IST` : prev.lastBuzzerOn,
        ledStatus: ledOn ? 'ON' : 'OFF',
        lastLedOn: ledOn ? `${now.dateStr} ${now.timeStr} IST` : prev.lastLedOn,
      }));

      pushDemoEvent({
        eventType: 'Reminder Started',
        component: 'RTC / Scheduler',
        result: `${slot.charAt(0).toUpperCase() + slot.slice(1)} Active`,
        source: 'RTC',
        details: `Simulated ${slot} reminder started. Access window open for ${demoSchedule.accessWindowMinutes} min.`,
      });
      if (buzzerOn) {
        pushDemoEvent({
          eventType: 'Buzzer ON',
          component: 'Buzzer (GPIO 33)',
          result: 'ON',
          source: 'RTC',
          details: 'Reminder buzzer activated.',
        });
      }
      if (ledOn) {
        pushDemoEvent({
          eventType: 'LED ON',
          component: 'Status LED (GPIO 26)',
          result: 'ON',
          source: 'RTC',
          details: 'Reminder LED illuminated.',
        });
      }
      notify('info', `${slot.charAt(0).toUpperCase() + slot.slice(1)} reminder active — tap assigned RFID card or press manual button.`);
    },
    [demoConfig.buzzerEnabled, demoConfig.ledEnabled, demoSchedule.accessWindowMinutes, notify, pushDemoEvent]
  );

  const demoScanRfid = useCallback(
    (uid: string): { accepted: boolean; reason: string } => {
      const normalized = uid.trim().toUpperCase();
      const now = getKolkataNowParts();
      const stamp = `${now.dateStr} ${now.timeStr} IST`;
      const matchedCard = demoCards.find((c) => c.uid.toUpperCase() === normalized);
      const computed = computeReminderState(demoSchedule);
      const activeSlot = demoActiveSlotRef.current ?? computed.activeSlot;

      if (!matchedCard) {
        setDemoStatus((prev) => ({
          ...prev,
          lastScannedUid: normalized,
          lastScanResult: 'Rejected (Unknown Card)',
          lastScanTime: stamp,
        }));
        pushDemoEvent({
          eventType: 'Wrong RFID Card Detected',
          component: 'MFRC522 RFID',
          result: 'Rejected',
          source: 'RFID',
          cardUid: normalized,
          details: 'Unregistered RFID card rejected immediately.',
        });
        notify('error', `Rejected: Unknown RFID card ${normalized}`);
        return { accepted: false, reason: 'Unregistered card UID.' };
      }

      if (!matchedCard.enabled) {
        setDemoCards((prev) =>
          prev.map((c) =>
            c.cardId === matchedCard.cardId
              ? { ...c, lastScannedTime: stamp, lastScanResult: 'Rejected (Disabled)' }
              : c
          )
        );
        setDemoStatus((prev) => ({
          ...prev,
          lastScannedUid: normalized,
          lastScanResult: 'Rejected (Card Disabled)',
          lastScanTime: stamp,
        }));
        pushDemoEvent({
          eventType: 'Wrong RFID Card Detected',
          component: 'MFRC522 RFID',
          result: 'Rejected (Disabled)',
          source: 'RFID',
          cardUid: normalized,
          details: `${matchedCard.label} is disabled by administrator.`,
        });
        notify('error', `Rejected: ${matchedCard.label} is disabled.`);
        return { accepted: false, reason: 'Card is disabled by admin.' };
      }

      if (!activeSlot) {
        setDemoCards((prev) =>
          prev.map((c) =>
            c.cardId === matchedCard.cardId
              ? { ...c, lastScannedTime: stamp, lastScanResult: 'Rejected (Outside Window)' }
              : c
          )
        );
        setDemoStatus((prev) => ({
          ...prev,
          lastScannedUid: normalized,
          lastScanResult: 'Rejected (Outside Active Window)',
          lastScanTime: stamp,
        }));
        pushDemoEvent({
          eventType: 'RFID Rejected Outside Active Time',
          component: 'MFRC522 RFID',
          result: 'Rejected',
          source: 'RFID',
          cardUid: normalized,
          details: `${matchedCard.label} scanned outside its ${demoSchedule.accessWindowMinutes}-minute active window.`,
        });
        notify('warning', `Rejected: No active reminder window. Trigger a reminder slot first in Demo Controls.`);
        return { accepted: false, reason: 'Outside active reminder window.' };
      }

      if (matchedCard.slot !== activeSlot) {
        setDemoCards((prev) =>
          prev.map((c) =>
            c.cardId === matchedCard.cardId
              ? { ...c, lastScannedTime: stamp, lastScanResult: `Rejected (Wrong Slot: ${activeSlot})` }
              : c
          )
        );
        setDemoStatus((prev) => ({
          ...prev,
          lastScannedUid: normalized,
          lastScanResult: `Rejected (Need ${activeSlot.toUpperCase()})`,
          lastScanTime: stamp,
        }));
        pushDemoEvent({
          eventType: 'Wrong RFID Card Detected',
          component: 'MFRC522 RFID',
          result: 'Rejected (Wrong Slot)',
          source: 'RFID',
          cardUid: normalized,
          details: `${matchedCard.label} cannot open the box during the ${activeSlot} reminder.`,
        });
        notify('error', `Rejected: ${matchedCard.label} cannot open the box during ${activeSlot} reminder.`);
        return { accepted: false, reason: `Card is assigned to ${matchedCard.slot}, not ${activeSlot}.` };
      }

      // Valid card during active slot!
      setDemoCards((prev) =>
        prev.map((c) =>
          c.cardId === matchedCard.cardId
            ? { ...c, lastScannedTime: stamp, lastScanResult: 'Accepted' }
            : c
        )
      );
      setDemoStatus((prev) => ({
        ...prev,
        lastScannedUid: normalized,
        lastScanResult: `Accepted (${matchedCard.slot.toUpperCase()})`,
        lastScanTime: stamp,
        servoCommandStatus: 'OPEN_CMD_SENT',
      }));
      pushDemoEvent({
        eventType: 'Correct RFID Card Detected',
        component: 'MFRC522 RFID',
        result: 'Accepted',
        source: 'RFID',
        cardUid: normalized,
        details: `${matchedCard.label} authorized during ${activeSlot} reminder window.`,
      });
      pushDemoEvent({
        eventType: 'Servo Opening Command',
        component: 'Servo (GPIO 13)',
        result: 'OPEN_CMD_SENT',
        source: 'RFID',
        details: 'Command sent to rotate sliding box servo from 0° to 90°.',
      });

      window.setTimeout(() => {
        const openedAt = getKolkataNowParts();
        setDemoStatus((prev) => ({
          ...prev,
          servoCommandStatus: 'IDLE',
          servoAngle: 90,
          boxStatus: 'OPEN',
          openMethod: 'RFID',
          lastOpenTime: `${openedAt.dateStr} ${openedAt.timeStr} IST`,
        }));
        pushDemoEvent({
          eventType: 'Box Opened',
          component: 'Servo (GPIO 13)',
          result: 'OPEN (90°)',
          source: 'RFID',
          details: 'Hardware confirmed servo reached 90° OPEN position.',
        });
      }, 500);

      notify('success', `Accepted: ${matchedCard.label} authorized. Opening box to 90°.`);
      return { accepted: true, reason: `Authorized for ${activeSlot} window.` };
    },
    [demoCards, demoSchedule, notify, pushDemoEvent]
  );

  const demoPressManualButton = useCallback(() => {
    const now = getKolkataNowParts();
    const stamp = `${now.dateStr} ${now.timeStr} IST`;
    setDemoStatus((prev) => ({
      ...prev,
      servoCommandStatus: 'OPEN_CMD_SENT',
      lastPushButtonEvent: `${stamp} (Debounced)`,
    }));
    pushDemoEvent({
      eventType: 'Push Button Pressed',
      component: 'Push Button (GPIO 25)',
      result: 'MANUAL OPEN',
      source: 'Push Button',
      details: 'Physical manual override pressed (works independently of RFID and Wi-Fi).',
    });

    window.setTimeout(() => {
      const openedAt = getKolkataNowParts();
      setDemoStatus((prev) => ({
        ...prev,
        servoCommandStatus: 'IDLE',
        servoAngle: 90,
        boxStatus: 'OPEN',
        openMethod: 'MANUAL BUTTON',
        lastOpenTime: `${openedAt.dateStr} ${openedAt.timeStr} IST`,
      }));
      pushDemoEvent({
        eventType: 'Box Opened',
        component: 'Servo (GPIO 13)',
        result: 'OPEN (90°)',
        source: 'Push Button',
        details: 'MANUAL OPEN confirmed at 90° via physical button override.',
      });
    }, 450);

    notify('info', 'MANUAL OPEN triggered by physical push button (independent of RFID & Wi-Fi).');
  }, [notify, pushDemoEvent]);

  const demoTriggerIrPickup = useCallback(() => {
    const now = getKolkataNowParts();
    const stamp = `${now.dateStr} ${now.timeStr} IST`;
    const activeVal = demoConfig.irActivePolarity === 'LOW' ? 0 : 1;
    const clearVal = demoConfig.irActivePolarity === 'LOW' ? 1 : 0;

    setDemoStatus((prev) => ({
      ...prev,
      irValue: activeVal,
      irState: 'DETECTED',
      servoCommandStatus: 'CLOSE_CMD_SENT',
    }));
    pushDemoEvent({
      eventType: 'IR Pickup Detected',
      component: 'IR Sensor (GPIO 32)',
      result: 'DETECTED',
      source: 'ESP32',
      details: `Pickup activity detected (digital ${activeVal}, active polarity ${demoConfig.irActivePolarity}). Initiating box close.`,
    });
    pushDemoEvent({
      eventType: 'Box Closing Command',
      component: 'Servo (GPIO 13)',
      result: 'CLOSE_CMD_SENT',
      source: 'ESP32',
      details: 'Servo commanded to return from 90° to 0° closed position.',
    });

    window.setTimeout(() => {
      const closedAt = getKolkataNowParts();
      const closeStamp = `${closedAt.dateStr} ${closedAt.timeStr} IST`;
      demoActiveSlotRef.current = null;
      setDemoStatus((prev) => ({
        ...prev,
        irValue: clearVal,
        irState: 'CLEAR',
        servoCommandStatus: 'IDLE',
        servoAngle: 0,
        boxStatus: 'CLOSED',
        lastCloseTime: closeStamp,
        buzzerStatus: 'OFF',
        lastBuzzerOff: prev.buzzerStatus === 'ON' ? closeStamp : prev.lastBuzzerOff,
        ledStatus: 'OFF',
        lastLedOff: prev.ledStatus === 'ON' ? closeStamp : prev.lastLedOff,
      }));
      pushDemoEvent({
        eventType: 'Box Closed',
        component: 'Servo (GPIO 13)',
        result: 'CLOSED (0°)',
        source: 'ESP32',
        details: `Confirmed closed at 0° (${stamp}). Reminder cycle completed.`,
      });
      pushDemoEvent({
        eventType: 'Buzzer OFF',
        component: 'Buzzer (GPIO 33)',
        result: 'OFF',
        source: 'ESP32',
        details: 'Buzzer silenced after confirmed box closure.',
      });
      pushDemoEvent({
        eventType: 'LED OFF',
        component: 'Status LED (GPIO 26)',
        result: 'OFF',
        source: 'ESP32',
        details: 'Status LED turned off after confirmed box closure.',
      });
      notify('success', 'IR pickup detected — box confirmed CLOSED (0°), buzzer and LED OFF.');
    }, 650);
  }, [demoConfig.irActivePolarity, notify, pushDemoEvent]);

  const demoResetSimulation = useCallback(() => {
    demoActiveSlotRef.current = null;
    setDemoOnlineState(true);
    setDemoSchedule({
      ...DEFAULT_SCHEDULE,
      acknowledgedVersion: 1,
      syncStatus: 'SYNC_SUCCESS',
      lastAcknowledgedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    setDemoStatus(makeInitialDemoStatus());
    setDemoCards(makeInitialDemoCards());
    setDemoEvents(makeInitialDemoEvents());
    notify('info', 'Demo simulation reset to default state.');
  }, [notify]);

  const sendServoCommand = useCallback(
    async (cmd: 'OPEN_CMD_SENT' | 'CLOSE_CMD_SENT') => {
      if (mode === 'demo') {
        setDemoStatus((prev) => ({ ...prev, servoCommandStatus: cmd }));
        pushDemoEvent({
          eventType: cmd === 'OPEN_CMD_SENT' ? 'Servo Opening Command' : 'Box Closing Command',
          component: 'Servo (GPIO 13)',
          result: cmd,
          source: 'Website',
          details: 'Command queued; confirmed status updates only after hardware feedback.',
        });
        notify('info', `${cmd} sent. Awaiting hardware confirmation.`);
        return;
      }
      if (!user || !isAdmin) {
        notify('error', 'Administrator sign-in required.');
        return;
      }
      notify('info', 'Direct web actuation requires ESP32 polling command support. Current hardware uses RFID, Push Button, and IR pickup.');
    },
    [mode, notify, pushDemoEvent, user, isAdmin]
  );

  // Merge bridge telemetry ONLY when live mode has fresh ESP32 telemetry
  const effectiveLiveStatus: DeviceStatus = useMemo(() => {
    const bridgeFresh = bridgeSummary?.status && isTelemetryFresh(bridgeSummary.status.lastSeen);
    const fsFresh = isTelemetryFresh(liveStatus.lastSeen);
    if (bridgeFresh && bridgeSummary?.status) {
      return {
        ...bridgeSummary.status,
        online: true,
      };
    }
    return {
      ...liveStatus,
      online: fsFresh && liveStatus.online,
    };
  }, [bridgeSummary, liveStatus]);

  const effectiveLiveSchedule: ReminderSchedule = useMemo(() => {
    if (bridgeSummary?.schedule && bridgeSummary.schedule.scheduleVersion === liveSchedule.scheduleVersion) {
      return {
        ...liveSchedule,
        acknowledgedVersion: Math.max(liveSchedule.acknowledgedVersion, bridgeSummary.schedule.acknowledgedVersion),
        syncStatus:
          bridgeSummary.schedule.syncStatus === 'SYNC_SUCCESS'
            ? 'SYNC_SUCCESS'
            : liveSchedule.syncStatus,
        lastAcknowledgedAt: bridgeSummary.schedule.lastAcknowledgedAt || liveSchedule.lastAcknowledgedAt,
      };
    }
    return liveSchedule;
  }, [bridgeSummary, liveSchedule]);

  const effectiveLiveEvents: DeviceEvent[] = useMemo(() => {
    const combined = [...(bridgeSummary?.recentEvents || []), ...liveEvents];
    const seen = new Set<string>();
    const deduped: DeviceEvent[] = [];
    for (const item of combined) {
      if (seen.has(item.eventId)) continue;
      seen.add(item.eventId);
      deduped.push(item);
    }
    return deduped.slice(0, 120);
  }, [bridgeSummary, liveEvents]);

  const isDeviceEffectivelyOnline =
    mode === 'demo' ? demoOnline : effectiveLiveStatus.online && isTelemetryFresh(effectiveLiveStatus.lastSeen);

  const value: MediTrackContextValue = {
    authReady,
    user,
    isAdmin,
    authError,
    signInAdmin,
    signOutAdmin,
    deviceId,
    mode,
    setMode,
    schedule: mode === 'demo' ? demoSchedule : effectiveLiveSchedule,
    deviceConfig: mode === 'demo' ? demoConfig : liveConfig,
    deviceStatus: mode === 'demo' ? demoStatus : effectiveLiveStatus,
    rfidCards: mode === 'demo' ? demoCards : liveCards,
    events: mode === 'demo' ? demoEvents : effectiveLiveEvents,
    bridgeSummary,
    dataLoading: mode === 'live' && liveLoading,
    syncActionPending,
    isDeviceEffectivelyOnline,
    demoOnline,
    setDemoOnline,
    demoTriggerReminder,
    demoScanRfid,
    demoPressManualButton,
    demoTriggerIrPickup,
    demoResetSimulation,
    saveSchedule,
    resetScheduleToDefault,
    updateDeviceConfig,
    upsertRfidCard,
    deleteRfidCard,
    sendServoCommand,
    refreshBridge,
    toasts,
    dismissToast,
    notify,
  };

  return <MediTrackContext.Provider value={value}>{children}</MediTrackContext.Provider>;
};

export function useMediTrack(): MediTrackContextValue {
  const ctx = useContext(MediTrackContext);
  if (!ctx) throw new Error('useMediTrack must be used inside MediTrackProvider');
  return ctx;
}
