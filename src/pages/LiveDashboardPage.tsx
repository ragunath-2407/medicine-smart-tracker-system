import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlarmClock,
  ArrowRight,
  Bell,
  Box,
  Clock,
  CreditCard,
  Eye,
  Hand,
  Lightbulb,
  RefreshCw,
  RotateCcw,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { PageId } from '../types/meditrack';
import { useMediTrack } from '../context/MediTrackContext';
import {
  computeReminderState,
  formatIsoShort,
  formatTime12,
  isTelemetryFresh,
} from '../lib/timeUtils';
import { StatusLabel, StatusTone } from '../components/StatusPrimitives';

export const LiveDashboardPage: React.FC<{ onNavigate: (page: PageId) => void }> = ({ onNavigate }) => {
  const {
    deviceId,
    mode,
    isAdmin,
    schedule,
    deviceStatus,
    events,
    isDeviceEffectivelyOnline,
    demoOnline,
    setDemoOnline,
    demoTriggerReminder,
    demoScanRfid,
    demoPressManualButton,
    demoTriggerIrPickup,
    demoResetSimulation,
    refreshBridge,
    signInAdmin,
  } = useMediTrack();

  const computed = useMemo(() => computeReminderState(schedule), [schedule]);
  const telemetryFresh = mode === 'demo' ? demoOnline : isTelemetryFresh(deviceStatus.lastSeen);

  // Aggregate event breakdown for Recharts
  const chartData = useMemo(() => {
    const counts: Record<string, number> = {
      Reminders: 0,
      'RFID OK': 0,
      'RFID Denied': 0,
      'Manual Open': 0,
      'IR Pickup': 0,
      Sync: 0,
    };
    for (const evt of events) {
      const t = evt.eventType.toLowerCase();
      if (t.includes('reminder started')) counts.Reminders += 1;
      else if (t.includes('correct rfid')) counts['RFID OK'] += 1;
      else if (t.includes('wrong rfid') || t.includes('rejected')) counts['RFID Denied'] += 1;
      else if (t.includes('push button') || t.includes('manual')) counts['Manual Open'] += 1;
      else if (t.includes('ir pickup')) counts['IR Pickup'] += 1;
      else if (t.includes('schedule')) counts.Sync += 1;
    }
    return Object.entries(counts).map(([name, count]) => ({ name, count }));
  }, [events]);

  const syncTone: StatusTone =
    schedule.syncStatus === 'SYNC_SUCCESS'
      ? 'green'
      : schedule.syncStatus === 'SYNC_ERROR'
        ? 'red'
        : 'yellow';

  const syncLabel =
    schedule.syncStatus === 'SYNC_SUCCESS'
      ? `SYNC SUCCESS (v${schedule.acknowledgedVersion})`
      : schedule.syncStatus === 'SYNC_ERROR'
        ? 'SYNC ERROR'
        : isDeviceEffectivelyOnline
          ? `SYNC PENDING (v${schedule.scheduleVersion})`
          : `DEVICE OFFLINE · SYNC PENDING`;

  const displayBoxTone: StatusTone =
    deviceStatus.boxStatus === 'OPEN'
      ? 'teal'
      : deviceStatus.boxStatus === 'CLOSED'
        ? 'green'
        : 'grey';

  const displayIrTone: StatusTone =
    deviceStatus.irState === 'DETECTED'
      ? 'yellow'
      : deviceStatus.irState === 'CLEAR'
        ? 'green'
        : 'grey';

  const buzzerTone: StatusTone =
    deviceStatus.buzzerStatus === 'ON'
      ? 'red'
      : deviceStatus.buzzerStatus === 'OFF'
        ? 'grey'
        : 'grey';

  const ledTone: StatusTone =
    deviceStatus.ledStatus === 'ON'
      ? 'green'
      : deviceStatus.ledStatus === 'OFF'
        ? 'grey'
        : 'grey';

  if (mode === 'live' && !isAdmin) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 sm:p-10 text-center max-w-xl mx-auto my-8">
        <div className="w-12 h-12 rounded-xl bg-navy-900 text-white flex items-center justify-center mx-auto mb-4">
          <Wifi className="w-6 h-6" />
        </div>
        <h2 className="font-display text-xl font-bold text-navy-900">
          Administrator Sign-In Required for Live Telemetry
        </h2>
        <p className="text-sm text-slate-600 mt-2 leading-relaxed">
          Live ESP32 telemetry, device status, and Firestore schedules are protected and visible only to verified administrators.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => void signInAdmin()}
            className="px-5 py-2.5 text-sm font-semibold text-white bg-navy-900 hover:bg-navy-800 rounded-lg transition-colors cursor-pointer"
          >
            Sign In with Google
          </button>
          <button
            type="button"
            onClick={() => onNavigate('reminders')}
            className="px-5 py-2.5 text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
          >
            View Schedule
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Intro & Quick Refresh */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-navy-900">
            Live IoT Operations Overview
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Device <span className="font-mono font-medium text-navy-900">{deviceId}</span>
            <span className="mx-2 text-slate-300">·</span>
            Asia/Kolkata (IST)
            <span className="mx-2 text-slate-300">·</span>
            {telemetryFresh ? 'Recent telemetry received' : 'No recent telemetry'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {mode === 'live' && (
            <button
              type="button"
              onClick={() => void refreshBridge()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-navy-900 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh Status
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('reminders')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg cursor-pointer whitespace-nowrap"
          >
            <AlarmClock className="w-3.5 h-3.5" />
            Edit Reminders
          </button>
        </div>
      </div>

      {/* Interactive Demo Controls (shown ONLY in DEMO MODE) */}
      {mode === 'demo' && (
        <section className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="font-display text-sm font-bold text-navy-900">
                Interactive Demo Simulator
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Simulate real ESP32 hardware events: reminder triggers, RFID validation, manual button override, IR pickup closing, and offline reconnection.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setDemoOnline(!demoOnline)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer whitespace-nowrap ${
                  demoOnline
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100'
                    : 'bg-red-50 border-red-200 text-red-800 hover:bg-red-100'
                }`}
              >
                {demoOnline ? 'Simulate Wi-Fi Drop' : 'Reconnect ESP32'}
              </button>
              <button
                type="button"
                onClick={demoResetSimulation}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-3 border-t border-slate-100">
            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                1. Trigger Reminder Window
              </p>
              <div className="flex flex-wrap gap-1.5">
                {(['morning', 'afternoon', 'night'] as const).map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => demoTriggerReminder(slot)}
                    className="px-2.5 py-1.5 text-xs font-medium bg-navy-900 text-white rounded-md hover:bg-navy-800 cursor-pointer capitalize whitespace-nowrap"
                  >
                    {slot}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                2. Scan RFID Card
              </p>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => demoScanRfid('50 19 06 53')}
                  className="px-2.5 py-1.5 text-xs font-medium bg-teal-600 text-white rounded-md hover:bg-teal-700 cursor-pointer whitespace-nowrap"
                >
                  Morning Card
                </button>
                <button
                  type="button"
                  onClick={() => demoScanRfid('A0 6E 56 55')}
                  className="px-2.5 py-1.5 text-xs font-medium bg-teal-600 text-white rounded-md hover:bg-teal-700 cursor-pointer whitespace-nowrap"
                >
                  Afternoon Card
                </button>
                <button
                  type="button"
                  onClick={() => demoScanRfid('0C E2 57 5E')}
                  className="px-2.5 py-1.5 text-xs font-medium bg-teal-600 text-white rounded-md hover:bg-teal-700 cursor-pointer whitespace-nowrap"
                >
                  Night Card
                </button>
                <button
                  type="button"
                  onClick={() => demoScanRfid('DE AD BE EF')}
                  className="px-2.5 py-1.5 text-xs font-medium bg-red-50 text-red-700 border border-red-200 rounded-md hover:bg-red-100 cursor-pointer whitespace-nowrap"
                >
                  Wrong Card
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                3. Manual Override &amp; IR Pickup
              </p>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={demoPressManualButton}
                  className="px-2.5 py-1.5 text-xs font-medium bg-white border border-slate-300 text-navy-900 rounded-md hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                >
                  Push Button Open
                </button>
                <button
                  type="button"
                  onClick={demoTriggerIrPickup}
                  className="px-2.5 py-1.5 text-xs font-medium bg-amber-600 text-white rounded-md hover:bg-amber-700 cursor-pointer whitespace-nowrap"
                >
                  IR Pickup (Close)
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Device Status Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-slate-500">ESP32 Connection</span>
            {isDeviceEffectivelyOnline ? (
              <Wifi className="w-4 h-4 text-emerald-600" />
            ) : (
              <WifiOff className="w-4 h-4 text-red-600" />
            )}
          </div>
          <p className="font-display text-xl font-bold text-navy-900">
            {isDeviceEffectivelyOnline ? 'ONLINE' : 'OFFLINE'}
          </p>
          <p className="text-xs text-slate-500 mt-1.5 font-mono">
            Wi-Fi: {deviceStatus.wifiStatus}
            {typeof deviceStatus.wifiRssi === 'number' && isDeviceEffectivelyOnline ? ` · ${deviceStatus.wifiRssi} dBm` : ''}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-slate-500">DS3231 RTC Clock</span>
            <Clock className="w-4 h-4 text-teal-700" />
          </div>
          <p className="font-mono text-xl font-bold text-navy-900 tabular-nums">
            {deviceStatus.rtcTime || 'NO DATA'}
          </p>
          <p className="text-xs text-slate-500 mt-1.5 font-mono">
            Date: {deviceStatus.rtcDate || '—'} · Heartbeat: {telemetryFresh ? formatIsoShort(deviceStatus.lastSeen) : 'No recent data'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-slate-500">Schedule Sync Status</span>
            <RefreshCw className="w-4 h-4 text-slate-500" />
          </div>
          <div className="mt-0.5">
            <StatusLabel tone={syncTone} label={syncLabel} liveDot={isDeviceEffectivelyOnline && schedule.syncStatus === 'SYNC_SUCCESS'} />
          </div>
          <p className="text-xs text-slate-500 mt-2 font-mono tabular-nums">
            Saved v{schedule.scheduleVersion} · ACK v{schedule.acknowledgedVersion}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-slate-500">Reminder Window</span>
            <AlarmClock className="w-4 h-4 text-navy-900" />
          </div>
          <p className="font-display text-lg font-bold text-navy-900">
            {computed.activeLabel ? `${computed.activeLabel} Active` : computed.nextLabel ? `Next: ${computed.nextLabel}` : 'Disabled'}
          </p>
          <p className="text-xs text-slate-500 mt-1.5 font-mono tabular-nums">
            {computed.activeWindowEndsAt
              ? `Ends at ${computed.activeWindowEndsAt} IST`
              : computed.nextTimeLabel
                ? `${computed.nextTimeLabel} IST`
                : 'Enable a slot in Reminders'}
          </p>
        </div>
      </section>

      {/* Hardware Component Cards — Separate card per component */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg font-semibold text-navy-900">
            Hardware Component Status
          </h3>
          <button
            type="button"
            onClick={() => onNavigate('monitoring')}
            className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800 cursor-pointer whitespace-nowrap"
          >
            Detailed Telemetry
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* RFID Card */}
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-navy-900" />
                <span className="font-display text-sm font-semibold text-navy-900">MFRC522 RFID Reader</span>
              </div>
              <StatusLabel
                tone={deviceStatus.rfidStatus === 'READY' ? 'green' : deviceStatus.rfidStatus === 'ERROR' ? 'red' : 'grey'}
                label={deviceStatus.rfidStatus}
              />
            </div>
            <p className="text-xs text-slate-500">Last Scanned UID</p>
            <p className="font-mono text-base font-semibold text-navy-900 mt-0.5 tabular-nums">
              {deviceStatus.lastScannedUid || 'No scan recorded'}
            </p>
            <p className="text-xs text-slate-600 mt-2">
              Result: <span className="font-medium">{deviceStatus.lastScanResult || '—'}</span>
            </p>
          </div>

          {/* Servo / Box Card */}
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Box className="w-4 h-4 text-navy-900" />
                <span className="font-display text-sm font-semibold text-navy-900">Servo &amp; Storage Box</span>
              </div>
              <StatusLabel tone={displayBoxTone} label={`BOX: ${deviceStatus.boxStatus}`} />
            </div>
            <p className="text-xs text-slate-500">Confirmed Angle · Command State</p>
            <p className="font-mono text-base font-semibold text-navy-900 mt-0.5 tabular-nums">
              {typeof deviceStatus.servoAngle === 'number' ? `${deviceStatus.servoAngle}°` : '—'}
              <span className="text-xs font-normal text-slate-500 ml-2">
                ({deviceStatus.servoCommandStatus || 'IDLE'})
              </span>
            </p>
            <p className="text-xs text-slate-600 mt-2">
              Open Method: <span className="font-medium">{deviceStatus.openMethod || 'NONE'}</span>
            </p>
          </div>

          {/* IR Sensor Card */}
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Eye className="w-4 h-4 text-navy-900" />
                <span className="font-display text-sm font-semibold text-navy-900">IR Pickup Sensor</span>
              </div>
              <StatusLabel tone={displayIrTone} label={deviceStatus.irState} />
            </div>
            <p className="text-xs text-slate-500">Raw Digital Value (GPIO 32)</p>
            <p className="font-mono text-base font-semibold text-navy-900 mt-0.5 tabular-nums">
              {typeof deviceStatus.irValue === 'number' ? `Digital ${deviceStatus.irValue}` : 'NO DATA'}
            </p>
            <p className="text-xs text-slate-500 mt-2">
              Detects pickup activity only (does not verify dose).
            </p>
          </div>

          {/* Buzzer Card — Separate */}
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-navy-900" />
                <span className="font-display text-sm font-semibold text-navy-900">Buzzer (GPIO 33)</span>
              </div>
              <StatusLabel tone={buzzerTone} label={`BUZZER: ${deviceStatus.buzzerStatus}`} liveDot={deviceStatus.buzzerStatus === 'ON'} />
            </div>
            <div className="text-xs text-slate-600 space-y-1 font-mono">
              <p>Last ON: {deviceStatus.lastBuzzerOn || '—'}</p>
              <p>Last OFF: {deviceStatus.lastBuzzerOff || '—'}</p>
            </div>
          </div>

          {/* LED Card — Separate */}
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Lightbulb className="w-4 h-4 text-navy-900" />
                <span className="font-display text-sm font-semibold text-navy-900">Status LED (GPIO 26)</span>
              </div>
              <StatusLabel tone={ledTone} label={`LED LIGHT: ${deviceStatus.ledStatus}`} liveDot={deviceStatus.ledStatus === 'ON'} />
            </div>
            <div className="text-xs text-slate-600 space-y-1 font-mono">
              <p>Last ON: {deviceStatus.lastLedOn || '—'}</p>
              <p>Last OFF: {deviceStatus.lastLedOff || '—'}</p>
            </div>
          </div>

          {/* Push Button Card */}
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Hand className="w-4 h-4 text-navy-900" />
                <span className="font-display text-sm font-semibold text-navy-900">Push Button (GPIO 25)</span>
              </div>
              <StatusLabel tone="navy" label="MANUAL OVERRIDE" />
            </div>
            <p className="text-xs text-slate-500">Last Physical Button Event</p>
            <p className="text-xs font-mono font-medium text-navy-900 mt-1">
              {deviceStatus.lastPushButtonEvent || 'No manual event recorded'}
            </p>
            <p className="text-xs text-slate-500 mt-2">
              Works independently of RFID and Wi-Fi connectivity.
            </p>
          </div>
        </div>
      </section>

      {/* Bottom Row: Configured Schedule Summary + Event Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="font-display text-base font-semibold text-navy-900 mb-4">
            Daily Reminder Schedule
          </h3>
          <div className="divide-y divide-slate-100">
            {[
              { label: 'Morning', hour: schedule.morningHour, min: schedule.morningMinute, enabled: schedule.morningEnabled },
              { label: 'Afternoon', hour: schedule.afternoonHour, min: schedule.afternoonMinute, enabled: schedule.afternoonEnabled },
              { label: 'Night', hour: schedule.nightHour, min: schedule.nightMinute, enabled: schedule.nightEnabled },
            ].map((slot) => (
              <div key={slot.label} className="py-3.5 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-navy-900">{slot.label}</p>
                  <p className="text-xs text-slate-500">
                    Access window: {schedule.accessWindowMinutes} min
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-mono text-base font-semibold text-navy-900 tabular-nums">
                    {formatTime12(slot.hour, slot.min)}
                  </p>
                  <StatusLabel
                    tone={slot.enabled && schedule.reminderEnabled ? 'green' : 'grey'}
                    label={slot.enabled && schedule.reminderEnabled ? 'Enabled' : 'Disabled'}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-display text-base font-semibold text-navy-900">
                Recorded Event Activity
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Distribution of logged hardware and synchronization events
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="text-xs font-semibold text-teal-700 hover:text-teal-800 whitespace-nowrap cursor-pointer"
            >
              Full History
            </button>
          </div>
          {events.length === 0 ? (
            <div className="flex-1 min-h-[200px] flex items-center justify-center text-sm text-slate-500 bg-slate-50 rounded-lg border border-dashed border-slate-200">
              No hardware events recorded yet.
            </div>
          ) : (
            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#E2E8F0',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="count" fill="#0D9488" radius={[6, 6, 0, 0]} maxBarSize={42} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
