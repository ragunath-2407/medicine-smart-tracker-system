# MediTrack Compilation & Hardware Bench Testing Checklist

The generated firmware (`firmware/meditrack_esp32.ino`) has **not** been physically tested on hardware. Complete each step below on your bench:

## 1. Power & Wiring Safety Check
- [ ] Verify MFRC522 RFID reader VCC is connected strictly to **3.3V** (never 5V).
- [ ] Verify Servo Motor VCC is powered by an **external regulated 5V supply** sharing **common GND** with ESP32.
- [ ] Verify Status LED (`GPIO 26`) includes a **220Ω–330Ω** current-limiting resistor.
- [ ] Verify OLED Display and DS3231 RTC share I2C (`SDA = GPIO 21`, `SCL = GPIO 22`).

## 2. Backend Secrets & Arduino Setup
- [ ] Set `ESP32_DEVICE_TOKEN` in AI Studio **Settings → Secrets**.
- [ ] Install ESP32 board package and libraries: `Adafruit GFX`, `Adafruit SSD1306`, `RTClib`, `MFRC522`, `ESP32Servo`, `ArduinoJson`.
- [ ] Set `WIFI_SSID`, `WIFI_PASSWORD`, `API_BASE_URL`, and matching `DEVICE_API_TOKEN` in `firmware/meditrack_esp32.ino`.
- [ ] For production TLS security, replace `client.setInsecure()` with `client.setCACert(ROOT_CA)`.

## 3. Functional Bench Tests
- [ ] **DS3231 Time Retention**: Set RTC once via a separate sketch. Reboot ESP32 and confirm date/time remain intact.
- [ ] **Config Polling (`GET /api/device/config`)**: Update Morning time on MediTrack (Live Mode) and confirm ESP32 downloads the new `scheduleVersion` and saves it to NVS.
- [ ] **Schedule Acknowledgement (`POST /api/device/sync-ack`)**: Confirm UI displays `SYNC SUCCESS` only after ESP32 posts matching `scheduleVersion`.
- [ ] **Offline Autonomy**: Disconnect Wi-Fi, update schedule on web, confirm `DEVICE OFFLINE · SYNC PENDING`, reconnect Wi-Fi, and verify automatic sync + ACK.
- [ ] **Telemetry & Events (`POST /api/device/telemetry` & `/api/device/events`)**: Confirm actual RFID, servo, IR, buzzer, LED, and push-button values update in Live Hardware Mode.
