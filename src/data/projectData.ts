export const MEDIA_ASSETS = {
  heroDispenser: '/src/assets/images/hero_meditrack_dispenser_1798193866634.jpg',
  esp32Assembly: '/src/assets/images/hardware_esp32_assembly_1798193869654.jpg',
  rfidTap: '/src/assets/images/architecture_rfid_tap_1798193870054.jpg',
  componentsFlatlay: '/src/assets/images/components_closeup_1798193867846.jpg',
} as const;

export interface HardwareComponentSpec {
  id: string;
  name: string;
  category: string;
  voltage: string;
  interface: string;
  pins: string;
  role: string;
  notes: string;
}

export const HARDWARE_COMPONENTS: HardwareComponentSpec[] = [
  {
    id: 'esp32',
    name: 'ESP32 DevKit V1',
    category: 'Microcontroller',
    voltage: '3.3V logic (5V USB)',
    interface: 'Wi-Fi / I2C / SPI / GPIO',
    pins: 'Central controller',
    role: 'Executes reminder logic, verifies RFID authorization, controls servo/alerts, caches schedule in NVS, and syncs over HTTPS.',
    notes: 'Continues operating offline from locally stored schedule and DS3231 RTC.',
  },
  {
    id: 'ds3231',
    name: 'DS3231 Precision RTC',
    category: 'Timekeeping',
    voltage: '3.3V – 5V (coin cell backup)',
    interface: 'I2C (0x68)',
    pins: 'SDA: GPIO 21 · SCL: GPIO 22',
    role: 'Maintains accurate Asia/Kolkata date and clock time even during power loss or Wi-Fi outages.',
    notes: 'Firmware never calls rtc.adjust() during normal boot or schedule sync.',
  },
  {
    id: 'oled',
    name: '0.96" OLED Display (SSD1306)',
    category: 'Display',
    voltage: '3.3V',
    interface: 'I2C (0x3C)',
    pins: 'SDA: GPIO 21 · SCL: GPIO 22',
    role: 'Shows current RTC time, active reminder slot, RFID authorization result, box state, and Wi-Fi sync status.',
    notes: 'Shares I2C bus cleanly with DS3231 RTC module.',
  },
  {
    id: 'mfrc522',
    name: 'MFRC522 RFID Reader',
    category: 'Authentication',
    voltage: '3.3V ONLY',
    interface: 'SPI (13.56 MHz)',
    pins: 'SS: 5 · SCK: 18 · MOSI: 23 · MISO: 19 · RST: 4',
    role: 'Reads card UIDs and permits opening only when the card matches the active reminder slot.',
    notes: 'Do not supply 5V to VCC; ESP32 and MFRC522 both use 3.3V logic.',
  },
  {
    id: 'servo',
    name: 'Micro Servo Motor (SG90 / MG90S)',
    category: 'Actuator',
    voltage: 'Regulated 5V external supply',
    interface: 'PWM',
    pins: 'Signal: GPIO 13 (Common GND)',
    role: 'Drives the sliding medicine compartment between 0° (CLOSED) and 90° (OPEN).',
    notes: 'Power from a separate regulated 5V rail sharing ground with ESP32 to prevent brownout resets.',
  },
  {
    id: 'ir',
    name: 'IR Obstacle Sensor Module',
    category: 'Sensing',
    voltage: '3.3V – 5V',
    interface: 'Digital OUT',
    pins: 'OUT: GPIO 32',
    role: 'Detects medicine pickup motion near the open tray and triggers automatic compartment closing.',
    notes: 'Polarity (LOW or HIGH active) is configurable in Admin Settings. Detects activity only, not drug identity or dose.',
  },
  {
    id: 'button',
    name: 'Tactile Push Button',
    category: 'Manual Override',
    voltage: '3.3V internal pull-up',
    interface: 'Digital IN (INPUT_PULLUP)',
    pins: 'Signal: GPIO 25 to GND',
    role: 'Physical manual override to open the box independently of RFID or Wi-Fi connectivity.',
    notes: 'Uses software debounce and edge-triggering to prevent repeated activation while held down.',
  },
  {
    id: 'buzzer',
    name: 'Active Piezo Buzzer',
    category: 'Audio Alert',
    voltage: '3.3V (or transistor driver)',
    interface: 'Digital OUT',
    pins: 'Signal: GPIO 33',
    role: 'Sounds at the scheduled reminder time and deactivates once the box closes after pickup.',
    notes: 'Reported independently in live telemetry with activation and deactivation timestamps.',
  },
  {
    id: 'led',
    name: 'Status Indicator LED',
    category: 'Visual Alert',
    voltage: '3.3V via 220Ω–330Ω resistor',
    interface: 'Digital OUT',
    pins: 'Anode: GPIO 26 (through resistor)',
    role: 'Provides clear visual indication during active reminders alongside the buzzer.',
    notes: 'Separate telemetry state from buzzer for transparent monitoring.',
  },
];

export const PIN_CONNECTIONS = [
  { module: 'OLED Display (SSD1306)', pin: 'SDA / SCL', gpio: 'GPIO 21 / GPIO 22', power: '3.3V / GND', protocol: 'I2C (0x3C)' },
  { module: 'DS3231 RTC Module', pin: 'SDA / SCL', gpio: 'GPIO 21 / GPIO 22', power: '3.3V / GND', protocol: 'I2C (0x68)' },
  { module: 'MFRC522 RFID Reader', pin: 'SDA (SS)', gpio: 'GPIO 5', power: '3.3V ONLY', protocol: 'SPI' },
  { module: 'MFRC522 RFID Reader', pin: 'SCK', gpio: 'GPIO 18', power: '3.3V ONLY', protocol: 'SPI' },
  { module: 'MFRC522 RFID Reader', pin: 'MOSI', gpio: 'GPIO 23', power: '3.3V ONLY', protocol: 'SPI' },
  { module: 'MFRC522 RFID Reader', pin: 'MISO', gpio: 'GPIO 19', power: '3.3V ONLY', protocol: 'SPI' },
  { module: 'MFRC522 RFID Reader', pin: 'RST', gpio: 'GPIO 4', power: '3.3V ONLY', protocol: 'SPI' },
  { module: 'Servo Motor', pin: 'Signal (Orange/Yellow)', gpio: 'GPIO 13', power: 'External 5V + Common GND', protocol: 'PWM (0° / 90°)' },
  { module: 'Active Buzzer', pin: 'Signal (+)', gpio: 'GPIO 33', power: '3.3V / GND', protocol: 'Digital OUT' },
  { module: 'Push Button', pin: 'Switch', gpio: 'GPIO 25', power: 'GND (INPUT_PULLUP)', protocol: 'Digital IN' },
  { module: 'IR Sensor Module', pin: 'OUT', gpio: 'GPIO 32', power: '3.3V–5V / GND', protocol: 'Digital IN' },
  { module: 'Status LED', pin: 'Anode (+ resistor)', gpio: 'GPIO 26', power: '220Ω–330Ω to GND', protocol: 'Digital OUT' },
];

export const PROJECT_OBJECTIVES = [
  {
    index: '01',
    title: 'Dynamic Cloud-to-Hardware Schedule Sync',
    detail: 'Allow authorized administrators to update morning, afternoon, and night reminder timings remotely with explicit ESP32 acknowledgement before confirming sync.',
  },
  {
    index: '02',
    title: 'Time-Windowed RFID Access Control',
    detail: 'Enforce strict card-to-slot mapping (Morning, Afternoon, Night) so only the assigned card opens the dispenser during its configured active window.',
  },
  {
    index: '03',
    title: 'Offline-First Hardware Autonomy',
    detail: 'Retain the latest valid schedule in ESP32 non-volatile memory and keep time using the battery-backed DS3231 RTC so reminders never depend on an open browser or continuous Wi-Fi.',
  },
  {
    index: '04',
    title: 'Independent Physical Manual Override',
    detail: 'Provide a debounced push button that opens the medicine compartment whenever an assigned RFID card is unavailable, even while offline.',
  },
  {
    index: '05',
    title: 'Automated Pickup Closing & Telemetry',
    detail: 'Detect compartment pickup activity via the IR sensor to close the servo tray automatically, silence alert indicators, and record confirmed state changes.',
  },
  {
    index: '06',
    title: 'Comprehensive Audit & Academic Documentation',
    detail: 'Deliver searchable, exportable event logs alongside transparent circuit schematics, firmware source, security rules, and clear demo versus live operating modes.',
  },
];

export const WORKING_STEPS = [
  {
    step: '01',
    title: 'Schedule Configuration & Versioning',
    description: 'An authenticated administrator adjusts reminder hours or access windows in the web interface. Saving writes a new scheduleVersion marked SYNC_PENDING to the cloud database and bridge queue without altering the DS3231 RTC clock.',
  },
  {
    step: '02',
    title: 'ESP32 Fetch, Validation & Acknowledgement',
    description: 'The ESP32 periodically fetches the latest schedule over HTTPS with its device bearer token, validates hour/minute bounds, saves the new schedule into NVS Preferences, and posts an acknowledgement with the applied version. Only then does the dashboard show SYNC SUCCESS.',
  },
  {
    step: '03',
    title: 'Scheduled Reminder Activation',
    description: 'Comparing the DS3231 RTC clock (Asia/Kolkata) against its local schedule, the ESP32 activates the buzzer (GPIO 33) and status LED (GPIO 26), updates the OLED display, and transmits a Reminder Started event with separate buzzer and LED states.',
  },
  {
    step: '04',
    title: 'Time-Windowed RFID Verification',
    description: 'When a user taps a card on the MFRC522 reader, the firmware verifies both the UID and the currently active reminder window. Wrong cards or out-of-window taps are rejected immediately and logged. Valid taps trigger servo opening to 90°.',
  },
  {
    step: '05',
    title: 'Independent Manual Button Override',
    description: 'If the assigned card is unavailable, pressing the debounced tactile button (GPIO 25) opens the compartment to 90° directly—even without Wi-Fi—and logs MANUAL OPEN once connectivity resumes.',
  },
  {
    step: '06',
    title: 'IR Pickup Detection & Completion',
    description: 'After the compartment is open, the IR sensor (GPIO 32, polarity configurable) monitors pickup activity. Upon detection, the servo returns to 0° (CLOSED), the buzzer and LED turn OFF, and confirmed hardware states are uploaded to Firebase.',
  },
];

export const TECH_STACK = [
  { group: 'Frontend', items: 'React 19 · TypeScript · Tailwind CSS v4 · Recharts · Lucide Icons' },
  { group: 'Backend & API', items: 'Node.js · Express · Zod validation · Timing-safe Bearer auth' },
  { group: 'Cloud Database & Auth', items: 'Firebase Firestore (real-time listeners) · Google Auth · Security Rules' },
  { group: 'Embedded Hardware', items: 'ESP32 · Arduino IDE · Preferences NVS · RTClib · MFRC522 · SSD1306 · ESP32Servo' },
];
