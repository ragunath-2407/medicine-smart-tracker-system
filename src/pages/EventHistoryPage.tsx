import React, { useMemo, useState } from 'react';
import { Download, Search } from 'lucide-react';
import { useMediTrack } from '../context/MediTrackContext';

const SOURCES = ['ALL', 'RFID', 'Push Button', 'RTC', 'Website', 'ESP32'] as const;

export const EventHistoryPage: React.FC = () => {
  const { mode, isAdmin, events, signInAdmin } = useMediTrack();
  const [queryText, setQueryText] = useState('');
  const [sourceFilter, setSourceFilter] = useState<string>('ALL');

  const filtered = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return events.filter((evt) => {
      if (sourceFilter !== 'ALL' && evt.source !== sourceFilter) return false;
      if (!q) return true;
      return (
        evt.eventType.toLowerCase().includes(q) ||
        evt.component.toLowerCase().includes(q) ||
        evt.result.toLowerCase().includes(q) ||
        (evt.details || '').toLowerCase().includes(q) ||
        (evt.cardUid || '').toLowerCase().includes(q)
      );
    });
  }, [events, queryText, sourceFilter]);

  const exportCsv = () => {
    const header = ['Date', 'Time', 'Event Type', 'Component', 'Result', 'Source', 'Card UID', 'Details'];
    const escape = (val: string) => `"${String(val).replace(/"/g, '""')}"`;
    const rows = filtered.map((e) => [
      e.eventDate,
      e.eventTime,
      e.eventType,
      e.component,
      e.result,
      e.source,
      e.cardUid || '',
      e.details || '',
    ].map(escape).join(','));
    const csv = [header.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `meditrack-events-${mode}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(filtered, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `meditrack-events-${mode}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (mode === 'live' && !isAdmin) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 text-center max-w-xl mx-auto my-8">
        <h2 className="font-display text-xl font-bold text-navy-900">Administrator Access Required</h2>
        <p className="text-sm text-slate-600 mt-2">
          Live hardware event history is restricted to verified administrators because it may include RFID scan records.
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
          <h2 className="font-display text-2xl font-bold text-navy-900">Event History</h2>
          <p className="text-sm text-slate-600 mt-1">
            Audit trail of reminders, RFID scans, manual button overrides, servo motion, IR pickups, buzzer/LED changes, and schedule sync events.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={exportCsv}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-navy-900 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={exportJson}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-navy-900 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export JSON
          </button>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search events, component, result, or UID..."
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {SOURCES.map((src) => (
            <button
              key={src}
              type="button"
              onClick={() => setSourceFilter(src)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                sourceFilter === src
                  ? 'bg-white text-navy-900 shadow-xs'
                  : 'text-slate-600 hover:text-navy-900'
              }`}
            >
              {src === 'ALL' ? 'All Sources' : src}
            </button>
          ))}
        </div>
      </div>

      {/* Event Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No matching events found. {mode === 'live' ? 'Events will appear here once your ESP32 posts telemetry.' : 'Trigger actions in the Live Dashboard Demo Simulator to generate events.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-5">Date / Time</th>
                  <th className="py-3 px-4">Event Type</th>
                  <th className="py-3 px-4">Component</th>
                  <th className="py-3 px-4">Result</th>
                  <th className="py-3 px-4">Source</th>
                  <th className="py-3 px-5">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filtered.map((evt) => (
                  <tr key={evt.eventId} className="hover:bg-slate-50/70">
                    <td className="py-3 px-5 font-mono text-slate-700 whitespace-nowrap tabular-nums">
                      {evt.eventDate} · {evt.eventTime}
                    </td>
                    <td className="py-3 px-4 font-semibold text-navy-900 whitespace-nowrap">
                      {evt.eventType}
                    </td>
                    <td className="py-3 px-4 text-slate-600 whitespace-nowrap">{evt.component}</td>
                    <td className="py-3 px-4 font-mono text-navy-900 whitespace-nowrap">{evt.result}</td>
                    <td className="py-3 px-4 text-slate-700 whitespace-nowrap">{evt.source}</td>
                    <td className="py-3 px-5 text-slate-600 max-w-sm">
                      {evt.cardUid ? <span className="font-mono text-navy-900 mr-1.5">[{evt.cardUid}]</span> : null}
                      {evt.details || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
