import React from 'react';
import {
  HARDWARE_COMPONENTS,
  MEDIA_ASSETS,
  PIN_CONNECTIONS,
  PROJECT_OBJECTIVES,
  TECH_STACK,
  WORKING_STEPS,
} from '../data/projectData';
import { CircuitDiagramSvg } from '../components/CircuitDiagramSvg';
import { SafeImage } from '../components/StatusPrimitives';

export const ProjectOverviewPage: React.FC = () => (
  <div className="space-y-8">
    <div>
      <h2 className="font-display text-2xl font-bold text-navy-900">Project Overview</h2>
      <p className="text-sm text-slate-600 mt-1">
        Academic engineering summary covering Abstract, Introduction, Problem Statement, and System Comparison.
      </p>
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
        <h3 className="font-display text-lg font-semibold text-navy-900">Abstract</h3>
        <p className="text-sm text-slate-600 leading-relaxed">
          MediTrack is an IoT-enabled smart medicine reminder and dispensing system built on the ESP32
          microcontroller. It integrates a battery-backed DS3231 real-time clock, MFRC522 RFID reader,
          servo-driven sliding medicine compartment, IR pickup sensor, OLED screen, tactile push button,
          buzzer, and status LED. Administrators update daily morning, afternoon, and night schedules
          remotely through a web dashboard, with explicit hardware acknowledgement confirming synchronization.
        </p>
      </section>

      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
        <h3 className="font-display text-lg font-semibold text-navy-900">Introduction</h3>
        <p className="text-sm text-slate-600 leading-relaxed">
          Consistent medication timing is essential for effective recovery and long-term care. Manual pill
          boxes rely heavily on memory and provide no structured authentication, pickup tracking, or remote
          schedule updates. MediTrack combines local embedded reliability with secure web monitoring so
          reminders remain active even during Wi-Fi interruptions.
        </p>
      </section>
    </div>

    <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
      <h3 className="font-display text-lg font-semibold text-navy-900">Problem Statement</h3>
      <p className="text-sm text-slate-600 leading-relaxed max-w-4xl">
        Conventional alarms notify users without securing access to the medicine compartment, allowing wrong-time
        access or missed doses with zero audit visibility. Existing smart dispensers often depend on constant
        internet access or reset schedules during power loss, creating single points of failure. A low-cost,
        offline-capable dispenser with time-windowed RFID access, manual emergency override, and confirmed cloud
        schedule synchronization addresses these practical gaps.
      </p>
    </section>

    <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
        <h3 className="font-display text-base font-semibold text-navy-900">Existing System</h3>
        <ul className="space-y-2 text-sm text-slate-600 list-disc list-inside leading-relaxed">
          <li>Manual alarm clocks or phone notifications without physical compartment control.</li>
          <li>No RFID restriction to prevent opening the wrong time slot.</li>
          <li>No automatic pickup detection or confirmed closing telemetry.</li>
          <li>Difficult to update timings remotely with synchronization verification.</li>
          <li>Zero centralized history of reminders, rejected taps, or manual access.</li>
        </ul>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
        <h3 className="font-display text-base font-semibold text-teal-800">Proposed System (MediTrack)</h3>
        <ul className="space-y-2 text-sm text-slate-600 list-disc list-inside leading-relaxed">
          <li>Versioned cloud schedule sync requiring explicit ESP32 acknowledgement.</li>
          <li>Strict Morning, Afternoon, and Night RFID card window verification.</li>
          <li>Independent debounced push button override that works offline.</li>
          <li>Servo-driven sliding box with IR pickup detection and separate buzzer/LED telemetry.</li>
          <li>DS3231 RTC and NVS local persistence for autonomous operation in Asia/Kolkata time.</li>
        </ul>
      </div>
    </section>
  </div>
);

export const ProjectObjectivesPage: React.FC = () => (
  <div className="space-y-6">
    <div>
      <h2 className="font-display text-2xl font-bold text-navy-900">Project Objectives</h2>
      <p className="text-sm text-slate-600 mt-1">
        Core engineering goals guiding the MediTrack hardware, firmware, backend, and web platform.
      </p>
    </div>
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {PROJECT_OBJECTIVES.map((obj) => (
        <div key={obj.index} className="bg-white border border-slate-200 rounded-xl p-6">
          <span className="font-mono text-xs font-semibold text-teal-700">{obj.index}</span>
          <h3 className="font-display text-base font-semibold text-navy-900 mt-1.5">{obj.title}</h3>
          <p className="text-sm text-slate-600 leading-relaxed mt-2">{obj.detail}</p>
        </div>
      ))}
    </div>
  </div>
);

export const ComponentsPage: React.FC = () => (
  <div className="space-y-6">
    <div>
      <h2 className="font-display text-2xl font-bold text-navy-900">Hardware &amp; Software Requirements</h2>
      <p className="text-sm text-slate-600 mt-1">
        Complete bill of modules used in the MediTrack prototype with pin mappings and electrical notes.
      </p>
    </div>

    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="aspect-[21/9] w-full bg-slate-100 max-h-[320px] overflow-hidden">
        <SafeImage
          src={MEDIA_ASSETS.componentsFlatlay}
          alt="Flat-lay overview of ESP32, DS3231 RTC, OLED display, MFRC522 RFID reader, cards, servo motor, IR sensor, buzzer, button, and resistors"
          fallbackLabel="MediTrack Electronic Modules"
          className="w-full h-full object-cover"
        />
      </div>
    </div>

    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {HARDWARE_COMPONENTS.map((comp) => (
        <div key={comp.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
          <p className="text-xs text-slate-500">{comp.category} · {comp.interface}</p>
          <h3 className="font-display text-base font-semibold text-navy-900">{comp.name}</h3>
          <p className="text-xs font-mono text-teal-700">{comp.pins}</p>
          <p className="text-xs font-mono text-slate-500">Power: {comp.voltage}</p>
          <p className="text-sm text-slate-600 leading-relaxed pt-1">{comp.role}</p>
          <p className="text-xs text-slate-500 pt-1 border-t border-slate-100">{comp.notes}</p>
        </div>
      ))}
    </div>

    <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-200">
        <h3 className="font-display text-base font-semibold text-navy-900">Software Requirements</h3>
      </div>
      <div className="divide-y divide-slate-100">
        {TECH_STACK.map((row) => (
          <div key={row.group} className="px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm">
            <span className="font-semibold text-navy-900">{row.group}</span>
            <span className="text-slate-600 sm:text-right">{row.items}</span>
          </div>
        ))}
      </div>
    </section>
  </div>
);

export const SystemArchitecturePage: React.FC = () => (
  <div className="space-y-6">
    <div>
      <h2 className="font-display text-2xl font-bold text-navy-900">System Architecture &amp; Block Diagram</h2>
      <p className="text-sm text-slate-600 mt-1">
        End-to-end communication architecture separating web administration, cloud storage, secure HTTPS bridge, and autonomous ESP32 hardware.
      </p>
    </div>

    {/* Block Diagram SVG */}
    <div className="bg-white border border-slate-200 rounded-xl p-6 overflow-x-auto">
      <h3 className="font-display text-base font-semibold text-navy-900 mb-4">Functional Block Diagram</h3>
      <svg viewBox="0 0 880 300" className="w-full min-w-[680px] h-auto" role="img" aria-label="MediTrack system architecture block diagram">
        <defs>
          <marker id="arrowHead" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
            <path d="M 0 0 L 8 4 L 0 8 z" fill="#0D9488" />
          </marker>
        </defs>
        {/* Left: Inputs */}
        <rect x="20" y="30" width="180" height="58" rx="8" fill="#F8FAFC" stroke="#CBD5E1" />
        <text x="110" y="55" textAnchor="middle" fontSize="12" fontWeight="700" fill="#0B1F3A" fontFamily="Plus Jakarta Sans, sans-serif">DS3231 RTC (I2C)</text>
        <text x="110" y="72" textAnchor="middle" fontSize="10" fill="#475569" fontFamily="DM Sans, sans-serif">IST Date &amp; Timekeeping</text>

        <rect x="20" y="106" width="180" height="58" rx="8" fill="#F8FAFC" stroke="#CBD5E1" />
        <text x="110" y="131" textAnchor="middle" fontSize="12" fontWeight="700" fill="#0B1F3A" fontFamily="Plus Jakarta Sans, sans-serif">MFRC522 RFID (SPI)</text>
        <text x="110" y="148" textAnchor="middle" fontSize="10" fill="#475569" fontFamily="DM Sans, sans-serif">3 Assigned Cards (3.3V)</text>

        <rect x="20" y="182" width="180" height="48" rx="8" fill="#F8FAFC" stroke="#CBD5E1" />
        <text x="110" y="210" textAnchor="middle" fontSize="12" fontWeight="700" fill="#0B1F3A" fontFamily="Plus Jakarta Sans, sans-serif">IR Sensor · Push Button</text>

        {/* Center: ESP32 */}
        <rect x="260" y="58" width="190" height="170" rx="12" fill="#0B1F3A" />
        <text x="355" y="105" textAnchor="middle" fontSize="15" fontWeight="700" fill="#FFFFFF" fontFamily="Plus Jakarta Sans, sans-serif">ESP32 Controller</text>
        <text x="355" y="128" textAnchor="middle" fontSize="10.5" fill="#99F6E4" fontFamily="JetBrains Mono, monospace">NVS Local Schedule</text>
        <text x="355" y="148" textAnchor="middle" fontSize="10" fill="#CBD5E1" fontFamily="DM Sans, sans-serif">Window Validation</text>
        <text x="355" y="166" textAnchor="middle" fontSize="10" fill="#CBD5E1" fontFamily="DM Sans, sans-serif">Debounce &amp; Pickup Logic</text>
        <text x="355" y="192" textAnchor="middle" fontSize="10" fill="#99F6E4" fontFamily="JetBrains Mono, monospace">HTTPS + Bearer Token</text>

        {/* Bottom Outputs under ESP32 */}
        <rect x="260" y="246" width="190" height="42" rx="8" fill="#F0FDFA" stroke="#0D9488" />
        <text x="355" y="271" textAnchor="middle" fontSize="11.5" fontWeight="600" fill="#0F766E" fontFamily="Plus Jakarta Sans, sans-serif">OLED · Servo · Buzzer · LED</text>

        {/* Right Top: Express Bridge */}
        <rect x="515" y="58" width="155" height="76" rx="10" fill="#FFFFFF" stroke="#0D9488" strokeWidth="1.5" />
        <text x="592" y="90" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="#0B1F3A" fontFamily="Plus Jakarta Sans, sans-serif">Express API</text>
        <text x="592" y="108" textAnchor="middle" fontSize="10" fill="#475569" fontFamily="DM Sans, sans-serif">Device Auth &amp; ACK Queue</text>

        {/* Right Bottom: Firebase */}
        <rect x="515" y="152" width="155" height="76" rx="10" fill="#FFFFFF" stroke="#1D4373" strokeWidth="1.5" />
        <text x="592" y="184" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="#0B1F3A" fontFamily="Plus Jakarta Sans, sans-serif">Firebase Cloud</text>
        <text x="592" y="202" textAnchor="middle" fontSize="10" fill="#475569" fontFamily="DM Sans, sans-serif">Firestore · Auth · Rules</text>

        {/* Far Right: Web Dashboard */}
        <rect x="720" y="94" width="140" height="100" rx="10" fill="#F8FAFC" stroke="#0B1F3A" strokeWidth="1.5" />
        <text x="790" y="138" textAnchor="middle" fontSize="13" fontWeight="700" fill="#0B1F3A" fontFamily="Plus Jakarta Sans, sans-serif">MediTrack Web</text>
        <text x="790" y="156" textAnchor="middle" fontSize="10" fill="#475569" fontFamily="DM Sans, sans-serif">Admin Console</text>
        <text x="790" y="172" textAnchor="middle" fontSize="10" fill="#0D9488" fontFamily="DM Sans, sans-serif">Live / Demo Modes</text>

        {/* Connectors */}
        <line x1="200" y1="59" x2="256" y2="95" stroke="#0D9488" strokeWidth="2" markerEnd="url(#arrowHead)" />
        <line x1="200" y1="135" x2="256" y2="135" stroke="#0D9488" strokeWidth="2" markerEnd="url(#arrowHead)" />
        <line x1="200" y1="206" x2="256" y2="185" stroke="#0D9488" strokeWidth="2" markerEnd="url(#arrowHead)" />
        <line x1="355" y1="228" x2="355" y2="242" stroke="#0D9488" strokeWidth="2" markerEnd="url(#arrowHead)" />
        <line x1="450" y1="106" x2="511" y2="96" stroke="#0D9488" strokeWidth="2" markerEnd="url(#arrowHead)" />
        <line x1="511" y1="116" x2="454" y2="126" stroke="#0D9488" strokeWidth="2" markerEnd="url(#arrowHead)" />
        <line x1="592" y1="134" x2="592" y2="148" stroke="#0D9488" strokeWidth="2" markerEnd="url(#arrowHead)" />
        <line x1="670" y1="96" x2="716" y2="126" stroke="#0D9488" strokeWidth="2" markerEnd="url(#arrowHead)" />
        <line x1="670" y1="186" x2="716" y2="160" stroke="#0D9488" strokeWidth="2" markerEnd="url(#arrowHead)" />
      </svg>
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
      <div className="lg:col-span-5 rounded-xl overflow-hidden border border-slate-200 bg-slate-100 min-h-[240px]">
        <SafeImage
          src={MEDIA_ASSETS.rfidTap}
          alt="User tapping white RFID card onto MediTrack smart dispenser reader pad"
          fallbackLabel="RFID Authorization Flow"
          className="w-full h-full object-cover"
        />
      </div>
      <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h3 className="font-display text-lg font-semibold text-navy-900">Design Isolation Principles</h3>
        <div className="space-y-3 text-sm text-slate-600 leading-relaxed">
          <p>
            <strong className="text-navy-900">Separate RTC &amp; Schedule State:</strong> Reminder updates write only to the versioned schedule record. The firmware never resets DS3231 date/time during sync or reboot.
          </p>
          <p>
            <strong className="text-navy-900">Acknowledged Sync Only:</strong> The backend keeps status as SYNC_PENDING until the ESP32 explicitly posts its applied scheduleVersion via POST /api/device/ack.
          </p>
          <p>
            <strong className="text-navy-900">Zero Public Secret Exposure:</strong> Device authentication tokens live only on the backend environment and inside firmware configuration; admin access uses verified Google Sign-In and hardened security rules.
          </p>
        </div>
      </div>
    </div>
  </div>
);

export const WorkingPrinciplePage: React.FC = () => (
  <div className="space-y-6">
    <div>
      <h2 className="font-display text-2xl font-bold text-navy-900">Working Principle</h2>
      <p className="text-sm text-slate-600 mt-1">
        Step-by-step sequence from remote schedule adjustment to pickup detection and alert shutdown.
      </p>
    </div>

    <div className="space-y-4">
      {WORKING_STEPS.map((item) => (
        <div key={item.step} className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row gap-4">
          <div className="w-10 h-10 rounded-lg bg-navy-900 text-white font-mono text-sm font-bold flex items-center justify-center shrink-0">
            {item.step}
          </div>
          <div>
            <h3 className="font-display text-base font-semibold text-navy-900">{item.title}</h3>
            <p className="text-sm text-slate-600 leading-relaxed mt-1.5">{item.description}</p>
          </div>
        </div>
      ))}
    </div>
  </div>
);

export const CircuitDiagramPage: React.FC = () => (
  <div className="space-y-6">
    <div>
      <h2 className="font-display text-2xl font-bold text-navy-900">Circuit Diagram &amp; Pin Configuration</h2>
      <p className="text-sm text-slate-600 mt-1">
        Exact ESP32 GPIO assignments preserving I2C bus sharing, 3.3V RFID power, and external 5V servo supply.
      </p>
    </div>

    <CircuitDiagramSvg />

    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-200">
        <h3 className="font-display text-base font-semibold text-navy-900">Complete ESP32 Wiring Table</h3>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
              <th className="py-3 px-6">Module</th>
              <th className="py-3 px-4">Module Pin</th>
              <th className="py-3 px-4">ESP32 GPIO</th>
              <th className="py-3 px-4">Power Rail</th>
              <th className="py-3 px-6">Interface</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {PIN_CONNECTIONS.map((row) => (
              <tr key={`${row.module}-${row.pin}`} className="hover:bg-slate-50/60">
                <td className="py-3 px-6 font-semibold text-navy-900 whitespace-nowrap">{row.module}</td>
                <td className="py-3 px-4 text-slate-700 whitespace-nowrap">{row.pin}</td>
                <td className="py-3 px-4 font-mono text-xs text-teal-700 font-semibold whitespace-nowrap">{row.gpio}</td>
                <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">{row.power}</td>
                <td className="py-3 px-6 text-xs font-mono text-slate-500 whitespace-nowrap">{row.protocol}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>

    <div className="bg-amber-50 border border-amber-200 rounded-xl p-5 text-xs text-amber-900 leading-relaxed space-y-1.5">
      <p className="font-semibold">Electrical Safety Reminders</p>
      <p>1. Power the MFRC522 RFID reader strictly from 3.3V. Connecting 5V can permanently damage the module.</p>
      <p>2. Power the SG90/MG90S servo from a separate regulated 5V supply and connect its GND to the ESP32 GND (common ground).</p>
      <p>3. Connect a 220Ω–330Ω current-limiting resistor in series with the Status LED on GPIO 26.</p>
    </div>
  </div>
);

export const AboutProjectPage: React.FC = () => (
  <div className="space-y-6">
    <div>
      <h2 className="font-display text-2xl font-bold text-navy-900">About MediTrack</h2>
      <p className="text-sm text-slate-600 mt-1">
        Academic outcomes, advantages, applications, future scope, and testing placeholders.
      </p>
    </div>

    <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
      <h3 className="font-display text-lg font-semibold text-navy-900">Results and Discussion (Bench Verification Placeholder)</h3>
      <p className="text-sm text-slate-600 leading-relaxed">
        No fabricated hardware test measurements are presented here. Record actual bench results after flashing
        <span className="font-mono text-navy-900 mx-1">firmware/meditrack_esp32.ino</span>
        and running the hardware verification checklist:
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-2 text-xs">
        {[
          'Schedule sync round-trip latency (seconds): [Pending bench measurement]',
          'RFID acceptance accuracy across 3 slots: [Pending bench measurement]',
          'IR sensor threshold distance & polarity: [Pending calibration]',
          'Offline RTC drift over 24 hours: [Pending observation]',
          'Manual button debounce response: [Pending test]',
          'Servo 0° / 90° mechanical clearance: [Pending check]',
        ].map((item) => (
          <div key={item} className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-slate-600">
            {item}
          </div>
        ))}
      </div>
    </section>

    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-2.5">
        <h3 className="font-display text-base font-semibold text-navy-900">Advantages</h3>
        <ul className="space-y-1.5 text-sm text-slate-600 list-disc list-inside">
          <li>Remote time updates with confirmed hardware acknowledgement.</li>
          <li>Offline autonomy via DS3231 RTC and NVS storage.</li>
          <li>Physical manual override independent of Wi-Fi.</li>
          <li>Clear separation of Demo and Live telemetry modes.</li>
        </ul>
      </section>

      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-2.5">
        <h3 className="font-display text-base font-semibold text-navy-900">Applications</h3>
        <ul className="space-y-1.5 text-sm text-slate-600 list-disc list-inside">
          <li>Home elderly care and daily chronic-medication routines.</li>
          <li>Assisted-living facilities needing timestamped dispensing logs.</li>
          <li>Academic IoT demonstrations combining RFID, RTC, and cloud sync.</li>
        </ul>
      </section>

      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-2.5">
        <h3 className="font-display text-base font-semibold text-navy-900">Future Scope</h3>
        <ul className="space-y-1.5 text-sm text-slate-600 list-disc list-inside">
          <li>Multi-compartment rotary or linear tray for separate pills.</li>
          <li>Load-cell or optical pill counting verification.</li>
          <li>Caregiver push/SMS escalation for missed reminder windows.</li>
          <li>Battery-backed enclosure with charging indicator telemetry.</li>
        </ul>
      </section>
    </div>

    <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-2">
      <h3 className="font-display text-lg font-semibold text-navy-900">Conclusion</h3>
      <p className="text-sm text-slate-600 leading-relaxed max-w-4xl">
        MediTrack demonstrates how embedded reliability and modern cloud web architecture can work together cleanly.
        By isolating DS3231 RTC timekeeping from remote schedule updates, requiring explicit ESP32 acknowledgements,
        restricting RFID management to verified administrators, and maintaining a debounced offline manual override,
        the platform establishes a dependable foundation for practical healthcare IoT prototyping.
      </p>
    </section>
  </div>
);
