# MediTrack Security Specification

## 1. Firestore Collections (Firestore Only — No Realtime Database)
- `/admins/{uid}` — Verified administrator allowlist.
- `/devices/{deviceId}` — Device configuration isolated from RTC clock and reminder schedule.
- `/schedules/{deviceId}` — Versioned morning/afternoon/night schedule and ESP32 sync acknowledgement state.
- `/telemetry/{deviceId}` — Confirmed ESP32 hardware telemetry and heartbeat timestamps.
- `/events/{eventId}` — Immutable hardware, RFID, button, servo, IR, alert, and sync audit events.
- `/rfid_cards/{cardId}` — Private admin-only RFID card assignments (never exposed publicly).

## 2. Data Invariants
- Only verified administrators (`request.auth.token.email_verified == true` and `/admins/{uid}` or bootstrapped admin `ragunathmlx@gmail.com`) can read or write private collections.
- Device API endpoints (`/api/device/config`, `/api/device/telemetry`, `/api/device/events`, `/api/device/sync-ack`) enforce timing-safe Bearer `ESP32_DEVICE_TOKEN` verification on the Express backend and fail closed (`503` when unset, `401` when invalid).
- `GET /api/device/status` requires either a verified administrator Firebase ID token or `ESP32_DEVICE_TOKEN`.
- Reminder schedule updates enforce hour `0..23`, minute `0..59`, access window `1..60`, and monotonically increasing `scheduleVersion`. Changing schedules never modifies DS3231 RTC date or clock time.
- `SYNC_SUCCESS` is set exclusively after `POST /api/device/sync-ack` confirms the matching `scheduleVersion`.
