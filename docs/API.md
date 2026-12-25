# MediTrack Backend API Documentation (Cloud Firestore Integration)

Base URL (Published): `https://ais-pre-dfkvddv523h3cprtkv5vtm-187517841607.asia-southeast1.run.app`
Base URL (Development): `https://ais-dev-dfkvddv523h3cprtkv5vtm-187517841607.asia-southeast1.run.app`

All protected endpoints use `Authorization: Bearer <token>`.
Device endpoints also accept `x-device-token: <ESP32_DEVICE_TOKEN>`.

## Firestore Collections (Strictly Cloud Firestore)
- `devices/{deviceId}` — Device behavior configuration (IR polarity, access window, buzzer/LED toggles)
- `schedules/{deviceId}` — Versioned Morning/Afternoon/Night schedule & ESP32 ACK state
- `telemetry/{deviceId}` — Live hardware heartbeat, RTC date/time, RFID, servo, IR, buzzer, LED, button states
- `events/{eventId}` — Immutable audit log events
- `rfid_cards/{cardId}` — Private admin-only RFID card assignments
- `admins/{uid}` — Verified administrator allowlist

## Public Endpoint
- **`GET /api/health`**
  Returns server health, Firestore project metadata, active `deviceId`, timezone (`Asia/Kolkata`), `heartbeatTimeoutMs`, and boolean flags `deviceTokenConfigured` / `adminApiKeyConfigured` (never returns secret values).

## Required ESP32 Device Endpoints (`ESP32_DEVICE_TOKEN`)
1. **`GET /api/device/config`**
   Returns device behavior settings (`irActivePolarity`, `buzzerEnabled`, `ledEnabled`, `accessWindowMinutes`) and latest versioned reminder schedule (`morningHour`, `morningMinute`, `afternoonHour`, `afternoonMinute`, `nightHour`, `nightMinute`, `scheduleVersion`). Never modifies DS3231 RTC.

2. **`POST /api/device/heartbeat`**
   Lightweight keepalive for automatic online/offline detection (45-second timeout). Validates `deviceId` against `ESP32_DEVICE_ID` (`403` on mismatch).
   Body: `{ "deviceId": "ESP32-889", "rtcDate": "2026-12-25", "rtcTime": "08:00:10", "wifiStatus": "CONNECTED", "wifiRssi": -58, "lastScheduleSyncVersion": 1, "uptimeSeconds": 120 }`

3. **`POST /api/device/telemetry`**
   Periodic confirmed component telemetry (RTC, RFID, servo, IR, buzzer, LED, push button). Updates online state and returns `{ ok, online, latestScheduleVersion, needsSync }`.

4. **`POST /api/device/events`**
   Accepts a single event object OR `{ events: [...] }` (max 20) to record RFID scans, manual button presses, servo openings/closings, IR pickups, buzzer/LED transitions, and Wi-Fi changes.

5. **`POST /api/device/sync-ack`**
   Body: `{ "deviceId": "ESP32-889", "scheduleVersion": 2, "rtcDate": "2026-12-25", "rtcTime": "08:00:12", "success": true }`
   The **only** endpoint that transitions `syncStatus` to `SYNC_SUCCESS`.

6. **`GET /api/device/status`** (Admin Firebase ID Token, `ADMIN_API_KEY`, **or** `ESP32_DEVICE_TOKEN`)
   Returns real online/offline detection based on 45-second heartbeat timeout, heartbeat age, schedule sync state, actual hardware telemetry, and recent events.

## Administrator Endpoints (Verified Google Firebase ID Token or `ADMIN_API_KEY`)
- **`POST /api/bridge/schedule`** — Queues a new versioned reminder schedule (`SYNC_PENDING`).
- **`POST /api/bridge/config`** — Syncs device behavior configuration to the backend `/api/device/config` payload.
- **`POST /api/bridge/hydrate`** — Restores a newer saved Firestore schedule into the backend cache after server restart.
- **`GET /api/bridge/summary`** — Returns consolidated status for the Live IoT Dashboard.

## Environment Variables (Settings → Secrets)
- `ESP32_DEVICE_TOKEN` — Required shared Bearer secret matching `DEVICE_API_TOKEN` in `firmware/meditrack_esp32.ino`.
- `ESP32_DEVICE_ID` — Expected device identifier (`ESP32-889`).
- `ADMIN_API_KEY` — Optional server-side Bearer key for non-browser admin API checks.
