import React, { useState } from 'react';
import { CreditCard, Lock, Plus, ShieldAlert, Trash2 } from 'lucide-react';
import { DEFAULT_RFID_CARDS, DEVICE_ID, ReminderSlot } from '../types/meditrack';
import { useMediTrack } from '../context/MediTrackContext';
import { StatusLabel } from '../components/StatusPrimitives';

export const RfidPage: React.FC = () => {
  const {
    mode,
    isAdmin,
    rfidCards,
    deviceStatus,
    upsertRfidCard,
    deleteRfidCard,
    demoScanRfid,
    signInAdmin,
  } = useMediTrack();

  const [newLabel, setNewLabel] = useState('');
  const [newUid, setNewUid] = useState('');
  const [newSlot, setNewSlot] = useState<ReminderSlot>('morning');
  const [submitting, setSubmitting] = useState(false);

  // Never expose RFID card management to public visitors in Live Mode
  if (mode === 'live' && !isAdmin) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 sm:p-10 text-center max-w-xl mx-auto my-8">
        <div className="w-12 h-12 rounded-xl bg-navy-900 text-white flex items-center justify-center mx-auto mb-4">
          <Lock className="w-6 h-6" />
        </div>
        <h2 className="font-display text-xl font-bold text-navy-900">
          Protected Administrator Area
        </h2>
        <p className="text-sm text-slate-600 mt-2 leading-relaxed">
          RFID card UIDs and slot authorization rules are restricted strictly to authenticated administrators. Sign in to view or manage registered cards.
        </p>
        <button
          type="button"
          onClick={() => void signInAdmin()}
          className="mt-6 px-5 py-2.5 text-sm font-semibold text-white bg-navy-900 hover:bg-navy-800 rounded-lg transition-colors cursor-pointer"
        >
          Sign In as Administrator
        </button>
      </div>
    );
  }

  const handleAddCard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLabel.trim() || !newUid.trim()) return;
    setSubmitting(true);
    const cardId = `CARD_${Date.now()}`;
    const ok = await upsertRfidCard({
      cardId,
      uid: newUid,
      label: newLabel,
      slot: newSlot,
      enabled: true,
    });
    setSubmitting(false);
    if (ok) {
      setNewLabel('');
      setNewUid('');
    }
  };

  const handleSeedDefaults = async () => {
    setSubmitting(true);
    for (const c of DEFAULT_RFID_CARDS) {
      await upsertRfidCard({
        cardId: c.cardId,
        uid: c.uid,
        label: c.label,
        slot: c.slot,
        enabled: true,
      });
    }
    setSubmitting(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-navy-900">
            RFID Card Management
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Each card is strictly bound to its assigned reminder window. Cross-slot and out-of-window scans are always rejected.
          </p>
        </div>
        {mode === 'live' && rfidCards.length === 0 && (
          <button
            type="button"
            onClick={() => void handleSeedDefaults()}
            disabled={submitting}
            className="px-4 py-2 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg cursor-pointer whitespace-nowrap"
          >
            Load Default 3 Project Cards
          </button>
        )}
      </div>

      {/* Latest Scan Telemetry Banner */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-slate-100 text-navy-900 flex items-center justify-center shrink-0">
            <CreditCard className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-slate-500">Most Recent Card Scan</p>
            <p className="font-mono text-base font-semibold text-navy-900 tabular-nums">
              {deviceStatus.lastScannedUid || 'No scan recorded'}
            </p>
          </div>
        </div>
        <div className="sm:text-right">
          <p className="text-xs font-semibold text-navy-900">{deviceStatus.lastScanResult || 'Awaiting scan'}</p>
          <p className="text-xs font-mono text-slate-500 mt-0.5">{deviceStatus.lastScanTime || '—'}</p>
        </div>
      </div>

      {/* Registered Cards Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h3 className="font-display text-base font-semibold text-navy-900">
            Registered RFID Cards ({rfidCards.length})
          </h3>
        </div>

        {rfidCards.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No RFID cards registered for {DEVICE_ID} in Firestore yet. Register a card below or load the default Morning, Afternoon, and Night cards.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-6">Card Label</th>
                  <th className="py-3 px-4">Card UID</th>
                  <th className="py-3 px-4">Assigned Reminder</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Last Scanned</th>
                  <th className="py-3 px-4">Last Result</th>
                  <th className="py-3 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {rfidCards.map((card) => (
                  <tr key={card.cardId} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-6 font-semibold text-navy-900 whitespace-nowrap">{card.label}</td>
                    <td className="py-3.5 px-4 font-mono text-xs text-slate-800 whitespace-nowrap tabular-nums">
                      {card.uid}
                    </td>
                    <td className="py-3.5 px-4 capitalize text-slate-700 whitespace-nowrap">
                      {card.slot} reminder
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <StatusLabel tone={card.enabled ? 'green' : 'red'} label={card.enabled ? 'Enabled' : 'Disabled'} />
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-slate-500 whitespace-nowrap">
                      {card.lastScannedTime || '—'}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-700 whitespace-nowrap">
                      {card.lastScanResult || '—'}
                    </td>
                    <td className="py-3.5 px-6 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        {mode === 'demo' && (
                          <button
                            type="button"
                            onClick={() => demoScanRfid(card.uid)}
                            className="px-2.5 py-1 text-xs font-medium text-teal-700 bg-teal-50 hover:bg-teal-100 rounded-md cursor-pointer"
                          >
                            Test Scan
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            void upsertRfidCard({
                              cardId: card.cardId,
                              uid: card.uid,
                              label: card.label,
                              slot: card.slot,
                              enabled: !card.enabled,
                            })
                          }
                          className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer"
                        >
                          {card.enabled ? 'Disable' : 'Enable'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void deleteRfidCard(card.cardId)}
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded-md cursor-pointer"
                          aria-label={`Delete ${card.label}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Register Card Form + Security Rules Note */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={handleAddCard} className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Plus className="w-4 h-4 text-teal-700" />
            <h3 className="font-display text-base font-semibold text-navy-900">
              Register New RFID Card
            </h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="card-label" className="block text-xs font-medium text-slate-700 mb-1">
                Card Label
              </label>
              <input
                id="card-label"
                type="text"
                placeholder="e.g. Spare Morning"
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
            <div>
              <label htmlFor="card-uid" className="block text-xs font-medium text-slate-700 mb-1">
                Hex UID (space-separated)
              </label>
              <input
                id="card-uid"
                type="text"
                placeholder="50 19 06 53"
                value={newUid}
                onChange={(e) => setNewUid(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
            <div>
              <label htmlFor="card-slot" className="block text-xs font-medium text-slate-700 mb-1">
                Assigned Reminder
              </label>
              <select
                id="card-slot"
                value={newSlot}
                onChange={(e) => setNewSlot(e.target.value as ReminderSlot)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
              >
                <option value="morning">Morning</option>
                <option value="afternoon">Afternoon</option>
                <option value="night">Night</option>
              </select>
            </div>
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="px-4 py-2 text-sm font-semibold text-white bg-navy-900 hover:bg-navy-800 rounded-lg cursor-pointer disabled:opacity-50"
          >
            {submitting ? 'Saving...' : 'Register Card'}
          </button>
        </form>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <div className="flex items-center gap-2 text-navy-900">
            <ShieldAlert className="w-4 h-4 text-teal-700" />
            <h3 className="font-display text-base font-semibold">Strict Access Enforcement</h3>
          </div>
          <ul className="space-y-2 text-xs text-slate-600 leading-relaxed">
            <li>Morning card (50 19 06 53) opens only during the Morning window.</li>
            <li>Afternoon card (A0 6E 56 55) opens only during the Afternoon window.</li>
            <li>Night card (0C E2 57 5E) opens only during the Night window.</li>
            <li>Unregistered cards and out-of-window scans are always rejected and logged.</li>
            <li>If a card is lost, the physical push button provides offline manual override.</li>
          </ul>
        </div>
      </div>
    </div>
  );
};
