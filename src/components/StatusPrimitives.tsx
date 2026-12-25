import React, { useState } from 'react';
import { Activity, AlertCircle, CheckCircle2, Clock, Radio, ShieldCheck, WifiOff, X } from 'lucide-react';
import { useMediTrack } from '../context/MediTrackContext';

export const MediTrackLogo: React.FC<{ compact?: boolean; light?: boolean }> = ({
  compact = false,
  light = false,
}) => (
  <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
    <svg
      width={compact ? 26 : 30}
      height={compact ? 26 : 30}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect
        width="32"
        height="32"
        rx="8"
        fill={light ? '#14B8A6' : '#0B1F3A'}
      />
      <rect
        x="8"
        y="12"
        width="16"
        height="8"
        rx="4"
        fill={light ? '#071326' : '#FFFFFF'}
      />
      <path
        d="M16 12v8"
        stroke={light ? '#14B8A6' : '#0D9488'}
        strokeWidth="2"
      />
      <circle cx="24" cy="9" r="3" fill={light ? '#FFFFFF' : '#14B8A6'} />
    </svg>
    <span
      className={`font-display font-bold tracking-tight ${
        compact ? 'text-base' : 'text-lg'
      } ${light ? 'text-white' : 'text-navy-900'}`}
    >
      MediTrack
    </span>
  </span>
);

export const SafeImage: React.FC<{
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}> = ({ src, alt, className = '', fallbackLabel = 'MediTrack Hardware Visual' }) => {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-slate-100 via-teal-50/40 to-slate-200/70 text-slate-500 p-6 ${className}`}
        role="img"
        aria-label={alt}
      >
        <Activity className="w-8 h-8 text-teal-700 mb-2" />
        <span className="text-xs font-medium text-slate-600 text-center">{fallbackLabel}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};

export type StatusTone = 'green' | 'red' | 'yellow' | 'grey' | 'teal' | 'navy';

export const StatusLabel: React.FC<{
  tone: StatusTone;
  label: string;
  liveDot?: boolean;
}> = ({ tone, label, liveDot = false }) => {
  const styles: Record<StatusTone, { text: string; dot: string }> = {
    green: { text: 'text-emerald-700', dot: 'bg-emerald-600' },
    red: { text: 'text-red-700', dot: 'bg-red-600' },
    yellow: { text: 'text-amber-700', dot: 'bg-amber-500' },
    grey: { text: 'text-slate-500', dot: 'bg-slate-400' },
    teal: { text: 'text-teal-700', dot: 'bg-teal-600' },
    navy: { text: 'text-navy-900', dot: 'bg-navy-900' },
  };
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap ${styles[tone].text}`}>
      {liveDot ? <span className={`w-2 h-2 rounded-full ${styles[tone].dot}`} aria-hidden="true" /> : null}
      <span>{label}</span>
    </span>
  );
};

export const ModeBanner: React.FC = () => {
  const { deviceId, mode, isDeviceEffectivelyOnline, isAdmin, setMode, signInAdmin } = useMediTrack();

  if (mode === 'demo') {
    return (
      <div className="bg-amber-50 border-b border-amber-200 px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs sm:text-sm text-amber-900">
          <Radio className="w-4 h-4 text-amber-700 shrink-0" />
          <span className="font-semibold">DEMO MODE</span>
          <span aria-hidden="true" className="text-amber-400">·</span>
          <span>Simulated ESP32 telemetry for interactive testing. Real hardware data is not modified.</span>
        </div>
        <button
          type="button"
          onClick={() => setMode('live')}
          className="text-xs font-semibold text-amber-900 underline underline-offset-2 hover:text-amber-950 whitespace-nowrap shrink-0 cursor-pointer"
        >
          Switch to Live Hardware Mode
        </button>
      </div>
    );
  }

  return (
    <div
      className={`border-b px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3 ${
        isDeviceEffectivelyOnline
          ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
          : 'bg-slate-100 border-slate-200 text-slate-800'
      }`}
    >
      <div className="flex items-center gap-2 text-xs sm:text-sm">
        {isDeviceEffectivelyOnline ? (
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
        ) : (
          <WifiOff className="w-4 h-4 text-slate-600 shrink-0" />
        )}
        <span className="font-semibold">LIVE HARDWARE MODE</span>
        <span aria-hidden="true" className="opacity-40">·</span>
        <span>
          {!isAdmin
            ? 'Sign in as administrator to access live Firestore telemetry and controls.'
            : isDeviceEffectivelyOnline
              ? `Receiving recent telemetry from ${deviceId}.`
              : 'No recent ESP32 heartbeat received. Showing OFFLINE (demo data is never substituted).'}
        </span>
      </div>
      <div className="flex items-center gap-3 shrink-0">
        {!isAdmin && (
          <button
            type="button"
            onClick={() => void signInAdmin()}
            className="text-xs font-semibold text-teal-700 hover:text-teal-800 underline underline-offset-2 whitespace-nowrap cursor-pointer"
          >
            Admin Sign In
          </button>
        )}
        <button
          type="button"
          onClick={() => setMode('demo')}
          className="text-xs font-semibold text-slate-700 hover:text-navy-900 underline underline-offset-2 whitespace-nowrap cursor-pointer"
        >
          Switch to Demo Mode
        </button>
      </div>
    </div>
  );
};

export const ToastStack: React.FC = () => {
  const { toasts, dismissToast } = useMediTrack();
  if (!toasts.length) return null;

  return (
    <div
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-[calc(100%-2rem)]"
      aria-live="polite"
    >
      {toasts.map((t) => {
        const icon =
          t.tone === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : t.tone === 'warning' ? (
            <Clock className="w-4 h-4 text-amber-600 shrink-0" />
          ) : t.tone === 'error' ? (
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
          ) : (
            <ShieldCheck className="w-4 h-4 text-teal-600 shrink-0" />
          );

        return (
          <div
            key={t.id}
            className="bg-white border border-slate-200 rounded-lg px-4 py-3 shadow-sm flex items-start gap-2.5 animate-panel"
          >
            <div className="mt-0.5">{icon}</div>
            <p className="text-xs text-slate-800 leading-relaxed flex-1">{t.text}</p>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              aria-label="Dismiss message"
              className="text-slate-400 hover:text-slate-700 p-0.5 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
