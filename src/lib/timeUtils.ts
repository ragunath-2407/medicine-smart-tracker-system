import { ReminderSchedule, ReminderSlot, TIMEZONE } from '../types/meditrack';

export function pad2(n: number): string {
  return String(Math.floor(n)).padStart(2, '0');
}

export function formatTime12(hour: number, minute: number): string {
  const period = hour >= 12 ? 'PM' : 'AM';
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${pad2(h12)}:${pad2(minute)} ${period}`;
}

export function formatTimeInput(hour: number, minute: number): string {
  return `${pad2(hour)}:${pad2(minute)}`;
}

export function parseTimeInput(value: string): { hour: number; minute: number } | null {
  const match = /^(\d{2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  return { hour, minute };
}

export function getKolkataNowParts(date: Date = new Date()): {
  dateStr: string;
  timeStr: string;
  time12Str: string;
  hour: number;
  minute: number;
  second: number;
} {
  const dtf = new Intl.DateTimeFormat('en-IN', {
    timeZone: TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
  const parts = dtf.formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '00';
  const year = get('year');
  const month = get('month');
  const day = get('day');
  let hour = Number(get('hour'));
  if (hour === 24) hour = 0;
  const minute = Number(get('minute'));
  const second = Number(get('second'));
  return {
    dateStr: `${year}-${month}-${day}`,
    timeStr: `${pad2(hour)}:${pad2(minute)}:${pad2(second)}`,
    time12Str: `${formatTime12(hour, minute)} IST`,
    hour,
    minute,
    second,
  };
}

export function getScheduleSlotMeta(schedule: ReminderSchedule, slot: ReminderSlot) {
  if (slot === 'morning') {
    return {
      slot: 'morning' as const,
      label: 'Morning',
      hour: schedule.morningHour,
      minute: schedule.morningMinute,
      enabled: schedule.morningEnabled && schedule.reminderEnabled,
      slotEnabled: schedule.morningEnabled,
    };
  }
  if (slot === 'afternoon') {
    return {
      slot: 'afternoon' as const,
      label: 'Afternoon',
      hour: schedule.afternoonHour,
      minute: schedule.afternoonMinute,
      enabled: schedule.afternoonEnabled && schedule.reminderEnabled,
      slotEnabled: schedule.afternoonEnabled,
    };
  }
  return {
    slot: 'night' as const,
    label: 'Night',
    hour: schedule.nightHour,
    minute: schedule.nightMinute,
    enabled: schedule.nightEnabled && schedule.reminderEnabled,
    slotEnabled: schedule.nightEnabled,
  };
}

export interface ComputedReminderState {
  activeSlot: ReminderSlot | null;
  activeLabel: string | null;
  activeWindowEndsAt: string | null;
  nextSlot: ReminderSlot | null;
  nextLabel: string | null;
  nextTimeLabel: string | null;
  minutesUntilNext: number | null;
}

export function computeReminderState(
  schedule: ReminderSchedule,
  nowDate: Date = new Date()
): ComputedReminderState {
  const { hour, minute } = getKolkataNowParts(nowDate);
  const nowMinutes = hour * 60 + minute;
  const slots: ReminderSlot[] = ['morning', 'afternoon', 'night'];
  const windowMins = Math.max(1, Math.min(60, schedule.accessWindowMinutes || 10));

  let activeSlot: ReminderSlot | null = null;
  let activeLabel: string | null = null;
  let activeWindowEndsAt: string | null = null;

  let nextSlot: ReminderSlot | null = null;
  let nextLabel: string | null = null;
  let nextTimeLabel: string | null = null;
  let bestDelta = Infinity;

  for (const s of slots) {
    const meta = getScheduleSlotMeta(schedule, s);
    if (!meta.enabled) continue;
    const startMins = meta.hour * 60 + meta.minute;
    const endMins = startMins + windowMins;
    if (nowMinutes >= startMins && nowMinutes < endMins) {
      activeSlot = s;
      activeLabel = meta.label;
      const endH = Math.floor(endMins / 60) % 24;
      const endM = endMins % 60;
      activeWindowEndsAt = formatTime12(endH, endM);
    }

    let delta = startMins - nowMinutes;
    if (delta <= 0) delta += 24 * 60;
    if (delta < bestDelta) {
      bestDelta = delta;
      nextSlot = s;
      nextLabel = meta.label;
      nextTimeLabel = formatTime12(meta.hour, meta.minute);
    }
  }

  return {
    activeSlot,
    activeLabel,
    activeWindowEndsAt,
    nextSlot,
    nextLabel,
    nextTimeLabel,
    minutesUntilNext: bestDelta === Infinity ? null : bestDelta,
  };
}

export function formatIsoShort(iso?: string): string {
  if (!iso) return '—';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: TIMEZONE,
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  }).format(parsed);
}

export function isTelemetryFresh(lastSeenIso?: string, maxAgeMs = 45000): boolean {
  if (!lastSeenIso) return false;
  const t = new Date(lastSeenIso).getTime();
  if (Number.isNaN(t)) return false;
  return Date.now() - t <= maxAgeMs;
}
