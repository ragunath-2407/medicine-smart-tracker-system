export const DEVICE_ID = 'ESP32-889';
export const TIMEZONE = 'Asia/Kolkata';
export const BOOTSTRAP_ADMIN_EMAIL = 'ragunathmlx@gmail.com';

export type PageId =
  | 'home'
  | 'overview'
  | 'objectives'
  | 'components'
  | 'architecture'
  | 'working'
  | 'circuit'
  | 'dashboard'
  | 'reminders'
  | 'rfid'
  | 'monitoring'
  | 'history'
  | 'admin'
  | 'about';

export type AppMode = 'demo' | 'live';

export type ReminderSlot = 'morning' | 'afternoon' | 'night';

export type SyncStatus = 'SYNC_PENDING' | 'SYNC_SUCCESS' | 'SYNC_ERROR';

export interface ReminderSchedule {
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
  syncStatus: SyncStatus;
  lastAcknowledgedAt?: string;
  updatedAt?: string;
  updatedByUid?: string;
}

export interface DeviceConfig {
  deviceId: string;
  name: string;
  timezone: 'Asia/Kolkata';
  irActivePolarity: 'LOW' | 'HIGH';
  accessWindowMinutes: number;
  buzzerEnabled: boolean;
  ledEnabled: boolean;
  updatedAt?: string;
  updatedByUid?: string;
}

export interface DeviceStatus {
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
  updatedAt?: string;
}

export interface RfidCard {
  cardId: string;
  deviceId: string;
  uid: string;
  label: string;
  slot: ReminderSlot;
  enabled: boolean;
  lastScannedTime?: string;
  lastScanResult?: string;
  updatedAt?: string;
  updatedByUid?: string;
}

export interface DeviceEvent {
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
  createdAt?: string;
}

export interface BridgeSummary {
  configured: boolean;
  deviceTokenConfigured: boolean;
  firestoreProjectId?: string;
  lastHeartbeatMs: number | null;
  deviceOnline: boolean;
  schedule: ReminderSchedule | null;
  status: DeviceStatus | null;
  recentEvents: DeviceEvent[];
}

export const DEFAULT_SCHEDULE: ReminderSchedule = {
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
};

export const DEFAULT_DEVICE_CONFIG: DeviceConfig = {
  deviceId: DEVICE_ID,
  name: 'MediTrack Unit 01',
  timezone: 'Asia/Kolkata',
  irActivePolarity: 'LOW',
  accessWindowMinutes: 10,
  buzzerEnabled: true,
  ledEnabled: true,
};

export const DEFAULT_RFID_CARDS: Omit<RfidCard, 'updatedAt' | 'updatedByUid'>[] = [
  {
    cardId: 'CARD_MORNING',
    deviceId: DEVICE_ID,
    uid: '50 19 06 53',
    label: 'Morning Card',
    slot: 'morning',
    enabled: true,
    lastScannedTime: '',
    lastScanResult: 'Not scanned yet',
  },
  {
    cardId: 'CARD_AFTERNOON',
    deviceId: DEVICE_ID,
    uid: 'A0 6E 56 55',
    label: 'Afternoon Card',
    slot: 'afternoon',
    enabled: true,
    lastScannedTime: '',
    lastScanResult: 'Not scanned yet',
  },
  {
    cardId: 'CARD_NIGHT',
    deviceId: DEVICE_ID,
    uid: '0C E2 57 5E',
    label: 'Night Card',
    slot: 'night',
    enabled: true,
    lastScannedTime: '',
    lastScanResult: 'Not scanned yet',
  },
];

export const EMPTY_LIVE_STATUS: DeviceStatus = {
  deviceId: DEVICE_ID,
  online: false,
  rtcDate: '',
  rtcTime: '',
  wifiStatus: 'UNKNOWN',
  rfidStatus: 'UNKNOWN',
  servoCommandStatus: 'IDLE',
  servoAngle: 0,
  boxStatus: 'UNKNOWN',
  openMethod: 'NONE',
  irValue: undefined,
  irState: 'UNKNOWN',
  buzzerStatus: 'UNKNOWN',
  ledStatus: 'UNKNOWN',
  lastSeen: '',
  lastScheduleSyncVersion: 0,
};
