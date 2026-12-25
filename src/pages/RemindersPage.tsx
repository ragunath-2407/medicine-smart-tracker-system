import React, { useEffect, useMemo, useState } from 'react';
import { AlarmClock, CheckCircle2, Clock, Lock, RefreshCw, RotateCcw, Save, WifiOff } from 'lucide-react';
import { useMediTrack } from '../context/MediTrackContext';
import {
  computeReminderState,
  formatIsoShort,
  formatTime12,
  formatTimeInput,
  parseTimeInput,
} from '../lib/timeUtils';
import { StatusLabel } from '../components/StatusPrimitives';

export const RemindersPage: React.FC = () => {
  const {
    mode,
    isAdmin,
    schedule,
    deviceStatus,
    isDeviceEffectivelyOnline,
    syncActionPending,
    saveSchedule,
    resetScheduleToDefault,
    signInAdmin,
  } = useMediTrack();

  const [morningTime, setMorningTime] = useState(formatTimeInput(schedule.morningHour, schedule.morningMinute));
  const [morningEnabled, setMorningEnabled] = useState(schedule.morningEnabled);
  const [afternoonTime, setAfternoonTime] = useState(formatTimeInput(schedule.afternoonHour, schedule.afternoonMinute));
  const [afternoonEnabled, setAfternoonEnabled] = useState(schedule.afternoonEnabled);
  const [nightTime, setNightTime] = useState(formatTimeInput(schedule.nightHour, schedule.nightMinute));
  const [nightEnabled, setNightEnabled] = useState(schedule.nightEnabled);
  const [reminderEnabled, setReminderEnabled] = useState(schedule.reminderEnabled);
  const [accessWindowMinutes, setAccessWindowMinutes] = useState(schedule.accessWindowMinutes);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    setMorningTime(formatTimeInput(schedule.morningHour, schedule.morningMinute));
    setMorningEnabled(schedule.morningEnabled);
    setAfternoonTime(formatTimeInput(schedule.afternoonHour, schedule.afternoonMinute));
    setAfternoonEnabled(schedule.afternoonEnabled);
    setNightTime(formatTimeInput(schedule.nightHour, schedule.nightMinute));
    setNightEnabled(schedule.nightEnabled);
    setReminderEnabled(schedule.reminderEnabled);
    setAccessWindowMinutes(schedule.accessWindowMinutes);
  }, [schedule]);

  const computed = useMemo(() => computeReminderState(schedule), [schedule]);

  const canEdit = mode === 'demo' || isAdmin;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const m = parseTimeInput(morningTime);
    const a = parseTimeInput(afternoonTime);
    const n = parseTimeInput(nightTime);
    if (!m || !a || !n) {
      setFormError('Please select valid HH:MM times for all three reminders.');
      return;
    }
    const win = Math.max(1, Math.min(60, Math.round(Number(accessWindowMinutes) || 10)));
    await saveSchedule({
      morningHour: m.hour,
      morningMinute: m.minute,
      morningEnabled,
      afternoonHour: a.hour,
      afternoonMinute: a.minute,
      afternoonEnabled,
      nightHour: n.hour,
      nightMinute: n.minute,
      nightEnabled,
      reminderEnabled,
      accessWindowMinutes: win,
    });
  };

  const handleReset = async () => {
    setFormError(null);
    await resetScheduleToDefault();
  };

  const syncConfirmed =
    schedule.syncStatus === 'SYNC_SUCCESS' &&
    schedule.acknowledgedVersion === schedule.scheduleVersion;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-navy-900">
            Medicine Reminder Management
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Timezone: <span className="font-medium text-navy-900">Asia/Kolkata (IST)</span>
            <span className="mx-2 text-slate-300">·</span>
            Schedule updates never reset DS3231 RTC date or clock time.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg px-4 py-2 flex items-center gap-3">
          {syncConfirmed ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : isDeviceEffectivelyOnline ? (
            <RefreshCw className={`w-4 h-4 text-amber-600 shrink-0 ${syncActionPending ? 'animate-spin' : ''}`} />
          ) : (
            <WifiOff className="w-4 h-4 text-red-600 shrink-0" />
          )}
          <div>
            <p className="text-xs font-bold text-navy-900">
              {syncConfirmed
                ? 'SYNC SUCCESS'
                : !isDeviceEffectivelyOnline
                  ? 'DEVICE OFFLINE · SYNC PENDING'
                  : 'SYNC PENDING'}
            </p>
            <p className="text-[11px] font-mono text-slate-500 tabular-nums">
              Saved v{schedule.scheduleVersion} · ACK v{schedule.acknowledgedVersion}
            </p>
          </div>
        </div>
      </div>

      {/* Live Snapshot Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500 font-medium">Current Active Reminder</p>
          <p className="font-display text-lg font-bold text-navy-900 mt-1.5">
            {computed.activeLabel || 'None active now'}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {computed.activeWindowEndsAt
              ? `Window closes at ${computed.activeWindowEndsAt} IST`
              : 'Outside reminder access windows'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500 font-medium">Next Reminder</p>
          <p className="font-display text-lg font-bold text-navy-900 mt-1.5">
            {computed.nextLabel ? `${computed.nextLabel} (${computed.nextTimeLabel})` : 'All disabled'}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {computed.minutesUntilNext !== null
              ? `In ${Math.floor(computed.minutesUntilNext / 60)}h ${computed.minutesUntilNext % 60}m`
              : 'Enable at least one slot'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500 font-medium">Last Updated Time</p>
          <p className="font-mono text-sm font-semibold text-navy-900 mt-2 tabular-nums">
            {formatIsoShort(schedule.updatedAt)}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Last ACK: {formatIsoShort(schedule.lastAcknowledgedAt)}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500 font-medium">DS3231 RTC Clock (Separate)</p>
          <p className="font-mono text-sm font-semibold text-navy-900 mt-2 tabular-nums">
            {deviceStatus.rtcDate && deviceStatus.rtcTime
              ? `${deviceStatus.rtcDate} · ${deviceStatus.rtcTime}`
              : 'No recent RTC reading'}
          </p>
          <p className="text-xs text-teal-700 mt-1 font-medium">
            Isolated from schedule writes
          </p>
        </div>
      </div>

      {/* Main Editable Schedule Form */}
      <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <AlarmClock className="w-5 h-5 text-teal-700" />
            <div>
              <h3 className="font-display text-base font-semibold text-navy-900">
                Daily Dispensing Schedule
              </h3>
              <p className="text-xs text-slate-500">
                Changes save with a new version and wait for explicit ESP32 acknowledgement.
              </p>
            </div>
          </div>

          <label className="inline-flex items-center gap-2.5 text-sm font-medium text-navy-900 cursor-pointer">
            <input
              type="checkbox"
              checked={reminderEnabled}
              onChange={(e) => setReminderEnabled(e.target.checked)}
              disabled={!canEdit}
              className="w-4 h-4 accent-teal-600 rounded"
            />
            Master Reminders Enabled
          </label>
        </div>

        {!canEdit && (
          <div className="px-6 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-slate-700">
              <Lock className="w-4 h-4 text-slate-500" />
              <span>Administrator sign-in is required to edit live hardware schedules.</span>
            </div>
            <button
              type="button"
              onClick={() => void signInAdmin()}
              className="text-xs font-semibold text-teal-700 hover:text-teal-800 underline cursor-pointer"
            >
              Sign In with Google
            </button>
          </div>
        )}

        <div className="p-6 space-y-5">
          {formError && (
            <div className="px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Morning */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-display text-base font-semibold text-navy-900">Morning</h4>
                  <p className="text-xs text-slate-500 font-mono">Slot 1 · Default 08:00 AM</p>
                </div>
                <StatusLabel tone={morningEnabled && reminderEnabled ? 'green' : 'grey'} label={morningEnabled ? 'ON' : 'OFF'} />
              </div>
              <div>
                <label htmlFor="morning-time" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Reminder Time (IST)
                </label>
                <input
                  id="morning-time"
                  type="time"
                  value={morningTime}
                  onChange={(e) => setMorningTime(e.target.value)}
                  disabled={!canEdit}
                  className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 disabled:bg-slate-100"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Display: {(() => { const p = parseTimeInput(morningTime); return p ? formatTime12(p.hour, p.minute) : '—'; })()}
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={morningEnabled}
                  onChange={(e) => setMorningEnabled(e.target.checked)}
                  disabled={!canEdit}
                  className="w-4 h-4 accent-teal-600 rounded"
                />
                Enable Morning Reminder
              </label>
            </div>

            {/* Afternoon */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-display text-base font-semibold text-navy-900">Afternoon</h4>
                  <p className="text-xs text-slate-500 font-mono">Slot 2 · Default 03:30 PM</p>
                </div>
                <StatusLabel tone={afternoonEnabled && reminderEnabled ? 'green' : 'grey'} label={afternoonEnabled ? 'ON' : 'OFF'} />
              </div>
              <div>
                <label htmlFor="afternoon-time" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Reminder Time (IST)
                </label>
                <input
                  id="afternoon-time"
                  type="time"
                  value={afternoonTime}
                  onChange={(e) => setAfternoonTime(e.target.value)}
                  disabled={!canEdit}
                  className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 disabled:bg-slate-100"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Display: {(() => { const p = parseTimeInput(afternoonTime); return p ? formatTime12(p.hour, p.minute) : '—'; })()}
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={afternoonEnabled}
                  onChange={(e) => setAfternoonEnabled(e.target.checked)}
                  disabled={!canEdit}
                  className="w-4 h-4 accent-teal-600 rounded"
                />
                Enable Afternoon Reminder
              </label>
            </div>

            {/* Night */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-display text-base font-semibold text-navy-900">Night</h4>
                  <p className="text-xs text-slate-500 font-mono">Slot 3 · Default 08:00 PM</p>
                </div>
                <StatusLabel tone={nightEnabled && reminderEnabled ? 'green' : 'grey'} label={nightEnabled ? 'ON' : 'OFF'} />
              </div>
              <div>
                <label htmlFor="night-time" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Reminder Time (IST)
                </label>
                <input
                  id="night-time"
                  type="time"
                  value={nightTime}
                  onChange={(e) => setNightTime(e.target.value)}
                  disabled={!canEdit}
                  className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 disabled:bg-slate-100"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Display: {(() => { const p = parseTimeInput(nightTime); return p ? formatTime12(p.hour, p.minute) : '—'; })()}
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={nightEnabled}
                  onChange={(e) => setNightEnabled(e.target.checked)}
                  disabled={!canEdit}
                  className="w-4 h-4 accent-teal-600 rounded"
                />
                Enable Night Reminder
              </label>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="max-w-xs">
              <label htmlFor="access-window" className="block text-xs font-medium text-slate-700 mb-1.5">
                RFID Access Window (minutes after reminder time)
              </label>
              <input
                id="access-window"
                type="number"
                min={1}
                max={60}
                value={accessWindowMinutes}
                onChange={(e) => setAccessWindowMinutes(Number(e.target.value))}
                disabled={!canEdit}
                className="w-32 px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 disabled:bg-slate-100"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => void handleReset()}
                disabled={!canEdit || syncActionPending}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4" />
                Reset Schedule
              </button>
              <button
                type="submit"
                disabled={!canEdit || syncActionPending}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-navy-900 hover:bg-navy-800 rounded-lg transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                <Save className="w-4 h-4" />
                {syncActionPending ? 'Syncing...' : 'Save Changes'}
              </button>
            </div>
          </div>
        </div>
      </form>

      {/* Synchronization Handshake Pipeline */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex items-center gap-2 mb-4">
          <Clock className="w-4 h-4 text-teal-700" />
          <h3 className="font-display text-base font-semibold text-navy-900">
            Schedule Synchronization Handshake
          </h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {[
            {
              step: '01',
              title: 'Saved to Database',
              done: schedule.scheduleVersion >= 1,
              detail: `Version v${schedule.scheduleVersion} stored with SYNC_PENDING flag.`,
            },
            {
              step: '02',
              title: 'Queued on HTTPS Bridge',
              done: schedule.scheduleVersion >= 1,
              detail: 'Available at GET /api/device/schedule for ESP32 retrieval.',
            },
            {
              step: '03',
              title: 'ESP32 Validation & NVS Save',
              done: isDeviceEffectivelyOnline && syncConfirmed,
              detail: isDeviceEffectivelyOnline
                ? 'Validates 0–23h / 0–59m bounds without resetting DS3231 RTC.'
                : 'Waiting for ESP32 to reconnect.',
            },
            {
              step: '04',
              title: 'Acknowledgement Received',
              done: syncConfirmed,
              detail: syncConfirmed
                ? `SYNC SUCCESS confirmed for v${schedule.acknowledgedVersion}.`
                : 'Never shows success until hardware acknowledges.',
            },
          ].map((item) => (
            <div key={item.step} className="bg-slate-50 border border-slate-200 rounded-lg p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="font-mono text-xs text-slate-500">{item.step}</span>
                <StatusLabel tone={item.done ? 'green' : 'yellow'} label={item.done ? 'Confirmed' : 'Pending'} />
              </div>
              <p className="text-sm font-semibold text-navy-900">{item.title}</p>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">{item.detail}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
