import React, { useEffect, useState } from 'react';
import { LogIn, LogOut, Save, ShieldCheck } from 'lucide-react';
import { PageId } from '../types/meditrack';
import { useMediTrack } from '../context/MediTrackContext';
import { StatusLabel } from '../components/StatusPrimitives';

export const AdminSettingsPage: React.FC<{ onNavigate: (page: PageId) => void }> = ({ onNavigate }) => {
  const {
    mode,
    user,
    isAdmin,
    authError,
    deviceConfig,
    isDeviceEffectivelyOnline,
    signInAdmin,
    signOutAdmin,
    updateDeviceConfig,
  } = useMediTrack();

  const [name, setName] = useState(deviceConfig.name);
  const [irPolarity, setIrPolarity] = useState<'LOW' | 'HIGH'>(deviceConfig.irActivePolarity);
  const [accessWindowMinutes, setAccessWindowMinutes] = useState(deviceConfig.accessWindowMinutes);
  const [buzzerEnabled, setBuzzerEnabled] = useState(deviceConfig.buzzerEnabled);
  const [ledEnabled, setLedEnabled] = useState(deviceConfig.ledEnabled);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setName(deviceConfig.name);
    setIrPolarity(deviceConfig.irActivePolarity);
    setAccessWindowMinutes(deviceConfig.accessWindowMinutes);
    setBuzzerEnabled(deviceConfig.buzzerEnabled);
    setLedEnabled(deviceConfig.ledEnabled);
  }, [deviceConfig]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    await updateDeviceConfig({
      name: name.trim() || 'MediTrack Unit 01',
      irActivePolarity: irPolarity,
      accessWindowMinutes: Math.max(1, Math.min(60, Number(accessWindowMinutes) || 10)),
      buzzerEnabled,
      ledEnabled,
    });
    setSaving(false);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-navy-900">Admin Settings</h2>
        <p className="text-sm text-slate-600 mt-1">
          Authenticated administrator portal controlling device behavior, sensor polarity, alert hardware, and access windows.
        </p>
      </div>

      {/* Authentication Panel */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-lg bg-navy-900 text-white flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-display text-base font-semibold text-navy-900">
              {user ? `Signed in as ${user.email}` : 'Administrator Sign-In'}
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              {user
                ? isAdmin
                  ? 'Verified administrator privileges active. You can edit live schedules, RFID cards, and device settings.'
                  : 'This Google account is not in the MediTrack administrators allowlist.'
                : 'Sign in with your authorized Google account to manage live hardware schedules and private RFID cards.'}
            </p>
            {authError && <p className="text-xs text-red-600 font-medium mt-1.5">{authError}</p>}
          </div>
        </div>
        <div className="shrink-0">
          {user ? (
            <button
              type="button"
              onClick={() => void signOutAdmin()}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void signInAdmin()}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-navy-900 hover:bg-navy-800 rounded-lg cursor-pointer whitespace-nowrap"
            >
              <LogIn className="w-4 h-4" />
              Sign In with Google
            </button>
          )}
        </div>
      </section>

      {/* Device Configuration Form */}
      <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-semibold text-navy-900">
              Device Configuration ({deviceConfig.deviceId})
            </h3>
            <p className="text-xs text-slate-500">
              Stored separately from schedule timings and DS3231 RTC clock.
            </p>
          </div>
          <StatusLabel
            tone={isDeviceEffectivelyOnline ? 'green' : 'grey'}
            label={isDeviceEffectivelyOnline ? 'ESP32 Online' : 'ESP32 Offline'}
          />
        </div>

        <div className="p-6 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div>
              <label htmlFor="device-name" className="block text-xs font-medium text-slate-700 mb-1.5">
                Device Display Name
              </label>
              <input
                id="device-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={mode === 'live' && !isAdmin}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 disabled:bg-slate-100"
              />
            </div>

            <div>
              <label htmlFor="ir-polarity" className="block text-xs font-medium text-slate-700 mb-1.5">
                IR Sensor Detection Polarity
              </label>
              <select
                id="ir-polarity"
                value={irPolarity}
                onChange={(e) => setIrPolarity(e.target.value as 'LOW' | 'HIGH')}
                disabled={mode === 'live' && !isAdmin}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 disabled:bg-slate-100"
              >
                <option value="LOW">Active LOW (0 = DETECTED, typical IR module)</option>
                <option value="HIGH">Active HIGH (1 = DETECTED)</option>
              </select>
            </div>

            <div>
              <label htmlFor="default-window" className="block text-xs font-medium text-slate-700 mb-1.5">
                Default Access Window (Minutes)
              </label>
              <input
                id="default-window"
                type="number"
                min={1}
                max={60}
                value={accessWindowMinutes}
                onChange={(e) => setAccessWindowMinutes(Number(e.target.value))}
                disabled={mode === 'live' && !isAdmin}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 disabled:bg-slate-100"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 pt-2">
            <label className="inline-flex items-center gap-2.5 text-sm text-navy-900 cursor-pointer">
              <input
                type="checkbox"
                checked={buzzerEnabled}
                onChange={(e) => setBuzzerEnabled(e.target.checked)}
                disabled={mode === 'live' && !isAdmin}
                className="w-4 h-4 accent-teal-600 rounded"
              />
              Enable Buzzer Alert Behavior (GPIO 33)
            </label>

            <label className="inline-flex items-center gap-2.5 text-sm text-navy-900 cursor-pointer">
              <input
                type="checkbox"
                checked={ledEnabled}
                onChange={(e) => setLedEnabled(e.target.checked)}
                disabled={mode === 'live' && !isAdmin}
                className="w-4 h-4 accent-teal-600 rounded"
              />
              Enable Status LED Behavior (GPIO 26)
            </label>
          </div>

          <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap gap-3 text-xs">
              <button type="button" onClick={() => onNavigate('reminders')} className="text-teal-700 font-semibold hover:underline cursor-pointer">
                Manage Reminders
              </button>
              <button type="button" onClick={() => onNavigate('rfid')} className="text-teal-700 font-semibold hover:underline cursor-pointer">
                Manage RFID Cards
              </button>
              <button type="button" onClick={() => onNavigate('history')} className="text-teal-700 font-semibold hover:underline cursor-pointer">
                View Event History
              </button>
            </div>
            <button
              type="submit"
              disabled={saving || (mode === 'live' && !isAdmin)}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-navy-900 hover:bg-navy-800 rounded-lg cursor-pointer disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Saving...' : 'Save Device Settings'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
