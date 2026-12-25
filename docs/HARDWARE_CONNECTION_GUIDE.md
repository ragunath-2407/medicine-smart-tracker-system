# MediTrack Physical ESP32 Hardware Connection Guide

## 1. API Endpoint URLs
Use your published MediTrack HTTPS URL (or dev URL while testing in AI Studio):

- **Published Base URL**: `https://ais-pre-dfkvddv523h3cprtkv5vtm-187517841607.asia-southeast1.run.app`
- **Development Base URL**: `https://ais-dev-dfkvddv523h3cprtkv5vtm-187517841607.asia-southeast1.run.app`

Endpoints configured in `firmware/meditrack_esp32.ino`:
| Endpoint | Method | Purpose | Auth Header |
|---|---|---|---|
| `/api/device/config` | `GET` | Fetch latest reminder schedule & behavior config | `Authorization: Bearer <ESP32_DEVICE_TOKEN>` |
| `/api/device/heartbeat` | `POST` | Lightweight keepalive for 45s online/offline detection | `Authorization: Bearer <ESP32_DEVICE_TOKEN>` |
| `/api/device/telemetry` | `POST` | Send RTC, RFID, servo, IR, buzzer, LED, button status | `Authorization: Bearer <ESP32_DEVICE_TOKEN>` |
| `/api/device/events` | `POST` | Log RFID, button, servo, IR, buzzer, LED, or Wi-Fi events | `Authorization: Bearer <ESP32_DEVICE_TOKEN>` |
| `/api/device/sync-ack` | `POST` | Acknowledge applied `scheduleVersion` (`SYNC_SUCCESS`) | `Authorization: Bearer <ESP32_DEVICE_TOKEN>` |
| `/api/device/status` | `GET` | Check live online/offline state & component telemetry | Admin ID Token, `ADMIN_API_KEY`, or `ESP32_DEVICE_TOKEN` |

## 2. Configured Environment Secrets
In AI Studio (**Settings → Secrets**), confirm these three secrets are set:
```text
ESP32_DEVICE_TOKEN=<your-strong-secret-token>
ESP32_DEVICE_ID=ESP32-889
ADMIN_API_KEY=<your-admin-api-key>
```
Restart or re-publish the app after changing any secret so the live server picks it up.

## 3. Configure `firmware/meditrack_esp32.ino`
Update lines 49–54 locally in Arduino IDE (never commit secrets to GitHub):
```cpp
const char* WIFI_SSID        = "YOUR_WIFI_SSID";
const char* WIFI_PASSWORD    = "YOUR_WIFI_PASSWORD";
const char* API_BASE_URL     = "https://ais-pre-dfkvddv523h3cprtkv5vtm-187517841607.asia-southeast1.run.app";
const char* DEVICE_ID        = "ESP32-889";
const char* DEVICE_API_TOKEN = "<SAME_VALUE_AS_ESP32_DEVICE_TOKEN>";
```

## 4. Verify Endpoints with `curl` Before Flashing
```bash
# 1. Confirm token and device ID are configured
curl https://ais-pre-dfkvddv523h3cprtkv5vtm-187517841607.asia-southeast1.run.app/api/health

# 2. Send a real heartbeat (marks ESP32-889 ONLINE for 45 seconds)
curl -X POST https://ais-pre-dfkvddv523h3cprtkv5vtm-187517841607.asia-southeast1.run.app/api/device/heartbeat \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"deviceId":"ESP32-889","rtcDate":"2026-12-25","rtcTime":"08:00:10","wifiStatus":"CONNECTED","wifiRssi":-58,"lastScheduleSyncVersion":1,"uptimeSeconds":10}'

# 3. Fetch schedule config
curl -H "Authorization: Bearer YOUR_TOKEN" \
  https://ais-pre-dfkvddv523h3cprtkv5vtm-187517841607.asia-southeast1.run.app/api/device/config

# 4. Send full component telemetry
curl -X POST https://ais-pre-dfkvddv523h3cprtkv5vtm-187517841607.asia-southeast1.run.app/api/device/telemetry \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"deviceId":"ESP32-889","rtcDate":"2026-12-25","rtcTime":"08:00:10","wifiStatus":"CONNECTED","rfidStatus":"READY","boxStatus":"CLOSED","servoAngle":0,"irValue":1,"irState":"CLEAR","buzzerStatus":"OFF","ledStatus":"OFF","lastScheduleSyncVersion":1}'
```

## 5. Offline & Heartbeat Behavior
- The dashboard displays **ONLINE** strictly when a heartbeat was received within the last **45 seconds**.
- If Wi-Fi disconnects, the ESP32 continues triggering reminders, checking RFID windows, opening on the manual push button (`GPIO 25`), and closing on IR pickup (`GPIO 32`) using its locally stored NVS schedule and DS3231 RTC.
- Upon Wi-Fi reconnection, the ESP32 automatically sends `/api/device/heartbeat`, fetches `/api/device/config`, updates NVS if `scheduleVersion` changed (without touching the DS3231 clock), and posts `/api/device/sync-ack`.

## 6. Note on Background Firestore Writes
On AI Studio's Starter Tier Firebase project, `server.ts` cannot run `firebase-admin` IAM writes directly while no browser is open; the Express server maintains the authenticated ESP32 HTTPS gateway and mirrors verified heartbeats, events, telemetry, and acknowledgements into Cloud Firestore whenever an authenticated administrator session is open in Live Hardware Mode. For 24/7 headless server-to-Firestore persistence, upgrade the Firebase project to a standard Google Cloud project with billing/IAM enabled and grant `roles/datastore.user` to your server service account.
