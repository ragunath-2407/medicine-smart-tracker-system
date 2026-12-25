import React from 'react';
import { Bell, Box, Cpu, Eye, Hand, Lightbulb, RefreshCw, Wifi } from 'lucide-react';
import { useMediTrack } from '../context/MediTrackContext';
import { formatIsoShort, isTelemetryFresh } from '../lib/timeUtils';
import { StatusLabel } from '../components/StatusPrimitives';

export const HardwareMonitoringPage: React.FC = () => {
  const {
    mode,
    isAdmin,
    deviceConfig,
    deviceStatus,
    bridgeSummary,
    isDeviceEffectivelyOnline,
    refreshBridge,
    sendServoCommand,
    signInAdmin,
  } = useMediTrack();

  const fresh = mode === 'demo' ? isDeviceEffectivelyOnline : isTelemetryFresh(deviceStatus.lastSeen);

  if (mode === 'live' && !isAdmin) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 text-center max-w-xl mx-auto my-8">
        <Cpu className="w-8 h-8 text-navy-900 mx-auto mb-3" />
        <h2 className="font-display text-xl font-bold text-navy-900">Administrator Access Required</h2>
        <p className="text-sm text-slate-600 mt-2">
          Sign in as administrator to inspect live ESP32 hardware telemetry and bridge diagnostics.
        </p>
        <button
          type="button"
          onClick={() => void signInAdmin()}
          className="mt-5 px-5 py-2.5 text-sm font-semibold text-white bg-navy-900 hover:bg-navy-800 rounded-lg cursor-pointer"
        >
          Sign In with Google
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-navy-900">Hardware Monitoring</h2>
          <p className="text-sm text-slate-600 mt-1">
            Command states and confirmed hardware states are displayed separately for accurate verification.
          </p>
        </div>
        {mode === 'live' && (
          <button
            type="button"
            onClick={() => void refreshBridge()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-navy-900 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Poll Bridge
          </button>
        )}
      </div>

      {/* Servo Command vs Confirmed Box Status */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <div className="flex items-center gap-2.5">
            <Box className="w-5 h-5 text-navy-900" />
            <div>
              <h3 className="font-display text-base font-semibold text-navy-900">
                Servo Motor &amp; Sliding Storage Box (GPIO 13)
              </h3>
              <p className="text-xs text-slate-500">
                Closed: 0° · Open: 90° · Separate regulated 5V supply with common ground
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <StatusLabel
              tone={deviceStatus.boxStatus === 'OPEN' ? 'teal' : deviceStatus.boxStatus === 'CLOSED' ? 'green' : 'grey'}
              label={`CONFIRMED: ${deviceStatus.boxStatus}`}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-4">
            <p className="text-xs text-slate-500">Servo Position</p>
            <p className="font-mono text-2xl font-bold text-navy-900 mt-1 tabular-nums">
              {typeof deviceStatus.servoAngle === 'number' ? `${deviceStatus.servoAngle}°` : '—'}
            </p>
          </div>
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-4">
            <p className="text-xs text-slate-500">Command Status</p>
            <p className="font-mono text-sm font-semibold text-navy-900 mt-2">
              {deviceStatus.servoCommandStatus || 'IDLE'}
            </p>
          </div>
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-4">
            <p className="text-xs text-slate-500">Last Open · Method</p>
            <p className="font-mono text-xs font-semibold text-navy-900 mt-2">
              {deviceStatus.lastOpenTime || '—'}
            </p>
            <p className="text-xs text-teal-700 mt-1">{deviceStatus.openMethod || 'NONE'}</p>
          </div>
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-4">
            <p className="text-xs text-slate-500">Last Close Time</p>
            <p className="font-mono text-xs font-semibold text-navy-900 mt-2">
              {deviceStatus.lastCloseTime || '—'}
            </p>
          </div>
        </div>

        {mode === 'demo' && (
          <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void sendServoCommand('OPEN_CMD_SENT')}
              className="px-3.5 py-1.5 text-xs font-semibold text-white bg-navy-900 hover:bg-navy-800 rounded-lg cursor-pointer"
            >
              Send OPEN_CMD_SENT (Test Separate State)
            </button>
            <button
              type="button"
              onClick={() => void sendServoCommand('CLOSE_CMD_SENT')}
              className="px-3.5 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
            >
              Send CLOSE_CMD_SENT
            </button>
            <span className="text-xs text-slate-500">
              Note: Sending a command does not mark the box OPEN until hardware confirms angle feedback.
            </span>
          </div>
        )}
      </section>

      {/* IR Sensor + Buzzer + LED + Button */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Eye className="w-4 h-4 text-teal-700" />
              <h3 className="font-display text-base font-semibold text-navy-900">IR Pickup Sensor (GPIO 32)</h3>
            </div>
            <StatusLabel
              tone={deviceStatus.irState === 'DETECTED' ? 'yellow' : deviceStatus.irState === 'CLEAR' ? 'green' : 'grey'}
              label={deviceStatus.irState}
            />
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="bg-slate-50 rounded-lg p-3 border border-slate-200">
              <p className="text-slate-500">Digital Reading</p>
              <p className="font-mono text-base font-semibold text-navy-900 mt-1 tabular-nums">
                {typeof deviceStatus.irValue === 'number' ? deviceStatus.irValue : '—'}
              </p>
            </div>
            <div className="bg-slate-50 rounded-lg p-3 border border-slate-200">
              <p className="text-slate-500">Active Polarity</p>
              <p className="font-mono text-base font-semibold text-navy-900 mt-1">
                {deviceConfig.irActivePolarity}
              </p>
            </div>
          </div>
          <p className="text-xs text-slate-600">
            The IR module detects physical pickup movement near the tray to trigger servo closing. It does not identify medicine type or verify dose count.
          </p>
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Hand className="w-4 h-4 text-navy-900" />
              <h3 className="font-display text-base font-semibold text-navy-900">Manual Push Button (GPIO 25)</h3>
            </div>
            <StatusLabel tone="navy" label="INPUT_PULLUP" />
          </div>
          <p className="font-mono text-xs text-navy-900 bg-slate-50 border border-slate-200 rounded-lg p-3">
            Last event: {deviceStatus.lastPushButtonEvent || 'No manual button press reported'}
          </p>
          <p className="text-xs text-slate-600">
            Hardware debounce and edge-trigger logic prevent repeated triggers if held down. Operates even without Wi-Fi.
          </p>
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-navy-900" />
              <h3 className="font-display text-base font-semibold text-navy-900">Active Buzzer (GPIO 33)</h3>
            </div>
            <StatusLabel
              tone={deviceStatus.buzzerStatus === 'ON' ? 'red' : 'grey'}
              label={`BUZZER: ${deviceStatus.buzzerStatus}`}
              liveDot={deviceStatus.buzzerStatus === 'ON'}
            />
          </div>
          <div className="text-xs font-mono text-slate-700 space-y-1.5 bg-slate-50 border border-slate-200 rounded-lg p-3">
            <p>Last Activation: {deviceStatus.lastBuzzerOn || '—'}</p>
            <p>Last Deactivation: {deviceStatus.lastBuzzerOff || '—'}</p>
          </div>
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Lightbulb className="w-4 h-4 text-navy-900" />
              <h3 className="font-display text-base font-semibold text-navy-900">Status LED (GPIO 26)</h3>
            </div>
            <StatusLabel
              tone={deviceStatus.ledStatus === 'ON' ? 'green' : 'grey'}
              label={`LED LIGHT: ${deviceStatus.ledStatus}`}
              liveDot={deviceStatus.ledStatus === 'ON'}
            />
          </div>
          <div className="text-xs font-mono text-slate-700 space-y-1.5 bg-slate-50 border border-slate-200 rounded-lg p-3">
            <p>Last Activation: {deviceStatus.lastLedOn || '—'}</p>
            <p>Last Deactivation: {deviceStatus.lastLedOff || '—'}</p>
          </div>
        </section>
      </div>

      {/* Connectivity & Bridge Status */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex items-center gap-2 mb-4">
          <Wifi className="w-4 h-4 text-teal-700" />
          <h3 className="font-display text-base font-semibold text-navy-900">
            ESP32 Communication &amp; Bridge Diagnostics
          </h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div>
            <p className="text-slate-500">Freshness Status</p>
            <p className="font-semibold text-navy-900 mt-1">
              {fresh ? 'FRESH TELEMETRY' : 'NO RECENT DATA'}
            </p>
          </div>
          <div>
            <p className="text-slate-500">Last Heartbeat</p>
            <p className="font-mono text-navy-900 mt-1">{formatIsoShort(deviceStatus.lastSeen)}</p>
          </div>
          <div>
            <p className="text-slate-500">ESP32 Device Token</p>
            <p className="font-semibold text-navy-900 mt-1">
              {mode === 'demo'
                ? 'Simulated in Demo'
                : bridgeSummary?.deviceTokenConfigured
                  ? 'Configured on Server'
                  : 'Not Set (ESP32_DEVICE_TOKEN)'}
            </p>
          </div>
          <div>
            <p className="text-slate-500">Cloud Database</p>
            <p className="font-semibold text-navy-900 mt-1">
              {mode === 'demo'
                ? 'Demo Simulator'
                : 'Cloud Firestore'}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
