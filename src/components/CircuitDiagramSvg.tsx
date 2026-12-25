import React, { useState } from 'react';

interface CircuitNode {
  id: string;
  label: string;
  gpio: string;
  power: string;
  note: string;
}

const CIRCUIT_NODES: Record<string, CircuitNode> = {
  oled: {
    id: 'oled',
    label: '0.96" SSD1306 OLED Display',
    gpio: 'SDA → GPIO 21, SCL → GPIO 22',
    power: '3.3V & GND',
    note: 'Shares I2C bus (address 0x3C) with the DS3231 RTC module.',
  },
  rtc: {
    id: 'rtc',
    label: 'DS3231 Precision RTC',
    gpio: 'SDA → GPIO 21, SCL → GPIO 22',
    power: '3.3V & GND (+ CR2032 cell)',
    note: 'Maintains Asia/Kolkata time independently. Address 0x68.',
  },
  rfid: {
    id: 'rfid',
    label: 'MFRC522 RFID Reader',
    gpio: 'SS → 5, SCK → 18, MOSI → 23, MISO → 19, RST → 4',
    power: '3.3V ONLY (Do not connect 5V)',
    note: '13.56 MHz SPI authentication module for Morning, Afternoon, and Night cards.',
  },
  servo: {
    id: 'servo',
    label: 'Servo Motor (Sliding Box)',
    gpio: 'Signal → GPIO 13',
    power: 'Separate Regulated 5V + Common GND',
    note: '0° CLOSED position, 90° OPEN position. External 5V avoids ESP32 brownout.',
  },
  ir: {
    id: 'ir',
    label: 'IR Obstacle Sensor',
    gpio: 'OUT → GPIO 32',
    power: '3.3V–5V & GND',
    note: 'Detects medicine pickup motion near the open tray. Polarity configurable in Admin Settings.',
  },
  button: {
    id: 'button',
    label: 'Tactile Push Button',
    gpio: 'Pin → GPIO 25 to GND',
    power: 'Internal INPUT_PULLUP',
    note: 'Independent manual open override with software debounce. Works offline.',
  },
  buzzer: {
    id: 'buzzer',
    label: 'Active Piezo Buzzer',
    gpio: 'Signal (+) → GPIO 33',
    power: '3.3V / GND',
    note: 'Sounds during active reminder window until box closes after pickup.',
  },
  led: {
    id: 'led',
    label: 'Status Indicator LED',
    gpio: 'Anode → GPIO 26 (220Ω–330Ω resistor)',
    power: 'Series resistor to GND',
    note: 'Visual indicator driven independently from the buzzer.',
  },
};

export const CircuitDiagramSvg: React.FC = () => {
  const [selected, setSelected] = useState<string>('rfid');
  const active = CIRCUIT_NODES[selected];

  const boxClass = (id: string) =>
    `cursor-pointer transition-opacity ${selected === id ? 'opacity-100' : 'opacity-85 hover:opacity-100'}`;

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-base font-semibold text-navy-900">
            Interactive Wiring Schematic (Exact ESP32 Pinout)
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Select any hardware module in the diagram to inspect pin assignment and power rail rules.
          </p>
        </div>
        <span className="font-mono text-xs text-slate-500">I2C · SPI · PWM · GPIO</span>
      </div>

      <div className="p-4 sm:p-6 overflow-x-auto bg-slate-50/60">
        <svg
          viewBox="0 0 920 500"
          className="w-full min-w-[720px] h-auto"
          role="img"
          aria-label="MediTrack ESP32 wiring schematic"
        >
          {/* Background subtle grid */}
          <defs>
            <pattern id="medigrid" width="24" height="24" patternUnits="userSpaceOnUse">
              <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#E2E8F0" strokeWidth="0.6" />
            </pattern>
          </defs>
          <rect width="920" height="500" rx="8" fill="#FFFFFF" stroke="#E2E8F0" />
          <rect width="920" height="500" rx="8" fill="url(#medigrid)" />

          {/* Wire Paths */}
          {/* I2C bus (OLED + DS3231 -> GPIO 21, 22) */}
          <path d="M 240 100 L 350 100 L 350 190 L 375 190" fill="none" stroke="#0D9488" strokeWidth="2.5" />
          <path d="M 240 215 L 330 215 L 330 210 L 375 210" fill="none" stroke="#0D9488" strokeWidth="2.5" />
          <path d="M 240 118 L 330 118 L 330 210" fill="none" stroke="#0284C7" strokeWidth="2" strokeDasharray="5 3" />

          {/* SPI bus (MFRC522 -> GPIO 5, 18, 23, 19, 4) */}
          <path d="M 240 330 L 315 330 L 315 270 L 375 270" fill="none" stroke="#1D4373" strokeWidth="2.5" />
          <path d="M 240 350 L 335 350 L 335 292 L 375 292" fill="none" stroke="#0F766E" strokeWidth="2" />
          <path d="M 240 370 L 355 370 L 355 314 L 375 314" fill="none" stroke="#64748B" strokeWidth="2" />

          {/* Servo (GPIO 13 + Ext 5V) */}
          <path d="M 545 180 L 660 180 L 660 100 L 680 100" fill="none" stroke="#D97706" strokeWidth="2.5" />

          {/* IR Sensor (GPIO 32) */}
          <path d="M 545 225 L 680 225" fill="none" stroke="#0D9488" strokeWidth="2.5" />

          {/* Push Button (GPIO 25) */}
          <path d="M 545 275 L 645 275 L 645 315 L 680 315" fill="none" stroke="#1D4373" strokeWidth="2.5" />

          {/* Buzzer (GPIO 33) */}
          <path d="M 545 320 L 620 320 L 620 390 L 680 390" fill="none" stroke="#DC2626" strokeWidth="2.5" />

          {/* Status LED (GPIO 26) */}
          <path d="M 545 355 L 595 355 L 595 450 L 680 450" fill="none" stroke="#16A34A" strokeWidth="2.5" />

          {/* External 5V rail callout for Servo */}
          <rect x="680" y="138" width="210" height="34" rx="6" fill="#FEF3C7" stroke="#F59E0B" />
          <text x="785" y="159" textAnchor="middle" fontSize="11" fontWeight="600" fill="#92400E" fontFamily="DM Sans, sans-serif">
            External 5V Rail + Common GND
          </text>

          {/* Center MCU: ESP32 DevKit */}
          <g>
            <rect x="375" y="120" width="170" height="270" rx="12" fill="#0B1F3A" stroke="#132F55" strokeWidth="2" />
            <rect x="405" y="136" width="110" height="58" rx="6" fill="#132F55" stroke="#1D4373" />
            <text x="460" y="162" textAnchor="middle" fontSize="13" fontWeight="700" fill="#FFFFFF" fontFamily="Plus Jakarta Sans, sans-serif">
              ESP32 DevKit
            </text>
            <text x="460" y="180" textAnchor="middle" fontSize="10" fill="#99F6E4" fontFamily="JetBrains Mono, monospace">
              3.3V LOGIC · WI-FI
            </text>

            {/* Left pin labels */}
            <text x="387" y="194" fontSize="10" fill="#CCFBF1" fontFamily="JetBrains Mono, monospace">G21 SDA</text>
            <text x="387" y="214" fontSize="10" fill="#CCFBF1" fontFamily="JetBrains Mono, monospace">G22 SCL</text>
            <text x="387" y="274" fontSize="10" fill="#CBD5E1" fontFamily="JetBrains Mono, monospace">G5  SS</text>
            <text x="387" y="296" fontSize="10" fill="#CBD5E1" fontFamily="JetBrains Mono, monospace">G18/23/19</text>
            <text x="387" y="318" fontSize="10" fill="#CBD5E1" fontFamily="JetBrains Mono, monospace">G4  RST</text>

            {/* Right pin labels */}
            <text x="533" y="184" textAnchor="end" fontSize="10" fill="#FDE68A" fontFamily="JetBrains Mono, monospace">G13 PWM</text>
            <text x="533" y="229" textAnchor="end" fontSize="10" fill="#CCFBF1" fontFamily="JetBrains Mono, monospace">G32 IR</text>
            <text x="533" y="279" textAnchor="end" fontSize="10" fill="#CBD5E1" fontFamily="JetBrains Mono, monospace">G25 BTN</text>
            <text x="533" y="324" textAnchor="end" fontSize="10" fill="#FECACA" fontFamily="JetBrains Mono, monospace">G33 BUZ</text>
            <text x="533" y="359" textAnchor="end" fontSize="10" fill="#BBF7D0" fontFamily="JetBrains Mono, monospace">G26 LED</text>

            <text x="460" y="376" textAnchor="middle" fontSize="9.5" fill="#94A3B8" fontFamily="JetBrains Mono, monospace">
              COMMON GND
            </text>
          </g>

          {/* Left Modules */}
          <g className={boxClass('oled')} onClick={() => setSelected('oled')}>
            <rect x="30" y="64" width="210" height="74" rx="8" fill={selected === 'oled' ? '#F0FDFA' : '#F8FAFC'} stroke={selected === 'oled' ? '#0D9488' : '#CBD5E1'} strokeWidth={selected === 'oled' ? 2 : 1.2} />
            <text x="46" y="92" fontSize="12.5" fontWeight="700" fill="#0B1F3A" fontFamily="Plus Jakarta Sans, sans-serif">0.96&quot; OLED Display</text>
            <text x="46" y="111" fontSize="10.5" fill="#475569" fontFamily="JetBrains Mono, monospace">I2C 0x3C · SDA 21 / SCL 22</text>
            <text x="46" y="126" fontSize="10" fill="#0F766E" fontFamily="DM Sans, sans-serif">3.3V · SSD1306</text>
          </g>

          <g className={boxClass('rtc')} onClick={() => setSelected('rtc')}>
            <rect x="30" y="176" width="210" height="74" rx="8" fill={selected === 'rtc' ? '#F0FDFA' : '#F8FAFC'} stroke={selected === 'rtc' ? '#0D9488' : '#CBD5E1'} strokeWidth={selected === 'rtc' ? 2 : 1.2} />
            <text x="46" y="204" fontSize="12.5" fontWeight="700" fill="#0B1F3A" fontFamily="Plus Jakarta Sans, sans-serif">DS3231 Precision RTC</text>
            <text x="46" y="223" fontSize="10.5" fill="#475569" fontFamily="JetBrains Mono, monospace">I2C 0x68 · SDA 21 / SCL 22</text>
            <text x="46" y="238" fontSize="10" fill="#0F766E" fontFamily="DM Sans, sans-serif">Coin cell backup · IST Clock</text>
          </g>

          <g className={boxClass('rfid')} onClick={() => setSelected('rfid')}>
            <rect x="30" y="294" width="210" height="106" rx="8" fill={selected === 'rfid' ? '#F0FDFA' : '#F8FAFC'} stroke={selected === 'rfid' ? '#0D9488' : '#CBD5E1'} strokeWidth={selected === 'rfid' ? 2 : 1.2} />
            <text x="46" y="322" fontSize="12.5" fontWeight="700" fill="#0B1F3A" fontFamily="Plus Jakarta Sans, sans-serif">MFRC522 RFID Reader</text>
            <text x="46" y="341" fontSize="10" fill="#475569" fontFamily="JetBrains Mono, monospace">SS:5 SCK:18 MOSI:23</text>
            <text x="46" y="357" fontSize="10" fill="#475569" fontFamily="JetBrains Mono, monospace">MISO:19 RST:4</text>
            <text x="46" y="382" fontSize="10.5" fontWeight="600" fill="#B91C1C" fontFamily="DM Sans, sans-serif">3.3V POWER &amp; LOGIC ONLY</text>
          </g>

          {/* Right Modules */}
          <g className={boxClass('servo')} onClick={() => setSelected('servo')}>
            <rect x="680" y="64" width="210" height="64" rx="8" fill={selected === 'servo' ? '#FFFBEB' : '#F8FAFC'} stroke={selected === 'servo' ? '#D97706' : '#CBD5E1'} strokeWidth={selected === 'servo' ? 2 : 1.2} />
            <text x="696" y="90" fontSize="12.5" fontWeight="700" fill="#0B1F3A" fontFamily="Plus Jakarta Sans, sans-serif">Servo Motor (SG90)</text>
            <text x="696" y="109" fontSize="10.5" fill="#475569" fontFamily="JetBrains Mono, monospace">GPIO 13 · 0° / 90°</text>
          </g>

          <g className={boxClass('ir')} onClick={() => setSelected('ir')}>
            <rect x="680" y="192" width="210" height="64" rx="8" fill={selected === 'ir' ? '#F0FDFA' : '#F8FAFC'} stroke={selected === 'ir' ? '#0D9488' : '#CBD5E1'} strokeWidth={selected === 'ir' ? 2 : 1.2} />
            <text x="696" y="218" fontSize="12.5" fontWeight="700" fill="#0B1F3A" fontFamily="Plus Jakarta Sans, sans-serif">IR Pickup Sensor</text>
            <text x="696" y="237" fontSize="10.5" fill="#475569" fontFamily="JetBrains Mono, monospace">OUT → GPIO 32 (Digital)</text>
          </g>

          <g className={boxClass('button')} onClick={() => setSelected('button')}>
            <rect x="680" y="282" width="210" height="64" rx="8" fill={selected === 'button' ? '#EFF6FF' : '#F8FAFC'} stroke={selected === 'button' ? '#1D4373' : '#CBD5E1'} strokeWidth={selected === 'button' ? 2 : 1.2} />
            <text x="696" y="308" fontSize="12.5" fontWeight="700" fill="#0B1F3A" fontFamily="Plus Jakarta Sans, sans-serif">Push Button Override</text>
            <text x="696" y="327" fontSize="10.5" fill="#475569" fontFamily="JetBrains Mono, monospace">GPIO 25 ↔ GND (Pull-up)</text>
          </g>

          <g className={boxClass('buzzer')} onClick={() => setSelected('buzzer')}>
            <rect x="680" y="362" width="210" height="54" rx="8" fill={selected === 'buzzer' ? '#FEF2F2' : '#F8FAFC'} stroke={selected === 'buzzer' ? '#DC2626' : '#CBD5E1'} strokeWidth={selected === 'buzzer' ? 2 : 1.2} />
            <text x="696" y="386" fontSize="12.5" fontWeight="700" fill="#0B1F3A" fontFamily="Plus Jakarta Sans, sans-serif">Active Buzzer</text>
            <text x="696" y="403" fontSize="10.5" fill="#475569" fontFamily="JetBrains Mono, monospace">GPIO 33 → GND</text>
          </g>

          <g className={boxClass('led')} onClick={() => setSelected('led')}>
            <rect x="680" y="426" width="210" height="54" rx="8" fill={selected === 'led' ? '#F0FDF4' : '#F8FAFC'} stroke={selected === 'led' ? '#16A34A' : '#CBD5E1'} strokeWidth={selected === 'led' ? 2 : 1.2} />
            <text x="696" y="450" fontSize="12.5" fontWeight="700" fill="#0B1F3A" fontFamily="Plus Jakarta Sans, sans-serif">Status LED + Resistor</text>
            <text x="696" y="467" fontSize="10.5" fill="#475569" fontFamily="JetBrains Mono, monospace">GPIO 26 → 220Ω → GND</text>
          </g>
        </svg>
      </div>

      {/* Interactive inspector footer */}
      <div className="px-6 py-4 border-t border-slate-200 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="font-display text-sm font-semibold text-navy-900">{active.label}</p>
          <p className="text-xs text-slate-600 mt-0.5">{active.note}</p>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono text-slate-700 shrink-0">
          <span>{active.gpio}</span>
          <span aria-hidden="true" className="text-slate-300">·</span>
          <span className="text-teal-700 font-semibold">{active.power}</span>
        </div>
      </div>
    </div>
  );
};
