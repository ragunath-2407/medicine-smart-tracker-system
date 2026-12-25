# MediTrack — Intelligent Medicine Reminder and Dispensing System

Full-stack medical IoT control and monitoring platform built with React, TypeScript, Express, **Cloud Firestore**, **Firebase Authentication**, and ESP32 Arduino firmware.

## Firestore Collections (Strictly Firestore — No Realtime Database)
- `devices` — Device configuration (IR polarity, access window, alert behavior)
- `schedules` — Versioned Morning, Afternoon, and Night schedules with ACK tracking
- `telemetry` — Confirmed ESP32 heartbeat, RTC, RFID, servo, IR, buzzer, LED, and button states
- `events` — Immutable audit log records
- `rfid_cards` — Admin-only RFID card assignments (never exposed publicly)
- `admins` — Verified administrator allowlist

## Backend API Endpoints
- `GET /api/health` — Public server & configuration check (boolean flags only, never secrets)
- `GET /api/device/config` — ESP32 retrieves latest device settings & versioned schedule
- `POST /api/device/heartbeat` — Lightweight ESP32 keepalive for 45s online/offline detection
- `POST /api/device/telemetry` — ESP32 sends confirmed hardware telemetry
- `POST /api/device/events` — ESP32 logs hardware events (single or batch)
- `POST /api/device/sync-ack` — ESP32 acknowledges applied `scheduleVersion` (`SYNC_SUCCESS`)
- `GET /api/device/status` — Real online/offline status & component telemetry (admin or device auth)

## Environment Setup
Set secrets in AI Studio (**Settings → Secrets**) or `.env`:
```
ESP32_DEVICE_TOKEN=<generate-a-long-random-secret>
ESP32_DEVICE_ID=ESP32-889
ADMIN_API_KEY=<secret-for-cli-admin-testing>
```
Update `WIFI_SSID`, `WIFI_PASSWORD`, `API_BASE_URL`, and `DEVICE_API_TOKEN` inside `firmware/meditrack_esp32.ino` before flashing.

## Commands
```bash
npm install
npm run dev
npm run build
npm start
```
See `docs/API.md` for full endpoint payloads, `docs/HARDWARE_CONNECTION_GUIDE.md` for flashing/setup steps, and `docs/TESTING_CHECKLIST.md` for bench verification steps.
