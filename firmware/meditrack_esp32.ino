/**
 * MediTrack — Smart Medicine Reminder and Dispensing System
 * ESP32 Arduino IDE Firmware (Hardware Device ID: ESP32-889)
 *
 * NOTE: This firmware has been generated for compilation and bench testing.
 * It has NOT been physically tested on hardware yet. Follow docs/TESTING_CHECKLIST.md.
 *
 * Required Arduino Libraries (install via Arduino IDE Library Manager):
 *   1. Adafruit GFX Library
 *   2. Adafruit SSD1306
 *   3. RTClib (by Adafruit)
 *   4. MFRC522 (by GithubCommunity)
 *   5. ESP32Servo (by Kevin Harrington)
 *   6. ArduinoJson (by Benoit Blanchon, v6 or v7)
 * Built-in ESP32 Core Libraries:
 *   - WiFi.h, WiFiClientSecure.h, HTTPClient.h, Preferences.h, Wire.h, SPI.h
 *
 * Exact Pin Configuration:
 *   OLED Display (SSD1306 0x3C): SDA = GPIO 21, SCL = GPIO 22 (3.3V)
 *   DS3231 Precision RTC (0x68): SDA = GPIO 21, SCL = GPIO 22 (3.3V)
 *   MFRC522 RFID Reader (SPI):   SS = 5, SCK = 18, MOSI = 23, MISO = 19, RST = 4 (3.3V ONLY!)
 *   Servo Motor (SG90/MG90S):    Signal = GPIO 13 (Separate regulated 5V + Common GND!)
 *   Active Piezo Buzzer:         Signal = GPIO 33
 *   Push Button (Manual Open):   GPIO 25 to GND (INPUT_PULLUP)
 *   IR Sensor Module:            OUT = GPIO 32 (configurable LOW/HIGH active polarity)
 *   Status LED (+220-330 ohm):   GPIO 26
 *
 * IMPORTANT: Never place rtc.adjust() inside normal setup() or loop().
 * Set DS3231 time ONCE using a separate calibration sketch so restarts and
 * website schedule updates never overwrite the clock.
 */

#include <Arduino.h>
#include <Wire.h>
#include <SPI.h>
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <Preferences.h>
#include <ArduinoJson.h>
#include <RTClib.h>
#include <MFRC522.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>
#include <ESP32Servo.h>

// ===================== CONFIGURATION =====================
// Replace WIFI_SSID, WIFI_PASSWORD, and DEVICE_API_TOKEN locally before flashing.
const char* WIFI_SSID         = "YOUR_WIFI_SSID";
const char* WIFI_PASSWORD     = "YOUR_WIFI_PASSWORD";
// Published MediTrack HTTPS URL (switch to ais-dev URL only for preview testing):
const char* API_BASE_URL      = "https://ais-pre-dfkvddv523h3cprtkv5vtm-187517841607.asia-southeast1.run.app";
const char* DEVICE_ID         = "ESP32-889"; // Must match server ESP32_DEVICE_ID secret
const char* DEVICE_API_TOKEN  = "YOUR_ESP32_DEVICE_TOKEN"; // Must match server ESP32_DEVICE_TOKEN secret

// Pin Definitions (DO NOT CHANGE unless wiring changes)
#define OLED_SDA_PIN    21
#define OLED_SCL_PIN    22
#define OLED_ADDR       0x3C
#define SCREEN_WIDTH    128
#define SCREEN_HEIGHT   64

#define RFID_SS_PIN     5
#define RFID_RST_PIN    4
// Hardware VSPI default pins on ESP32: SCK=18, MOSI=23, MISO=19

#define SERVO_PIN       13
#define BUZZER_PIN      33
#define BUTTON_PIN      25
#define IR_SENSOR_PIN   32
#define STATUS_LED_PIN  26

// Servo Angles
#define SERVO_CLOSED_ANGLE  0
#define SERVO_OPEN_ANGLE    90

// IR Sensor Polarity & Alert Flags (defaults, updated dynamically via GET /api/device/config)
bool irActiveLow   = true;
bool buzzerEnabled = true;
bool ledEnabled    = true;

// Timing Intervals
const unsigned long SCHEDULE_POLL_MS      = 15000UL;
const unsigned long TELEMETRY_PUSH_MS     = 15000UL;
const unsigned long HEARTBEAT_INTERVAL_MS = 15000UL;
const unsigned long DEBOUNCE_MS           = 50UL;
const unsigned long IR_CONFIRM_MS         = 250UL;

// Fixed RFID Card UIDs (preserved mapping)
const char* CARD_MORNING_UID   = "50 19 06 53";
const char* CARD_AFTERNOON_UID = "A0 6E 56 55";
const char* CARD_NIGHT_UID     = "0C E2 57 5E";

// ===================== GLOBALS =====================
Adafruit_SSD1306 display(SCREEN_WIDTH, SCREEN_HEIGHT, &Wire, -1);
RTC_DS3231 rtc;
MFRC522 rfid(RFID_SS_PIN, RFID_RST_PIN);
Servo dispenserServo;
Preferences prefs;

struct ReminderSchedule {
  int morningHour;
  int morningMinute;
  bool morningEnabled;
  int afternoonHour;
  int afternoonMinute;
  bool afternoonEnabled;
  int nightHour;
  int nightMinute;
  bool nightEnabled;
  bool reminderEnabled;
  int accessWindowMinutes;
  int scheduleVersion;
};

ReminderSchedule schedule = {
  8, 0, true,
  15, 30, true,
  20, 0, true,
  true, 10, 1
};

bool rtcAvailable = false;
bool oledAvailable = false;
bool rfidAvailable = false;

bool boxOpen = false;
int currentServoAngle = SERVO_CLOSED_ANGLE;
String openMethod = "NONE";
String lastScannedUid = "";
String lastScanResult = "Ready";
String lastPushButtonEvent = "";
String lastBuzzerOn = "";
String lastBuzzerOff = "";
String lastLedOn = "";
String lastLedOff = "";
String lastOpenTime = "";
String lastCloseTime = "";
bool buzzerOn = false;
bool ledOn = false;

String activeReminderSlot = "none";
bool reminderCycleDoneToday[3] = {false, false, false};
int lastTrackedDay = -1;

// Debounce state for push button
int lastButtonReading = HIGH;
int stableButtonState = HIGH;
unsigned long lastDebounceTime = 0;
bool buttonHandledForPress = false;

// IR pickup confirmation
unsigned long irDetectStartMs = 0;

unsigned long lastSchedulePollMs = 0;
unsigned long lastTelemetryMs = 0;
unsigned long lastHeartbeatMs = 0;

// ===================== HELPERS =====================
String getFormattedDate(const DateTime& now) {
  char buf[16];
  snprintf(buf, sizeof(buf), "%04d-%02d-%02d", now.year(), now.month(), now.day());
  return String(buf);
}

String getFormattedTime(const DateTime& now) {
  char buf[16];
  snprintf(buf, sizeof(buf), "%02d:%02d:%02d", now.hour(), now.minute(), now.second());
  return String(buf);
}

String readUidString() {
  String uidStr = "";
  for (byte i = 0; i < rfid.uid.size; i++) {
    if (i > 0) uidStr += " ";
    if (rfid.uid.uidByte[i] < 0x10) uidStr += "0";
    uidStr += String(rfid.uid.uidByte[i], HEX);
  }
  uidStr.toUpperCase();
  return uidStr;
}

void setBuzzer(bool on, const DateTime& now, const char* source);
void setLed(bool on, const DateTime& now, const char* source);
void sendEvent(const DateTime& now, const String& eventType, const String& component,
               const String& result, const String& source, const String& details,
               const String& cardUid = "");
void sendTelemetry(const DateTime& now);
void sendHeartbeat(const DateTime& now);

void loadScheduleFromNvs() {
  prefs.begin("meditrack", true);
  schedule.morningHour         = prefs.getInt("mHour", 8);
  schedule.morningMinute       = prefs.getInt("mMin", 0);
  schedule.morningEnabled      = prefs.getBool("mEn", true);
  schedule.afternoonHour       = prefs.getInt("aHour", 15);
  schedule.afternoonMinute     = prefs.getInt("aMin", 30);
  schedule.afternoonEnabled    = prefs.getBool("aEn", true);
  schedule.nightHour           = prefs.getInt("nHour", 20);
  schedule.nightMinute         = prefs.getInt("nMin", 0);
  schedule.nightEnabled        = prefs.getBool("nEn", true);
  schedule.reminderEnabled     = prefs.getBool("remEn", true);
  schedule.accessWindowMinutes = prefs.getInt("winMin", 10);
  schedule.scheduleVersion     = prefs.getInt("ver", 1);
  prefs.end();
}

void saveScheduleToNvs() {
  prefs.begin("meditrack", false);
  prefs.putInt("mHour", schedule.morningHour);
  prefs.putInt("mMin", schedule.morningMinute);
  prefs.putBool("mEn", schedule.morningEnabled);
  prefs.putInt("aHour", schedule.afternoonHour);
  prefs.putInt("aMin", schedule.afternoonMinute);
  prefs.putBool("aEn", schedule.afternoonEnabled);
  prefs.putInt("nHour", schedule.nightHour);
  prefs.putInt("nMin", schedule.nightMinute);
  prefs.putBool("nEn", schedule.nightEnabled);
  prefs.putBool("remEn", schedule.reminderEnabled);
  prefs.putInt("winMin", schedule.accessWindowMinutes);
  prefs.putInt("ver", schedule.scheduleVersion);
  prefs.end();
}

bool isValidTimeBounds(int h, int m) {
  return (h >= 0 && h <= 23 && m >= 0 && m <= 59);
}

void updateOled(const DateTime& now) {
  if (!oledAvailable) return;
  display.clearDisplay();
  display.setTextSize(1);
  display.setTextColor(SSD1306_WHITE);

  display.setCursor(0, 0);
  display.print("MediTrack  ");
  display.print(WiFi.status() == WL_CONNECTED ? "WiFi:OK" : "OFFLINE");

  display.setCursor(0, 14);
  display.setTextSize(2);
  char timeShort[10];
  snprintf(timeShort, sizeof(timeShort), "%02d:%02d:%02d", now.hour(), now.minute(), now.second());
  display.print(timeShort);

  display.setTextSize(1);
  display.setCursor(0, 36);
  display.print("Slot: ");
  display.print(activeReminderSlot);
  display.print(" v");
  display.print(schedule.scheduleVersion);

  display.setCursor(0, 48);
  display.print(boxOpen ? "BOX: OPEN " : "BOX: CLOSED ");
  display.print(buzzerOn ? "BZ:ON" : "BZ:OFF");

  display.setCursor(0, 56);
  display.print(lastScanResult.substring(0, 21));
  display.display();
}

void setBuzzer(bool on, const DateTime& now, const char* source) {
  if (on && !buzzerEnabled) return;
  if (buzzerOn == on) return;
  buzzerOn = on;
  digitalWrite(BUZZER_PIN, on ? HIGH : LOW);
  String stamp = getFormattedDate(now) + " " + getFormattedTime(now) + " IST";
  if (on) lastBuzzerOn = stamp;
  else lastBuzzerOff = stamp;
  sendEvent(now, on ? "Buzzer ON" : "Buzzer OFF", "Buzzer (GPIO 33)", on ? "ON" : "OFF",
            source, on ? "Reminder buzzer activated." : "Reminder buzzer deactivated.");
}

void setLed(bool on, const DateTime& now, const char* source) {
  if (on && !ledEnabled) return;
  if (ledOn == on) return;
  ledOn = on;
  digitalWrite(STATUS_LED_PIN, on ? HIGH : LOW);
  String stamp = getFormattedDate(now) + " " + getFormattedTime(now) + " IST";
  if (on) lastLedOn = stamp;
  else lastLedOff = stamp;
  sendEvent(now, on ? "LED ON" : "LED OFF", "Status LED (GPIO 26)", on ? "ON" : "OFF",
            source, on ? "Status LED illuminated." : "Status LED turned off.");
}

void openBox(const DateTime& now, const char* method, const char* source) {
  sendEvent(now, "Servo Opening Command", "Servo (GPIO 13)", "OPEN_CMD_SENT", source, "Commanding servo to 90 deg.");
  dispenserServo.write(SERVO_OPEN_ANGLE);
  delay(450);
  currentServoAngle = SERVO_OPEN_ANGLE;
  boxOpen = true;
  openMethod = method;
  lastOpenTime = getFormattedDate(now) + " " + getFormattedTime(now) + " IST";
  sendEvent(now, "Box Opened", "Servo (GPIO 13)", "OPEN (90 deg)", source, String("Opened via ") + method);
  sendTelemetry(now);
}

void closeBox(const DateTime& now, const char* source) {
  sendEvent(now, "Box Closing Command", "Servo (GPIO 13)", "CLOSE_CMD_SENT", source, "Commanding servo to 0 deg.");
  dispenserServo.write(SERVO_CLOSED_ANGLE);
  delay(450);
  currentServoAngle = SERVO_CLOSED_ANGLE;
  boxOpen = false;
  lastCloseTime = getFormattedDate(now) + " " + getFormattedTime(now) + " IST";
  sendEvent(now, "Box Closed", "Servo (GPIO 13)", "CLOSED (0 deg)", source, "Compartment closed after pickup.");

  // Mark active slot completed and turn off buzzer and LED
  if (activeReminderSlot == "morning") reminderCycleDoneToday[0] = true;
  else if (activeReminderSlot == "afternoon") reminderCycleDoneToday[1] = true;
  else if (activeReminderSlot == "night") reminderCycleDoneToday[2] = true;
  activeReminderSlot = "none";

  setBuzzer(false, now, source);
  setLed(false, now, source);
  sendTelemetry(now);
}

// ===================== HTTPS BACKEND COMMUNICATION =====================
bool makeHttpsPost(const String& endpoint, const String& jsonBody) {
  if (WiFi.status() != WL_CONNECTED) return false;
  WiFiClientSecure client;
  // NOTE: For production security, load your server's Root CA with client.setCACert(ROOT_CA).
  client.setInsecure();

  HTTPClient http;
  String url = String(API_BASE_URL) + endpoint;
  if (!http.begin(client, url)) return false;

  http.addHeader("Content-Type", "application/json");
  http.addHeader("Authorization", String("Bearer ") + DEVICE_API_TOKEN);
  int code = http.POST(jsonBody);
  Serial.print("POST ");
  Serial.print(endpoint);
  Serial.print(" -> HTTP ");
  Serial.println(code);
  http.end();
  return (code >= 200 && code < 300);
}

void sendEvent(const DateTime& now, const String& eventType, const String& component,
               const String& result, const String& source, const String& details,
               const String& cardUid) {
  if (WiFi.status() != WL_CONNECTED) return;
  JsonDocument doc;
  doc["deviceId"] = DEVICE_ID;
  doc["eventDate"] = getFormattedDate(now);
  doc["eventTime"] = getFormattedTime(now);
  doc["eventType"] = eventType;
  doc["component"] = component;
  doc["result"] = result;
  doc["source"] = source;
  doc["details"] = details;
  if (cardUid.length() > 0) doc["cardUid"] = cardUid;
  doc["scheduleVersion"] = schedule.scheduleVersion;

  String body;
  serializeJson(doc, body);
  makeHttpsPost("/api/device/events", body);
}

void sendScheduleAck(const DateTime& now, int version, bool ok) {
  JsonDocument doc;
  doc["deviceId"] = DEVICE_ID;
  doc["scheduleVersion"] = version;
  doc["rtcDate"] = getFormattedDate(now);
  doc["rtcTime"] = getFormattedTime(now);
  doc["success"] = ok;

  String body;
  serializeJson(doc, body);
  makeHttpsPost("/api/device/sync-ack", body);
}

void sendTelemetry(const DateTime& now) {
  if (WiFi.status() != WL_CONNECTED) return;
  int irRaw = digitalRead(IR_SENSOR_PIN);
  bool irDetected = irActiveLow ? (irRaw == LOW) : (irRaw == HIGH);

  JsonDocument doc;
  doc["deviceId"] = DEVICE_ID;
  doc["rtcDate"] = getFormattedDate(now);
  doc["rtcTime"] = getFormattedTime(now);
  doc["wifiStatus"] = "CONNECTED";
  doc["wifiRssi"] = WiFi.RSSI();
  doc["rfidStatus"] = rfidAvailable ? "READY" : "ERROR";
  if (lastScannedUid.length() > 0) doc["lastScannedUid"] = lastScannedUid;
  doc["lastScanResult"] = lastScanResult;
  doc["servoCommandStatus"] = "IDLE";
  doc["servoAngle"] = currentServoAngle;
  doc["boxStatus"] = boxOpen ? "OPEN" : "CLOSED";
  if (lastOpenTime.length() > 0) doc["lastOpenTime"] = lastOpenTime;
  if (lastCloseTime.length() > 0) doc["lastCloseTime"] = lastCloseTime;
  doc["openMethod"] = openMethod;
  doc["irValue"] = irRaw;
  doc["irState"] = irDetected ? "DETECTED" : "CLEAR";
  doc["buzzerStatus"] = buzzerOn ? "ON" : "OFF";
  if (lastBuzzerOn.length() > 0) doc["lastBuzzerOn"] = lastBuzzerOn;
  if (lastBuzzerOff.length() > 0) doc["lastBuzzerOff"] = lastBuzzerOff;
  doc["ledStatus"] = ledOn ? "ON" : "OFF";
  if (lastLedOn.length() > 0) doc["lastLedOn"] = lastLedOn;
  if (lastLedOff.length() > 0) doc["lastLedOff"] = lastLedOff;
  if (lastPushButtonEvent.length() > 0) doc["lastPushButtonEvent"] = lastPushButtonEvent;
  doc["lastScheduleSyncVersion"] = schedule.scheduleVersion;

  String body;
  serializeJson(doc, body);
  makeHttpsPost("/api/device/telemetry", body);
}

void sendHeartbeat(const DateTime& now) {
  if (WiFi.status() != WL_CONNECTED) return;

  JsonDocument doc;
  doc["deviceId"] = DEVICE_ID;
  doc["rtcDate"] = getFormattedDate(now);
  doc["rtcTime"] = getFormattedTime(now);
  doc["wifiStatus"] = "CONNECTED";
  doc["wifiRssi"] = WiFi.RSSI();
  doc["lastScheduleSyncVersion"] = schedule.scheduleVersion;
  doc["uptimeSeconds"] = (unsigned long)(millis() / 1000UL);

  String body;
  serializeJson(doc, body);
  makeHttpsPost("/api/device/heartbeat", body);
}

void pollRemoteSchedule(const DateTime& now) {
  if (WiFi.status() != WL_CONNECTED) return;

  WiFiClientSecure client;
  client.setInsecure(); // Replace with client.setCACert(ROOT_CA) for strict TLS pinning.

  HTTPClient http;
  String url = String(API_BASE_URL) + "/api/device/config?rtcTime=" + getFormattedTime(now);
  if (!http.begin(client, url)) return;

  http.addHeader("Authorization", String("Bearer ") + DEVICE_API_TOKEN);
  int code = http.GET();
  Serial.print("GET /api/device/config -> HTTP ");
  Serial.println(code);
  if (code == 200) {
    String payload = http.getString();
    JsonDocument doc;
    DeserializationError err = deserializeJson(doc, payload);
    if (!err) {
      // Update behavior settings (IR polarity & alert toggles)
      String irPol = doc["irActivePolarity"] | "LOW";
      irActiveLow = (irPol == "LOW");
      buzzerEnabled = doc["buzzerEnabled"] | true;
      ledEnabled = doc["ledEnabled"] | true;

      int mH = doc["morningHour"] | -1;
      int mM = doc["morningMinute"] | -1;
      int aH = doc["afternoonHour"] | -1;
      int aM = doc["afternoonMinute"] | -1;
      int nH = doc["nightHour"] | -1;
      int nM = doc["nightMinute"] | -1;
      int win = doc["accessWindowMinutes"] | 10;
      int ver = doc["scheduleVersion"] | 0;

      if (ver > 0 && isValidTimeBounds(mH, mM) && isValidTimeBounds(aH, aM) && isValidTimeBounds(nH, nM) && win >= 1 && win <= 60) {
        if (ver != schedule.scheduleVersion) {
          schedule.morningHour = mH;
          schedule.morningMinute = mM;
          schedule.morningEnabled = doc["morningEnabled"] | true;
          schedule.afternoonHour = aH;
          schedule.afternoonMinute = aM;
          schedule.afternoonEnabled = doc["afternoonEnabled"] | true;
          schedule.nightHour = nH;
          schedule.nightMinute = nM;
          schedule.nightEnabled = doc["nightEnabled"] | true;
          schedule.reminderEnabled = doc["reminderEnabled"] | true;
          schedule.accessWindowMinutes = win;
          schedule.scheduleVersion = ver;
          saveScheduleToNvs();
          // DS3231 RTC is intentionally NOT modified!
        }
        sendScheduleAck(now, ver, true);
      } else {
        sendScheduleAck(now, ver, false);
      }
    }
  }
  http.end();
}

// ===================== REMINDER WINDOW EVALUATION =====================
String evaluateActiveWindow(const DateTime& now) {
  if (!schedule.reminderEnabled) return "none";
  int nowMins = now.hour() * 60 + now.minute();
  int win = schedule.accessWindowMinutes;

  struct SlotDef {
    const char* name;
    int idx;
    int h;
    int m;
    bool en;
  } slots[3] = {
    {"morning", 0, schedule.morningHour, schedule.morningMinute, schedule.morningEnabled},
    {"afternoon", 1, schedule.afternoonHour, schedule.afternoonMinute, schedule.afternoonEnabled},
    {"night", 2, schedule.nightHour, schedule.nightMinute, schedule.nightEnabled}
  };

  for (int i = 0; i < 3; i++) {
    if (!slots[i].en || reminderCycleDoneToday[slots[i].idx]) continue;
    int start = slots[i].h * 60 + slots[i].m;
    if (nowMins >= start && nowMins < start + win) {
      return String(slots[i].name);
    }
  }
  return "none";
}

void checkReminders(const DateTime& now) {
  if (now.day() != lastTrackedDay) {
    lastTrackedDay = now.day();
    reminderCycleDoneToday[0] = false;
    reminderCycleDoneToday[1] = false;
    reminderCycleDoneToday[2] = false;
  }

  String slot = evaluateActiveWindow(now);
  if (slot != "none" && activeReminderSlot != slot) {
    activeReminderSlot = slot;
    setBuzzer(true, now, "RTC");
    setLed(true, now, "RTC");
    sendEvent(now, "Reminder Started", "RTC / Scheduler", slot + " Active", "RTC",
              "Reminder window opened for " + String(schedule.accessWindowMinutes) + " minutes.");
    sendTelemetry(now);
  } else if (slot == "none" && activeReminderSlot != "none" && !boxOpen) {
    activeReminderSlot = "none";
    setBuzzer(false, now, "RTC");
    setLed(false, now, "RTC");
  }
}

void checkRfid(const DateTime& now) {
  if (!rfidAvailable) return;
  if (!rfid.PICC_IsNewCardPresent() || !rfid.PICC_ReadCardSerial()) return;

  String uid = readUidString();
  lastScannedUid = uid;
  String activeSlot = evaluateActiveWindow(now);

  bool isKnownCard = (uid == CARD_MORNING_UID || uid == CARD_AFTERNOON_UID || uid == CARD_NIGHT_UID);
  String cardSlot = "unknown";
  if (uid == CARD_MORNING_UID) cardSlot = "morning";
  else if (uid == CARD_AFTERNOON_UID) cardSlot = "afternoon";
  else if (uid == CARD_NIGHT_UID) cardSlot = "night";

  if (!isKnownCard) {
    lastScanResult = "Rejected: Unknown";
    sendEvent(now, "Wrong RFID Card Detected", "MFRC522 RFID", "Rejected", "RFID", "Unregistered card UID.", uid);
  } else if (activeSlot == "none") {
    lastScanResult = "Rejected: No Window";
    sendEvent(now, "RFID Rejected Outside Active Time", "MFRC522 RFID", "Rejected", "RFID",
              "Card scanned outside assigned reminder window.", uid);
  } else if (cardSlot != activeSlot) {
    lastScanResult = "Rejected: Wrong Slot";
    sendEvent(now, "Wrong RFID Card Detected", "MFRC522 RFID", "Rejected", "RFID",
              "Card belongs to " + cardSlot + ", active slot is " + activeSlot, uid);
  } else {
    lastScanResult = "Accepted: " + activeSlot;
    sendEvent(now, "Correct RFID Card Detected", "MFRC522 RFID", "Accepted", "RFID",
              "Authorized for " + activeSlot + " window.", uid);
    if (!boxOpen) {
      openBox(now, "RFID", "RFID");
    }
  }

  rfid.PICC_HaltA();
  rfid.PCD_StopCrypto1();
}

void checkManualButton(const DateTime& now) {
  int reading = digitalRead(BUTTON_PIN);
  if (reading != lastButtonReading) {
    lastDebounceTime = millis();
  }
  if ((millis() - lastDebounceTime) > DEBOUNCE_MS) {
    if (reading != stableButtonState) {
      stableButtonState = reading;
      if (stableButtonState == LOW && !buttonHandledForPress) {
        buttonHandledForPress = true;
        lastPushButtonEvent = getFormattedDate(now) + " " + getFormattedTime(now) + " IST (MANUAL OPEN)";
        sendEvent(now, "Push Button Pressed", "Push Button (GPIO 25)", "MANUAL OPEN",
                  "Push Button", "Physical override works independently of RFID and Wi-Fi.");
        if (!boxOpen) {
          openBox(now, "MANUAL BUTTON", "Push Button");
        }
      } else if (stableButtonState == HIGH) {
        buttonHandledForPress = false;
      }
    }
  }
  lastButtonReading = reading;
}

void checkIrPickup(const DateTime& now) {
  if (!boxOpen) {
    irDetectStartMs = 0;
    return;
  }
  int raw = digitalRead(IR_SENSOR_PIN);
  bool detected = irActiveLow ? (raw == LOW) : (raw == HIGH);

  if (detected) {
    if (irDetectStartMs == 0) {
      irDetectStartMs = millis();
    } else if (millis() - irDetectStartMs >= IR_CONFIRM_MS) {
      sendEvent(now, "IR Pickup Detected", "IR Sensor (GPIO 32)", "DETECTED", "ESP32",
                "Pickup activity detected (digital " + String(raw) + "). Closing box.");
      closeBox(now, "ESP32");
      irDetectStartMs = 0;
    }
  } else {
    irDetectStartMs = 0;
  }
}

// ===================== SETUP & LOOP =====================
void setup() {
  Serial.begin(115200);
  delay(200);

  pinMode(BUZZER_PIN, OUTPUT);
  digitalWrite(BUZZER_PIN, LOW);

  pinMode(STATUS_LED_PIN, OUTPUT);
  digitalWrite(STATUS_LED_PIN, LOW);

  pinMode(BUTTON_PIN, INPUT_PULLUP);
  pinMode(IR_SENSOR_PIN, INPUT);

  Wire.begin(OLED_SDA_PIN, OLED_SCL_PIN);

  oledAvailable = display.begin(SSD1306_SWITCHCAPVCC, OLED_ADDR);
  if (oledAvailable) {
    display.clearDisplay();
    display.setTextSize(1);
    display.setTextColor(SSD1306_WHITE);
    display.setCursor(0, 16);
    display.println("MediTrack Booting...");
    display.display();
  }

  rtcAvailable = rtc.begin();
  // IMPORTANT: Do NOT call rtc.adjust() here!

  SPI.begin(18, 19, 23, RFID_SS_PIN);
  rfid.PCD_Init();
  byte v = rfid.PCD_ReadRegister(rfid.VersionReg);
  rfidAvailable = (v != 0x00 && v != 0xFF);

  dispenserServo.setPeriodHertz(50);
  dispenserServo.attach(SERVO_PIN, 500, 2400);
  dispenserServo.write(SERVO_CLOSED_ANGLE);
  currentServoAngle = SERVO_CLOSED_ANGLE;
  boxOpen = false;

  loadScheduleFromNvs();

  WiFi.mode(WIFI_STA);
  WiFi.setAutoReconnect(true);
  WiFi.persistent(true);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  Serial.println("MediTrack ESP32 initialized. Local schedule loaded from NVS.");
  Serial.print("Target API Base URL: ");
  Serial.println(API_BASE_URL);
}

bool wasWifiConnected = false;
unsigned long lastReconnectAttemptMs = 0;

void loop() {
  DateTime now = rtcAvailable ? rtc.now() : DateTime(2026, 1, 1, 8, 0, 0);

  // Offline-capable local hardware logic always runs first (even if Wi-Fi is down)
  checkReminders(now);
  checkRfid(now);
  checkManualButton(now);
  checkIrPickup(now);
  updateOled(now);

  unsigned long ms = millis();
  bool wifiConnected = (WiFi.status() == WL_CONNECTED);

  if (wifiConnected && !wasWifiConnected) {
    wasWifiConnected = true;
    Serial.print("Wi-Fi connected. IP: ");
    Serial.println(WiFi.localIP());
    sendEvent(now, "Wi-Fi Reconnected", "ESP32 Wi-Fi", "CONNECTED", "ESP32",
              "Reconnected to Wi-Fi; fetching latest schedule.");
    sendHeartbeat(now);
    pollRemoteSchedule(now);
    sendTelemetry(now);
    lastHeartbeatMs = ms;
    lastSchedulePollMs = ms;
    lastTelemetryMs = ms;
  } else if (!wifiConnected && wasWifiConnected) {
    wasWifiConnected = false;
    Serial.println("Wi-Fi disconnected. Continuing with DS3231 RTC and NVS schedule.");
  }

  if (wifiConnected) {
    if (ms - lastHeartbeatMs >= HEARTBEAT_INTERVAL_MS) {
      lastHeartbeatMs = ms;
      sendHeartbeat(now);
    }
    if (ms - lastSchedulePollMs >= SCHEDULE_POLL_MS) {
      lastSchedulePollMs = ms;
      pollRemoteSchedule(now);
    }
    if (ms - lastTelemetryMs >= TELEMETRY_PUSH_MS) {
      lastTelemetryMs = ms;
      sendTelemetry(now);
    }
  } else if (ms - lastReconnectAttemptMs >= 20000UL) {
    lastReconnectAttemptMs = ms;
    Serial.println("Retrying Wi-Fi connection...");
    WiFi.reconnect();
  }

  delay(80);
}
