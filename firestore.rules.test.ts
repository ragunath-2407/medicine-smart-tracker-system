/**
 * Security Rules Verification Suite (Dirty Dozen Cases)
 * Reference specification matching /security_spec.md and /firestore.rules.
 */
export const DIRTY_DOZEN_CASES = [
  { id: 1, name: 'Unverified admin email spoof', path: '/admins/spoof1', operation: 'create', expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'Non-admin self promotion', path: '/admins/user2', operation: 'create', expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'Public RFID card list scrape', path: '/rfid_cards', operation: 'list', expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'Non-admin RFID card read', path: '/rfid_cards/CARD_MORNING', operation: 'get', expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'Shadow field on schedule create', path: '/schedules/ESP32-889', operation: 'create', expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'Out-of-range reminder hour', path: '/schedules/ESP32-889', operation: 'update', expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'ID poisoning attempt', path: '/devices/' + 'a'.repeat(150), operation: 'create', expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'Invalid RFID UID pattern', path: '/rfid_cards/CARD_BAD', operation: 'create', expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'Client timestamp forgery', path: '/schedules/ESP32-889', operation: 'create', expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'Unauthenticated event injection', path: '/events/evt_1', operation: 'create', expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'Value poisoning on IR polarity', path: '/devices/ESP32-889', operation: 'update', expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'Telemetry delete attempt', path: '/telemetry/ESP32-889', operation: 'delete', expected: 'PERMISSION_DENIED' },
] as const;
