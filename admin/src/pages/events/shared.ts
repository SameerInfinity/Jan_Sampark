import type { OfficeEvent } from '@/lib/types';

/** Whether citizens can register right now, worded for the office. */
export function registrationState(e: Pick<OfficeEvent, 'status' | 'registrationOpen' | 'startsAt' | 'capacity' | 'registeredCount'>) {
  if (e.status === 'CANCELLED' || e.status === 'COMPLETED') return { open: false, label: 'Closed' };
  if (!e.registrationOpen) return { open: false, label: 'Turned off' };
  if (e.status === 'DRAFT') return { open: false, label: 'Opens when published' };
  if (new Date(e.startsAt) <= new Date()) return { open: false, label: 'Closed, event started' };
  if (e.capacity !== null && e.registeredCount >= e.capacity) return { open: false, label: 'Full' };
  return { open: true, label: 'Open' };
}
