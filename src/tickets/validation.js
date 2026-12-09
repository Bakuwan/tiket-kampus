import { TicketError } from './errors.js';

export const STATUS_LABELS = Object.freeze({
  open: 'Terbuka', in_progress: 'Diproses', resolved: 'Selesai',
});
export const NEXT_STATUS = Object.freeze({ open: 'in_progress', in_progress: 'resolved' });
export const FIELD_LIMITS = Object.freeze({ title: 200, category: 100, location: 200, description: 5000 });
export const isStatus = (value) => typeof value === 'string' && Object.hasOwn(STATUS_LABELS, value);

export function requireActor(user) {
  if (!user) throw new TicketError(401, 'authentication_required');
  const validId = (value) => (typeof value === 'string' && value.trim() !== '')
    || (Number.isSafeInteger(value) && value > 0);
  if (!validId(user.id) || !validId(user.unit_id) || !['member', 'admin'].includes(user.role)) {
    throw new TicketError(403, 'forbidden');
  }
  return { id: String(user.id), unit_id: String(user.unit_id), role: user.role };
}

export function requireRole(user, role) {
  const actor = requireActor(user);
  if (actor.role !== role) throw new TicketError(403, 'forbidden');
  return actor;
}

export function validateTicket(input = {}) {
  const values = {};
  const errors = {};
  for (const [field, limit] of Object.entries(FIELD_LIMITS)) {
    const value = input?.[field];
    if (typeof value !== 'string' || value.trim() === '') {
      errors[field] = 'required';
    } else if (value.trim().length > limit) {
      errors[field] = 'too_long';
    } else {
      values[field] = value.trim();
    }
  }
  if (Object.keys(errors).length) throw new TicketError(422, 'invalid_input', errors);
  return values;
}

export function validateId(id) {
  if (typeof id !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(id)) {
    throw new TicketError(404, 'not_found');
  }
  return id;
}
