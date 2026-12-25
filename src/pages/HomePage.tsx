import React from 'react';
import { ArrowRight, Clock, Cpu, Lock, Radio, ShieldCheck } from 'lucide-react';
import { PageId } from '../types/meditrack';
import { HARDWARE_COMPONENTS, MEDIA_ASSETS, TECH_STACK } from '../data/projectData';
import { MediTrackLogo, SafeImage } from '../components/StatusPrimitives';
import { useMediTrack } from '../context/MediTrackContext';

export const HomePage: React.FC<{ onNavigate: (page: PageId) => void }> = ({ onNavigate }) => {
  const { deviceId } = useMediTrack();
  const highlights = [
    {
      icon: Clock,
      title: 'Two-Way Schedule Sync',
      text: 'Update Morning, Afternoon, or Night times remotely and track explicit ESP32 acknowledgement before confirming SYNC SUCCESS.',
    },
    {
      icon: Lock,
      title: 'Windowed RFID Control',
      text: 'Morning, Afternoon, and Night cards are validated strictly against their assigned active reminder window.',
    },
    {
      icon: Cpu,
      title: 'Autonomous Offline Operation',
      text: 'DS3231 RTC and local NVS schedule storage keep dispensing on time even when Wi-Fi or the browser is closed.',
    },
    {
      icon: ShieldCheck,
      title: 'Independent Manual Override',
      text: 'A debounced physical push button opens the box when a card is unavailable, while IR pickup detection completes closure.',
    },
  ];

  return (
    <div className="space-y-12">
      {/* Hero Split */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-6 p-7 sm:p-10 lg:p-12 flex flex-col justify-center">
            <div className="mb-5">
              <MediTrackLogo />
            </div>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-[2.6rem] font-bold tracking-tight text-navy-900 leading-[1.12] [text-wrap:balance]">
              Intelligent Medicine Reminder and Dispensing System
            </h1>
            <p className="mt-4 text-sm sm:text-base text-slate-600 leading-relaxed max-w-xl">
              An ESP32-powered medical IoT platform integrating a DS3231 real-time clock, MFRC522 RFID
              authorization, servo-driven sliding compartment, IR pickup sensing, OLED feedback, and
              cloud-synchronized scheduling in Asia/Kolkata time.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('dashboard')}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-navy-900 hover:bg-navy-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                Live Dashboard
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('overview')}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-teal-700 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                Explore Project
              </button>
            </div>
            <div className="mt-8 pt-6 border-t border-slate-100 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500">
              <span>Device ID: {deviceId}</span>
              <span aria-hidden="true">·</span>
              <span>Timezone: Asia/Kolkata (IST)</span>
              <span aria-hidden="true">·</span>
              <span>Hardware: ESP32 + DS3231 + MFRC522</span>
            </div>
          </div>

          <div className="lg:col-span-6 bg-slate-100 min-h-[280px] lg:min-h-full relative overflow-hidden">
            <SafeImage
              src={MEDIA_ASSETS.heroDispenser}
              alt="MediTrack smart medicine dispenser prototype with OLED display, sliding tray, and RFID tap pad"
              fallbackLabel="MediTrack Smart Medicine Dispenser"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* Project Highlights */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-2xl font-bold text-navy-900">Key Engineering Capabilities</h2>
            <p className="text-sm text-slate-600 mt-1">
              Designed for reliable medication scheduling with explicit hardware-level verification.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('reminders')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-teal-700 hover:text-teal-800 cursor-pointer whitespace-nowrap"
          >
            Configure Reminders
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {highlights.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="bg-white border border-slate-200 rounded-xl p-6">
                <div className="w-9 h-9 rounded-lg bg-slate-100 text-navy-900 flex items-center justify-center mb-4">
                  <Icon className="w-4.5 h-4.5" />
                </div>
                <h3 className="font-display text-base font-semibold text-navy-900">{item.title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed mt-2">{item.text}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Hardware Snapshot */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-5 bg-slate-100 min-h-[260px]">
            <SafeImage
              src={MEDIA_ASSETS.esp32Assembly}
              alt="ESP32 prototype assembly with MFRC522 RFID reader, DS3231 RTC, OLED, servo, IR sensor, buzzer, button, and LED"
              fallbackLabel="ESP32 Hardware Assembly"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-4 mb-2">
                <h2 className="font-display text-xl font-bold text-navy-900">Hardware Components</h2>
                <button
                  type="button"
                  onClick={() => onNavigate('components')}
                  className="text-xs font-semibold text-teal-700 hover:text-teal-800 whitespace-nowrap cursor-pointer"
                >
                  View Full Specs
                </button>
              </div>
              <p className="text-sm text-slate-600 mb-5">
                Every module connects to dedicated ESP32 GPIOs with separate 5V servo power and 3.3V RFID logic.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
                {HARDWARE_COMPONENTS.map((comp) => (
                  <div key={comp.id} className="pb-2.5 border-b border-slate-100">
                    <p className="text-sm font-semibold text-navy-900">{comp.name}</p>
                    <p className="text-xs font-mono text-slate-500 mt-0.5">{comp.pins}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onNavigate('circuit')}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-navy-900 hover:text-teal-700 cursor-pointer whitespace-nowrap"
              >
                Inspect Circuit Diagram
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('monitoring')}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-navy-900 cursor-pointer whitespace-nowrap"
              >
                <Radio className="w-4 h-4" />
                Open Hardware Monitor
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Technology Stack */}
      <section className="space-y-4">
        <h2 className="font-display text-2xl font-bold text-navy-900">Technology Stack</h2>
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
          {TECH_STACK.map((row) => (
            <div key={row.group} className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-6">
              <span className="text-sm font-semibold text-navy-900 whitespace-nowrap">{row.group}</span>
              <span className="text-sm text-slate-600 sm:text-right">{row.items}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
